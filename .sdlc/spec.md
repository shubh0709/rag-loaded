# Reviewed specification for the Ralph run

The product and acceptance contract is [../docs/spec.md](../docs/spec.md). The architecture is [../docs/architecture.md](../docs/architecture.md), and the evaluation contract is [../docs/evaluation-and-metrics.md](../docs/evaluation-and-metrics.md). The ticket order is [../docs/tickets.md](../docs/tickets.md).

Confirmed scope: honor each viewer's Confluence page permissions; initial connector targets Atlassian Cloud; use cloud-neutral containers. The first release includes a Jira connection, Confluence page import, and a cited chat page. Jira issue ingestion, attachments, comments, and Atlassian Data Center are out of scope. A full import is asynchronous, with durable progress and explicit partial failures.

Security invariant: no page text may enter a hosted reranker or LLM context until the viewer's live Atlassian grant confirms access. Missing or failed checks fail closed. Every request is tenant scoped. Tokens and page bodies are absent from ordinary telemetry.

Production invariant: the same versioned application image and migrations run locally and in production-shaped staging; the app uses durable storage and jobs, secrets management, health probes, backups, and rollback. Do not claim live production deployment without a selected provider, region, credentials, and an observed deployment.

Read the linked documents for A1–A7, data contracts, evaluation gates, metrics, and operational requirements. Do not reduce the release gates to pass a ticket.

Current execution scope (user decision, 2026-11-02): local infrastructure only and a local model stub only. Add a clearly labeled, deterministic provider-compatible stub for local chat exercises without real provider credentials. This does not satisfy live model quality or staging release gates; keep those requirements in ticket 10.
