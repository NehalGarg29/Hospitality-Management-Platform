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

// PatientHandler groups all HTTP handlers that operate on Patient resources.
// DB is a shared, goroutine-safe repository — no additional locking needed here.
type PatientHandler struct {
	DB *repository.Queries
}

// CreatePatient handles POST /patients.
// Registers a new patient, assigns a server-generated ID, and records the event in the audit log.
func (h *PatientHandler) CreatePatient(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}
	if req.Name == "" {
		http.Error(w, "name is required", http.StatusBadRequest)
		return
	}

	patient := models.Patient{
		ID:        fmt.Sprintf("p-%d", time.Now().UnixNano()),
		Name:      req.Name,
		CreatedAt: time.Now(),
	}

	if err := h.DB.CreatePatient(r.Context(), patient); err != nil {
		http.Error(w, "failed to create patient: "+err.Error(), http.StatusInternalServerError)
		return
	}

	// Audit log is best-effort: a DB hiccup here must not roll back the patient creation.
	_ = h.DB.AddAuditLog(r.Context(), models.AuditLog{
		ID:        fmt.Sprintf("al-%s-registered", patient.ID),
		EntityID:  patient.ID,
		Action:    "PATIENT_REGISTERED",
		Timestamp: time.Now(),
	})

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(patient)
}

// GetPatient handles GET /patients/{id}.
// Returns a single patient or 404 if not found.
func (h *PatientHandler) GetPatient(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	patient, err := h.DB.GetPatient(r.Context(), id)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			http.Error(w, "patient not found", http.StatusNotFound)
			return
		}
		http.Error(w, "database error: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(patient)
}

// LogVitals handles POST /patients/{id}/vitals.
// Records a time-stamped VitalLog for the patient and writes an audit entry.
// Vitals are stored as an append-only log — readings are never overwritten,
// preserving the full history required by clinical audit standards.
func (h *PatientHandler) LogVitals(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	exists, err := h.DB.PatientExists(r.Context(), id)
	if err != nil {
		http.Error(w, "database error: "+err.Error(), http.StatusInternalServerError)
		return
	}
	if !exists {
		http.Error(w, "patient not found", http.StatusNotFound)
		return
	}

	var entry models.VitalLog
	if err := json.NewDecoder(r.Body).Decode(&entry); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}

	// Enforce server-side values for fields that must not be client-controlled.
	entry.PatientID = id
	entry.Timestamp = time.Now()

	logged, err := h.DB.LogVital(r.Context(), entry)
	if err != nil {
		http.Error(w, "failed to log vitals: "+err.Error(), http.StatusInternalServerError)
		return
	}

	_ = h.DB.AddAuditLog(r.Context(), models.AuditLog{
		ID:        fmt.Sprintf("al-%s-vitals-%d", id, time.Now().UnixNano()),
		EntityID:  id,
		Action:    "VITALS_LOGGED",
		Timestamp: time.Now(),
	})

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(logged)
}
