# Operations rehearsal and release controls

## Local checks

Run `make smoke`, then `sh scripts/restore-rehearsal.sh`. The restore script
creates a custom-format Postgres dump, restores it into a uniquely named
disposable database, compares migration version and job count, and removes the
database and archive on exit. It is for synthetic local data only. It does not
replace a provider snapshot or test object-storage recovery.

Run `.venv/bin/python scripts/load-rehearsal.py http://127.0.0.1:8000 --requests 100 --concurrency 10`
for a readiness load. This checks API and database readiness;
it does not measure chat, upstream permission checks, sync, or model cost. Run
`docker compose logs --no-log-prefix api worker | .venv/bin/python scripts/ops-report.py`
to export the local dashboard. The dashboard reports request status and p95,
chat p95, stage p95, cost-cap blocks, and alerts. API and worker events use
server-generated trace IDs; worker claims include the durable job ID. Events
contain no question, page body, token, URL, or tenant label. Keep raw logs
inside the approved environment; the container disables Uvicorn access logs.

Set `LANGSMITH_TRACING=true`, `LANGSMITH_API_KEY`, and optionally
`LANGSMITH_PROJECT`/`LANGSMITH_ENDPOINT` to send nested operational traces from
both API and worker. The HTTP `X-Trace-ID` is the LangSmith root run ID; worker
logs contain their root trace ID and job ID. Open the configured LangSmith
project and filter by the root ID or trace metadata. Spans record stage names,
counts, status, and duration, without question text, answer text, Confluence
body, credentials, or request URLs. Existing JSON logs remain available for
the ops report. Tracing is disabled unless both the flag and API key are set.
An import creates separate API and worker roots; search their `job_id` metadata
to follow that durable handoff.

The report alerts on HTTP 5xx ratio over 1%, chat p95 over 15 seconds, any
model cost-cap block, permission-check exception, job-process exception,
Atlassian import 429, or unavailable viewer grant. The 429 event reports only
the bounded retry delay; the grant event has no viewer or tenant identifier.
Configure a retained log store and alert routing in the selected hosting
provider. Add queue age, sync freshness, citation validity, and dollar-spend
alerts before a customer pilot. Those signals are not emitted by this local
dashboard yet.

`MODEL_REQUEST_TOKEN_CAP` defaults to 6000 and limits estimated input UTF-8 bytes plus maximum
output tokens per model request. A blocked request fails closed with provider
unavailable status. It is a request-size cap, not a provider spend ceiling.
Set a separate account-level dollar cap after model/pricing selection.

## Staging canary and rollback procedure

Prerequisites: select provider and region; provision isolated staging Postgres,
secrets, ingress, test Atlassian site, model endpoint, and image registry. Record
previous and candidate immutable image digests and a managed database snapshot
ID. Inject secrets through the provider secret manager.

1. Set `APP_IMAGE` to the candidate digest, then run
   `docker compose -f deploy/staging.compose.yaml up -d --no-build --wait api worker`.
   Verify the migration job exited successfully and `/api/ready` is 200.
2. Route only the synthetic canary cohort through staging ingress. Run the
   OAuth/import/chat fixture and the load command against its URL. Export the
   operational report and CI quality report. Stop on any ACL leak, missing
   citation, error alert, or failed readiness check.
3. If the release fails and schema remains backward compatible, set `APP_IMAGE`
   to the recorded previous digest and repeat the Compose command. Verify
   `/api/ready`, the fixture, and the report. Do not reverse the database
   migration automatically. An incompatible migration requires a forward fix
   or an approved restore with an explicit data-loss decision.
4. Record start/end times, image digests, migration version, snapshot ID,
   canary cohort/weight, test outputs, and decision in a deployment record.

For a provider outage or data corruption, restore the managed Postgres snapshot
and object snapshots into an isolated environment, run schema/readiness and
synthetic ACL/citation checks, then switch traffic only after the restore owner
accepts the measured data loss. Test this quarterly. Set RPO, RTO, retention,
regional processing, backup encryption, and restore ownership before production.

No staging canary, managed snapshot restore, or rollback has been observed yet.
The user selected local-only infrastructure and a local model stub for this run.
Provider, region, credentials, ingress, and live model terms must be selected
before resuming the staging release gate.
