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
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CreateProtocolScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const insets = useSafeAreaInsets();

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
      <Stack.Screen
        options={{
          title: 'New Protocol',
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Endpoint badge */}
          <BlurView intensity={20} tint="light" style={styles.endpointBadgeContainer}>
            <View style={styles.endpointBadge}>
              <Text style={styles.methodBadge}>POST</Text>
              <Text style={styles.endpointPath}>/protocols</Text>
            </View>
          </BlurView>

          <BlurView intensity={20} tint="light" style={styles.cardContainer}>
            <View style={styles.card}>
              <Text style={styles.label}>Protocol Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Antibiotic Course"
                placeholderTextColor="#94a3b8"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.label}>Daily Doses *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 3"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                value={dailyDoses}
                onChangeText={setDailyDoses}
              />
              <Text style={styles.fieldHint}>
                Number of doses administered per day
              </Text>

              <Text style={styles.label}>Duration (days) *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 7"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                value={durationDays}
                onChangeText={setDurationDays}
              />
              <Text style={styles.fieldHint}>
                Total length of the treatment course
              </Text>
            </View>
          </BlurView>

          {/* Preview */}
          {totalTasks !== null && (
            <BlurView intensity={20} tint="light" style={styles.previewContainer}>
              <View style={styles.preview}>
                <Ionicons name="calendar-outline" size={24} color="#34d399" />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.previewTitle}>Schedule Preview</Text>
                  <Text style={styles.previewLine}>
                    {dailyDoses} doses/day × {durationDays} days = {totalTasks} scheduled tasks per patient
                  </Text>
                </View>
              </View>
            </BlurView>
          )}

          <TouchableOpacity
            style={styles.btn}
            onPress={submit}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Create Protocol</Text>}
          </TouchableOpacity>

          {/* Info box */}
          <BlurView intensity={20} tint="light" style={styles.infoBoxContainer}>
            <View style={styles.infoBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <Ionicons name="information-circle-outline" size={24} color="#60a5fa" />
                <Text style={styles.infoTitle}>How it works</Text>
              </View>
              <Text style={styles.infoText}>
                1. Create a protocol here (stored once, reusable){'\n'}
                2. Go to a patient and use "Assign Protocol"{'\n'}
                3. All tasks are generated atomically in a transaction{'\n'}
                4. Staff can mark each task Done as it is completed
              </Text>
            </View>
          </BlurView>
        </ScrollView>
      </LinearGradient>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20 },
  endpointBadgeContainer: {
    borderRadius: 12,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  endpointBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  methodBadge: { fontWeight: '800', fontSize: 13, color: '#60a5fa' },
  endpointPath: { fontSize: 14, fontFamily: 'monospace', color: '#e2e8f0' },
  cardContainer: {
    borderRadius: 20,
    marginBottom: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  card: {
    padding: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  label: { fontSize: 15, fontWeight: '600', color: '#ffffff', marginTop: 16, marginBottom: 8 },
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
  previewContainer: {
    borderRadius: 16,
    marginBottom: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
  },
  previewTitle: { fontSize: 15, fontWeight: '700', color: '#34d399', marginBottom: 4 },
  previewLine: { fontSize: 14, color: '#e2e8f0' },
  btn: {
    backgroundColor: '#8b5cf6',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#8b5cf6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  btnText: { color: '#ffffff', fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },
  infoBoxContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  infoBox: {
    padding: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  infoTitle: { fontSize: 16, fontWeight: '700', color: '#ffffff', marginLeft: 8 },
  infoText: { fontSize: 14, lineHeight: 24, color: '#cbd5e1' },
});
