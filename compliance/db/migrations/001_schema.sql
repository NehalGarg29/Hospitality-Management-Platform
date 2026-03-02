-- ============================================================
-- Smart Patient Room — Compliance Engine
-- Migration 001: Initial Schema
-- ============================================================
-- Run with:
--   psql -d smart_patient_room -f compliance/db/migrations/001_schema.sql
--
-- To roll back (destructive!):
--   DROP TABLE audit_logs, scheduled_tasks, patient_protocols, vital_logs, protocols, patients CASCADE;
-- ============================================================

-- ============================================================
-- PATIENTS
-- Central entity. Every other table references this one.
-- ============================================================
CREATE TABLE IF NOT EXISTS patients (
    id          VARCHAR(100) PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- VITAL LOGS
-- Append-only vitals history. Never update or delete rows here —
-- historical readings are required for clinical audit trails.
-- ============================================================
CREATE TABLE IF NOT EXISTS vital_logs (
    id          BIGSERIAL    PRIMARY KEY,
    patient_id  VARCHAR(100) NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    heart_rate  INTEGER      NOT NULL CHECK (heart_rate > 0 AND heart_rate < 300),
    oxygen      INTEGER      NOT NULL CHECK (oxygen >= 0    AND oxygen <= 100),
    recorded_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vital_logs_patient_id   ON vital_logs(patient_id);
CREATE INDEX IF NOT EXISTS idx_vital_logs_recorded_at  ON vital_logs(recorded_at DESC);

-- ============================================================
-- PROTOCOLS
-- Reusable treatment templates. A protocol defines *how* a
-- patient should be treated (dose frequency + duration).
-- It is not patient-specific until it is assigned.
-- ============================================================
CREATE TABLE IF NOT EXISTS protocols (
    id            VARCHAR(100) PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    daily_doses   INTEGER      NOT NULL CHECK (daily_doses > 0),
    duration_days INTEGER      NOT NULL CHECK (duration_days > 0),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PATIENT PROTOCOLS
-- Join entity that activates a Protocol for a specific Patient.
-- Creating this record triggers ScheduledTask generation.
-- ============================================================
CREATE TABLE IF NOT EXISTS patient_protocols (
    id          VARCHAR(200) PRIMARY KEY,
    patient_id  VARCHAR(100) NOT NULL REFERENCES patients(id),
    protocol_id VARCHAR(100) NOT NULL REFERENCES protocols(id),
    start_date  TIMESTAMPTZ  NOT NULL,
    -- ACTIVE  → tasks are pending / in progress
    -- COMPLETED → all tasks have reached a terminal state
    -- CANCELLED → assignment was revoked before completion
    status      VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE'
                             CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pp_patient_id ON patient_protocols(patient_id);
CREATE INDEX IF NOT EXISTS idx_pp_status     ON patient_protocols(status);

-- ============================================================
-- SCHEDULED TASKS
-- Concrete, time-bound actions derived from a PatientProtocol.
-- Each task represents one dose administration event.
-- The status lifecycle is: PENDING → COMPLETED | MISSED.
-- "Missed" is set by a background job when ScheduledTime passes
-- without a completion being recorded (not yet implemented).
-- ============================================================
CREATE TABLE IF NOT EXISTS scheduled_tasks (
    id                   VARCHAR(300) PRIMARY KEY,
    patient_protocol_id  VARCHAR(200) NOT NULL REFERENCES patient_protocols(id),
    description          TEXT         NOT NULL,
    scheduled_time       TIMESTAMPTZ  NOT NULL,
    -- PENDING   → not yet actioned
    -- COMPLETED → dose administered, CompletedAt is set
    -- MISSED    → ScheduledTime passed without completion
    status               VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                                      CHECK (status IN ('PENDING', 'COMPLETED', 'MISSED')),
    completed_at         TIMESTAMPTZ  -- NULL while PENDING or MISSED
);

CREATE INDEX IF NOT EXISTS idx_tasks_pp_id          ON scheduled_tasks(patient_protocol_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status         ON scheduled_tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_scheduled_time ON scheduled_tasks(scheduled_time ASC);

-- ============================================================
-- AUDIT LOGS
-- Append-only compliance trail. NEVER delete or update rows.
-- Required to answer: "who changed what entity, and when?"
-- This table is the source of truth for regulatory audits
-- (e.g., HIPAA audit controls under 45 CFR § 164.312(b)).
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id         VARCHAR(300) PRIMARY KEY,
    entity_id  VARCHAR(300) NOT NULL,   -- ID of the object that was affected
    action     VARCHAR(100) NOT NULL,   -- Verb in SCREAMING_SNAKE_CASE
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_entity_id  ON audit_logs(entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_action     ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at DESC);

-- ============================================================
-- SEED DATA
-- Well-known records for local development and demos.
-- ON CONFLICT DO NOTHING makes this idempotent — safe to re-run.
-- ============================================================
INSERT INTO patients (id, name) VALUES
    ('p-001', 'Alice Johnson'),
    ('p-002', 'Bob Martinez')
ON CONFLICT DO NOTHING;

INSERT INTO protocols (id, name, daily_doses, duration_days) VALUES
    ('proto-001', 'Post-Op Recovery Protocol',   3,  7),
    ('proto-002', 'Cardiac Monitoring Protocol', 2, 14)
ON CONFLICT DO NOTHING;

INSERT INTO audit_logs (id, entity_id, action) VALUES
    ('al-seed-p001',    'p-001',     'PATIENT_REGISTERED'),
    ('al-seed-p002',    'p-002',     'PATIENT_REGISTERED'),
    ('al-seed-proto001','proto-001', 'PROTOCOL_CREATED'),
    ('al-seed-proto002','proto-002', 'PROTOCOL_CREATED')
ON CONFLICT DO NOTHING;
