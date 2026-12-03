-- Additive upgrade for the existing Ziggiz schema on Supabase Postgres.
-- Run as one batch on the destination database (Supabase SQL editor or psql).
BEGIN;
SET LOCAL lock_timeout = '5s';
SELECT pg_advisory_xact_lock(hashtext('ziggiz-20261203-booking-access-postgres'));

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS customer_name varchar(255) NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_access_hash varchar(64) NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS author_name varchar(255) NULL;

CREATE INDEX IF NOT EXISTS ix_booking_slot ON bookings (option_id, date, session_time, status);
CREATE INDEX IF NOT EXISTS ix_payment_transaction ON payments (provider_transaction_id);

COMMIT;
