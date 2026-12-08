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
export JWT_SECRET="$(openssl rand -hex 32)"
make up                # starts Postgres on :5434 (adjust if that's free on your machine)
make migrate-up
make run                # starts API on :8080
```

`DB_PRIMARY_DSN` and `JWT_SECRET` (≥32 chars) are the only required settings; see `internal/config/config.go` for the rest (all optional, with defaults). Instead of `export`, you can put the same variables in a local `.env` file — it's loaded automatically on startup and gitignored.

## Frontend

A React + Vite + Tailwind dashboard lives in `web/` — a separate app with its own dev server that calls this API over HTTP (CORS is enabled for it).

```bash
cp web/.env.example web/.env   # VITE_API_BASE_URL defaults to http://localhost:8080
make web-install
make web-dev                   # starts the dashboard on http://localhost:5173
```

Run `make run` in another terminal for the API. If you change `HTTP_ADDR` or the dashboard's port from their defaults, update `CORS_ALLOWED_ORIGIN` (backend, defaults to `http://localhost:5173`) and `VITE_API_BASE_URL` (frontend) to match.
