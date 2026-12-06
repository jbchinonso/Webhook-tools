# Webhook — Backend

Modular monolith that captures inbound webhooks. Each registered endpoint gets a stable public URL; whatever a third party sends to it is stored as an event for inspection. Built in Go.

## Stack

- Go 1.25, Gin, PostgreSQL 16
- GORM for persistence
- golang-migrate for schema, `log/slog` for structured logs
- Docker Compose for local Postgres

## Getting Started

```bash
export DB_PRIMARY_DSN="postgres://postgres:postgres@localhost:5434/webhook?sslmode=disable"
make up                # starts Postgres on :5434 (adjust if that's free on your machine)
make migrate-up
make run                # starts API on :8080
```

`DB_PRIMARY_DSN` is the only required setting; see `internal/config/config.go` for the rest (all optional, with defaults). Instead of `export`, you can put the same variables in a local `.env` file — it's loaded automatically on startup and gitignored.
