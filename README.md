# TaskManager

**A full-stack task manager:** React 19 + Vite on the front, Spring Boot 4 (Java 21) on the back, with a
terminal-style UI. The UI is compiled into the
jar, so one executable jar serves both the UI and the REST API on one port.

- Create, edit, complete and delete tasks. Filter by status and search by title.
- Tasks live in **PostgreSQL from PGaas**, in Kubernetes and on your machine, with no password to handle ([how](docs/database.md)).
  To work offline, `TASKMANAGER_DB=h2` keeps them in a local H2 file instead.
- REST API documented with Swagger UI, and health checks through Spring Boot Actuator.

![TaskManager dashboard](docs/screenshots/dashboard.png)

| On a phone | Delete confirmation |
|---|---|
| ![Mobile layout](docs/screenshots/mobile.png) | ![Delete confirmation modal](docs/screenshots/delete-modal.png) |

See all 4 screenshots on one page: [docs/screenshots.md](docs/screenshots.md).

## Run it

### On your machine

Needs Java 21+. For UI development you also need Node.js 20+.

```bash
TASKMANAGER_DB=h2 ./run.sh       # build the jar if needed, then run it with a local H2 file
```

Open **http://localhost:8080**. Without `TASKMANAGER_DB=h2`, it uses TaskManager's PGaas database. That needs
`kubectl` pointing at the kind cluster, with TaskManager deployed there once.

For hot reload, run `./run-dev.sh` and open http://localhost:5173.

### In Kubernetes (kind)

Needs PGaas running in the cluster, and an app token for `taskmanager/dev` issued by a PGaas admin.

```bash
make pgaas-token     # once: paste the PGaas app token (it isn't shown)
make deploy          # build → load into kind → apply → wait for the database and the app
make port-forward    # → http://localhost:8104
```

[Getting started](docs/getting-started.md) has the details, including the dev profile's tools.

## Documentation

| | |
|---|---|
| [Getting started](docs/getting-started.md) | Run locally, hot reload, offline mode, dev tools |
| [Features](docs/features.md) | What the UI does, keyboard shortcuts |
| [Database](docs/database.md) | How TaskManager gets its PostgreSQL database from PGaas |
| [Configuration](docs/configuration.md) | Database options and every setting |
| [Deployment](docs/deployment.md) | Jar, systemd, container image, Kubernetes, kind |
| [API](docs/api.md) | Every endpoint, and Swagger UI |
| [Development](docs/development.md) | Stack, code layout, tests, releasing |

All pages: **[docs/](docs/README.md)** · Running it with the other platforms: [platform-docs](https://github.com/Himanshu-Koshti-lab/platform-docs) ([how apps use the platforms, with charts](https://github.com/Himanshu-Koshti-lab/platform-docs/blob/main/docs/app-integration-flow.md))

The project used to be called **Todo Application**. The REST API (`/api/todos`) and the local H2 file (`tododb`) keep
their original names, so existing clients and data keep working.
