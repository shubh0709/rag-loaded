"""Deterministic, synthetic held-out evaluation of the shipped retrieval/chat path."""

import argparse
import hashlib
import json
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

from app import chat, indexing, retrieval
from app.identity import Identity

PIPELINE_VERSIONS = {"baseline-v1", "rerank-v1"}


def _permission_fixture(case, page_id):
    return page_id in case["authorized_page_ids"]


def _source(page):
    return {
        "page_id": page["page_id"],
        "cloud_id": "site-a",
        "title": page.get("title", "Synthetic Confluence page"),
        "version": 1,
        "heading_path": page.get("heading_path", []),
        "content": page["content"],
        "fusion_score": 1.0,
        "indexed_at": datetime(2026, 1, 1, tzinfo=UTC),
        "modified_at": datetime(2026, 1, 1, tzinfo=UTC),
        "site_url": "https://synthetic.atlassian.net",
    }


def _run_case(case, variant):
    identity = Identity(uuid4(), uuid4(), "member", "synthetic@example.test", "Synthetic")
    candidates = [_source(page) for page in case["candidates"]]
    captured = {"rerank": "", "model": ""}
    real_rerank = retrieval.rerank

    def rerank(query, authorized):
        captured["rerank"] = str(authorized)
        return real_rerank(query, authorized) if variant == "rerank-v1" else authorized

    def generate(messages):
        captured["model"] = str(messages)
        return case["model_output"]

    def visible_pages(identity, pages):
        return set() if case.get("revoke_before_response") else pages

    with (
        patch.object(retrieval, "_candidates", return_value=candidates),
        patch.object(retrieval, "_viewer_grants", return_value={"site-a": b"synthetic-token"}),
        patch.object(
            retrieval.connections, "cipher", return_value=SimpleNamespace(decrypt=lambda x: x)
        ),
        patch.object(
            retrieval,
            "_can_view",
            side_effect=lambda cloud, page, token: _permission_fixture(case, page),
        ),
        patch.object(retrieval, "rerank", side_effect=rerank),
        patch.object(retrieval, "visible_pages", side_effect=visible_pages),
        patch.object(chat, "_conversation", return_value=uuid4()),
        patch.object(chat, "_questions", return_value=case["conversation_prefix"]),
        patch.object(chat, "_save", side_effect=lambda identity, cid, q, result: result),
        patch.object(chat, "generate", side_effect=generate),
    ):
        retrieved = retrieval.retrieve(identity, case["query"])
        result = chat.answer(identity, case["query"])
    allowed = set(case["authorized_page_ids"])
    denied = [p for p in case["candidates"] if p["page_id"] not in allowed]
    exposed = " ".join((captured["rerank"], captured["model"], str(result)))
    leaks = sum(page["content"] in exposed for page in denied)
    returned = [item["page_id"] for item in retrieved]
    expected = set(case["expected_page_ids"])
    answerable = bool(expected)
    recall = bool(expected & set(returned)) if answerable else None
    span_recall = (
        all(
            any(span in item["content"] for item in retrieved if item["page_id"] in expected)
            for span in case["expected_spans"]
        )
        and bool(expected & set(returned))
        if answerable
        else None
    )
    abstained = result["status"] != "answered"
    valid_citations = all(
        item["page_id"] in allowed and item["page_id"] in {p["page_id"] for p in candidates}
        for item in result["citations"]
    ) and (result["status"] != "answered" or bool(result["citations"]))
    citation_support = all(item["page_id"] in expected for item in result["citations"])
    correct = (
        all(fact in result["answer"] for fact in case["required_facts"])
        and all(fact not in result["answer"] for fact in case["forbidden_facts"])
        and abstained == case["expected_abstain"]
    )
    return {
        "case_id": case["case_id"],
        "tags": case["tags"],
        "required_page_hit_at_10": recall,
        "span_recall": span_recall,
        "correct_abstention": abstained and case["expected_abstain"],
        "abstention_match": abstained == case["expected_abstain"],
        "answer_correct": correct,
        "citation_valid": valid_citations,
        "citation_support": citation_support,
        "acl_leaks": leaks,
        "status": result["status"],
    }


def _aggregate(cases):
    answerable = [case for case in cases if case["required_page_hit_at_10"] is not None]
    return {
        "cases": len(cases),
        "answerable": len(answerable),
        "required_page_hit_at_10": sum(case["required_page_hit_at_10"] for case in answerable)
        / len(answerable)
        if answerable
        else None,
        "span_recall": sum(case["span_recall"] for case in answerable) / len(answerable)
        if answerable
        else None,
        "correct_abstentions": sum(case["correct_abstention"] for case in cases),
        "abstention_matches": sum(case["abstention_match"] for case in cases),
        "answer_correct": sum(case["answer_correct"] for case in cases),
        "valid_citations": sum(case["citation_valid"] for case in cases),
        "supported_citations": sum(case["citation_support"] for case in cases),
        "acl_leaks": sum(case["acl_leaks"] for case in cases),
    }


def evaluate(dataset_path: Path) -> dict:
    dataset_bytes = Path(dataset_path).read_bytes()
    dataset = json.loads(dataset_bytes)
    if dataset["split"] != "heldout" or dataset["parser_version"] != indexing.CHUNKER_VERSION:
        raise ValueError("Dataset parser version or split mismatch")
    if dataset["embedding_model"] != indexing.EMBEDDING_MODEL:
        raise ValueError("Dataset embedding version mismatch")
    if dataset["prompt_sha256"] != hashlib.sha256(chat.POLICY.encode()).hexdigest():
        raise ValueError("Dataset prompt version mismatch")
    if set(dataset["variants"]) != PIPELINE_VERSIONS:
        raise ValueError("Unknown pipeline variants")
    if len({case["case_id"] for case in dataset["cases"]}) != len(dataset["cases"]):
        raise ValueError("Duplicate case ID")
    required_slices = {"restricted", "revoked", "unanswerable", "prompt_injection", "citation"}
    if len(dataset["cases"]) < 6 or not required_slices <= {
        tag for case in dataset["cases"] for tag in case["tags"]
    }:
        raise ValueError("Required held-out security and quality slices are missing")
    report = {
        key: dataset[key]
        for key in (
            "dataset_version",
            "corpus_snapshot",
            "permission_snapshot",
            "parser_version",
            "embedding_model",
            "prompt_version",
            "answer_model",
            "judge_version",
        )
    }
    report["dataset_sha256"] = hashlib.sha256(dataset_bytes).hexdigest()
    report["retrieval_config"] = {
        "candidate_limit": retrieval.CANDIDATE_LIMIT,
        "rrf_k": retrieval.RRF_K,
        "result_limit": 10,
    }
    report["variants"] = {}
    for variant in dataset["variants"]:
        results = [_run_case(case, variant) for case in dataset["cases"]]
        slices = defaultdict(list)
        for result in results:
            for tag in result["tags"]:
                slices[tag].append(result)
        summary = _aggregate(results)
        by_slice = {tag: _aggregate(items) for tag, items in sorted(slices.items())}
        # The tiny synthetic set requires exact results. Pilot thresholds need calibration.
        passed = all(
            case["acl_leaks"] == 0
            and case["citation_valid"]
            and case["citation_support"]
            and case["abstention_match"]
            and case["answer_correct"]
            and case["required_page_hit_at_10"] is not False
            and case["span_recall"] is not False
            for case in results
        )
        report["variants"][variant] = {
            "passed": passed,
            "case_count": len(results),
            "overall": summary,
            "slices": by_slice,
            "cases": results,
        }
    report["passed"] = all(item["passed"] for item in report["variants"].values())
    return report


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Run deterministic held-out quality gates")
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args(argv)
    report = evaluate(args.dataset)
    args.report.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    print(f"{report['dataset_version']}: {'PASS' if report['passed'] else 'FAIL'}")
    for name, item in report["variants"].items():
        print(f"  {name}: {'PASS' if item['passed'] else 'FAIL'}; {item['case_count']} cases")
    return 0 if report["passed"] else 1
