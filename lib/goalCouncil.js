// lib/goalCouncil.js — 3.343.0: 🏛 THE COUNCIL - a 🎯 goal planned by characters on their OWN LLMs (claude/PROPOSAL-LIVING-CHARACTERS.md
// stage 5 = claude/PROPOSAL-AGENT.md stage 4). The thesis: "put several of them in a room and let them argue" - a society of specialists,
// diversity of weights rather than one big model; its unproven claim ("diversity beats size") is what this lets Tim try.
// Tim said "continue next until i test this new version", so the defaults are mine and easy to change:
//   🏛 is a switch beside 🎯 (off = the single planner, as before). Two seats: the PLANNER (a character) writes the plan; the CRITIC
//   (another character, ideally on a different LLM) reviews it - "OK" or the problems; the planner revises; up to ROUNDS reviews (2).
//   The MAKER is still the goal's own LLM (the one picked in the Prompt docker) doing each step with the tools - tool calling needs a
//   steady model. At the end the critic reads what each step SAW (the steps check the app's state with state tools) and says whether
//   the goal is met - its verdict goes into the summary. Everything said is the run's "council" (the goal card, plan.md) and goes into
//   both characters' own histories, so they remember the work.
//   plan(core, {goal, tools, notes, planner, critic, rounds, project, complete?}) -> {plan:[{do, check}], talk:[{who, role, text}]}
//   review(core, {goal, plan, critic, project, complete?}) -> {ok, said, talk}
// Pure (scripts/test-council343.js): ROLES, critiqueMessages, parseCritique, reviseMessages, reviewMessages, parseReview, planText.
"use strict";
const ROUNDS = 2, MAX_ROUNDS = 4;
const ROLES = {
  planner: "You are the PLANNER of a small council doing work in bitGen Studio for Tim. Plan it well, listen to the critic, keep it practical.",
  critic: "You are the CRITIC of a small council doing work in bitGen Studio for Tim. You do not plan - you look for what is wrong, missing, risky or "
    + "impossible with the tools there are, and you say so plainly and briefly. When the plan is good, you say OK.",
};
const M = () => require("./characterMind");
const C = () => require("./characters");
const G = () => require("./goalAgent");

/* ------------------------------------------------------------------ pure */
const planText = (plan) => (plan || []).map((s, i) => `${i + 1}. ${s.do}${s.check ? "  (check: " + s.check + ")" : ""}`).join("\n");
/** the critic's review of a plan: OK, or the problems as a JSON answer */
function critiqueMessages(goal, plan, toolNames) {
  return [
    { role: "user", content: `GOAL: ${String(goal).slice(0, 2000)}\nTHE TOOLS THERE ARE: ${(toolNames || []).join(", ").slice(0, 1500)}\n\nTHE PLANNER'S PLAN:\n${planText(plan)}\n\n`
      + 'Review it. Reply with ONLY JSON: {"ok": true} when it is good enough to do, or {"ok": false, "problems": ["<a problem and what to do instead>", ...]} (at most 4, short).' },
  ];
}
/** the critic's answer -> {ok, problems[]} (no JSON: "OK" at the start = ok, else the text is the problem) */
function parseCritique(text) {
  const s = String(text || "").trim(), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) {
    try {
      const j = JSON.parse(s.slice(a, b + 1)), probs = (Array.isArray(j.problems) ? j.problems : []).map((p) => String(p || "").replace(/\s+/g, " ").trim().slice(0, 300)).filter(Boolean).slice(0, 4);
      return { ok: j.ok === true || (j.ok !== false && !probs.length), problems: j.ok === true ? [] : probs };
    } catch (e) { /* not JSON - read the words */ }
  }
  if (/^\W*(ok|okay|looks good|good|approved|fine)\b/i.test(s) && s.length < 200) return { ok: true, problems: [] };
  return s ? { ok: false, problems: [s.replace(/\s+/g, " ").slice(0, 600)] } : { ok: true, problems: [] };
}
/** the planner's revision: its plan + the critic's problems -> the plan again (the same JSON as the first plan) */
function reviseMessages(base, plan, problems, criticName) {
  return base.concat([
    { role: "assistant", content: JSON.stringify({ steps: plan.map((s) => ({ do: s.do, check: s.check })) }) },
    { role: "user", content: `${criticName}, the critic, says:\n- ${problems.join("\n- ")}\n\nRevise the plan where they are right (you may keep what you disagree with). Reply with ONLY the JSON plan again.` },
  ]);
}
/** the critic's final word: did the work meet the goal, from what each step saw */
function reviewMessages(goal, plan) {
  const rep = (plan || []).map((s, i) => `${i + 1}. ${s.do} -> ${s.status || "?"}${s.said ? ": " + s.said : ""}`).join("\n");
  return [{ role: "user", content: `GOAL: ${String(goal).slice(0, 2000)}\n\nWHAT WAS DONE (each step's own check of the app):\n${rep}\n\n`
    + "Is the goal met? Reply with ONE line: MET: <why> or NOT MET: <what is missing>." }];
}
function parseReview(text) {
  const s = String(text || "").trim(), m = /(?:^|\n)\s*\**\s*(NOT MET|MET)\b\**\s*[:\-–]?\s*([^\n]*)/i.exec(s);
  if (m) return { ok: m[1].toUpperCase() === "MET", said: (m[2] || "").trim().slice(0, 400) };
  return { ok: null, said: s.replace(/\s+/g, " ").slice(0, 300) };
}

/* ------------------------------------------------------------------ the council */
function seat(name, project, role) {
  const p = C().readProfile(String(name || ""), project);
  if (!p) throw Object.assign(new Error(`no character "${name}" for the ${role}`), { status: 400 });
  if (!p.llm_file) throw Object.assign(new Error(`${p.name} (the ${role}) has no LLM of its own yet - pick one for ${p.name} (🧠)`), { status: 400 });
  const sys = M().systemPrompt(p, { files: M().readFiles(M().mindDir(p.name, project)) }) + "\n\n" + ROLES[role];
  return { p, name: p.name, llm: p.llm_file, sys };
}
function remember(seats, talk, project) {
  const lines = talk.map((t) => ({ who: t.who, text: (t.role === "planner" && /^\s*[{[]/.test(t.text) ? "(my plan) " : "") + t.text.slice(0, 1500) }));
  for (const s of seats) { try { const sp = M().speaker(s.p); M().rememberTurns(M().mindDir(s.name, project), sp, lines.map((l) => ({ who: l.who === s.name ? sp : l.who, text: l.text }))); } catch (e) { /* the work goes on */ } }
}
async function plan(core, o) {
  const x = o || {}, complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  const P = seat(x.planner, x.project, "planner"), K = seat(x.critic, x.project, "critic");
  if (P.name === K.name) throw Object.assign(new Error("the planner and the critic must be two different characters"), { status: 400 });
  const rounds = Math.max(0, Math.min(MAX_ROUNDS, Number.isFinite(+x.rounds) ? Math.round(+x.rounds) : ROUNDS));
  const tools = x.tools || {}, names = Object.keys(tools);
  const pm = G().planMessages(x.goal, tools, x.notes || [], { recipe: x.recipe });   // 3.442.0 📒
  const base = [{ role: "system", content: P.sys + "\n\n" + pm[0].content }, pm[1]];
  const talk = [];
  let r = await complete({ messages: base, temperature: 0.4, max_tokens: 1200, llm_file: P.llm });
  if (!r || !r.ok) throw new Error(`${P.name} (the planner) could not plan it` + (r && r.error ? " - " + r.error : ""));
  let steps = G().parsePlan(r.text); if (!steps.length) throw new Error(`${P.name} (the planner) did not give a plan I could read`);
  talk.push({ who: P.name, role: "planner", text: planText(steps) });
  for (let k = 0; k < rounds; k++) {
    const c = await complete({ messages: [{ role: "system", content: K.sys }].concat(critiqueMessages(x.goal, steps, names)), temperature: 0.3, max_tokens: 500, llm_file: K.llm });
    if (!c || !c.ok) { talk.push({ who: K.name, role: "critic", text: "(no answer - the plan goes ahead)" }); break; }
    const v = parseCritique(c.text);
    talk.push({ who: K.name, role: "critic", text: v.ok ? "OK - the plan is good to go." : "- " + v.problems.join("\n- ") });
    if (v.ok) break;
    r = await complete({ messages: reviseMessages(base, steps, v.problems, K.name), temperature: 0.4, max_tokens: 1200, llm_file: P.llm });
    const again = r && r.ok ? G().parsePlan(r.text) : [];
    if (!again.length) { talk.push({ who: P.name, role: "planner", text: "(I keep the plan as it was)" }); break; }
    steps = again; talk.push({ who: P.name, role: "planner", text: planText(steps) });
  }
  remember([P, K], [{ who: "You", role: "tim", text: "A goal for the council: " + String(x.goal).slice(0, 600) }].concat(talk), x.project);
  return { plan: steps, talk, planner: P.name, critic: K.name, llms: { planner: P.llm, critic: K.llm } };
}
async function review(core, o) {
  const x = o || {}, complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  const K = seat(x.critic, x.project, "critic");
  const r = await complete({ messages: [{ role: "system", content: K.sys }].concat(reviewMessages(x.goal, x.plan)), temperature: 0.2, max_tokens: 300, llm_file: K.llm });
  if (!r || !r.ok) return { ok: null, said: "(the critic did not answer)", talk: [] };
  const v = parseReview(r.text), talk = [{ who: K.name, role: "critic", text: (v.ok === true ? "MET: " : v.ok === false ? "NOT MET: " : "") + v.said }];
  remember([K], talk, x.project);
  return Object.assign(v, { talk });
}
module.exports = { ROUNDS, MAX_ROUNDS, ROLES, planText, critiqueMessages, parseCritique, reviseMessages, reviewMessages, parseReview, plan, review };
