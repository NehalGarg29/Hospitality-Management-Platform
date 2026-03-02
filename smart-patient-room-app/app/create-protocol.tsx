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
import { Stack, router } from 'expo-router';
import { complianceApi } from '@/services/complianceApi';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function CreateProtocolScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const cardBg = colorScheme === 'dark' ? '#1e2022' : '#f5f7f8';

  const [name, setName] = useState('');
  const [dailyDoses, setDailyDoses] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [loading, setLoading] = useState(false);

  const totalTasks =
    parseInt(dailyDoses, 10) > 0 && parseInt(durationDays, 10) > 0
      ? parseInt(dailyDoses, 10) * parseInt(durationDays, 10)
      : null;

  const submit = async () => {
    const n = name.trim();
    const doses = parseInt(dailyDoses, 10);
    const days = parseInt(durationDays, 10);

    if (!n) { Alert.alert('Validation', 'Protocol name is required.'); return; }
    if (isNaN(doses) || doses < 1) { Alert.alert('Validation', 'Daily doses must be ≥ 1.'); return; }
    if (isNaN(days) || days < 1) { Alert.alert('Validation', 'Duration must be ≥ 1 day.'); return; }

    setLoading(true);
    try {
      const protocol = await complianceApi.createProtocol(n, doses, days);
      Alert.alert(
        'Protocol Created',
        `Name: ${protocol.name}\nID: ${protocol.id}\nTotal tasks generated per patient: ${doses * days}`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Create Protocol' }} />
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Endpoint badge */}
        <View style={[styles.endpointBadge, { backgroundColor: colors.tint + '18' }]}>
          <Text style={[styles.methodBadge, { color: '#0a7ea4' }]}>POST</Text>
          <Text style={[styles.endpointPath, { color: colors.text }]}>/protocols</Text>
        </View>

        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.label, { color: colors.text }]}>Protocol Name *</Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
            placeholder="e.g. Antibiotic Course"
            placeholderTextColor={colors.icon}
            value={name}
            onChangeText={setName}
          />

          <Text style={[styles.label, { color: colors.text }]}>Daily Doses *</Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
            placeholder="e.g. 3"
            placeholderTextColor={colors.icon}
            keyboardType="number-pad"
            value={dailyDoses}
            onChangeText={setDailyDoses}
          />
          <Text style={[styles.fieldHint, { color: colors.icon }]}>
            Number of doses administered per day
          </Text>

          <Text style={[styles.label, { color: colors.text }]}>Duration (days) *</Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.icon }]}
            placeholder="e.g. 7"
            placeholderTextColor={colors.icon}
            keyboardType="number-pad"
            value={durationDays}
            onChangeText={setDurationDays}
          />
          <Text style={[styles.fieldHint, { color: colors.icon }]}>
            Total length of the treatment course
          </Text>
        </View>

        {/* Preview */}
        {totalTasks !== null && (
          <View style={[styles.preview, { backgroundColor: colors.tint + '15', borderColor: colors.tint + '44' }]}>
            <Text style={[styles.previewTitle, { color: colors.text }]}>Schedule Preview</Text>
            <Text style={[styles.previewLine, { color: colors.icon }]}>
              {dailyDoses} doses/day × {durationDays} days = {totalTasks} scheduled tasks per patient
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.tint }]}
          onPress={submit}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnText}>Create Protocol</Text>}
        </TouchableOpacity>

        {/* Info box */}
        <View style={[styles.infoBox, { backgroundColor: cardBg }]}>
          <Text style={[styles.infoTitle, { color: colors.text }]}>How it works</Text>
          <Text style={[styles.infoText, { color: colors.icon }]}>
            1. Create a protocol here (stored once, reusable){'\n'}
            2. Go to a patient and use "Assign Protocol"{'\n'}
            3. All tasks are generated atomically in a transaction{'\n'}
            4. Staff can mark each task Done as it is completed
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  endpointBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
  },
  methodBadge: { fontWeight: '700', fontSize: 13 },
  endpointPath: { fontSize: 13, fontFamily: 'monospace' },
  card: { borderRadius: 12, padding: 16, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', marginTop: 12, marginBottom: 6 },
  fieldHint: { fontSize: 11, marginTop: 4, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  preview: {
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  previewTitle: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  previewLine: { fontSize: 13 },
  btn: {
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  infoBox: { borderRadius: 12, padding: 16 },
  infoTitle: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  infoText: { fontSize: 13, lineHeight: 22 },
});
