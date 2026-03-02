package models

import "time"

// AuditLog is an append-only record of every significant action in the system.
// It is critical for regulatory compliance (e.g., HIPAA audit trails) — we must
// be able to answer "who changed what, and when?" for any entity at any time.
// Never delete or mutate audit log entries.
type AuditLog struct {
	ID       string    `json:"id"`
	EntityID string    `json:"entity_id"` // ID of the object that was affected
	Action   string    `json:"action"`    // e.g., "PATIENT_REGISTERED", "TASK_COMPLETED"
	Timestamp time.Time `json:"timestamp"`
}
