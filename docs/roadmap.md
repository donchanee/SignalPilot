# SignalPilot Roadmap

## Phase 0: Demo-first Prototype

Target: 2-4 weeks

Goal: make a memorable open-source demo that proves the core loop: ask a production question, run observability queries, return an evidence-backed answer.

### Outcomes

- A developer can run SignalPilot locally with Docker Compose.
- Demo telemetry is generated automatically.
- The user can ask a small set of natural-language questions.
- SignalPilot can query logs, traces, and metrics from stored demo data.
- The final answer includes conclusion, confidence, executed query, and evidence links.
- The README has a short GIF or recording-worthy flow.

### Scope

- OpenTelemetry demo app or equivalent local fixture.
- OpenTelemetry Collector pipeline.
- ClickHouse storage.
- Minimal backend API.
- Minimal web UI with question input and investigation result view.
- LLM provider integration through environment variables.
- Hardcoded investigation workflows for 3-5 demo questions.

### Demo Questions

- Why is checkout slow?
- What caused the payment errors in the last hour?
- Did the latest deploy affect latency?
- Which service is responsible for the 500 errors?
- Is this alert likely real or noisy?

## Phase 1: Real MVP

Target: 1-2 months after Phase 0

Goal: make SignalPilot useful on small real systems, not only demo data.

### Outcomes

- Users can connect existing OpenTelemetry data.
- The agent can generate safe query plans instead of relying only on hardcoded flows.
- Investigation sessions are saved and shareable.
- Results link to concrete evidence: logs, traces, metrics, query text, and timeline events.
- A basic MCP server lets coding agents ask SignalPilot questions.

### Scope

- SQL query planner for ClickHouse.
- Query validation and guardrails.
- Trace/log/metric correlation.
- Investigation session persistence.
- Service map and entity discovery.
- GitHub deployment event integration.
- MCP server.
- CLI prototype.

## Phase 2: Community Product

Target: 3-6 months after Phase 1

Goal: turn SignalPilot into a project people can extend, share, and recommend.

### Outcomes

- Teams can encode debugging knowledge as versioned playbooks.
- SignalPilot can investigate alerts from common alerting systems.
- Existing observability stacks can be connected without full migration.
- Community contributors can add connectors and investigation playbooks.

### Scope

- YAML playbook runner.
- Kubernetes event integration.
- Prometheus connector.
- Loki connector.
- Tempo connector.
- Alert investigation workflow.
- Slack or Discord sharing.
- Helm chart.
- Local LLM option.

## Phase 3: Full Open-source O11y Platform

Target: after community traction

Goal: expand from investigation layer into a more complete observability platform where useful.

### Outcomes

- SignalPilot can stand alone as a practical O11y platform for small and mid-sized teams.
- Core features remain open-source and self-hostable.
- Managed hosting can be introduced without weakening the open-source product.

### Scope

- Dashboard builder.
- Alert rule management.
- Long-term retention policies.
- Multi-tenant workspaces.
- Role-based access control.
- SSO/SAML for managed or enterprise deployments.
- Advanced cost controls.
