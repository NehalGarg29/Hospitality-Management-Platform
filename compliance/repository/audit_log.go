package repository

import (
	"context"

	"smart-patient-room/compliance/models"
)

// AddAuditLog appends a single audit entry. This must be the ONLY way audit logs
// are created — there are no Update or Delete methods on this table by design.
// If the insert fails we log it but should not fail the parent request, since
// the primary business operation has already committed.
func (q *Queries) AddAuditLog(ctx context.Context, entry models.AuditLog) error {
	_, err := q.db.ExecContext(ctx,
		`INSERT INTO audit_logs (id, entity_id, action, created_at)
         VALUES ($1, $2, $3, $4)`,
		entry.ID, entry.EntityID, entry.Action, entry.Timestamp,
	)
	return err
}

// GetAuditLogsByEntity returns all audit entries for a given entity, newest first.
// Used by compliance officers to reconstruct the full history of a patient,
// protocol, or task.
func (q *Queries) GetAuditLogsByEntity(ctx context.Context, entityID string) ([]models.AuditLog, error) {
	rows, err := q.db.QueryContext(ctx,
		`SELECT id, entity_id, action, created_at
         FROM audit_logs
         WHERE entity_id = $1
         ORDER BY created_at DESC`,
		entityID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var logs []models.AuditLog
	for rows.Next() {
		var l models.AuditLog
		if err := rows.Scan(&l.ID, &l.EntityID, &l.Action, &l.Timestamp); err != nil {
			return nil, err
		}
		logs = append(logs, l)
	}
	return logs, rows.Err()
}
