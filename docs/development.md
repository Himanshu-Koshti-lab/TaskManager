# Development

The stack, how the code is laid out, the tests, and how to cut a release. To run TaskManager, see
[getting-started.md](getting-started.md).

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, plain CSS (terminal theme) |
| Backend | Spring Boot 4.2, Spring Web MVC, Spring Data JPA (Hibernate 7) |
| Database | PostgreSQL from PGaas; an H2 file for offline work and the tests |
| API docs | springdoc-openapi 3 (Swagger UI) |
| Build | Maven (wrapper included) + `frontend-maven-plugin`, which downloads Node 22 |

## Project layout

```
.
├── frontend/                    React + Vite app
│   ├── src/App.jsx              the dashboard
│   ├── src/ConfirmModal.jsx     delete confirmation dialog
│   └── vite.config.js           builds into ../src/main/resources/static, proxies /api in dev
├── src/main/java/com/example/demo/
│   ├── Controller.java          REST endpoints under /api
│   ├── Todo.java                JPA entity
│   ├── TodoRepository.java
│   └── TodoService.java
├── src/main/resources/
│   ├── application.yaml         production-safe defaults
│   └── application-dev.yaml     dev profile: H2 console, all actuator endpoints, SQL logging
├── scripts/pgaas-db.sh          local runs: reads Secret taskmanager-db, port-forwards PGaas's PostgreSQL
├── deploy/, Dockerfile, Makefile, docker-compose.yml   container image and the kind install
├── pom.xml                      builds the UI and the backend into one jar
├── run.sh                       build (if needed) and run the jar
└── run-dev.sh                   backend + Vite dev server with hot reload
```

## Tests

```bash
./mvnw test
```

There is one test so far: it checks that the application context starts. Adding API tests is the obvious next step.

## Releasing

1. **Feature PR.** If the UI changed, retake the screenshots in `docs/screenshots/`.
2. **Version-bump PR.** Change the version in `pom.xml`, `frontend/package.json` and its lock file, `run.sh`,
   `Dockerfile`, `Makefile`, `deploy/base/app.yaml`, `application-dev.yaml` (a comment), and the jar names in
   `docs/configuration.md` and `docs/deployment.md`.
3. After the merge: `git tag -a vX.Y.Z -m "vX.Y.Z: <summary>"`, push the tag, `gh release create vX.Y.Z`, then `make deploy`.

The default branch is `master`.
