# SignalPilot TODO

This file is the day-to-day working checklist. Keep it updated as work moves.

## Now

- [x] Choose repository structure and primary stack.
- [x] Create initial architecture document.
- [x] Create Docker Compose skeleton.
- [x] Add ClickHouse service.
- [x] Add OpenTelemetry Collector service.
- [x] Add demo telemetry source.
- [x] Define initial ClickHouse schemas for logs, traces, and metrics.
- [x] Build minimal ingest/query backend.
- [x] Build minimal web UI with a natural-language question box.
- [ ] Add first LLM provider integration.
- [x] Implement hardcoded investigation flow: `Why is checkout slow?`
- [x] Return answer with executed query and evidence references.
- [ ] Record first demo flow for README.

## Next

- [x] Add investigation session model.
- [x] Persist investigation steps and outputs.
- [ ] Add service discovery from telemetry attributes.
- [ ] Add trace-to-log correlation.
- [ ] Add metric anomaly helper for latency and error rate.
- [ ] Add deployment event model.
- [ ] Add GitHub deployment/commit event connector.
- [ ] Implement question: `Did the latest deploy affect latency?`
- [ ] Add MCP server prototype.
- [ ] Add CLI command: `signalpilot ask`.

## Later

- [ ] Add query planner that converts natural language into a bounded query plan.
- [ ] Add query permission and cost guardrails.
- [ ] Add YAML playbook format.
- [ ] Add playbook runner.
- [ ] Add Prometheus connector.
- [ ] Add Loki connector.
- [ ] Add Tempo connector.
- [ ] Add Kubernetes event connector.
- [ ] Add alert investigation workflow.
- [ ] Add Slack or Discord sharing.
- [ ] Add Helm chart.
- [ ] Add local LLM configuration.

## Done

- [x] Choose project name: SignalPilot.
- [x] Create initial project management docs.
