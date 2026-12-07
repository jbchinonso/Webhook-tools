CREATE TABLE delivery_attempts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID NOT NULL REFERENCES webhook_events(id) ON DELETE CASCADE,
    destination_id  UUID NOT NULL REFERENCES webhook_destinations(id) ON DELETE CASCADE,
    attempt_number  INT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('success', 'failed')),
    response_status INT,
    error           TEXT NOT NULL DEFAULT '',
    attempted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX delivery_attempts_event_idx ON delivery_attempts (event_id, attempted_at DESC);
