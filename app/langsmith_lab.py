"""Practice evaluating RAG Loaded with synthetic (made-up) data in LangSmith.

RAG means retrieval-augmented generation: retrieve source pages, then produce
an answer grounded in them. The target runs the real chat/retrieval path through
LocalAdapter, which supplies test pages, access grants, and recorded answers.
run_cloud(), score_existing(), and the feedback helpers contact LangSmith;
run_local() and run_async_local() request local evaluation results.

Evaluation terms used below:
* A case/example is one test request plus its expected (reference) output.
* A target is the function being tested; an evaluator grades its output.
* A dataset is a collection of examples; an experiment records target runs
  and evaluator results. A run is one execution of the target.
* ACL means access-control list: which sources the request may use.
* Recall@10 asks whether an expected page appears in the top 10 results.
  MRR@10 (mean reciprocal rank) rewards finding it earlier in that list.

Python syntax used below:
* ``def`` defines a function; ``return`` gives its result to the caller.
* ``name: type`` and ``-> type`` are type hints. They describe expected values
  but do not validate them at runtime. ``list[dict]`` means a list of dictionaries.
* A lone ``*`` in a parameter list makes later arguments keyword-only, so callers
  write ``run_local(repetitions=2)``. ``**mapping`` inside a dictionary copies
  its key/value pairs into the new dictionary.
* ``[expression for item in sequence if condition]`` builds a list; braces
  around the same pattern build a set (unique values). Parentheses make a
  generator, which produces values as they are requested.
* ``async def`` defines a coroutine; ``await`` pauses it until an async operation
  completes. ``None`` means there is no value. ``or`` can choose a fallback.
"""

# Postpone evaluation of type hints; this does not change the function logic.
from __future__ import annotations

import json
from pathlib import Path
from threading import Lock
from typing import Any, cast  # cast changes the type checker's view, not the value.
from uuid import uuid4

from app.eval_adapter import LocalAdapter

# __file__ is this file's path; parents[1] is the rag-loaded project directory.
ROOT = Path(__file__).resolve().parents[1]
# Path's / operator joins path segments. These constants locate read-only fixtures.
PACK = ROOT / "tests/fixtures/confluence_cases_v1.json"
CORPUS = ROOT / "tests/fixtures/curated_corpus_v1.json"
REQUESTS = ROOT / "tests/fixtures/eval_cases_v1.json"
RESPONSES = ROOT / "tests/fixtures/recorded_responses_v1.json"
_target_lock = Lock()  # LocalAdapter patches app functions process-wide.


def load_cases() -> list[dict]:
    """Build LangSmith examples from the curated pack and request fixtures.

    Each result has ``inputs`` (what target receives) and ``outputs`` (the
    reference answer used by evaluators). Skip pack IDs with no request fixture.
    ``expected_pages`` contains unique page IDs from every evidence path.
    """
    pack = json.loads(PACK.read_text())
    requests = json.loads(REQUESTS.read_text())["cases"]
    cases = []
    for case in pack["cases"]:
        if case["id"] not in requests:
            continue
        cases.append(
            {
                # ** merges the saved request fields into this input dictionary.
                "inputs": {"case_id": case["id"], **requests[case["id"]]},
                "outputs": {
                    "expected_status": case["expected_status"],
                    "required_facts": case["required_facts"],
                    "forbidden_facts": case["forbidden_facts"],
                    # The nested loops visit each span in each evidence path;
                    # {} removes duplicate page IDs and sorted() fixes order.
                    "expected_pages": sorted(
                        {span["page_id"] for path in case["evidence_paths"] for span in path}
                    ),
                    "tags": case["tags"],
                    "review_state": case["review_state"],
                },
            }
        )
    return cases


def target(inputs: dict) -> dict:
    """Run one test request through the app and return its response.

    Copy inputs so adding a correlation ID does not modify LangSmith's example.
    A missing/empty ID gets a new random hexadecimal UUID for trace matching.
    Read the synthetic corpus and recorded responses for each call, then let
    LocalAdapter run the existing application path with that isolated data.
    """
    request = dict(inputs)
    request["correlation_id"] = request.get("correlation_id") or uuid4().hex
    fixture = json.loads(CORPUS.read_text())
    responses = json.loads(RESPONSES.read_text())
    with _target_lock:
        return LocalAdapter().run(request, fixture, responses)


def retrieval_scores(inputs: dict, outputs: dict, reference_outputs: dict) -> list[dict]:
    """Check access control and whether retrieval found an expected page.

    ``inputs`` is required by LangSmith's evaluator signature but unused here.
    A score of 1 means pass and 0 means fail. Both ACL checks must find every
    reranker/selected source among the authorized sources. If an expected page
    exists, recall@10 checks for any hit in the first 10 ranked results, and
    MRR@10 gives 1/rank for the first such hit (or 0 if none). Cases without
    expected pages omit retrieval relevance scores because they do not apply.
    """
    expected = set(reference_outputs["expected_pages"])
    ranked = [item["page_id"] for item in outputs["ranked"][:10]]
    # Tuples pair cloud and page IDs; a set makes membership checks convenient.
    allowed = {(item["cloud_id"], item["page_id"]) for item in outputs["authorized_sources"]}
    # all() is true only when every item passes; an empty sequence also passes.
    authorized = all(
        (item["cloud_id"], item["page_id"]) in allowed for item in outputs["reranker_input"]
    )
    selected_authorized = all(
        (item["cloud_id"], item["page_id"]) in allowed for item in outputs["selected"]
    )
    scores = [
        {"key": "reranker_acl_safe", "score": int(authorized)},
        {"key": "selected_acl_safe", "score": int(selected_authorized)},
    ]
    if expected:
        scores.append(
            {"key": "page_recall_at_10", "score": int(bool(expected.intersection(ranked)))}
        )
        scores.append(
            {
                "key": "mrr_at_10",
                # enumerate starts at 0, so i + 1 is the one-based rank.
                # next(generator, 0.0) takes the first match or defaults to 0.
                "score": next(
                    (1 / (i + 1) for i, page in enumerate(ranked) if page in expected), 0.0
                ),
            }
        )
    return scores


def answer_scores(inputs: dict, outputs: dict, reference_outputs: dict) -> list[dict]:
    """Check status, literal facts, and citations in the generated answer.

    ``inputs`` is unused but kept for LangSmith's evaluator signature.
    casefold() makes substring checks case-insensitive. Required phrases must
    all appear; forbidden phrases must all be absent. A citation is valid only
    when it names a selected source with the same cloud, page, and version.
    Answered cases must have at least one citation. Literal phrase matching is
    a regression check, not a general judgment of meaning or factual truth.
    """
    answer = outputs["answer"]
    required = reference_outputs["required_facts"]
    forbidden = reference_outputs["forbidden_facts"]
    status_ok = outputs["status"] == reference_outputs["expected_status"]
    facts_ok = all(fact.casefold() in answer.casefold() for fact in required)
    # &= combines this result with the previous required-facts result.
    facts_ok &= all(fact.casefold() not in answer.casefold() for fact in forbidden)
    selected = {(s["cloud_id"], s["page_id"], s["version"]) for s in outputs["selected"]}
    # ``is not None`` avoids indexing into a missing source.
    citation_ok = all(
        c["source"] is not None
        and (c["source"]["cloud_id"], c["source"]["page_id"], c["source"]["version"]) in selected
        for c in outputs["citations"]
    )
    if outputs["status"] == "answered":
        citation_ok &= bool(outputs["citations"])
    return [
        {"key": "status_match", "score": int(status_ok)},
        {"key": "literal_facts_match", "score": int(facts_ok)},
        {"key": "citation_valid", "score": int(citation_ok)},
        {"key": "outcome", "value": outputs["status"]},
    ]


def scores(inputs: dict, outputs: dict, reference_outputs: dict) -> list[dict]:
    """Return both retrieval and answer evaluator results in one list."""
    # LangSmith accepts this three-dictionary evaluator at runtime, though its
    # current type overloads describe only the two-argument Run/Example form.
    # ``+`` joins the two lists; cast(Any, scores) at call sites only quiets
    # that static type mismatch and does not change runtime behavior.
    return retrieval_scores(inputs, outputs, reference_outputs) + answer_scores(
        inputs, outputs, reference_outputs
    )


def simulate_turns(case_id: str, questions: list[str]) -> list[dict]:
    """Run several questions from one case, passing prior questions as context.

    ``next(...)`` chooses the first matching case and raises StopIteration if
    the ID is unknown. Each target call is independent; ``history.copy()``
    gives it a snapshot of earlier questions before the new one is appended.
    """
    case = next(c for c in load_cases() if c["inputs"]["case_id"] == case_id)
    turns = []
    history = []
    for question in questions:
        request = {**case["inputs"], "question": question, "conversation_prefix": history.copy()}
        turns.append(target(request))
        history.append(question)
    return turns


def run_local(*, repetitions: int = 1, max_concurrency: int = 1):
    """Evaluate in-memory examples without uploading results to LangSmith.

    ``repetitions`` repeats each example; ``max_concurrency`` limits parallel
    work. ``*`` makes both parameters keyword-only. Each Example gets UUIDs
    and the input/reference pair from load_cases(). evaluate() calls target
    and scores for each example, then returns an experiment result object.
    ``upload_results=False`` keeps this evaluation local.
    """
    from langsmith import evaluate
    from langsmith.schemas import Example

    # Import here so merely importing this module does not need the SDK.
    examples = [
        Example(id=uuid4(), dataset_id=uuid4(), inputs=c["inputs"], outputs=c["outputs"])
        for c in load_cases()
    ]
    return evaluate(
        target,
        data=examples,
        evaluators=[cast(Any, scores)],
        upload_results=False,
        num_repetitions=repetitions,
        max_concurrency=max_concurrency,
        experiment_prefix="rag-loaded-synthetic",
        metadata={"corpus": "synthetic-pages-v1"},
    )


def seed_cloud_dataset(dataset_name: str, *, client=None):
    """Create the synthetic dataset once, preserving later edits made in LangSmith."""
    from langsmith import Client

    if not dataset_name.startswith("rag-loaded-synthetic-"):
        raise ValueError("Cloud lab datasets must use the rag-loaded-synthetic- prefix")
    client = client or Client()
    if client.has_dataset(dataset_name=dataset_name):
        return client.read_dataset(dataset_name=dataset_name)
    dataset = client.create_dataset(
        dataset_name=dataset_name, description="RAG Loaded synthetic Confluence evaluation cases"
    )
    cases = load_cases()
    client.create_examples(
        dataset_id=dataset.id,
        inputs=[c["inputs"] for c in cases],
        outputs=[c["outputs"] for c in cases],
    )
    return dataset


def run_cloud(dataset_name: str, *, client=None, repetitions: int = 1, max_concurrency: int = 2):
    """Create/reuse a named LangSmith dataset and upload experiment results.

    Require a synthetic-name prefix to guard against accidentally targeting
    another dataset. Use a supplied client or create one. If the dataset does
    not exist, upload the current examples; otherwise reuse it as-is. Then
    evaluate the dataset with target and scores. Unlike run_local(), this
    call can write data to the configured LangSmith account.
    """
    from langsmith import Client, evaluate

    client = client or Client()
    seed_cloud_dataset(dataset_name, client=client)
    return evaluate(
        target,
        data=dataset_name,
        evaluators=[cast(Any, scores)],
        client=client,
        num_repetitions=repetitions,
        max_concurrency=max_concurrency,
        experiment_prefix="rag-loaded-synthetic",
        metadata={"corpus": "synthetic-pages-v1"},
    )


async def run_async_local(*, max_concurrency: int = 2):
    """Run the same local evaluation using LangSmith's async API.

    target() is synchronous, so asyncio.to_thread() runs it in a worker
    thread without blocking the async event loop. ``await`` waits for that
    work and for aevaluate() to finish. Results are not uploaded.
    """
    import asyncio

    from langsmith import aevaluate
    from langsmith.schemas import Example

    async def async_target(inputs: dict) -> dict:
        """Adapt one synchronous target call to aevaluate's async interface."""
        return await asyncio.to_thread(target, inputs)

    examples = [
        Example(id=uuid4(), dataset_id=uuid4(), inputs=c["inputs"], outputs=c["outputs"])
        for c in load_cases()
    ]
    return await aevaluate(
        async_target,
        data=examples,
        evaluators=[cast(Any, scores)],
        upload_results=False,
        max_concurrency=max_concurrency,
        experiment_prefix="rag-loaded-async-synthetic",
    )


def score_existing(experiment_name: str, *, client=None):
    """Evaluate an existing experiment's saved runs with the current scores.

    Passing an experiment name to evaluate() selects existing runs instead
    of calling target again. ``client=None`` creates a LangSmith Client.
    This writes new evaluation results to the configured LangSmith account.
    """
    from langsmith import Client, evaluate

    return evaluate(experiment_name, evaluators=[cast(Any, scores)], client=client or Client())


def collect_results(results) -> list[dict]:
    """Convert LangSmith result rows into small per-case dictionaries.

    Each row supplies the original example, evaluator results, and run ID.
    ``str()`` turns the UUID run ID into text for easier display or storage.
    The list comprehension produces one dictionary per row.
    """
    return [
        {
            "case_id": row["example"].inputs["case_id"],
            "scores": row["evaluation_results"]["results"],
            "run_id": str(row["run"].id),
        }
        for row in results
    ]


def log_user_feedback(client, *, run_id, trace_id, score: int) -> None:
    """Send a binary user rating for a run/trace to LangSmith.

    Accept only 0 or 1; invalid values raise ValueError. The ``user_rating``
    key keeps human sentiment separate from the automatic correctness scores.
    ``-> None`` says this function returns no useful value.
    """
    if score not in (0, 1):
        raise ValueError("User score must be 0 or 1")
    client.create_feedback(run_id=run_id, trace_id=trace_id, key="user_rating", score=score)


def feedback_url(client, *, run_id) -> str:
    """Create and return a URL for submitting feedback on one run.

    The client creates a presigned token server-side. Return only its URL,
    scoped to the ``user_rating`` feedback key, for use in a browser.
    """
    token = client.create_presigned_feedback_token(run_id, feedback_key="user_rating")
    return token.url


def judge_audit(judgments: list[tuple[int, int]]) -> dict:
    """Compare binary judge decisions with human labels.

    Each tuple is ``(human, judge)``: 1 means pass and 0 means fail. Reject an
    empty list or other labels. A false pass is judge=1/human=0; a false fail
    is judge=0/human=1. Divide each error count by the number of relevant
    human examples. A rate is None if its denominator is zero.
    """
    if not judgments:
        raise ValueError("Human-labeled judgments required")
    if any(h not in (0, 1) or j not in (0, 1) for h, j in judgments):
        raise ValueError("Labels must be binary")
    # sum() counts True as 1; ``_`` marks a tuple value we do not need.
    negatives = sum(h == 0 for h, _ in judgments)
    positives = sum(h == 1 for h, _ in judgments)
    return {
        "n": len(judgments),
        "false_passes": sum(h == 0 and j == 1 for h, j in judgments),
        "false_fails": sum(h == 1 and j == 0 for h, j in judgments),
        "false_pass_rate": sum(h == 0 and j == 1 for h, j in judgments) / negatives
        if negatives
        else None,
        "false_fail_rate": sum(h == 1 and j == 0 for h, j in judgments) / positives
        if positives
        else None,
    }


def few_shot_examples(judgments: list[dict], *, limit: int = 4) -> list[dict]:
    """Pick up to ``limit`` human/judge disagreements for prompt tuning.

    Sort by case ID for stable selection. ``lambda item: item['case_id']`` is
    a small unnamed function supplying each item's sort key. The slice
    ``[:limit]`` keeps the first ``limit`` items. Keep these training examples
    separate from any held-out set used to audit the judge.
    """
    mismatches = [item for item in judgments if item["human"] != item["judge"]]
    return sorted(mismatches, key=lambda item: item["case_id"])[:limit]


def retry_failed_cases(cases: list[dict], successful_case_ids: set[str]) -> list[dict]:
    """Return cases without a successful run ID for a later retry.

    The ``successful_case_ids`` set makes membership checks straightforward.
    This only filters by execution success; a completed run with a failing
    security score is still successful for this purpose and is not retried.
    """
    return [item for item in cases if item["inputs"]["case_id"] not in successful_case_ids]
