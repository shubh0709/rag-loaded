FROM python:3.13.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /service
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --create-home --uid 10001 app
COPY app ./app
COPY tests/fixtures ./tests/fixtures
COPY docs ./docs
COPY README.md LANGSMITH_README.md ./
COPY migrations ./migrations
COPY scripts/chat_smoke.py ./scripts/chat_smoke.py
USER app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
