# Getting started

How to run TaskManager on your machine: as a jar, with hot reload, or offline. To run it in Kubernetes, see
[deployment.md](deployment.md#kind).

## Prerequisites

- **Java 21+** (a JDK). The Maven wrapper (`./mvnw`) downloads Maven, and the build downloads its own Node.js.
- **Node.js 20+** and npm, only for UI development with hot reload.
- For the PGaas database: `kubectl` pointing at the kind cluster, with TaskManager deployed there once
  (`make deploy`). Otherwise, use `TASKMANAGER_DB=h2`.

## Which database?

| You run | Database |
|---|---|
| `./run.sh`, `./run-dev.sh` | **TaskManager's PGaas database**, the same one the kind install uses. `scripts/pgaas-db.sh` reads the Secret `taskmanager-db` from the cluster and port-forwards PGaas's PostgreSQL to `localhost:15432`. The password is never printed or written to a file |
| `TASKMANAGER_DB=h2 ./run.sh` | A local H2 file, `./data/tododb`, for working offline |

More options are in [configuration.md](configuration.md#database).

## Run the jar

```bash
./run.sh                         # builds target/taskmanager-<version>.jar if needed; PGaas database
TASKMANAGER_DB=h2 ./run.sh       # local H2 file
```

| URL | What |
|---|---|
| http://localhost:8080/ | The UI |
| http://localhost:8080/api/todos | The REST API |
| http://localhost:8080/swagger-ui.html | API docs |
| http://localhost:8080/actuator/health | Health check |

## Hot reload

`./run-dev.sh` starts the backend on `:8080` with the **`dev` profile**, and the Vite dev server on `:5173`, which
proxies `/api` to the backend. Open http://localhost:5173.

```bash
./run-dev.sh                       # PGaas database
TASKMANAGER_DB=h2 ./run-dev.sh     # local H2 file
```

Or run the two parts in separate terminals:

```bash
source scripts/pgaas-db.sh && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev   # terminal 1
cd frontend && npm install && npm run dev                                           # terminal 2
```

## Tools in the dev profile

The `dev` profile (`application-dev.yaml`) turns on local tools that are **off** by default. **Never use it on a
public server**: it exposes `/actuator/env`, `/actuator/heapdump` and, with H2, the H2 console.

| Tool | Where |
|---|---|
| H2 console (local H2 only) | http://localhost:8080/h2-console. JDBC URL `jdbc:h2:file:./data/tododb`, user `sa`, password `password` |
| All actuator endpoints | http://localhost:8080/actuator (env, beans, metrics, …) |
| Health with details | http://localhost:8080/actuator/health |
| SQL logging | In the console |

*Next:* [features.md](features.md) · [deployment.md](deployment.md)
