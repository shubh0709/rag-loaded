"""Synthetic readiness load; prints measured latency and error ratio as JSON."""

import argparse
import json
import statistics
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor


def probe(url: str) -> tuple[float, bool]:
    started = time.monotonic()
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            ok = response.status == 200
    except (urllib.error.URLError, TimeoutError):
        ok = False
    return (time.monotonic() - started) * 1000, ok


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("base_url")
    parser.add_argument("--requests", type=int, default=100)
    parser.add_argument("--concurrency", type=int, default=10)
    args = parser.parse_args()
    if args.requests < 1 or args.concurrency < 1:
        parser.error("requests and concurrency must be positive")
    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        results = list(pool.map(probe, [args.base_url.rstrip("/") + "/api/ready"] * args.requests))
    latencies = sorted(result[0] for result in results)

    def percentile(value: float) -> float:
        index = min(len(latencies) - 1, int((len(latencies) - 1) * value))
        return round(latencies[index], 2)

    report = {
        "target": "/api/ready",
        "requests": args.requests,
        "concurrency": args.concurrency,
        "errors": sum(not result[1] for result in results),
        "p50_ms": percentile(0.50),
        "p95_ms": percentile(0.95),
        "p99_ms": percentile(0.99),
        "mean_ms": round(statistics.mean(latencies), 2),
    }
    print(json.dumps(report, sort_keys=True))
    if report["errors"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
