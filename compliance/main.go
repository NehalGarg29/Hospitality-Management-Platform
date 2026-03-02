package main

import (
	_ "embed"
	"log"
	"net/http"

	"smart-patient-room/compliance/config"
	compdb "smart-patient-room/compliance/db"
	"smart-patient-room/compliance/handlers"
	"smart-patient-room/compliance/repository"
)

// Static assets are embedded at compile time so the binary is fully self-contained.
// go:embed requires that the referenced paths are relative to this file and exist
// at compile time — the docs/ directory is created alongside this file.

//go:embed docs/openapi.json
var openAPISpec []byte

//go:embed docs/swagger.html
var swaggerHTML []byte

//go:embed docs/postman_collection.json
var postmanCollection []byte

func main() {
	cfg := config.Load()

	// Connect to PostgreSQL. The service exits immediately with a clear message
	// if the DB is unreachable — fail-fast is safer than serving half-broken responses.
	database, err := compdb.Connect(cfg.DB)
	if err != nil {
		log.Fatalf(`
Cannot connect to PostgreSQL: %v

Set environment variables (or use defaults):
  DB_HOST     (default: localhost)
  DB_PORT     (default: 5432)
  DB_NAME     (default: smart_patient_room)
  DB_USER     (default: postgres)
  DB_PASSWORD (default: postgres)
  DB_SSLMODE  (default: disable)

Run migrations first:
  createdb smart_patient_room
  psql smart_patient_room < compliance/db/migrations/001_schema.sql
`, err)
	}
	defer database.Close()

	// Seed well-known dev records (idempotent — uses ON CONFLICT DO NOTHING).
	compdb.Seed(database)

	// Build the shared query layer. *repository.Queries is goroutine-safe;
	// a single instance is shared across all handlers.
	queries := repository.New(database)

	// Wire handlers — each receives only the query methods it needs.
	patientHandler := &handlers.PatientHandler{DB: queries}
	complianceHandler := &handlers.ComplianceHandler{DB: queries}
	docsHandler := &handlers.DocsHandler{
		OpenAPISpec:       openAPISpec,
		SwaggerHTML:       swaggerHTML,
		PostmanCollection: postmanCollection,
	}

	// Go 1.22+ ServeMux: METHOD + path patterns with {param} extraction via r.PathValue().
	// Running on :8000 to coexist with the legacy vitals simulator on :8080.
	mux := http.NewServeMux()

	// Patient routes
	mux.HandleFunc("POST /patients", patientHandler.CreatePatient)
	mux.HandleFunc("GET /patients/{id}", patientHandler.GetPatient)
	mux.HandleFunc("POST /patients/{id}/vitals", patientHandler.LogVitals)

	// Compliance routes
	mux.HandleFunc("POST /protocols", complianceHandler.CreateProtocol)
	mux.HandleFunc("POST /patients/{id}/assign-protocol", complianceHandler.AssignProtocol)
	mux.HandleFunc("GET /patients/{id}/tasks", complianceHandler.GetPatientTasks)
	mux.HandleFunc("POST /tasks/{id}/complete", complianceHandler.CompleteTask)

	// Documentation routes — served from embedded bytes, no file system access needed
	mux.HandleFunc("GET /docs/", docsHandler.ServeUI)
	mux.HandleFunc("GET /docs/openapi.json", docsHandler.ServeSpec)
	mux.HandleFunc("GET /docs/postman.json", docsHandler.ServePostman)

	addr := ":" + cfg.Port
	log.Printf("Compliance Engine  →  http://localhost%s", addr)
	log.Printf("Swagger UI         →  http://localhost%s/docs/", addr)
	log.Printf("OpenAPI spec       →  http://localhost%s/docs/openapi.json", addr)
	log.Printf("Postman collection →  http://localhost%s/docs/postman.json", addr)
	log.Fatal(http.ListenAndServe(addr, corsMiddleware(mux)))
}

// corsMiddleware adds CORS headers so the Expo web app (running in a browser)
// can call the compliance API without being blocked by the same-origin policy.
func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

		// Preflight request — browsers send OPTIONS before the actual request.
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
