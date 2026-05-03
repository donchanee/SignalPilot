# SignalPilot Milestone Backlog

## Milestone 0.1: Project Skeleton

- [x] Create application folder structure.
- [x] Pick backend language and framework.
- [x] Pick frontend framework.
- [ ] Add formatter and linting.
- [ ] Add basic CI workflow.
- [x] Add `docker-compose.yml`.
- [x] Add `.env.example`.
- [ ] Add contributor-friendly README setup section.

Acceptance:

- A new contributor can clone the repo, configure environment variables, and start local services.

## Milestone 0.2: Telemetry Pipeline

- [ ] Run OpenTelemetry Collector locally.
- [ ] Send demo traces to collector.
- [ ] Send demo logs to collector.
- [ ] Send demo metrics to collector.
- [ ] Store telemetry in ClickHouse.
- [ ] Add schema migration mechanism.
- [ ] Add seed/demo data reset command.

Acceptance:

- The project has repeatable local telemetry data suitable for the demo investigation flow.

## Milestone 0.3: Query API

- [x] Add backend health endpoint.
- [x] Add service list endpoint.
- [x] Add trace search endpoint.
- [x] Add log search endpoint.
- [x] Add metric query endpoint.
- [x] Add evidence object format.
- [ ] Add query execution logging.

Acceptance:

- The UI or CLI can retrieve basic logs, traces, metrics, and evidence references from local demo data.

## Milestone 0.4: First Investigation Agent

- [x] Define investigation step schema.
- [ ] Add LLM provider abstraction.
- [ ] Add OpenAI-compatible provider.
- [x] Implement hardcoded checkout latency workflow.
- [x] Add query result summarization.
- [x] Add evidence-backed final answer format.
- [x] Add confidence and uncertainty fields.

Acceptance:

- Asking `Why is checkout slow?` produces a useful answer with supporting evidence.

## Milestone 0.5: Demo UI

- [x] Add question input.
- [ ] Add investigation timeline.
- [x] Show executed queries.
- [x] Show evidence cards.
- [x] Show final conclusion.
- [x] Add loading/progress states.
- [ ] Add copy/share affordance.

Acceptance:

- The core demo can be recorded without terminal interaction after startup.

## Milestone 0.6: Public Launch Prep

- [ ] Write launch README.
- [ ] Add architecture diagram.
- [ ] Add demo GIF or video.
- [ ] Add license.
- [ ] Add contribution guide.
- [ ] Add issue templates.
- [ ] Add first good issues.
- [ ] Prepare Show HN / Reddit launch copy.

Acceptance:

- The repository is ready for public attention and first external contributors.
