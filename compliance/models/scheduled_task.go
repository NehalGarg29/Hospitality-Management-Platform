package models

import "time"

// ScheduledTask is a concrete, time-bound action generated from a PatientProtocol.
// For example, "Post-Op Recovery - Day 1, Dose 1" at 08:00 on the start date.
// Tasks drive the compliance score: PENDING tasks that pass their ScheduledTime become MISSED.
type ScheduledTask struct {
	ID                string     `json:"id"`
	PatientProtocolID string     `json:"patient_protocol_id"`
	Description       string     `json:"description"`
	ScheduledTime     time.Time  `json:"scheduled_time"`
	// Status transitions: PENDING → COMPLETED (on-time) or PENDING → MISSED (overdue).
	Status      string     `json:"status"`
	CompletedAt *time.Time `json:"completed_at,omitempty"`
}
