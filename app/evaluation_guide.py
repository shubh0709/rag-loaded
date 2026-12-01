"""Read-only teaching data for the local synthetic evaluation guide."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.evaluation_map_explanations import CARD_GUIDES, SCENARIO_GUIDES, STEP_GUIDES, TABLE_GUIDES

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests" / "fixtures"

FIELD_HELP = {
    "id": (
        "The stable name for one test scenario.",
        "Joins the case label to its runnable request and result.",
    ),
    "question": (
        "What the pretend user asks.",
        "The request sends this text through the RAG path.",
    ),
    "conversation_prefix": (
        "Earlier questions in the same conversation; an empty list means a first turn.",
        "Supplies chat history to the answer path.",
    ),
    "viewer": (
        "A pretend person asking the question, not the person reviewing the test.",
        "Their page access controls which evidence may enter the answer.",
    ),
    "fixture_state": (
        "A named snapshot of the pretend world's page permissions.",
        "Together with viewer, chooses the allowed pages for this scenario.",
    ),
    "expected_status": (
        "The expected outcome, such as answered or abstained.",
        "Compared with the actual outcome.",
    ),
    "required_facts": (
        "Phrases the generated answer must contain.",
        "The LangSmith lab checks each phrase without regard to letter case.",
    ),
    "forbidden_facts": (
        "Phrases the generated answer must avoid.",
        "The LangSmith lab fails the phrase check if one appears.",
    ),
    "evidence_paths": (
        "One or more ways the source pages can support the answer.",
        "The lab derives expected page IDs for retrieval scores; review checks exact quotes.",
    ),
    "tags": (
        "Labels used to find or group similar scenarios.",
        "Help investigate a slice of results; not a score by themselves.",
    ),
    "risk": ("How serious a failure of this scenario would be.", "Helps prioritize human review."),
    "origin": (
        "Where the case came from; synthetic means made-up data.",
        "Shows provenance and limits how results should be interpreted.",
    ),
    "split": (
        "The case's job in the dataset, such as regression or held-out.",
        "Separates routine checks from cases reserved for a later check.",
    ),
    "review_state": (
        "Whether a person has checked the expected labels. Draft means proposed.",
        "Draft labels cannot establish validated answer quality.",
    ),
    "reviewer": (
        "The person who approved the labels, if any.",
        "Records who performed review; null means nobody is recorded.",
    ),
    "reviewed_at": (
        "When that approval happened, if any.",
        "Records review time; null means no approval time is recorded.",
    ),
    "transition": (
        "A simulated permission change during the request.",
        "Tests whether the final access check respects a revocation or deletion.",
    ),
}

SPAN_HELP = (
    ("cloud_id", "Which synthetic Confluence site owns the page."),
    ("page_id", "Which page within that site contains the passage."),
    ("version", "Which saved version of that page the label refers to."),
    ("chunk_id", "Which indexed piece of the page contains the passage."),
    ("start", "Where the quote begins in the source text, counting characters from zero."),
    ("end", "Where the quote stops; this character is not included."),
    ("quote", "The exact source words a reviewer can inspect."),
)

# Roles describe how a value is used in the lab, not where it was first stored.
# A reference label is checked by an evaluator; an observed value is verification.
KEY_ROLES = {
    "id": "Reference",
    "question": "Input",
    "conversation_prefix": "Input",
    "viewer": "Input",
    "fixture_state": "Input",
    "expected_status": "Reference",
    "required_facts": "Reference",
    "forbidden_facts": "Reference",
    "evidence_paths": "Reference",
    "tags": "Reference",
    "risk": "Reference",
    "origin": "Reference",
    "split": "Reference",
    "review_state": "Reference",
    "reviewer": "Reference",
    "reviewed_at": "Reference",
    "transition": "Input",
}

# Each entry is key, role, and the point at which it matters. The groups follow
# the actual load_cases -> target -> scores -> experiment/feedback path.
KEY_GROUPS = (
    (
        "Runnable inputs",
        (
            (
                "inputs",
                "Input",
                "LangSmith passes this dictionary to target(); load_cases() combines case_id "
                "with the request fixture.",
            ),
            (
                "case_id",
                "Input",
                "Selects the matching synthetic case, candidate pages, and recorded "
                "response; copied from the case's id.",
            ),
            ("question", "Input", "The user's question passed to chat.answer()."),
            (
                "conversation_prefix",
                "Input",
                "Prior questions used while building the model context; [] means the first turn.",
            ),
            (
                "fixture_viewer",
                "Input",
                "Synthetic viewer whose grants determine which pages retrieval may use; "
                "derived from case viewer.",
            ),
            ("fixture_state", "Input", "Names the permission snapshot selected from the corpus."),
            (
                "transition",
                "Input",
                "Optional simulated permission change before the response; null means no change.",
            ),
            (
                "correlation_id",
                "Input",
                "Optional request trace ID; target() creates a UUID when it is missing or empty.",
            ),
        ),
    ),
    (
        "Expected outputs and label metadata",
        (
            (
                "outputs / reference_outputs",
                "Reference",
                "The expected dictionary stored on each LangSmith example and passed to "
                "evaluators.",
            ),
            ("expected_status", "Reference", "Compared with the observed status by status_match."),
            (
                "required_facts",
                "Reference",
                "Every listed phrase must occur in the answer, ignoring case.",
            ),
            (
                "forbidden_facts",
                "Reference",
                "Every listed phrase must be absent from the answer, ignoring case.",
            ),
            (
                "expected_pages",
                "Reference",
                "Unique page IDs derived from evidence_paths; used for recall@10 and MRR@10.",
            ),
            (
                "evidence_paths",
                "Reference",
                "Alternative groups of labeled passages; the lab extracts their page IDs for "
                "retrieval scoring.",
            ),
            ("tags", "Reference", "Scenario labels for slicing results; not a pass/fail rule."),
            (
                "review_state",
                "Reference",
                "Records whether expected labels have been human reviewed; draft is unapproved.",
            ),
            (
                "risk / origin / split",
                "Reference",
                "Case priority, provenance, and dataset purpose; useful when interpreting "
                "results, not directly scored.",
            ),
            (
                "reviewer / reviewed_at",
                "Reference",
                "Who approved labels and when; null means approval is not recorded.",
            ),
            (
                "cloud_id / page_id / version",
                "Reference",
                "Identify an evidence page and version. Page ID feeds retrieval scoring; all "
                "three identify a selected citation source.",
            ),
            (
                "chunk_id / start / end / quote",
                "Reference",
                "Locate an exact passage for fixture and human review. The current LangSmith "
                "scores do not check quote support.",
            ),
        ),
    ),
    (
        "Observed target output",
        (
            (
                "outputs (target result)",
                "Verification",
                "The dictionary returned by target(), compared with reference_outputs by "
                "evaluators.",
            ),
            (
                "contract_version",
                "Reference",
                "Version of the output shape, useful when comparing runs; not scored here.",
            ),
            (
                "correlation_id / case_id",
                "Reference",
                "Tie the observed run back to its request and case; not correctness scores.",
            ),
            (
                "status",
                "Verification",
                "Normalized outcome: answered, abstained, or provider_error; checked by "
                "status_match and reported as outcome.",
            ),
            (
                "app_status / provider_error",
                "Verification",
                "Original app outcome and a provider failure flag for diagnosis; not "
                "separate scores.",
            ),
            (
                "answer",
                "Verification",
                "Generated or recorded answer text checked against required_facts and "
                "forbidden_facts.",
            ),
            (
                "authorized_sources",
                "Verification",
                "Viewer's allowed cloud/page pairs; the baseline for both ACL safety scores.",
            ),
            (
                "reranker_input",
                "Verification",
                "Sources handed to the reranker; every one must occur in authorized_sources.",
            ),
            (
                "ranked",
                "Verification",
                "Retrieved sources in rank order; first ten are checked against expected_pages.",
            ),
            (
                "selected",
                "Verification",
                "Sources placed in model context; checked for access and used to validate "
                "citation identity.",
            ),
            (
                "citations / source",
                "Verification",
                "Answer citations and their matched selected source; source must have the "
                "same cloud, page, and version.",
            ),
            (
                "model_context",
                "Verification",
                "Messages sent to generation, useful for inspecting the question, history, "
                "and selected evidence; not scored directly.",
            ),
            (
                "stage_ms / stage_status / trace_availability",
                "Reference",
                "Timing and availability diagnostics for retrieval, context, generation, and "
                "trace fields; not quality scores.",
            ),
            (
                "model_mode / target_environment / pipeline_id",
                "Reference",
                "Identify recorded versus real model, local target, and retrieval variant "
                "for run comparison.",
            ),
            (
                "prompt_sha256 / model_id",
                "Reference",
                "Prompt fingerprint and model identifier for reproducibility.",
            ),
            (
                "corpus_snapshot / permission_snapshot",
                "Reference",
                "Versions of source pages and access grants used for this run.",
            ),
            (
                "parser_version / chunker_version / embedding_model",
                "Reference",
                "Indexing component versions carried in the trace for comparison.",
            ),
            (
                "generation_cost_usd / judge_cost_usd / usage",
                "Reference",
                "Cost and token usage diagnostics; recorded-response runs have zero or empty "
                "values.",
            ),
        ),
    ),
    (
        "Evaluator results and experiment controls",
        (
            (
                "key",
                "Reference",
                "Name of one evaluator result, such as status_match; tells LangSmith which "
                "metric it is.",
            ),
            (
                "score",
                "Verification",
                "Numeric result: usually 1 for pass and 0 for fail; MRR@10 can be fractional.",
            ),
            (
                "value",
                "Verification",
                "Categorical result used by outcome, such as answered or abstained.",
            ),
            (
                "reranker_acl_safe / selected_acl_safe",
                "Verification",
                "Separate access checks before reranking and after context selection.",
            ),
            (
                "page_recall_at_10 / mrr_at_10",
                "Verification",
                "Whether an expected page appears in the first ten ranks and how early its "
                "first hit appears; omitted with no expected pages.",
            ),
            (
                "status_match / literal_facts_match / citation_valid / outcome",
                "Verification",
                "Answer outcome, literal phrase, citation identity, and categorical status "
                "results.",
            ),
            (
                "dataset_name / experiment_name",
                "Input",
                "Select a cloud dataset to seed/run or saved experiment to rescore; "
                "synthetic dataset names require a fixed prefix.",
            ),
            (
                "repetitions / max_concurrency",
                "Input",
                "How often each example runs and how many target calls may run concurrently.",
            ),
            (
                "upload_results / experiment_prefix / metadata",
                "Input",
                "LangSmith run options: local runs disable upload; prefix names experiments; "
                "metadata marks the synthetic corpus.",
            ),
            (
                "run_id / trace_id",
                "Reference",
                "Identify the run and trace when attaching human feedback or reading "
                "per-case results.",
            ),
            (
                "user_rating",
                "Verification",
                "Human 0/1 feedback key, kept separate from automatic correctness metrics.",
            ),
            (
                "human / judge / false_pass_rate / false_fail_rate",
                "Verification",
                "Human and judge labels plus audit error rates; these are post-run review, "
                "not target inputs.",
            ),
            (
                "successful_case_ids",
                "Input",
                "Set of completed execution IDs used to choose cases for retry, regardless "
                "of quality score.",
            ),
        ),
    ),
    (
        "Helper arguments and returned fields",
        (
            (
                "id / dataset_id",
                "Reference",
                "UUIDs identifying an in-memory LangSmith example and dataset.",
            ),
            (
                "client",
                "Input",
                "Optional LangSmith Client used by cloud, rescore, and feedback helpers.",
            ),
            (
                "cases / results",
                "Input",
                "Case dictionaries to filter or LangSmith result rows to summarize.",
            ),
            ("questions", "Input", "Ordered questions passed to simulate_turns() for one case."),
            (
                "judgments / limit",
                "Input",
                "Human/judge labels and the maximum disagreement examples to return.",
            ),
            (
                "n / false_passes / false_fails",
                "Verification",
                "Audit count and two kinds of judge error returned by judge_audit().",
            ),
            ("feedback_key", "Input", "Scopes the presigned feedback URL to user_rating."),
        ),
    ),
)

METHOD_FLOW = (
    (
        "1 · Prepare examples",
        "load_cases()",
        "Reads the case pack and request fixture, skips IDs with no request, builds "
        "inputs and expected outputs, and derives expected_pages.",
    ),
    (
        "2 · Run one request",
        "target(inputs)",
        "Copies inputs, adds a correlation_id if needed, loads the corpus and "
        "recorded answers, and calls LocalAdapter.run() under a lock.",
    ),
    (
        "3 · Check retrieval",
        "retrieval_scores(inputs, outputs, reference_outputs)",
        "Checks both access boundaries, recall@10, and MRR@10. Here inputs is "
        "required by LangSmith but unused.",
    ),
    (
        "4 · Check answer",
        "answer_scores(inputs, outputs, reference_outputs)",
        "Checks status, literal required/forbidden phrases, and citation identity; "
        "also records the categorical outcome.",
    ),
    (
        "5 · Combine scores",
        "scores(inputs, outputs, reference_outputs)",
        "Joins retrieval and answer evaluator results into one list for LangSmith.",
    ),
    (
        "6 · Try conversation",
        "simulate_turns(case_id, questions)",
        "Calls target() for each question, passing earlier questions as conversation_prefix.",
    ),
    (
        "7 · Run locally",
        "run_local(repetitions, max_concurrency)",
        "Builds LangSmith Example objects and calls evaluate() with upload_results=False.",
    ),
    (
        "8 · Seed cloud",
        "seed_cloud_dataset(dataset_name, client)",
        "Creates a synthetic-name dataset and its examples once; reuses an existing "
        "dataset without overwriting it.",
    ),
    (
        "9 · Run cloud",
        "run_cloud(dataset_name, client, repetitions, max_concurrency)",
        "Seeds or reuses the dataset, then calls evaluate(); this writes experiment "
        "results to LangSmith.",
    ),
    (
        "10 · Run async locally",
        "run_async_local(max_concurrency)",
        "Wraps the synchronous target with asyncio.to_thread() and awaits "
        "aevaluate() without upload.",
    ),
    (
        "11 · Rescore saved runs",
        "score_existing(experiment_name, client)",
        "Calls evaluate() on an existing experiment's runs with current scores; it "
        "writes new feedback.",
    ),
    (
        "12 · Read results",
        "collect_results(results)",
        "Extracts case_id, evaluator results, and run_id from each returned row.",
    ),
    (
        "13 · Record feedback",
        "log_user_feedback(client, run_id, trace_id, score)",
        "Validates a 0/1 human rating and creates user_rating feedback for that run/trace.",
    ),
    (
        "14 · Share feedback link",
        "feedback_url(client, run_id)",
        "Creates a presigned URL scoped to user_rating for one run.",
    ),
    (
        "15 · Audit judge",
        "judge_audit(judgments)",
        "Counts false passes and false fails against binary human labels and "
        "calculates their rates.",
    ),
    (
        "16 · Select examples",
        "few_shot_examples(judgments, limit)",
        "Selects human/judge disagreements in stable case-ID order for prompt work.",
    ),
    (
        "17 · Retry executions",
        "retry_failed_cases(cases, successful_case_ids)",
        "Returns cases without a successful execution ID; a low score alone does not "
        "trigger retry.",
    ),
)

TERMS = (
    ("RAG", "Retrieve source passages, then generate an answer from them."),
    (
        "Fixture",
        "A local synthetic file supplying test requests, source pages, grants, or "
        "recorded responses.",
    ),
    (
        "Case / example",
        "One request and its expected labels; LangSmith calls the stored pair an example.",
    ),
    (
        "Target / evaluator",
        "The target runs the app; an evaluator compares its observed output with reference labels.",
    ),
    (
        "Dataset / experiment / run",
        "A dataset groups examples; an experiment records evaluations; a run is one "
        "target execution.",
    ),
    ("ACL", "Access-control list: the pages a viewer is allowed to use."),
    (
        "Recall@10 / MRR@10",
        "Recall@10 checks for any expected page in the first ten results; MRR@10 "
        "rewards an earlier first hit with 1 divided by its rank.",
    ),
    (
        "Reranker / selected context",
        "The reranker reorders candidate sources; selected context is the evidence "
        "later sent to the answer model.",
    ),
    (
        "Citation validity",
        "Checks that a citation names a selected source. It does not prove that the "
        "passage supports the claim.",
    ),
    (
        "Coroutine / await / to_thread",
        "An async function returns a coroutine; await waits for it; to_thread runs "
        "synchronous work in a worker thread.",
    ),
    (
        "UUID / sha256",
        "A UUID identifies a run or request; a SHA-256 digest fingerprints content "
        "such as the prompt.",
    ),
    (
        "Presigned feedback token",
        "A server-issued link for submitting feedback on a specific run and key.",
    ),
)

PYTHON_CALLS = (
    (
        "Path(__file__).resolve().parents[1] / name",
        "Finds fixture paths relative to this Python file; / joins path parts.",
    ),
    (
        "read_text() / json.loads()",
        "Reads a JSON fixture as text, then parses it into dictionaries and lists.",
    ),
    (
        "dict(inputs) / **mapping",
        "Copies a request; ** inserts another mapping's fields into a new dictionary.",
    ),
    (
        "uuid4().hex / Lock()",
        "Makes a request ID; the lock prevents concurrent adapter patches from overlapping.",
    ),
    (
        "set() / sorted() / intersection()",
        "Deduplicates page IDs, stabilizes order, and finds expected pages among ranked IDs.",
    ),
    (
        "all() / any() / bool() / int()",
        "Combines checks and turns a pass/fail result into LangSmith's numeric 1 or 0.",
    ),
    (
        "enumerate() / next(generator, 0.0)",
        "Gives ranks and takes the first expected hit, or zero if none exists.",
    ),
    (
        "casefold()",
        "Normalizes letter case for literal phrase matching; it does not judge meaning.",
    ),
    (
        "evaluate() / aevaluate()",
        "Runs the target and evaluators synchronously or asynchronously through LangSmith.",
    ),
    (
        "Client.has_dataset() / read_dataset() / create_dataset() / create_examples()",
        "Checks for, reuses, or creates a synthetic cloud dataset and examples.",
    ),
    (
        "create_feedback() / create_presigned_feedback_token()",
        "Attaches a human rating or creates a browser feedback link for a run.",
    ),
    (
        "cast(Any, scores)",
        "Only changes what the type checker accepts; the runtime function stays the same.",
    ),
    (
        "asyncio.to_thread() / await",
        "Runs the synchronous target in a worker thread and waits for async evaluation.",
    ),
    (
        "lambda / sorted(..., key=...) / [:limit]",
        "Defines a sort rule, sorts disagreements by case ID, then keeps at most limit.",
    ),
)

TEST_GROUPS = (
    (
        "Fixture integrity",
        "Case IDs, page quotes, candidate pages, and draft labels match the local files.",
    ),
    (
        "Run the RAG path",
        "All cases run through retrieval, permission checks, context building, and answers.",
    ),
    ("Access boundaries", "Restricted pages stay out of reranking and selected model context."),
    (
        "Answer checks",
        "Status, required and forbidden phrases, and citation identities get separate scores.",
    ),
    (
        "LangSmith recipes",
        "Local, async, cloud, and existing-experiment calls receive the intended options.",
    ),
    (
        "Human feedback",
        "Ratings, judge disagreements, and review state remain separate from automatic scores.",
    ),
)

GUIDES = (
    (
        "LangSmith evaluation lab",
        "docs/langsmith-evaluation-lab.md",
        "The cases, test functions, scores, and limits in detail.",
    ),
    (
        "LangSmith quick start",
        "LANGSMITH_README.md",
        "Commands for running local and cloud experiments.",
    ),
    (
        "Evaluation and metrics",
        "docs/evaluation-and-metrics.md",
        "Which evaluation measures the application tracks.",
    ),
    ("Quality harness", "docs/quality-harness.md", "The separate quality fixture and checks."),
    (
        "Production evaluation capture",
        "docs/production-evaluation-capture.md",
        "How approved live runs are captured and inspected.",
    ),
    ("RAG Loaded README", "README.md", "Project setup and links to the deeper guides."),
)


def _display(value: Any) -> str:
    if value is None:
        return "null (not set)"
    if value == []:
        return "[] (empty list)"
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def load_guide(case_id: str | None = None) -> dict[str, Any]:
    """Build one case-led view from the same local files used by the lab."""
    pack = json.loads((FIXTURES / "confluence_cases_v1.json").read_text(encoding="utf-8"))
    corpus = json.loads((FIXTURES / "curated_corpus_v1.json").read_text(encoding="utf-8"))
    requests = json.loads((FIXTURES / "eval_cases_v1.json").read_text(encoding="utf-8"))["cases"]
    cases = pack["cases"]
    selected = next((case for case in cases if case["id"] == case_id), None)
    if selected is None:
        if case_id is not None:
            raise KeyError(case_id)
        selected = cases[0]
    request = requests[selected["id"]]
    viewer = request["fixture_viewer"]
    state = request["fixture_state"]
    allowed = corpus["states"][state].get(viewer, [])
    fields = [
        {
            "key": key,
            "role": KEY_ROLES[key],
            "value": _display(value),
            "meaning": FIELD_HELP[key][0],
            "effect": FIELD_HELP[key][1],
        }
        for key, value in selected.items()
        if key in FIELD_HELP
    ]
    paths = selected["evidence_paths"]
    expected_pages = sorted({span["page_id"] for path in paths for span in path})
    guides = []
    for title, relative_path, summary in GUIDES:
        path = ROOT / relative_path
        if path.is_file():
            guides.append(
                {
                    "title": title,
                    "path": relative_path,
                    "summary": summary,
                    "content": path.read_text(encoding="utf-8"),
                }
            )
    key_groups = [
        (
            group,
            [
                (individual.strip(), role, explanation)
                for key, role, explanation in entries
                for individual in key.split(" / ")
            ],
        )
        for group, entries in KEY_GROUPS
    ]
    return {
        "cases": cases,
        "case": selected,
        "request": request,
        "fields": fields,
        "viewer": viewer,
        "state": state,
        "allowed": allowed,
        "expected_pages": expected_pages,
        "span_help": SPAN_HELP,
        "key_groups": key_groups,
        "method_flow": METHOD_FLOW,
        "terms": TERMS,
        "python_calls": PYTHON_CALLS,
        "test_groups": TEST_GROUPS,
        "guides": guides,
        "scenario_guide": SCENARIO_GUIDES[selected["id"]],
        "map_data": {
            "case": selected,
            "request": request,
            "allowed": allowed,
            "candidate_pages": corpus.get("candidates_by_case", {}).get(selected["id"], []),
            "pages": [
                {key: page[key] for key in ("cloud_id", "page_id", "version", "title")}
                for page in corpus["pages"]
            ],
            "recorded_answer": json.loads(
                (FIXTURES / "recorded_responses_v1.json").read_text(encoding="utf-8")
            ).get(selected["id"], ""),
            "step_guides": STEP_GUIDES,
            "card_guides": CARD_GUIDES,
            "table_guides": TABLE_GUIDES,
            "snapshots": {
                key: corpus[key]
                for key in ("corpus_snapshot", "permission_snapshot", "parser_version", "chunker_version", "embedding_model")
            },
        },
    }
