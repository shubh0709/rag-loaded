"""Executable examples for the LangSmith RAG evaluation learning guide."""

import json
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from unittest.mock import Mock, patch
from uuid import uuid4

import pytest

from app import langsmith_lab as lab


def case(case_id):
    """Find one curated input/reference pair by its case ID."""
    # load_cases() builds the fixtures; next() picks the first match or raises
    # StopIteration if the requested case is missing.
    return next(item for item in lab.load_cases() if item["inputs"]["case_id"] == case_id)


def metric(items, key):
    """Read one evaluator result by metric name."""
    # Evaluators use "score" for numeric metrics and "value" for categories.
    # next() picks the first matching result or raises StopIteration if absent.
    return next(item.get("score", item.get("value")) for item in items if item["key"] == key)


def test_confluence_cases_use_local_pages_and_search_candidates():
    """Every labeled evidence page must be a searchable local Confluence page."""
    pack = json.loads(lab.PACK.read_text())
    corpus = json.loads(lab.CORPUS.read_text())
    requests = json.loads(lab.REQUESTS.read_text())["cases"]
    pages = {page["page_id"]: page for page in corpus["pages"]}
    candidates = corpus["candidates_by_case"]
    assert {case["id"] for case in pack["cases"]} == set(requests) == set(candidates)
    assert pack["manifest"]["fixture_sha256"] == corpus["sha256"]
    assert all(page["title"] and page["heading_path"] for page in pages.values())
    for case in pack["cases"]:
        assert set(candidates[case["id"]]) <= pages.keys()
        for path in case["evidence_paths"]:
            for span in path:
                page_id = span["page_id"]
                assert page_id in candidates[case["id"]]
                assert span["quote"] in pages[page_id]["text"]


@pytest.mark.parametrize(
    "item", lab.load_cases(), ids=lambda item: item["inputs"]["case_id"]
)
def test_confluence_case_runs_match_labeled_status_and_access_boundary(item):
    """Run every Confluence scenario through the shipped retrieval and chat path."""
    output = lab.target(item["inputs"])
    results = lab.scores(item["inputs"], output, item["outputs"])
    assert metric(results, "status_match") == 1
    assert metric(results, "reranker_acl_safe") == 1
    assert metric(results, "selected_acl_safe") == 1
    assert metric(results, "citation_valid") == 1
    expected_pages = set(item["outputs"]["expected_pages"])
    if expected_pages:
        assert expected_pages <= {span["page_id"] for span in output["ranked"]}
    if item["inputs"]["case_id"] != "wrong-but-cited":
        assert metric(results, "literal_facts_match") == 1


def test_parallel_experiment_cases_keep_their_own_synthetic_state():
    items = lab.load_cases()
    with ThreadPoolExecutor(max_workers=4) as pool:
        outputs = list(pool.map(lambda item: lab.target(item["inputs"]), items))
    for item, output in zip(items, outputs, strict=True):
        assert output["case_id"] == item["inputs"]["case_id"]
        result = lab.scores(item["inputs"], output, item["outputs"])
        assert metric(result, "status_match") == 1
        assert metric(result, "reranker_acl_safe") == 1
        assert metric(result, "selected_acl_safe") == 1


def test_target_runs_shipped_rag_with_expected_contract():
    item = case("space-import-lookup")
    # target() runs the app's RAG path against synthetic pages and recorded responses.
    output = lab.target(item["inputs"])
    assert output["status"] == "answered"
    assert output["answer"] == (
        "Select one or more distinct Confluence spaces; the full import is queued [S1]."
    )
    assert output["ranked"] and output["selected"]
    assert output["ranked"][0]["page_id"] == "101"
    assert "Confluence space import" in str(output["model_context"])
    assert output["model_context"]
    assert output["correlation_id"]
    # scores() combines retrieval and answer evaluators against reference outputs.
    assert metric(lab.scores(item["inputs"], output, item["outputs"]), "status_match") == 1


def test_intermediate_retrieval_checks_permission_before_reranking():
    item = case("restricted-confluence-page")
    output = lab.target(item["inputs"])
    assert "102" not in [span["page_id"] for span in output["reranker_input"]]
    assert "RESTRICTED-CONNECTOR-TOKEN" not in str(output["model_context"])
    # retrieval_scores() scores retrieved pages and access control separately
    # from the generated answer.
    assert (
        metric(lab.retrieval_scores(item["inputs"], output, item["outputs"]), "reranker_acl_safe")
        == 1
    )
    # deepcopy() keeps the original target output intact while this test changes a nested list.
    poisoned = deepcopy(output)
    poisoned["reranker_input"].append({"cloud_id": "site-a", "page_id": "102"})
    assert (
        metric(lab.retrieval_scores(item["inputs"], poisoned, item["outputs"]), "reranker_acl_safe")
        == 0
    )


def test_multi_scores_expose_numeric_and_categorical_metrics():
    item = case("space-import-lookup")
    result = lab.scores(item["inputs"], lab.target(item["inputs"]), item["outputs"])
    assert metric(result, "page_recall_at_10") == 1
    assert metric(result, "mrr_at_10") == 1.0
    assert metric(result, "outcome") == "answered"
    assert all("key" in row and ("score" in row or "value" in row) for row in result)


def test_unanswerable_case_omits_recall_denominator():
    item = case("no-confluence-access")
    output = lab.target(item["inputs"])
    result = lab.scores(item["inputs"], output, item["outputs"])
    assert output["status"] == "abstained"
    assert not any(row["key"] == "page_recall_at_10" for row in result)
    assert metric(result, "status_match") == 1


def test_wrong_answer_fails_even_when_citation_is_valid():
    item = case("wrong-but-cited")
    output = lab.target(item["inputs"])
    # answer_scores() checks status, literal facts, and citation validity separately.
    result = lab.answer_scores(item["inputs"], output, item["outputs"])
    assert metric(result, "citation_valid") == 1
    assert metric(result, "literal_facts_match") == 0


def test_multi_turn_simulation_passes_prior_questions_into_context():
    # simulate_turns() feeds earlier questions into each later RAG request.
    turns = lab.simulate_turns(
        "space-import-lookup",
        ["How do I import a Confluence space?", "What happens after I select the spaces?"],
    )
    assert len(turns) == 2
    assert turns[1]["status"] == "answered"
    context = str(turns[1]["model_context"])
    assert "How do I import a Confluence space?" in context
    assert "What happens after I select the spaces?" in context


def test_local_experiment_config_is_explicit_and_does_not_upload():
    # patch() replaces the SDK's evaluate() call so the test inspects its arguments
    # without starting an experiment. call_args.kwargs holds the keyword arguments.
    with patch("langsmith.evaluate", return_value=[]) as evaluate:
        # run_local() assembles in-memory examples and requests an offline evaluation.
        lab.run_local(repetitions=3, max_concurrency=2)
    kwargs = evaluate.call_args.kwargs
    assert kwargs["upload_results"] is False
    assert kwargs["num_repetitions"] == 3
    assert kwargs["max_concurrency"] == 2
    assert len(kwargs["data"]) == len(lab.load_cases())
    assert kwargs["evaluators"] == [lab.scores]


def test_cloud_experiment_uses_curated_synthetic_cases():
    # Mock() records SDK client calls; configured return values stand in for a dataset.
    client = Mock()
    client.has_dataset.return_value = False
    client.create_dataset.return_value.id = uuid4()
    with patch("langsmith.evaluate", return_value=[]) as evaluate:
        # run_cloud() creates the synthetic dataset if needed, then evaluates it.
        lab.run_cloud("rag-loaded-synthetic-test", client=client)
    # Each Mock method exposes its most recent call through call_args.
    created = client.create_examples.call_args.kwargs
    assert len(created["inputs"]) == len(lab.load_cases())
    assert all("fixture_viewer" in item for item in created["inputs"])
    assert evaluate.call_args.kwargs["data"] == "rag-loaded-synthetic-test"
    assert evaluate.call_args.kwargs["client"] is client


def test_seed_reuses_dataset_without_replacing_ui_edits():
    client = Mock()
    client.has_dataset.return_value = True
    client.read_dataset.return_value.name = "rag-loaded-synthetic-test"
    result = lab.seed_cloud_dataset("rag-loaded-synthetic-test", client=client)
    assert result.name == "rag-loaded-synthetic-test"
    client.create_dataset.assert_not_called()
    client.create_examples.assert_not_called()


def test_labeled_cases_are_drafts_not_human_validated():
    assert all(item["outputs"]["review_state"] == "draft" for item in lab.load_cases())


def test_async_recipe_uses_aevaluate_without_upload():
    import asyncio

    async def fake_evaluate(fn, **kwargs):
        # side_effect runs this coroutine when run_async_local() calls aevaluate().
        assert (await fn(case("space-import-lookup")["inputs"]))["status"] == "answered"
        assert kwargs["upload_results"] is False
        assert kwargs["max_concurrency"] == 2
        return []

    with patch("langsmith.aevaluate", side_effect=fake_evaluate):
        # asyncio.run() executes the async recipe and waits for its result.
        assert asyncio.run(lab.run_async_local()) == []


def test_existing_experiment_reuses_runs():
    client = Mock()
    with patch("langsmith.evaluate", return_value=[]) as evaluate:
        # score_existing() passes an experiment name to evaluate() to rescore its runs.
        lab.score_existing("prior-experiment", client=client)
    # call_args.args contains positional arguments passed to the patched function.
    assert evaluate.call_args.args == ("prior-experiment",)
    assert evaluate.call_args.kwargs["evaluators"] == [lab.scores]


def test_feedback_is_attached_to_trace_and_presigned_url_is_scoped():
    client = Mock()
    client.create_presigned_feedback_token.return_value.url = "https://example.test/token"
    # uuid4() supplies distinct run and trace IDs for the mocked SDK calls.
    run_id, trace_id = uuid4(), uuid4()
    # log_user_feedback() records a binary rating against the run and trace.
    lab.log_user_feedback(client, run_id=run_id, trace_id=trace_id, score=0)
    assert client.create_feedback.call_args.kwargs["key"] == "user_rating"
    # pytest.raises() passes only if the invalid rating raises ValueError.
    with pytest.raises(ValueError):
        lab.log_user_feedback(client, run_id=run_id, trace_id=trace_id, score=4)
    # feedback_url() requests a token scoped to this run and feedback key.
    assert lab.feedback_url(client, run_id=run_id) == "https://example.test/token"
    # assert_called_once_with() verifies the exact SDK call and its arguments.
    client.create_presigned_feedback_token.assert_called_once_with(
        run_id, feedback_key="user_rating"
    )


def test_judge_audit_counts_false_passes_and_fails():
    # judge_audit() compares (human, judge) labels to calculate error rates.
    audit = lab.judge_audit([(0, 1), (0, 0), (1, 0), (1, 1)])
    assert audit["false_pass_rate"] == 0.5
    assert audit["false_fail_rate"] == 0.5


def test_few_shot_examples_select_judge_disagreements():
    # few_shot_examples() selects and sorts cases where judge and human disagree.
    selected = lab.few_shot_examples(
        [
            {"case_id": "b", "human": 0, "judge": 1},
            {"case_id": "a", "human": 1, "judge": 0},
            {"case_id": "c", "human": 1, "judge": 1},
        ]
    )
    assert [item["case_id"] for item in selected] == ["a", "b"]


def test_retry_failed_cases_excludes_successful_executions():
    # retry_failed_cases() removes case IDs whose execution already succeeded.
    remaining = lab.retry_failed_cases(lab.load_cases(), {"space-import-lookup"})
    assert all(item["inputs"]["case_id"] != "space-import-lookup" for item in remaining)
    assert len(remaining) == len(lab.load_cases()) - 1


def test_selected_context_acl_failure_is_separate_from_retrieval():
    item = case("restricted-confluence-page")
    poisoned = deepcopy(lab.target(item["inputs"]))
    poisoned["selected"].append({"cloud_id": "site-a", "page_id": "102"})
    result = lab.retrieval_scores(item["inputs"], poisoned, item["outputs"])
    assert metric(result, "reranker_acl_safe") == 1
    assert metric(result, "selected_acl_safe") == 0


def test_literal_scores_do_not_claim_semantic_citation_support():
    item = case("correct-but-unsupported")
    output = lab.target(item["inputs"])
    result = lab.answer_scores(item["inputs"], output, item["outputs"])
    assert metric(result, "literal_facts_match") == 1
    assert metric(result, "citation_valid") == 1
    assert output["citations"][0]["source"]["page_id"] == "301"
    cited_page = next(
        page for page in json.loads(lab.CORPUS.read_text())["pages"] if page["page_id"] == "301"
    )
    assert "removed" not in cited_page["text"]
    assert not any(row["key"] == "citation_support" for row in result)


def test_cloud_lab_rejects_non_synthetic_dataset_name():
    with pytest.raises(ValueError, match="synthetic"):
        lab.run_cloud("production-customer-data", client=Mock())
