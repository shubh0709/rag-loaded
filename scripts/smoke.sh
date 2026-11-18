#!/bin/sh
set -eu

docker compose up -d --build --wait api worker
docker compose exec -T api python -c "import urllib.request; assert urllib.request.urlopen('http://127.0.0.1:8000/api/ready').status == 200"
docker compose exec -T -e OPENAI_API_KEY= -e OPENAI_MODEL= api python -m scripts.chat_smoke

docker compose stop worker
job_key="smoke-$(date +%s)-$$"
job_id="$(docker compose run --rm --no-deps worker python -m app.jobs enqueue-probe 00000000-0000-0000-0000-000000000001 "$job_key")"
pending="$(docker compose run --rm --no-deps worker python -m app.jobs status "$job_id")"
test "$pending" = pending

docker compose start worker
for attempt in 1 2 3 4 5 6 7 8 9 10; do
    state="$(docker compose run --rm --no-deps worker python -m app.jobs status "$job_id")"
    if [ "$state" = done ]; then
        echo "smoke passed: migration, readiness, and durable job $job_id"
        exit 0
    fi
    sleep 1
done
echo "job $job_id remained $state after worker restart" >&2
exit 1
