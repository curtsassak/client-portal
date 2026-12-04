"use client";

import { useState } from "react";
import { CHECKPOINTS } from "@/lib/prompts/checkpoints";
import type { Report } from "@/lib/report";

const MARK = { done: "✓", partial: "◐", missing: "○" } as const;
const MOMENTUM = { moving: { text: "Moving", cls: "ok" }, slow: { text: "Slow", cls: "gold" }, stuck: { text: "Stuck", cls: "alert" } } as const;

export default function ProgressReport({ email, initial, messages }: { email: string; initial: Report | null; messages: number }) {
  const [report, setReport] = useState<Report | null>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const j = await res.json();
      if (!j.ok) setMsg(j.message || "Couldn't build the report.");
      else {
        setReport(j.report);
        if (!j.saved) setMsg("Report built but not saved. Run the report SQL in Supabase so it's kept between visits.");
      }
    } catch {
      setMsg("Couldn't reach the server. Try again.");
    }
    setBusy(false);
  }

  const stale = report && messages > report.message_count;
  const fmt = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
  const done = report ? report.checkpoints.filter((c) => c.status === "done").length : 0;

  return (
    <section className="panel report">
      <div className="goals-head">
        <div>
          <h3>Session prep</h3>
          <p className="muted small">
            {report ? `Built ${fmt(report.generated_at)} from ${report.message_count} messages.${stale ? ` ${messages - report.message_count} new since then.` : ""}` : "Reads their conversation and saved documents, grades them against the checkpoints, and gives you questions to open with. Takes about 30–60 seconds."}
          </p>
        </div>
        <button className="btn primary" type="button" onClick={run} disabled={busy}>
          {busy ? "Reading their work…" : report ? "Refresh report" : "Prep my session"}
        </button>
      </div>
      {msg && <p className="err">{msg}</p>}

      {report && (
        <div className="report-body">
          <div className="report-top">
            <span className={`pill ${MOMENTUM[report.momentum]?.cls || ""}`}>{MOMENTUM[report.momentum]?.text || report.momentum}</span>
            <span className="pill">{done}/{CHECKPOINTS.length} checkpoints</span>
            <span className="muted small">{report.where}</span>
          </div>
          <p>{report.read}</p>
          {report.stuck_on && <p><strong>Stuck on:</strong> {report.stuck_on}</p>}

          {report.questions.length > 0 && (
            <div className="report-block">
              <h4>Open the session with</h4>
              <ol>{report.questions.map((q, i) => <li key={i}>{q}</li>)}</ol>
            </div>
          )}

          <div className="report-grid">
            <div className="report-block">
              <h4>Target</h4>
              <p>{report.target.primary || <span className="muted">No primary target yet.</span>}</p>
              {report.target.backup && <p className="small"><span className="muted">Backup:</span> {report.target.backup}</p>}
              {report.target.other_directions.length > 0 && <p className="small"><span className="muted">Still on the table:</span> {report.target.other_directions.join("; ")}</p>}
              <p className="small"><span className="muted">Kill list:</span> {report.kill_list.length ? report.kill_list.join("; ") : "none yet"}</p>
            </div>
            <div className="report-block">
              <h4>Employer pain points</h4>
              {report.pain_points.length ? (
                <ul className="plain">
                  {report.pain_points.map((p, i) => (
                    <li key={i}>
                      <span className={`pill ${p.grade === "strong" ? "ok" : "alert"}`}>{p.grade === "strong" ? "Strong" : "Vague"}</span> {p.text}
                      {p.grade !== "strong" && p.missing && <div className="muted small">Missing: {p.missing}</div>}
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">None stated yet.</p>}
            </div>
            <div className="report-block">
              <h4>Differentiators</h4>
              {report.differentiators.length ? (
                <ul className="plain">
                  {report.differentiators.map((d, i) => (
                    <li key={i}>
                      <span className={`pill ${d.type === "differentiator" ? "ok" : d.type === "credibility" ? "gold" : "alert"}`}>{d.type === "differentiator" ? "Differentiator" : d.type === "credibility" ? "Credibility only" : "Generic"}</span> {d.text}
                      <div className="muted small">Proof: {d.proof || "none given"}</div>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">None stated yet.</p>}
            </div>
            <div className="report-block">
              <h4>Competition and fit</h4>
              <p className="small"><span className="muted">Alternatives:</span> {report.alternatives.length ? report.alternatives.join("; ") : "not discussed"}</p>
              <p className="small"><span className="muted">Best-fit situation:</span> {report.best_fit || "not yet"}</p>
              <p className="small"><span className="muted">Signals:</span> {report.signals || "not yet"}</p>
            </div>
          </div>

          <div className="report-block">
            <h4>Checkpoints</h4>
            <ul className="checks">
              {CHECKPOINTS.map((c) => {
                const r = report.checkpoints.find((x) => x.id === c.id);
                const s = (r?.status || "missing") as keyof typeof MARK;
                return (
                  <li key={c.id} data-s={s}>
                    <span className="mark" aria-label={s}>{MARK[s]}</span>
                    <span><strong>{c.label}</strong>{r?.note ? <span className="muted"> · {r.note}</span> : null}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {report.direction_changes && report.direction_changes.length > 0 && (
            <div className="report-block">
              <h4>Direction changes ({report.direction_changes.length})</h4>
              <ol>{report.direction_changes.map((d, i) => <li key={i}>{d}</li>)}</ol>
            </div>
          )}
          {report.patterns.length > 0 && (
            <div className="report-block">
              <h4>Patterns to watch</h4>
              <ul>{report.patterns.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </div>
          )}
          {report.homework && <p className="small"><strong>Homework:</strong> {report.homework}</p>}
        </div>
      )}
    </section>
  );
}
