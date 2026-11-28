"""Run the synthetic LangSmith learning lab; cloud mode is an explicit opt-in."""

import argparse

from app.langsmith_lab import collect_results, run_cloud, run_local


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=("local", "cloud"), default="local")
    parser.add_argument("--dataset", help="LangSmith dataset name, required for cloud mode")
    parser.add_argument("--repetitions", type=int, default=1)
    parser.add_argument("--max-concurrency", type=int, default=1)
    args = parser.parse_args()
    if args.repetitions < 1 or args.max_concurrency < 1:
        parser.error("repetitions and max-concurrency must be positive")
    if args.mode == "cloud" and not args.dataset:
        parser.error("--dataset is required for cloud mode")
    results = (
        run_cloud(args.dataset, repetitions=args.repetitions, max_concurrency=args.max_concurrency)
        if args.mode == "cloud"
        else run_local(repetitions=args.repetitions, max_concurrency=args.max_concurrency)
    )
    rows = collect_results(results)
    print(f"Evaluated {len(rows)} synthetic case runs")
    for row in rows:
        values = {
            item.key: item.score if item.score is not None else item.value for item in row["scores"]
        }
        print(f"{row['case_id']}: {values}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
