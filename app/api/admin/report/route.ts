import { currentUser, isAdminEmail } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { generateReport, saveReport } from "@/lib/report";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || !isAdminEmail(user.email)) return Response.json({ ok: false, message: "Admins only." }, { status: 403 });
  const { email } = await req.json().catch(() => ({ email: "" }));
  const e = String(email || "").toLowerCase();
  const { data: rec } = await supabaseAdmin().from("positioning").select("turns,profile,direction,status,updated_at").eq("email", e).maybeSingle();
  if (!rec) return Response.json({ ok: false, message: "This client hasn't opened the Positioning tool yet." }, { status: 404 });
  try {
    const report = await generateReport(rec);
    const saved = await saveReport(e, report);
    return Response.json({ ok: true, saved, report });
  } catch (err) {
    console.error("report failed", err);
    const raw = String((err as Error)?.message || err);
    const message = /credit|billing|balance/i.test(raw) ? "Anthropic credit balance is too low." : /JSON/i.test(raw) ? "The report came back malformed. Try again." : "Couldn't build the report. Try again in a minute.";
    return Response.json({ ok: false, message }, { status: 500 });
  }
}
