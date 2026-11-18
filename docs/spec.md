# Product specification: Confluence RAG, first release

Status: design baseline. Architecture: [architecture.md](architecture.md).

## Users and outcomes

- A workspace owner connects an Atlassian Cloud site, selects Confluence spaces, starts import, and can observe when pages are ready or failed.
- An authorized workspace member can ask questions in a chat page and open source citations; answers use only pages the viewer can access.
- An operator can deploy the same artifact locally and to staging/production, inspect health and quality, and restore or roll back safely.

## Observable behavior

1. The connections page offers separate Confluence and Jira connect actions, shows site, product, grant status, and disconnect. OAuth callbacks reject invalid state, wrong site, expired grants, and missing scopes without storing tokens in browser state.
2. The import page allows space selection, full sync, retry, cancellation, and status by page count and last update. A completed import has no unreported page failures; partial completion is explicit.
3. The chat page shows conversation history, answer stream/status, citations with page title and modified time, and clear insufficient-evidence or access-unavailable messages. A source citation opens the original Confluence page.
4. Every chat request is tenant and viewer scoped. Newly restricted, deleted, or inaccessible pages contribute no answer text. If the viewer grant is missing or permission verification fails, the answer fails closed with a recoverable action.
5. A repeated sync is idempotent. An edit replaces its searchable version atomically; deletion removes it from retrieval and eventually from retained storage under policy.
6. Admins can see sync lag, errors, model/token cost, latency, retrieval quality, citation validity, and evaluation results without raw page content in standard telemetry.

## Constraints and non-goals

- Production data requires authenticated users, workspace roles, encrypted secrets, durable storage/jobs, backups, and auditable access. No production mode may rely on the current in-memory note store.
- Day one indexes Confluence pages. Jira linking is supported, but Jira issue ingestion, attachments, comments, and Data Center are separate future slices.
- No answer may be presented as sourced when it lacks a valid citation. The system may abstain.
- Providers and region are replaceable through configuration; one concrete provider must be selected before real deployment.

## Acceptance and proof

| ID | Criterion | Proof |
| --- | --- | --- |
| A1 | Owner connects a Cloud site and sees chosen Confluence/Jira resources | OAuth fixture and browser flow, with wrong-state/site tests |
| A2 | One action queues a complete selected-space import with durable progress and retry | Integration test with paginated, rate-limited fixture and worker restart |
| A3 | Edited/deleted pages reconcile without duplicate active versions | Postgres integration test and UI status check |
| A4 | Viewer gets grounded answer with working citations and meaningful abstention | Browser flow plus held-out answer/citation eval |
| A5 | Restricted or revoked content never enters model context for another viewer | Synthetic two-viewer fixture, captured model requests, revocation test |
| A6 | Local Compose and staging run same image/migrations; backup and rollback documented and exercised | Smoke command, staging deployment record, restore rehearsal |
| A7 | Quality, latency, sync and cost are observable and gated | Trace/metric screenshots or exported sample and CI eval report |

Confirmed product decisions: honor each viewer's page permissions; cloud-neutral containers; Atlassian Cloud only for the first release. Decisions needed before live deployment: hosting provider and region, identity provider, LLM/embedding data processing terms, retention, RPO/RTO, corpus size, and query concurrency.
