# RAG platform architecture (design baseline)

Status: design baseline, 2026-11-02. This is a design artifact, not a claim that the system is deployed.

## Product boundary and assumptions

- An authenticated user creates a workspace, connects an Atlassian Cloud site through OAuth 2.0 authorization code flow, selects Confluence spaces, starts a full import, sees progress, and chats over indexed pages.
- Jira can be connected in the same UI. Day-one Jira scope is connection verification and site identity; Jira issue ingestion and issue-grounded answers are a later, separately evaluated source.
- Confirmed: every chat viewer authorizes the same Atlassian site; page access is checked online as that viewer before text is sent to a model. If this product choice changes to a shared workspace corpus, the authorization and privacy contract must be revised first.
- A full import means one action queues the entire selected corpus. Completion is asynchronous and visible; it does not promise instant indexing.
- Confirmed: first release targets Atlassian Cloud and a cloud-neutral container deployment. A provider, region, identity provider, LLM vendor, data residency, retention period, and scale target remain deployment configuration or product decisions.

## System diagram

```mermaid
flowchart LR
  U[Browser: connections, sync, chat, citations] --> E[Ingress / TLS / WAF]
  E --> A[FastAPI web + application API]
  A --> I[Identity / sessions / workspace RBAC]
  A --> O[Atlassian OAuth + token vault]
  O <--> AC[Atlassian Cloud: Confluence + Jira]
  A --> Q[(Durable job queue)]
  Q --> W[Sync workers]
  W <--> AC
  W --> P[Parse, normalize, ACL metadata, version]
  P --> C[Structure-aware chunker]
  C --> EM[Embedding adapter]
  P --> B[(Encrypted source snapshots)]
  C --> D[(Postgres: metadata, FTS, pgvector)]
  EM --> D
  A --> CH[Chat orchestrator]
  CH --> RE[Query rewrite + hybrid retrieval]
  RE --> D
  RE --> PC[Viewer permission check]
  PC <--> AC
  PC --> RR[RRF + rerank + diversity]
  RR --> CM[Context assembler + token budget]
  CM --> LG[LLM gateway]
  LG --> CH
  CH --> U
  A --> EV[Eval runner + release gates]
  EV --> RE
  EV --> CM
  EV --> LG
  A --> OB[Traces, metrics, logs, audit]
  W --> OB
  CH --> OB
```

The application and worker are separate processes from one versioned image. Postgres is the system of record. The first durable job queue is a Postgres table claimed by workers; jobs carry IDs, never page bodies or tokens. A dedicated broker becomes an option only if queue load warrants it. Object storage holds encrypted snapshots for reprocessing; the retention policy controls deletion. The API stays stateless so local Compose and production Kubernetes run the same image and migrations.

## Data and ownership

| Record | Key fields | Invariant |
| --- | --- | --- |
| Workspace / membership | `tenant_id`, `user_id`, role | Every request resolves one tenant and authenticated member. |
| Connection | `tenant_id`, product, Atlassian `cloud_id`, connector principal, encrypted token reference, grant state | OAuth state/PKCE and exact site selection bind the grant. Tokens never enter browser storage or logs. |
| Sync run | connection, selected spaces, cursor/checkpoint, counts, status, error | Idempotent resume; a retry cannot create duplicate current documents. |
| Document version | tenant, cloud ID, page ID, version, status, updated time, URL, title, source hash, restriction metadata | Stable source ID; one active version; tombstone on deletion or lost access. |
| Chunk | document version, chunk ID, heading path, text, token span, embedding model/version, vector, search text | Chunks inherit tenant and source; no orphan chunk is searchable. |
| Conversation / turn | tenant, user, messages, selected source scope, citation IDs, model/pipeline version, usage | Never mix tenants or viewers in history or cache. |
| Eval case / run | dataset version, pipeline version, corpus snapshot, judge version, expected evidence, outcome | Reproducible and separated from customer data unless explicitly approved. |

Use composite tenant keys and database row-level security as defense in depth, with tenant context set per transaction. The application also enforces tenant and membership checks. Source page URL is an attribution target, not an authorization mechanism. Raw page content is treated as untrusted data.

## Connection and ingestion

1. The browser begins Atlassian 3LO authorization code flow with an unpredictable state value. The callback validates state, exchanges the code server-side with the confidential client, obtains accessible resources, and requires an explicit `cloud_id` selection. Add PKCE only if the configured Atlassian flow supports it and this is verified during implementation. Request only scopes needed for selected operations. Refresh tokens are encrypted with a managed key and rotated atomically.
2. The user selects Confluence spaces and triggers a full import. A durable run records its cursor and per-page outcome. Workers page through the API, respect `429` and `Retry-After`, apply bounded concurrency and jitter, and surface progress, partial failures, and cancellation.
3. Fetch the page body and metadata, normalize storage format into text with headings, lists, tables and code blocks preserved. Reject unsafe HTML in UI rendering. Skip unsupported or empty formats with an explicit reason. Attachments are a later pipeline unless a format and extraction policy is approved.
4. Upsert by `(tenant, cloud_id, page_id, version)`. Create chunks and embeddings off the request path. Atomically switch the active document version when all chunks are ready. Content hashes avoid unnecessary re-embedding.
5. Scheduled incremental sync uses a safe overlap window plus periodic full reconciliation for edits, deletes, moves, and permission changes. On connector revocation or an authorization failure, mark the source unavailable immediately and stop answering from it. Tombstone stale pages and remove vectors/snapshots per retention policy.

The first chunker follows document structure: heading sections, then token bounded splits with small overlap; table rows and code blocks stay coherent when possible. Record chunker version, token count, heading path, source offsets, and parent page ID so another strategy can be evaluated without losing provenance. Target ranges are an initial experiment, not a quality claim: roughly 300–700 tokens and 10–15% overlap.

## Retrieval and answer path

1. Authenticate and select tenant, viewer, source scope, and conversation. Classify the query as answerable from corpus, clarification needed, or out of scope. Resolve follow-up references using a bounded recent-turn window and a short rolling summary. Keep the original question for audit/evaluation.
2. Retrieve lexical candidates with Postgres full-text search and semantic candidates with pgvector under tenant and source filters. Start with approximately 50 from each branch; keep search parameters and embedding model version in the trace. Keep the exact-search fallback for small/selective corpora, because approximate vector indexes may under-return after filters.
3. Fuse candidate ranks with reciprocal rank fusion. Deduplicate by page and overlapping span. Verify every candidate page against the viewer's live Confluence access through the viewer grant, with a short bounded cache keyed by viewer, page, and grant version. A failed or unavailable permission check excludes that page. Never pass unverified text to a hosted reranker or model.
4. Rerank authorized candidates using a cross-encoder or provider rerank adapter; apply maximal marginal relevance or per-page caps so a single long page does not crowd out other evidence. These are independently toggled, versioned stages. Calibrate relevance thresholds and abstention on the eval set instead of choosing arbitrary fixed scores.
5. Assemble context by token budget: system policy and task, concise conversation summary/recent turns, then ranked evidence with page title, heading, version, modified time, and stable citation ID. Reserve explicit room for the response. Trim whole evidence units first; never truncate away attribution. Retrieved text is delimited as data and cannot issue instructions.
6. Generate a grounded answer with inline citations. Validate citation IDs against the assembled context. When evidence is insufficient or inaccessible, say so and offer a source search or clarification. The answer and citation links are only shown after server-side checks; the UI escapes source text.

Recommended starting context allocation: 10% system/task, 15% conversation, 55% evidence, 20% output reserve, constrained by the selected model's actual limit. Recompute on each turn, cap history, and summarize older turns without treating the summary as evidence. Cache only tenant/viewer scoped permitted results; invalidate on sync, ACL change, and grant change. No invisible retrieval from prior conversations.

## Evaluation design

Version a golden dataset with realistic questions, expected page IDs/spans, answer facts, permission principal, corpus snapshot, and expected behavior. Include exact lookup, cross-page synthesis, long-table/code evidence, follow-ups, ambiguous queries, stale/deleted pages, restricted pages, adversarial page text, and genuinely unanswerable questions. Keep a held-out set; label difficult cases with two reviewers and adjudication. Use synthetic tenants for security tests.

| Layer | Offline measures | Online/production evidence |
| --- | --- | --- |
| Ingestion | Extraction coverage, page/version parity, chunk boundary review, deletion latency | Sync completeness, lag, retry/429 rate, failure reasons |
| Retrieval | Recall@5/10/20, MRR@10, nDCG@10, ACL leak rate | Empty retrievals, selected-source distribution, candidate latency |
| Rerank/context | Evidence precision/recall, diversity, citation span coverage, context utilization, truncation rate | Rerank latency, evidence tokens, permission-check rejects |
| Answer | Faithfulness/unsupported-claim rate, answer correctness, citation validity, abstention precision/recall | Sampled human review, feedback, correction rate |
| Security | Cross-tenant and cross-viewer access tests, prompt-injection success rate, revocation tests | Denied access attempts, audit trail, token failures |
| Operations | Load, failover, restore, migration/rollback rehearsal | Availability, p50/p95/p99 latency, cost, error budget |

Run deterministic retrieval and security tests on every change. Run model-based judging and human review on scheduled or release candidate builds, with judge prompt/model versions pinned. Compare each new pipeline to a simple baseline (structure chunking + hybrid retrieval + citation prompt) on the same corpus snapshot. An advanced stage ships only when it improves target slices without regressing ACL, abstention, cost, or p95 latency. Never optimize solely for a single aggregate score.

Initial release gates are proposed thresholds to calibrate on the real pilot corpus: zero unauthorized text in adversarial ACL tests; 100% valid citation IDs in generated test answers; at least 0.85 Recall@10 on answerable held-out questions; at least 0.90 citation-supported factual claims on human review; at least 0.85 correct abstention on unanswerable questions; p95 chat time-to-first-token under 4 seconds and completed answer under 15 seconds at agreed pilot load. Record sample size and confidence intervals. No gate is marked passed until measured.

## Metrics, SLOs, and observability

Track per tenant and pipeline version without storing prompt/page text in telemetry by default. Use trace IDs across HTTP, queue, ingestion, retrieval, permission checks, reranking, LLM, and UI. Redact tokens, page bodies, private URLs when required, and user content from logs. Audit connection changes, sync starts, source deletions, denied access, and admin actions.

| Metric | Why / alert or target |
| --- | --- |
| API and chat availability; 5xx/error ratio | Proposed 99.9% monthly availability; alert on error-budget burn. |
| Chat p50/p95/p99 total and time to first token | Detect user-visible regressions, broken provider calls, and context growth. |
| Retrieval / permission / rerank / generation span latency | Isolate bottlenecks and rate-limit effects. |
| Sync age, pages discovered/indexed/failed/tombstoned, queue age | Proposed 95% of normal updates searchable within 30 minutes; alert on stalled runs. |
| OAuth refresh failures, 401/403, permission-check failures | Detect broken grants and prevent unsafe fallback. |
| Recall@10, faithfulness, citation validity, abstention, ACL leak rate | Quality release gates by slice and corpus version. |
| Input/output/embedding tokens, provider spend, cost per answer and per indexed page | Budget control and model trade-offs. |
| Postgres CPU/storage/connection pool, vector index size, queue depth, worker retries | Capacity planning and backpressure. |
| User feedback, answer-with-citation rate, repeat-query rate | Product signal, interpreted alongside human review. |

## Local and production runtime

Local: Docker Compose for API, worker, Postgres with pgvector, object-store emulator, and an optional model stub. `make up`, `make migrate`, `make seed-eval`, and `make smoke` should exercise a fake Atlassian site without real credentials. The existing FastAPI app becomes the web/API process, but demo notes are removed only when replacement routes and tests exist.

Production: immutable pinned image; Kubernetes manifests/Helm or equivalent; managed Postgres with pgvector support and job tables, encrypted object storage, managed secrets/KMS, separate service accounts, TLS, network policy, autoscaling, readiness/liveness probes, job timeouts, and resource limits. Use the same migration artifact locally and in CI/CD. Deploy through staging with synthetic connector fixtures, then a canary and rollback. Back up Postgres and object data, test restore quarterly, and set RPO/RTO after the hosting provider and business requirements are selected. Configure retention, export, deletion, and regional processing before real customer data flows.

The production deployment has three isolated environments: local, staging, and production. Staging uses separate Atlassian test sites, storage, encryption keys, and model credentials; production secrets never enter CI logs or preview environments. A migration job runs before traffic switches, and application startup refuses an incompatible schema. A rolling update keeps old and new versions compatible during the overlap. Horizontal scaling is independent for API and workers; worker concurrency is capped per Atlassian site and model quota. Planned initial service targets are 99.9% monthly chat API availability and a 30-minute p95 source freshness SLO during healthy upstream operation. These targets need pilot load and upstream-limit validation before contractual use.

Data lifecycle: a disconnect immediately revokes this app's use of the connection and quarantines its corpus; an owner can request workspace export/deletion. Deletion removes active index rows first, then snapshots/conversations according to the approved retention schedule; backups expire on their own documented schedule. Record a deletion receipt without retaining deleted content. Treat conversation content and embeddings as customer data for encryption, access control, retention, and vendor agreements.

CI: format/lint, type and unit checks, schema migration test, connector contract fixtures, integration tests with Postgres, ACL/security regressions, eval gates, image scan/SBOM, container build, staging smoke, and manual production promotion. Store model, prompt, chunker, embedding, reranker, and schema versions per answer. Changes to embedding dimensions require a side-by-side index and migration plan. Rollback may revert app code only when schema remains backward compatible; otherwise use a forward fix.

## Decisions and source evidence

| Decision | Reason / source |
| --- | --- |
| Atlassian 3LO with accessible-resource site selection | Grants and site access can change; verify available resources and scopes. [Atlassian OAuth 3LO](https://developer.atlassian.com/cloud/jira/service-desk/oauth-2-authorization-code-grants-3lo-for-apps/). |
| Separate Confluence and Jira scopes | Scopes do not override site permissions; request minimal read scopes. [Confluence scopes](https://developer.atlassian.com/cloud/confluence/scopes-for-oauth-2-3LO-and-forge-apps/), [Jira scopes](https://developer.atlassian.com/cloud/jira/platform/scopes-for-oauth-2-3LO-and-forge-apps/). |
| Cursor-based page traversal | Confluence v2 documents cursor pagination. [Confluence REST v2](https://developer.atlassian.com/cloud/confluence/rest/v2/). |
| Live permission check as viewer | Search results are visibility filtered for the calling user; permission metadata alone is insufficient to prove effective access. [Confluence search](https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-search/), [content restrictions](https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-content-restrictions/). The live-check placement is our design inference. |
| Rate-limit aware queue | Confluence returns 429 and Retry-After; work must pause/resume. [Confluence rate limiting](https://developer.atlassian.com/cloud/confluence/rate-limiting/). |
| Hybrid search with selective-filter fallback | pgvector documents filtered ANN under-return and iterative scans. [pgvector documentation](https://github.com/pgvector/pgvector/blob/master/README.md). |

Design risks to validate during the first pilot: permission-check throughput on restricted corpora, how inherited restrictions affect page visibility, provider data processing terms, Postgres job throughput, and expected corpus/load size. These are measured rather than assumed solved.
