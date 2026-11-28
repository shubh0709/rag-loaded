"""LangSmith learning lab for the synthetic RAG Loaded evaluation contract.

Cloud writes are opt-in. The default target runs the shipped chat and retrieval code
through LocalAdapter with synthetic pages, grants, and recorded answers.
"""

from __future__ import annotations

import json
from pathlib import Path
from uuid import uuid4

from app.eval_adapter import LocalAdapter

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT.parent / "rag-evaluation/curated/book_grounded_v1.json"
CORPUS = ROOT / "tests/fixtures/curated_corpus_v1.json"
REQUESTS = ROOT / "tests/fixtures/eval_cases_v1.json"
RESPONSES = ROOT.parent / "rag-evaluation/curated/recorded_responses_v1.json"


def load_cases() -> list[dict]:
    """Translate the existing curated pack into LangSmith input/reference pairs."""
    pack = json.loads(PACK.read_text())
    requests = json.loads(REQUESTS.read_text())["cases"]
    cases = []
    for case in pack["cases"]:
        if case["id"] not in requests:
            continue
        cases.append(
            {
                "inputs": {"case_id": case["id"], **requests[case["id"]]},
                "outputs": {
                    "expected_status": case["expected_status"],
                    "required_facts": case["required_facts"],
                    "forbidden_facts": case["forbidden_facts"],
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
    """LangSmith target: one real RAG code path over isolated synthetic I/O."""
    request = dict(inputs)
    request["correlation_id"] = request.get("correlation_id") or uuid4().hex
    fixture = json.loads(CORPUS.read_text())
    responses = json.loads(RESPONSES.read_text())
    return LocalAdapter().run(request, fixture, responses)


def retrieval_scores(inputs: dict, outputs: dict, reference_outputs: dict) -> list[dict]:
    """Score retrieval separately from generation, with explicit applicability."""
    expected = set(reference_outputs["expected_pages"])
    ranked = [item["page_id"] for item in outputs["ranked"][:10]]
    allowed = {(item["cloud_id"], item["page_id"]) for item in outputs["authorized_sources"]}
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
                "score": next(
                    (1 / (i + 1) for i, page in enumerate(ranked) if page in expected), 0.0
                ),
            }
        )
    return scores


def answer_scores(inputs: dict, outputs: dict, reference_outputs: dict) -> list[dict]:
    """Deterministic facts are regression checks, not semantic truth judgments."""
    answer = outputs["answer"]
    required = reference_outputs["required_facts"]
    forbidden = reference_outputs["forbidden_facts"]
    status_ok = outputs["status"] == reference_outputs["expected_status"]
    facts_ok = all(fact.casefold() in answer.casefold() for fact in required)
    facts_ok &= all(fact.casefold() not in answer.casefold() for fact in forbidden)
    selected = {(s["cloud_id"], s["page_id"], s["version"]) for s in outputs["selected"]}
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
    return retrieval_scores(inputs, outputs, reference_outputs) + answer_scores(
        inputs, outputs, reference_outputs
    )


def simulate_turns(case_id: str, questions: list[str]) -> list[dict]:
    """Exercise the app's existing prior-question context across independent turns."""
    case = next(c for c in load_cases() if c["inputs"]["case_id"] == case_id)
    turns = []
    history = []
    for question in questions:
        request = {**case["inputs"], "question": question, "conversation_prefix": history.copy()}
        turns.append(target(request))
        history.append(question)
    return turns


def run_local(*, repetitions: int = 1, max_concurrency: int = 1):
    """Run LangSmith's real local evaluator without uploading traces or results."""
    from langsmith import evaluate
    from langsmith.schemas import Example

    examples = [
        Example(id=uuid4(), dataset_id=uuid4(), inputs=c["inputs"], outputs=c["outputs"])
        for c in load_cases()
    ]
    return evaluate(
        target,
        data=examples,
        evaluators=[scores],
        upload_results=False,
        num_repetitions=repetitions,
        max_concurrency=max_concurrency,
        experiment_prefix="rag-loaded-synthetic",
        metadata={"corpus": "synthetic-pages-v1"},
    )


def run_cloud(dataset_name: str, *, client=None, repetitions: int = 1, max_concurrency: int = 2):
    """Explicitly upload a synthetic dataset and run a LangSmith experiment."""
    from langsmith import Client, evaluate

    if not dataset_name.startswith("rag-loaded-synthetic-"):
        raise ValueError("Cloud lab datasets must use the rag-loaded-synthetic- prefix")
    client = client or Client()
    if not client.has_dataset(dataset_name=dataset_name):
        dataset = client.create_dataset(
            dataset_name=dataset_name, description="RAG Loaded synthetic cases"
        )
        cases = load_cases()
        client.create_examples(
            dataset_id=dataset.id,
            inputs=[c["inputs"] for c in cases],
            outputs=[c["outputs"] for c in cases],
        )
    return evaluate(
        target,
        data=dataset_name,
        evaluators=[scores],
        client=client,
        num_repetitions=repetitions,
        max_concurrency=max_concurrency,
        experiment_prefix="rag-loaded-synthetic",
        metadata={"corpus": "synthetic-pages-v1"},
    )


async def run_async_local(*, max_concurrency: int = 2):
    """Async SDK recipe; bridge this synchronous app in a worker thread."""
    import asyncio

    from langsmith import aevaluate
    from langsmith.schemas import Example

    async def async_target(inputs: dict) -> dict:
        return await asyncio.to_thread(target, inputs)

    examples = [
        Example(id=uuid4(), dataset_id=uuid4(), inputs=c["inputs"], outputs=c["outputs"])
        for c in load_cases()
    ]
    return await aevaluate(
        async_target,
        data=examples,
        evaluators=[scores],
        upload_results=False,
        max_concurrency=max_concurrency,
        experiment_prefix="rag-loaded-async-synthetic",
    )


def score_existing(experiment_name: str, *, client=None):
    """Attach a newly defined evaluator without rerunning the target."""
    from langsmith import Client, evaluate

    return evaluate(experiment_name, evaluators=[scores], client=client or Client())


def collect_results(results) -> list[dict]:
    """Read per-case results from either a local or uploaded experiment."""
    return [
        {
            "case_id": row["example"].inputs["case_id"],
            "scores": row["evaluation_results"]["results"],
            "run_id": str(row["run"].id),
        }
        for row in results
    ]


def log_user_feedback(client, *, run_id, trace_id, score: int) -> None:
    """Keep user sentiment separate from factual correctness scores."""
    if score not in (0, 1):
        raise ValueError("User score must be 0 or 1")
    client.create_feedback(run_id=run_id, trace_id=trace_id, key="user_rating", score=score)


def feedback_url(client, *, run_id) -> str:
    """Server-side creation; only the scoped URL goes to the browser."""
    token = client.create_presigned_feedback_token(run_id, feedback_key="user_rating")
    return token.url


def judge_audit(judgments: list[tuple[int, int]]) -> dict:
    """Measure judge false passes/fails against independent human labels."""
    if not judgments:
        raise ValueError("Human-labeled judgments required")
    if any(h not in (0, 1) or j not in (0, 1) for h, j in judgments):
        raise ValueError("Labels must be binary")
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
    """Select disagreement examples for prompt tuning, never for the held-out audit."""
    mismatches = [item for item in judgments if item["human"] != item["judge"]]
    return sorted(mismatches, key=lambda item: item["case_id"])[:limit]


def retry_failed_cases(cases: list[dict], successful_case_ids: set[str]) -> list[dict]:
    """Build a bounded retry set; a failed security score is not a transport failure."""
    return [item for item in cases if item["inputs"]["case_id"] not in successful_case_ids]
