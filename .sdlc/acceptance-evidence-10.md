# Ticket 10 acceptance evidence and release risks

Date: 2026-11-02. Scope: local synthetic Compose rehearsal. This report does
not certify a production or staging deployment.

| ID | Evidence | Release state |
| --- | --- | --- |
| A1 | Ticket 03 OAuth fixture and browser flow; wrong state/site/scope rejected | Synthetic pass; real Cloud integration pending |
| A2 | Ticket 04 paginated/429 fixture and durable worker restart | Synthetic pass; pilot scale pending |
| A3 | Ticket 06 edit/delete/restriction fixture and active-version checks | Synthetic pass; pilot reconciliation pending |
| A4 | Ticket 08 cited browser answer, held-out answer contract, provider timeout | Synthetic pass; human/model quality gate pending |
| A5 | Tickets 07–09 captured reranker/model inputs and mutation gate | Synthetic pass; live permission throughput pending |
| A6 | `make smoke` passed schema 8 and durable job restart; disposable Postgres restore matched schema 8 and 153 jobs | Local rehearsal only; staging canary, managed snapshot, rollback absent |
| A7 | Trace ID/structured events, local JSON dashboard/alerts (including import 429 and unavailable viewer grant), request token cap, ticket 09 CI quality report | Partial; dollar spend, sync freshness, retained dashboard and pilot load absent |

Local readiness load: 100 requests at concurrency 10, zero errors; p50 19.21 ms,
p95 47.65 ms, p99 56.51 ms. This is not a chat load result. Restore rehearsal
output: `restore passed: schema=8 jobs=153`. `make smoke` completed job
`915c3ceb-f441-4b64-872a-6447636d5d54` after worker restart. The local
dashboard read 135 successful requests, HTTP p95 32.09 ms, and no alerts.
The Postgres-backed suite passed 35 tests with 3 fixture-dependent skips;
Ruff check, format check, and `git diff --check` passed. A synthetic sensitive
query returned trace ID `5733f48dee224297874595089cbe6881`; its URL text
was absent from the rebuilt container's structured logs.

Iteration 19 local verification: the operator report test first failed with
missing throttling and grant-loss counters, then passed after the import/chat
events and report alerts were added. The Postgres import fixture exercised its
429 branch. Focused operations/chat tests passed (14), the full Postgres-backed
suite passed (39, with 3 fixture skips), and `make smoke` passed the cited local
stub chat and durable worker restart. A new disposable restore matched schema 8
and 193 jobs. A 100-request readiness load at concurrency 10 had zero errors:
p50 18.68 ms, p95 27.42 ms, p99 31.34 ms. The exported local report had 107
HTTP 200 requests, HTTP p95 22.29 ms, and no alerts. These are synthetic local
observations; chat load, managed restore, staging canary, and rollback remain
unobserved.

User decision for this run: local infrastructure only and a local model stub.
No cloud staging or live model account is authorized or available, so the
remaining release checks are deferred without treating them as passed.

Release blockers: select provider/region and identity/model providers; provision
staging secrets and ingress; perform canary and rollback with recorded digests;
test managed Postgres and object snapshot restore; set RPO/RTO and retention;
measure chat, sync, ACL, quality, and cost at representative pilot load; connect
the operational events to retained dashboards and alert routing; configure a
provider spend ceiling. No A1–A7 release gate is declared passed by this ticket.
