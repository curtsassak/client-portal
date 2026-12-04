import Link from "next/link";
import TopBar from "@/components/TopBar";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import AddClient from "./AddClient";
import { removeClient } from "./actions";
import SignInLink from "./SignInLink";
import type { Report } from "@/lib/report";

const MOMENTUM: Record<string, string> = { moving: "ok", slow: "gold", stuck: "alert" };

export const dynamic = "force-dynamic";

const LABEL: Record<string, { text: string; cls: string }> = {
  none: { text: "Not started", cls: "" },
  draft: { text: "In progress", cls: "" },
  ready: { text: "Draft ready", cls: "gold" },
  submitted: { text: "Needs your review", cls: "alert" },
  approved: { text: "Approved", cls: "ok" },
};

export default async function Admin() {
  const user = await requireAdmin();
  const db = supabaseAdmin();
  const [{ data: clients }, recsWithReport] = await Promise.all([
    db.from("clients").select("email,name,created_at").order("created_at", { ascending: false }),
    db.from("positioning").select("email,status,profile,updated_at,report"),
  ]);
  // Fall back if the report column hasn't been added yet.
  const recs = recsWithReport.error
    ? (await db.from("positioning").select("email,status,profile,updated_at")).data
    : recsWithReport.data;
  const { data: intakes } = await db.from("intake").select("email,submitted_at,confirmed_at");
  const intakeBy = new Map((intakes || []).map((r) => [String(r.email).toLowerCase(), r]));
  const byEmail = new Map((recs || []).map((r) => [String(r.email).toLowerCase(), r]));
  const rows = (clients || []).map((c) => {
    const r = byEmail.get(c.email);
    const key = !r ? "none" : r.status === "draft" ? (r.profile ? "ready" : "draft") : r.status;
    const it = intakeBy.get(c.email);
    const goals = !it?.submitted_at ? "none" : it.confirmed_at ? "confirmed" : "submitted";
    const rep = (r as { report?: Report | null } | undefined)?.report || null;
    return { ...c, key, goals, rep, updated: r?.updated_at as string | undefined };
  });
  const order = ["submitted", "ready", "draft", "none", "approved"];
  rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const waiting = rows.filter((r) => r.key === "submitted").length;

  return (
    <div className="page">
      <TopBar email={user.email} admin />
      <main className="admin">
        <div className="admin-head">
          <h2 className="h-xl">Clients</h2>
          <p className="muted lead">{waiting ? `${waiting} positioning profile${waiting > 1 ? "s" : ""} waiting for your review.` : "Nothing waiting for review."}</p>
        </div>

        <section className="panel">
          <h3>Add a client</h3>
          <p className="muted small">They sign in at this site with this email. No account setup on their side.</p>
          <AddClient />
        </section>

        <section className="panel">
          {rows.length === 0 ? (
            <p className="muted">No clients yet. Add one above.</p>
          ) : (
            <div className="table-wrap">
              <table className="clients">
                <thead><tr><th>Client</th><th>Goals</th><th>Positioning</th><th>Last prep</th><th>Last activity</th><th></th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.email}>
                      <td>
                        <Link href={`/admin/client/${encodeURIComponent(r.email)}`} className="strong">{r.name || r.email}</Link>
                        {r.name && <div className="muted small">{r.email}</div>}
                      </td>
                      <td><span className={`pill ${r.goals === "confirmed" ? "ok" : r.goals === "submitted" ? "alert" : ""}`}>{r.goals === "confirmed" ? "Confirmed" : r.goals === "submitted" ? "Review goals" : "Not submitted"}</span></td>
                      <td><span className={`pill ${LABEL[r.key].cls}`}>{LABEL[r.key].text}</span></td>
                      <td>
                        {r.rep ? (
                          <>
                            <span className={`pill ${MOMENTUM[r.rep.momentum] || ""}`}>{r.rep.momentum[0].toUpperCase() + r.rep.momentum.slice(1)} · {r.rep.checkpoints.filter((c) => c.status === "done").length}/{r.rep.checkpoints.length}</span>
                            {r.rep.stuck_on && <div className="muted small stuck">{r.rep.stuck_on}</div>}
                          </>
                        ) : <span className="muted small">—</span>}
                      </td>
                      <td className="muted small">{r.updated ? new Date(r.updated).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" }) : "—"}</td>
                      <td>
                        <SignInLink email={r.email} />
                        <form action={removeClient}>
                          <input type="hidden" name="email" value={r.email} />
                          <button className="btn link" type="submit" title="Removes sign-in access. Their work is kept.">Remove access</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
