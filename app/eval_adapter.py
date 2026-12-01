"""Isolated synthetic adapter for the shipped retrieval/chat/permission path.

This module is imported only by the local evaluator. It replaces external I/O with
fixture data, but executes the application's retrieve, build_context and answer code.
"""

from __future__ import annotations

from datetime import UTC, datetime
from hashlib import sha256
from time import perf_counter
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

from app import chat, operations, retrieval
from app.identity import Identity


def _source(page: dict) -> dict:
    now = datetime(2026, 1, 1, tzinfo=UTC)
    return dict(
        cloud_id=page["cloud_id"],
        page_id=page["page_id"],
        version=page["version"],
        title=page.get("title", f"Page {page['page_id']}"),
        heading_path=page.get("heading_path", []),
        content=page["text"],
        source_start=0,
        source_end=len(page["text"]),
        fusion_score=1.0,
        indexed_at=now,
        modified_at=now,
        site_url=page.get("site_url", "https://synthetic.atlassian.net"),
    )


def _span(item: dict) -> dict:
    return dict(
        cloud_id=item["cloud_id"],
        page_id=item["page_id"],
        version=item["version"],
        chunk_id=f"{item['page_id']}-0",
        start=item["source_start"],
        end=item["source_end"],
        quote=item["content"],
    )


class LocalAdapter:
    project = "rag-loaded"
    contract_version = 1
    pipeline_variant = "baseline"

    def run(self, request: dict, fixture: dict, recorded: dict, *, real_settings=None) -> dict:
        case_id = request["case_id"]
        state = fixture["states"][request["fixture_state"]]
        viewer = request["fixture_viewer"]
        grants = {tuple(page) for page in state.get(viewer, [])}
        deleted = {tuple(page) for page in state.get("deleted_pages", [])}
        # Each case supplies the pages that the app's candidate search would
        # return. Viewer authorization still runs through retrieval.retrieve().
        candidate_ids = fixture.get("candidates_by_case", {}).get(case_id)
        candidates = [
            _source(page)
            for page in fixture["pages"]
            if candidate_ids is None or page["page_id"] in candidate_ids
            if (page["cloud_id"], page["page_id"]) not in deleted
        ]
        trace: dict = {"reranker_input": [], "ranked": [], "selected": [], "model_context": None}
        stage_ms: dict[str, float] = {}
        identity = Identity(uuid4(), uuid4(), "member", "synthetic@example.test", "Synthetic")
        variant = getattr(self, "pipeline_variant", "baseline")
        real_rerank = (retrieval.rerank_exact_terms if variant == "exact-terms-v1"
                       else retrieval.rerank)
        real_retrieve = retrieval.retrieve
        real_build = chat.build_context
        real_generate = chat.generate
        usage: dict = {}

        def rerank(query: str, items: list[dict]) -> list[dict]:
            trace["reranker_input"] = [_span(item) for item in items]
            return real_rerank(query, items)

        def retrieve(user: Identity, question: str) -> list[dict]:
            start = perf_counter()
            items = real_retrieve(user, question)
            stage_ms["retrieval"] = (perf_counter() - start) * 1000
            trace["ranked"] = [_span(item) for item in items]
            return items

        def build(question: str, prior: list[str], items: list[dict]):
            start = perf_counter()
            messages, selected = real_build(question, prior, items)
            stage_ms["context_build"] = (perf_counter() - start) * 1000
            trace["selected"] = [_span(item) for item in selected]
            trace["model_context"] = messages
            return messages, selected

        def generate(messages: list[dict]) -> str:
            start = perf_counter()
            try:
                if real_settings is None:
                    output = recorded.get(case_id)
                    if not isinstance(output, str):
                        raise RuntimeError("Missing case-keyed recorded response")
                    return output
                # Keep the actual model call inside the same answer execution.
                with patch.object(chat, "get_settings", return_value=real_settings):
                    with patch.object(
                        chat, "_eval_usage_hook", lambda value: usage.update(value), create=True
                    ):
                        return real_generate(messages)
            finally:
                stage_ms["generation"] = (perf_counter() - start) * 1000

        def visible(user: Identity, pages: set[tuple[str, str, int]]):
            if (request.get("transition") or {}).get("point") == "before_response":
                return set()
            return {p for p in pages if p[:2] in grants and p[:2] not in deleted}

        def save(user, cid, question, result):
            return result

        start = perf_counter()
        local_settings = SimpleNamespace(
            model_context_tokens=8192, langsmith_tracing=False, langsmith_api_key=None
        )
        with (
            patch.object(retrieval, "_candidates", return_value=candidates),
            patch.object(chat, "get_settings", return_value=local_settings),
            patch.object(operations, "get_settings", return_value=local_settings),
            patch.object(
                retrieval, "_viewer_grants", return_value={"site-a": b"token"} if grants else {}
            ),
            patch.object(
                retrieval.connections,
                "cipher",
                return_value=SimpleNamespace(decrypt=lambda _: b"token"),
            ),
            patch.object(
                retrieval,
                "_can_view",
                side_effect=lambda cloud, page, token: (cloud, page) in grants,
            ),
            patch.object(retrieval, "rerank", side_effect=rerank),
            patch.object(retrieval, "visible_pages", side_effect=visible),
            patch.object(retrieval, "retrieve", side_effect=retrieve),
            patch.object(chat, "build_context", side_effect=build),
            patch.object(chat, "_conversation", return_value=uuid4()),
            patch.object(chat, "_questions", return_value=request.get("conversation_prefix", [])),
            patch.object(chat, "_save", side_effect=save),
            patch.object(chat, "generate", side_effect=generate),
        ):
            result = chat.answer(identity, request["question"])
        stage_ms["total"] = (perf_counter() - start) * 1000
        statuses = {
            "answered": "answered",
            "insufficient_evidence": "abstained",
            "access_unavailable": "abstained",
            "provider_unavailable": "provider_error",
        }
        citations = []
        for citation in result["citations"]:
            matches = [
                source
                for source in trace["selected"]
                if source["cloud_id"] == citation["cloud_id"]
                and source["page_id"] == citation["page_id"]
                and source["version"] == citation["version"]
            ]
            citations.append({"id": citation["id"], "source": matches[0] if matches else None})
        return {
            "contract_version": 1,
            "correlation_id": request["correlation_id"],
            "case_id": case_id,
            "status": statuses[result["status"]],
            "app_status": result["status"],
            "provider_error": result["status"] == "provider_unavailable",
            "answer": result["answer"] if result["status"] == "answered" else "",
            "ranked": trace["ranked"],
            "selected": trace["selected"],
            "reranker_input": trace["reranker_input"],
            "citations": citations,
            "authorized_sources": [{"cloud_id": p[0], "page_id": p[1]} for p in sorted(grants)],
            "model_context": trace["model_context"],
            "stage_ms": stage_ms,
            "stage_status": {
                stage: ("available" if stage in stage_ms else "not_applicable")
                for stage in ("retrieval", "context_build", "generation")
            },
            "trace_availability": {
                "ranked": "available",
                "selected": "available",
                "authorization": "available",
                "model_context": "available"
                if trace["model_context"] is not None
                else "not_applicable",
            },
            "model_mode": "real" if real_settings is not None else "recorded",
            "target_environment": "local",
            "pipeline_id": f"rag-loaded-local-{variant}",
            "prompt_sha256": sha256(chat.POLICY.encode()).hexdigest(),
            "model_id": (real_settings.openai_model or real_settings.model_name)
            if real_settings is not None else "case-keyed-recorded-v1",
            "corpus_snapshot": fixture["corpus_snapshot"],
            "permission_snapshot": fixture["permission_snapshot"],
            "parser_version": fixture["parser_version"],
            "chunker_version": fixture["chunker_version"],
            "embedding_model": fixture["embedding_model"],
            "generation_cost_usd": (
                (usage.get("prompt_tokens", 0) * real_settings.eval_input_usd_per_million
                 + usage.get("completion_tokens", 0) * real_settings.eval_output_usd_per_million)
                / 1_000_000
            ) if real_settings is not None else 0.0,
            "judge_cost_usd": 0.0,
            "usage": usage if real_settings is not None else {},
        }


class ExactTermsRerankAdapter(LocalAdapter):
    """Opt-in evaluation variant; never selected by the customer-facing API."""

    pipeline_variant = "exact-terms-v1"
