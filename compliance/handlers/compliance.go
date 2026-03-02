package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"smart-patient-room/compliance/models"
	"smart-patient-room/compliance/repository"
)

// ComplianceHandler groups all HTTP handlers related to protocol management and task tracking.
type ComplianceHandler struct {
	DB *repository.Queries
}

// CreateProtocol handles POST /protocols.
// Creates a reusable protocol template. Protocols are not patient-specific;
// they become active only when assigned to a patient via AssignProtocol.
func (h *ComplianceHandler) CreateProtocol(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name         string `json:"name"`
		DailyDoses   int    `json:"daily_doses"`
		DurationDays int    `json:"duration_days"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}
	if req.Name == "" || req.DailyDoses <= 0 || req.DurationDays <= 0 {
		http.Error(w, "name, daily_doses (>0), and duration_days (>0) are required", http.StatusBadRequest)
		return
	}

	protocol := models.Protocol{
		ID:           fmt.Sprintf("proto-%d", time.Now().UnixNano()),
		Name:         req.Name,
		DailyDoses:   req.DailyDoses,
		DurationDays: req.DurationDays,
		CreatedAt:    time.Now(),
	}

	if err := h.DB.CreateProtocol(r.Context(), protocol); err != nil {
		http.Error(w, "failed to create protocol: "+err.Error(), http.StatusInternalServerError)
		return
	}

	_ = h.DB.AddAuditLog(r.Context(), models.AuditLog{
		ID:        fmt.Sprintf("al-%s-created", protocol.ID),
		EntityID:  protocol.ID,
		Action:    "PROTOCOL_CREATED",
		Timestamp: time.Now(),
	})

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(protocol)
}

// assignProtocolRequest is the expected JSON body for AssignProtocol.
type assignProtocolRequest struct {
	ProtocolID string `json:"protocol_id"`
	StartDate  string `json:"start_date"` // RFC3339 — defaults to today if omitted
}

// AssignProtocol handles POST /patients/{id}/assign-protocol.
// Core compliance operation — validates both entities, creates a PatientProtocol,
// bulk-generates all ScheduledTasks in a single transaction, and writes an audit entry.
func (h *ComplianceHandler) AssignProtocol(w http.ResponseWriter, r *http.Request) {
	patientID := r.PathValue("id")

	var req assignProtocolRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}
	if req.ProtocolID == "" {
		http.Error(w, "protocol_id is required", http.StatusBadRequest)
		return
	}

	exists, err := h.DB.PatientExists(r.Context(), patientID)
	if err != nil {
		http.Error(w, "database error: "+err.Error(), http.StatusInternalServerError)
		return
	}
	if !exists {
		http.Error(w, "patient not found", http.StatusNotFound)
		return
	}

	protocol, err := h.DB.GetProtocol(r.Context(), req.ProtocolID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			http.Error(w, "protocol not found", http.StatusNotFound)
			return
		}
		http.Error(w, "database error: "+err.Error(), http.StatusInternalServerError)
		return
	}

	startDate, parseErr := time.Parse(time.RFC3339, req.StartDate)
	if parseErr != nil {
		// Default to midnight UTC today so the service is usable without a start date.
		startDate = time.Now().UTC().Truncate(24 * time.Hour)
	}

	pp := models.PatientProtocol{
		ID:         fmt.Sprintf("pp-%s-%s", patientID, protocol.ID),
		PatientID:  patientID,
		ProtocolID: protocol.ID,
		StartDate:  startDate,
		Status:     "ACTIVE",
		CreatedAt:  time.Now(),
	}

	if err := h.DB.CreatePatientProtocol(r.Context(), pp); err != nil {
		http.Error(w, "failed to assign protocol: "+err.Error(), http.StatusInternalServerError)
		return
	}

	// Generate all tasks up-front for the full duration. Bulk insert inside a
	// transaction so either all tasks are created or none are (no partial schedules).
	tasks := generateTasks(pp, protocol)
	if err := h.DB.BulkCreateScheduledTasks(r.Context(), tasks); err != nil {
		http.Error(w, "failed to generate tasks: "+err.Error(), http.StatusInternalServerError)
		return
	}

	// Audit: protocol assignment is a critical compliance event — it must be logged
	// even if the tasks are later all missed, so the trail remains intact.
	_ = h.DB.AddAuditLog(r.Context(), models.AuditLog{
		ID:        fmt.Sprintf("al-%s-assigned", pp.ID),
		EntityID:  pp.ID,
		Action:    "ASSIGNED_PROTOCOL",
		Timestamp: time.Now(),
	})

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(pp)
}

// GetPatientTasks handles GET /patients/{id}/tasks.
// Returns all PENDING tasks for a patient, ordered by scheduled time ascending.
func (h *ComplianceHandler) GetPatientTasks(w http.ResponseWriter, r *http.Request) {
	patientID := r.PathValue("id")

	tasks, err := h.DB.GetPendingTasksByPatient(r.Context(), patientID)
	if err != nil {
		http.Error(w, "database error: "+err.Error(), http.StatusInternalServerError)
		return
	}
	if tasks == nil {
		tasks = []models.ScheduledTask{} // return [] not null in JSON
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(tasks)
}

// CompleteTask handles POST /tasks/{id}/complete.
// Atomically transitions a PENDING task to COMPLETED using a conditional UPDATE,
// so concurrent requests are safe — only one will win.
func (h *ComplianceHandler) CompleteTask(w http.ResponseWriter, r *http.Request) {
	taskID := r.PathValue("id")

	task, err := h.DB.CompleteTask(r.Context(), taskID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			http.Error(w, "task not found", http.StatusNotFound)
			return
		}
		if errors.Is(err, repository.ErrTaskNotPending) {
			http.Error(w, "task is already "+task.Status, http.StatusConflict)
			return
		}
		http.Error(w, "database error: "+err.Error(), http.StatusInternalServerError)
		return
	}

	_ = h.DB.AddAuditLog(r.Context(), models.AuditLog{
		ID:        fmt.Sprintf("al-%s-completed", taskID),
		EntityID:  taskID,
		Action:    "TASK_COMPLETED",
		Timestamp: time.Now(),
	})

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(task)
}

// generateTasks produces the full set of ScheduledTasks for a protocol assignment.
// Extracted to a pure function so it can be unit-tested without a database.
// Doses are spaced 8 hours apart starting at 08:00 local time each day.
func generateTasks(pp models.PatientProtocol, p models.Protocol) []models.ScheduledTask {
	const baseHour = 8 * time.Hour
	const doseSpacing = 8 * time.Hour

	tasks := make([]models.ScheduledTask, 0, p.DurationDays*p.DailyDoses)
	for day := 0; day < p.DurationDays; day++ {
		dayStart := pp.StartDate.AddDate(0, 0, day).Truncate(24*time.Hour).Add(baseHour)
		for dose := 0; dose < p.DailyDoses; dose++ {
			tasks = append(tasks, models.ScheduledTask{
				ID:                fmt.Sprintf("%s-d%02d-dose%02d", pp.ID, day+1, dose+1),
				PatientProtocolID: pp.ID,
				Description:       fmt.Sprintf("%s — Day %d, Dose %d", p.Name, day+1, dose+1),
				ScheduledTime:     dayStart.Add(time.Duration(dose) * doseSpacing),
				Status:            "PENDING",
			})
		}
	}
	return tasks
}
