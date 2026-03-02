package main

import (
	"encoding/json"
	"log"
	"math/rand"
	"net/http"
	"sync"
	"time"
)

// blueprint structure Data Model
type Patient struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	HeartRate  int    `json:"heartRate"`
	Oxygen     int    `json:"oxygen"`
	RoomNumber string `json:"roomNumber"`
}

var (
	patient = Patient{
		ID:         "1",
		Name:       "Nehal Garg",
		HeartRate:  78,
		Oxygen:     99,
		RoomNumber: "ICU 101",
	}
	mu sync.RWMutex
)

// API Endpoint Handler Fucntion
func patientHandler(w http.ResponseWriter, r *http.Request) {
	mu.RLock()
	currentPatient := patient
	mu.RUnlock()

	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*") // Allow Expo frontend to access this
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	json.NewEncoder(w).Encode(currentPatient)
}

// vitalsupdate

func simulatevital() {
	for {
		mu.Lock()
		patient.HeartRate = 60 + rand.Intn(40)
		patient.Oxygen = 95 + rand.Intn(5)
		mu.Unlock()

		log.Println("Vitals Updated", patient.HeartRate, patient.Oxygen)

		time.Sleep(3 * time.Second)
	}
}

// main function Entry point
func main() {
	go simulatevital()
	http.HandleFunc("/patient", patientHandler)

	log.Println("Server runnning on port 8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}
