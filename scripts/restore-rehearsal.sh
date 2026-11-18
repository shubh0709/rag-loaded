#!/bin/sh
# Restore a local Compose snapshot into a disposable database and verify schema/data.
set -eu

name="restore_rehearsal_$(date +%s)_$$"
archive="$(mktemp)"
cleanup() {
    docker compose exec -T db dropdb -U rag_loaded --if-exists "$name" >/dev/null 2>&1 || true
    rm -f "$archive"
}
trap cleanup EXIT HUP INT TERM

docker compose exec -T db pg_dump -U rag_loaded -d rag_loaded -Fc > "$archive"
test -s "$archive"
docker compose exec -T db createdb -U rag_loaded "$name"
docker compose exec -T db pg_restore -U rag_loaded --no-owner --no-acl -d "$name" < "$archive"

source_version="$(docker compose exec -T db psql -U rag_loaded -d rag_loaded -Atc 'SELECT max(version) FROM schema_migrations')"
restored_version="$(docker compose exec -T db psql -U rag_loaded -d "$name" -Atc 'SELECT max(version) FROM schema_migrations')"
source_jobs="$(docker compose exec -T db psql -U rag_loaded -d rag_loaded -Atc 'SELECT count(*) FROM jobs')"
restored_jobs="$(docker compose exec -T db psql -U rag_loaded -d "$name" -Atc 'SELECT count(*) FROM jobs')"
test "$source_version" = "$restored_version"
test "$source_jobs" = "$restored_jobs"
printf 'restore passed: schema=%s jobs=%s disposable_database=%s\n' "$restored_version" "$restored_jobs" "$name"
