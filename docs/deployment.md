# Deployment

How to build TaskManager and run it: as a jar or a systemd service, as a container image, or in kind. The settings
are in [configuration.md](configuration.md).

## Build the jar

The Maven build runs `npm install` and `npm run build`. Vite writes the UI into `src/main/resources/static/`, and
Spring Boot serves it at `/`.

```bash
./mvnw clean package                 # or add -DskipTests
java -jar target/taskmanager-1.2.0.jar
```

With no `SPRING_DATASOURCE_*` set, the jar uses an H2 file ([configuration](configuration.md#database)).

### As a systemd service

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
sudo systemctl daemon-reload && sudo systemctl enable --now taskmanager
```

### The UI on its own (optional)

The single jar is the recommended setup. To host the UI elsewhere, for example on nginx or a CDN, build it with
`cd frontend && npm ci && npm run build` (output in `../src/main/resources/static`). The UI calls the relative path
`/api`, so reverse-proxy that to the backend:

```nginx
location /api/ { proxy_pass http://localhost:8080; }
location /      { root /var/www/taskmanager; try_files $uri /index.html; }
```

## Container image

The `Dockerfile` builds the UI and the jar into one image that serves both on port 8080. It uses PostgreSQL when the
`SPRING_DATASOURCE_*` variables are set, and otherwise an H2 file at `/data/tododb`.

```bash
docker build -t taskmanager:1.2.0 .
make compose-up                  # → http://localhost:8080 on TaskManager's PGaas database (host network, port-forward)
make compose-down                # stop it, and the port-forward if compose-up started it
docker compose up -d --build     # without PGaas settings: H2 file in the taskmanager-data volume
```

`make compose-up` passes the PGaas settings from your shell; they are never written to a file. The image build
doesn't run the tests. Run `./mvnw test` in CI.

## Kubernetes requirements

| | |
|---|---|
| **Port** | `8080` (`SERVER_PORT`) |
| **Probes** | Liveness `GET /actuator/health/liveness`, readiness `GET /actuator/health/readiness` |
| **User** | UID/GID `10001`, so `runAsNonRoot: true` works. With `readOnlyRootFilesystem: true`, mount an `emptyDir` at `/tmp` |
| **Database** | PostgreSQL settings from a Secret (in `deploy/`: `taskmanager-db`, written by pgaas-agent). No volume needed |
| **Replicas** | Any number with PostgreSQL (`deploy/` runs 2, with rolling updates). With H2: **only 1**, the `Recreate` strategy, and a PersistentVolumeClaim at `/data` (`fsGroup: 10001`) |
| **Memory** | The JVM sizes its heap to 75 % of the memory limit, so set one |

## kind

`deploy/` runs TaskManager in a local [kind](https://kind.sigs.k8s.io/) cluster (`KIND_CLUSTER`, default `learn`),
on a PostgreSQL database from PGaas. See [database.md](database.md) for the setup and the flow.

| Command | Does |
|---|---|
| `make pgaas-token` | Once: store the PGaas app token (it isn't shown) |
| `make deploy` | Build the image → load it into kind → apply → wait for the agent and the app |
| `make port-forward` | Serve TaskManager at http://localhost:8104 |
| `make status` | Show pods, services, and which database was delivered |
| `make undeploy` | Delete the `taskmanager` namespace. The database stays in PGaas |

`make deploy` needs PGaas running in the same cluster, and the `pgaas-agent` image (`make agent-image` in the PGaas
repo). If the app doesn't start, run `kubectl -n taskmanager logs deploy/taskmanager-pgaas-agent` to see why.

| File | Creates |
|---|---|
| `deploy/00-namespace.yaml` | The `taskmanager` namespace |
| `deploy/20-app.yaml` | Service `taskmanager`, and a Deployment with 2 replicas reading the Secret `taskmanager-db` |
| `deploy/30-pgaas-agent.yaml` | pgaas-agent: its ServiceAccount, a Role that may write only `taskmanager-db`, its Service (the registry address) and Deployment |

**Moving from 1.1.0:** the H2 volume `taskmanager-data` and the Secret `taskmanager-secrets` are no longer used, and
`kubectl apply` doesn't delete them. Tasks in the H2 file aren't copied to PostgreSQL. Once you no longer need them,
run `kubectl -n taskmanager delete pvc taskmanager-data secret taskmanager-secrets`.

*See also:* [configuration.md](configuration.md) · [database.md](database.md)
