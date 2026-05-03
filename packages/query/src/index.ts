import { createClient, type ClickHouseClient } from "@clickhouse/client";
import type {
  ErrorSpan,
  Evidence,
  MetricQuery,
  QueryWindow,
  RecentLog,
  ServiceSummary,
  SlowSpan,
  SumMetricPoint
} from "@signalpilot/schema";

export type SignalPilotQueryClientOptions = {
  url?: string;
  database?: string;
  username?: string;
  password?: string;
};

type ClickHouseDateTime = string;

type ServiceRow = {
  serviceName: string;
  firstSeenAt: ClickHouseDateTime | null;
  lastSeenAt: ClickHouseDateTime | null;
  spanCount: string | number;
};

type LogRow = {
  occurredAt: ClickHouseDateTime;
  serviceName: string;
  severity: string;
  body: string;
  traceId: string;
  spanId: string;
  attributes?: Record<string, unknown>;
};

type SpanRow = {
  occurredAt: ClickHouseDateTime;
  serviceName: string;
  traceId: string;
  spanId: string;
  spanName: string;
  durationMs: string | number;
  statusCode: string;
  statusMessage?: string;
  attributes?: Record<string, unknown>;
};

type SumMetricRow = {
  occurredAt: ClickHouseDateTime;
  serviceName: string;
  metricName: string;
  value: string | number;
  attributes?: Record<string, unknown>;
};

export class SignalPilotQueryClient {
  private readonly client: ClickHouseClient;

  constructor(options: SignalPilotQueryClientOptions = {}) {
    this.client = createClient({
      url: options.url ?? process.env.CLICKHOUSE_URL ?? "http://localhost:8123",
      database: options.database ?? process.env.CLICKHOUSE_DATABASE ?? "signalpilot",
      username: options.username ?? process.env.CLICKHOUSE_USER ?? "default",
      password: options.password ?? process.env.CLICKHOUSE_PASSWORD ?? ""
    });
  }

  async ping() {
    try {
      await this.client.query({ query: "SELECT 1", format: "JSONEachRow" });
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  async listServices(limit = 100): Promise<ServiceSummary[]> {
    const query = `
      SELECT
        ServiceName AS serviceName,
        min(Timestamp) AS firstSeenAt,
        max(Timestamp) AS lastSeenAt,
        count() AS spanCount
      FROM otel_traces
      WHERE ServiceName != ''
      GROUP BY ServiceName
      ORDER BY lastSeenAt DESC
      LIMIT {limit: UInt32}
    `;

    const rows = await this.runJsonEachRow<ServiceRow>(query, { limit });

    return rows.map((row) => ({
      serviceName: row.serviceName,
      firstSeenAt: toIsoString(row.firstSeenAt),
      lastSeenAt: toIsoString(row.lastSeenAt),
      spanCount: Number(row.spanCount)
    }));
  }

  async listRecentLogs(window: QueryWindow): Promise<RecentLog[]> {
    const query = `
      SELECT
        Timestamp AS occurredAt,
        ServiceName AS serviceName,
        SeverityText AS severity,
        toString(Body) AS body,
        nullIf(TraceId, '') AS traceId,
        nullIf(SpanId, '') AS spanId,
        LogAttributes AS attributes
      FROM otel_logs
      WHERE Timestamp >= now() - INTERVAL {minutes: UInt32} MINUTE
        ${serviceFilterSql(window.service)}
      ORDER BY Timestamp DESC
      LIMIT {limit: UInt32}
    `;

    const rows = await this.runJsonEachRow<LogRow>(query, {
      minutes: window.minutes,
      limit: window.limit,
      service: window.service ?? ""
    });

    return rows.map((row) => ({
      occurredAt: requireIsoString(row.occurredAt),
      serviceName: row.serviceName,
      severity: row.severity,
      body: row.body,
      traceId: row.traceId || null,
      spanId: row.spanId || null,
      attributes: row.attributes
    }));
  }

  async listSlowSpans(window: QueryWindow): Promise<SlowSpan[]> {
    const query = `
      SELECT
        Timestamp AS occurredAt,
        ServiceName AS serviceName,
        TraceId AS traceId,
        SpanId AS spanId,
        SpanName AS spanName,
        Duration / 1000000 AS durationMs,
        StatusCode AS statusCode,
        SpanAttributes AS attributes
      FROM otel_traces
      WHERE Timestamp >= now() - INTERVAL {minutes: UInt32} MINUTE
        ${serviceFilterSql(window.service)}
      ORDER BY Duration DESC
      LIMIT {limit: UInt32}
    `;

    const rows = await this.runJsonEachRow<SpanRow>(query, {
      minutes: window.minutes,
      limit: window.limit,
      service: window.service ?? ""
    });

    return rows.map(toSlowSpan);
  }

  async listErrorSpans(window: QueryWindow): Promise<ErrorSpan[]> {
    const query = `
      SELECT
        Timestamp AS occurredAt,
        ServiceName AS serviceName,
        TraceId AS traceId,
        SpanId AS spanId,
        SpanName AS spanName,
        Duration / 1000000 AS durationMs,
        StatusCode AS statusCode,
        StatusMessage AS statusMessage,
        SpanAttributes AS attributes
      FROM otel_traces
      WHERE Timestamp >= now() - INTERVAL {minutes: UInt32} MINUTE
        AND StatusCode = 'Error'
        ${serviceFilterSql(window.service)}
      ORDER BY Timestamp DESC
      LIMIT {limit: UInt32}
    `;

    const rows = await this.runJsonEachRow<SpanRow>(query, {
      minutes: window.minutes,
      limit: window.limit,
      service: window.service ?? ""
    });

    return rows.map((row) => ({
      ...toSlowSpan(row),
      statusMessage: row.statusMessage ?? ""
    }));
  }

  async listSumMetrics(window: MetricQuery): Promise<SumMetricPoint[]> {
    const query = `
      SELECT
        TimeUnix AS occurredAt,
        ServiceName AS serviceName,
        MetricName AS metricName,
        Value AS value,
        Attributes AS attributes
      FROM otel_metrics_sum
      WHERE TimeUnix >= now() - INTERVAL {minutes: UInt32} MINUTE
        ${serviceFilterSql(window.service)}
        ${metricFilterSql(window.metricName)}
      ORDER BY TimeUnix DESC
      LIMIT {limit: UInt32}
    `;

    const rows = await this.runJsonEachRow<SumMetricRow>(query, {
      minutes: window.minutes,
      limit: window.limit,
      service: window.service ?? "",
      metricName: window.metricName ?? ""
    });

    return rows.map((row) => ({
      occurredAt: requireIsoString(row.occurredAt),
      serviceName: row.serviceName,
      metricName: row.metricName,
      value: Number(row.value),
      attributes: row.attributes
    }));
  }

  async buildSlowSpanEvidence(window: QueryWindow): Promise<Evidence[]> {
    const spans = await this.listSlowSpans({ ...window, limit: Math.min(window.limit, 10) });

    return spans.map((span) => ({
      id: `trace:${span.traceId}:${span.spanId}`,
      kind: "trace",
      title: `${span.serviceName} ${span.spanName}`,
      summary: `${span.spanName} took ${Math.round(span.durationMs)}ms.`,
      query: "SELECT ... FROM otel_traces ORDER BY Duration DESC",
      attributes: {
        traceId: span.traceId,
        spanId: span.spanId,
        durationMs: Math.round(span.durationMs),
        statusCode: span.statusCode
      }
    }));
  }

  private async runJsonEachRow<T>(query: string, params: Record<string, unknown>): Promise<T[]> {
    try {
      const result = await this.client.query({
        query,
        query_params: params,
        format: "JSONEachRow"
      });
      return await result.json<T>();
    } catch (error) {
      if (isMissingOtelTable(error)) {
        return [];
      }
      throw error;
    }
  }
}

export function createSignalPilotQueryClient(options?: SignalPilotQueryClientOptions) {
  return new SignalPilotQueryClient(options);
}

function serviceFilterSql(service?: string) {
  return service ? "AND ServiceName = {service: String}" : "";
}

function metricFilterSql(metricName?: string) {
  return metricName ? "AND MetricName = {metricName: String}" : "";
}

function toSlowSpan(row: SpanRow): SlowSpan {
  return {
    occurredAt: requireIsoString(row.occurredAt),
    serviceName: row.serviceName,
    traceId: row.traceId,
    spanId: row.spanId,
    spanName: row.spanName,
    durationMs: Number(row.durationMs),
    statusCode: row.statusCode,
    attributes: row.attributes
  };
}

function toIsoString(value: ClickHouseDateTime | null): string | null {
  return value ? requireIsoString(value) : null;
}

function requireIsoString(value: ClickHouseDateTime): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function isMissingOtelTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("UNKNOWN_TABLE") || message.includes("doesn't exist") || message.includes("Code: 60");
}
