# API

Every TaskManager endpoint. They are all under `/api`, and they accept and return JSON. Interactive docs are at
**`/swagger-ui.html`**.

| Method | Path | Does |
|---|---|---|
| GET | `/api/todos` | List all tasks |
| GET | `/api/todos/{id}` | Get one task |
| GET | `/api/todos/status/{completed}` | Filter by status (`true` / `false`) |
| GET | `/api/todos/search?title=…` | Search by title |
| GET | `/api/todos/stats` | `{ total, completed, pending }` |
| POST | `/api/todos` | Create: `{ "title": "...", "description": "..." }` |
| PUT | `/api/todos/{id}` | Update the title, description and completed flag |
| PATCH | `/api/todos/{id}/toggle` | Toggle completed |
| DELETE | `/api/todos/{id}` | Delete a task |
| DELETE | `/api/todos/completed` | Delete every completed task |
| GET | `/api/health` | Simple health check |

The paths keep the project's old name (*Todo Application*), so existing clients keep working.

```bash
curl -X POST http://localhost:8080/api/todos \
  -H 'Content-Type: application/json' \
  -d '{"title":"Write README","description":"Add screenshots"}'
```

**Actuator:** `/actuator/health` (with `/liveness` and `/readiness`) and `/actuator/info`. The `dev` profile exposes
the rest.

![Swagger UI](screenshots/swagger-ui.png)
