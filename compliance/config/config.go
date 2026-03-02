package config

import (
	"fmt"
	"os"
)

// Config holds all runtime settings for the compliance service.
// Values are sourced from environment variables so the same binary runs
// unchanged in dev, staging, and production.
type Config struct {
	DB   DBConfig
	Port string
}

// DBConfig groups every PostgreSQL connection parameter.
type DBConfig struct {
	Host     string
	Port     string
	Name     string
	User     string
	Password string
	SSLMode  string
}

// DSN formats the Data Source Name expected by lib/pq.
func (c DBConfig) DSN() string {
	return fmt.Sprintf(
		"host=%s port=%s dbname=%s user=%s password=%s sslmode=%s",
		c.Host, c.Port, c.Name, c.User, c.Password, c.SSLMode,
	)
}

// Load reads config from environment, falling back to sensible local-dev defaults.
func Load() Config {
	return Config{
		Port: getEnv("PORT", "8000"),
		DB: DBConfig{
			Host:     getEnv("DB_HOST", "localhost"),
			Port:     getEnv("DB_PORT", "5432"),
			Name:     getEnv("DB_NAME", "smart_patient_room"),
			User:     getEnv("DB_USER", "postgres"),
			Password: getEnv("DB_PASSWORD", "postgres"),
			SSLMode:  getEnv("DB_SSLMODE", "disable"),
		},
	}
}

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}
