ALTER TABLE webhook_endpoints ADD COLUMN owner_id UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX webhook_endpoints_owner_idx ON webhook_endpoints (owner_id) WHERE owner_id IS NOT NULL;
