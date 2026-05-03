# ClickHouse Local SQL

`views.sql` contains the first SignalPilot query views over the OpenTelemetry Collector ClickHouse exporter tables.

Do not mount this folder into `/docker-entrypoint-initdb.d` yet. The exporter creates the base `otel_*` tables after the collector starts, so view creation should run after telemetry has been ingested at least once.

Later, add a small migration command that applies this SQL after the collector-owned schema exists.
