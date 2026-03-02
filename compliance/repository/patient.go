package repository

import (
	"context"
	"database/sql"

	"smart-patient-room/compliance/models"
)

// CreatePatient inserts a new patient row. Returns a pq unique-violation error
// if a patient with the same ID already exists — callers should handle it as 409.
func (q *Queries) CreatePatient(ctx context.Context, p models.Patient) error {
	_, err := q.db.ExecContext(ctx,
		`INSERT INTO patients (id, name, created_at) VALUES ($1, $2, $3)`,
		p.ID, p.Name, p.CreatedAt,
	)
	return err
}

// GetPatient fetches a single patient by primary key. Returns ErrNotFound if absent.
func (q *Queries) GetPatient(ctx context.Context, id string) (models.Patient, error) {
	var p models.Patient
	err := q.db.QueryRowContext(ctx,
		`SELECT id, name, created_at FROM patients WHERE id = $1`,
		id,
	).Scan(&p.ID, &p.Name, &p.CreatedAt)
	if err == sql.ErrNoRows {
		return p, ErrNotFound
	}
	return p, err
}

// PatientExists is a cheap existence check used before writes that require a
// valid patient_id FK. Avoids loading the full row when only presence matters.
func (q *Queries) PatientExists(ctx context.Context, id string) (bool, error) {
	var exists bool
	err := q.db.QueryRowContext(ctx,
		`SELECT EXISTS(SELECT 1 FROM patients WHERE id = $1)`,
		id,
	).Scan(&exists)
	return exists, err
}
