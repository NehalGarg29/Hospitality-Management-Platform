import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { complianceApi } from '@/services/complianceApi';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SEEDED_PATIENTS = [
  { id: 'p-001', name: 'Alice Johnson' },
  { id: 'p-002', name: 'Bob Martinez' },
];

export default function ComplianceScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const insets = useSafeAreaInsets();

  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);

  const [showCreatePatient, setShowCreatePatient] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [creatingPatient, setCreatingPatient] = useState(false);

  const searchPatient = async () => {
    const id = searchId.trim();
    if (!id) return;
    setSearching(true);
    try {
      await complianceApi.getPatient(id);
      router.push(`/patient/${id}`);
    } catch {
      Alert.alert('Not Found', `No patient with ID "${id}" was found.`);
    } finally {
      setSearching(false);
    }
  };

  const createPatient = async () => {
    const name = newPatientName.trim();
    if (!name) return;
    setCreatingPatient(true);
    try {
      const patient = await complianceApi.createPatient(name);
      setNewPatientName('');
      setShowCreatePatient(false);
      Alert.alert('Patient Created', `Name: ${patient.name}\nID: ${patient.id}`, [
        { text: 'View Patient', onPress: () => router.push(`/patient/${patient.id}`) },
        { text: 'OK' },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setCreatingPatient(false);
    }
  };

  return (
    <LinearGradient
      colors={['#0f172a', '#1e1b4b', '#3b0764']}
      style={[styles.container, { paddingTop: insets.top }]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerContainer}>
          <Text style={styles.header}>Compliance Dashboard</Text>
          <Text style={styles.sub}>
            <Ionicons name="link-outline" size={14} color="#34d399" /> Connected to compliance engine · localhost:8081
          </Text>
        </View>

        {/* ── Search ── */}
        <BlurView intensity={20} tint="light" style={styles.cardContainer}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Find Patient by ID</Text>
            <View style={styles.row}>
              <View style={styles.searchWrapper}>
                <Ionicons name="search" size={20} color="#94a3b8" style={styles.searchIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. p-001"
                  placeholderTextColor="#94a3b8"
                  value={searchId}
                  onChangeText={setSearchId}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  onSubmitEditing={searchPatient}
                />
              </View>
              <TouchableOpacity
                style={styles.btn}
                onPress={searchPatient}
                disabled={searching}
              >
                {searching
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.btnText}>Search</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </BlurView>

        {/* ── Patients ── */}
        <BlurView intensity={20} tint="light" style={styles.cardContainer}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Patients</Text>

            {SEEDED_PATIENTS.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.listRow}
                onPress={() => router.push(`/patient/${p.id}`)}
                activeOpacity={0.7}
              >
                <View style={styles.listRowLeft}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {p.name.charAt(0)}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.listRowName}>{p.name}</Text>
                    <Text style={styles.listRowId}>{p.id}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#ffffff80" />
              </TouchableOpacity>
            ))}

            {!showCreatePatient ? (
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => setShowCreatePatient(true)}
              >
                <Text style={styles.outlineBtnText}>+ Register New Patient</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.inlineForm}>
                <TextInput
                  style={styles.input}
                  placeholder="Full name"
                  placeholderTextColor="#94a3b8"
                  value={newPatientName}
                  onChangeText={setNewPatientName}
                  autoFocus
                />
                <View style={styles.formRow}>
                  <TouchableOpacity
                    style={[styles.btn, { flex: 1, marginRight: 8 }]}
                    onPress={createPatient}
                    disabled={creatingPatient}
                  >
                    {creatingPatient
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={styles.btnText}>Register</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.outlineBtnForm, { flex: 1 }]}
                    onPress={() => { setShowCreatePatient(false); setNewPatientName(''); }}
                  >
                    <Text style={styles.outlineBtnTextForm}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </BlurView>

        {/* ── Protocols ── */}
        <BlurView intensity={20} tint="light" style={styles.cardContainer}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Protocol Management</Text>
            <Text style={styles.cardDesc}>
              Create reusable treatment protocols and assign them to patients.
            </Text>
            <TouchableOpacity
              style={styles.btn}
              onPress={() => router.push('/create-protocol')}
            >
              <Text style={styles.btnText}>+ Create Protocol</Text>
            </TouchableOpacity>
          </View>
        </BlurView>

        {/* ── API Docs ── */}
        <BlurView intensity={20} tint="light" style={styles.cardContainer}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>API Reference</Text>
            <View style={styles.endpointList}>
              {[
                { method: 'POST', path: '/patients' },
                { method: 'GET', path: '/patients/{id}' },
                { method: 'POST', path: '/patients/{id}/vitals' },
                { method: 'POST', path: '/protocols' },
                { method: 'POST', path: '/patients/{id}/assign-protocol' },
                { method: 'GET', path: '/patients/{id}/tasks' },
                { method: 'POST', path: '/tasks/{id}/complete' },
              ].map(({ method, path }) => (
                <View key={path} style={styles.endpointRow}>
                  <Text style={[
                    styles.method,
                    { color: method === 'GET' ? '#34d399' : '#60a5fa' },
                  ]}>
                    {method}
                  </Text>
                  <Text style={styles.path}>{path}</Text>
                </View>
              ))}
            </View>
            <Text style={[styles.cardDesc, { marginTop: 12, fontSize: 13 }]}>
              Interactive docs available at localhost:8081/docs/
            </Text>
          </View>
        </BlurView>

        <View style={{ height: 60 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20 },
  headerContainer: { marginBottom: 24, marginTop: 10 },
  header: { fontSize: 28, fontWeight: '800', color: '#ffffff', marginBottom: 6, letterSpacing: 0.5 },
  sub: { fontSize: 14, color: '#34d399', fontWeight: '500' },
  cardContainer: {
    borderRadius: 20,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  card: {
    padding: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#ffffff', marginBottom: 12 },
  cardDesc: { fontSize: 14, color: '#94a3b8', marginBottom: 16, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  searchWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  searchIcon: { paddingHorizontal: 12 },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: '#ffffff',
  },
  btn: {
    backgroundColor: '#8b5cf6', // Violet tint
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
    shadowColor: '#8b5cf6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#8b5cf6',
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  outlineBtnText: { color: '#c4b5fd', fontWeight: '700', fontSize: 15 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  listRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  listRowName: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
  listRowId: { fontSize: 13, color: '#94a3b8', marginTop: 2, fontFamily: 'monospace' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.4)',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: '#c4b5fd' },
  inlineForm: { marginTop: 16, gap: 12 },
  formRow: { flexDirection: 'row', marginTop: 4 },
  outlineBtnForm: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnTextForm: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  endpointList: { gap: 8 },
  endpointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    gap: 12,
  },
  method: { fontWeight: '800', fontSize: 13, width: 44 },
  path: { fontSize: 14, fontFamily: 'monospace', color: '#e2e8f0' },
});
