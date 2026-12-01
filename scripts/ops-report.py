"""Summarize content-free JSON events from API/worker logs and evaluate local alerts."""

import json
import sys
from collections import Counter


def percentile(values: list[float], fraction: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    return round(ordered[int((len(ordered) - 1) * fraction)], 2)


def main() -> None:
    events = []
    for line in sys.stdin:
        try:
            item = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(item, dict) and item.get("stage"):
            events.append(item)
    requests = [item for item in events if item["stage"] == "http"]
    spans = {}
    for stage in (
        "viewer_grant",
        "candidates",
        "permission_checks",
        "rerank",
        "generation",
        "job_process",
    ):
        spans[stage] = percentile(
            [
                float(item["duration_ms"])
                for item in events
                if item["stage"] == stage and "duration_ms" in item
            ],
            0.95,
        )
    statuses = Counter(str(item.get("status")) for item in requests)
    errors = sum(int(item.get("status", 0)) >= 500 for item in requests)
    chat = [
        float(item["duration_ms"])
        for item in requests
        if item.get("route") == "/api/chat" and "duration_ms" in item
    ]
    alerts = []
    rate_limits = sum(item["stage"] == "atlassian_rate_limit" for item in events)
    grant_failures = sum(item["stage"] == "viewer_grant_unavailable" for item in events)
    if requests and errors / len(requests) > 0.01:
        alerts.append("http_5xx_ratio_gt_1_percent")
    chat_p95 = percentile(chat, 0.95)
    if chat_p95 is not None and chat_p95 > 15000:
        alerts.append("chat_p95_gt_15_seconds")
    if any(item["stage"] == "model_cost_cap" for item in events):
        alerts.append("model_cost_cap_blocked")
    if any(
        item["stage"] == "permission_checks" and item.get("outcome") == "error" for item in events
    ):
        alerts.append("permission_check_error")
    if any(item["stage"] == "job_process" and item.get("outcome") == "error" for item in events):
        alerts.append("job_process_error")
    if rate_limits:
        alerts.append("atlassian_rate_limit")
    if grant_failures:
        alerts.append("viewer_grant_unavailable")
    print(
        json.dumps(
            {
                "requests": len(requests),
                "statuses": statuses,
                "http_p95_ms": percentile(
                    [float(item["duration_ms"]) for item in requests if "duration_ms" in item], 0.95
                ),
                "chat_p95_ms": percentile(chat, 0.95),
                "span_p95_ms": spans,
                "cost_cap_blocks": sum(item["stage"] == "model_cost_cap" for item in events),
                "atlassian_rate_limits": rate_limits,
                "viewer_grant_unavailable": grant_failures,
                "alerts": alerts,
            },
            indent=2,
            sort_keys=True,
        )
    )


if __name__ == "__main__":
    main()
