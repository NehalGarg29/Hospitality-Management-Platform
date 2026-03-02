package repository

import (
	"database/sql"
	"errors"
)

// Queries holds a reference to the shared PostgreSQL connection pool.
// All DB methods are defined as receivers on this struct, split across files
// by entity domain (patient.go, vital_log.go, etc.) for readability.
// Because *sql.DB is goroutine-safe, a single Queries instance can be shared
// across all HTTP handlers without additional locking.
type Queries struct {
	db *sql.DB
}

// New creates a Queries bound to the given connection pool.
func New(db *sql.DB) *Queries {
	return &Queries{db: db}
}

// Sentinel errors — use errors.Is() in handlers to map to HTTP status codes.
var (
	// ErrNotFound is returned when a SELECT finds no matching row.
	ErrNotFound = errors.New("record not found")

	// ErrTaskNotPending is returned by CompleteTask when the task exists
	// but is already COMPLETED or MISSED — idempotent callers can ignore it.
	ErrTaskNotPending = errors.New("task is not in PENDING state")
)
