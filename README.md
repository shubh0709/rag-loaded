# rag-loaded

A small FastAPI service that serves **both** a JSON API and a server-rendered
HTML/CSS frontend from a single process. No bundler, no SPA framework, no CORS
setup — just FastAPI, Jinja2, and hand-written CSS.

## Stack

| Concern    | Choice                                             |
| ---------- | -------------------------------------------------- |
| API        | FastAPI + Uvicorn                                  |
| Templates  | Jinja2 (server-rendered HTML)                      |
| Styling    | Plain CSS with custom properties, light + dark mode |
| Scripting  | Vanilla JS, no build step                          |
| Config     | `pydantic-settings` (reads `.env`)                 |
| Storage    | In-memory store (`app/store.py`), swap for a DB     |
| Tests      | pytest + httpx `TestClient`                        |
| Lint       | ruff                                                |

## Layout

```
app/
  main.py            # app instance, static mount, lifespan, seed data
  config.py          # Settings (env-driven)
  schemas.py         # Pydantic request/response models
  store.py           # thread-safe in-memory note store
  routers/
    pages.py         # HTML routes: / and /about
    api.py           # JSON routes under /api
  templates/         # base.html, index.html, about.html
  static/
    css/style.css    # design tokens, layout, components
    js/main.js       # health badge, note create/delete
tests/               # pytest suite
```

## Getting started

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

uvicorn app.main:app --reload
```

Then open <http://127.0.0.1:8000>. Interactive API docs live at `/docs`
(Swagger UI) and `/redoc`.

The app also installs itself as an editable package if you prefer:

```bash
pip install -e ".[dev]"
rag-loaded          # console script equivalent to: uvicorn app.main:app
```

> The `rag-loaded` console script is only available after `pip install -e .`;
> plain `uvicorn app.main:app` always works.

## Endpoints

| Method | Path              | Description                          |
| ------ | ----------------- | ------------------------------------ |
| GET    | `/`               | Overview page (server-rendered)      |
| GET    | `/about`          | Architecture page                    |
| GET    | `/static/*`       | CSS / JS / favicon assets            |
| GET    | `/api/health`     | Liveness + note count                |
| GET    | `/api/notes`      | List notes                           |
| POST   | `/api/notes`      | Create a note (`{"title": ..., "body": ...}`) |
| GET    | `/api/notes/{id}` | Fetch one note                       |
| DELETE | `/api/notes/{id}` | Delete a note                        |

## Configuration

Copy `.env.example` to `.env` and edit as needed:

```dotenv
APP_NAME=rag-loaded
APP_ENV=development
DEBUG=true
HOST=127.0.0.1
PORT=8000
```

## Development

```bash
pytest              # run the test suite
ruff check .        # lint
ruff format .       # format
```

## Next steps

- Replace `app/store.py` with a real database (SQLModel/SQLAlchemy + Postgres).
- Add authentication and per-user note ownership.
- Add a frontend build step (Vite + HTMX) if the UI grows past this.
