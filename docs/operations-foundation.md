# Foundation operations

## Local verification

Run `make smoke` with Docker Compose v2. It builds `rag-loaded:0.1.0` once for
the API, worker, and migration process; starts Postgres; applies migration 1;
checks readiness; stops the worker; enqueues a probe job in Postgres; restarts
the worker; and waits for that same job ID to become `done`. The named database
volume survives `docker compose down`. Run `docker compose down -v` only when
intentionally discarding local data.

## Staging deployment shape

Build and push one versioned image, record its registry digest, and set
`APP_IMAGE=registry.example/rag-loaded@sha256:...` for
`deploy/staging.compose.yaml`. Use a managed Postgres instance that supports
pgvector. Inject `DATABASE_URL` and `APP_SECRET_KEY` from the staging secret
manager into the Compose process. Use a separate database, secret, and network
from production. The migration service runs before API and worker startup.
Probe `/api/health` for liveness and `/api/ready` for database/schema readiness.
The API refuses startup on an incompatible schema. Configure TLS and an ingress
at the hosting layer before exposing this service. This manifest is a staging
shape; a provider and region must be chosen before a real deployment record.

## Backup and rollback

Before migration, capture a managed Postgres snapshot and record the running
image digest. Migration 1 is additive. On a bad application release, set
`APP_IMAGE` to the previous digest and restart API/worker; leave schema 1 in
place. Do not roll back the database automatically. If a future migration is
incompatible, use a forward fix or restore a tested snapshot after an explicit
data-loss decision. Verify `/api/ready`, then run the job durability smoke
against staging with synthetic data. Record snapshot ID, digests, times, and
results in the deployment record. RPO/RTO and restore rehearsal belong to
ticket 10 after the provider is selected.
