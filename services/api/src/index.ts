import cors from "@fastify/cors";
import { createSignalPilotAgentFromEnv } from "@signalpilot/agent";
import { createSignalPilotQueryClient } from "@signalpilot/query";
import { CreateInvestigationRequestSchema, MetricQuerySchema, QueryWindowSchema, type InvestigationResult } from "@signalpilot/schema";
import fastify from "fastify";
import { z } from "zod";

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "0.0.0.0";
const app = fastify({
  logger: true
});

const queryClient = createSignalPilotQueryClient();
const agent = createSignalPilotAgentFromEnv(queryClient);
const investigations = new Map<string, InvestigationResult>();

await app.register(cors, {
  origin: process.env.CORS_ORIGIN ?? (process.env.NODE_ENV === 'development')
});

app.get("/health", async (_request, reply) => {
  const clickhouse = await queryClient.ping();
  if (!clickhouse.ok) {
    return reply.code(503).send({ ok: false, service: "signalpilot-api", clickhouse });
  }
  return {
    ok: true,
    service: "signalpilot-api",
    clickhouse
  };
});

app.get("/services", async (request) => {
  const params = z
    .object({
      limit: z.coerce.number().int().min(1).max(500).default(100)
    })
    .parse(request.query);

  return {
    data: await queryClient.listServices(params.limit)
  };
});

app.get("/logs/recent", async (request) => {
  const window = QueryWindowSchema.parse(request.query);
  return {
    data: await queryClient.listRecentLogs(window)
  };
});

app.get("/traces/slow", async (request) => {
  const window = QueryWindowSchema.parse(request.query);
  return {
    data: await queryClient.listSlowSpans(window)
  };
});

app.get("/traces/errors", async (request) => {
  const window = QueryWindowSchema.parse(request.query);
  return {
    data: await queryClient.listErrorSpans(window)
  };
});

app.get("/metrics/sum", async (request) => {
  const window = MetricQuerySchema.parse(request.query);
  return {
    data: await queryClient.listSumMetrics(window)
  };
});

app.get("/evidence/slow-spans", async (request) => {
  const window = QueryWindowSchema.parse(request.query);
  return {
    data: await queryClient.buildSlowSpanEvidence(window)
  };
});

app.post("/investigations", async (request) => {
  const input = CreateInvestigationRequestSchema.parse(request.body);
  const result = await agent.investigate(input);
  investigations.set(result.id, result);

  return {
    data: result
  };
});

app.get("/investigations/:id", async (request, reply) => {
  const params = z
    .object({
      id: z.string().min(1)
    })
    .parse(request.params);
  const result = investigations.get(params.id);

  if (!result) {
    return reply.code(404).send({
      error: "not_found",
      message: `Investigation ${params.id} was not found.`
    });
  }

  return {
    data: result
  };
});

app.setErrorHandler((error, _request, reply) => {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({
      error: "invalid_request",
      issues: error.issues
    });
  }

  app.log.error(error);
  return reply.code(500).send({
    error: "internal_error",
    message: error instanceof Error ? error.message : String(error)
  });
});

await app.listen({ host, port });
