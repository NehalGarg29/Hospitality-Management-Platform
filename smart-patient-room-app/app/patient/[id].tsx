import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { complianceApi, Patient, ScheduledTask } from '@/services/complianceApi';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

type Section = 'tasks' | 'vitals' | 'protocol';

export default function PatientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const cardBg = colorScheme === 'dark' ? '#1e2022' : '#f5f7f8';

  const [patient, setPatient] = useState<Patient | null>(null);
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>('tasks');
  const [completingId, setCompletingId] = useState<string | null>(null);

  // Log vitals form
  const [heartRate, setHeartRate] = useState('');
  const [oxygen, setOxygen] = useState('');
  const [loggingVitals, setLoggingVitals] = useState(false);

  // Assign protocol form
  const [protocolId, setProtocolId] = useState('');
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 16) // "YYYY-MM-DDTHH:mm"
  );
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const [p, t] = await Promise.all([
        complianceApi.getPatient(id),
        complianceApi.getPatientTasks(id),
      ]);
      setPatient(p);
      setTasks(t);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const completeTask = async (taskId: string) => {
    setCompletingId(taskId);
    try {
      await complianceApi.completeTask(taskId);
      // GET /patients/{id}/tasks only ever returns PENDING tasks, so remove
      // the task from local state immediately — it will not reappear on refresh.
      setTasks(prev => prev.filter(t => t.id !== taskId));
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setCompletingId(null);
    }
  };

  const logVitals = async () => {
    const hr = parseInt(heartRate, 10);
    const ox = parseInt(oxygen, 10);
    if (isNaN(hr) || isNaN(ox)) {
      Alert.alert('Validation', 'Enter valid numbers for heart rate and oxygen.');
      return;
    }
    setLoggingVitals(true);
    try {
      const log = await complianceApi.logVitals(id!, hr, ox);
      setHeartRate('');
      setOxygen('');
      const ts = new Date(log.timestamp).toLocaleTimeString();
      Alert.alert('Vitals Logged', `HR: ${log.heart_rate} bpm · SpO₂: ${log.oxygen}%\nRecorded at ${ts}`);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoggingVitals(false);
    }
  };

  const assignProtocol = async () => {
    if (!protocolId.trim()) {
      Alert.alert('Validation', 'Enter a protocol ID.');
      return;
    }
    // Convert local datetime string "YYYY-MM-DDTHH:mm" → ISO 8601 with seconds
    const iso = startDate.length === 16 ? startDate + ':00Z' : startDate;
    setAssigning(true);
    try {
      const pp = await complianceApi.assignProtocol(id!, protocolId.trim(), iso);
      setProtocolId('');
      Alert.alert(
        'Protocol Assigned',
        `Status: ${pp.status}\nID: ${pp.id}`,
        [{ text: 'View Tasks', onPress: () => { setActiveSection('tasks'); loadData(); } }, { text: 'OK' }]
      );
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.tint} />
      </View>
    );
  }

  if (!patient) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Patient not found.</Text>
      </View>
    );
  }

  // The API only returns PENDING tasks — all tasks in state are pending.
  const pendingTasks = tasks;

  return (
    <>
      <Stack.Screen options={{ title: patient.name }} />
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />}
      >
        {/* Patient header */}
        <View style={[styles.patientCard, { backgroundColor: colors.tint + '18' }]}>
          <View style={[styles.bigAvatar, { backgroundColor: colors.tint }]}>
            <Text style={styles.bigAvatarText}>{patient.name.charAt(0)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.patientName, { color: colors.text }]}>{patient.name}</Text>
            <Text style={[styles.patientId, { color: colors.icon }]}>ID: {patient.id}</Text>
            <Text style={[styles.patientId, { color: colors.icon }]}>
              Registered: {new Date(patient.created_at).toLocaleDateString()}
            </Text>
          </View>
        </View>

        {/* Section tabs */}
        <View style={[styles.tabs, { backgroundColor: cardBg, borderColor: colors.icon + '33' }]}>
          {(['tasks', 'vitals', 'protocol'] as Section[]).map(s => (
            <TouchableOpacity
              key={s}
              style={[styles.tab, activeSection === s && { borderBottomColor: colors.tint, borderBottomWidth: 2 }]}
              onPress={() => setActiveSection(s)}
            >
              <Text style={[
                styles.tabText,
                { color: activeSection === s ? colors.tint : colors.icon },
              ]}>
                {s === 'tasks' ? `Tasks (${pendingTasks.length})` : s === 'vitals' ? 'Log Vitals' : 'Assign Protocol'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Tasks section ── */}
        {activeSection === 'tasks' && (
          <View>
            {pendingTasks.length === 0 && (
              <View style={[styles.emptyBox, { backgroundColor: cardBg }]}>
                <Text style={[styles.emptyText, { color: colors.icon }]}>No pending tasks.</Text>
                <Text style={[styles.emptyHint, { color: colors.icon }]}>
                  All tasks are complete, or assign a protocol to generate new tasks.
                </Text>
              </View>
            )}

            {pendingTasks.length > 0 && (
              <>
                <Text style={[styles.groupLabel, { color: colors.icon }]}>
                  PENDING — {pendingTasks.length} task{pendingTasks.length !== 1 ? 's' : ''}
                </Text>
                {pendingTasks.map(task => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    colors={colors}
                    cardBg={cardBg}
                    completing={completingId === task.id}
                    onComplete={() => completeTask(task.id)}
                  />
                ))}
              </>
            )}
          </View>
        )}

        {/* ── Log Vitals section ── */}
        {activeSection === 'vitals' && (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Log Vitals</Text>
            <Text style={[styles.cardDesc, { color: colors.icon }]}>
              POST /patients/{id}/vitals
            </Text>

            <Text style={[styles.label, { color: colors.text }]}>Heart Rate (BPM)</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
              placeholder="e.g. 72"
              placeholderTextColor={colors.icon}
              keyboardType="number-pad"
              value={heartRate}
              onChangeText={setHeartRate}
            />

            <Text style={[styles.label, { color: colors.text }]}>Oxygen Saturation (%)</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
              placeholder="e.g. 98"
              placeholderTextColor={colors.icon}
              keyboardType="number-pad"
              value={oxygen}
              onChangeText={setOxygen}
            />

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.tint, marginTop: 16 }]}
              onPress={logVitals}
              disabled={loggingVitals}
            >
              {loggingVitals
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.btnText}>Log Vitals</Text>}
            </TouchableOpacity>
          </View>
        )}

        {/* ── Assign Protocol section ── */}
        {activeSection === 'protocol' && (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Assign Protocol</Text>
            <Text style={[styles.cardDesc, { color: colors.icon }]}>
              POST /patients/{id}/assign-protocol
            </Text>

            <View style={[styles.hintBox, { backgroundColor: colors.tint + '15', borderColor: colors.tint + '44' }]}>
              <Text style={[styles.hintText, { color: colors.text }]}>Seeded protocols:</Text>
              <Text style={[styles.hintMono, { color: colors.tint }]}>proto-001  Post-Op Recovery (3×/day, 7 days)</Text>
              <Text style={[styles.hintMono, { color: colors.tint }]}>proto-002  Cardiac Monitoring (2×/day, 14 days)</Text>
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Protocol ID</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
              placeholder="e.g. proto-001"
              placeholderTextColor={colors.icon}
              value={protocolId}
              onChangeText={setProtocolId}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={[styles.label, { color: colors.text }]}>Start Date & Time</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
              placeholder="YYYY-MM-DDTHH:mm"
              placeholderTextColor={colors.icon}
              value={startDate}
              onChangeText={setStartDate}
              autoCapitalize="none"
            />
            <Text style={[styles.fieldHint, { color: colors.icon }]}>
              Format: 2026-02-16T08:00
            </Text>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.tint, marginTop: 16 }]}
              onPress={assignProtocol}
              disabled={assigning}
            >
              {assigning
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.btnText}>Assign Protocol</Text>}
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </>
  );
}

type TaskRowProps = {
  task: ScheduledTask;
  colors: typeof Colors.light;
  cardBg: string;
  completing: boolean;
  onComplete: () => void;
};

function TaskRow({ task, colors, cardBg, completing, onComplete }: TaskRowProps) {
  const isPending = task.status === 'PENDING';
  const scheduledAt = new Date(task.scheduled_time);
  const isOverdue = isPending && scheduledAt < new Date();

  return (
    <View style={[styles.taskCard, { backgroundColor: cardBg }]}>
      <View style={styles.taskHeader}>
        <View style={styles.taskLeft}>
          <View style={[
            styles.statusDot,
            { backgroundColor: isPending ? (isOverdue ? '#e74c3c' : '#f39c12') : '#2ecc71' },
          ]} />
          <Text style={[styles.taskDesc, { color: colors.text }]} numberOfLines={2}>
            {task.description}
          </Text>
        </View>
        {isPending && (
          <TouchableOpacity
            style={[styles.completeBtn, { borderColor: colors.tint }]}
            onPress={onComplete}
            disabled={completing}
          >
            {completing
              ? <ActivityIndicator size="small" color={colors.tint} />
              : <Text style={[styles.completeBtnText, { color: colors.tint }]}>Done</Text>}
          </TouchableOpacity>
        )}
      </View>
      <Text style={[styles.taskMeta, { color: colors.icon }]}>
        Scheduled: {scheduledAt.toLocaleString()}
        {task.completed_at ? `  ·  Completed: ${new Date(task.completed_at).toLocaleString()}` : ''}
      </Text>
      <Text style={[styles.taskId, { color: colors.icon }]} numberOfLines={1}>
        {task.id}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  patientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  bigAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatarText: { color: '#fff', fontSize: 22, fontWeight: '700' },
  patientName: { fontSize: 20, fontWeight: '700' },
  patientId: { fontSize: 12, marginTop: 2 },
  tabs: {
    flexDirection: 'row',
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '500' },
  card: { borderRadius: 12, padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
  cardDesc: { fontSize: 12, fontFamily: 'monospace', marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '500', marginTop: 12, marginBottom: 6 },
  fieldHint: { fontSize: 11, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  btn: {
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  groupLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 8, marginTop: 4 },
  taskCard: { borderRadius: 10, padding: 12, marginBottom: 8 },
  taskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  taskLeft: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  taskDesc: { fontSize: 14, fontWeight: '500', flex: 1 },
  taskMeta: { fontSize: 11, marginTop: 6 },
  taskId: { fontSize: 10, marginTop: 3, fontFamily: 'monospace' },
  completeBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginLeft: 8,
  },
  completeBtnText: { fontSize: 13, fontWeight: '600' },
  emptyBox: { borderRadius: 12, padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 16, fontWeight: '500' },
  emptyHint: { fontSize: 13, marginTop: 4 },
  hintBox: { borderRadius: 8, padding: 12, borderWidth: 1, marginBottom: 4 },
  hintText: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  hintMono: { fontSize: 12, fontFamily: 'monospace', marginTop: 2 },
});
