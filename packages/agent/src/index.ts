import type { SignalPilotQueryClient } from "@signalpilot/query";
import { inferService } from "@signalpilot/schema";
import type {
  CreateInvestigationRequest,
  Evidence,
  ErrorSpan,
  InvestigationConclusion,
  InvestigationResult,
  InvestigationStep,
  QueryWindow,
  RecentLog,
  SlowSpan,
  SumMetricPoint
} from "@signalpilot/schema";
import { createProviderFromEnv, type LlmProvider } from "./llm.js";

export type { LlmProvider } from "./llm.js";
export { createOpenAiProvider, createProviderFromEnv } from "./llm.js";

export type SignalPilotAgentOptions = {
  queryClient: SignalPilotQueryClient;
  /**
   * Optional LLM provider for natural-language conclusion generation.
   * When omitted the agent falls back to rule-based conclusions.
   * Use createProviderFromEnv() to read configuration from environment variables.
   */
  llm?: LlmProvider;
};

export class SignalPilotAgent {
  private readonly queryClient: SignalPilotQueryClient;
  private readonly llm: LlmProvider | undefined;

  constructor(options: SignalPilotAgentOptions) {
    this.queryClient = options.queryClient;
    this.llm = options.llm;
  }

  async investigate(request: CreateInvestigationRequest): Promise<InvestigationResult> {
    const now = new Date().toISOString();
    const service = request.service ?? inferService(request.question);
    const window: QueryWindow = {
      minutes: request.minutes,
      limit: request.limit,
      service
    };

    const [services, logs, slowSpans, errorSpans, metrics] = await Promise.all([
      this.queryClient.listServices(50),
      this.queryClient.listRecentLogs(window),
      this.queryClient.listSlowSpans(window),
      this.queryClient.listErrorSpans(window),
      this.queryClient.listSumMetrics({
        ...window,
        metricName: "demo.checkout.failures"
      })
    ]);

    const slowSpanEvidence: Evidence[] = slowSpans.slice(0, 10).map((span) => ({
      id: `trace:${span.traceId}:${span.spanId}`,
      kind: "trace" as const,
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

    const evidence = buildEvidence({
      slowSpanEvidence,
      logs,
      errorSpans,
      metrics
    });

    const conclusion = await this.buildConclusion({
      question: request.question,
      logs,
      slowSpans,
      errorSpans,
      metrics
    });

    const steps = buildSteps({
      window,
      logs,
      slowSpans,
      errorSpans,
      metrics,
      evidence
    });

    return {
      id: createInvestigationId(),
      question: request.question,
      status: "completed",
      createdAt: now,
      updatedAt: now,
      service,
      window,
      conclusion,
      steps,
      evidence,
      services,
      logs,
      slowSpans,
      errorSpans,
      metrics
    };
  }

  private async buildConclusion(input: {
    question: string;
    logs: RecentLog[];
    slowSpans: SlowSpan[];
    errorSpans: ErrorSpan[];
    metrics: SumMetricPoint[];
  }): Promise<InvestigationConclusion> {
    if (this.llm) {
      try {
        return await buildLlmConclusion(this.llm, input);
      } catch (error) {
        // LLM failure is non-fatal — fall back to rule-based conclusion.
        console.error("[signalpilot/agent] LLM conclusion failed, using fallback:", error);
      }
    }
    return buildRuleBasedConclusion(input);
  }
}

export function createSignalPilotAgent(options: SignalPilotAgentOptions) {
  return new SignalPilotAgent(options);
}

/**
 * Convenience factory that reads LLM configuration from environment variables.
 * Equivalent to calling createSignalPilotAgent({ queryClient, llm: createProviderFromEnv() }).
 */
export function createSignalPilotAgentFromEnv(queryClient: SignalPilotQueryClient) {
  return new SignalPilotAgent({ queryClient, llm: createProviderFromEnv() });
}

// ---------------------------------------------------------------------------
// LLM-based conclusion
// ---------------------------------------------------------------------------

async function buildLlmConclusion(
  llm: LlmProvider,
  input: {
    question: string;
    logs: RecentLog[];
    slowSpans: SlowSpan[];
    errorSpans: ErrorSpan[];
    metrics: SumMetricPoint[];
  }
): Promise<InvestigationConclusion> {
  const slowestSpans = input.slowSpans.slice(0, 5).map((s) => ({
    service: s.serviceName,
    span: s.spanName,
    durationMs: Math.round(s.durationMs),
    status: s.statusCode
  }));

  const recentErrors = input.errorSpans.slice(0, 5).map((s) => ({
    service: s.serviceName,
    span: s.spanName,
    message: s.statusMessage,
    durationMs: Math.round(s.durationMs)
  }));

  const recentLogs = input.logs.slice(0, 10).map((l) => ({
    service: l.serviceName,
    severity: l.severity,
    body: l.body
  }));

  const failureTotal = Math.round(input.metrics.reduce((sum, m) => sum + m.value, 0));

  const systemPrompt = `You are SignalPilot, an AI observability agent.
You receive raw OpenTelemetry data and answer production questions concisely.
Always respond with a JSON object matching this schema exactly:
{
  "summary": string,          // 1-3 sentences describing what the data shows
  "confidence": "low" | "medium" | "high",
  "suspectedCause": string,   // optional: the most likely root cause
  "nextActions": string[]     // 2-4 concrete next debugging steps
}
Never include markdown, code fences, or additional text outside the JSON.`;

  const userPrompt = `Question: ${input.question}

Slowest spans (top 5):
${JSON.stringify(slowestSpans, null, 2)}

Error spans (top 5):
${JSON.stringify(recentErrors, null, 2)}

Recent logs (top 10):
${JSON.stringify(recentLogs, null, 2)}

Checkout failure metric total: ${failureTotal}

Answer the question based only on this data.`;

  const raw = await llm.complete([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt }
  ]);

  type LlmConclusionShape = {
    summary: string;
    confidence: "low" | "medium" | "high";
    suspectedCause?: string;
    nextActions?: string[];
  };

  let parsed: LlmConclusionShape;
  try {
    parsed = JSON.parse(raw) as LlmConclusionShape;
  } catch {
    // Model returned non-JSON — treat the raw text as the summary.
    return {
      summary: raw.trim(),
      confidence: "medium",
      nextActions: []
    };
  }

  return {
    summary: parsed.summary ?? "",
    confidence: parsed.confidence ?? "medium",
    suspectedCause: parsed.suspectedCause,
    nextActions: parsed.nextActions ?? []
  };
}

// ---------------------------------------------------------------------------
// Rule-based conclusion (fallback when no LLM is configured)
// ---------------------------------------------------------------------------

function buildRuleBasedConclusion(input: {
  logs: RecentLog[];
  slowSpans: SlowSpan[];
  errorSpans: ErrorSpan[];
  metrics: SumMetricPoint[];
}): InvestigationConclusion {
  const slowest = input.slowSpans[0];
  const failureMetricTotal = Math.round(input.metrics.reduce((total, metric) => total + metric.value, 0));
  const paymentTimeoutLog = input.logs.find((log) => log.body.toLowerCase().includes("payment provider timeout") || log.body.toLowerCase().includes("stripe"));

  if (!slowest) {
    return {
      summary: "No slow spans were found in the selected window. SignalPilot needs more telemetry before it can identify a latency cause.",
      confidence: "low",
      nextActions: ["Confirm the demo app is running.", "Check that OpenTelemetry Collector is exporting to ClickHouse."]
    };
  }

  const suspectedCause =
    slowest.spanName.includes("payment") || paymentTimeoutLog ? "payment provider timeout during checkout" : `${slowest.spanName} latency`;

  return {
    summary: `${slowest.spanName} in ${slowest.serviceName} is the strongest latency signal at ${Math.round(
      slowest.durationMs
    )}ms. SignalPilot also found ${input.errorSpans.length} error spans and ${failureMetricTotal} checkout failure metric points in the same window.`,
    confidence: input.errorSpans.length > 0 || paymentTimeoutLog ? "high" : "medium",
    suspectedCause,
    nextActions: [
      "Inspect the slowest trace and confirm which downstream span dominates the request.",
      "Compare checkout failure metrics against the incident window.",
      "Check recent payment provider timeout logs before changing retry or timeout settings."
    ]
  };
}

// ---------------------------------------------------------------------------
// Evidence and steps (shared)
// ---------------------------------------------------------------------------

function buildEvidence(input: {
  slowSpanEvidence: Evidence[];
  logs: RecentLog[];
  errorSpans: ErrorSpan[];
  metrics: SumMetricPoint[];
}): Evidence[] {
  const logEvidence = input.logs.slice(0, 3).map((log, index): Evidence => ({
    id: `log:${log.traceId ?? "none"}:${index}`,
    kind: "log",
    title: `${log.serviceName} ${log.severity}`,
    summary: log.body,
    query: "SELECT ... FROM otel_logs ORDER BY Timestamp DESC",
    attributes: {
      traceId: log.traceId ?? "",
      spanId: log.spanId ?? "",
      severity: log.severity
    }
  }));

  const errorEvidence = input.errorSpans.slice(0, 3).map((span): Evidence => ({
    id: `error:${span.traceId}:${span.spanId}`,
    kind: "trace",
    title: `${span.spanName} error`,
    summary: span.statusMessage || `${span.spanName} returned an error status.`,
    query: "SELECT ... FROM otel_traces WHERE StatusCode = 'Error'",
    attributes: {
      traceId: span.traceId,
      spanId: span.spanId,
      durationMs: Math.round(span.durationMs)
    }
  }));

  const metricTotal = Math.round(input.metrics.reduce((total, metric) => total + metric.value, 0));
  const metricEvidence: Evidence[] =
    input.metrics.length > 0
      ? [
          {
            id: "metric:demo.checkout.failures",
            kind: "metric",
            title: "Checkout failure counter",
            summary: `${metricTotal} checkout failure metric points were returned in the selected window.`,
            query: "SELECT ... FROM otel_metrics_sum WHERE MetricName = 'demo.checkout.failures'",
            attributes: {
              metricName: "demo.checkout.failures",
              value: metricTotal
            }
          }
        ]
      : [];

  return [...input.slowSpanEvidence, ...errorEvidence, ...logEvidence, ...metricEvidence];
}

function buildSteps(input: {
  window: QueryWindow;
  logs: RecentLog[];
  slowSpans: SlowSpan[];
  errorSpans: ErrorSpan[];
  metrics: SumMetricPoint[];
  evidence: Evidence[];
}): InvestigationStep[] {
  return [
    {
      id: "scope",
      title: "Scoped the investigation",
      status: "completed",
      summary: `Searched the last ${input.window.minutes} minutes${input.window.service ? ` for ${input.window.service}` : ""}.`,
      evidenceIds: []
    },
    {
      id: "slow-spans",
      title: "Ranked slow spans",
      status: "completed",
      summary: `Found ${input.slowSpans.length} spans ordered by duration.`,
      query: "SELECT ... FROM otel_traces ORDER BY Duration DESC",
      evidenceIds: input.evidence.filter((item) => item.id.startsWith("trace:")).map((item) => item.id)
    },
    {
      id: "errors",
      title: "Checked error spans",
      status: "completed",
      summary: `Found ${input.errorSpans.length} error spans in the same window.`,
      query: "SELECT ... FROM otel_traces WHERE StatusCode = 'Error'",
      evidenceIds: input.evidence.filter((item) => item.id.startsWith("error:")).map((item) => item.id)
    },
    {
      id: "logs",
      title: "Checked recent logs",
      status: "completed",
      summary: `Reviewed ${input.logs.length} recent log records for correlated failures.`,
      query: "SELECT ... FROM otel_logs ORDER BY Timestamp DESC",
      evidenceIds: input.evidence.filter((item) => item.id.startsWith("log:")).map((item) => item.id)
    },
    {
      id: "metrics",
      title: "Checked checkout failure metrics",
      status: "completed",
      summary: `Read ${input.metrics.length} sum metric points for demo.checkout.failures.`,
      query: "SELECT ... FROM otel_metrics_sum WHERE MetricName = 'demo.checkout.failures'",
      evidenceIds: input.evidence.filter((item) => item.id.startsWith("metric:")).map((item) => item.id)
    }
  ];
}

function createInvestigationId() {
  return `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
