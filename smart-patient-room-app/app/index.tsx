import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

type Patient = {
  id: string;
  name: string;
  heartRate: number;
  oxygen: number;
  roomNumber: string;
}

export default function HomeScreen() {
  const [patient, setPatient] = useState<Patient | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      fetch("http://localhost:8080/patient")
        .then((res) => res.json())
        .then((data: Patient) => setPatient(data))
        .catch((err) => console.error(err));
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  if (!patient) {
    return <Text>Loading patient data....</Text>;
  }

  const isCriticalHeartRate = patient.heartRate > 100;
  const isCriticalOxygen = patient.oxygen < 95;

  return (
    <View style={styles.container}>
      <Text style={styles.name}>{patient.name}</Text>
      <Text>Room: {patient.roomNumber}</Text>
      <Text
        style={[
          styles.value,
          isCriticalHeartRate ? styles.alert : styles.normal,
        ]}
      >
        Heart Rate: {patient.heartRate}
      </Text>
      <Text
        style={[
          styles.value,
          isCriticalOxygen ? styles.alert : styles.normal,
        ]}
      >
        Oxygen : {patient.oxygen}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  name: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 10,
  },
  value: {
    fontSize: 18,
    marginVertical: 4,
  },
  alert: {
    color: "red",
    fontWeight: "bold",
  },
  normal: {
    color: "green"
  },
});
