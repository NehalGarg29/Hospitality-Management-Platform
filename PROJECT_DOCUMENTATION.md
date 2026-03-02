# Smart Patient Room Project Documentation

This document provides a comprehensive guide to the Smart Patient Room project, including startup instructions, API documentation, and UI navigation.

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [Getting Started](#2-getting-started)
3. [Backend API Documentation](#3-backend-api-documentation)
4. [UI Navigation Guide](#4-ui-navigation-guide)
5. [Troubleshooting](#5-troubleshooting)

---

## 1. Project Overview

The Smart Patient Room is a full-stack application designed to monitor patient vitals and manage compliance protocols. It consists of three main components:

1.  **Legacy Vitals Simulator**: A simple Go service that generates random vitals data.
2.  **Compliance Engine**: A robust Go + PostgreSQL backend for managing patients, protocols, and tasks.
3.  **Mobile App**: A React Native (Expo) application for nurses and compliance officers.

---

## 2. Getting Started

### Prerequisites
*   **Go**: Version 1.22 or higher
*   **Node.js**: Version 18 or higher
*   **PostgreSQL**: Version 14 or higher
*   **Expo CLI**: `npm install -g expo-cli`

### Step 1: Database Setup (Compliance Engine)
The Compliance Engine requires a PostgreSQL database.

1.  Create the database:
    ```bash
    createdb smart_patient_room
    ```
2.  Run the migration script to set up the schema and seed data:
    ```bash
    psql smart_patient_room < compliance/db/migrations/001_schema.sql
    ```

### Step 2: Start the Backend Services

**Terminal 1: Legacy Vitals Simulator**
```bash
# From project root
go run main.go
```
*   **Port**: `:8080`
*   **URL**: `http://localhost:8080/patient`

**Terminal 2: Compliance Engine**
```bash
# From project root
go run ./compliance/
```
*   **Port**: `:8000` (Default)
*   **Swagger UI**: `http://localhost:8000/docs/`
*   **Note**: You can change the port using the `PORT` environment variable (e.g., `PORT=8081 go run ./compliance/`).

### Step 3: Start the Mobile App

**Terminal 3: Expo Frontend**
```bash
# From project root
cd smart-patient-room-app
npm install
npx expo start
```
*   Press `i` to open in iOS Simulator, `a` for Android Emulator, or scan the QR code with the Expo Go app.

---

## 3. Backend API Documentation

### A. Legacy Vitals Simulator (`:8080`)
*   **GET /patient**: Returns a JSON object with random patient vitals (Heart Rate, Oxygen, etc.).

### B. Compliance Engine (`:8000`)
Full interactive documentation is available at `http://localhost:8000/docs/`.

#### Key Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **Patients** | | |
| `POST` | `/patients` | Register a new patient. |
| `GET` | `/patients/{id}` | Get details of a specific patient. |
| `POST` | `/patients/{id}/vitals` | Log vital signs for a patient. |
| **Protocols** | | |
| `POST` | `/protocols` | Create a new compliance protocol template. |
| `POST` | `/patients/{id}/assign-protocol` | Assign a protocol to a patient (generates tasks). |
| **Tasks** | | |
| `GET` | `/patients/{id}/tasks` | Get pending tasks for a patient. |
| `POST` | `/tasks/{id}/complete` | Mark a scheduled task as complete. |

#### Data Models
*   **Patient**: `{ id, name, created_at }`
*   **VitalLog**: `{ id, patient_id, heart_rate, oxygen, timestamp }`
*   **Protocol**: `{ id, name, daily_doses, duration_days }`
*   **ScheduledTask**: `{ id, description, scheduled_time, status }`

---

## 4. UI Navigation Guide

The Mobile App is built with React Native and Expo Router. Here is how to navigate the interface:

### 1. Main Tab Navigation
The app uses a bottom tab bar for primary navigation:

*   **Vitals Tab (♥ Icon)**:
    *   **Screen**: `app/(tabs)/index.tsx`
    *   **Function**: Displays live patient vitals.
    *   **Behavior**: Polls the Legacy Vitals Simulator every 3 seconds. Shows Red/Bold alerts for abnormal values (Heart Rate > 100, Oxygen < 95).

*   **Compliance Tab (Shield Icon)**:
    *   **Screen**: `app/(tabs)/compliance.tsx` (Note: File name inferred from layout, check `app/(tabs)/compliance.tsx` if it exists, otherwise it might be a placeholder).
    *   **Function**: Dashboard for compliance status and tasks.

### 2. Other Screens
*   **Patient Details**:
    *   **Route**: `/patient/[id]`
    *   **Access**: Tap on a patient from a list (if implemented) or deep link. Shows detailed history and logs.
*   **Create Protocol**:
    *   **Route**: `/create-protocol`
    *   **Function**: Form to create new compliance protocols.
*   **Modal**:
    *   **Route**: `/modal`
    *   **Use Case**: Temporary information or confirmation dialogs.

### 3. Navigation Structure
```
Root Stack
├── (tabs)
│   ├── index (Vitals)
│   ├── compliance (Compliance)
├── patient/[id] (Patient Details)
├── create-protocol (Create Protocol)
└── modal (Modal)
```

---

## 5. Troubleshooting

*   **Port Conflicts**: If port `8000` or `8080` is in use, modify the `PORT` environment variable for the Go services.
    *   Example: `PORT=8082 go run ./compliance/`
*   **App Network Error**: If the app cannot connect to the backend:
    *   Ensure your computer and phone are on the **same Wi-Fi**.
    *   Update the hardcoded IP address in `app/index.tsx` (e.g., `http://192.168.1.123:8080/patient`) to match your computer's local IP.
*   **Database Connection Refused**:
    *   Ensure PostgreSQL is running (`brew services start postgresql@16`).
    *   Check database credentials in environmental variables if you changed them.
