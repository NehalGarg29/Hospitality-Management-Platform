package handlers

import "net/http"

// DocsHandler serves the Swagger UI, OpenAPI specification, and Postman collection.
// Content is injected at startup via go:embed (in compliance/main.go) so the
// binary is fully self-contained — no static file server required.
type DocsHandler struct {
	OpenAPISpec       []byte
	SwaggerHTML       []byte
	PostmanCollection []byte
}

// ServeUI serves the Swagger UI HTML page at GET /docs/.
func (h *DocsHandler) ServeUI(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Write(h.SwaggerHTML)
}

// ServeSpec serves the OpenAPI 3.0 JSON spec at GET /docs/openapi.json.
// Swagger UI fetches this automatically when it loads.
func (h *DocsHandler) ServeSpec(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write(h.OpenAPISpec)
}

// ServePostman serves the Postman collection as a downloadable attachment
// at GET /docs/postman.json.
func (h *DocsHandler) ServePostman(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Disposition", `attachment; filename="compliance_api.postman_collection.json"`)
	w.Write(h.PostmanCollection)
}
