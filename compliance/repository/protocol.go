package repository

import (
	"context"
	"database/sql"

	"smart-patient-room/compliance/models"
)

// CreateProtocol inserts a new protocol template.
func (q *Queries) CreateProtocol(ctx context.Context, p models.Protocol) error {
	_, err := q.db.ExecContext(ctx,
		`INSERT INTO protocols (id, name, daily_doses, duration_days, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
		p.ID, p.Name, p.DailyDoses, p.DurationDays, p.CreatedAt,
	)
	return err
}

// GetProtocol fetches a protocol by primary key. Returns ErrNotFound if absent.
func (q *Queries) GetProtocol(ctx context.Context, id string) (models.Protocol, error) {
	var p models.Protocol
	err := q.db.QueryRowContext(ctx,
		`SELECT id, name, daily_doses, duration_days, created_at
         FROM protocols WHERE id = $1`,
		id,
	).Scan(&p.ID, &p.Name, &p.DailyDoses, &p.DurationDays, &p.CreatedAt)
	if err == sql.ErrNoRows {
		return p, ErrNotFound
	}
	return p, err
}

// ProtocolExists is a lightweight guard used before assigning a protocol.
func (q *Queries) ProtocolExists(ctx context.Context, id string) (bool, error) {
	var exists bool
	err := q.db.QueryRowContext(ctx,
		`SELECT EXISTS(SELECT 1 FROM protocols WHERE id = $1)`,
		id,
	).Scan(&exists)
	return exists, err
}
