// bitGen Studio — lib/goalRecipes.js (3.442.0): 📒 RECIPES - A GOAL THAT WORKED, KEPT, AND THE NEXT SIMILAR ONE STARTS FROM IT.
// Tim (17 Dec, verbatim): "we'll keep kevin to editing local websites in the project , add recipes and the graded jobs". The thesis's agent
// stage 3 (claude/PROPOSAL-AGENT.md): "a goal that worked saved (on Tim's OK) as a skill in my-skills/, the next similar ask starts from it".
//   KEEP     a finished 🎯 goal (done; its own look not "still to fix"; the 🏛 critic not "not met"; every step of the plan done) becomes a
//            recipe only when Tim clicks 📒 Keep as a recipe on its card: a skill of his (lib/skills.js - my-skills/<name>/SKILL.md, so it is
//            in Settings ▸ Skills to read, change or delete) with a marker line, the goal, who did it, the steps with their checks, and what
//            the worker found when he looked it over (the fixes - "watch for").
//   FIND     a new goal's words against every recipe's (content words, set cosine; a little more for the same worker) - the best one at or
//            above MIN_SCORE with at least MIN_SHARED words in common
//   USE      the plan starts from it: lib/goalAgent.js planMessages gets the recipe ("keep what fits, change the values for this goal");
//            the card says 📒 which recipe. Recipes are words only - nothing runs from a recipe that the plan does not do with its tools.
//   Pure apart from keep() / all() (lib/skills.js files).
"use strict";
const SK = () => require("./skills");
const MARK = "<!-- bitGen recipe -->";
const MIN_SCORE = 0.34, MIN_SHARED = 2, MAX_BODY = 4000;
const STOP = new Set("a an the and or but of to in on at for with from by as is are was were be been it its this that these those my me i you your we our us he his she her they them their make made do did does done can could would should will please want need get put give take new some any all each every one two into onto over under about than then there here what which who how when where why just also very more most so if not no yes up out like".split(" "));

/** content words: lower case, 3+ letters (or digits), no common words, a plural s off */
function words(t) {
  const out = new Set();
  for (const w of String(t || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/[\s-]+/)) {
    if (w.length < 3 || STOP.has(w)) continue;
    out.add(w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
  }
  return out;
}
function score(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return { score: 0, shared: 0 }; let n = 0; for (const w of A) if (B.has(w)) n++; return { score: n / Math.sqrt(A.size * B.size), shared: n }; }

/** may this finished goal be kept? -> "" or why not */
function whyNot(v) {
  if (!v) return "no such goal";
  if (v.status !== "done") return "only a goal that finished can be kept";
  if (v.selfOk === false) return `${v.who || "the worker"} still sees something to fix`;
  if (v.verdict === false) return "the 🏛 critic says it is not met";
  const main = (v.plan || []).filter((s) => !s.self);
  if (!main.length || main.some((s) => s.status !== "done")) return "not every step was done";
  return "";
}
const keepable = (v) => !whyNot(v);

/** the recipe's name: recipe- + its first few content words */
function nameFor(goal) { const w = [...words(goal)].slice(0, 6).join(" "); return SK().slug("recipe " + (w || "goal")).slice(0, 60); }

/** the finished goal -> {name, description, body} (pure) */
function fromView(v, o) {
  const x = o || {}, when = new Date(x.now || Date.now());
  const main = (v.plan || []).filter((s) => !s.self), fixes = (v.self || []).filter((s) => s.ok === false).flatMap((s) => s.problems || []);
  const date = when.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const body = [MARK, `A goal that worked (${date}${v.who ? ", " + v.who : ""}): ${String(v.goal || "").slice(0, 600)}`, v.char ? `For: ${v.char}` : "", "",
    "Steps:", ...main.map((s, i) => `${i + 1}. ${String(s.do || "").slice(0, 400)}\n   check: ${String(s.check || "look at the result").slice(0, 200)}`),
    fixes.length ? "\nWatch for (found when the work was looked over last time): " + fixes.join("; ") : "",
    "\nStart from these steps for a similar goal - keep what fits, change the values (words, sizes, names, files) for the new one."].filter((l) => l !== "").join("\n");
  return { name: String(x.name || "").trim() ? SK().slug(x.name) : nameFor(v.goal), description: "Recipe (a goal that worked): " + String(v.goal || "").replace(/\s+/g, " ").slice(0, 200), body: body.slice(0, MAX_BODY) };
}

/** every recipe (a skill of Tim's with the marker) -> [{name, description, goal, char, body}] */
function all() {
  const out = [];
  for (const s of SK().list()) {
    if (s.source !== "yours") continue;
    let g; try { g = SK().get(s.name); } catch (e) { continue; }
    if (!String(g.body || "").startsWith(MARK)) continue;
    const goal = (/A goal that worked \([^)]*\): (.*)/.exec(g.body) || [])[1] || g.description, char = (/^For: (.*)$/m.exec(g.body) || [])[1] || "";
    out.push({ name: g.name, description: g.description, goal, char, body: g.body });
  }
  return out;
}
/** the closest recipe for a goal (or null) - pure on its list */
function best(goal, list, o) {
  const x = o || {}; let top = null;
  for (const r of list || []) {
    const s = score(goal, r.goal); if (s.shared < MIN_SHARED) continue;
    const v = s.score + (x.char && r.char && x.char === r.char ? 0.05 : 0);
    if (v >= MIN_SCORE && (!top || v > top.score)) top = Object.assign({}, r, { score: Math.round(v * 100) / 100, shared: s.shared });
  }
  return top;
}
function find(goal, o) { try { return best(goal, all(), o); } catch (e) { return null; } }

/** Tim's OK on the card -> the recipe saved (a skill of his) */
function keep(v, o) {
  const why = whyNot(v); if (why) throw Object.assign(new Error(why), { status: 409 });
  const r = fromView(v, o); const s = SK().save(r);
  return { name: s.name, description: s.description };
}
/** the hint the planner gets */
function hint(rec) {
  if (!rec) return "";
  return `\n\nA RECIPE THAT WORKED BEFORE for a similar goal (${rec.name}) - start from its steps, keep what fits, change the values for THIS goal, `
    + "leave out what this goal does not need:\n" + String(rec.body || "").replace(MARK, "").trim().slice(0, 3000);
}
module.exports = { MARK, MIN_SCORE, MIN_SHARED, words, score, whyNot, keepable, nameFor, fromView, all, best, find, keep, hint };
