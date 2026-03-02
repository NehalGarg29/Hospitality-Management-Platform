package db

import (
	"context"
	"database/sql"
	"log"
	"time"
)

// Seed inserts well-known development records if they do not already exist.
// ON CONFLICT DO NOTHING makes each INSERT idempotent — safe to call on every startup.
// Never use this in production; use proper migration tooling with role-separated access.
func Seed(database *sql.DB) {
	ctx := context.Background()
	now := time.Now()

	type patient struct{ id, name string }
	for _, p := range []patient{
		{"p-001", "Alice Johnson"},
		{"p-002", "Bob Martinez"},
	} {
		if _, err := database.ExecContext(ctx,
			`INSERT INTO patients (id, name, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
			p.id, p.name, now,
		); err != nil {
			log.Printf("seed patients: %v", err)
		}
	}

	type protocol struct {
		id, name     string
		doses, days  int
	}
	for _, p := range []protocol{
		{"proto-001", "Post-Op Recovery Protocol", 3, 7},
		{"proto-002", "Cardiac Monitoring Protocol", 2, 14},
	} {
		if _, err := database.ExecContext(ctx,
			`INSERT INTO protocols (id, name, daily_doses, duration_days, created_at)
             VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
			p.id, p.name, p.doses, p.days, now,
		); err != nil {
			log.Printf("seed protocols: %v", err)
		}
	}

	type auditSeed struct{ id, entityID, action string }
	for _, a := range []auditSeed{
		{"al-seed-p001", "p-001", "PATIENT_REGISTERED"},
		{"al-seed-p002", "p-002", "PATIENT_REGISTERED"},
		{"al-seed-proto001", "proto-001", "PROTOCOL_CREATED"},
		{"al-seed-proto002", "proto-002", "PROTOCOL_CREATED"},
	} {
		_, _ = database.ExecContext(ctx,
			`INSERT INTO audit_logs (id, entity_id, action, created_at) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
			a.id, a.entityID, a.action, now,
		)
	}

	log.Println("Seed complete — patients: p-001, p-002 | protocols: proto-001, proto-002")
}
