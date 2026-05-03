# SignalPilot Demo App

Local app that generates predictable OpenTelemetry logs, traces, and metrics for the demo investigation flow.

The demo app should create a repeatable incident:

- Checkout latency increases.
- Payment service calls become slow or fail.
- Logs include warning and error patterns.
- Traces show the slow span.
- Metrics expose latency and error-rate changes.

## Behavior

The app exposes:

- `GET /health`
- `POST /checkout`

It also generates synthetic checkout traffic once per second. Every small cycle includes a normal window and an incident window. During the incident window, `payment.charge` becomes slow, checkout returns `503`, and logs mention a payment provider timeout.
