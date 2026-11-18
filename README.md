# rag-loaded

## Planned RAG platform

The production Confluence RAG design is in [docs/architecture.md](docs/architecture.md), with [acceptance criteria](docs/spec.md), the [evaluation and metric contract](docs/evaluation-and-metrics.md), and [ordered delivery tickets](docs/tickets.md). The running application has account sessions, workspaces, isolated notes, and Atlassian Cloud connections. Import and RAG flows are later tickets.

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
| Storage    | Postgres with tenant row-level security            |
| Tests      | pytest + httpx `TestClient`                        |
| Lint       | ruff                                                |

## Layout

```
app/
  main.py            # app instance, static mount, lifespan
  config.py          # Settings (env-driven)
  schemas.py         # Pydantic request/response models
  store.py           # tenant-scoped Postgres note repository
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

Set `DATABASE_URL` to a migrated local Postgres URL, or run `make up`, then open <http://127.0.0.1:8000/login>. Interactive API docs live at `/docs`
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
| GET    | `/`               | Workspace notes (sign-in required)   |
| GET    | `/login`          | Account and workspace forms          |
| GET    | `/connections`    | Confluence and Jira connection page  |
| GET    | `/about`          | Architecture page                    |
| GET    | `/static/*`       | CSS / JS / favicon assets            |
| GET    | `/api/health`     | Liveness                             |
| POST   | `/api/register`  | Create account and workspace         |
| POST   | `/api/login`     | Start session                        |
| POST   | `/api/logout`    | End session                          |
| GET    | `/api/me`        | Memberships and active workspace     |
| POST   | `/api/members`   | Add existing account (owner)         |
| GET    | `/api/notes`      | List notes                           |
| POST   | `/api/notes`      | Create a note (`{"title": ..., "body": ...}`) |
| GET    | `/api/notes/{id}` | Fetch one note                       |
| DELETE | `/api/notes/{id}` | Delete a note                        |
| GET    | `/api/connections` | List your Atlassian grants          |
| GET    | `/api/connections/{product}/start` | Start 3LO for Confluence or Jira |
| GET    | `/api/connections/callback` | Verify grant and offer sites |
| POST   | `/api/connections/select` | Save the selected site grant |
| POST   | `/api/connections/{id}/refresh` | Rotate encrypted tokens |
| DELETE | `/api/connections/{id}` | Disconnect your grant |

## Configuration

Copy `.env.example` to `.env` and edit as needed:

```dotenv
APP_NAME=rag-loaded
APP_ENV=development
DEBUG=true
HOST=127.0.0.1
PORT=8000
DATABASE_URL=postgresql://rag_loaded:local_only_password@127.0.0.1:5432/rag_loaded
APP_DATABASE_URL=postgresql://rag_app:local_app_password@127.0.0.1:5432/rag_loaded
APP_SECRET_KEY=replace-with-a-stable-secret-at-least-32-characters
ATLASSIAN_CLIENT_ID=your-client-id
ATLASSIAN_CLIENT_SECRET=your-client-secret
ATLASSIAN_REDIRECT_URI=http://127.0.0.1:8000/api/connections/callback
```

Register the callback URI in the Atlassian developer console. Grant Confluence
`read:page:confluence`, `read:space:confluence`, and
`offline_access`; grant Jira `read:jira-user` and `offline_access`. The token
encryption secret must remain available across restarts. Production callbacks
must use HTTPS. The site picker checks Atlassian's accessible resources and
scopes again when the site is selected. See the [Atlassian 3LO guide](https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/).
OAuth callback query strings and pending-selection handles are redacted from
Uvicorn access logs; ingress logging must apply the same rule when configured.

For a local browser regression with no Atlassian credentials, start
`PYTHONPATH=. DATABASE_URL=... APP_DATABASE_URL=... python tests/fixtures/atlassian_server.py`
and run `ATLASSIAN_FIXTURE_E2E=1 E2E_BASE_URL=http://127.0.0.1:8001 pytest -q tests/test_connections_e2e.py`.

Local Compose starts a deterministic OpenAI-compatible model stub at
`model-stub:8001` inside its network. The API uses a local-only dummy key; no
provider credentials are needed. `make smoke` sends an authenticated chat
request with a synthetic authorized page fixture and checks the labeled answer
and citation. The stub confirms the chat wiring only: it does not answer the
question or count toward live-model quality and staging release gates. The
staging manifest has no stub service, and staging/production configuration
rejects the local stub model.

## Development

```bash
pytest              # run the test suite; integration tests need both database URLs
ruff check .        # lint
ruff format .       # format
```

The migration role runs schema changes and worker jobs. The API receives only
`APP_DATABASE_URL`. Notes and jobs have Postgres tenant RLS; the API sets the
active tenant inside each note transaction. The local password flow is for this
first identity slice; the external identity provider remains a deployment decision.
