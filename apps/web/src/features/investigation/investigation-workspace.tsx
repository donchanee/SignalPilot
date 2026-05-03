"use client";

import type { InvestigationSnapshot } from "@/features/investigation/api";
import { fetchInvestigationSnapshot } from "@/features/investigation/api";
import { Activity, AlertTriangle, Clock3, Database, FileText, Loader2, Search, Server, Sparkles } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

const sampleQuestions = [
  "Why is checkout slow?",
  "Which service has the slowest spans?",
  "What errors happened in the last hour?"
];

export function InvestigationWorkspace() {
  const [question, setQuestion] = useState(sampleQuestions[0]);
  const [snapshot, setSnapshot] = useState<InvestigationSnapshot | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "completed" | "failed">("idle");
  const [error, setError] = useState<string | null>(null);

  const conclusion = useMemo(() => summarize(snapshot), [snapshot]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("running");
    setError(null);

    try {
      const nextSnapshot = await fetchInvestigationSnapshot(question);
      setSnapshot(nextSnapshot);
      setStatus("completed");
    } catch (caught) {
      setStatus("failed");
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  return (
    <main className="shell">
      <section className="topbar" aria-label="SignalPilot header">
        <div className="brand">
          <span className="brand-mark">
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <span>SignalPilot</span>
        </div>
        <div className="status-strip">
          <StatusItem icon={<Database size={15} />} label="ClickHouse" state="ready" />
          <StatusItem icon={<Activity size={15} />} label="OTel" state="live" />
        </div>
      </section>

      <section className="workbench">
        <div className="question-panel">
          <form onSubmit={submit} className="question-form">
            <label htmlFor="question">Investigate</label>
            <div className="ask-row">
              <Search size={20} aria-hidden="true" />
              <input
                id="question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask about production behavior"
              />
              <button type="submit" disabled={status === "running" || question.trim().length === 0}>
                {status === "running" ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <Sparkles size={18} aria-hidden="true" />}
                Run
              </button>
            </div>
          </form>

          <div className="chips" aria-label="Example questions">
            {sampleQuestions.map((sample) => (
              <button key={sample} type="button" onClick={() => setQuestion(sample)}>
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div className="result-grid">
          <section className="primary-panel">
            <PanelHeader icon={<AlertTriangle size={18} />} title="Conclusion" />
            {error ? <ErrorState message={error} /> : <Conclusion status={status} text={conclusion} />}
          </section>

          <section className="signal-panel">
            <PanelHeader icon={<Server size={18} />} title="Services" />
            <div className="service-list">
              {(snapshot?.services ?? []).slice(0, 6).map((service) => (
                <div className="service-row" key={service.serviceName}>
                  <span>{service.serviceName}</span>
                  <strong>{service.spanCount.toLocaleString()}</strong>
                </div>
              ))}
              {!snapshot?.services.length ? <EmptyLine text="No services loaded" /> : null}
            </div>
          </section>

          <section className="wide-panel">
            <PanelHeader icon={<Clock3 size={18} />} title="Slow Spans" />
            <div className="table-like">
              {(snapshot?.slowSpans ?? []).slice(0, 8).map((span) => (
                <div className="span-row" key={`${span.traceId}-${span.spanId}`}>
                  <span>{span.spanName}</span>
                  <span>{span.serviceName}</span>
                  <strong>{Math.round(span.durationMs)}ms</strong>
                </div>
              ))}
              {!snapshot?.slowSpans.length ? <EmptyLine text="No spans loaded" /> : null}
            </div>
          </section>

          <section className="evidence-panel">
            <PanelHeader icon={<FileText size={18} />} title="Evidence" />
            <div className="evidence-list">
              {(snapshot?.evidence ?? []).slice(0, 5).map((item) => (
                <article className="evidence-card" key={item.id}>
                  <div>
                    <span className="evidence-kind">{item.kind}</span>
                    <h3>{item.title}</h3>
                  </div>
                  <p>{item.summary}</p>
                </article>
              ))}
              {!snapshot?.evidence.length ? <EmptyLine text="No evidence loaded" /> : null}
            </div>
          </section>

          <section className="compact-panel">
            <PanelHeader icon={<AlertTriangle size={18} />} title="Errors" />
            <MetricNumber value={snapshot?.errorSpans.length ?? 0} label="error spans" />
          </section>

          <section className="compact-panel">
            <PanelHeader icon={<Activity size={18} />} title="Metrics" />
            <MetricNumber value={sumMetricValues(snapshot?.metrics ?? [])} label="checkout failures" />
          </section>
        </div>
      </section>
    </main>
  );
}

function PanelHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="panel-header">
      <span aria-hidden="true">{icon}</span>
      <h2>{title}</h2>
    </div>
  );
}

function StatusItem({ icon, label, state }: { icon: React.ReactNode; label: string; state: string }) {
  return (
    <div className="status-item">
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <strong>{state}</strong>
    </div>
  );
}

function Conclusion({ status, text }: { status: string; text: string }) {
  return (
    <div className="conclusion">
      <span className={`run-state ${status}`}>{status}</span>
      <p>{text}</p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="error-state">
      <strong>Request failed</strong>
      <p>{message}</p>
    </div>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <p className="empty-line">{text}</p>;
}

function MetricNumber({ value, label }: { value: number; label: string }) {
  return (
    <div className="metric-number">
      <strong>{value.toLocaleString()}</strong>
      <span>{label}</span>
    </div>
  );
}

function summarize(snapshot: InvestigationSnapshot | null) {
  if (!snapshot) {
    return "Ready for the first investigation.";
  }

  const slowest = snapshot.slowSpans[0];
  const failures = sumMetricValues(snapshot.metrics);

  if (!slowest) {
    return snapshot.conclusion.summary;
  }

  return `${snapshot.conclusion.summary} Confidence: ${snapshot.conclusion.confidence}. ${failures} checkout failure metric points were returned.`;
}

function sumMetricValues(metrics: { value: number }[]) {
  return Math.round(metrics.reduce((total, metric) => total + metric.value, 0));
}
