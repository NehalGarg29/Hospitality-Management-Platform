package models

import "time"

// PatientProtocol links a Protocol to a specific Patient for a specific period.
// This join entity is the source of truth for whether a patient is actively
// following a protocol, and drives the generation of ScheduledTasks.
// Status transitions: ACTIVE → COMPLETED | CANCELLED.
type PatientProtocol struct {
	ID         string    `json:"id"`
	PatientID  string    `json:"patient_id"`
	ProtocolID string    `json:"protocol_id"`
	StartDate  time.Time `json:"start_date"`
	Status     string    `json:"status"` // "ACTIVE", "COMPLETED", "CANCELLED"
	CreatedAt  time.Time `json:"created_at"`
}
