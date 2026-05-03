# SignalPilot Query

Typed query layer for ClickHouse and future external observability backends.

Responsibilities:

- ClickHouse client helpers.
- SQL templates.
- Query validation.
- Row and time-range limits.
- Evidence object creation.

The LLM should produce intent and parameters. This package should produce executable queries.
