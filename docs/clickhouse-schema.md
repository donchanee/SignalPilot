# ClickHouse Schema Strategy

SignalPilot starts with the OpenTelemetry Collector ClickHouse exporter's default schema.

## Tables

The collector creates these tables when `create_schema: true` is enabled:

- `signalpilot.otel_logs`
- `signalpilot.otel_traces`
- `signalpilot.otel_metrics_gauge`
- `signalpilot.otel_metrics_sum`
- `signalpilot.otel_metrics_summary`
- `signalpilot.otel_metrics_histogram`
- `signalpilot.otel_metrics_exp_histogram`

This keeps the ingestion layer compatible with OpenTelemetry Collector and avoids maintaining custom table definitions before the product needs them.

## SignalPilot Views

SignalPilot adds a thin query layer through views in [infra/docker/clickhouse/views.sql](../infra/docker/clickhouse/views.sql):

- `signalpilot_services`
- `signalpilot_recent_errors`
- `signalpilot_recent_logs`
- `signalpilot_slow_spans`

These views are intentionally small. They give the API and agent stable names to query while preserving compatibility with the collector-owned base schema.

## Query Rules

- Prefer filtering with `Timestamp` and the table's time bucket keys when querying base OTel tables.
- Always apply a time range.
- Always apply a `LIMIT`.
- Convert nanosecond span durations into milliseconds in user-facing API responses.
- Treat OTel attributes as evidence context, not as guaranteed indexed fields.

## Production Note

The ClickHouse exporter can create tables automatically, which is useful for the local MVP. For production deployments, SignalPilot should eventually set `create_schema: false` and manage compatible DDL migrations explicitly.
