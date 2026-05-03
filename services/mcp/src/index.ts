import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type {
  CreateInvestigationRequest,
  InvestigationResult,
  RecentLog,
  ServiceSummary,
  SlowSpan,
  ErrorSpan,
  SumMetricPoint
} from "@signalpilot/schema";
import { z } from "zod";

const API_URL = process.env.SIGNALPILOT_API_URL ?? "http://localhost:4000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { accept: "application/json", "content-type": "application/json" },
    ...init
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`SignalPilot API ${response.status}: ${text}`);
  }
  return response.json() as Promise<T>;
}

function buildQueryString(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) qs.set(key, String(value));
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

const server = new Server(
  { name: "signalpilot", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "ask_signalpilot",
      description:
        "Run a natural-language investigation against live OpenTelemetry data in ClickHouse. " +
        "Returns a conclusion, confidence level, evidence cards, slow spans, error spans, logs, and metrics. " +
        "Use this when you want to answer a production question such as 'Why is checkout slow?' or " +
        "'What caused the payment errors in the last hour?'",
      inputSchema: {
        type: "object",
        properties: {
          question: {
            type: "string",
            description: "The production question to investigate (e.g. 'Why is checkout slow?')"
          },
          minutes: {
            type: "number",
            description: "Look-back window in minutes (default: 60, max: 1440)"
          },
          limit: {
            type: "number",
            description: "Maximum number of spans/logs to fetch per query (default: 20, max: 100)"
          },
          service: {
            type: "string",
            description: "Restrict the investigation to a single service name (optional)"
          }
        },
        required: ["question"]
      }
    },
    {
      name: "list_services",
      description:
        "List all services that have sent traces to SignalPilot. " +
        "Returns service names, first/last seen timestamps, and span counts. " +
        "Useful for exploring what is instrumented before asking a more targeted question.",
      inputSchema: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "Maximum number of services to return (default: 100, max: 500)"
          }
        }
      }
    },
    {
      name: "search_logs",
      description:
        "Fetch recent log records from ClickHouse. " +
        "Returns timestamp, service name, severity, body text, and trace/span IDs. " +
        "Use this to look for warnings, errors, or specific log messages within a time window.",
      inputSchema: {
        type: "object",
        properties: {
          minutes: {
            type: "number",
            description: "Look-back window in minutes (default: 60, max: 1440)"
          },
          limit: {
            type: "number",
            description: "Maximum number of log records to return (default: 50, max: 500)"
          },
          service: {
            type: "string",
            description: "Filter logs to a single service name (optional)"
          }
        }
      }
    },
    {
      name: "search_traces",
      description:
        "Search for slow or error spans in ClickHouse. " +
        "Set mode='slow' to rank by duration (highest first) or mode='errors' to return only error-status spans. " +
        "Returns trace ID, span ID, service, span name, duration, and status.",
      inputSchema: {
        type: "object",
        properties: {
          mode: {
            type: "string",
            enum: ["slow", "errors"],
            description: "'slow' returns spans ranked by duration; 'errors' returns spans with StatusCode=Error"
          },
          minutes: {
            type: "number",
            description: "Look-back window in minutes (default: 60, max: 1440)"
          },
          limit: {
            type: "number",
            description: "Maximum number of spans to return (default: 50, max: 500)"
          },
          service: {
            type: "string",
            description: "Filter spans to a single service name (optional)"
          }
        },
        required: ["mode"]
      }
    },
    {
      name: "query_metrics",
      description:
        "Query sum metric data points from ClickHouse. " +
        "Returns timestamp, service, metric name, and numeric value. " +
        "Useful for checking counters such as checkout failure counts or request rates.",
      inputSchema: {
        type: "object",
        properties: {
          minutes: {
            type: "number",
            description: "Look-back window in minutes (default: 60, max: 1440)"
          },
          limit: {
            type: "number",
            description: "Maximum number of data points to return (default: 50, max: 500)"
          },
          service: {
            type: "string",
            description: "Filter metrics to a single service name (optional)"
          },
          metricName: {
            type: "string",
            description: "Filter by exact metric name (e.g. 'demo.checkout.failures') (optional)"
          }
        }
      }
    },
    {
      name: "get_investigation",
      description:
        "Retrieve a previously run investigation result by its ID. " +
        "The ID is returned by ask_signalpilot. " +
        "Use this to retrieve a cached result without re-running the investigation.",
      inputSchema: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description: "The investigation ID returned by ask_signalpilot"
          }
        },
        required: ["id"]
      }
    }
  ]
}));

const AskInputSchema = z.object({
  question: z.string().min(1),
  minutes: z.number().int().min(1).max(1440).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  service: z.string().optional()
});

const WindowInputSchema = z.object({
  minutes: z.number().int().min(1).max(1440).optional(),
  limit: z.number().int().min(1).max(500).optional(),
  service: z.string().optional()
});

const SearchTracesInputSchema = WindowInputSchema.extend({
  mode: z.enum(["slow", "errors"])
});

const MetricInputSchema = WindowInputSchema.extend({
  metricName: z.string().optional()
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "ask_signalpilot": {
      const input = AskInputSchema.parse(args);
      const body: CreateInvestigationRequest = {
        question: input.question,
        minutes: input.minutes ?? 60,
        limit: input.limit ?? 20,
        service: input.service
      };
      const result = await apiFetch<{ data: InvestigationResult }>("/investigations", {
        method: "POST",
        body: JSON.stringify(body)
      });
      const inv = result.data;
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                id: inv.id,
                question: inv.question,
                conclusion: inv.conclusion,
                steps: inv.steps,
                evidence: inv.evidence,
                services: inv.services.slice(0, 10),
                slowSpans: inv.slowSpans.slice(0, 10),
                errorSpans: inv.errorSpans.slice(0, 10),
                logs: inv.logs.slice(0, 10),
                metrics: inv.metrics.slice(0, 10)
              },
              null,
              2
            )
          }
        ]
      };
    }

    case "list_services": {
      const input = z.object({ limit: z.number().int().min(1).max(500).optional() }).parse(args ?? {});
      const qs = buildQueryString({ limit: input.limit ?? 100 });
      const result = await apiFetch<{ data: ServiceSummary[] }>(`/services${qs}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result.data, null, 2) }]
      };
    }

    case "search_logs": {
      const input = WindowInputSchema.parse(args ?? {});
      const qs = buildQueryString({
        minutes: input.minutes ?? 60,
        limit: input.limit ?? 50,
        service: input.service
      });
      const result = await apiFetch<{ data: RecentLog[] }>(`/logs/recent${qs}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result.data, null, 2) }]
      };
    }

    case "search_traces": {
      const input = SearchTracesInputSchema.parse(args);
      const qs = buildQueryString({
        minutes: input.minutes ?? 60,
        limit: input.limit ?? 50,
        service: input.service
      });
      const path = input.mode === "errors" ? `/traces/errors${qs}` : `/traces/slow${qs}`;
      const result = await apiFetch<{ data: SlowSpan[] | ErrorSpan[] }>(path);
      return {
        content: [{ type: "text", text: JSON.stringify(result.data, null, 2) }]
      };
    }

    case "query_metrics": {
      const input = MetricInputSchema.parse(args ?? {});
      const qs = buildQueryString({
        minutes: input.minutes ?? 60,
        limit: input.limit ?? 50,
        service: input.service,
        metricName: input.metricName
      });
      const result = await apiFetch<{ data: SumMetricPoint[] }>(`/metrics/sum${qs}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result.data, null, 2) }]
      };
    }

    case "get_investigation": {
      const input = z.object({ id: z.string().min(1) }).parse(args);
      const result = await apiFetch<{ data: InvestigationResult }>(`/investigations/${encodeURIComponent(input.id)}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result.data, null, 2) }]
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
