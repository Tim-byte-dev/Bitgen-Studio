#!/usr/bin/env node
/* bitGen Studio - 3.442.0 📒 RECIPES: a 🎯 goal that worked, kept on Tim's OK, and the next similar goal starts from it. Tim (17 Dec, verbatim):
 * "we'll keep kevin to editing local websites in the project , add recipes and the graded jobs". lib/goalRecipes.js (words, score, whyNot,
 * fromView, all, best, find, keep, hint), lib/goalAgent.js (the plan starts from the recipe - r.recipe; markKept; view keepable / kept),
 * lib/goalCouncil.js (the council's planner gets it too), routes/goalRecipes.js, ext/promptdock/ptgoal.js (📒 on the card). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require(path.join(ROOT, "lib", "core.js")), R = require(path.join(ROOT, "lib", "goalRecipes.js")), GA = require(path.join(ROOT, "lib", "goalAgent.js")), SK = require(path.join(ROOT, "lib", "skills.js"));
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function until(id) { for (let k = 0; k < 400; k++) { const v = GA.view(id); if (v.ended) return v; await sleep(20); } return GA.view(id); }
const made = [];
(async () => {
  try {
    check("words(): content words only (no 'the', 'a', 'make'), plurals folded", [...R.words("Make the posters for a Jazz Night at The Blue Room")].join() === "poster,jazz,night,blue,room");
    const s1 = R.score("a poster for Jazz Night at the Blue Room", "make me a poster for the Folk Night at the Green Room"), s2 = R.score("change the cafe website heading", "a poster for Jazz Night");
    check("score(): similar goals share words (poster, night, room), others do not", s1.shared === 3 && s1.score > 0.5 && s2.shared === 0, [s1, s2]);
    const done = { id: "x", status: "done", goal: "a poster for Jazz Night at the Blue Room, A3 for print", who: "Kev", char: "Kevin Smith", selfOk: true, verdict: null,
      plan: [{ do: "editor_design the whole request, A3", check: "every layer is there", status: "done" }, { do: "editor_proof", check: "no problems", status: "done" }, { do: "Fix what I found when I looked over my own work: the date is small", check: "fixed", status: "done", self: true }],
      self: [{ ok: false, problems: ["the date is small"] }, { ok: true }] };
    check("whyNot(): only a goal that finished well - not failed, not 'still to fix', not 'not met', every step done", R.whyNot(done) === "" && /finished/.test(R.whyNot(Object.assign({}, done, { status: "failed" })))
      && /still sees something to fix/.test(R.whyNot(Object.assign({}, done, { selfOk: false }))) && /not met/.test(R.whyNot(Object.assign({}, done, { verdict: false })))
      && /not every step/.test(R.whyNot(Object.assign({}, done, { plan: [{ do: "a", status: "skipped" }] }))) && R.whyNot(null) === "no such goal");
    const f = R.fromView(done, { now: Date.UTC(2026, 11, 17, 3) });
    check("fromView(): a skill - name from its words, 'Recipe (a goal that worked): …', the marker, the date + who, For: the profile, the steps with checks (not the fix step), 'watch for' = what the look found",
      f.name === "recipe-poster-jazz-night-blue-room-print" && /^Recipe \(a goal that worked\): a poster for Jazz Night/.test(f.description) && f.body.startsWith(R.MARK) && /A goal that worked \(17 Dec 2026, Kev\): a poster for Jazz Night/.test(f.body)
      && /^For: Kevin Smith$/m.test(f.body) && /1\. editor_design the whole request, A3\n   check: every layer is there\n2\. editor_proof/.test(f.body) && !/3\. Fix what I found/.test(f.body) && /Watch for \(found when the work was looked over last time\): the date is small/.test(f.body), f);
    const L = [{ name: "recipe-a", goal: "a poster for Jazz Night at the Blue Room", char: "Kevin Smith", body: "A" }, { name: "recipe-b", goal: "change the cafe website heading", char: "", body: "B" }];
    const b1 = R.best("make a poster for the Folk Night at the Green Room", L), b2 = R.best("what is the weather", L), b3 = R.best("change the heading of the bakery website", L, { char: "Kevin Smith" });
    check("best(): the closest recipe at or above the bar (poster -> a; website heading -> b); none for an unrelated goal", b1 && b1.name === "recipe-a" && b1.shared === 3 && !b2 && b3 && b3.name === "recipe-b", [b1, b2, b3]);
    check("…one shared word is not enough", !R.best("a poster", L));
    check("hint(): the recipe for the planner - start from it, keep what fits, change the values for THIS goal (the marker left out)", /A RECIPE THAT WORKED BEFORE for a similar goal \(recipe-a\) - start from its steps/.test(R.hint(Object.assign({}, L[0], { body: R.MARK + "\nSteps: x" }))) && !/bitGen recipe/.test(R.hint(Object.assign({}, L[0], { body: R.MARK + "\nx" }))) && R.hint(null) === "");
    // end to end: a goal, kept, then a similar goal starts from it
    const T = "Zq" + process.pid;            // a word no other recipe has
    const plans = [];
    const complete = async (o) => { if (/You plan work/.test(o.messages[0].content)) { plans.push(o.messages[0].content); return { ok: true, text: JSON.stringify({ steps: [{ do: "site_write the " + T + " heading", check: "changed" }, { do: "site_check", check: "clean" }] }) }; } return { ok: true, text: "GOOD: fine" }; };
    const turn = async () => ({ ok: true, text: "DONE: ok", steps: [] });
    const g1 = GA.start(core, { goal: `change the ${T} bakery website heading to Fresh bread`, llm_file: "x", dir: "", complete, turn, ask: async () => ({ ok: true }) });
    const v1 = await until(g1.id);
    check("a finished goal can be kept (the view says keepable); no recipe yet, so the plan started from nothing", v1.keepable === true && !v1.recipe && !/A RECIPE THAT WORKED/.test(plans[0]), { keepable: v1.keepable, recipe: v1.recipe });
    const k = R.keep(v1); made.push(k.name); GA.markKept(g1.id, k.name);
    check("keep(): saved as a skill of Tim's (my-skills - Settings ▸ Skills), listed as a recipe; the card's view says kept", SK.list().some((s) => s.name === k.name && s.source === "yours") && R.all().some((r) => r.name === k.name && new RegExp(T, "i").test(r.goal)) && GA.view(g1.id).kept === k.name, k);
    const g2 = GA.start(core, { goal: `update the ${T} bakery website heading to Warm rolls`, llm_file: "x", dir: "", complete, turn, ask: async () => ({ ok: true }) });
    const v2 = await until(g2.id);
    check("the next similar goal starts from it: the planner got the recipe (its steps), the card says which", v2.recipe && v2.recipe.name === k.name && new RegExp("A RECIPE THAT WORKED BEFORE for a similar goal \\(" + k.name + "\\)[\\s\\S]*1\\. site_write the " + T + " heading").test(plans[1]), { recipe: v2.recipe, plan: plans[1] && plans[1].slice(-500) });
    const g3 = GA.start(core, { goal: `update the ${T} bakery website heading again`, llm_file: "x", dir: "", recipe: false, complete, turn, ask: async () => ({ ok: true }) });
    const v3 = await until(g3.id);
    check("recipe: false - a goal that starts fresh", !v3.recipe && !/A RECIPE THAT WORKED/.test(plans[2]));
    const g4 = GA.start(core, { goal: "a failing one " + T, llm_file: "x", dir: "", complete, turn: async () => ({ ok: true, text: "FAILED: no", steps: [] }), ask: async () => ({ ok: true }) });
    const v4 = await until(g4.id); let refused = ""; try { R.keep(v4); } catch (e) { refused = e.message; }
    check("a goal that failed is not keepable and keep() refuses it", v4.keepable === false && /only a goal that finished/.test(refused), refused);
    // the routes (a real express app)
    const express = require("express"), app = express(); app.use(express.json()); require(path.join(ROOT, "routes", "goalRecipes.js")).mount(app);
    const srv = app.listen(0), port = srv.address().port, call = async (u, b) => { const r = await fetch("http://127.0.0.1:" + port + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : {}); return { st: r.status, j: await r.json() }; };
    const r1 = await call("/api/agent/goal/" + g2.id + "/recipe", { name: "recipe " + T + " rolls" }), r2 = await call("/api/agent/recipes"), r3 = await call("/api/agent/recipes/find?goal=" + encodeURIComponent("change the " + T + " bakery website heading")), r4 = await call("/api/agent/goal/" + g4.id + "/recipe", {});
    srv.close(); if (r1.j.name) made.push(r1.j.name);
    check("routes: POST …/goal/:id/recipe {name} keeps it (its name), GET /api/agent/recipes lists, …/find gives the one a goal would start from, a failed goal 409", r1.st === 200 && r1.j.name === ("recipe-" + T.toLowerCase() + "-rolls") && GA.view(g2.id).kept === r1.j.name
      && r2.j.recipes.some((x) => x.name === k.name) && r3.j.recipe && r3.j.recipe.shared >= 2 && r4.st === 409, [r1, r3, r4]);
    const C = fs.readFileSync(path.join(ROOT, "lib", "goalCouncil.js"), "utf8"), I = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), P = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "ptgoal.js"), "utf8");
    check("the 🏛 council's planner starts from the recipe too; routes/goalRecipes.js mounted from routes/index.js; the card: 📒 started from / 📒 Keep as a recipe / kept",
      /planMessages\(x\.goal, tools, x\.notes \|\| \[\], \{ recipe: x\.recipe \}\)/.test(C) && /require\("\.\/goalRecipes"\)\.mount\(app\)/.test(I) && /📒 started from the recipe/.test(P) && /📒 Keep as a recipe/.test(P) && /📒 kept as the recipe/.test(P));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { for (const n of made) { try { SK.remove(n); } catch (e) { /* fine */ } } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
