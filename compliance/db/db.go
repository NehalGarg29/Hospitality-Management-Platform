package db

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	// Register the "postgres" driver with database/sql.
	// The blank import triggers the driver's init() function — no direct call needed.
	_ "github.com/lib/pq"

	"smart-patient-room/compliance/config"
)

// Connect opens and validates a connection pool to PostgreSQL.
//
// The returned *sql.DB is safe for concurrent use across goroutines and is
// designed to be shared as a singleton — do NOT create multiple pools.
// Connection pool sizes are conservative defaults; tune SetMaxOpenConns for
// production based on expected concurrent request load.
func Connect(cfg config.DBConfig) (*sql.DB, error) {
	db, err := sql.Open("postgres", cfg.DSN())
	if err != nil {
		return nil, fmt.Errorf("open db connection: %w", err)
	}

	// Pool tuning: 25 open conns, 5 idle, 5-minute lifetime.
	// Connections older than ConnMaxLifetime are retired so load balancers
	// (e.g., PgBouncer) can re-route without hanging goroutines.
	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(5 * time.Minute)
	db.SetConnMaxIdleTime(1 * time.Minute)

	if err := db.Ping(); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("ping db: %w", err)
	}

	log.Printf("PostgreSQL connected: %s:%s/%s", cfg.Host, cfg.Port, cfg.Name)
	return db, nil
}
