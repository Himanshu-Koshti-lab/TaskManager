# Deployment

How to build TaskManager and run it: as a jar or a systemd service, as a container image, or in kind. The settings
are in [configuration.md](configuration.md).

## Build the jar

The Maven build runs `npm install` and `npm run build`. Vite writes the UI into `src/main/resources/static/`, and
Spring Boot serves it at `/`.

```bash
./mvnw clean package                 # or add -DskipTests
java -jar target/taskmanager-1.4.0.jar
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
ExecStart=/usr/bin/java -jar /opt/taskmanager/taskmanager-1.4.0.jar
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
docker build -t taskmanager:1.4.0 .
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
| **Memory** | The JVM sizes its heap to 60 % of the memory limit, so set one (512 Mi here). The image also uses the serial GC, the C1 compiler only and 512 KiB thread stacks (`JAVA_TOOL_OPTIONS` in the `Dockerfile`): about 250–350 MiB in use |

## kind

`deploy/` runs TaskManager in a local [kind](https://kind.sigs.k8s.io/) cluster (`KIND_CLUSTER`, default `learn`),
on a PostgreSQL database from PGaas. It goes into the namespace `product-<env>`, shared with the other product apps,
and gets its database from the PGaas in `infra-<env>`. `ENV` picks the environment, default `dev` (`make deploy ENV=dev`). See [database.md](database.md) for the setup and the flow.

| Command | Does |
|---|---|
| `make pgaas-token` | Once: store the PGaas app token (it isn't shown) |
| `make deploy` | Build the image → load it into kind → apply → wait for the agent and the app |
| `make port-forward` | Serve TaskManager at http://localhost:8104 |
| `make status` | Show pods, services, and which database was delivered |
| `make undeploy` | Delete TaskManager and its Secrets. The shared namespace and the database in PGaas stay |

`make deploy` needs PGaas running in the same cluster, and the `pgaas-agent` image (`make agent-image` in the PGaas
repo). If the app doesn't start, run `kubectl -n product-dev logs deploy/taskmanager-pgaas-agent` to see why.

| File | Creates |
|---|---|
| `deploy/base/` | What runs in every environment, without a namespace ([Kustomize](https://kubectl.docs.kubernetes.io/references/kustomize/), built into `kubectl`) |
| `deploy/overlays/<env>/` | `dev`, `qa`, `prod`: the namespace `product-<env>` (labels `group: product`, `env: <env>`), and the PGaas of that environment (`infra-<env>`) for pgaas-agent; one replica in qa. Each overlay's `namespace.yaml` also holds the namespace's shared objects, identical in every repo of the group: the NetworkPolicy `allow-same-environment` (only pods of namespaces with the same `env` label may connect, so dev never reaches qa or prod), a ResourceQuota and container defaults (LimitRange). `make port-forward` serves dev on 8104, qa on 8204, prod on 8304 |
| `deploy/base/app.yaml` | Service `taskmanager`, and a Deployment with 2 replicas (1 in dev and qa, by the overlay) reading the Secret `taskmanager-db` |
| `deploy/base/pgaas-agent.yaml` | pgaas-agent: its ServiceAccount, a Role that may write only `taskmanager-db`, its Service (the registry address) and Deployment |

**Moving from the `taskmanager` namespace:** up to 1.2.0 TaskManager ran in its own namespace. In `product-dev` it
starts fresh, with an empty database from the PGaas in `infra-dev`. Remove the old one with
`kubectl delete namespace taskmanager`.

**Moving from 1.1.0:** the H2 volume `taskmanager-data` and the Secret `taskmanager-secrets` are no longer used, and
`kubectl apply` doesn't delete them. Tasks in the H2 file aren't copied to PostgreSQL. Once you no longer need them,
run `kubectl -n taskmanager delete pvc taskmanager-data secret taskmanager-secrets`.

*See also:* [configuration.md](configuration.md) · [database.md](database.md)

## Monitoring

The monitoring stack (monitoring-infrastructure, one instance in `infra-dev`) reads `/actuator/prometheus` on port 8080 in every
environment: the pod template's `prometheus.io/*` annotations opt in, and each namespace's NetworkPolicy
`allow-monitoring` lets only that Prometheus in. The endpoint needs no login and holds counters and timings only.
Logs (stdout) and container CPU/memory are collected without any setting. In Grafana: dashboard *Kubernetes
apps*, app `taskmanager`.
