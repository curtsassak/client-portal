import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase/admin";
import { CHECKPOINTS, CHECKPOINT_TEXT } from "./prompts/checkpoints";
import { STRATEGIST } from "./prompts/positioning";
import type { Turn } from "./positioning";

export type CheckStatus = "done" | "partial" | "missing";
export type Report = {
  generated_at: string;
  message_count: number;
  where: string; // phase and step in plain words
  momentum: "moving" | "slow" | "stuck";
  read: string; // 2-3 sentence honest read
  target: { primary: string; backup: string; other_directions: string[] };
  kill_list: string[];
  pain_points: { text: string; grade: "strong" | "vague"; missing: string }[];
  differentiators: { text: string; proof: string; type: "differentiator" | "credibility" | "generic" }[];
  alternatives: string[];
  best_fit: string;
  signals: string;
  checkpoints: { id: string; status: CheckStatus; note: string }[];
  stuck_on: string;
  direction_changes?: string[];
  patterns: string[];
  homework: string;
  questions: string[];
};

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const INSTRUCTIONS = `You prepare ${STRATEGIST} Sassak (a career strategist) for a coaching session. You read his client's conversation with the Executive Positioning tool and the documents it saved, and you report where the client really stands. ${STRATEGIST} is a direct, no-nonsense coach: give him an honest read, not encouragement. Never invent facts; base everything on what the client actually said or uploaded. If something hasn't come up, say so.

Grade against these checkpoints:
${CHECKPOINT_TEXT}

Pain point depth test: a pain point is "strong" only if it names the visible symptom, the business cost, who feels it and why now. Anything that names a category ("lack of expertise," "needs leadership," "growth," "efficiency") is "vague"; say which parts are missing.
Differentiator types: "differentiator" (a reason to choose them over the alternatives), "credibility" (proof of scale or trust, not a reason to choose them), "generic" (table-stakes language like "strategic leader").
Checkpoint status: "done" only if it meets the test; "partial" if attempted but not meeting the test; "missing" if not attempted.
"patterns": behaviors worth ${STRATEGIST}'s attention, such as describing experience instead of buyer problems, refusing to cut directions, skipping homework, accepting the tool's suggestions without adding their own evidence. Describe the behavior, not the person.
"direction_changes": every change of direction in the conversation, oldest first, each as "from → to (reason)". Empty if none. Two or more changes without new information behind them is a pattern worth naming.
"questions": 3 questions ${STRATEGIST} should open the session with, aimed at what's blocking progress.
"homework": what the client was last asked to do before the next session, and whether there's evidence they did it.

Reply with ONLY a JSON object, no prose, in exactly this shape:
{"where": string, "momentum": "moving"|"slow"|"stuck", "read": string, "target": {"primary": string, "backup": string, "other_directions": string[]}, "kill_list": string[], "pain_points": [{"text": string, "grade": "strong"|"vague", "missing": string}], "differentiators": [{"text": string, "proof": string, "type": "differentiator"|"credibility"|"generic"}], "alternatives": string[], "best_fit": string, "signals": string, "checkpoints": [{"id": string, "status": "done"|"partial"|"missing", "note": string}], "stuck_on": string, "direction_changes": string[], "patterns": string[], "homework": string, "questions": string[]}
Use these checkpoint ids in this order: ${CHECKPOINTS.map((c) => c.id).join(", ")}. Use empty strings or empty arrays for anything not yet discussed.`;

function transcript(turns: Turn[], budget = 250_000) {
  const lines = turns.map((t) => {
    const body = t.role === "assistant"
      ? t.content.replace(/<<<(PROFILE|LINKEDIN|DIRECTION)[\s\S]*?(PROFILE|LINKEDIN|DIRECTION)>>>/g, "[document saved]")
      : t.content;
    return `${t.role === "user" ? "CLIENT" : "TOOL"}: ${body}`;
  });
  let out = lines.join("\n\n");
  if (out.length > budget) out = "[earlier conversation trimmed]\n\n" + out.slice(out.length - budget);
  return out;
}

export async function generateReport(rec: { turns: Turn[]; profile?: string; direction?: string; status?: string; updated_at?: string }): Promise<Report> {
  const turns = Array.isArray(rec.turns) ? rec.turns : [];
  const parts = [
    `Positioning status in the portal: ${rec.status || "draft"}. Last activity: ${rec.updated_at || "unknown"}. Today: ${new Date().toISOString().slice(0, 10)}.`,
    rec.direction ? `SAVED DIRECTION PLAN:\n${rec.direction}` : "",
    rec.profile ? `SAVED POSITIONING PROFILE:\n${rec.profile}` : "",
    `CONVERSATION (${turns.length} messages):\n${transcript(turns) || "(none yet)"}`,
  ].filter(Boolean);

  const msg = await new Anthropic().messages.create({
    model: MODEL,
    max_tokens: 6000,
    system: INSTRUCTIONS,
    messages: [{ role: "user", content: parts.join("\n\n---\n\n") }],
  });
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  const r = JSON.parse(json) as Omit<Report, "generated_at" | "message_count">;
  return { ...r, generated_at: new Date().toISOString(), message_count: turns.length };
}

// The report column was added after launch; a missing column must never break the admin page.
export async function saveReport(email: string, report: Report) {
  const { error } = await supabaseAdmin().from("positioning").update({ report }).eq("email", email);
  if (error) console.error("saveReport failed (run the report column SQL?)", error.message);
  return !error;
}
