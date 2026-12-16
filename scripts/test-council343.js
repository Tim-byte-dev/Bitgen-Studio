#!/usr/bin/env node
/* bitGen Studio — 3.343.0: 🏛 THE COUNCIL - a 🎯 goal planned and reviewed by two characters on their own LLMs (lib/goalCouncil.js,
 * lib/goalAgent.js, routes/agent.js, ext/promptdock/ptcouncil.js + ptgoal.js; claude/PROPOSAL-LIVING-CHARACTERS.md stage 5). Tim: "the
 * characters ... interact with each other and me according to the thesis" ("put several of them in a room and let them argue").
 * Made-up characters; every LLM and the step turns stood in for. Run: node scripts/test-council343.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const K = require("../lib/goalCouncil");
const G = require("../lib/goalAgent");
const M = require("../lib/characterMind");
const C = require("../lib/characters");
const core = require("../lib/core");
const PC = require("../ext/promptdock/ptcouncil.js");
const PG = require("../ext/promptdock/ptgoal.js");
const P = "Pia Counciltest" + process.pid, Q = "Quin Counciltest" + process.pid;

(async () => {
try {
  // ---- pure
  check("parseCritique: JSON ok / problems; 'OK…' words = ok; other words = one problem; problems capped at 4",
    K.parseCritique('{"ok": true}').ok && !K.parseCritique('Sure: {"ok": false, "problems": ["no size given", "two actions in step 2"]}').ok && K.parseCritique('{"ok":false,"problems":["a"]}').problems[0] === "a"
    && K.parseCritique("OK, looks fine.").ok && K.parseCritique("Step 3 cannot work - there is no such tool.").problems.length === 1 && K.parseCritique(JSON.stringify({ ok: false, problems: ["1", "2", "3", "4", "5", "6"] })).problems.length === 4);
  check("parseReview: MET / NOT MET lines (else unknown)", K.parseReview("MET: the poster is there").ok === true && K.parseReview("blah\nNOT MET: no title").ok === false && K.parseReview("NOT MET: no title").said === "no title" && K.parseReview("hmm").ok === null);
  const cm = K.critiqueMessages("make a poster", [{ do: "new doc 800x600", check: "a doc is open" }], ["editor_new", "editor_text"]);
  check("critiqueMessages: the goal, the tools there are, the plan numbered with its checks, a JSON answer asked", /GOAL: make a poster/.test(cm[0].content) && /editor_new, editor_text/.test(cm[0].content) && /1\. new doc 800x600 {2}\(check: a doc is open\)/.test(cm[0].content) && /"ok": true/.test(cm[0].content));
  const rv = K.reviseMessages([{ role: "system", content: "s" }, { role: "user", content: "GOAL" }], [{ do: "a", check: "b" }], ["no size"], "Quin");
  check("reviseMessages: the planner sees its own plan and the critic's problems by name, and answers with the JSON plan", rv.length === 4 && rv[2].role === "assistant" && /"do":"a"/.test(rv[2].content) && /Quin, the critic, says:\n- no size/.test(rv[3].content));
  check("ptcouncil paramsFrom: only when on with two DIFFERENT characters; reviews 0..4", PC.paramsFrom({ on: true, planner: "A", critic: "B", rounds: 9 }).rounds === 4 && PC.paramsFrom({ on: false, planner: "A", critic: "B" }) === null && PC.paramsFrom({ on: true, planner: "A", critic: "A" }) === null && PC.paramsFrom({ on: true, planner: "A" }) === null);
  check("ptgoal summaryOf: the critic's verdict in the reply", /critic says the goal is met/.test(PG.summaryOf({ status: "done", plan: [{ status: "done" }], verdict: true })) && /not met yet/.test(PG.summaryOf({ status: "done", plan: [{ status: "done" }], verdict: false })));

  // ---- two characters, a council run (the LLMs and the step turns stood in for)
  C.writeProfile(Object.assign(C.blank(P), { persona: "A careful designer." })); C.writeProfile(Object.assign(C.blank(Q), { persona: "A sharp-eyed editor." }));
  let e0 = null; try { await K.plan(core, { goal: "x", planner: P, critic: Q, complete: async () => ({ ok: true, text: "{}" }) }); } catch (e) { e0 = e; }
  check("a seat with no LLM of its own: refused, naming it and its role", e0 && /Pia Counciltest\d+ \(the planner\) has no LLM of its own/.test(e0.message), e0 && e0.message);
  M.setLlm(P, "pia.gguf"); M.setLlm(Q, "quin.gguf");
  let e1 = null; try { await K.plan(core, { goal: "x", planner: P, critic: P, complete: async () => ({ ok: true, text: "{}" }) }); } catch (e) { e1 = e; }
  check("the planner and the critic must be two different characters", e1 && /two different characters/.test(e1.message));
  const calls = [];
  const fake = async (o) => {
    calls.push({ llm: o.llm_file, sys: o.messages[0].content, last: o.messages[o.messages.length - 1].content });
    if (o.llm_file === "pia.gguf") return { ok: true, text: calls.filter((c) => c.llm === "pia.gguf").length === 1 ? '{"steps":[{"do":"make a poster","check":"it is there"}]}' : '{"steps":[{"do":"new doc 800x600","check":"a doc is open"},{"do":"write the title","check":"the title layer is there"}]}' };
    if (/Is the goal met\?/.test(o.messages[o.messages.length - 1].content)) return { ok: true, text: "MET: both steps saw their result" };
    return { ok: true, text: calls.filter((c) => c.llm === "quin.gguf").length === 1 ? '{"ok": false, "problems": ["step 1 is too vague - give the size"]}' : '{"ok": true}' };
  };
  const turn = async (o) => ({ ok: true, text: "DONE: I saw it", steps: [] });
  const s = G.start(core, { goal: "make a poster for the fair", llm_file: "maker.gguf", council: { planner: P, critic: Q, rounds: 2 }, complete: fake, turn, dir: "", ask: async () => true });
  const r = await G.RUNS.get(s.id).done;
  check("🏛 the planner (ITS OWN LLM, its persona + the PLANNER role) writes the plan", calls[0].llm === "pia.gguf" && /You are Pia Counciltest/.test(calls[0].sys) && /You are the PLANNER/.test(calls[0].sys) && /You plan work in bitGen Studio/.test(calls[0].sys), calls[0] && calls[0].sys.slice(0, 200));
  check("…the critic (ITS OWN LLM, the CRITIC role) reviews it and finds a problem; the planner revises; the critic's second review is OK - the revised plan is done",
    calls[1].llm === "quin.gguf" && /You are the CRITIC/.test(calls[1].sys) && calls[2].llm === "pia.gguf" && /step 1 is too vague/.test(calls[2].last) && calls[3].llm === "quin.gguf" && r.plan.length === 2 && r.plan[0].do === "new doc 800x600", calls.map((c) => c.llm));
  check("…the steps are done by the goal's own LLM (the maker), every step checked", r.status === "done" && r.plan.every((x) => x.status === "done"));
  check("…the critic's last word: MET - in the run (verdict) and the summary", r.verdict === true && /🏛 Quin Counciltest\d+: MET: both steps saw their result/.test(r.summary), r.summary);
  const v = G.view(s.id);
  check("view: what the council said, in order (plan, problems, revised plan, OK, MET), for the goal card",
    v.council.map((t) => t.role).join() === "planner,critic,planner,critic,critic" && /give the size/.test(v.council[1].text) && /OK - the plan is good to go/.test(v.council[3].text) && v.verdict === true, v.council);
  const md = G.planMd(G.RUNS.get(s.id));
  check("plan.md has the 🏛 Council section", /## 🏛 Council/.test(md) && /\*\*Pia Counciltest\d+\*\* \(planner\)/.test(md));
  const hp = fs.readFileSync(path.join(M.mindDir(P), "history", M.historyDays(M.mindDir(P)).pop().file.split(path.sep).pop()), "utf8");
  check("both characters remember the council in their own histories (the goal from Tim, the plans, the critic's words)", /You: A goal for the council: make a poster for the fair/.test(hp) && /step 1 is too vague/.test(hp) && /\] Pia: new doc 800x600|\] Pia: \(my plan\)|\] Pia: 1\. new doc/.test(hp), hp.slice(0, 600));
  // without the council: the single planner as before
  const calls2 = []; const s2 = G.start(core, { goal: "x", llm_file: "solo.gguf", complete: async (o) => { calls2.push(o.llm_file); return { ok: true, text: '{"steps":[{"do":"a","check":"b"}]}' }; }, turn, dir: "", ask: async () => true });
  const r2 = await G.RUNS.get(s2.id).done;
  check("🏛 off: the single planner (the goal's own LLM), no council, no verdict", calls2.join() === "solo.gguf" && r2.council.length === 0 && r2.verdict === null && r2.status === "done");
  // the routes and the page
  check("routes/agent.js passes council {planner, critic, rounds} to the goal (not server.js)", /council: b\.council && b\.council\.planner && b\.council\.critic/.test(read("routes/agent.js")) && !/goalCouncil/.test(read("misc/server.js")));
  const pd = JSON.parse(read("ext/promptdock/ext.json")).scripts;
  check("ext.json: ptcouncil.js after ptlearn.js (pttalk.js still right after ptgoal.js); ptgoal sends H3Council.params(), draws .gcouncil",
    pd.indexOf("ptcouncil.js") === pd.indexOf("ptlearn.js") + 1 && pd.indexOf("pttalk.js") === pd.indexOf("ptgoal.js") + 1 && /council: (?:x\.council !== undefined \? x\.council : )?root\.H3Council && root\.H3Council\.params \? root\.H3Council\.params\(\) : null/   /* 3.407.0: H3Goal.run passes its own (null) */.test(read("ext/promptdock/ptgoal.js")) && /class="gcouncil"/.test(read("ext/promptdock/ptgoal.js")));
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally { for (const n of [P, Q]) { try { C.remove(n); } catch (e) { /* fine */ } } }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
