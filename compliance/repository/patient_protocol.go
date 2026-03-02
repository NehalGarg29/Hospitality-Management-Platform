package repository

import (
	"context"

	"smart-patient-room/compliance/models"
)

// CreatePatientProtocol records a new protocol assignment.
// The caller is responsible for generating ScheduledTasks after this succeeds.
func (q *Queries) CreatePatientProtocol(ctx context.Context, pp models.PatientProtocol) error {
	_, err := q.db.ExecContext(ctx,
		`INSERT INTO patient_protocols (id, patient_id, protocol_id, start_date, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
		pp.ID, pp.PatientID, pp.ProtocolID, pp.StartDate, pp.Status, pp.CreatedAt,
	)
	return err
}

// GetPatientProtocols returns all protocol assignments for a given patient.
func (q *Queries) GetPatientProtocols(ctx context.Context, patientID string) ([]models.PatientProtocol, error) {
	rows, err := q.db.QueryContext(ctx,
		`SELECT id, patient_id, protocol_id, start_date, status, created_at
         FROM patient_protocols
         WHERE patient_id = $1
         ORDER BY created_at DESC`,
		patientID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var pps []models.PatientProtocol
	for rows.Next() {
		var pp models.PatientProtocol
		if err := rows.Scan(&pp.ID, &pp.PatientID, &pp.ProtocolID, &pp.StartDate, &pp.Status, &pp.CreatedAt); err != nil {
			return nil, err
		}
		pps = append(pps, pp)
	}
	return pps, rows.Err()
}
