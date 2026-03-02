# Smart Patient Room

A full-stack patient monitoring system consisting of three independent components:

| Component | Technology | Port | Status |
|---|---|---|---|
| **Legacy Vitals Simulator** | Go | `:8080` | Running — serves fake live vitals |
| **Compliance Engine** | Go + PostgreSQL | `:8081` | Running — real DB-backed REST API |
| **Mobile App** | React Native (Expo) | — | Running — polls `:8080` every 3 s |

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Technology Stack](#2-technology-stack)
3. [Full Project Structure](#3-full-project-structure)
4. [Prerequisites](#4-prerequisites)
5. [Component 1 — Legacy Vitals Simulator](#5-component-1--legacy-vitals-simulator)
6. [Component 2 — Compliance Engine](#6-component-2--compliance-engine)
7. [Component 3 — Mobile App](#7-component-3--mobile-app)
8. [Database Schema](#8-database-schema)
9. [API Reference](#9-api-reference)
10. [Data Models](#10-data-models)
11. [Integration Status](#11-integration-status)
12. [Environment Variables](#12-environment-variables)

---

## 1. Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Smart Patient Room                           │
│                                                                      │
│  ┌─────────────────┐          ┌───────────────────────────────────┐  │
│  │  Mobile App     │          │        Go Backend Layer           │  │
│  │  (Expo / RN)    │          │                                   │  │
│  │                 │  fetch   │  ┌─────────────────────────────┐  │  │
│  │  app/index.tsx  │─────────►│  │  Legacy Vitals Simulator    │  │  │
│  │  polls every    │  :8080   │  │  main.go · port 8080        │  │  │
│  │  3 seconds      │◄─────────│  │  Random vitals, in-memory   │  │  │
│  │                 │  JSON    │  └─────────────────────────────┘  │  │
│  │  [NOT YET       │          │                                   │  │
│  │   CONNECTED]    │          │  ┌─────────────────────────────┐  │  │
│  │                 │          │  │  Compliance Engine          │  │  │
│  └─────────────────┘          │  │  compliance/ · port 8081    │  │  │
│                               │  │  Real REST API + Audit Log  │  │  │
│                               │  └──────────────┬──────────────┘  │  │
│                               │                 │ SQL              │  │
│                               └─────────────────┼──────────────────┘  │
│                                                 ▼                   │
│                               ┌─────────────────────────────────┐  │
│                               │         PostgreSQL              │  │
│                               │  Database: smart_patient_room   │  │
│                               │  6 tables + full audit trail    │  │
│                               └─────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
[Nurse opens app]
      │
      ▼
Mobile App (Expo)
  → GET http://192.168.1.123:8080/patient   (every 3 s)
  ← { id, name, heartRate, oxygen, roomNumber }   (random values)
  → renders vitals with red alert if heartRate > 100 or oxygen < 95

[Compliance officer uses REST client / Swagger]
      │
      ▼
Compliance Engine (:8081)
  → POST /patients/{id}/assign-protocol
  → GET  /patients/{id}/tasks
  → POST /tasks/{id}/complete
  ↕  PostgreSQL (all reads/writes persisted)
  → AuditLog written on every mutation
```

---

## 2. Technology Stack

### Backend

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Language | Go | 1.25 | Standard library only (no framework) |
| HTTP Router | `net/http` ServeMux | Go 1.22+ | Method + path pattern matching |
| Database Driver | `github.com/lib/pq` | v1.11.2 | PostgreSQL via `database/sql` |
| Database | PostgreSQL | 14+ | Full ACID, JSONB, TIMESTAMPTZ |
| Static Assets | `//go:embed` | built-in | Swagger UI + OpenAPI baked into binary |

### Frontend

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Framework | React Native | 0.81.5 | New Architecture enabled |
| Platform | Expo | ~54.0.33 | Managed workflow |
| Router | expo-router | ~6.0.23 | File-based routing |
| Language | TypeScript | ~5.9.2 | Strict mode |
| Navigation | React Navigation | v7 | Bottom tabs |
| Animation | react-native-reanimated | ~4.1.1 | |

### Tooling

| Tool | Purpose |
|---|---|
| `go build ./...` | Compile Go services |
| `npx expo start` | Start Metro bundler |
| `psql` | Run SQL migrations |
| Swagger UI | Interactive API docs at `/docs/` |
| Postman | API testing (collection at `/docs/postman.json`) |

---

## 3. Full Project Structure

```
smartpatientroom/
│
├── README.md                        ← You are here
├── go.mod                           ← Go module: smart-patient-room
├── go.sum                           ← Dependency checksums
│
├── main.go                          ← Component 1: Legacy Vitals Simulator
│                                       package main · port 8080
│                                       Serves GET /patient with random vitals
│
├── compliance/                      ← Component 2: Compliance Engine
│   ├── main.go                         Entry point · port 8081
│   ├── README.md                       Detailed backend docs
│   │
│   ├── config/
│   │   └── config.go                   Env-var config (DB_HOST, PORT, etc.)
│   │
│   ├── db/
│   │   ├── db.go                       PostgreSQL connection pool
│   │   ├── seed.go                     Idempotent dev seed data
│   │   └── migrations/
│   │       └── 001_schema.sql          Full PostgreSQL schema + seed INSERTs
│   │
│   ├── models/                         Pure Go structs — no business logic
│   │   ├── patient.go                  Patient { ID, Name, CreatedAt }
│   │   ├── vital_log.go                VitalLog { ID, PatientID, HeartRate, Oxygen, Timestamp }
│   │   ├── protocol.go                 Protocol { ID, Name, DailyDoses, DurationDays, CreatedAt }
│   │   ├── patient_protocol.go         PatientProtocol { ID, PatientID, ProtocolID, StartDate, Status, CreatedAt }
│   │   ├── scheduled_task.go           ScheduledTask { ID, PatientProtocolID, Description, ScheduledTime, Status, CompletedAt }
│   │   └── audit_log.go                AuditLog { ID, EntityID, Action, Timestamp }
│   │
│   ├── repository/                     All SQL — handlers never touch *sql.DB directly
│   │   ├── queries.go                  Shared *Queries struct + sentinel errors
│   │   ├── patient.go                  CreatePatient, GetPatient, PatientExists
│   │   ├── vital_log.go                LogVital, GetVitalsByPatient
│   │   ├── protocol.go                 CreateProtocol, GetProtocol, ProtocolExists
│   │   ├── patient_protocol.go         CreatePatientProtocol, GetPatientProtocols
│   │   ├── scheduled_task.go           BulkCreateScheduledTasks, GetPendingTasksByPatient, CompleteTask
│   │   └── audit_log.go                AddAuditLog, GetAuditLogsByEntity
│   │
│   ├── handlers/                       HTTP layer — one struct per domain
│   │   ├── patient.go                  POST /patients, GET /patients/{id}, POST /patients/{id}/vitals
│   │   ├── compliance.go               POST /protocols, POST assign-protocol, GET tasks, POST complete
│   │   └── docs.go                     GET /docs/, /docs/openapi.json, /docs/postman.json
│   │
│   └── docs/                           Embedded at build time (go:embed)
│       ├── openapi.json                OpenAPI 3.0.3 specification
│       ├── swagger.html                Swagger UI 5.11 (CDN, clinical theme)
│       └── postman_collection.json     10 pre-built Postman requests
│
└── smart-patient-room-app/          ← Component 3: Mobile App
    ├── app.json                        Expo config (version 1.0.0)
    ├── package.json                    npm dependencies
    ├── tsconfig.json                   TypeScript config
    │
    ├── app/
    │   ├── _layout.tsx                 Root layout (Stack navigator + theme)
    │   ├── index.tsx                   ← MAIN SCREEN: polls GET /patient every 3 s
    │   ├── modal.tsx                   Modal screen (placeholder)
    │   └── (tabs)/
    │       ├── _layout.tsx             Tab bar (Home + Explore)
    │       ├── index.tsx               Home tab (placeholder — Expo template)
    │       └── explore.tsx             Explore tab (placeholder — Expo template)
    │
    ├── components/
    │   ├── themed-text.tsx             Dark/light aware Text
    │   ├── themed-view.tsx             Dark/light aware View
    │   ├── parallax-scroll-view.tsx    Parallax header scroll view
    │   ├── hello-wave.tsx              Animated waving hand
    │   ├── haptic-tab.tsx              Tab button with haptic feedback
    │   ├── external-link.tsx           Opens URL in browser
    │   └── ui/
    │       ├── collapsible.tsx         Accordion component
    │       ├── icon-symbol.tsx         SF Symbols / Material Icons wrapper
    │       └── icon-symbol.ios.tsx     iOS-specific SF Symbols impl
    │
    ├── constants/
    │   └── theme.ts                    Color palette + font definitions
    │
    └── hooks/
        ├── use-color-scheme.ts         System dark/light mode
        ├── use-color-scheme.web.ts     Web override
        └── use-theme-color.ts          Theme-aware color selector
```

---

## 4. Prerequisites

| Requirement | Min Version | Check |
|---|---|---|
| Go | 1.22+ | `go version` |
| Node.js | 18+ | `node --version` |
| npm | 9+ | `npm --version` |
| PostgreSQL | 14+ | `psql --version` |
| Expo CLI | Latest | `npx expo --version` |
| Expo Go app | Latest | Install from App Store / Play Store |

---

## 5. Component 1 — Legacy Vitals Simulator

**File:** [main.go](main.go)
**Port:** `:8080`
**Purpose:** A single-file throwaway simulator that serves randomised vitals to the mobile app.

### How it works

```
startup
  └── go simulateVitals()          ← goroutine: updates in-memory patient every 3 s
       └── patient.HeartRate = 60 + rand(40)
           patient.Oxygen    = 95 + rand(5)

GET /patient
  └── RLock → JSON encode patient → RUnlock → 200 OK
```

### Data served

```json
{
  "id":         "1",
  "name":       "Nehal Garg",
  "heartRate":  78,
  "oxygen":     99,
  "roomNumber": "ICU 101"
}
```

### Running

```bash
# From project root
go run main.go

# Output:
# 2026/02/16 21:00:00 Vitals Updated 82 97
# 2026/02/16 21:00:03 Vitals Updated 91 98
# 2026/02/16 21:00:06 Server runnning on port 8080
```

### Endpoint

| Method | Path | Response |
|---|---|---|
| `GET` | `/patient` | `Patient` JSON with random vitals |

### Concurrency model

Uses `sync.RWMutex` — the simulation goroutine takes a write lock, the HTTP handler takes a read lock. Multiple simultaneous reads are safe.

---

## 6. Component 2 — Compliance Engine

**Directory:** [compliance/](compliance/)
**Port:** `:8081`
**Full docs:** [compliance/README.md](compliance/README.md)

### Quick start

```bash
# 1. Create the database
createdb smart_patient_room

# 2. Run migrations (idempotent — safe to re-run)
psql smart_patient_room < compliance/db/migrations/001_schema.sql

# 3. Start the service
go run ./compliance/

# Output:
# PostgreSQL connected: localhost:5432/smart_patient_room
# Seed complete — patients: p-001, p-002 | protocols: proto-001, proto-002
# Compliance Engine  →  http://localhost:8081
# Swagger UI         →  http://localhost:8081/docs/
```

### Seeded test data (available immediately)

| Type | ID | Details |
|---|---|---|
| Patient | `p-001` | Alice Johnson |
| Patient | `p-002` | Bob Martinez |
| Protocol | `proto-001` | Post-Op Recovery — 3 doses/day × 7 days |
| Protocol | `proto-002` | Cardiac Monitoring — 2 doses/day × 14 days |

### Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/patients` | Register patient |
| `GET` | `/patients/{id}` | Get patient |
| `POST` | `/patients/{id}/vitals` | Log vitals reading |
| `POST` | `/protocols` | Create protocol template |
| `POST` | `/patients/{id}/assign-protocol` | Assign protocol → generates tasks |
| `GET` | `/patients/{id}/tasks` | List PENDING tasks |
| `POST` | `/tasks/{id}/complete` | Mark task complete |
| `GET` | `/docs/` | Swagger UI |
| `GET` | `/docs/openapi.json` | OpenAPI 3.0 spec |
| `GET` | `/docs/postman.json` | Postman collection download |

---

## 7. Component 3 — Mobile App

**Directory:** [smart-patient-room-app/](smart-patient-room-app/)
**Platform:** iOS · Android · Web
**Framework:** Expo SDK 54 + React Native 0.81.5

### Quick start

```bash
cd smart-patient-room-app
npm install
npx expo start
```

Then scan the QR code with the **Expo Go** app, or press:
- `i` — open iOS simulator
- `a` — open Android emulator
- `w` — open in browser

### App screens

| Screen | File | Description |
|---|---|---|
| **Main (root)** | [app/index.tsx](smart-patient-room-app/app/index.tsx) | Live vitals monitor — polls `:8080/patient` every 3 s |
| **Home tab** | [app/(tabs)/index.tsx](smart-patient-room-app/app/(tabs)/index.tsx) | Expo template placeholder |
| **Explore tab** | [app/(tabs)/explore.tsx](smart-patient-room-app/app/(tabs)/explore.tsx) | Expo template placeholder |
| **Modal** | [app/modal.tsx](smart-patient-room-app/app/modal.tsx) | Placeholder modal |

### Main screen — vitals monitor

**File:** [app/index.tsx](smart-patient-room-app/app/index.tsx)

```
Component mounts
    │
    └── useEffect → setInterval(3000)
            │
            └── fetch("http://192.168.1.123:8080/patient")
                    │
                    ├── success → setPatient(data) → re-render
                    └── error  → console.error (silent in UI)

Render rules:
    heartRate > 100  →  red + bold  (ALERT)
    heartRate ≤ 100  →  green       (normal)
    oxygen < 95      →  red + bold  (ALERT)
    oxygen ≥ 95      →  green       (normal)
```

### Key configuration

**Hardcoded API URL** — [app/index.tsx:17](smart-patient-room-app/app/index.tsx#L17):
```ts
fetch("http://192.168.1.123:8080/patient")
```

> This is a local network IP. If your machine's IP changes, update this value.
> On a physical device, both the device and the server must be on the **same Wi-Fi network**.
> Use `ipconfig getifaddr en0` (macOS) to find your current IP.

### Navigation structure

```
RootLayout (_layout.tsx)
  └── Stack
        ├── (tabs)/_layout.tsx  →  Bottom tab navigator
        │     ├── index.tsx     →  "Home" tab
        │     └── explore.tsx   →  "Explore" tab
        └── modal.tsx           →  Modal screen
```

### Theme system

**File:** [constants/theme.ts](smart-patient-room-app/constants/theme.ts)

Supports automatic light/dark mode via `useColorScheme()`. Components use `ThemedText` and `ThemedView` to respect the system theme.

---

## 8. Database Schema

> Applies to the **Compliance Engine** only. The Legacy Simulator uses no database.

### Entity-Relationship Diagram

```
┌─────────────┐         ┌───────────────────┐         ┌──────────────┐
│  patients   │         │ patient_protocols  │         │  protocols   │
│─────────────│         │───────────────────│         │──────────────│
│ id (PK)     │──────◄──│ patient_id (FK)   │──►──────│ id (PK)      │
│ name        │         │ id (PK)           │         │ name         │
│ created_at  │         │ protocol_id (FK)  │         │ daily_doses  │
└─────────────┘         │ start_date        │         │ duration_days│
       │                │ status            │         │ created_at   │
       │ 1              │ created_at        │         └──────────────┘
       │                └───────────────────┘
       │ *                        │ 1
       ▼                          │
┌─────────────┐                   │ *
│ vital_logs  │                   ▼
│─────────────│        ┌──────────────────────┐
│ id (BIGSERIAL│        │   scheduled_tasks    │
│ patient_id  │        │──────────────────────│
│ heart_rate  │        │ id (PK)              │
│ oxygen      │        │ patient_protocol_id  │
│ recorded_at │        │ description          │
└─────────────┘        │ scheduled_time       │
                       │ status               │
                       │ completed_at (NULL)  │
                       └──────────────────────┘

Every entity ─────────────────────────────────► audit_logs (APPEND ONLY)
                                                 id, entity_id, action, created_at
```

### Table Reference

#### `patients`
| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `VARCHAR(100)` | PRIMARY KEY | Server-generated (e.g. `p-001`) |
| `name` | `VARCHAR(255)` | NOT NULL | Full name |
| `created_at` | `TIMESTAMPTZ` | DEFAULT NOW() | Registration timestamp |

#### `vital_logs`
| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `BIGSERIAL` | PRIMARY KEY | Auto-increment |
| `patient_id` | `VARCHAR(100)` | FK → patients | Cascade delete |
| `heart_rate` | `INTEGER` | 1 ≤ x ≤ 299 | BPM |
| `oxygen` | `INTEGER` | 0 ≤ x ≤ 100 | SpO₂ % |
| `recorded_at` | `TIMESTAMPTZ` | NOT NULL | Server-set timestamp |

#### `protocols`
| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `VARCHAR(100)` | PRIMARY KEY | |
| `name` | `VARCHAR(255)` | NOT NULL | |
| `daily_doses` | `INTEGER` | > 0 | Doses administered per day |
| `duration_days` | `INTEGER` | > 0 | Total protocol length |
| `created_at` | `TIMESTAMPTZ` | DEFAULT NOW() | |

#### `patient_protocols`
| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `VARCHAR(200)` | PRIMARY KEY | `pp-{patientID}-{protocolID}` |
| `patient_id` | `VARCHAR(100)` | FK → patients | |
| `protocol_id` | `VARCHAR(100)` | FK → protocols | |
| `start_date` | `TIMESTAMPTZ` | NOT NULL | |
| `status` | `VARCHAR(20)` | IN ('ACTIVE','COMPLETED','CANCELLED') | |
| `created_at` | `TIMESTAMPTZ` | DEFAULT NOW() | |

#### `scheduled_tasks`
| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `VARCHAR(300)` | PRIMARY KEY | `{ppID}-d{day}-dose{dose}` (deterministic) |
| `patient_protocol_id` | `VARCHAR(200)` | FK → patient_protocols | |
| `description` | `TEXT` | NOT NULL | e.g. "Post-Op — Day 1, Dose 2" |
| `scheduled_time` | `TIMESTAMPTZ` | NOT NULL | 08:00 + 8h × dose index |
| `status` | `VARCHAR(20)` | IN ('PENDING','COMPLETED','MISSED') | |
| `completed_at` | `TIMESTAMPTZ` | NULL | Set server-side on completion |

#### `audit_logs`
| Column | Type | Notes |
|---|---|---|
| `id` | `VARCHAR(300)` | |
| `entity_id` | `VARCHAR(300)` | ID of the affected record |
| `action` | `VARCHAR(100)` | `PATIENT_REGISTERED`, `VITALS_LOGGED`, `ASSIGNED_PROTOCOL`, `TASK_COMPLETED`, etc. |
| `created_at` | `TIMESTAMPTZ` | Server-set — never client-controlled |

### Indexes

```sql
-- vital_logs
idx_vital_logs_patient_id    ON vital_logs(patient_id)
idx_vital_logs_recorded_at   ON vital_logs(recorded_at DESC)

-- patient_protocols
idx_pp_patient_id            ON patient_protocols(patient_id)
idx_pp_status                ON patient_protocols(status)

-- scheduled_tasks
idx_tasks_pp_id              ON scheduled_tasks(patient_protocol_id)
idx_tasks_status             ON scheduled_tasks(status)
idx_tasks_scheduled_time     ON scheduled_tasks(scheduled_time ASC)

-- audit_logs
idx_audit_entity_id          ON audit_logs(entity_id)
idx_audit_action             ON audit_logs(action)
idx_audit_created_at         ON audit_logs(created_at DESC)
```

---

## 9. API Reference

### Legacy Vitals Simulator (`:8080`)

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| `GET` | `/patient` | None | — | `Patient` JSON |

**Response body:**
```json
{
  "id": "1",
  "name": "Nehal Garg",
  "heartRate": 82,
  "oxygen": 97,
  "roomNumber": "ICU 101"
}
```

---

### Compliance Engine (`:8081`)

All requests/responses use `Content-Type: application/json`. Errors return `text/plain`.

#### POST `/patients` — Register patient

```bash
curl -X POST http://localhost:8081/patients \
  -H "Content-Type: application/json" \
  -d '{"name": "Carol White"}'
```
```json
{ "id": "p-1771304518141425000", "name": "Carol White", "created_at": "2026-02-16T21:00:00Z" }
```

---

#### GET `/patients/{id}` — Get patient

```bash
curl http://localhost:8081/patients/p-001
```
```json
{ "id": "p-001", "name": "Alice Johnson", "created_at": "2026-02-16T00:00:00Z" }
```

---

#### POST `/patients/{id}/vitals` — Log vitals

```bash
curl -X POST http://localhost:8081/patients/p-001/vitals \
  -H "Content-Type: application/json" \
  -d '{"heart_rate": 72, "oxygen": 98}'
```
```json
{ "id": 1, "patient_id": "p-001", "heart_rate": 72, "oxygen": 98, "timestamp": "2026-02-16T21:01:58Z" }
```
> `timestamp` and `patient_id` are always set by the server — client values are ignored.

---

#### POST `/protocols` — Create protocol template

```bash
curl -X POST http://localhost:8081/protocols \
  -H "Content-Type: application/json" \
  -d '{"name": "Antibiotic Course", "daily_doses": 2, "duration_days": 10}'
```
```json
{ "id": "proto-...", "name": "Antibiotic Course", "daily_doses": 2, "duration_days": 10, "created_at": "..." }
```

---

#### POST `/patients/{id}/assign-protocol` — Assign protocol → generate tasks

```bash
curl -X POST http://localhost:8081/patients/p-001/assign-protocol \
  -H "Content-Type: application/json" \
  -d '{"protocol_id": "proto-001", "start_date": "2026-02-16T08:00:00Z"}'
```
```json
{
  "id": "pp-p-001-proto-001",
  "patient_id": "p-001",
  "protocol_id": "proto-001",
  "start_date": "2026-02-16T08:00:00Z",
  "status": "ACTIVE",
  "created_at": "..."
}
```
> Atomically creates `daily_doses × duration_days` `ScheduledTask` rows in a single transaction.
> For `proto-001` (3 doses × 7 days) this generates **21 tasks**.

---

#### GET `/patients/{id}/tasks` — List pending tasks

```bash
curl http://localhost:8081/patients/p-001/tasks
```
```json
[
  {
    "id": "pp-p-001-proto-001-d01-dose01",
    "patient_protocol_id": "pp-p-001-proto-001",
    "description": "Post-Op Recovery Protocol — Day 1, Dose 1",
    "scheduled_time": "2026-02-16T08:00:00Z",
    "status": "PENDING"
  }
]
```
> Ordered by `scheduled_time ASC` — next due task appears first.

---

#### POST `/tasks/{id}/complete` — Mark task complete

```bash
curl -X POST http://localhost:8081/tasks/pp-p-001-proto-001-d01-dose01/complete
```
```json
{
  "id": "pp-p-001-proto-001-d01-dose01",
  "status": "COMPLETED",
  "completed_at": "2026-02-16T21:01:58Z",
  ...
}
```
> Returns `409 Conflict` if the task is already `COMPLETED` or `MISSED`.

---

#### Documentation Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/docs/` | Swagger UI (interactive) |
| `GET` | `/docs/openapi.json` | OpenAPI 3.0.3 specification |
| `GET` | `/docs/postman.json` | Postman collection (download) |

---

## 10. Data Models

### Go Structs (Compliance Engine)

```go
// Patient — central entity
type Patient struct {
    ID        string    `json:"id"`
    Name      string    `json:"name"`
    CreatedAt time.Time `json:"created_at"`
}

// VitalLog — append-only vitals snapshot; ID assigned by PostgreSQL BIGSERIAL
type VitalLog struct {
    ID        int64     `json:"id"`
    PatientID string    `json:"patient_id"`
    HeartRate int       `json:"heart_rate"`
    Oxygen    int       `json:"oxygen"`
    Timestamp time.Time `json:"timestamp"`     // DB column: recorded_at
}

// Protocol — reusable treatment blueprint, not patient-specific
type Protocol struct {
    ID           string    `json:"id"`
    Name         string    `json:"name"`
    DailyDoses   int       `json:"daily_doses"`
    DurationDays int       `json:"duration_days"`
    CreatedAt    time.Time `json:"created_at"`
}

// PatientProtocol — activates a Protocol for a specific Patient
type PatientProtocol struct {
    ID         string    `json:"id"`
    PatientID  string    `json:"patient_id"`
    ProtocolID string    `json:"protocol_id"`
    StartDate  time.Time `json:"start_date"`
    Status     string    `json:"status"`      // ACTIVE | COMPLETED | CANCELLED
    CreatedAt  time.Time `json:"created_at"`
}

// ScheduledTask — one dose event; generated in bulk from PatientProtocol
type ScheduledTask struct {
    ID                string     `json:"id"`
    PatientProtocolID string     `json:"patient_protocol_id"`
    Description       string     `json:"description"`
    ScheduledTime     time.Time  `json:"scheduled_time"`
    Status            string     `json:"status"`              // PENDING | COMPLETED | MISSED
    CompletedAt       *time.Time `json:"completed_at,omitempty"`
}

// AuditLog — append-only compliance trail; never delete or update
type AuditLog struct {
    ID        string    `json:"id"`
    EntityID  string    `json:"entity_id"`
    Action    string    `json:"action"`
    Timestamp time.Time `json:"timestamp"`   // DB column: created_at
}
```

### TypeScript Types (Mobile App)

```ts
// app/index.tsx — the only type used in the frontend today
type Patient = {
    id:         string;
    name:       string;
    heartRate:  number;
    oxygen:     number;
    roomNumber: string;
}
```

### Audit Actions Reference

| Action | Triggered by |
|---|---|
| `PATIENT_REGISTERED` | `POST /patients` |
| `VITALS_LOGGED` | `POST /patients/{id}/vitals` |
| `PROTOCOL_CREATED` | `POST /protocols` |
| `ASSIGNED_PROTOCOL` | `POST /patients/{id}/assign-protocol` |
| `TASK_COMPLETED` | `POST /tasks/{id}/complete` |

---

## 11. Integration Status

| Connection | Status | Notes |
|---|---|---|
| Mobile App → Legacy Simulator | **Connected** | Hardcoded IP `192.168.1.123:8080` |
| Mobile App → Compliance Engine | **Not connected** | No screens built for compliance data |
| Legacy Simulator → Database | **Not connected** | In-memory only |
| Compliance Engine → Database | **Connected** | PostgreSQL, full persistence |

### Current gap

The mobile app (`app/index.tsx`) only polls the legacy simulator for random vitals. The compliance engine — which has real patients, real vitals history, protocols, and tasks — has no frontend consumer yet.

To fully connect the system, the app would need to:
1. Replace `192.168.1.123:8080/patient` with `{YOUR_IP}:8081/patients/{id}`
2. Add screens for task lists, protocol assignment, and compliance dashboards

---

## 12. Environment Variables

### Legacy Simulator (`main.go`)
None — fully hardcoded.

### Compliance Engine (`compliance/`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8081` | HTTP listen port |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `smart_patient_room` | Database name |
| `DB_USER` | `postgres` | Database user |
| `DB_PASSWORD` | `postgres` | Database password |
| `DB_SSLMODE` | `disable` | `disable` for local, `require` for prod |

```bash
# Example: non-default PostgreSQL setup
export DB_HOST=db.hospital.internal
export DB_PASSWORD=s3cr3t
export DB_SSLMODE=require
go run ./compliance/
```

### Mobile App (`smart-patient-room-app/`)
No env vars — API URL is hardcoded in [app/index.tsx:17](smart-patient-room-app/app/index.tsx#L17).

---

## Running Everything Together

```bash
# Terminal 1 — Legacy Vitals Simulator
go run main.go

# Terminal 2 — Compliance Engine (requires PostgreSQL)
createdb smart_patient_room                                          # first time only
psql smart_patient_room < compliance/db/migrations/001_schema.sql   # first time only
go run ./compliance/

# Terminal 3 — Mobile App
cd smart-patient-room-app
npm install                                                          # first time only
npx expo start
```

| Service | URL |
|---|---|
| Legacy vitals | http://localhost:8080/patient |
| Compliance API | http://localhost:8081 |
| Swagger UI | http://localhost:8081/docs/ |
| Mobile app | Scan QR with Expo Go |
