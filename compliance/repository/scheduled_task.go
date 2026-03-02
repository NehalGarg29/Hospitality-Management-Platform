package repository

import (
	"context"
	"database/sql"
	"time"

	"smart-patient-room/compliance/models"
)

// BulkCreateScheduledTasks inserts all tasks for a protocol assignment in a single
// transaction. A partial failure rolls everything back so the DB never ends up with
// an incomplete task set — the caller can retry the whole assign-protocol operation.
func (q *Queries) BulkCreateScheduledTasks(ctx context.Context, tasks []models.ScheduledTask) error {
	tx, err := q.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback() // no-op if Commit succeeds

	stmt, err := tx.PrepareContext(ctx,
		`INSERT INTO scheduled_tasks (id, patient_protocol_id, description, scheduled_time, status)
         VALUES ($1, $2, $3, $4, $5)`,
	)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, t := range tasks {
		if _, err := stmt.ExecContext(ctx,
			t.ID, t.PatientProtocolID, t.Description, t.ScheduledTime, t.Status,
		); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// GetPendingTasksByPatient returns all PENDING tasks for a patient, ordered by
// scheduled time ascending so the next due task appears first.
// The JOIN through patient_protocols lets us filter by patient without storing
// patient_id redundantly on every task row.
func (q *Queries) GetPendingTasksByPatient(ctx context.Context, patientID string) ([]models.ScheduledTask, error) {
	rows, err := q.db.QueryContext(ctx, `
		SELECT st.id, st.patient_protocol_id, st.description, st.scheduled_time,
		       st.status, st.completed_at
		FROM   scheduled_tasks st
		JOIN   patient_protocols pp ON st.patient_protocol_id = pp.id
		WHERE  pp.patient_id = $1
		  AND  st.status = 'PENDING'
		ORDER  BY st.scheduled_time ASC`,
		patientID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tasks []models.ScheduledTask
	for rows.Next() {
		var t models.ScheduledTask
		var completedAt sql.NullTime
		if err := rows.Scan(
			&t.ID, &t.PatientProtocolID, &t.Description,
			&t.ScheduledTime, &t.Status, &completedAt,
		); err != nil {
			return nil, err
		}
		if completedAt.Valid {
			t.CompletedAt = &completedAt.Time
		}
		tasks = append(tasks, t)
	}
	return tasks, rows.Err()
}

// GetTask fetches a single task by primary key.
func (q *Queries) GetTask(ctx context.Context, taskID string) (models.ScheduledTask, error) {
	var t models.ScheduledTask
	var completedAt sql.NullTime
	err := q.db.QueryRowContext(ctx,
		`SELECT id, patient_protocol_id, description, scheduled_time, status, completed_at
         FROM scheduled_tasks WHERE id = $1`,
		taskID,
	).Scan(&t.ID, &t.PatientProtocolID, &t.Description, &t.ScheduledTime, &t.Status, &completedAt)
	if err == sql.ErrNoRows {
		return t, ErrNotFound
	}
	if err != nil {
		return t, err
	}
	if completedAt.Valid {
		t.CompletedAt = &completedAt.Time
	}
	return t, nil
}

// CompleteTask atomically transitions a PENDING task to COMPLETED.
//
// The UPDATE only matches rows where status = 'PENDING', so concurrent calls
// are safe — only one will get RowsAffected == 1. If zero rows are affected we
// distinguish between "not found" and "already terminal" so the handler can
// return the right HTTP status (404 vs 409).
func (q *Queries) CompleteTask(ctx context.Context, taskID string) (models.ScheduledTask, error) {
	now := time.Now()

	result, err := q.db.ExecContext(ctx,
		`UPDATE scheduled_tasks
         SET status = 'COMPLETED', completed_at = $2
         WHERE id = $1 AND status = 'PENDING'`,
		taskID, now,
	)
	if err != nil {
		return models.ScheduledTask{}, err
	}

	affected, err := result.RowsAffected()
	if err != nil {
		return models.ScheduledTask{}, err
	}

	if affected == 0 {
		// Zero rows updated — either the task doesn't exist or it's not PENDING.
		task, fetchErr := q.GetTask(ctx, taskID)
		if fetchErr != nil {
			return models.ScheduledTask{}, ErrNotFound
		}
		return task, ErrTaskNotPending
	}

	return q.GetTask(ctx, taskID)
}
