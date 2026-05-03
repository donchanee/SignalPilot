# SignalPilot API

Fastify service for query execution and investigation orchestration.

Responsibilities:

- Expose REST endpoints for the web app.
- Query ClickHouse through `packages/query`.
- Run investigation workflows through `packages/agent`.
- Persist investigation sessions.
- Enforce query guardrails.

Planned endpoints:

- `GET /health`
- `GET /services`
- `GET /logs/recent`
- `GET /traces/slow`
- `GET /traces/errors`
- `GET /metrics/sum`
- `GET /evidence/slow-spans`
- `POST /investigations`
- `GET /investigations/:id`

Later endpoints:

- `GET /investigations/:id/events`
