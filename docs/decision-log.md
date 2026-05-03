# SignalPilot Decision Log

Use this file to record product and technical decisions that should not be rediscovered later.

## 2026-05-02: Project Name

Decision: use `SignalPilot`.

Rationale:

- Covers logs, traces, metrics, alerts, deployments, and infra events as "signals".
- Suggests guided investigation rather than passive dashboarding.
- Flexible enough to grow beyond trace-specific workflows.

## 2026-05-02: Initial Product Strategy

Decision: start as an AI investigation layer before trying to become a complete observability platform.

Rationale:

- Faster path to a memorable open-source demo.
- Avoids competing head-on with mature dashboards and full O11y platforms too early.
- Lets users connect existing telemetry stacks over time.
- Keeps the strongest differentiator visible: natural-language investigation with evidence.

## 2026-05-02: Initial Standards Bet

Decision: build around OpenTelemetry and evidence-backed query execution.

Rationale:

- OpenTelemetry reduces vendor lock-in.
- The project should work with existing instrumentation.
- AI-generated answers must be auditable through queries, traces, logs, metrics, and timeline events.

## 2026-05-02: Initial Tech Stack

Decision: start with a TypeScript monorepo using pnpm workspaces, Next.js for the web app, Fastify for the API, the official MCP TypeScript SDK for agent integrations, OpenTelemetry Collector for telemetry ingestion, and ClickHouse for storage.

Rationale:

- TypeScript lets the UI, API, MCP service, schemas, and agent logic share contracts.
- The early product risk is the investigation experience, not custom ingest throughput.
- OpenTelemetry Collector already provides the standard receiving and exporting pipeline SignalPilot needs for the MVP.
- ClickHouse is a proven fit for high-cardinality observability workloads.
- This stack keeps the first public demo small, inspectable, and contributor-friendly.
