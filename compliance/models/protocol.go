package models

import "time"

// Protocol is a reusable medical treatment template.
// It is NOT tied to any specific patient — think of it as a prescription blueprint
// that gets instantiated into a PatientProtocol when assigned to a patient.
type Protocol struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	DailyDoses   int       `json:"daily_doses"`
	DurationDays int       `json:"duration_days"`
	CreatedAt    time.Time `json:"created_at"`
}
