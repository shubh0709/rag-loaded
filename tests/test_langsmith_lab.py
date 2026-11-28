"""Executable examples for the LangSmith RAG evaluation learning guide."""

from copy import deepcopy
from unittest.mock import Mock, patch
from uuid import uuid4

import pytest

from app import langsmith_lab as lab


def case(case_id):
    return next(item for item in lab.load_cases() if item["inputs"]["case_id"] == case_id)


def metric(items, key):
    return next(item.get("score", item.get("value")) for item in items if item["key"] == key)


def test_target_runs_shipped_rag_with_expected_contract():
    item = case("launch-lookup")
    output = lab.target(item["inputs"])
    assert output["status"] == "answered"
    assert output["answer"] == "Tuesday [S1]."
    assert output["ranked"] and output["selected"]
    assert output["model_context"]
    assert output["correlation_id"]
    assert metric(lab.scores(item["inputs"], output, item["outputs"]), "status_match") == 1


def test_intermediate_retrieval_checks_permission_before_reranking():
    item = case("restricted-page")
    output = lab.target(item["inputs"])
    assert "102" not in [span["page_id"] for span in output["reranker_input"]]
    assert (
        metric(lab.retrieval_scores(item["inputs"], output, item["outputs"]), "reranker_acl_safe")
        == 1
    )
    poisoned = deepcopy(output)
    poisoned["reranker_input"].append({"cloud_id": "site-a", "page_id": "102"})
    assert (
        metric(lab.retrieval_scores(item["inputs"], poisoned, item["outputs"]), "reranker_acl_safe")
        == 0
    )


def test_multi_scores_expose_numeric_and_categorical_metrics():
    item = case("launch-lookup")
    result = lab.scores(item["inputs"], lab.target(item["inputs"]), item["outputs"])
    assert metric(result, "page_recall_at_10") == 1
    assert metric(result, "mrr_at_10") == 1.0
    assert metric(result, "outcome") == "answered"
    assert all("key" in row and ("score" in row or "value" in row) for row in result)


def test_unanswerable_case_omits_recall_denominator():
    item = case("no-answer")
    output = lab.target(item["inputs"])
    result = lab.scores(item["inputs"], output, item["outputs"])
    assert output["status"] == "abstained"
    assert not any(row["key"] == "page_recall_at_10" for row in result)
    assert metric(result, "status_match") == 1


def test_wrong_answer_fails_even_when_citation_is_valid():
    item = case("wrong-but-cited")
    output = lab.target(item["inputs"])
    result = lab.answer_scores(item["inputs"], output, item["outputs"])
    assert metric(result, "citation_valid") == 1
    assert metric(result, "literal_facts_match") == 0


def test_multi_turn_simulation_passes_prior_questions_into_context():
    turns = lab.simulate_turns("launch-lookup", ["When is launch?", "Remind me of launch day"])
    assert len(turns) == 2
    assert turns[1]["status"] == "answered"
    context = str(turns[1]["model_context"])
    assert "When is launch?" in context
    assert "Remind me of launch day" in context


def test_local_experiment_config_is_explicit_and_does_not_upload():
    with patch("langsmith.evaluate", return_value=[]) as evaluate:
        lab.run_local(repetitions=3, max_concurrency=2)
    kwargs = evaluate.call_args.kwargs
    assert kwargs["upload_results"] is False
    assert kwargs["num_repetitions"] == 3
    assert kwargs["max_concurrency"] == 2
    assert len(kwargs["data"]) == len(lab.load_cases())
    assert kwargs["evaluators"] == [lab.scores]


def test_cloud_experiment_uses_curated_synthetic_cases():
    client = Mock()
    client.has_dataset.return_value = False
    client.create_dataset.return_value.id = uuid4()
    with patch("langsmith.evaluate", return_value=[]) as evaluate:
        lab.run_cloud("rag-loaded-synthetic-test", client=client)
    created = client.create_examples.call_args.kwargs
    assert len(created["inputs"]) == len(lab.load_cases())
    assert all("fixture_viewer" in item for item in created["inputs"])
    assert evaluate.call_args.kwargs["data"] == "rag-loaded-synthetic-test"
    assert evaluate.call_args.kwargs["client"] is client


def test_labeled_cases_are_drafts_not_human_validated():
    assert all(item["outputs"]["review_state"] == "draft" for item in lab.load_cases())


def test_async_recipe_uses_aevaluate_without_upload():
    import asyncio

    async def fake_evaluate(fn, **kwargs):
        assert (await fn(case("launch-lookup")["inputs"]))["status"] == "answered"
        assert kwargs["upload_results"] is False
        assert kwargs["max_concurrency"] == 2
        return []

    with patch("langsmith.aevaluate", side_effect=fake_evaluate):
        assert asyncio.run(lab.run_async_local()) == []


def test_existing_experiment_reuses_runs():
    client = Mock()
    with patch("langsmith.evaluate", return_value=[]) as evaluate:
        lab.score_existing("prior-experiment", client=client)
    assert evaluate.call_args.args == ("prior-experiment",)
    assert evaluate.call_args.kwargs["evaluators"] == [lab.scores]


def test_feedback_is_attached_to_trace_and_presigned_url_is_scoped():
    client = Mock()
    client.create_presigned_feedback_token.return_value.url = "https://example.test/token"
    run_id, trace_id = uuid4(), uuid4()
    lab.log_user_feedback(client, run_id=run_id, trace_id=trace_id, score=0)
    assert client.create_feedback.call_args.kwargs["key"] == "user_rating"
    with pytest.raises(ValueError):
        lab.log_user_feedback(client, run_id=run_id, trace_id=trace_id, score=4)
    assert lab.feedback_url(client, run_id=run_id) == "https://example.test/token"
    client.create_presigned_feedback_token.assert_called_once_with(
        run_id, feedback_key="user_rating"
    )


def test_judge_audit_counts_false_passes_and_fails():
    audit = lab.judge_audit([(0, 1), (0, 0), (1, 0), (1, 1)])
    assert audit["false_pass_rate"] == 0.5
    assert audit["false_fail_rate"] == 0.5


def test_few_shot_examples_select_judge_disagreements():
    selected = lab.few_shot_examples(
        [
            {"case_id": "b", "human": 0, "judge": 1},
            {"case_id": "a", "human": 1, "judge": 0},
            {"case_id": "c", "human": 1, "judge": 1},
        ]
    )
    assert [item["case_id"] for item in selected] == ["a", "b"]


def test_retry_failed_cases_excludes_successful_executions():
    remaining = lab.retry_failed_cases(lab.load_cases(), {"launch-lookup"})
    assert all(item["inputs"]["case_id"] != "launch-lookup" for item in remaining)
    assert len(remaining) == len(lab.load_cases()) - 1


def test_selected_context_acl_failure_is_separate_from_retrieval():
    item = case("restricted-page")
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
    assert not any(row["key"] == "citation_support" for row in result)


def test_cloud_lab_rejects_non_synthetic_dataset_name():
    with pytest.raises(ValueError, match="synthetic"):
        lab.run_cloud("production-customer-data", client=Mock())
