# Ordered delivery tickets

Each ticket is a reviewable vertical slice. The architecture and acceptance IDs are in [spec.md](spec.md). `make` commands below are planned verification interfaces, not existing commands.

| ID | Slice and dependency | Done when / proof |
| --- | --- | --- |
| 01 | Production foundation; none | Pinned API/worker image, Compose, managed-service-shaped config, secrets validation, Postgres migration and job table, health/readiness, CI, staging manifest and rollback doc. `make smoke` exercises local boot and migration. |
| 02 | Identity and tenant isolation; 01 | Login/session, workspace membership, tenant-scoped repository and RLS; two-tenant integration test proves no cross-tenant read/write. |
| 03 | Atlassian connection UI and OAuth; 02 | Confluence/Jira 3LO, site picker, encrypted refresh, disconnect, grant errors; browser flow and OAuth fixture cover state/site/scope failures. |
| 04 | Full Confluence import; 03 | Space picker, durable job, cursor pagination, progress/retry, rate-limit handling; worker restart fixture proves resume and idempotence. |
| 05 | Normalize, chunk and index; 04 | Versioned document/chunk schema, structural extraction, FTS and pgvector, atomic active-version switch; fixture proves source offsets and no duplicate active versions. |
| 06 | Incremental sync and removal; 05 | Edit/delete/restriction reconciliation, tombstones, revoked-connection quarantine; integration fixture proves stale text cannot be retrieved. |
| 07 | Viewer-safe hybrid retrieval; 05 and 03 | Tenant/source filters, lexical+vector candidates, fusion, live viewer checks before rerank; two-viewer test captures and inspects reranker inputs. |
| 08 | Chat and context page; 07 | Conversation UI, bounded history/summary, token-budgeted evidence, citations/abstention, provider timeouts; browser flow and captured model request prove A4/A5. |
| 09 | Quality harness and experiments; 08 | Versioned dataset, baseline and rerank/chunking variants, retrieval/answer/security gates; CI reports by slice and blocks regressions. |
| 09A | Local model stub and chat smoke; 08–09 | Compose runs a clearly labeled deterministic model stub; a cited chat smoke works without external credentials. This does not count as live model quality evidence. |
| 10 | Production operations; 01–09A | Traces, dashboards, alert rules, cost caps, backup/restore, staging canary and rollback; load and restore rehearsal plus runbook prove A6/A7. |

Suggested first implementation sequence is 01 → 02 → 03 → 04/05 → 07/08, with 06 before any external pilot. Ticket 09 begins with fixtures during earlier slices; its full release gate lands after the chat path exists. No production release occurs until all A1–A7 evidence is recorded.
