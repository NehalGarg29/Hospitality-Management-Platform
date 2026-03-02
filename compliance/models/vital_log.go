package models

import "time"

// VitalLog is an immutable snapshot of a patient's vitals at a point in time.
// Storing as a log (never overwriting) allows trend analysis and anomaly detection.
// ID is a BIGSERIAL assigned by PostgreSQL to give each reading a stable handle.
type VitalLog struct {
	ID        int64     `json:"id"`
	PatientID string    `json:"patient_id"`
	HeartRate int       `json:"heart_rate"`
	Oxygen    int       `json:"oxygen"`
	Timestamp time.Time `json:"timestamp"` // DB column: recorded_at
}
