# LangSmith evaluation lab for RAG Loaded

This guide turns the linked [LangSmith evaluation topics](https://docs.langchain.com/langsmith/manage-datasets-in-application) into exercises against **RAG Loaded**. The code is in [`app/langsmith_lab.py`](../app/langsmith_lab.py), the runner in [`scripts/langsmith_lab.py`](../scripts/langsmith_lab.py), and assertions in [`tests/test_langsmith_lab.py`](../tests/test_langsmith_lab.py). Run from `rag-loaded/`:

```bash
LANGSMITH_TRACING=false DEBUG=false .venv/bin/python -m pytest tests/test_langsmith_lab.py -q
LANGSMITH_TRACING=false DEBUG=false .venv/bin/python -m scripts.langsmith_lab --mode local
```

The local run executes the actual retrieval, permission, context, answer, citation, and final permission-check code through `LocalAdapter`. Its cases and candidate pages are built around RAG Loaded’s Confluence imports, viewer permissions, sync, and citations. The fixtures live entirely in `tests/fixtures/` and are not copied from another evaluation repository. Database, Atlassian, and model calls use synthetic fixtures and case-keyed recorded responses. The 14 curated labels are **drafts**; deterministic checks demonstrate mechanics and regressions, not production answer quality. `upload_results=False` prevents LangSmith trace/result upload, although this installed SDK may still attempt a harmless `/info` lookup. Cloud mode is explicit:

```bash
LANGSMITH_API_KEY=... DEBUG=false .venv/bin/python -m scripts.langsmith_lab \
  --mode cloud --dataset rag-loaded-synthetic-lab --max-concurrency 2
```

Cloud mode accepts only names beginning `rag-loaded-synthetic-` and writes a synthetic dataset and experiment to the configured LangSmith workspace. Do not upload real Confluence content until the existing [production capture controls](production-evaluation-capture.md) are approved and configured. The runner does not make a production API request.

## Using indexed Confluence data in Postgres

The optional [database provenance test](../tests/test_indexed_confluence_db.py) reads the configured Postgres database in a read-only transaction. It checks active Confluence chunks, verifies that each chunk matches its offsets in the stored normalized page text, and rejects active chunks attached to inactive versions or another product. Its query returns aggregate counts only; it does not copy page text, titles, tenant IDs, or credentials into test fixtures, LangSmith, or test output. It uses the administrative `DATABASE_URL`, so run it only against the intended database:

```bash
RAG_LOADED_DB_EVAL=1 DEBUG=false .venv/bin/python -m pytest tests/test_indexed_confluence_db.py -q
```

The test skips unless `RAG_LOADED_DB_EVAL=1` is set and requires at least one active Confluence chunk. It is a check of **real indexed data and provenance**, not an answer-quality evaluation: Postgres pages do not supply independently reviewed questions, expected answers, or current viewer permissions. The 14-case LangSmith lab therefore continues to use the local synthetic corpus and recorded model responses. A real-data LangSmith experiment would require an approved tenant, current permission checks, reviewed labels, and explicit data-handling approval. The production capture path is separate and requires schema migration 9 before it can collect exact model inputs and outputs.

```mermaid
flowchart LR
  D[Curated cases + synthetic corpus/grants] --> T[LangSmith target]
  T --> R[Real retrieval and permission code]
  R --> C[Context and answer code]
  C --> O[Output: answer, citations, ranked/selected spans]
  O --> ER[Retrieval evaluator]
  O --> EA[Answer and citation evaluator]
  ER --> X[Per-case experiment results]
  EA --> X
  X --> H[Human review of disputed/semantic cases]
```

## How the coded tests fit into evaluation

The evaluation has four different checks. A test should be read at its own layer: passing a wiring test does not imply that the application gives good answers.

```mermaid
flowchart LR
  D[1. Case and reference labels] --> T[2. RAG target execution]
  T --> S[3. Per-case evaluators]
  S --> E[4. Experiment and review]
  T --> A[Permission and citation contract tests]
  S --> M[Metric definition tests]
  E --> W[SDK wiring tests]
  E --> H[Human label and judge audit]
```

**Case** is an input question, synthetic viewer/grants, and draft expected behavior. **Target** is one execution of RAG Loaded. **Evaluator** turns its output into named scores. **Experiment** repeats that process across cases and stores or prints the results. The fixture check validates the local case data; target/evaluator tests check execution and scoring, while SDK tests check experiment configuration. The judge audit and feedback tests concern how results are reviewed after execution.

The examples below describe **every test in** [`tests/test_langsmith_lab.py`](../tests/test_langsmith_lab.py). “Covers” states the precise assertion. “Does not cover” names the main gap before using that result for production.

### 1. `test_confluence_cases_use_local_pages_and_search_candidates`

- **What it does:** Confirms every case has a local request and candidate-page set, each labeled evidence span is present in a local Confluence page, and the pack points to the same fixture checksum.
- **Why it matters:** It prevents a borrowed or drifted dataset from silently entering RAG Loaded's evaluation lab.
- **Covers:** Internal consistency of the synthetic case, page, and search-candidate files.
- **Does not cover:** Live Confluence content, actual search-candidate generation, or human approval of labels.

### 2. `test_confluence_case_runs_match_labeled_status_and_access_boundary`

- **What it does:** Executes all 14 local Confluence scenarios and checks their expected status, ACL boundaries, citation structure, and expected retrieval pages. It also checks literal facts except for the deliberately wrong answer case.
- **Why it matters:** A case file is useful only when the app actually runs each case and its main invariants hold.
- **Covers:** LocalAdapter execution over the project-specific Confluence corpus and recorded responses.
- **Does not cover:** Live Atlassian search, a real model, or human-reviewed answer quality.

### 3. `test_target_runs_shipped_rag_with_expected_contract`

- **What it does:** Runs the `space-import-lookup` case through `target`. It checks for an answered result, the recorded text `Select one or more distinct Confluence spaces; the full import is queued [S1].`, ranked and selected evidence, model context, correlation ID, and a matching status score.
- **Why it matters:** Every later score depends on a stable target output shape. This is the smoke test for the dataset → RAG execution → evaluator boundary.
- **Covers:** One synthetic, answerable question flowing through the real retrieval/chat code with mocked external I/O.
- **Does not cover:** A real provider response, real Confluence or database access, answer correctness across the full dataset, or the accuracy of any semantic judge.

### 4. `test_intermediate_retrieval_checks_permission_before_reranking`

- **What it does:** Runs `restricted-confluence-page` for a viewer who cannot read page `102`; verifies page `102` is absent from the reranker's input. It then injects page `102` into a copied output and verifies `reranker_acl_safe` changes from `1` to `0`.
- **Why it matters:** The final answer could look safe even after private text was sent to a reranker. This test checks an earlier trust boundary and verifies the evaluator detects a deliberate violation.
- **Covers:** The synthetic viewer's reranker input and the evaluator's response to one unauthorized page identity.
- **Does not cover:** Every tenant/permission transition, raw text leaking through a different field, the model request, or the final HTTP response. The separate selected-context test checks the next boundary.

### 5. `test_multi_scores_expose_numeric_and_categorical_metrics`

- **What it does:** Scores `space-import-lookup` and checks `page_recall_at_10 = 1`, `mrr_at_10 = 1.0`, `outcome = answered`, and that each score has a LangSmith-style `key` plus `score` or `value`.
- **Why it matters:** Retrieval ranking and outcome are different dimensions. Emitting them together lets an experiment show which part changed.
- **Covers:** Metric names, expected values for one easy case, and the multi-score return shape.
- **Does not cover:** Aggregate metric calculations, statistical uncertainty, quality thresholds, or whether the labels are correct.

### 6. `test_unanswerable_case_omits_recall_denominator`

- **What it does:** Runs `no-confluence-access`, checks abstention, confirms no `page_recall_at_10` result is emitted, and checks the expected status matches.
- **Why it matters:** Retrieval recall asks whether expected evidence was found. When there is no expected evidence, assigning recall `0` would unfairly lower the retrieval score; assigning `1` would inflate it.
- **Covers:** One unanswerable case and the per-case rule that recall is not applicable.
- **Does not cover:** Whether all unanswerable questions abstain, whether abstention is calibrated, or how an experiment aggregates absent values.

### 7. `test_wrong_answer_fails_even_when_citation_is_valid`

- **What it does:** Runs `wrong-but-cited`. The cited Confluence import page is structurally valid, so `citation_valid = 1`, while the required fact that the import is queued is missing, so `literal_facts_match = 0`.
- **Why it matters:** A citation marker and real source identity do not make the answer correct. This case prevents citation structure from standing in for answer accuracy.
- **Covers:** Separation of structural citation validity from a deterministic fact check.
- **Does not cover:** Paraphrases, partial answers, factual contradictions outside the listed facts, or whether a cited span actually supports a claim.

### 8. `test_multi_turn_simulation_passes_prior_questions_into_context`

- **What it does:** Runs two questions. It inspects the second turn's model context and confirms both the previous question and current question are present.
- **Why it matters:** The chatbot's behavior depends on history; a single-turn dataset cannot expose a broken history handoff.
- **Covers:** The existing prior-question context-building path in a two-turn synthetic conversation.
- **Does not cover:** A real persisted conversation, follow-up answer quality, history truncation, topic switching, or changes in access between turns.

### 9. `test_local_experiment_config_is_explicit_and_does_not_upload`

- **What it does:** Replaces `langsmith.evaluate` with a mock and inspects the call. It checks `upload_results=False`, three repetitions, concurrency two, the number of examples, and the chosen evaluator.
- **Why it matters:** Experiment options affect cost, reproducibility, and data handling. A test of the call configuration catches accidental option changes before an experiment runs.
- **Covers:** Arguments passed by `run_local` to the SDK.
- **Does not cover:** LangSmith's actual execution, network behavior, or a guarantee that other code cannot send data. The separate CLI smoke run executes the SDK locally.

### 10. `test_cloud_experiment_uses_curated_synthetic_cases`

- **What it does:** Uses a mock client to check that a missing dataset is created from all local cases and that `evaluate` receives the named dataset and client.
- **Why it matters:** Cloud experiments must use the same case inputs and references as local experiments, so their results can be compared.
- **Covers:** Dataset creation and evaluation call wiring for the repository's synthetic pack.
- **Does not cover:** A real upload, existing-dataset contents, access controls, or a general proof that no private data could ever be uploaded. Cloud mode was not executed in verification.

### 11. `test_labeled_cases_are_drafts_not_human_validated`

- **What it does:** Checks every loaded case has `review_state = draft`.
- **Why it matters:** A dataset can be technically well formed while its expected answers are still unreviewed. The test prevents this lab from silently treating draft labels as approved gold data.
- **Covers:** The current fixture's review-state metadata.
- **Does not cover:** Whether reviewers will agree with a label or whether a future dataset is sufficiently representative. This assertion will intentionally need updating once labels are approved.

### 12. `test_async_recipe_uses_aevaluate_without_upload`

- **What it does:** Mocks `aevaluate`, invokes its asynchronous target for one case, and checks local mode and concurrency arguments.
- **Why it matters:** It demonstrates how the synchronous RAG target can be called by LangSmith's async evaluation API when an async runner is useful.
- **Covers:** Async wrapper and SDK call shape.
- **Does not cover:** True asynchronous provider I/O, speedup under load, rate-limit behavior, or live SDK execution.

### 13. `test_existing_experiment_reuses_runs`

- **What it does:** Mocks `evaluate` and checks `score_existing` passes an experiment name rather than the target function, with the current evaluator.
- **Why it matters:** A new evaluator can score stored runs without paying to generate the same answers again, and its scores can be compared against the same outputs.
- **Covers:** The function's SDK call arguments.
- **Does not cover:** Fetching an actual experiment, checking its dataset/version, or proving that the SDK makes no target call in a live workspace.

### 14. `test_feedback_is_attached_to_trace_and_presigned_url_is_scoped`

- **What it does:** With a mock client, logs a `user_rating`, rejects a score outside `0/1`, and asks for a feedback URL tied to a run and feedback key.
- **Why it matters:** User feedback needs a trace reference to be useful for case review. A server-issued scoped URL lets a browser submit a rating without holding the LangSmith API key.
- **Covers:** Helper validation and arguments sent to the feedback/token methods.
- **Does not cover:** Actual token security, expiry, browser submission, consent, or whether a thumbs-down means the answer is factually wrong.

### 15. `test_judge_audit_counts_false_passes_and_fails`

- **What it does:** Supplies four toy `(human, judge)` pairs and checks both error rates are `0.5`.
- **Why it matters:** A judge's agreement percentage can hide dangerous false passes. Separate false-pass and false-fail rates reveal that asymmetry; disagreement cases can guide prompt improvement.
- **Covers:** False-pass and false-fail arithmetic on a tiny constructed example.
- **Does not cover:** A real judge, independent human labels, confidence intervals, or slice-level error rates.

### 16. `test_few_shot_examples_select_judge_disagreements`

- **What it does:** Gives `few_shot_examples` two human/judge disagreements and one agreement. It checks only the disagreements are returned, in stable case-ID order.
- **Why it matters:** Disagreements are useful examples for revising a judge prompt; agreements add less information to that targeted exercise.
- **Covers:** Deterministic selection from supplied labels.
- **Does not cover:** Whether the examples are diverse, safe to place in a prompt, or separate from a held-out audit set. A real tuning workflow must enforce that split.

### 17. `test_retry_failed_cases_excludes_successful_executions`

- **What it does:** Marks `space-import-lookup` successful and checks that the retry list contains every other case but excludes that one.
- **Why it matters:** Retrying only failed executions avoids paying to rerun successful examples. A low quality score is still a completed execution and should not enter this list.
- **Covers:** Selection from a supplied set of successful case IDs.
- **Does not cover:** Querying LangSmith for successful runs, identifying transient versus permanent failures, backoff, or writing retries to the same experiment.

### 18. `test_selected_context_acl_failure_is_separate_from_retrieval`

- **What it does:** Adds unauthorized page `102` to a copied `selected` context. It confirms `reranker_acl_safe` stays `1` but `selected_acl_safe` becomes `0`.
- **Why it matters:** Permission safety must be checked at each handoff. A clean reranker input cannot certify the later model context.
- **Covers:** The selected-span identity check and independent reporting of two ACL boundaries.
- **Does not cover:** Whether raw model message text contains a secret despite safe selected IDs, the response body, or live authorization at response time.

### 19. `test_literal_scores_do_not_claim_semantic_citation_support`

- **What it does:** Runs `correct-but-unsupported`, where the answer says missing Confluence pages are removed but cites a page about saving the sync schedule. It observes passing literal fact and citation-structure scores and asserts that no `citation_support` score is emitted.
- **Why it matters:** It makes a measurement gap visible. The test would be misleading if those passing structural scores were presented as proof that each claim is grounded in its cited span.
- **Covers:** Honest naming and omission of an unimplemented semantic metric.
- **Does not cover:** Claim extraction, entailment, reviewer agreement, or any actual citation-support decision.

### 20. `test_cloud_lab_rejects_non_synthetic_dataset_name`

- **What it does:** Passes `production-customer-data` as the cloud dataset name and expects `run_cloud` to reject it before calling a client.
- **Why it matters:** This learning command should remain visibly scoped to synthetic exercises.
- **Covers:** The dataset-name prefix guard.
- **Does not cover:** Inspecting the contents of an already existing dataset with an allowed name, broader data-loss prevention, or workspace permissions.

### What the whole suite can and cannot tell us

Together, these tests verify a **synthetic RAG execution contract**, several deliberately injected evaluator failures, and LangSmith SDK call configuration. They help answer: “Will our target and score definitions notice these known regressions?” They do not answer: “How often will production users get correct, supported, safe answers?” That requires approved representative cases, independent labels, real-model runs, semantic claim-support review, permission and leakage checks across all stages, and calibrated thresholds.

The experiment's per-case scores should be read together. For example:

| Result pattern | Interpretation | Next action |
| --- | --- | --- |
| Low `page_recall_at_10`, then wrong answer | Evidence was missed before generation. | Inspect retrieval, indexing, and grants. |
| High recall, valid citation, wrong literal fact | Evidence was available but generation or answer selection failed. | Inspect selected context and answer. |
| Safe reranker input, unsafe selected context | Later context assembly crossed the access boundary. | Block release and inspect context construction. |
| Correct literal fact, valid citation, no support score | Structural checks passed; grounding is unknown. | Send the claim and cited span for human review or a calibrated judge. |
| `provider_error` | No usable answer was generated. | Track reliability separately; retry only a transient execution failure. |

## How to read the verdicts

**Keep** means a production evaluation should retain the concept, though its sample size, labels, and thresholds still need calibration. **Conditional** means keep it only when the named architecture or workflow exists. **Learning only** means the exercise is useful for understanding LangSmith but should not become a production gate. A passing local test only proves the implementation contract and synthetic regression behavior.

### Define the target

| Technique | Exercise and test | Production verdict |
| --- | --- | --- |
| [Define a target function](https://docs.langchain.com/langsmith/define-target-function) | `target(inputs)` maps a curated case to one full RAG execution; `test_target_runs_shipped_rag_with_expected_contract`. | **Keep.** This is the primary end-to-end target. |
| [Evaluate intermediate steps](https://docs.langchain.com/langsmith/evaluate-on-intermediate-steps) | `retrieval_scores` checks ranked page recall, MRR, and that reranker input contains only authorized pages; `test_intermediate_retrieval_checks_permission_before_reranking`. | **Keep.** Retrieval, ACL, and context failures must be separated from answer failures. |
| [Evaluate a runnable](https://docs.langchain.com/langsmith/langchain-runnable) | The app exposes Python functions, not a LangChain `Runnable`; the same `target` contract is the exercise. A runnable wrapper would add an unused abstraction. | **Conditional** on adopting LangChain runnables. |
| [Evaluate a graph](https://docs.langchain.com/langsmith/evaluate-graph) | The shipped flow is a linear Python call path. Use the target and captured stages as the current graph-shaped view; no LangGraph graph is created. | **Conditional** on adopting LangGraph. |
| [Simulate multi-turn interactions](https://docs.langchain.com/langsmith/multi-turn-simulation) | `simulate_turns` feeds previous questions into the next real context build; `test_multi_turn_simulation_passes_prior_questions_into_context`. | **Keep**, with reviewed multi-turn labels and cross-turn permission cases. |
| [Evaluate agent trajectories](https://docs.langchain.com/langsmith/trajectory-evals) | Current RAG makes one retrieval pass; no tool-choice trajectory exists. The reranker/selected span trace is inspected instead. | **Conditional** on a tool-using or iterative retrieval agent. |

The target boundary matters: a clean final answer can hide a retrieval authorization error, while a bad answer can have valid citations. The tests prove both failure modes separately.

### Scoring

| Technique | Exercise and test | Production verdict |
| --- | --- | --- |
| [Multiple scores in one evaluator](https://docs.langchain.com/langsmith/multiple-scores) | `scores` returns recall, MRR, ACL, status, literal facts, citation validity, and outcome in one LangSmith-compatible list; `test_multi_scores_expose_numeric_and_categorical_metrics`. | **Keep** when scores share inputs; keep metric definitions/versioning explicit. |
| [Categorical vs numerical metrics](https://docs.langchain.com/langsmith/metric-type) | `outcome` uses `value`; pass/fail and rank metrics use `score`. `test_unanswerable_case_omits_recall_denominator` excludes an unanswerable case from recall. | **Keep.** Never coerce `unscorable` to zero or a pass. |

`literal_facts_match` is an exact synthetic regression check. It is **not** a semantic correctness or claim-support judge. The `wrong-but-cited` test ensures a valid citation cannot mask a wrong fact.

### Experiment configuration

| Technique | Exercise and test | Production verdict |
| --- | --- | --- |
| [Experiment configuration](https://docs.langchain.com/langsmith/experiment-configuration) | `run_local` and `run_cloud` pin dataset, prefix, corpus metadata, evaluator, repetitions, and concurrency; `test_local_experiment_config_is_explicit_and_does_not_upload`. | **Keep.** Also pin model, prompt, corpus, grant snapshot, and judge versions for real runs. |
| [Async evaluation](https://docs.langchain.com/langsmith/evaluation-async) | `run_async_local` calls `aevaluate` and bridges the synchronous app with `asyncio.to_thread`; `test_async_recipe_uses_aevaluate_without_upload`. | **Learning only** until the app or judge has genuine async I/O. |
| [Repetitions](https://docs.langchain.com/langsmith/repetition) | `--repetitions 3` passes `num_repetitions=3`; the configuration test verifies it. Recorded responses will repeat identically. | **Conditional** for stochastic real-model runs; report distribution, not only mean. |
| [Rate limits](https://docs.langchain.com/langsmith/handle-model-rate-limiting) | `--max-concurrency 1` caps concurrent evaluations. Existing staging real-model mode also has request/cost budgets. | **Keep** for real-model runs; add provider-aware backoff before increasing throughput. |
| [Evaluators on experiments](https://docs.langchain.com/langsmith/bind-evaluator-to-dataset) | `run_cloud` attaches `scores` when creating an experiment; `test_cloud_experiment_uses_curated_synthetic_cases` verifies the call. | **Keep.** A versioned evaluator must accompany each experiment. |
| [Existing experiment](https://docs.langchain.com/langsmith/evaluate-existing-experiment) | `score_existing(name)` passes an experiment name to `evaluate`, so the target is not rerun; `test_existing_experiment_reuses_runs`. | **Keep** when adding or revising a judge; preserve original run IDs. |
| [Local evaluation](https://docs.langchain.com/langsmith/local) | `run_local` uses `upload_results=False`; the config test checks it. | **Keep** for developer smoke tests. Production decisions need retained artifacts. |
| [Read results locally](https://docs.langchain.com/langsmith/read-local-experiment-results) | `collect_results` reads each run's case ID, score list, and run ID; the CLI prints them. | **Keep** for gates and reproducible reports; do not rely only on a dashboard. |
| [Retry failed runs](https://docs.langchain.com/langsmith/evaluate-with-retry) | `retry_failed_cases` selects cases missing a successful execution; `test_retry_failed_cases_excludes_successful_executions`. Reuse the experiment only after transport/provider errors. | **Keep** for transient failures. A failed quality/security score is a result, not a retry trigger. |

The retry helper selects cases; it does not yet query LangSmith or write retries into an existing cloud experiment. The linked recipe shows how to query successful example IDs and pass `experiment=...`. That step needs a live workspace and is intentionally absent from the offline test.

### Multimodal

| Technique | Exercise | Production verdict |
| --- | --- | --- |
| [Evaluate with attachments](https://docs.langchain.com/langsmith/evaluate-with-attachments) | Audit the contract: RAG Loaded indexes page text and sends text-only model messages. There is no image/audio/PDF attachment path to score. When one is added, create attachment fixtures and check extraction plus answer grounding. | **Conditional** on multimodal ingestion or generation. |

### Tutorials mapped to this app

| Tutorial | What the lab implements | Production verdict |
| --- | --- | --- |
| [Chatbot](https://docs.langchain.com/langsmith/evaluate-chatbot-tutorial) | `simulate_turns` checks history entering the second turn; draft cases still need reviewed conversation outcomes. | **Keep** for this chat UI. |
| [RAG application](https://docs.langchain.com/langsmith/evaluate-rag-tutorial) | `target`, `retrieval_scores`, and `answer_scores` provide the three-stage dataset → run → score flow. | **Keep** as the core workflow. |
| [ReAct agent with Pytest/Vitest](https://docs.langchain.com/langsmith/test-react-agent-pytest) | Pytest exercises deterministic RAG properties; there is no ReAct agent to test. | **Conditional** on an agent variant. |
| [Complex agent](https://docs.langchain.com/langsmith/evaluate-complex-agent) | Component checks exist for retrieval and answer; tool selection and trajectory checks await an agent. | **Conditional** on an agent variant. |
| [Backtests on a new agent version](https://docs.langchain.com/langsmith/run-backtests-new-agent) | The existing `quality.py` baseline/rerank variants and held-out cases are the current backtest; keep a fixed corpus and permission snapshot. | **Keep** for every retrieval/prompt/model change, even without an agent. |

### Improve evaluators and human review

```mermaid
flowchart LR
  F[Failed or uncertain cases] --> Q[Reviewer queue]
  Q --> L[Independent human labels]
  L --> A[Audit false passes and false fails]
  A --> P[Revise judge prompt / examples]
  P --> V[Recheck on held-out labels]
  V --> G[Versioned evaluator]
```

| Technique | Exercise and current boundary | Production verdict |
| --- | --- | --- |
| [Improve judge with human feedback](https://docs.langchain.com/langsmith/improve-judge-evaluator-feedback) | `judge_audit` compares binary judge/human labels. The curated pack still needs human review before this can measure a real judge. | **Keep** if an LLM judge is used. |
| [Few-shot judge examples](https://docs.langchain.com/langsmith/create-few-shot-evaluators) | `few_shot_examples` selects disagreement cases for prompt tuning; `test_few_shot_examples_select_judge_disagreements`. Do not include these in the held-out audit. | **Conditional** on a calibrated judge needing examples. |
| [Audit evaluator scores](https://docs.langchain.com/langsmith/audit-evaluator-scores) | `judge_audit` reports false-pass and false-fail rates with separate denominators; its test includes one of each. | **Keep**, especially false passes on security and groundedness. |
| [Annotation queues](https://docs.langchain.com/langsmith/annotation-queues) | The existing local curated review UI records independent approvals/proposed corrections. LangSmith queue creation needs a workspace and reviewers. | **Keep** the human-review function; LangSmith queue is **conditional** on team workflow. |
| [Custom queue views](https://docs.langchain.com/langsmith/annotation-queue-custom-views) | Review security, citation, abstention, and ambiguous slices separately using existing case tags. Configure UI views when queues are live. | **Conditional** on queue volume. |
| [Manage queues with SDK](https://docs.langchain.com/langsmith/annotation-queues-sdk) | No queue is created by offline tests. In a live workspace, define feedback configs and queue rubric before adding sampled run IDs. | **Conditional** on LangSmith-hosted review. |
| [Assertions](https://docs.langchain.com/langsmith/assertions) | The executable ACL, status, citation, and required-fact assertions live in Pytest and `scores`. | **Keep** deterministic assertions for security/contract gates. |
| [Feedback criteria](https://docs.langchain.com/langsmith/set-up-feedback-criteria) | The guide's criteria are ACL safe, citation valid, answer status, and literal facts; semantic support needs a claim-level reviewer rubric. | **Keep** a versioned rubric; use a UI config if reviews live in LangSmith. |
| [Annotate traces inline](https://docs.langchain.com/langsmith/annotate-traces-inline) | Existing captures preserve run/correlation IDs and selected spans. Inline annotations require uploaded traces and approved reviewer access. | **Conditional** on LangSmith trace review. |

### User feedback

| Technique | Exercise and test | Production verdict |
| --- | --- | --- |
| [Log feedback with SDK](https://docs.langchain.com/langsmith/attach-user-feedback) | `log_user_feedback` attaches a 0/1 `user_rating` to a run/trace; `test_feedback_is_attached_to_trace_and_presigned_url_is_scoped`. | **Keep** only for opted-in production traces; user sentiment is not answer correctness. |
| [Presigned feedback URLs](https://docs.langchain.com/langsmith/presigned-feedback-tokens) | `feedback_url` creates a run/key-scoped URL server-side; the same test verifies arguments. | **Conditional** if the browser submits directly; server-side feedback can use the SDK instead. |

## Production decision

Retain the **full target, retrieval/ACL checks, citation validity, abstention, reviewed answer correctness, fixed backtests, experiment versioning, and evaluator audits**. The current 14-case synthetic pack is useful for learning and regression only. Before a real release gate, approve labels independently, enlarge the held-out set across tenants and failure slices, calibrate semantic support judgments, and compare a live-model run on a fixed corpus and permission snapshot. See [evaluation-and-metrics.md](evaluation-and-metrics.md) for the proposed pilot and thresholds; those thresholds are not yet validated.

## Observed local run and limits

On the current fixtures, the `rate-limit-code-provider-error` case ends in `provider_error` because its case-keyed recorded response is absent. The lab reports the failure and does not invent an answer. `wrong-but-cited` fails `literal_facts_match` while passing `citation_valid`, demonstrating why those metrics are separate. `correct-but-unsupported` passes both literal facts and citation structure; **semantic citation support remains unscored** until independent claim-level labels or a calibrated judge exist. The tests explicitly preserve this distinction.

The local result printer is an inspection tool, not a release gate. `app/quality.py` remains the existing deterministic held-out gate. A production gate must also fail on selected context ACL errors, verified answer leakage, human-confirmed unsupported claims, provider failures, and missing captures. This lab emits separate `reranker_acl_safe` and `selected_acl_safe` scores so the first two authorization boundaries can be diagnosed independently.
