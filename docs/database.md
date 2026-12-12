# TaskManager's database: PostgreSQL from PGaas

In `deploy/`, TaskManager does not run its own database. It gets a PostgreSQL database,
`taskmanager-dev-host-request-db`, from [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas) through
**pgaas-agent**, which runs next to it in the `product-dev` namespace. Runs on your machine (`run.sh`,
`run-dev.sh`, `make compose-up`) use the **same database** through a port-forward: see
[On your machine](#on-your-machine). `TASKMANAGER_DB=h2` switches to a local H2 file for offline work.

The full design, for any app, is in PGaas's
[docs/database-setup.md](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/docs/database-setup.md).

## pgaas-agent as a sidecar

pgaas-agent runs **in TaskManager's pod**, as a native sidecar (an init container with `restartPolicy: Always`), not as a
Deployment of its own. It starts first; on the very first start TaskManager waits for the Secret `taskmanager-db` that the agent
writes once PGaas delivers. Every TaskManager pod has its own agent; any of them can receive the delivery, and the
credentials stay the same when an agent asks again.

- **Only the agent has a Kubernetes token.** The pod runs as the ServiceAccount `taskmanager-pgaas-agent` with
  `automountServiceAccountToken: false`; the projected volume `agent-sa` (token, CA, namespace) is mounted into the
  agent container alone.
- **The registry address did not change.** The Service `taskmanager-pgaas-agent` selects the TaskManager pods and forwards its port
  8080 to the sidecar's port 9080 (not 8080: the agent shares the pod's network with the app), so
  `http://taskmanager-pgaas-agent.product-dev.svc.cluster.local:8080` still works.
- **The Service also routes to pods that are not Ready yet** (`publishNotReadyAddresses`). A pod is Ready only when
  the app is, and the app needs the Secret first: without this a first install could never receive the delivery.
- Logs: `kubectl -n product-dev logs deploy/taskmanager -c pgaas-agent`.

## Setting it up (once)

```mermaid
flowchart TD
    A["PGaas repo: registry/databases.json lists<br/>taskmanager / dev → taskmanager-pgaas-agent"] --> B["PGaas admin: Registry →<br/>issue token for taskmanager/dev"]
    B --> C["make pgaas-token<br/>(stores it in Secret taskmanager-pgaas-token,<br/>not echoed)"]
    C --> D["make deploy"]
    D --> E["deploy/base/pgaas-agent.yaml<br/>ServiceAccount + Role + Service"]
    D --> F["deploy/base/app.yaml<br/>TaskManager pods, each with<br/>a pgaas-agent sidecar"]
    E --> G(["Agent fetches the database<br/>and writes Secret taskmanager-db"])
    F --> H["Pods wait for taskmanager-db"]
    G --> I(["Pods start on PostgreSQL ✓"])
    H --> I
```

## What happens on `make deploy`

```mermaid
sequenceDiagram
    autonumber
    participant M as make deploy
    participant Agent as taskmanager-pgaas-agent
    participant PGaas
    participant S as Secret taskmanager-db
    participant App as TaskManager pods (×2)
    participant PG as PostgreSQL

    M->>Agent: apply base/pgaas-agent.yaml
    M->>App: apply base/app.yaml
    Note over App: CreateContainerConfigError:<br/>waiting for taskmanager-db
    Agent->>PGaas: POST /api/v1/databases/taskmanager/dev (token)
    PGaas-->>Agent: 202
    PGaas->>PG: create taskmanager-dev-host-request-db + its login
    PGaas->>Agent: signed credentials
    Agent->>Agent: check signature and timestamp
    Agent->>S: write SPRING_DATASOURCE_URL / _USERNAME / _PASSWORD
    S-->>App: envFrom → containers start
    App->>PG: Hibernate creates table todos (first start)
    M-->>M: rollout complete → make port-forward
```

In kind this takes about a second once PGaas is up. If the app pods keep waiting, the agent's log says why:

```bash
kubectl -n product-dev logs deploy/taskmanager -c pgaas-agent
make status        # shows "database: taskmanager-dev-host-request-db" once delivered
```

| Agent log says | Do this |
|---|---|
| `PGaas answered 403 … not in registry` | the registry entry is not merged yet, or PGaas has not read it (PGaas → Registry → **sync now**) |
| `PGaas answered 401` | wrong or revoked token: get a new one from a PGaas admin, then `make pgaas-token` |
| `PGaas unreachable` | PGaas is not running in the cluster; it retries by itself |

## On your machine

PGaas sends credentials only to the agent inside the cluster, so your machine does not ask PGaas itself. It
borrows what the agent already received:

```mermaid
flowchart LR
    subgraph laptop["your machine"]
        R["./run.sh · ./run-dev.sh<br/>make compose-up"] --> S["scripts/pgaas-db.sh"]
        S -- "SPRING_DATASOURCE_*<br/>(in memory only)" --> APP["TaskManager<br/>localhost:8080"]
        PF["kubectl port-forward<br/>localhost:15432"]
    end
    subgraph kind["kind cluster"]
        SEC[/"Secret taskmanager-db<br/>(written by pgaas-agent)"/]
        PG[("PGaas PostgreSQL<br/>taskmanager-dev-host-request-db")]
    end
    S -- "1 · kubectl get secret" --> SEC
    S -- "2 · start or reuse" --> PF
    APP -- "3 · SQL" --> PF --> PG
```

- **Same data as the kind deployment.** It is the `dev` database; tasks you create locally appear in the
  cluster's TaskManager and the other way round. Schema changes from local code (`ddl-auto: update`) apply
  to it too.
- **Nothing to copy.** The password is read from the Secret into the process environment; it is not printed
  or saved in any project file. (With `make compose-up`, Docker keeps it in the container's settings, as it
  does for any environment variable.) If PGaas's `make db-port-forward` is already running on 15432, it is reused.
- **Prerequisites:** `kubectl` pointing at the kind cluster, and TaskManager deployed there once. If the Secret
  is missing, the scripts say so and stop.
- **Offline or no cluster:** `TASKMANAGER_DB=h2 ./run.sh` (or `./run-dev.sh`) uses `./data/tododb`. Tests also
  use H2, so `./mvnw test` needs no cluster.

## Before and after

| | H2 (1.1.0) | PostgreSQL from PGaas |
|---|---|---|
| Replicas | 1, `Recreate` (H2 locks its file) | **2**, rolling updates without downtime |
| Storage | a 1 Gi volume in this namespace | managed centrally by PGaas |
| Password | generated by `make secrets`, fixed in the H2 file | generated by PGaas, delivered signed, never in Git or the terminal |
| Who can see it | anyone with access to the volume | only TaskManager's own login (others' `CONNECT` is revoked); monitored in PGaas |
| Clean up / reset | delete the volume | PGaas → Managed databases → **wipe** or **delete** |
| App code | none | none: only the PostgreSQL driver in `pom.xml` |

## Benefits for TaskManager

- **No database to run or back up here.** The namespace holds only the app and a 30 MB agent.
- **The same database everywhere.** Local runs, Docker and the cluster all use PostgreSQL from PGaas, so
  there are no "works on H2, fails on PostgreSQL" surprises.
- **Scales out.** The shared database is what lets TaskManager run more than one pod.
- **No secrets to handle.** Nobody types or copies the database password; `make pgaas-token` is the only
  manual step, and it does not echo the token.
- **Restarts are safe.** The credentials are in a Secret, so new pods and rollouts just work. If the agent
  restarts, PGaas sends the same credentials again.
- **Least privilege.** The agent may write only the `taskmanager-db` Secret; TaskManager's login can reach only
  its own database.
