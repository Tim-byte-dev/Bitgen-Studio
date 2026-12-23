// bitGen Studio — lib/selfReview.js (3.441.0): 🔍 A SPECIALIST LOOKS OVER HIS OWN WORK BEFORE HE SAYS "DONE".
// Tim (17 Dec, verbatim): "add the library descriptions written by the character and kevin critiquing his own work".
//   When a 🎯 goal was started by a CHARACTER (🎨 Kevin's DESIGN line - o.who = the name he goes by, o.char = his profile) - or o.self is true - and every step is done, the goal does not
//   end there: the worker looks at what he made, on HIS OWN LLM, in his own voice (the character's mind as the system prompt), with the eye of
//   a picky art director - the brief, what each step said, and the facts bitGen can check itself (a local website changed in this goal is
//   run through lib/localSites.js check(): titles, one h1, phones, alt text, broken links). He answers
//       GOOD: <why it is ready>                       or       FIX:\n- <a problem and how to fix it>   (at most 3, only what the tools can fix)
//   A FIX becomes one more step on the plan ("Fix what I found when I looked over my own work: …"), carried out like any other step (its tools,
//   its check), then he looks once more - at most ROUNDS fix rounds, so it always ends. What he said shows on the goal card (and is spoken in his
//   voice), is kept in his memory (he learns from his own misses), and the reply under the card says whether he is happy with it.
//   Pure apart from look() (the LLM) and evidence() (reading the site checks).
"use strict";
const C = () => require("./characters"), M = () => require("./characterMind"), LS = () => require("./localSites");
const ROUNDS = 1;            // fix rounds after the first look (so at most 2 looks, 1 extra step)
const MAX_PROBLEMS = 3;

/** is the goal looked over by its own worker? a character's goal, or asked for (o.self) - o.self === false turns it off */
function wanted(o) { const x = o || {}; return x.self === true || (x.self !== false && !!String(x.who || x.char || "").trim()); }

/** what bitGen can check itself: the local websites changed since the goal started (their check) */
function evidence(started, project, facts) {
  const sites = [];
  let L = []; try { L = LS().changedSince(started, project); } catch (e) { L = []; }
  for (const s of [...new Set(L.map((x) => x.site))].slice(0, 4)) {
    try { const c = LS().check(s, project); sites.push({ site: s, ok: c.ok, pages: c.pages, problems: (c.problems || []).slice(0, 8), url: c.url }); } catch (e) { /* gone */ }
  }
  return { sites, files: L.slice(0, 20), facts: (facts || []).slice(0, 12) };
}
function evidenceText(ev) {
  const e = ev || {}, out = [];
  for (const s of e.sites || []) out.push(`Website ${s.site} (${s.pages} page${s.pages === 1 ? "" : "s"}) - bitGen's check: ` + (s.ok ? "no problems" : s.problems.map((p) => `${p.file}: ${p.what}`).join("; ")));
  // 3.528.0: a designed piece's facts too - its page, every text as it stands with its printed size, the proof, the PDF (he judged a poster he was
  // told nothing about, and "fixed" things that were not there)
  if ((e.facts || []).length) out.push("The piece as it is now (from the image editor):\n" + e.facts.join("\n"));
  if ((e.files || []).length) out.push("Files you changed: " + e.files.map((f) => `${f.site}/${f.file}`).join(", "));
  return out.join("\n");
}

/** the look's messages: who he is (his own mind, when he is a character), the brief, the steps, the facts */
function messages(goal, plan, ev, o) {
  const x = o || {}, who = String(x.who || "").trim();
  const steps = (plan || []).map((s, i) => `${i + 1}. ${s.do} -> ${s.status === "done" ? "done: " + (s.said || "") : s.status + (s.said ? ": " + s.said : "")}`).join("\n");
  const facts = evidenceText(ev);
  return [
    { role: "system", content: (x.persona ? x.persona + "\n\n" : "")
      + `${who ? "You are " + who + ". " : ""}The work below is YOURS and you are about to tell Tim it is done. First look it over the way a picky art director `
      + "would look at a junior's work - honestly, not kindly: does it do EVERYTHING the brief asked (every word, size, detail)? does it look professional "
      + "(hierarchy, alignment, spacing, contrast, readable on a phone / from a distance)? is anything missing, wrong or sloppy? Do not praise it - judge it.\n"
      + "Reply with ONE of these and nothing else:\nGOOD: <one sentence: why it is ready to show Tim>\nor\nFIX:\n- <a real problem and how you will fix it>\n"
      + `(at most ${MAX_PROBLEMS} lines, only problems you can fix with bitGen's tools; leave out taste you cannot act on; you have not seen the picture itself - judge from the facts below and never invent a problem they do not show)`
      + (x.round ? "\nYou have already fixed what you found once - say FIX again only for a problem that is really still there." : "") },
    { role: "user", content: `THE BRIEF: ${String(goal || "").slice(0, 2000)}\nWHAT YOU DID:\n${steps || "(nothing)"}` + (facts ? `\nWHAT bitGen CHECKED:\n${facts}` : "") },
  ];
}

/** GOOD / FIX -> {ok: true | false | null, said, problems} */
function parse(text) {
  const s = String(text || "").replace(/\r/g, "").trim();
  const fix = /(?:^|\n)\s*\**\s*FIX\b\**\s*[:\-–]?\s*([\s\S]*)$/i.exec(s), good = /(?:^|\n)\s*\**\s*GOOD\b\**\s*[:\-–]?\s*([^\n]*)/i.exec(s);
  if (fix && (!good || fix.index < good.index)) {
    const body = fix[1].split(/\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter((l) => l && !/^GOOD\b/i.test(l));
    const problems = body.slice(0, MAX_PROBLEMS).map((l) => l.slice(0, 300));
    if (problems.length) return { ok: false, said: problems.join(" / "), problems };
  }
  if (good) return { ok: true, said: (good[1] || "it is ready").trim().slice(0, 400), problems: [] };
  return { ok: null, said: s.replace(/\s+/g, " ").slice(0, 300), problems: [] };
}

/** the step a FIX adds to the plan */
function fixStep(problems) {
  return { do: "Fix what I found when I looked over my own work: " + (problems || []).join("; "), check: "each of those is fixed - look again with a state / check tool", self: true };
}

/** the character's own voice for the look (its mind as the system prompt) - "" when it is not a character */
function persona(who, project) {
  if (!who) return "";
  try { const p = C().readProfile(String(who), project); if (!p) return ""; return M().systemPrompt(p, { files: M().readFiles(M().mindDir(p.name, project)) }); } catch (e) { return ""; }
}
/** he remembers what he saw in his own work (his history - he learns from his own misses) */
function remember(who, goal, said, project) {
  if (!who) return;
  try { const p = C().readProfile(String(who), project); if (!p) return; const sp = M().speaker(p);
    M().rememberTurns(M().mindDir(p.name, project), sp, [{ who: sp, text: `(looking over my own work on "${String(goal).slice(0, 160)}") ${said}` }]); } catch (e) { /* the work goes on */ }
}

/** one look -> {ok, said, problems, text} */
async function look(core, o) {
  const x = o || {}, complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  const r = await complete({ messages: messages(x.goal, x.plan, x.evidence, { who: x.who, persona: persona(x.char || x.who, x.project), round: x.round }), temperature: 0.2, max_tokens: 400, llm_file: x.llm_file });
  if (!r || !r.ok) return { ok: null, said: "(could not look it over - " + ((r && r.error) || "no answer") + ")", problems: [], text: "" };
  const v = parse(r.text);
  return Object.assign(v, { text: (v.ok === true ? "GOOD: " : v.ok === false ? "FIX: " : "") + v.said });
}

module.exports = { ROUNDS, MAX_PROBLEMS, wanted, evidence, evidenceText, messages, parse, fixStep, persona, remember, look };
