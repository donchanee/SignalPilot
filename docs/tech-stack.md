# SignalPilot Tech Stack

## Recommendation

Start with a TypeScript monorepo and keep the telemetry storage path standards-based:

- Runtime and language: TypeScript on Node.js
- Package manager: pnpm workspaces
- Web app: Next.js App Router
- API service: Fastify
- MCP service: official Model Context Protocol TypeScript SDK
- Storage: ClickHouse
- Telemetry pipeline: OpenTelemetry Collector contrib distribution
- LLM integration: OpenAI-compatible provider interface
- Local orchestration: Docker Compose first, Helm later

This is the best starting shape for SignalPilot because it optimizes for demo speed, shared types, and contributor friendliness while still leaving room for Go or Rust ingestion services later if the hot path needs them.

## Why TypeScript First

SignalPilot's early differentiator is not raw ingestion throughput. It is the investigation loop: planning, querying, summarizing, showing evidence, and exposing MCP tools. TypeScript is a good fit because the web app, backend API, agent code, shared schemas, and MCP server can share types and validation logic.

Revisit Go or Rust when one of these becomes true:

- SignalPilot owns a high-throughput custom ingest path.
- Query fanout or stream processing becomes CPU-bound.
- A collector extension is needed.
- Operational profiling shows Node.js is the bottleneck.

## Core Services

### `apps/web`

Next.js App Router application for the product UI.

Responsibilities:

- Natural-language question input.
- Investigation session timeline.
- Evidence cards.
- Query display and copy controls.
- Service/entity exploration.

Rationale:

- The official Next.js docs describe App Router as the current file-system router built around React Server Components, Suspense, and Server Functions.
- Next.js supports a `src` folder and top-level project files while keeping route files under `app`.

### `services/api`

Fastify API service.

Responsibilities:

- Query ClickHouse.
- Run investigation workflows.
- Validate query plans.
- Store investigation sessions.
- Provide REST endpoints for the web app.

Rationale:

- Fastify is lightweight, explicit, and fast enough for the MVP.
- Keeping API separate from the web app makes the later CLI and MCP server integration cleaner.

### `services/mcp`

MCP server for coding agents and desktop assistants.

Responsibilities:

- Expose `ask_signalpilot`.
- Expose service, trace, log, and metric lookup tools.
- Return evidence-backed investigation results.

Rationale:

- MCP is a strong distribution channel for the project.
- The official MCP docs list TypeScript as a Tier 1 SDK.

### `packages/agent`

Investigation engine.

Responsibilities:

- Convert user questions into bounded investigation plans.
- Run deterministic workflows.
- Call LLM providers for planning and summarization.
- Attach evidence to each claim.

### `packages/query`

Typed query layer.

Responsibilities:

- ClickHouse client helpers.
- Query templates.
- Guardrails.
- Evidence object construction.

### `packages/schema`

Shared contracts.

Responsibilities:

- Zod schemas.
- TypeScript types.
- API DTOs.
- Investigation step/result formats.

### `packages/ui`

Shared UI primitives for the web app.

Responsibilities:

- Buttons, panels, tabs, evidence cards, timelines.
- Domain-specific components shared across routes.

## Data Path

```text
instrumented apps
  -> OTLP
  -> OpenTelemetry Collector
  -> ClickHouse exporter
  -> ClickHouse
  -> SignalPilot API
  -> Web UI / CLI / MCP
```

For the MVP, avoid writing a custom ingestion service. Let OpenTelemetry Collector receive OTLP and export to ClickHouse. SignalPilot should focus on querying, correlation, and investigation.

## Initial External Interfaces

- REST API for the web app.
- MCP tools for coding agents.
- CLI later, backed by the same API contracts.

## Initial LLM Policy

- Support OpenAI-compatible chat completion APIs first.
- Keep provider code behind a small interface.
- Do not let the LLM execute raw SQL directly.
- Require every generated query plan to pass validation before execution.
- Store prompt, plan, query, result summary, and evidence references in the investigation session.

## Sources Checked

- OpenTelemetry Collector docs: https://opentelemetry.io/docs/collector/
- OpenTelemetry Collector exporters list: https://opentelemetry.io/docs/collector/components/exporter/
- ClickHouse observability page: https://clickhouse.com/use-cases/observability
- MCP SDK docs: https://modelcontextprotocol.io/docs/sdk
- Next.js project structure docs: https://nextjs.org/docs/app/getting-started/project-structure
