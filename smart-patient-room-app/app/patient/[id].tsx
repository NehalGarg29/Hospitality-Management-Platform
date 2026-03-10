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
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Section = 'tasks' | 'vitals' | 'protocol';

export default function PatientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const insets = useSafeAreaInsets();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>('tasks');
  const [completingId, setCompletingId] = useState<string | null>(null);

  const [heartRate, setHeartRate] = useState('');
  const [oxygen, setOxygen] = useState('');
  const [loggingVitals, setLoggingVitals] = useState(false);

  const [protocolId, setProtocolId] = useState('');
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 16)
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
      <LinearGradient colors={['#0f172a', '#1e1b4b', '#3b0764']} style={styles.center} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <ActivityIndicator size="large" color="#c4b5fd" />
      </LinearGradient>
    );
  }

  if (!patient) {
    return (
      <LinearGradient colors={['#0f172a', '#1e1b4b', '#3b0764']} style={styles.center} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <Text style={{ color: '#fff', fontSize: 18 }}>Patient not found.</Text>
      </LinearGradient>
    );
  }

  const pendingTasks = tasks;

  return (
    <>
      <Stack.Screen
        options={{
          title: patient.name,
          headerStyle: { backgroundColor: '#0f172a' },
          headerTintColor: '#fff',
          headerShadowVisible: false,
        }}
      />
      <LinearGradient
        colors={['#0f172a', '#1e1b4b', '#3b0764']}
        style={styles.container}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#c4b5fd" />}
          showsVerticalScrollIndicator={false}
        >
          {/* Patient header */}
          <BlurView intensity={20} tint="light" style={styles.patientCardContainer}>
            <View style={styles.patientCard}>
              <View style={styles.bigAvatar}>
                <Text style={styles.bigAvatarText}>{patient.name.charAt(0)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.patientName}>{patient.name}</Text>
                <Text style={styles.patientId}>ID: {patient.id}</Text>
                <Text style={styles.patientId}>
                  Registered: {new Date(patient.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          </BlurView>

          {/* Section tabs */}
          <BlurView intensity={20} tint="light" style={styles.tabsContainer}>
            <View style={styles.tabs}>
              {(['tasks', 'vitals', 'protocol'] as Section[]).map(s => (
                <TouchableOpacity
                  key={s}
                  style={[styles.tab, activeSection === s && styles.tabActive]}
                  onPress={() => setActiveSection(s)}
                >
                  <Text style={[
                    styles.tabText,
                    activeSection === s && styles.tabTextActive,
                  ]}>
                    {s === 'tasks' ? `Tasks (${pendingTasks.length})` : s === 'vitals' ? 'Log Vitals' : 'Assign Protocol'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </BlurView>

          {/* ── Tasks section ── */}
          {activeSection === 'tasks' && (
            <View>
              {pendingTasks.length === 0 && (
                <BlurView intensity={20} tint="light" style={styles.emptyBoxContainer}>
                  <View style={styles.emptyBox}>
                    <Ionicons name="checkmark-circle-outline" size={48} color="#34d399" style={{ marginBottom: 12 }} />
                    <Text style={styles.emptyText}>No pending tasks.</Text>
                    <Text style={styles.emptyHint}>
                      All tasks are complete, or assign a protocol to generate new tasks.
                    </Text>
                  </View>
                </BlurView>
              )}

              {pendingTasks.length > 0 && (
                <>
                  <Text style={styles.groupLabel}>
                    PENDING — {pendingTasks.length} task{pendingTasks.length !== 1 ? 's' : ''}
                  </Text>
                  {pendingTasks.map(task => (
                    <TaskRow
                      key={task.id}
                      task={task}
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
            <BlurView intensity={20} tint="light" style={styles.cardContainer}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Log Vitals</Text>
                <Text style={styles.cardDesc}>POST /patients/{id}/vitals</Text>

                <Text style={styles.label}>Heart Rate (BPM)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 72"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  value={heartRate}
                  onChangeText={setHeartRate}
                />

                <Text style={styles.label}>Oxygen Saturation (%)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 98"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  value={oxygen}
                  onChangeText={setOxygen}
                />

                <TouchableOpacity
                  style={styles.btn}
                  onPress={logVitals}
                  disabled={loggingVitals}
                >
                  {loggingVitals
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={styles.btnText}>Log Vitals</Text>}
                </TouchableOpacity>
              </View>
            </BlurView>
          )}

          {/* ── Assign Protocol section ── */}
          {activeSection === 'protocol' && (
            <BlurView intensity={20} tint="light" style={styles.cardContainer}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Assign Protocol</Text>
                <Text style={styles.cardDesc}>POST /patients/{id}/assign-protocol</Text>

                <View style={styles.hintBox}>
                  <Text style={styles.hintText}>Seeded protocols:</Text>
                  <Text style={styles.hintMono}>proto-001  Post-Op Recovery (3×/day, 7d)</Text>
                  <Text style={styles.hintMono}>proto-002  Cardiac Monitoring (2×/day, 14d)</Text>
                </View>

                <Text style={styles.label}>Protocol ID</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. proto-001"
                  placeholderTextColor="#94a3b8"
                  value={protocolId}
                  onChangeText={setProtocolId}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.label}>Start Date & Time</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DDTHH:mm"
                  placeholderTextColor="#94a3b8"
                  value={startDate}
                  onChangeText={setStartDate}
                  autoCapitalize="none"
                />
                <Text style={styles.fieldHint}>Format: 2026-02-16T08:00</Text>

                <TouchableOpacity
                  style={styles.btn}
                  onPress={assignProtocol}
                  disabled={assigning}
                >
                  {assigning
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={styles.btnText}>Assign Protocol</Text>}
                </TouchableOpacity>
              </View>
            </BlurView>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </LinearGradient>
    </>
  );
}

type TaskRowProps = {
  task: ScheduledTask;
  completing: boolean;
  onComplete: () => void;
};

function TaskRow({ task, completing, onComplete }: TaskRowProps) {
  const isPending = task.status === 'PENDING';
  const scheduledAt = new Date(task.scheduled_time);
  const isOverdue = isPending && scheduledAt < new Date();

  return (
    <BlurView intensity={20} tint="light" style={styles.taskCardContainer}>
      <View style={styles.taskCard}>
        <View style={styles.taskHeader}>
          <View style={styles.taskLeft}>
            <View style={[
              styles.statusDot,
              { backgroundColor: isPending ? (isOverdue ? '#f87171' : '#fbbf24') : '#34d399' },
            ]} />
            <Text style={styles.taskDesc} numberOfLines={2}>
              {task.description}
            </Text>
          </View>
          {isPending && (
            <TouchableOpacity
              style={styles.completeBtn}
              onPress={onComplete}
              disabled={completing}
            >
              {completing
                ? <ActivityIndicator size="small" color="#c4b5fd" />
                : <Text style={styles.completeBtnText}>Done</Text>}
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.taskMeta}>
          Scheduled: {scheduledAt.toLocaleString()}
          {task.completed_at ? `  ·  Completed: ${new Date(task.completed_at).toLocaleString()}` : ''}
        </Text>
        <Text style={styles.taskId} numberOfLines={1}>
          {task.id}
        </Text>
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  patientCardContainer: {
    borderRadius: 20,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  patientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
  },
  bigAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#8b5cf6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8b5cf6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 8,
  },
  bigAvatarText: { color: '#ffffff', fontSize: 26, fontWeight: '800' },
  patientName: { fontSize: 22, fontWeight: '800', color: '#ffffff', marginBottom: 4 },
  patientId: { fontSize: 13, color: '#cbd5e1', marginBottom: 2, fontFamily: 'monospace' },
  tabsContainer: {
    borderRadius: 12,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#a78bfa' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#94a3b8' },
  tabTextActive: { color: '#a78bfa' },
  cardContainer: {
    borderRadius: 20,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  card: { padding: 20, backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#ffffff', marginBottom: 4 },
  cardDesc: { fontSize: 13, fontFamily: 'monospace', color: '#94a3b8', marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#ffffff', marginTop: 12, marginBottom: 8 },
  fieldHint: { fontSize: 12, color: '#94a3b8', marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#ffffff',
  },
  btn: {
    backgroundColor: '#8b5cf6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    shadowColor: '#8b5cf6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  btnText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  groupLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: '#cbd5e1', marginBottom: 12, marginTop: 4 },
  taskCardContainer: {
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  taskCard: { padding: 16, backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  taskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  taskLeft: { flex: 1, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  taskDesc: { fontSize: 15, fontWeight: '600', color: '#ffffff', flex: 1, lineHeight: 22 },
  taskMeta: { fontSize: 12, color: '#94a3b8', marginTop: 10 },
  taskId: { fontSize: 11, color: '#64748b', marginTop: 4, fontFamily: 'monospace' },
  completeBtn: {
    borderWidth: 1,
    borderColor: '#c4b5fd',
    backgroundColor: 'rgba(196, 181, 253, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginLeft: 12,
  },
  completeBtnText: { fontSize: 14, fontWeight: '700', color: '#c4b5fd' },
  emptyBoxContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  emptyBox: { padding: 32, alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  emptyText: { fontSize: 18, fontWeight: '700', color: '#ffffff' },
  emptyHint: { fontSize: 14, color: '#94a3b8', marginTop: 8, textAlign: 'center', lineHeight: 20 },
  hintBox: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    marginBottom: 12
  },
  hintText: { fontSize: 14, fontWeight: '700', color: '#7dd3fc', marginBottom: 6 },
  hintMono: { fontSize: 13, fontFamily: 'monospace', color: '#e0f2fe', marginTop: 4 },
});
