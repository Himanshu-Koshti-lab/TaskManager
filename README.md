# TaskManager

A full-stack **task manager** built with **React 19 + Vite** on the frontend and **Spring Boot 4 (Java 21)** on the backend, with a terminal-style UI that matches [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas).

Tasks are stored in **PostgreSQL from [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas)**, both in Kubernetes and on your machine, with no database to run and no password to handle ([how](docs/database.md)). Working offline, `TASKMANAGER_DB=h2` keeps tasks in a local H2 file instead.

The project was called **Todo Application** before. The REST API (`/api/todos`) and the local H2 file (`tododb`) keep their original names, so existing clients and data keep working.
The React app is compiled into the Spring Boot jar, so production is a **single executable jar** that serves both the UI and the REST API on one port.

![TaskManager dashboard](docs/screenshots/dashboard.png)

## Features

- Create, edit, and delete tasks with an optional description
- Mark tasks done / pending with a checkbox
- Live stats: total, pending, and done counts
- Filter by **All / Pending / Done** and search by title (case-insensitive)
- Clear all completed tasks in one click
- Deletes are confirmed in an in-app modal (keyboard accessible, with Escape to cancel) instead of a browser `confirm()` popup
- REST API documented with **Swagger UI** (OpenAPI 3)
- Health and metrics via **Spring Boot Actuator**
- Terminal-style UI: monospace, boxed panes with titles in the border, a powerline status bar, faint scanlines and glow
- Keyboard shortcuts: `n` focuses the new-task title, `/` focuses search, `Esc` clears search or cancels an edit
- Responsive layout: below 900px the panes stack

## Screenshots

| Desktop | Mobile |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Mobile](docs/screenshots/mobile.png) |

**Delete confirmation:**

![Delete confirmation modal](docs/screenshots/delete-modal.png)

**API docs (Swagger UI):**

![Swagger UI](docs/screenshots/swagger-ui.png)

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, Vite 8, plain CSS (terminal theme) |
| Backend  | Spring Boot 4.2, Spring Web MVC, Spring Data JPA (Hibernate 7) |
| Database | **PostgreSQL from [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas)**: delivered by pgaas-agent in Kubernetes, and used through a port-forward on your machine. H2 file (`./data/tododb`) for offline work and tests |
| Docs     | springdoc-openapi 3 (Swagger UI) |
| Build    | Maven (wrapper included) + `frontend-maven-plugin` (downloads Node 22 automatically) |

## Project structure

```
.
├── frontend/                  # React + Vite app
│   ├── src/App.jsx            # Dashboard UI
│   ├── src/ConfirmModal.jsx   # Delete confirmation dialog
│   └── vite.config.js         # Builds into ../src/main/resources/static, proxies /api in dev
├── src/main/java/com/example/demo/
│   ├── Controller.java        # REST endpoints under /api
│   ├── Todo.java              # JPA entity
│   ├── TodoRepository.java
│   └── TodoService.java
├── src/main/resources/
│   ├── application.yaml       # Production-safe defaults
│   └── application-dev.yaml   # Dev profile: H2 console, all actuator endpoints, SQL logging
├── pom.xml                    # Builds frontend + backend into one jar
├── run.sh                     # Build (if needed) and run the production jar
└── run-dev.sh                 # Backend + Vite dev server with hot reload
```

## Prerequisites

- **Java 21+** (JDK). Spring Boot 4 needs at least Java 17; this project targets 21.
- Nothing else for a production build: the Maven wrapper (`./mvnw`) downloads Maven, and the build downloads its own Node.js.
- For frontend development only: **Node.js 20+** and npm.

## Running in development

Runs the backend on `:8080` with the **`dev` profile**, and the Vite dev server on `:5173` with hot reload. Vite proxies `/api` to the backend.

**The database is TaskManager's PGaas database**, the same one the kind deployment uses. `scripts/pgaas-db.sh` reads the Secret `taskmanager-db` from the cluster, opens a port-forward to PGaas's PostgreSQL on `localhost:15432` (or reuses one), and passes the settings to the app without printing the password or saving it in a file. You need `kubectl` pointing at the kind cluster, and TaskManager deployed there once (`make deploy`, see [Kubernetes (kind)](#kubernetes-kind)).

```bash
./run-dev.sh                       # PGaas database
TASKMANAGER_DB=h2 ./run-dev.sh     # offline: local H2 file ./data/tododb
```

Or in two terminals:

```bash
# Terminal 1 – backend (dev profile), with the PGaas database settings
source scripts/pgaas-db.sh
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev

# Terminal 2 – frontend
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

The `dev` profile (`application-dev.yaml`) turns on local tools that are **off** by default:

| Tool | URL (dev profile only) |
|------|------------------------|
| H2 console (local H2 only) | http://localhost:8080/h2-console (JDBC URL `jdbc:h2:file:./data/tododb`, user `sa`, password `password`) |
| All actuator endpoints | http://localhost:8080/actuator (env, beans, metrics, ...) |
| Health with details | http://localhost:8080/actuator/health |
| SQL logging | in the console |

## Running in production

In production the frontend and backend ship together as **one jar**. The Maven build runs `npm install` and `npm run build`; Vite writes the static files into `src/main/resources/static/`, and Spring Boot serves them at `/`.

### 1. Build

```bash
./mvnw clean package
# or skip tests:
./mvnw clean package -DskipTests
```

This produces `target/taskmanager-1.2.0.jar`, which contains the backend **and** the built frontend.

### 2. Run

```bash
./run.sh                           # builds the jar if needed; PGaas database (as in development)
TASKMANAGER_DB=h2 ./run.sh         # local H2 file instead
java -jar target/taskmanager-1.2.0.jar   # uses whatever SPRING_DATASOURCE_* says; H2 if nothing is set
```

| URL | What |
|-----|------|
| http://localhost:8080/ | Frontend (React app) |
| http://localhost:8080/api/todos | REST API |
| http://localhost:8080/swagger-ui.html | API docs |
| http://localhost:8080/actuator/health | Health check |

### 3. Production configuration

The defaults in `application.yaml` are already safe for production:

| Setting | Default |
|---------|---------|
| Database | Without settings, a file-based H2 database at `./data/tododb` (relative to the directory you start the jar from), good for a single server or a trial. **For production, use PostgreSQL** (below). Either way, tables are created on first start (`ddl-auto: update`) and data persists across restarts. |
| Actuator | Only `/actuator/health` and `/actuator/info` are exposed. Health shows `UP`/`DOWN` without details. |
| H2 console | Disabled |
| SQL logging | Off |

Override any setting at startup with environment variables or command-line flags. You don't need to rebuild.

**PostgreSQL (recommended).** The driver is included. Point TaskManager at an empty database whose login may create tables:

```bash
export SPRING_DATASOURCE_URL=jdbc:postgresql://db.example.com:5432/taskmanager
export SPRING_DATASOURCE_USERNAME=taskmanager
export SPRING_DATASOURCE_PASSWORD='…'
export SPRING_DATASOURCE_DRIVER_CLASS_NAME=org.postgresql.Driver
java -jar target/taskmanager-1.2.0.jar
```

In Kubernetes you don't set these yourself: pgaas-agent puts them in the Secret `taskmanager-db` (see [Kubernetes (kind)](#kubernetes-kind)). Back up the database with your PostgreSQL tools; with PGaas it is managed centrally.

**H2 file (single server, no database server).** To keep the file somewhere else, or set its password:

```bash
java -jar target/taskmanager-1.2.0.jar \
  --server.port=8080 \
  --spring.datasource.url=jdbc:h2:file:/var/lib/taskmanager/tododb \
  --spring.datasource.password='change-me'
```

> **Notes**
> - **With H2, back up the `data/` directory.** It holds the whole database (`tododb.mv.db`). H2 allows only one running instance per file.
> - **The H2 password is fixed when the file is created.** The default is `password`. To use a different one, set `SPRING_DATASOURCE_PASSWORD` on the **first** start. After that, change it with H2's `ALTER USER`.
> - **Another database:** add its JDBC driver to `pom.xml` and set the same four `SPRING_DATASOURCE_*` variables.
> - **Never enable the `dev` profile on a public server.** It exposes `/actuator/env`, `/actuator/heapdump` and, with H2, the H2 console.

### 4. Run as a service (optional, Linux/systemd)

```ini
# /etc/systemd/system/taskmanager.service
[Unit]
Description=TaskManager
After=network.target

[Service]
User=taskmanager
WorkingDirectory=/opt/taskmanager
# SPRING_DATASOURCE_URL, _USERNAME, _PASSWORD and _DRIVER_CLASS_NAME for PostgreSQL (readable only by root)
EnvironmentFile=/etc/taskmanager/database.env
ExecStart=/usr/bin/java -jar /opt/taskmanager/taskmanager-1.2.0.jar
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now taskmanager
```

### Deploying the frontend separately (optional)

The recommended setup is the single jar. To host the frontend on its own (for example on Nginx or a CDN):

```bash
cd frontend
npm ci
npm run build        # output goes to ../src/main/resources/static
```

Serve that folder, and reverse-proxy `/api` to the backend, because the frontend calls the relative path `/api`. Example Nginx config:

```nginx
location /api/ { proxy_pass http://localhost:8080; }
location /      { root /var/www/taskmanager; try_files $uri /index.html; }
```

## Container image

The `Dockerfile` builds the UI and the jar into one image that serves both on port 8080. It runs the same production defaults as the jar: PostgreSQL when the `SPRING_DATASOURCE_*` variables are set (as in `deploy/`), otherwise an H2 file at `/data/tododb`. `make compose-up` passes the PGaas settings from your shell (they are not written to a file).

```bash
docker build -t taskmanager:1.2.0 .
make compose-up      # → http://localhost:8080, on TaskManager's PGaas database (host network, port-forward)
make compose-down    # stop it, and the port-forward if compose-up started it
docker compose up -d --build     # without PGaas settings: H2 file in the taskmanager-data volume
```

Settings are the same environment variables as in [Production configuration](#3-production-configuration). Tests are not run during the image build; run `./mvnw test` in CI.

What a Kubernetes deployment needs from the image:

| | |
|---|---|
| Port | `8080` (`SERVER_PORT`) |
| Probes | liveness `GET /actuator/health/liveness`, readiness `GET /actuator/health/readiness` |
| User | UID/GID `10001`, so `runAsNonRoot: true` works. With `readOnlyRootFilesystem: true`, mount an `emptyDir` at `/tmp` |
| Database | PostgreSQL: `SPRING_DATASOURCE_URL`, `_USERNAME`, `_PASSWORD` from a Secret (in `deploy/`, `taskmanager-db`, written by pgaas-agent) and `SPRING_DATASOURCE_DRIVER_CLASS_NAME=org.postgresql.Driver`. No volume needed |
| Replicas | any number with PostgreSQL (`deploy/` runs 2, with rolling updates). Only if you keep H2: **1** replica with the `Recreate` strategy and a PersistentVolumeClaim at `/data` (`fsGroup: 10001`), because H2 locks its file |
| Memory | the JVM sizes its heap to 75% of the container memory limit, so set a memory limit |

## Kubernetes (kind)

`deploy/` holds plain Kubernetes manifests that run TaskManager in a local [kind](https://kind.sigs.k8s.io/) cluster (default name `learn`, see `KIND_CLUSTER` in the `Makefile`). There, TaskManager uses a **PostgreSQL database from [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas)** instead of H2, so it runs 2 replicas.

How it gets the database (flow charts, troubleshooting and benefits: [docs/database.md](docs/database.md)):

1. PGaas's [`registry/databases.json`](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/registry/databases.json) lists `taskmanager/dev`, with the address of the agent below.
2. A PGaas admin issues the app token (PGaas → **Registry** → **issue token**). Store it once with `make pgaas-token`; it asks for the token and does not echo it.
3. [pgaas-agent](https://github.com/Himanshu-Koshti-lab/PGaas/tree/main/agent) asks PGaas for the database. PGaas creates `taskmanager-dev-host-request-db` and sends the credentials to the agent, which checks their signature and writes them to the Secret `taskmanager-db`.
4. TaskManager's pods read that Secret (`SPRING_DATASOURCE_URL`, `_USERNAME`, `_PASSWORD`). They wait until it exists, then start. Tables are created on first start (`ddl-auto: update`).

```bash
make pgaas-token     # once: the app token from a PGaas admin
make deploy          # build image → kind load → kubectl apply → wait for the agent and the app
make port-forward    # → http://localhost:8104
make status          # pods, services, and which database was delivered
make undeploy        # deletes the taskmanager namespace (the database stays in PGaas)
```

`make deploy` needs PGaas running in the same cluster and the `pgaas-agent` image, which `make agent-image` in the PGaas repo builds and loads into kind. If the app does not start, `kubectl -n taskmanager logs deploy/taskmanager-pgaas-agent` says why (for example, the token is wrong or the registry entry is not merged yet).

| File | What it creates |
|---|---|
| `deploy/00-namespace.yaml` | the `taskmanager` namespace |
| `deploy/20-app.yaml` | Service `taskmanager` and the Deployment: 2 replicas reading the Secret `taskmanager-db` |
| `deploy/30-pgaas-agent.yaml` | pgaas-agent: its ServiceAccount, a Role that may write only `taskmanager-db`, its Service (the registry address) and Deployment |

**Moving from 1.1.0:** the H2 volume `taskmanager-data` and the Secret `taskmanager-secrets` are no longer used, and `kubectl apply` does not delete them. Tasks in the H2 file are not copied to PostgreSQL. Once you no longer need them: `kubectl -n taskmanager delete pvc taskmanager-data secret taskmanager-secrets`.

## API reference

All endpoints are under `/api`. Full interactive docs are at `/swagger-ui.html`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/todos` | List all todos |
| GET    | `/api/todos/{id}` | Get a todo by ID |
| GET    | `/api/todos/status/{completed}` | Filter by status (`true` / `false`) |
| GET    | `/api/todos/search?title=…` | Search by title |
| GET    | `/api/todos/stats` | `{ total, completed, pending }` |
| POST   | `/api/todos` | Create `{ "title": "...", "description": "..." }` |
| PUT    | `/api/todos/{id}` | Update title, description, and completed |
| PATCH  | `/api/todos/{id}/toggle` | Toggle completed |
| DELETE | `/api/todos/{id}` | Delete a todo |
| DELETE | `/api/todos/completed` | Delete all completed todos |
| GET    | `/api/health` | Simple health check |

Example:

```bash
curl -X POST http://localhost:8080/api/todos \
  -H 'Content-Type: application/json' \
  -d '{"title":"Write README","description":"Add screenshots"}'
```
