# Get Matched notification release / recovery

2026-12-21

Apply `supabase/migrations/011_match_notification_status.sql` before deploying this change. This additive migration preserves existing rows with NULL (historical delivery unknown), while new intake rows start with `{"state":"pending"}`. No entitlement, billing, or provider eligibility changes are included.

Receipt means the intake was saved. A 503 during intake insertion sends no notifications. Matching-query failures do not pretend to be an empty result. Once saved, a request returns receipt even when notification attempts fail; the buyer is not instructed to submit a duplicate.

`match_requests.notification_status` records provider-ID keyed `accepted`, `failed`, or `missing_email`, plus buyer/admin statuses. `accepted` means an HTTP 2xx from the email API, not delivery, a read receipt, qualification, or a provider response. If email is unconfigured all attempts remain failed. The original intake and matched IDs remain available for review. Analytics writes are supplementary, not the receipt source.

## Manual recovery (not automatic retry)

Use service-role/admin database access to review newest requests with pending status, failed or missing-email outcomes, or no matched provider IDs. If the status write fails, structured server logs include the request ID and acceptance outcomes; the durable row remains pending. Correlate logs and email-service records before retrying: pending/timeout can mean an attempt was accepted but final status was not recorded. Never blindly resend all notifications. Resolve missing provider addresses through the existing claimed-provider workflow; do not guess addresses or notify unclaimed entries. Retry only the confirmed failed intended recipients under normal operational authorization, then annotate the record. Historical NULL rows are unknown and must not be mass resent.

Offline verification: `npm test` exercises the actual compiled route with mocked database/email boundaries, including DB failure, query failure, zero matches, missing email, email rejection, acceptance, and absent email configuration. No test inserts real leads or sends mail. `npm run build` validates TypeScript and production rendering; public live form/email delivery is not established by these checks.
