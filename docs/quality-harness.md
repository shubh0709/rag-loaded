# Deterministic quality harness

Run `python -m scripts.evaluate --dataset tests/fixtures/quality_v1.json --report quality-report.json` from the repository root. Exit status 1 means a gate failed. CI publishes the JSON report, including overall and tagged-slice counts, for every run. `tests/test_quality.py` mutates the fixture permission decision to demonstrate that a restricted page entering the real rerank path fails the gate and CLI.

The held-out fixture pins its dataset, corpus, permissions, parser, embedding, prompt hash, recorded answer model, and judge versions. Each case names a synthetic tenant/viewer, query, expected pages/spans/facts, permission snapshot, and tags. `baseline-v1` preserves authorized fusion order; `rerank-v1` calls the application reranker. Both execute the current retrieval, context, answer, citation, and final access-check code. The report includes a dataset SHA-256 and current retrieval settings so runs can be compared on the same inputs.

For this small synthetic set, every case must meet page and span Recall@10, expected abstention, literal required/forbidden facts, valid citations, and zero unauthorized page text in reranker input, model context, or response. These are exact regression gates, not calibrated release thresholds. The set has six cases and does not establish the proposed 200-question, 20-space, three-tenant human-reviewed pilot, semantic citation support, model-based prompt-injection resistance, confidence intervals, latency, or cost. Those still require a representative corpus, approved model/provider, human adjudication, and calibration before release. See [evaluation-and-metrics.md](evaluation-and-metrics.md).

## Curated evaluation pack

RAG Evaluation owns the Phase 1 curated pack at `../../rag-evaluation/curated/book_grounded_v1.json`. This repository owns its paired corpus and grant manifest at `tests/fixtures/curated_corpus_v1.json`. The existing six-case local quality harness keeps using `quality_v1.json` until the Phase 2 adapter connects the new pack to a single chat execution. The curated manifest is synthetic and does not represent a provisioned staging site.
