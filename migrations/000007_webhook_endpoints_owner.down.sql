DROP INDEX IF EXISTS webhook_endpoints_owner_idx;
ALTER TABLE webhook_endpoints DROP COLUMN IF EXISTS owner_id;
