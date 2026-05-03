# SignalPilot

Open-source AI-native observability investigation agent.

SignalPilot helps developers ask natural-language questions about production behavior and get evidence-backed answers from logs, traces, metrics, deployments, code, and infrastructure context.

## Current Focus

The project is in planning and prototype mode. The first milestone is a demo-first MVP that can ingest OpenTelemetry demo data, answer a small set of production-debugging questions, and show every answer with supporting evidence.

## Working Docs

- [Product Roadmap](docs/roadmap.md)
- [Project TODO](docs/todo.md)
- [Milestone Backlog](docs/backlog.md)
- [Tech Stack](docs/tech-stack.md)
- [Architecture](docs/architecture.md)
- [ClickHouse Schema Strategy](docs/clickhouse-schema.md)
- [Decision Log](docs/decision-log.md)

## Local Prototype

The local prototype is built around Docker Compose:

```bash
docker compose up
```

Services:

- ClickHouse on `8123` and `9000`
- OpenTelemetry Collector on `4317` and `4318`
- SignalPilot API on `4000`
- SignalPilot Web on `3000`
- Demo checkout app on `8080`

Initial API endpoints:

- `GET /health`
- `GET /services`
- `GET /logs/recent`
- `GET /traces/slow`
- `GET /traces/errors`
- `GET /metrics/sum`
- `GET /evidence/slow-spans`
- `POST /investigations`
- `GET /investigations/:id`

## Product Principles

1. Natural language is the interface; evidence is the product.
2. Investigation flow comes before dashboards.
3. OpenTelemetry-native, connector-friendly.
4. Every AI claim must link to executable queries or source evidence.
5. Five minutes to install, ten minutes to the first useful answer.
6. Team debugging knowledge should be shareable as open-source playbooks.
