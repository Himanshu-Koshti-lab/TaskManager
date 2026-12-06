# Configuration

Every setting TaskManager reads, and how to choose its database. This is the **only** list of settings; the other
pages link here. Override any of them with an environment variable or a command-line flag, without rebuilding.

## Defaults

The defaults in `application.yaml` are safe for production:

| Setting | Default |
|---|---|
| Database | Without settings: an H2 file, `./data/tododb`, relative to where the jar starts. Fine for one server or a trial; **use PostgreSQL in production** |
| Tables | Created on first start (`ddl-auto: update`). Data persists across restarts |
| Actuator | Only `/actuator/health` and `/actuator/info`. Health shows `UP` or `DOWN`, without details |
| H2 console, SQL logging | Off |
| Port | `8080` (`SERVER_PORT`) |

The `dev` profile changes some of these for local work ([getting-started.md](getting-started.md#tools-in-the-dev-profile)).
**Never enable it on a public server.**

## Database

### PostgreSQL (recommended)

The driver is included. Point TaskManager at an empty database whose login may create tables:

| Env var | Example |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://db.example.com:5432/taskmanager` |
| `SPRING_DATASOURCE_USERNAME` | `taskmanager` |
| `SPRING_DATASOURCE_PASSWORD` | from a secret store |
| `SPRING_DATASOURCE_DRIVER_CLASS_NAME` | `org.postgresql.Driver` |

In Kubernetes you don't set these yourself: pgaas-agent writes them to the Secret `taskmanager-db`
([database.md](database.md)). Back up the database with your PostgreSQL tools. With PGaas, it is managed centrally.

### H2 file (one server, no database server)

```bash
java -jar target/taskmanager-1.4.0.jar \
  --spring.datasource.url=jdbc:h2:file:/var/lib/taskmanager/tododb \
  --spring.datasource.password='change-me'
```

- **Back up the `data/` directory.** It holds the whole database (`tododb.mv.db`).
- **One instance per file.** H2 locks it.
- **The password is fixed when the file is created.** The default is `password`. To use another one, set
  `SPRING_DATASOURCE_PASSWORD` on the **first** start. After that, change it with H2's `ALTER USER`.

### Another database

Add its JDBC driver to `pom.xml`, and set the same four `SPRING_DATASOURCE_*` variables.

## Local scripts

| Env var | Used by | Does |
|---|---|---|
| `TASKMANAGER_DB=h2` | `run.sh`, `run-dev.sh` | Use the local H2 file instead of the PGaas database |

*See also:* [deployment.md](deployment.md) · [database.md](database.md)
