CREATE DATABASE IF NOT EXISTS signalpilot;

CREATE VIEW IF NOT EXISTS signalpilot.signalpilot_services AS
SELECT
  ServiceName AS service_name,
  min(Timestamp) AS first_seen_at,
  max(Timestamp) AS last_seen_at,
  count() AS span_count
FROM signalpilot.otel_traces
WHERE ServiceName != ''
GROUP BY ServiceName;

CREATE VIEW IF NOT EXISTS signalpilot.signalpilot_recent_errors AS
SELECT
  Timestamp AS occurred_at,
  ServiceName AS service_name,
  TraceId AS trace_id,
  SpanId AS span_id,
  SpanName AS span_name,
  StatusCode AS status_code,
  StatusMessage AS status_message,
  Duration AS duration_ns
FROM signalpilot.otel_traces
WHERE StatusCode = 'Error'
ORDER BY Timestamp DESC;

CREATE VIEW IF NOT EXISTS signalpilot.signalpilot_recent_logs AS
SELECT
  Timestamp AS occurred_at,
  ServiceName AS service_name,
  SeverityText AS severity,
  Body AS body,
  TraceId AS trace_id,
  SpanId AS span_id,
  LogAttributes AS attributes
FROM signalpilot.otel_logs
ORDER BY Timestamp DESC;

CREATE VIEW IF NOT EXISTS signalpilot.signalpilot_slow_spans AS
SELECT
  Timestamp AS occurred_at,
  ServiceName AS service_name,
  TraceId AS trace_id,
  SpanId AS span_id,
  SpanName AS span_name,
  Duration AS duration_ns,
  StatusCode AS status_code,
  SpanAttributes AS attributes
FROM signalpilot.otel_traces
WHERE Duration > 500000000
ORDER BY Duration DESC;
