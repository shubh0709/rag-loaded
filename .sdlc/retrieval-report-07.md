# Ticket 07 retrieval fixture report

2026-11-02. Local Postgres fixture, three indexed pages in one workspace, two viewers with separate Confluence grants, and one unrelated tenant. Query: `nebula launch`. Confluence responses are simulated through an HTTP transport; no hosted reranker or model is called.

| Viewer | Authorized pages in top 10 | Required page found | API latency |
| --- | --- | --- | --- |
| A | 101, 102, 103 | yes (101) | 26.6 ms |
| B | 101 | yes (101) | 19.3 ms |

Fixture Recall@10: **2/2 = 1.00**. Page 103 has no lexical match and enters through vector search. The fixture captures every reranker input: viewer B's denied pages 102 and 103 never appear. A simulated Confluence 503 excludes page 101; an invalid viewer grant and an unrelated tenant return no results.

Command: `DATABASE_URL=... APP_DATABASE_URL=... .venv/bin/pytest -q tests/test_retrieval.py -s` against the repository's local Postgres database. This is a tiny deterministic fixture and a local latency sample, not a pilot corpus quality or p95 latency gate.
