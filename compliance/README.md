# Smart Patient Room — Compliance Engine

A production-grade Multi-Entity Health Monitoring & Compliance REST API built in Go, backed by PostgreSQL.

- **Port:** `8000` (legacy vitals simulator stays on `8080`)
- **Swagger UI:** `http://localhost:8000/docs/`
- **Postman collection:** `GET http://localhost:8000/docs/postman.json`

---

## Architecture

```
HTTP Request
    │
    ▼
compliance/main.go          ← entry point, router, go:embed static assets
    │
    ├── handlers/
    │   ├── patient.go      ← POST /patients, GET /patients/{id}, POST /patients/{id}/vitals
    │   ├── compliance.go   ← POST /protocols, POST /patients/{id}/assign-protocol,
    │   │                      GET /patients/{id}/tasks, POST /tasks/{id}/complete
    │   └── docs.go         ← GET /docs/, /docs/openapi.json, /docs/postman.json
    │
    ├── repository/         ← all SQL lives here — handlers never touch sql.DB directly
    │   ├── queries.go      ← shared *sql.DB + sentinel errors
    │   ├── patient.go
    │   ├── vital_log.go
    │   ├── protocol.go
    │   ├── patient_protocol.go
    │   ├── scheduled_task.go
    │   └── audit_log.go
    │
    ├── models/             ← pure Go structs, no business logic
    │   ├── patient.go
    │   ├── vital_log.go
    │   ├── protocol.go
    │   ├── patient_protocol.go
    │   ├── scheduled_task.go
    │   └── audit_log.go
    │
    ├── config/config.go    ← env-var based configuration
    ├── db/
    │   ├── db.go           ← PostgreSQL connection pool
    │   ├── seed.go         ← idempotent dev seed data
    │   └── migrations/
    │       └── 001_schema.sql
    └── docs/               ← embedded at build time via go:embed
        ├── openapi.json
        ├── swagger.html
        └── postman_collection.json
```

---

## Database Schema

### Entity-Relationship Diagram

```
┌─────────────┐         ┌───────────────────┐         ┌─────────────┐
│  patients   │ 1──────< │ patient_protocols │ >──────1 │  protocols  │
│─────────────│         │───────────────────│         │─────────────│
│ id (PK)     │         │ id (PK)           │         │ id (PK)     │
│ name        │         │ patient_id (FK)   │         │ name        │
│ created_at  │         │ protocol_id (FK)  │         │ daily_doses │
└─────────────┘         │ start_date        │         │ duration_days│
       │                │ status            │         │ created_at  │
       │                │ created_at        │         └─────────────┘
       │                └───────────────────┘
       │                         │
       │ 1                       │ 1
       │                         │
       ▼ *                       ▼ *
┌─────────────┐         ┌─────────────────┐
│ vital_logs  │         │ scheduled_tasks │
│─────────────│         │─────────────────│
│ id (BIGSERIAL│         │ id (PK)         │
│ patient_id  │         │ patient_protocol_id (FK) │
│ heart_rate  │         │ description     │
│ oxygen      │         │ scheduled_time  │
│ recorded_at │         │ status          │
└─────────────┘         │ completed_at    │
                        └─────────────────┘

All entities ──────────────────────────────────► audit_logs
                                                  (append-only)
```

### Table Descriptions

| Table | Purpose | Key Constraint |
|---|---|---|
| `patients` | Central entity — every other table references this | `name NOT NULL` |
| `vital_logs` | Append-only vitals history; BIGSERIAL PK | `heart_rate` 1–299, `oxygen` 0–100 |
| `protocols` | Reusable treatment template; not patient-specific | `daily_doses > 0`, `duration_days > 0` |
| `patient_protocols` | Activates a protocol for a patient | `status IN ('ACTIVE','COMPLETED','CANCELLED')` |
| `scheduled_tasks` | One row per dose event; generated in bulk | `status IN ('PENDING','COMPLETED','MISSED')` |
| `audit_logs` | Append-only compliance trail | Never delete or update — regulatory requirement |

### Column-to-Model Mapping

| DB Table | DB Column | Go Model | Go Field |
|---|---|---|---|
| `vital_logs` | `recorded_at` | `models.VitalLog` | `Timestamp` |
| `audit_logs` | `created_at` | `models.AuditLog` | `Timestamp` |
| `patient_protocols` | `status` | `models.PatientProtocol` | `Status` (string enum) |
| `scheduled_tasks` | `completed_at` | `models.ScheduledTask` | `*CompletedAt` (nullable) |

---

## Setup

### Prerequisites

- Go 1.22+
- PostgreSQL 14+

### 1 — Install PostgreSQL (macOS)

```bash
brew install postgresql@16
brew services start postgresql@16
```

### 2 — Create the database and run migrations

```bash
createdb smart_patient_room
psql smart_patient_room < compliance/db/migrations/001_schema.sql
```

The migration script is idempotent (`CREATE TABLE IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) — safe to re-run.

### 3 — Environment variables

All variables have safe local-dev defaults; only override for non-default setups.

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `smart_patient_room` | Database name |
| `DB_USER` | `postgres` | Database user |
| `DB_PASSWORD` | `postgres` | Database password |
| `DB_SSLMODE` | `disable` | `disable` for local, `require` for prod |
| `PORT` | `8000` | HTTP listen port |

```bash
# Example for a non-default setup:
export DB_HOST=db.mycompany.internal
export DB_PASSWORD=s3cr3t
export DB_SSLMODE=require
```

### 4 — Start the service

```bash
go run ./compliance/
```

Expected output:
```
2026/02/16 21:00:00 PostgreSQL connected: localhost:5432/smart_patient_room
2026/02/16 21:00:00 Seed complete — patients: p-001, p-002 | protocols: proto-001, proto-002
2026/02/16 21:00:00 Compliance Engine  →  http://localhost:8000
2026/02/16 21:00:00 Swagger UI         →  http://localhost:8000/docs/
2026/02/16 21:00:00 OpenAPI spec       →  http://localhost:8000/docs/openapi.json
2026/02/16 21:00:00 Postman collection →  http://localhost:8000/docs/postman.json
```

---

## API Reference

All endpoints return `Content-Type: application/json`. Errors return `text/plain` with the appropriate HTTP status.

| Method | Path | Description | Audit Action |
|---|---|---|---|
| `POST` | `/patients` | Register a patient | `PATIENT_REGISTERED` |
| `GET` | `/patients/{id}` | Get patient details | — |
| `POST` | `/patients/{id}/vitals` | Log a vitals reading | `VITALS_LOGGED` |
| `POST` | `/protocols` | Create a protocol template | `PROTOCOL_CREATED` |
| `POST` | `/patients/{id}/assign-protocol` | Assign protocol → generates tasks | `ASSIGNED_PROTOCOL` |
| `GET` | `/patients/{id}/tasks` | List PENDING tasks | — |
| `POST` | `/tasks/{id}/complete` | Mark task COMPLETED | `TASK_COMPLETED` |
| `GET` | `/docs/` | Swagger UI | — |
| `GET` | `/docs/openapi.json` | OpenAPI 3.0 spec | — |
| `GET` | `/docs/postman.json` | Download Postman collection | — |

### Quick curl Workflow

```bash
BASE=http://localhost:8000

# 1. Get seeded patient
curl $BASE/patients/p-001

# 2. Log vitals
curl -X POST $BASE/patients/p-001/vitals \
  -H "Content-Type: application/json" \
  -d '{"heart_rate":72,"oxygen":98}'

# 3. Assign protocol (generates 3×7=21 tasks)
curl -X POST $BASE/patients/p-001/assign-protocol \
  -H "Content-Type: application/json" \
  -d '{"protocol_id":"proto-001","start_date":"2026-02-16T08:00:00Z"}'

# 4. List pending tasks
curl $BASE/patients/p-001/tasks

# 5. Complete a task (replace TASK_ID with an id from step 4)
curl -X POST $BASE/tasks/TASK_ID/complete
```

---

## Seeded Test Data

Available immediately after running migrations — no API calls needed.

| Resource | ID | Details |
|---|---|---|
| Patient | `p-001` | Alice Johnson |
| Patient | `p-002` | Bob Martinez |
| Protocol | `proto-001` | Post-Op Recovery — 3 doses/day, 7 days |
| Protocol | `proto-002` | Cardiac Monitoring — 2 doses/day, 14 days |

---

## Compliance Design Decisions

### Audit Log
The `audit_logs` table is **append-only**. There are no `UPDATE` or `DELETE` methods in `repository/audit_log.go` by design. This satisfies regulatory requirements like HIPAA 45 CFR § 164.312(b) (Audit Controls). Every significant action — registration, vitals logging, protocol assignment, task completion — writes an audit entry.

### Atomic Task Completion
`CompleteTask` uses `UPDATE … WHERE id=$1 AND status='PENDING'` and checks `RowsAffected`. If zero rows are affected, it distinguishes between "task not found" (→ 404) and "task already in terminal state" (→ 409 Conflict). This makes concurrent completion requests safe.

### Bulk Task Generation in a Transaction
`BulkCreateScheduledTasks` wraps all `INSERT`s in a single transaction. Either all tasks for a protocol assignment are created or none are — preventing partial schedules that would be undetectable via the tasks list.

### Vitals as Append-Only Log
`vital_logs` never overwrites existing rows. Historical readings are required for clinical review; overwriting would destroy the temporal record. The `recorded_at` timestamp is always set server-side to prevent client timestamp injection.

---

## Project Structure (Full)

```
smartpatientroom/
├── main.go                          ← Legacy vitals simulator (port 8080)
├── go.mod
├── compliance/                      ← Compliance Engine (port 8000)
│   ├── main.go
│   ├── config/config.go
│   ├── db/
│   │   ├── db.go
│   │   ├── seed.go
│   │   └── migrations/001_schema.sql
│   ├── models/
│   │   ├── patient.go
│   │   ├── vital_log.go
│   │   ├── protocol.go
│   │   ├── patient_protocol.go
│   │   ├── scheduled_task.go
│   │   └── audit_log.go
│   ├── repository/
│   │   ├── queries.go
│   │   ├── patient.go
│   │   ├── vital_log.go
│   │   ├── protocol.go
│   │   ├── patient_protocol.go
│   │   ├── scheduled_task.go
│   │   └── audit_log.go
│   ├── handlers/
│   │   ├── patient.go
│   │   ├── compliance.go
│   │   └── docs.go
│   ├── docs/
│   │   ├── openapi.json
│   │   ├── swagger.html
│   │   └── postman_collection.json
│   └── README.md
└── smart-patient-room-app/          ← React Native frontend
```
