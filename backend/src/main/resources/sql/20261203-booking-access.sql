-- Additive upgrade for the existing Ziggiz schema. Run as one batch on the destination database.
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 5000;

BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @lock_result int;
    EXEC @lock_result = sys.sp_getapplock
        @Resource = 'ziggiz-20261203-booking-access', @LockMode = 'Exclusive', @LockOwner = 'Transaction';
    IF @lock_result < 0 THROW 50001, 'Could not acquire the schema migration lock.', 1;

    IF COL_LENGTH('dbo.bookings', 'customer_name') IS NULL
        ALTER TABLE dbo.bookings ADD customer_name varchar(255) NULL;
    IF COL_LENGTH('dbo.bookings', 'payment_access_hash') IS NULL
        ALTER TABLE dbo.bookings ADD payment_access_hash varchar(64) NULL;
    IF COL_LENGTH('dbo.reviews', 'author_name') IS NULL
        ALTER TABLE dbo.reviews ADD author_name varchar(255) NULL;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.bookings') AND name = 'ix_booking_slot')
        CREATE INDEX ix_booking_slot ON dbo.bookings (option_id, date, session_time, status);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.bookings') AND name = 'ix_booking_status_id')
        CREATE INDEX ix_booking_status_id ON dbo.bookings (status, id);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.reviews') AND name = 'ix_review_displayed_id')
        CREATE INDEX ix_review_displayed_id ON dbo.reviews (displayed, id);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.payments') AND name = 'ix_payment_transaction')
        CREATE INDEX ix_payment_transaction ON dbo.payments (provider_transaction_id);
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    THROW;
END CATCH;
