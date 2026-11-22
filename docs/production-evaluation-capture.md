# Production answer capture for RAG Evaluation

RAG Loaded stores conversations in Postgres. There is no MongoDB integration in this repository. A conversation turn stores the question, final answer, status, and display citations; it does not contain the ranked evidence or exact model input. The optional `evaluation_captures` table adds those same-run observations.

The `rag_loaded_live_capture` version 1 record is separate from the synthetic case runner's version 1 request/response contract. Live requests have no curated case ID or gold facts; the evaluator must never synthesize those labels from the answer.

## Data flow

1. An enrolled tenant asks a normal chat question. The normal retrieval path checks viewer access before reranking.
2. The answer execution records authorized candidate identities, reranker input, ranked top-10 chunks, selected chunks, the exact messages sent to the model, final answer and citation-to-chunk map, stage timings, model token usage when available, and code/model identifiers. The raw question, prior questions, page text, and answer are present in the capture.
3. The API commits the chat turn, then writes the capture to tenant-scoped Postgres. A capture write error emits `evaluation_capture_failed` and leaves the user answer available. Monitor that event; a missing capture cannot be scored.
4. An operator exports a single tenant's unexpired captures as JSONL. Transfer the file through an approved encrypted, access-controlled channel to RAG Evaluation. The evaluator has no application database credential.
5. RAG Evaluation checks the execution contract, captured authorization boundary, selected context, and structural citation links. It does not re-query Atlassian to prove that the stored access decision is still current. Live answer correctness and semantic support remain `needs_review` until independent reviewed labels are attached.

This is a periodic export path, not automatic streaming. Run exports on an approved schedule for near-live monitoring. Keep the API and evaluator database credentials separate.

## Enable for an approved tenant

Apply migration 9 before switching on capture. Set the following in the RAG Loaded API environment only:

```text
EVAL_CAPTURE_ENABLED=true
EVAL_CAPTURE_TENANT_IDS=<approved-workspace-uuid>[,<another-approved-workspace-uuid>]
EVAL_CAPTURE_RETENTION_DAYS=7
```

Capture is off by default. Startup rejects an enabled capture without an explicit UUID allowlist. Enroll only tenants whose content is approved for evaluation. The capture table has tenant row-level security; the restricted API role can insert and delete but cannot list captures. The operator export uses the administrative database role and requires a tenant UUID. Do not expose this export command as a customer-facing endpoint.

## Export and inspect

On the RAG Loaded operator host, with its administrative `DATABASE_URL`:

```bash
python -m app.evaluation_capture export \
  --tenant-id <approved-workspace-uuid> \
  --since 2026-11-19T00:00:00+00:00 \
  --limit 1000 \
  --output /secure/path/captures.jsonl
```

The command creates a new mode-0600 file and refuses to overwrite one. If more than the limit matches, it fails so an incomplete export cannot look complete. Use narrower time windows for large volumes. The caller must track completed windows and avoid gaps or duplicate processing.

In RAG Evaluation:

```bash
python -m rag_eval.live_traffic \
  --input /secure/path/captures.jsonl \
  --report /secure/path/inspection.json
```

Or upload the JSONL file in **Confluence RAG → Production captures**. The inspection report contains IDs, outcome, counts, and timing; the uploaded source file remains in dashboard session memory. The tab lets a reviewer inspect the answer and selected chunks, record provisional correctness and citation-support verdicts, and download those reviews. A structural failure exits 1. A valid unlabeled live answer is `needs_review`, not a quality pass. Review verdicts do not automatically promote a release gate; claim-level support and independent label adjudication still need the curated review workflow.

## Retention and deletion

Captures expire after the configured number of days. The normal RAG Loaded worker purges expired rows at startup and roughly once per day; `python -m app.evaluation_capture purge-expired` is an operator fallback. Disconnecting a Confluence connection or deleting indexed pages also removes all captures for that tenant, because old model contexts may contain those pages. An independent Atlassian ACL revocation does not yet purge old captures; operators must run `purge-tenant` when such a revocation requires immediate removal. For a tenant deletion request, run `python -m app.evaluation_capture purge-tenant --tenant-id <uuid>` and remove exported copies under the same retention policy. The operator must delete transferred exports and review artifacts separately; database expiry cannot delete those copies.

Before enabling real customer captures, configure encryption at rest and an approved encrypted transfer destination, restrict who can export and review raw content, and establish a deletion process for copies. No production deployment or customer enrollment is performed by this repository change.
