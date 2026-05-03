import { z } from "zod";

export const TimeRangeSchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime()
});

export type TimeRange = z.infer<typeof TimeRangeSchema>;

export const EvidenceKindSchema = z.enum(["log", "trace", "metric", "deployment", "query"]);

export type EvidenceKind = z.infer<typeof EvidenceKindSchema>;

export const EvidenceSchema = z.object({
  id: z.string(),
  kind: EvidenceKindSchema,
  title: z.string(),
  summary: z.string(),
  query: z.string().optional(),
  href: z.string().optional(),
  timeRange: TimeRangeSchema.optional(),
  attributes: z.record(z.union([z.string(), z.number(), z.boolean()])).optional()
});

export type Evidence = z.infer<typeof EvidenceSchema>;

export const InvestigationStepStatusSchema = z.enum(["completed", "skipped", "failed"]);

export type InvestigationStepStatus = z.infer<typeof InvestigationStepStatusSchema>;

export const InvestigationStepSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: InvestigationStepStatusSchema,
  summary: z.string(),
  query: z.string().optional(),
  evidenceIds: z.array(z.string()).default([])
});

export type InvestigationStep = z.infer<typeof InvestigationStepSchema>;

export const ServiceSummarySchema = z.object({
  serviceName: z.string(),
  firstSeenAt: z.string().datetime().nullable(),
  lastSeenAt: z.string().datetime().nullable(),
  spanCount: z.number()
});

export type ServiceSummary = z.infer<typeof ServiceSummarySchema>;

export const RecentLogSchema = z.object({
  occurredAt: z.string().datetime(),
  serviceName: z.string(),
  severity: z.string(),
  body: z.string(),
  traceId: z.string().nullable(),
  spanId: z.string().nullable(),
  attributes: z.record(z.unknown()).optional()
});

export type RecentLog = z.infer<typeof RecentLogSchema>;

export const SlowSpanSchema = z.object({
  occurredAt: z.string().datetime(),
  serviceName: z.string(),
  traceId: z.string(),
  spanId: z.string(),
  spanName: z.string(),
  durationMs: z.number(),
  statusCode: z.string(),
  attributes: z.record(z.unknown()).optional()
});

export type SlowSpan = z.infer<typeof SlowSpanSchema>;

export const ErrorSpanSchema = SlowSpanSchema.extend({
  statusMessage: z.string()
});

export type ErrorSpan = z.infer<typeof ErrorSpanSchema>;

export const SumMetricPointSchema = z.object({
  occurredAt: z.string().datetime(),
  serviceName: z.string(),
  metricName: z.string(),
  value: z.number(),
  attributes: z.record(z.unknown()).optional()
});

export type SumMetricPoint = z.infer<typeof SumMetricPointSchema>;

export const InvestigationConclusionSchema = z.object({
  summary: z.string(),
  confidence: z.enum(["low", "medium", "high"]),
  suspectedCause: z.string().optional(),
  nextActions: z.array(z.string()).default([])
});

export type InvestigationConclusion = z.infer<typeof InvestigationConclusionSchema>;

export const InvestigationStatusSchema = z.enum(["completed", "failed"]);

export type InvestigationStatus = z.infer<typeof InvestigationStatusSchema>;

export const QueryWindowSchema = z.object({
  minutes: z.coerce.number().int().min(1).max(24 * 60).default(60),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  service: z.string().min(1).optional()
});

export type QueryWindow = z.infer<typeof QueryWindowSchema>;

export const MetricQuerySchema = QueryWindowSchema.extend({
  metricName: z.string().min(1).optional()
});

export type MetricQuery = z.infer<typeof MetricQuerySchema>;

export const CreateInvestigationRequestSchema = z.object({
  question: z.string().min(1),
  minutes: z.coerce.number().int().min(1).max(24 * 60).default(60),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  service: z.string().min(1).optional()
});

export type CreateInvestigationRequest = z.infer<typeof CreateInvestigationRequestSchema>;

export const InvestigationResultSchema = z.object({
  id: z.string(),
  question: z.string(),
  status: InvestigationStatusSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  service: z.string().optional(),
  window: QueryWindowSchema,
  conclusion: InvestigationConclusionSchema,
  steps: z.array(InvestigationStepSchema),
  evidence: z.array(EvidenceSchema),
  services: z.array(ServiceSummarySchema),
  logs: z.array(RecentLogSchema),
  slowSpans: z.array(SlowSpanSchema),
  errorSpans: z.array(ErrorSpanSchema),
  metrics: z.array(SumMetricPointSchema)
});

export type InvestigationResult = z.infer<typeof InvestigationResultSchema>;

export const HealthSchema = z.object({
  ok: z.boolean(),
  service: z.literal("signalpilot-api"),
  clickhouse: z.object({
    ok: z.boolean(),
    error: z.string().optional()
  })
});

export type Health = z.infer<typeof HealthSchema>;

export function inferService(question: string): string | undefined {
  return question.toLowerCase().includes("checkout") ? "signalpilot-demo-checkout" : undefined;
}
