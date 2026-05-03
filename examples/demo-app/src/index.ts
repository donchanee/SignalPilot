import "./telemetry.js";

import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";
import { SeverityNumber } from "@opentelemetry/api-logs";
import fastify from "fastify";
import { appLogger, startTelemetry, stopTelemetry } from "./telemetry.js";

const port = Number(process.env.PORT ?? 8080);
const tracer = trace.getTracer("signalpilot-demo-app");
const meter = metrics.getMeter("signalpilot-demo-app");
const checkoutDuration = meter.createHistogram("demo.checkout.duration", {
  description: "Synthetic checkout request duration",
  unit: "ms"
});
const checkoutRequests = meter.createCounter("demo.checkout.requests", {
  description: "Synthetic checkout request count"
});
const checkoutFailures = meter.createCounter("demo.checkout.failures", {
  description: "Synthetic checkout failure count"
});
const app = fastify({ logger: true });

let requestCount = 0;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isIncidentWindow() {
  return requestCount % 12 >= 6;
}

async function reserveInventory() {
  return tracer.startActiveSpan("inventory.reserve", async (span) => {
    span.setAttributes({
      "signalpilot.demo.step": "inventory",
      "inventory.sku": "SKU-1234"
    });
    await sleep(25 + Math.round(Math.random() * 35));
    span.end();
  });
}

async function chargePayment(incident: boolean) {
  return tracer.startActiveSpan("payment.charge", async (span) => {
    const latency = incident ? 900 + Math.round(Math.random() * 700) : 80 + Math.round(Math.random() * 70);
    span.setAttributes({
      "signalpilot.demo.step": "payment",
      "peer.service": "stripe",
      "http.request.method": "POST",
      "url.path": "/v1/charges",
      "payment.provider": "stripe",
      "payment.latency_mode": incident ? "slow" : "normal"
    });

    await sleep(latency);

    if (incident) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: "stripe timeout"
      });
      span.recordException(new Error("stripe timeout after 1000ms"));
      appLogger.emit({
        severityNumber: SeverityNumber.WARN,
        severityText: "WARN",
        body: "Stripe charge latency exceeded checkout budget",
        attributes: {
          "signalpilot.demo.incident": true,
          "payment.provider": "stripe",
          "payment.latency_ms": latency
        }
      });
    }

    span.end();
  });
}

app.get("/health", async () => ({
  ok: true,
  service: "signalpilot-demo-checkout"
}));

app.post("/checkout", async (_request, reply) => {
  requestCount += 1;
  const incident = isIncidentWindow();
  const startedAt = Date.now();

  return tracer.startActiveSpan("checkout.request", async (span) => {
    span.setAttributes({
      "signalpilot.demo.incident": incident,
      "http.route": "/checkout",
      "checkout.request_count": requestCount
    });

    try {
      await reserveInventory();
      await chargePayment(incident);

      if (incident) {
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: "checkout slowed by payment provider timeout"
        });
        appLogger.emit({
          severityNumber: SeverityNumber.ERROR,
          severityText: "ERROR",
          body: "Checkout request failed after payment provider timeout",
          attributes: {
            "signalpilot.demo.incident": true,
            "checkout.failure_reason": "payment_provider_timeout"
          }
        });
        checkoutFailures.add(1, {
          "failure.reason": "payment_provider_timeout"
        });
        return reply.code(503).send({
          ok: false,
          error: "payment_provider_timeout"
        });
      }

      appLogger.emit({
        severityNumber: SeverityNumber.INFO,
        severityText: "INFO",
        body: "Checkout completed",
        attributes: {
          "signalpilot.demo.incident": false
        }
      });

      return {
        ok: true,
        orderId: `ord_${requestCount.toString().padStart(4, "0")}`
      };
    } finally {
      checkoutRequests.add(1, {
        "signalpilot.demo.incident": incident
      });
      checkoutDuration.record(Date.now() - startedAt, {
        "signalpilot.demo.incident": incident
      });
      span.end();
    }
  });
});

async function runTrafficLoop() {
  while (true) {
    await app.inject({
      method: "POST",
      url: "/checkout"
    });
    await sleep(1000);
  }
}

async function main() {
  await startTelemetry();
  await app.listen({ host: "0.0.0.0", port });
  app.log.info(`SignalPilot demo app listening on ${port}`);
  void runTrafficLoop();
}

process.on("SIGTERM", async () => {
  await app.close();
  await stopTelemetry();
  process.exit(0);
});

void main();
