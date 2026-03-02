package models

import "time"

// Patient represents a registered patient in the system.
// Keeping this minimal so it can be extended (e.g., DOB, room number) without
// breaking the compliance layer. CreatedAt is the authoritative registration timestamp.
type Patient struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}
