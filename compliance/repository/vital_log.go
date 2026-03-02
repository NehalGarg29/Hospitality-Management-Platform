package repository

import (
	"context"

	"smart-patient-room/compliance/models"
)

// LogVital appends a new vital reading. PostgreSQL assigns the BIGSERIAL id,
// which is scanned back so the returned struct is fully populated.
func (q *Queries) LogVital(ctx context.Context, v models.VitalLog) (models.VitalLog, error) {
	err := q.db.QueryRowContext(ctx,
		`INSERT INTO vital_logs (patient_id, heart_rate, oxygen, recorded_at)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
		v.PatientID, v.HeartRate, v.Oxygen, v.Timestamp,
	).Scan(&v.ID)
	return v, err
}

// GetVitalsByPatient returns all vital readings for a patient, newest first.
// This query supports trend analysis and clinical review dashboards.
func (q *Queries) GetVitalsByPatient(ctx context.Context, patientID string) ([]models.VitalLog, error) {
	rows, err := q.db.QueryContext(ctx,
		`SELECT id, patient_id, heart_rate, oxygen, recorded_at
         FROM vital_logs
         WHERE patient_id = $1
         ORDER BY recorded_at DESC`,
		patientID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var logs []models.VitalLog
	for rows.Next() {
		var v models.VitalLog
		if err := rows.Scan(&v.ID, &v.PatientID, &v.HeartRate, &v.Oxygen, &v.Timestamp); err != nil {
			return nil, err
		}
		logs = append(logs, v)
	}
	return logs, rows.Err()
}
