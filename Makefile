.PHONY: up migrate smoke

up:
	docker compose up -d --build --wait api worker

migrate:
	docker compose run --rm migrate

smoke:
	sh scripts/smoke.sh
