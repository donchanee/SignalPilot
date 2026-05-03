# SignalPilot

Open-source AI-native observability investigation agent.

Ask a production question in plain English. SignalPilot queries your OpenTelemetry data in ClickHouse, runs an investigation, and returns a conclusion backed by slow spans, error spans, logs, and metrics.

```
"Why is checkout slow?"
→ payment.charge in signalpilot-demo-checkout is the strongest latency signal at 1243ms.
  Found 6 error spans and 18 checkout failure metric points in the same window.
  Confidence: high
  Next: inspect the slowest trace and confirm which downstream span dominates the request.
```

## Quick start

**Requirements:** Docker and Docker Compose.

```bash
git clone https://github.com/your-org/signalpilot
cd signalpilot
docker compose up --build
```

Open **http://localhost:3000**.

The demo app starts generating synthetic checkout traffic automatically. Within about 30 seconds you will have enough telemetry to investigate. Click one of the example questions or type your own.

### Enable LLM conclusions (optional)

Without an LLM key, SignalPilot produces rule-based conclusions from the raw data. To enable natural-language summaries powered by an LLM:

```bash
cp .env.example .env
# Edit .env — set LLM_API_KEY and optionally LLM_BASE_URL / LLM_MODEL
docker compose --env-file .env up --build
```

Any OpenAI-compatible provider works: OpenAI, Azure OpenAI, Ollama, and others.

## Demo questions

These are built into the investigation engine:

- **Why is checkout slow?**
- **What caused the payment errors in the last hour?**
- **Which service is responsible for the 500 errors?**
- **Is this alert likely real or noisy?**
- **Did the latest deploy affect latency?**

## How it works

```
Browser question
  → services/api (Fastify)
      → packages/agent (investigation engine + optional LLM)
          → packages/query (ClickHouse queries)
              → ClickHouse ← OTel Collector ← examples/demo-app
      ← conclusion + confidence + evidence cards
  ← apps/web (Next.js UI)
```

The demo app runs a repeating incident cycle: every 12 synthetic checkouts, 6 are normal and 6 enter an incident window where `payment.charge` slows to 900–1600ms, returns an error span, and emits warning logs mentioning a Stripe timeout.

## Services

| Service | Port | Description |
|---|---|---|
| ClickHouse | 8123, 9000 | Observability data store |
| OTel Collector | 4317, 4318 | Receives OTLP and exports to ClickHouse |
| API | 4000 | Fastify REST API |
| Web | 3000 | Next.js investigation UI |
| Demo app | 8080 | Synthetic checkout service |

## MCP server (Claude Code / Cursor)

The MCP server lets coding agents query SignalPilot directly without leaving the editor. Add this to `.claude/mcp.json` while the API is running:

```json
{
  "mcpServers": {
    "signalpilot": {
      "command": "pnpm",
      "args": ["--filter", "@signalpilot/mcp", "start"],
      "env": {
        "SIGNALPILOT_API_URL": "http://localhost:4000"
      }
    }
  }
}
```

Available tools: `ask_signalpilot`, `list_services`, `search_logs`, `search_traces`, `query_metrics`, `get_investigation`.

## Project layout

```
apps/
  web/          Next.js investigation UI
services/
  api/          Fastify REST API
  mcp/          MCP server for coding agents
packages/
  agent/        Investigation engine + LLM provider interface
  query/        ClickHouse query client
  schema/       Shared Zod schemas and TypeScript types
examples/
  demo-app/     Synthetic checkout service that generates OTel telemetry
infra/
  docker/       OTel Collector config and ClickHouse view definitions
docs/
  roadmap.md
  architecture.md
  tech-stack.md
  decision-log.md
```

## API endpoints

```
GET  /health
GET  /services
GET  /logs/recent
GET  /traces/slow
GET  /traces/errors
GET  /metrics/sum
GET  /evidence/slow-spans
POST /investigations
GET  /investigations/:id
```

## Roadmap

See [docs/roadmap.md](docs/roadmap.md).

- **Phase 0** — Local demo with Docker Compose, demo telemetry, web UI, LLM integration ✅
- **Phase 1** — Real MVP: SQL query planner, session persistence, CLI, service map
- **Phase 2** — Community product: playbooks, Prometheus/Loki/Tempo connectors, Helm chart
- **Phase 3** — Full open-source observability platform

## Product principles

1. Natural language is the interface; evidence is the product.
2. Investigation flow comes before dashboards.
3. OpenTelemetry-native, connector-friendly.
4. Every AI claim must link to executable queries or source evidence.
5. Five minutes to install, ten minutes to the first useful answer.
6. Team debugging knowledge should be shareable as open-source playbooks.

## License

Apache 2.0
