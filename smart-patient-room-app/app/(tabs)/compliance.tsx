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

const SEEDED_PATIENTS = [
  { id: 'p-001', name: 'Alice Johnson' },
  { id: 'p-002', name: 'Bob Martinez' },
];

export default function ComplianceScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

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

  const cardBg = colorScheme === 'dark' ? '#1e2022' : '#f5f7f8';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.header, { color: colors.text }]}>Compliance Dashboard</Text>
      <Text style={[styles.sub, { color: colors.icon }]}>
        Connected to compliance engine · localhost:8081
      </Text>

      {/* ── Search ── */}
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Find Patient by ID</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.icon, flex: 1 }]}
            placeholder="e.g. p-001"
            placeholderTextColor={colors.icon}
            value={searchId}
            onChangeText={setSearchId}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={searchPatient}
          />
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.tint, marginLeft: 8 }]}
            onPress={searchPatient}
            disabled={searching}
          >
            {searching
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={styles.btnText}>Search</Text>}
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Patients ── */}
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Patients</Text>

        {SEEDED_PATIENTS.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={[styles.listRow, { borderColor: colors.icon + '44' }]}
            onPress={() => router.push(`/patient/${p.id}`)}
            activeOpacity={0.7}
          >
            <View style={styles.listRowLeft}>
              <View style={[styles.avatar, { backgroundColor: colors.tint + '22' }]}>
                <Text style={[styles.avatarText, { color: colors.tint }]}>
                  {p.name.charAt(0)}
                </Text>
              </View>
              <View>
                <Text style={[styles.listRowName, { color: colors.text }]}>{p.name}</Text>
                <Text style={[styles.listRowId, { color: colors.icon }]}>{p.id}</Text>
              </View>
            </View>
            <Text style={[styles.chevron, { color: colors.tint }]}>›</Text>
          </TouchableOpacity>
        ))}

        {!showCreatePatient ? (
          <TouchableOpacity
            style={[styles.outlineBtn, { borderColor: colors.tint }]}
            onPress={() => setShowCreatePatient(true)}
          >
            <Text style={[styles.outlineBtnText, { color: colors.tint }]}>+ Register New Patient</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.inlineForm}>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
              placeholder="Full name"
              placeholderTextColor={colors.icon}
              value={newPatientName}
              onChangeText={setNewPatientName}
              autoFocus
            />
            <View style={styles.formRow}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: colors.tint, flex: 1, marginRight: 6 }]}
                onPress={createPatient}
                disabled={creatingPatient}
              >
                {creatingPatient
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.btnText}>Register</Text>}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, { borderColor: colors.icon, flex: 1 }]}
                onPress={() => { setShowCreatePatient(false); setNewPatientName(''); }}
              >
                <Text style={[styles.outlineBtnText, { color: colors.icon }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* ── Protocols ── */}
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Protocol Management</Text>
        <Text style={[styles.cardDesc, { color: colors.icon }]}>
          Create reusable treatment protocols and assign them to patients.
        </Text>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.tint }]}
          onPress={() => router.push('/create-protocol')}
        >
          <Text style={styles.btnText}>+ Create Protocol</Text>
        </TouchableOpacity>
      </View>

      {/* ── API Docs ── */}
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>API Reference</Text>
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
            <View key={path} style={[styles.endpointRow, { borderColor: colors.icon + '33' }]}>
              <Text style={[
                styles.method,
                { color: method === 'GET' ? '#2da44e' : '#0a7ea4' },
              ]}>
                {method}
              </Text>
              <Text style={[styles.path, { color: colors.text }]}>{path}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.cardDesc, { color: colors.icon, marginTop: 8 }]}>
          Interactive docs available at localhost:8081/docs/
        </Text>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  header: { fontSize: 26, fontWeight: '700', marginBottom: 4 },
  sub: { fontSize: 13, marginBottom: 20 },
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
  cardDesc: { fontSize: 13, marginBottom: 12, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center' },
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
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  outlineBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  outlineBtnText: { fontWeight: '600', fontSize: 15 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  listRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  listRowName: { fontSize: 15, fontWeight: '500' },
  listRowId: { fontSize: 12, marginTop: 2 },
  chevron: { fontSize: 22, fontWeight: '300' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '700' },
  inlineForm: { marginTop: 12, gap: 8 },
  formRow: { flexDirection: 'row', marginTop: 8 },
  endpointList: { gap: 4 },
  endpointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  method: { fontWeight: '700', fontSize: 12, width: 42 },
  path: { fontSize: 13, fontFamily: 'monospace' },
});
