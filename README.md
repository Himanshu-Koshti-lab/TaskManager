# Todo Application

A full-stack **Todo dashboard** built with **React 19 + Vite** on the frontend and **Spring Boot 3 (Java 21)** on the backend.
The React app is compiled into the Spring Boot jar, so production is a **single executable jar** that serves both the UI and the REST API on one port.

![Todo Dashboard](docs/screenshots/dashboard.png)

## Features

- Create, edit, and delete tasks with an optional description
- Mark tasks done / pending with a checkbox
- Live stats: total, pending, and done counts
- Filter by **All / Pending / Done** and search by title (case-insensitive)
- Clear all completed tasks in one click
- REST API documented with **Swagger UI** (OpenAPI 3)
- Health and metrics via **Spring Boot Actuator**
- Responsive layout for mobile

## Screenshots

| Desktop | Mobile |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Mobile](docs/screenshots/mobile.png) |

**API docs (Swagger UI):**

![Swagger UI](docs/screenshots/swagger-ui.png)

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, Vite 8, plain CSS |
| Backend  | Spring Boot 3.5, Spring Web, Spring Data JPA |
| Database | H2 (in-memory by default) |
| Docs     | springdoc-openapi (Swagger UI) |
| Build    | Maven (wrapper included) + `frontend-maven-plugin` (downloads Node 22 automatically) |

## Project structure

```
.
├── frontend/                  # React + Vite app
│   ├── src/App.jsx            # Dashboard UI
│   └── vite.config.js         # Builds into ../src/main/resources/static, proxies /api in dev
├── src/main/java/com/example/demo/
│   ├── Controller.java        # REST endpoints under /api
│   ├── Todo.java              # JPA entity
│   ├── TodoRepository.java
│   └── TodoService.java
├── src/main/resources/application.yaml
├── pom.xml                    # Builds frontend + backend into one jar
├── run.sh                     # Build (if needed) and run the production jar
└── run-dev.sh                 # Backend + Vite dev server with hot reload
```

## Prerequisites

- **Java 21+** (JDK)
- Nothing else for a production build: the Maven wrapper (`./mvnw`) downloads Maven, and the build downloads its own Node.js.
- For frontend development only: **Node.js 20+** and npm.

## Running in development

Runs the backend on `:8080` and the Vite dev server on `:5173` with hot reload. Vite proxies `/api` to the backend.

```bash
./run-dev.sh
```

Or in two terminals:

```bash
# Terminal 1 – backend
./mvnw spring-boot:run

# Terminal 2 – frontend
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Running in production

In production the frontend and backend ship together as **one jar**. The Maven build runs `npm install` and `npm run build`; Vite writes the static files into `src/main/resources/static/`, and Spring Boot serves them at `/`.

### 1. Build

```bash
./mvnw clean package
# or skip tests:
./mvnw clean package -DskipTests
```

This produces `target/demo-0.0.1-SNAPSHOT.jar`, which contains the backend **and** the built frontend.

### 2. Run

```bash
java -jar target/demo-0.0.1-SNAPSHOT.jar
# or
./run.sh        # builds the jar first if it doesn't exist
```

| URL | What |
|-----|------|
| http://localhost:8080/ | Frontend (React app) |
| http://localhost:8080/api/todos | REST API |
| http://localhost:8080/swagger-ui.html | API docs |
| http://localhost:8080/actuator/health | Health check |

### 3. Production configuration

The defaults in `application.yaml` are for development. Override them at startup with command-line flags or environment variables. You don't need to rebuild.

```bash
java -jar target/demo-0.0.1-SNAPSHOT.jar \
  --server.port=8080 \
  --spring.h2.console.enabled=false \
  --spring.jpa.show-sql=false \
  --management.endpoints.web.exposure.include=health,info \
  --management.endpoint.health.show-details=never
```

The same settings as environment variables (useful for Docker or systemd):

```bash
export SERVER_PORT=8080
export SPRING_H2_CONSOLE_ENABLED=false
export SPRING_JPA_SHOW_SQL=false
export MANAGEMENT_ENDPOINTS_WEB_EXPOSURE_INCLUDE=health,info
export MANAGEMENT_ENDPOINT_HEALTH_SHOW_DETAILS=never
java -jar target/demo-0.0.1-SNAPSHOT.jar
```

> **Important for production**
> - **Data is in-memory.** The default H2 URL is `jdbc:h2:mem:tododb` with `ddl-auto: create-drop`, so **every restart deletes all todos**. For persistent data, use a file-based H2 database (below) or add a real database driver such as PostgreSQL.
> - **Actuator exposes every endpoint by default** (`include: '*'`), including `/actuator/env` and `/actuator/heapdump`. Limit it as shown above.
> - **The H2 console** (`/h2-console`) is enabled by default. Turn it off in production.

**Persistent storage with file-based H2** (no extra dependencies):

```bash
java -jar target/demo-0.0.1-SNAPSHOT.jar \
  --spring.datasource.url=jdbc:h2:file:./data/tododb \
  --spring.jpa.hibernate.ddl-auto=update
```

### 4. Run as a service (optional, Linux/systemd)

```ini
# /etc/systemd/system/todo.service
[Unit]
Description=Todo Application
After=network.target

[Service]
User=todo
WorkingDirectory=/opt/todo
ExecStart=/usr/bin/java -jar /opt/todo/demo-0.0.1-SNAPSHOT.jar \
  --spring.h2.console.enabled=false \
  --management.endpoints.web.exposure.include=health,info \
  --spring.datasource.url=jdbc:h2:file:/opt/todo/data/tododb \
  --spring.jpa.hibernate.ddl-auto=update
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now todo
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
location /      { root /var/www/todo; try_files $uri /index.html; }
```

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
