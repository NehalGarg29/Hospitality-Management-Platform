// Compliance Engine base URL — default port is 8000 (set via PORT env var on the server)
// For physical devices replace localhost with your machine's LAN IP, e.g. http://192.168.1.10:8000
const BASE_URL = 'http://localhost:8000';

export type Patient = {
  id: string;
  name: string;
  created_at: string;
};

export type VitalLog = {
  id: number;
  patient_id: string;
  heart_rate: number;
  oxygen: number;
  timestamp: string;
};

export type Protocol = {
  id: string;
  name: string;
  daily_doses: number;
  duration_days: number;
  created_at: string;
};

export type PatientProtocol = {
  id: string;
  patient_id: string;
  protocol_id: string;
  start_date: string;
  status: string;
  created_at: string;
};

export type ScheduledTask = {
  id: string;
  patient_protocol_id: string;
  description: string;
  scheduled_time: string;
  status: string;
  completed_at?: string;
};

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const complianceApi = {
  // POST /patients
  createPatient: (name: string) =>
    fetch(`${BASE_URL}/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }).then(r => handleResponse<Patient>(r)),

  // GET /patients/{id}
  getPatient: (id: string) =>
    fetch(`${BASE_URL}/patients/${id}`)
      .then(r => handleResponse<Patient>(r)),

  // POST /patients/{id}/vitals
  logVitals: (patientId: string, heartRate: number, oxygen: number) =>
    fetch(`${BASE_URL}/patients/${patientId}/vitals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ heart_rate: heartRate, oxygen }),
    }).then(r => handleResponse<VitalLog>(r)),

  // POST /protocols
  createProtocol: (name: string, dailyDoses: number, durationDays: number) =>
    fetch(`${BASE_URL}/protocols`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, daily_doses: dailyDoses, duration_days: durationDays }),
    }).then(r => handleResponse<Protocol>(r)),

  // POST /patients/{id}/assign-protocol
  assignProtocol: (patientId: string, protocolId: string, startDate: string) =>
    fetch(`${BASE_URL}/patients/${patientId}/assign-protocol`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ protocol_id: protocolId, start_date: startDate }),
    }).then(r => handleResponse<PatientProtocol>(r)),

  // GET /patients/{id}/tasks
  getPatientTasks: (patientId: string) =>
    fetch(`${BASE_URL}/patients/${patientId}/tasks`)
      .then(r => handleResponse<ScheduledTask[]>(r)),

  // POST /tasks/{id}/complete
  completeTask: (taskId: string) =>
    fetch(`${BASE_URL}/tasks/${taskId}/complete`, { method: 'POST' })
      .then(r => handleResponse<ScheduledTask>(r)),
};
