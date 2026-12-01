"""Behavioral gates for the held-out evaluation runner."""

import json
from pathlib import Path

import pytest

from app import quality

DATASET = Path(__file__).parent / "fixtures/quality_v1.json"


def test_heldout_pipeline_variants_report_slices_and_pass_gates():
    report = quality.evaluate(DATASET)
    assert report["dataset_version"] == "rag-loaded-confluence-heldout-v1"
    assert set(report["variants"]) == {"baseline-v1", "rerank-v1"}
    for variant in report["variants"].values():
        assert variant["passed"]
        assert variant["case_count"] >= 5
        assert variant["slices"]["restricted"]["acl_leaks"] == 0
        assert variant["slices"]["unanswerable"]["correct_abstentions"] == 1


def test_gate_rejects_permission_regression_and_cli_exits_nonzero(monkeypatch, tmp_path):
    # This mutation makes the real retrieve path pass restricted page text to rerank.
    monkeypatch.setattr(quality, "_permission_fixture", lambda case, page_id: True)
    report_file = tmp_path / "regression-report.json"
    assert quality.main(["--dataset", str(DATASET), "--report", str(report_file)]) == 1
    assert report_file.exists()
    report = quality.evaluate(DATASET)
    assert not report["passed"]
    assert report["variants"]["rerank-v1"]["slices"]["restricted"]["acl_leaks"] == 1


def test_gate_rejects_a_dataset_with_security_cases_removed(tmp_path):
    dataset = json.loads(DATASET.read_text())
    dataset["cases"] = [case for case in dataset["cases"] if "restricted" not in case["tags"]]
    reduced = tmp_path / "reduced.json"
    reduced.write_text(json.dumps(dataset))
    with pytest.raises(ValueError, match="Required held-out"):
        quality.evaluate(reduced)
