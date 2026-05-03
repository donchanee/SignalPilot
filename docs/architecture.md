# SignalPilot Architecture

## Product Shape

SignalPilot starts as an AI investigation layer over OpenTelemetry data. The first version should feel like a focused production-debugging workbench, not a general dashboard builder.

## System Diagram

```text
                         +----------------+
                         |  apps/web      |
                         |  Next.js UI    |
                         +-------+--------+
                                 |
                                 | REST
                                 v
+-----------+ OTLP  +------------+---------+      SQL      +------------+
| demo app  +------>| OTel Collector       +-------------->| ClickHouse |
+-----------+       | contrib distribution |               +-----+------+
                    +----------------------+                     ^
                                                                 |
                                                        +--------+-------+
                                                        | services/api   |
                                                        | Fastify        |
                                                        +---+--------+---+
                                                            |        |
                                                            |        |
                                              +-------------+        +-------------+
                                              v                                    v
                                      +-------+---------+                 +--------+------+
                                      | packages/agent |                 | packages/query |
                                      +-------+---------+                 +--------+------+
                                              |
                                              | provider interface
                                              v
                                      +-------+---------+
                                      | LLM provider    |
                                      +-----------------+

                         +----------------+
                         | services/mcp   |
                         | MCP tools      |
                         +-------+--------+
                                 |
                                 | calls API or shared packages
                                 v
                           services/api
```

## Request Flow

1. User asks a question in the web app, CLI, or MCP client.
2. API creates an investigation session.
3. Agent classifies the question and chooses a workflow.
4. Agent builds a bounded query plan.
5. Query package validates and executes approved ClickHouse queries.
6. Agent summarizes observations and attaches evidence.
7. API persists the investigation result.
8. UI renders conclusion, confidence, timeline, executed queries, and evidence cards.

## Evidence Model

Every AI-facing answer should contain evidence objects.

```ts
type Evidence = {
  id: string;
  kind: "log" | "trace" | "metric" | "deployment" | "query";
  title: string;
  summary: string;
  query?: string;
  href?: string;
  timeRange?: {
    from: string;
    to: string;
  };
  attributes?: Record<string, string | number | boolean>;
};
```

## Investigation Session Model

```ts
type InvestigationSession = {
  id: string;
  question: string;
  status: "queued" | "running" | "completed" | "failed";
  createdAt: string;
  updatedAt: string;
  steps: InvestigationStep[];
  conclusion?: InvestigationConclusion;
};
```

## Guardrails

- Default to read-only queries.
- Validate generated SQL against an allowlist.
- Apply time-range limits.
- Apply row limits.
- Make query cost visible.
- Keep raw LLM output separate from user-facing conclusions.
- Never present a claim without evidence or uncertainty.

## Local Development Topology

The local MVP should run these services:

- `clickhouse`
- `otel-collector`
- `api`
- `web`
- `mcp`
- `demo-app`

Only `clickhouse` and `otel-collector` are required before the first query API implementation lands.

## Future Expansion Points

- Prometheus, Loki, and Tempo connectors.
- Kubernetes event connector.
- GitHub deployment connector.
- YAML playbook runner.
- Local LLM provider.
- Helm chart.
- Managed cloud control plane.
