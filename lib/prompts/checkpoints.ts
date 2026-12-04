// The positioning checkpoints. The tool holds clients to these, and Curt's progress report scores against them.
// Edit the wording here; both the client tool and the admin report pick it up.
export const CHECKPOINTS = [
  { id: "target", label: "One target sentence", test: "States the target as level + business situation + industry in one sentence. One primary target, at most one backup." },
  { id: "kill", label: "Kill list", test: "Names at least 3 directions they are ruling out, each with a reason." },
  { id: "pain", label: "2–3 employer pain points that pass the depth test", test: "Each names the visible symptom, the business cost, who feels it, and why now. Vague categories (lack of expertise, needs leadership, growth, efficiency) fail." },
  { id: "alternatives", label: "Competitive alternatives", test: "Names who or what the employer would choose instead of them, and what those alternatives would struggle to do." },
  { id: "differentiators", label: "Max 3 differentiators with proof", test: "Each is tied to a pain point, beats the alternatives, and has one proof story with a number or a clear before/after. Credibility items and generic claims don't count." },
  { id: "keep", label: "Wants to keep solving it", test: "Confirms they want to keep solving the problem behind each target situation, not just that they're good at it." },
  { id: "signals", label: "Signals test", test: "Names the outside signals that show a company has this problem now, and has found real companies showing them (goal: 10)." },
  { id: "feedback", label: "Outside feedback", test: "Has feedback from 3–5 colleagues, reports or bosses, and it confirms or corrects the differentiators." },
  { id: "thirty", label: "30-second test", test: "Explains why a company should hire them in 30 seconds, in terms of what changes for the company, without reciting background." },
] as const;

export const CHECKPOINT_TEXT = CHECKPOINTS.map((c, i) => `${i + 1}. ${c.label}: ${c.test}`).join("\n");
