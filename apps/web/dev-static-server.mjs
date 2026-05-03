import http from "node:http";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
const apiUrl = process.env.NEXT_PUBLIC_SIGNALPILOT_API_URL ?? "http://localhost:4000";

const html = String.raw`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>SignalPilot</title>
    <style>
      :root {
        --bg: #f6f7f4;
        --panel: #ffffff;
        --panel-muted: #f0f4f1;
        --ink: #1f2a2e;
        --muted: #637074;
        --line: #dce3dd;
        --green: #237a5b;
        --green-strong: #105d45;
        --blue: #2368a2;
        --red: #b6423a;
        --shadow: 0 18px 50px rgba(31, 42, 46, 0.09);
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: var(--bg);
        color: var(--ink);
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      button, input { font: inherit; }
      .shell { min-height: 100vh; padding: 24px; }
      .topbar, .workbench { margin: 0 auto; max-width: 1280px; }
      .topbar { align-items: center; display: flex; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
      .brand { align-items: center; display: flex; gap: 10px; font-size: 19px; font-weight: 760; }
      .brand-mark { align-items: center; background: var(--green); border-radius: 8px; color: #fff; display: grid; height: 34px; place-items: center; width: 34px; }
      .status-strip { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
      .status-item { align-items: center; background: rgba(255,255,255,0.68); border: 1px solid var(--line); border-radius: 8px; color: var(--muted); display: flex; gap: 7px; min-height: 34px; padding: 7px 10px; }
      .status-item strong { color: var(--green-strong); font-size: 12px; text-transform: uppercase; }
      .question-panel, .panel { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; box-shadow: var(--shadow); }
      .question-panel { padding: 18px; }
      label { color: var(--muted); display: block; font-size: 13px; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; }
      .ask-row { align-items: center; background: var(--panel-muted); border: 1px solid #cdd9d0; border-radius: 8px; display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr) auto; min-height: 58px; padding: 8px; }
      .ask-row input { background: transparent; border: 0; color: var(--ink); min-width: 0; outline: 0; padding-left: 8px; }
      .ask-row button, .chips button { border-radius: 8px; cursor: pointer; min-height: 40px; white-space: nowrap; }
      .ask-row button { background: var(--green); border: 1px solid var(--green); color: #fff; font-weight: 740; padding: 0 14px; }
      .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
      .chips button { background: #fff; border: 1px solid var(--line); color: var(--muted); padding: 0 11px; }
      .grid { display: grid; gap: 16px; grid-template-columns: 1.35fr 0.85fr 0.85fr; margin-top: 16px; }
      .panel { min-height: 166px; padding: 16px; }
      .primary { grid-column: span 2; }
      .wide { grid-column: span 2; }
      .panel-header { align-items: center; display: flex; gap: 8px; margin-bottom: 14px; }
      .panel-header h2 { font-size: 15px; line-height: 1.2; margin: 0; }
      .conclusion { font-size: 24px; font-weight: 720; line-height: 1.32; margin: 0; }
      .run-state { border-radius: 999px; color: var(--muted); display: inline-block; font-size: 12px; font-weight: 800; margin-bottom: 16px; padding: 5px 9px; text-transform: uppercase; }
      .running { background: #fff5db; color: #a06916; }
      .completed { background: #e4f4ea; color: var(--green-strong); }
      .failed { background: #fbe5e3; color: var(--red); }
      .list { display: grid; gap: 8px; }
      .row { align-items: center; background: var(--panel-muted); border: 1px solid #dce7df; border-radius: 8px; display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr) auto; min-height: 42px; padding: 9px 10px; }
      .span-row { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) auto; }
      .row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .row strong { color: var(--green-strong); }
      .evidence-card { border: 1px solid var(--line); border-radius: 8px; display: grid; gap: 9px; min-height: 118px; padding: 12px; }
      .evidence-card h3, .evidence-card p { margin: 0; }
      .evidence-card h3 { font-size: 15px; margin-top: 5px; }
      .evidence-card p, .empty, .muted { color: var(--muted); }
      .kind { color: var(--blue); font-size: 12px; font-weight: 800; text-transform: uppercase; }
      .metric strong { display: block; font-size: 42px; line-height: 1; }
      @media (max-width: 920px) {
        .shell { padding: 16px; }
        .topbar { align-items: flex-start; flex-direction: column; }
        .grid { grid-template-columns: 1fr; }
        .primary, .wide { grid-column: span 1; }
        .conclusion { font-size: 20px; }
      }
    </style>
  </head>
  <body>
    <main class="shell">
      <section class="topbar">
        <div class="brand"><span class="brand-mark">S</span><span>SignalPilot</span></div>
        <div class="status-strip">
          <div class="status-item"><span>ClickHouse</span><strong>ready</strong></div>
          <div class="status-item"><span>OTel</span><strong>live</strong></div>
        </div>
      </section>
      <section class="workbench">
        <div class="question-panel">
          <form id="form">
            <label for="question">Investigate</label>
            <div class="ask-row">
              <input id="question" value="Why is checkout slow?" placeholder="Ask about production behavior" />
              <button id="run" type="submit">Run</button>
            </div>
          </form>
          <div class="chips">
            <button type="button" data-question="Why is checkout slow?">Why is checkout slow?</button>
            <button type="button" data-question="Which service has the slowest spans?">Which service has the slowest spans?</button>
            <button type="button" data-question="What errors happened in the last hour?">What errors happened in the last hour?</button>
          </div>
        </div>
        <div class="grid">
          <section class="panel primary">
            <div class="panel-header"><h2>Conclusion</h2></div>
            <span id="state" class="run-state">idle</span>
            <p id="conclusion" class="conclusion">Ready for the first investigation.</p>
          </section>
          <section class="panel">
            <div class="panel-header"><h2>Services</h2></div>
            <div id="services" class="list"><p class="empty">No services loaded</p></div>
          </section>
          <section class="panel wide">
            <div class="panel-header"><h2>Slow Spans</h2></div>
            <div id="spans" class="list"><p class="empty">No spans loaded</p></div>
          </section>
          <section class="panel">
            <div class="panel-header"><h2>Evidence</h2></div>
            <div id="evidence" class="list"><p class="empty">No evidence loaded</p></div>
          </section>
          <section class="panel metric">
            <div class="panel-header"><h2>Errors</h2></div>
            <strong id="errors">0</strong><span class="muted">error spans</span>
          </section>
          <section class="panel metric">
            <div class="panel-header"><h2>Metrics</h2></div>
            <strong id="metrics">0</strong><span class="muted">checkout failures</span>
          </section>
        </div>
      </section>
    </main>
    <script>
      const API_URL = ${JSON.stringify(apiUrl)};
      const state = document.querySelector("#state");
      const conclusion = document.querySelector("#conclusion");
      const question = document.querySelector("#question");
      const form = document.querySelector("#form");
      const run = document.querySelector("#run");

      document.querySelectorAll("[data-question]").forEach((button) => {
        button.addEventListener("click", () => {
          question.value = button.dataset.question;
        });
      });

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        state.textContent = "running";
        state.className = "run-state running";
        run.disabled = true;
        try {
          const snapshot = await loadSnapshot(question.value);
          render(snapshot);
          state.textContent = "completed";
          state.className = "run-state completed";
        } catch (error) {
          state.textContent = "failed";
          state.className = "run-state failed";
          conclusion.textContent = "API request failed: " + (error && error.message ? error.message : String(error));
        } finally {
          run.disabled = false;
        }
      });

      async function loadSnapshot(text) {
        const body = {
          question: text,
          minutes: 60,
          limit: 20
        };
        if (text.toLowerCase().includes("checkout")) body.service = "signalpilot-demo-checkout";
        const result = await post("/investigations", body);
        return result.data;
      }

      async function get(path) {
        const response = await fetch(API_URL + path, { headers: { accept: "application/json" } });
        if (!response.ok) throw new Error(response.status + " " + response.statusText);
        return response.json();
      }

      async function post(path, body) {
        const response = await fetch(API_URL + path, {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(body)
        });
        if (!response.ok) throw new Error(response.status + " " + response.statusText);
        return response.json();
      }

      function render(snapshot) {
        const failures = Math.round(snapshot.metrics.reduce((total, item) => total + Number(item.value || 0), 0));
        conclusion.textContent = snapshot.conclusion.summary + " Confidence: " + snapshot.conclusion.confidence + ". " + failures + " checkout failure metric points were returned.";
        document.querySelector("#services").innerHTML = snapshot.services.slice(0, 6).map((service) => '<div class="row"><span>' + escapeHtml(service.serviceName) + '</span><strong>' + Number(service.spanCount).toLocaleString() + '</strong></div>').join("") || '<p class="empty">No services loaded</p>';
        document.querySelector("#spans").innerHTML = snapshot.slowSpans.slice(0, 8).map((span) => '<div class="row span-row"><span>' + escapeHtml(span.spanName) + '</span><span>' + escapeHtml(span.serviceName) + '</span><strong>' + Math.round(span.durationMs) + 'ms</strong></div>').join("") || '<p class="empty">No spans loaded</p>';
        document.querySelector("#evidence").innerHTML = snapshot.evidence.slice(0, 5).map((item) => '<article class="evidence-card"><div><span class="kind">' + escapeHtml(item.kind) + '</span><h3>' + escapeHtml(item.title) + '</h3></div><p>' + escapeHtml(item.summary) + '</p></article>').join("") || '<p class="empty">No evidence loaded</p>';
        document.querySelector("#errors").textContent = snapshot.errorSpans.length.toLocaleString();
        document.querySelector("#metrics").textContent = failures.toLocaleString();
      }

      function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
      }
    </script>
  </body>
</html>`;

const server = http.createServer((request, response) => {
  if (request.url === "/" || request.url?.startsWith("/?")) {
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    });
    response.end(html);
    return;
  }

  response.writeHead(404, {
    "content-type": "text/plain; charset=utf-8"
  });
  response.end("Not found");
});

server.listen(port, host, () => {
  console.log(`SignalPilot web prototype listening on http://${host}:${port}`);
});
