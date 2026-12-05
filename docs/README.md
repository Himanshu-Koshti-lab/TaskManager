# TaskManager documentation

Start with the [README](../README.md) to run TaskManager. Each page below covers **one topic**. Pick the group that fits what you're doing.

## Using TaskManager

| Page | Read it to… |
|---|---|
| [Getting started](getting-started.md) | run TaskManager on your machine, with hot reload or offline |
| [Features](features.md) | see what the UI does, and its keyboard shortcuts |

## Running TaskManager

| Page | Read it to… |
|---|---|
| [Configuration](configuration.md) | choose a database and look up any setting (the only list of them) |
| [Deployment](deployment.md) | run the jar as a service, the container image, or the kind install |
| [Database](database.md) | see how TaskManager gets its PostgreSQL database from PGaas, and fix delivery problems |

## Working on TaskManager

| Page | Read it to… |
|---|---|
| [API](api.md) | call any endpoint |
| [Development](development.md) | find your way around the code, run the tests, cut a release |

## How these pages are organised

The pages follow the SOLID principles, applied to writing:

- **Single responsibility.** Each page covers one topic. Facts don't repeat: a setting is described only in
  [configuration.md](configuration.md), and an endpoint only in [api.md](api.md). Other pages link to them.
- **Open for extension.** A new feature gets a new page and a new row above, so existing pages don't need rewriting.
- **Same shape everywhere.** Every page opens with what it covers, then gives steps or tables, then a *See also* line.
- **Separate audiences.** Users, operators and developers each have their own group, so nobody has to read past what
  they don't need.
- **Depend on the source of truth.** Pages describe behaviour and link to the reference pages; they don't copy
  defaults that could drift.

Screenshots are in [screenshots/](screenshots/).
