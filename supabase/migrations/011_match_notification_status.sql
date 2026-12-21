-- Preserve pending/failed notification work for manual reconciliation.
-- Apply before releasing the Get Matched notification-status change.
-- Historical rows stay NULL: their delivery state is unknown, not pending.
alter table match_requests add column if not exists notification_status jsonb;
alter table match_requests alter column notification_status set default '{"state":"pending"}'::jsonb;
