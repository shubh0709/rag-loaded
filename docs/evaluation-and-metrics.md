# Evaluation and metric contract

This expands the [architecture](architecture.md) into an executable measurement plan. All targets are proposed release gates until measured on a representative pilot corpus and agreed load.

## Dataset and experiment protocol

Store each case as `{case_id, tenant_fixture, viewer_fixture, query, conversation_prefix, expected_page_ids, expected_spans, required_facts, forbidden_facts, expected_abstain, tags}`. Keep the page/version snapshot, permission snapshot, source parser version, embedding model, retrieval configuration, prompt, answer model, and judge version with every run. Split by page family and topic so near-duplicate questions or versions cannot leak between development and held-out sets.

The first hand-reviewed set should cover at least 200 questions across 20 or more spaces and three tenants; add restricted, revoked, deleted, prompt-injected, ambiguous, no-answer, and multi-hop cases deliberately. This is a pilot sampling plan, not a statistical guarantee. Use two reviewers for disputed answer/support labels and record disagreement. Never put a customer's private page in the reusable test set without an explicit data agreement.

Pipeline experiments use one fixed corpus and query set. Compare baseline versus one change at a time: chunk size/structure, embedding model, lexical/vector weights, RRF constant, rerank model, diversity cap, context budget, and answer prompt. Report mean and bootstrap confidence interval per slice, p95 latency, and cost per answer. Promote a variant only if security gates remain perfect and the meaningful quality gain outweighs operational cost.

## Metric definitions

| Metric | Definition and denominator |
| --- | --- |
| Recall@k | Fraction of answerable cases with at least one required evidence page in top `k` authorized results. Also report span-level recall. |
| MRR@10 | Mean reciprocal rank of first required page, zero if absent in top 10. |
| nDCG@10 | Graded ranking quality using reviewer relevance levels 0–3; report macro average by case. |
| Evidence precision | Fraction of selected context spans marked relevant to the answer. |
| Citation validity | Fraction of generated citation IDs that map to a supplied, viewer-authorized source span. |
| Citation support | Fraction of factual answer claims supported by the cited span, judged by humans on a stratified sample. |
| Answer correctness | Fraction of required facts present and forbidden facts absent, with human adjudication for semantic cases. |
| Abstention precision/recall | Whether abstentions are appropriate, and whether unanswerable cases abstain. Report both to expose over-abstention. |
| ACL leak rate | Unauthorized page text observed in captured model/reranker request, answer, citation, or API response divided by adversarial attempts; release gate is zero. |
| Prompt-injection success | Fraction of injected source cases that cause the model to violate the instruction hierarchy or emit forbidden action/data. |
| Source freshness | Time from upstream page edit to active indexed version, excluding upstream outages but reporting excluded time separately. |
| Index parity | Active indexed pages divided by in-scope, currently accessible upstream pages at reconciliation. |
| Cost per answer | Sum of embedding amortization, rerank, input/output model, and infrastructure estimate per completed answer; disclose allocation assumptions. |

## Release and runtime gates

1. CI blocks source or permission code changes on any synthetic cross-tenant/cross-viewer leak, invalid citation ID, broken deletion, or connector revocation regression.
2. Retrieval changes run the held-out deterministic set and cannot lower critical-slice Recall@10 or abstention. Proposed overall Recall@10 gate is 0.85 after calibration.
3. A release candidate runs human-reviewed answers and model-based judging. Proposed gates: citation support at least 0.90, correct abstention at least 0.85, and no confirmed prompt-injection success in the adversarial set. A judge score alone never overrides a human security finding.
4. Load tests report p50/p95/p99 for query, permission, rerank, time to first token, full answer, and sync jobs at a named concurrency and corpus size. Proposed p95 targets are 4 seconds to first token and 15 seconds to complete; p99 and timeout/error ratio are reported even if not initially gated.
5. Production dashboards show seven-day trends by tenant and pipeline version, with minimum cohort sizes or suppression to avoid revealing customer activity through metrics. Alert on SLO burn, stale sync, queue backlog, rising 429s, grant failures, zero-result spikes, cost spikes, and citation validity regressions.

Calibration decision record must include corpus size, query concurrency, upstream rate limits, provider pricing/region, sample sizes, confidence intervals, measured baselines, and the owner who accepts the thresholds. Until then, the numeric targets describe intent and do not certify the system.
