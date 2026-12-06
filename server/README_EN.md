### Purpose

`server/` provides a local backend (FastAPI + PostgreSQL) to achieve complete separation between local and cloud environments. After deploying this service, sensitive data such as user registration, model provider configurations, tool settings, and chat history are stored on your machine and are not uploaded to our cloud unless you explicitly configure external services (e.g., cloud model providers or remote MCP servers).

### Services Provided (Main Modules)

- Users & Accounts
  - `POST /register`: Email + password registration (local DB only)
  - `POST /login`: Email + password login; returns a locally issued token
  - `GET/PUT /user`, `/user/profile`, `/user/privacy`, `/user/current_credits`, `/user/stat`, etc.
- Model Providers (store local/cloud model access configurations)
  - `GET /providers`, `POST /provider`, `PUT /provider/{id}`, `DELETE /provider/{id}`
  - `POST /provider/prefer`: Set a preferred provider (frontend/backend will prioritize it)
- Config Center (store secrets/params required by tools/capabilities)
  - `GET /configs`, `POST /configs`, `PUT /configs/{id}`, `DELETE /configs/{id}`, `GET /config/info`
- Chat & Data
  - History, snapshots, sharing, etc. in `app/domains/chat/api/`, all persisted to local DB
- MCP Management (import local/remote MCP servers)
  - `GET /mcps`, `POST /mcp/install`, `POST /mcp/import/{Local|Remote}`, etc.

Note: All the above data is stored in the local PostgreSQL volume in Docker (see “Data Persistence” below). If you configure external models or remote MCP, requests go to the third-party services you specify.

---

### Quick Start (Docker)

#### Prerequisites

- **Docker Desktop**: Installed and running
- **Python**: 3.12.* (3.12.0 or later recommended)
- **Node.js**: >=18.0.0 <23.0.0

#### Hosting Configuration for Triggers

**Important**: If you plan to use **app triggers** (incoming webhooks), you must host this server with a **publicly accessible domain**. App triggers require external services to reach your server via HTTPS callback URLs.

- For local development, you can use tools like `ngrok` to expose your local server
- For production, deploy with a proper domain and SSL certificate

#### Setup Steps

1. Start services

```bash
cd server
# Copy .env.example to .env(or create .env according to .env.example)
cp .env.example .env
# Environment variables from .env are automatically passed to Docker images
docker-compose up --build -d
```

**Notes:**

- Database migrations are automatically run by Alembic on container startup
- All environment variables defined in `.env` are passed to the Docker images
- The PostgreSQL password defaults to `123456`. Set `POSTGRES_PASSWORD` in
  `server/.env` or in your shell before the first `docker compose up` to use
  your own; Compose passes it to the database and to the API and Celery
  containers. URL-encode special characters. PostgreSQL applies it only when
  the `server_postgres_data` volume is first created, so to change it later
  run `ALTER USER postgres PASSWORD '...'` in the database (or recreate the
  volume, which deletes the data)

2. Start Frontend (Local Mode)

- In the project root directory, create or modify `.env.development` to enable local mode and point to the local backend:

```bash
VITE_BASE_URL=/api
VITE_USE_LOCAL_PROXY=true
VITE_PROXY_URL=http://localhost:3001
```

- Start the frontend application:

```bash
npm install
npm run dev
```

### Open API docs

- `http://localhost:3001/docs` (Swagger UI)

### Ports

- API: Host `127.0.0.1:3001` → Container `5678`
- PostgreSQL: Host `127.0.0.1:5432` → Container `5432`
- Redis: Host `127.0.0.1:6379` → Container `6379`

The API, PostgreSQL and Redis are published on `127.0.0.1` only, so other
machines on your network cannot reach them. The API holds your model provider
keys and offers a password-free local sign-in (`/api/v1/user/auto-login`), so
keep it on loopback. To reach it from another machine anyway, set
`NORTHGTM_API_BIND=0.0.0.0` and put it behind a firewall or VPN.

### Token-signing secret

The server signs login tokens with `secret_key` in `server/.env`. The example
file ships `change-me`, which is not safe. Set your own before the first start:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

`start_server.sh` replaces a missing, example or short value with a generated
one. With Docker Compose, set it yourself; the server logs an
"Insecure configuration" error at startup while the value is weak. Changing
the secret signs everyone out.

### Data Persistence

- DB data is stored in Docker volume `server_postgres_data` at `/var/lib/postgresql/data` inside the container
- Database migrations run automatically on container startup (see `start.sh` → `alembic upgrade head`)

### Common Commands

```bash
# List running containers
docker ps

# Stop/Start API container (keep DB)
docker stop northgtm_api
docker start northgtm_api

# Stop/Start all (API + DB)
docker compose stop
docker compose start

# View logs
docker logs -f northgtm_api | cat
docker logs -f northgtm_postgres | cat
```

---

### Developer Mode (Optional)

You can run the API locally with hot-reload while keeping the database in Docker:

```bash
# Stop API in container, keep DB
docker stop northgtm_api

# Initialize database (first-time or when DB schema changes)
cd server
uv run alembic upgrade head

# Run locally (provide DB connection string; use your POSTGRES_PASSWORD if set)
export database_url=postgresql://postgres:${POSTGRES_PASSWORD:-123456}@localhost:5432/northgtm
uv run uvicorn main:api --reload --port 3001 --host 127.0.0.1
```

---

### Running Tests

The test dependencies are in the `dev` extra:

```bash
cd server
uv sync --extra dev
uv run pytest
```

### Others

- API docs: `http://localhost:3001/docs`
- Runtime logs: `/app/runtime/log/app.log` in the container
- i18n (for developers)

```bash
uv run pybabel extract -F babel.cfg -o messages.pot .
uv run pybabel init -i messages.pot -d lang -l zh_CN
uv run pybabel compile -d lang -l zh_CN
```

For a fully offline environment, only use local models and local MCP servers, and avoid configuring any external Providers or remote MCP addresses.
