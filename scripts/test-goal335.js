#!/usr/bin/env node
/* bitGen Studio — 3.335.0: 🎯 GOAL MODE + 🖼 THE EDITOR AS TOOLS (lib/goalAgent.js, lib/editorAgentTools.js, ext/imageeditdock/pcagent.js,
 * ext/promptdock/ptgoal.js). Tim (verbatim): "so i ask for something, the llm builds the plan and executes it with all the tools we
 * have like i would" + "can you add the agent like the thesis describes?" - his choices: Goal mode in the chat; "do the planning and
 * design only send to hardware when i approve"; the tool registry + plan / act / check first.
 * Run: node scripts/test-goal335.js */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  const G = require("../lib/goalAgent");
  const ET = require("../lib/editorAgentTools");
  const PA = require("../ext/imageeditdock/pcagent.js");
  const PG = require("../ext/promptdock/ptgoal.js");
  const LA = require("../lib/llmAgent");

  // ---- the plan
  let p = G.parsePlan('{"steps": [{"do": "make a new 1080 x 1080 picture", "check": "editor_state shows 1080 x 1080"}, {"do": "add the text SALE", "check": "a text layer"}]}');
  check("parsePlan: JSON {steps: [{do, check}]}", p.length === 2 && p[0].do === "make a new 1080 x 1080 picture" && p[1].check === "a text layer", p);
  p = G.parsePlan("Here is the plan:\n```json\n[{\"step\": \"blur the background\", \"verify\": \"the layer changed\"}]\n```");
  check("…a fenced JSON list with other key names (step / verify)", p.length === 1 && p[0].do === "blur the background" && p[0].check === "the layer changed", p);
  p = G.parsePlan("1. Open a new picture | check: a picture is open\n2) Fill it red - check: the layer is red\n- Add a title");
  check("…numbered / bulleted lines, the check after | or - check:", p.length === 3 && p[0].check === "a picture is open" && p[1].do === "Fill it red" && p[2].check === "", p);
  check("…at most " + G.MAX_PLAN + " steps; nothing readable = []", G.parsePlan(JSON.stringify({ steps: Array.from({ length: 20 }, (_, i) => "step " + i) })).length === G.MAX_PLAN && G.parsePlan("I am not sure.").length === 0);
  // ---- the check
  check("stepVerdict: DONE: … = ok, checked", JSON.stringify(G.stepVerdict("I made it.\nDONE: the picture is 1080 x 1080")) === JSON.stringify({ ok: true, said: "the picture is 1080 x 1080", checked: true }));
  check("…FAILED: … = not ok (the last word wins)", G.stepVerdict("DONE: maybe\nFAILED: no layer to blur").ok === false && G.stepVerdict("**FAILED**: nope").said === "nope");
  check("…no verdict = done but NOT checked", (() => { const v = G.stepVerdict("Added the text."); return v.ok && !v.checked; })());
  // ---- the messages
  const pm = G.planMessages("make a poster", { editor_new: { about: "a new picture" }, app_generate: { about: "press Generate" } }, ["make it blue"]);
  check("planMessages: the tools listed, JSON asked for, no printing / machines unless asked, the user's notes", /- editor_new: a new picture/.test(pm[0].content) && /ONLY JSON/.test(pm[0].content)
    && /Never plan printing, laser jobs or sending anything to a machine unless the goal asks/.test(pm[0].content) && /GOAL: make a poster/.test(pm[1].content) && /make it blue/.test(pm[1].content));
  const plan = [{ do: "a", check: "x", status: "done", said: "ok a" }, { do: "b", check: "y", status: "todo" }];
  const sm = G.stepMessages("the goal", plan, 1, { retry: "no layer", notes: ["use red"] });
  check("stepMessages: THIS step only, the steps done so far, check with a state tool, DONE / FAILED, the retry reason and the notes",
    /ONE step/.test(sm[0].content) && /DONE: <what you saw/.test(sm[0].content) && /read the state with a state tool/.test(sm[0].content) && /1\. a -> done: ok a/.test(sm[1].content)
      && /NOW STEP 2 of 2: b/.test(sm[1].content) && /THE LAST TRY FAILED: no layer/.test(sm[1].content) && /use red/.test(sm[1].content));

  // ---- the loop (an LLM and the step turns stood in for)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "goal335-"));
  const fakeCore = { getProject: () => "goaltest", projDir: () => tmp };
  const planReply = JSON.stringify({ steps: [{ do: "make a new picture", check: "it is open" }, { do: "add the title", check: "a text layer" }, { do: "save it", check: "saved" }] });
  const complete = async () => ({ ok: true, text: planReply });
  let turns = [];
  const turnWith = (answers) => async (o) => { turns.push(o); const a = answers.shift(); if (o.onStep) o.onStep({ tool: "editor_state", ok: true, detail: "read" }); return { ok: true, text: a, steps: [] }; };
  let dir = path.join(tmp, "run1"); fs.mkdirSync(dir);
  let r = { id: "t1", goal: "a poster", status: "", plan: [], notes: [], current: -1, started: Date.now(), at: 0, ended: 0, summary: "", dir, stopReq: false };
  await G.run(fakeCore, r, { complete, turn: turnWith(["DONE: 1080 x 1080 open", "DONE: text layer TITLE", "DONE: saved"]) });
  check("run: plans, then does each step as its own tool turn - all DONE = done", r.status === "done" && r.plan.every((s) => s.status === "done") && turns.length === 3, r);
  check("…each step turn: the app's tools on, 6 tools at most, the step's own messages", turns.every((o) => o.app === true && o.maxSteps === G.STEP_TOOLS && /NOW STEP/.test(o.messages[1].content)) && /NOW STEP 3 of 3: save it/.test(turns[2].messages[1].content));
  check("…the tools a step used are kept on it (onStep)", r.plan[0].tools.length === 1 && r.plan[0].tools[0].tool === "editor_state");
  check("…plan.md written (the goal, ✓ steps, what was seen) + log.jsonl (plan, steps, end)", /# 🎯 a poster/.test(fs.readFileSync(path.join(dir, "plan.md"), "utf8")) && /\[✓\] add the title/.test(fs.readFileSync(path.join(dir, "plan.md"), "utf8"))
    && fs.readFileSync(path.join(dir, "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).kind).join(",") === "plan,step,step,step,end");
  turns = []; dir = path.join(tmp, "run2"); fs.mkdirSync(dir);
  r = { id: "t2", goal: "a poster", status: "", plan: [], notes: ["use blue"], current: -1, started: Date.now(), at: 0, ended: 0, summary: "", dir, stopReq: false };
  await G.run(fakeCore, r, { complete, turn: turnWith(["DONE: open", "FAILED: no text tool", "FAILED: still no text tool"]) });
  check("…a FAILED step is tried once more with its reason, then the goal stops there (the rest skipped)", r.status === "failed" && r.plan[1].status === "failed" && r.plan[2].status === "skipped" && turns.length === 3
    && /THE LAST TRY FAILED: no text tool/.test(turns[2].messages[1].content) && /Stopped at step 2: still no text tool/.test(r.summary), r);
  check("…the user's notes ride every step", turns.every((o) => /use blue/.test(o.messages[1].content)));
  turns = [];
  r = { id: "t3", goal: "x", status: "", plan: [], notes: [], current: -1, started: Date.now(), at: 0, ended: 0, summary: "", dir: "", stopReq: false };
  await G.run(fakeCore, r, { complete, turn: async (o) => { turns.push(o); r.stopReq = true; return { ok: true, text: "DONE: open" }; } });
  check("…⏹ stop between steps: what ran is kept, the rest skipped, status stopped", r.status === "stopped" && r.plan[0].status === "done" && r.plan[1].status === "skipped" && turns.length === 1, r);
  r = { id: "t4", goal: "x", status: "", plan: [], notes: [], current: -1, started: Date.now(), at: 0, ended: 0, summary: "", dir: "", stopReq: false };
  await G.run(fakeCore, r, { complete: async () => ({ ok: true, text: "Sure, I can help!" }), turn: async () => ({ ok: true, text: "DONE" }) });
  check("…no plan it can read = failed, said so", r.status === "failed" && /did not give a plan/.test(r.summary));
  // start / view / note / stop
  const s1 = G.start(fakeCore, { goal: "make a badge", complete, turn: turnWith(["DONE: a", "DONE: b", "DONE: c"]), dir: "", ask: async () => ({ ok: false }) });
  let threw = ""; try { G.start(fakeCore, { goal: "another", complete, turn: async () => ({ ok: true, text: "DONE" }), dir: "" }); } catch (e) { threw = e.message; }
  check("start: one goal at a time (a second is refused while one runs)", /already running/.test(threw), threw);
  check("…note() while it runs is kept for the next step", G.note(s1.id, "make it round") === true);
  await G.RUNS.get(s1.id).done;
  const v = G.view(s1.id);
  check("view: the plan, each step's status / what it saw / its tools, ended", v.status === "done" && v.plan.length === 3 && v.plan[0].said === "a" && v.ended > 0 && v.notes[0] === "make it round", v);
  let empty = ""; try { G.start(fakeCore, { goal: "  " }); } catch (e) { empty = e.message; }
  check("…an empty goal is refused", /say what you want done/.test(empty));

  // ---- through the REAL tool loop (routes/webSearch.js chatTurn -> lib/llmAgent.js): an editor tool asked of the page, answered
  {
    const AT = require("../lib/agentTools");
    const replies = [JSON.stringify({ steps: [{ do: "look at the editor", check: "state read" }] }), '<tool>{"name": "editor_state"}</tool>', "DONE: a 400 x 300 picture is open"];
    const seen = [];
    const cpl = async (o) => { seen.push(o.messages); return { ok: true, text: replies.shift() || "DONE" }; };
    const pageSide = setInterval(() => { for (const a of AT.asks()) if (a.kind === "app") AT.answer(a.id, true, false, { result: JSON.stringify({ picture: { w: 400, h: 300 } }) }); }, 20);
    const rr = { id: "t5", goal: "check the editor", status: "", plan: [], notes: [], current: -1, started: Date.now(), at: 0, ended: 0, summary: "", dir: "", stopReq: false };
    await G.run(fakeCore, rr, { complete: cpl, ask: async () => ({ ok: false }) });
    clearInterval(pageSide);
    check("real loop: the step's LLM asked for editor_state, the page's answer came back as a TOOL RESULT, the step DONE", rr.status === "done" && rr.plan[0].tools.some((t) => t.tool === "editor_state" && t.ok)
      && seen.some((m) => m.some((x) => /TOOL RESULT editor_state/.test(x.content) && /400/.test(x.content))) && /400 x 300/.test(rr.plan[0].said), { rr, seen: seen.length });
    check("…the step's system note lists the editor tools (editor_find, editor_run …)", seen[1] && /editor_find/.test(seen[1][0].content) && /editor_run/.test(seen[1][0].content));
  }

  // ---- 🖼 the editor's tools
  check("editor tools: state, find (the registry), new, run, filter, layer, select, assist - all risk app (refused while web words are in the turn)",
    ["editor_state", "editor_find", "editor_new", "editor_run", "editor_filter", "editor_layer", "editor_select", "editor_assist"].every((n) => ET.TOOLS[n] && ET.TOOLS[n].risk === "app"));
  const samples = ["file.print", "file.printpreview", "laser.start", "image.flip", "plot.send", "layer.dup", "h2d.job", "file.export"];
  check("isHardware: printing / laser / plotter / H2D / *.send - not print preview, export or ordinary commands", JSON.stringify(samples.map(ET.isHardware)) === JSON.stringify([true, false, true, false, true, false, true, false]));
  check("…the page's list is the server's (pcagent.js)", samples.every((s) => ET.isHardware(s) === PA.isHardware(s)));
  const asked = [], sent = [];
  const ctx = (yes) => ({ app: async (d) => { sent.push(d.action); return { ok: true, result: JSON.stringify({ label: "Print", state: {} }) }; }, ask: async (d) => { asked.push(d); return { ok: yes }; } });
  let err = ""; try { await ET.TOOLS.editor_run.run({ id: "file.print" }, ctx(false)); } catch (e) { err = e.message; }
  check("HARDWARE: a print command ASKS first; a no = not sent (and the page never got it)", asked.length === 1 && asked[0].kind === "hardware" && /not sent/.test(err) && sent.length === 0, { asked, err, sent });
  await ET.TOOLS.editor_run.run({ id: "file.print" }, ctx(true));
  check("…a yes = sent to the page, marked approved (hardwareOk)", asked.length === 2 && sent.length === 1 && sent[0].hardwareOk === true);
  asked.length = 0; sent.length = 0;
  await ET.TOOLS.editor_run.run({ id: "image.fliph" }, ctx(true));
  check("…an ordinary command is never asked", asked.length === 0 && sent.length === 1 && sent[0].id === "image.fliph" && sent[0].hardwareOk === false);
  check("jsonArg: JSON or 'radius 4, amount 80'", JSON.stringify(ET.jsonArg('{"radius": 4}')) === '{"radius":4}' && JSON.stringify(ET.jsonArg("radius 4, amount 80, mono true")) === '{"radius":4,"amount":80,"mono":true}');
  // the page's registry helpers
  const MENUS = [["Image", ["image.fliph", "-", { label: "Adjustments", items: ["adj.levels"] }]], ["Layer", ["layer.dup"]]];
  const mp = PA.menuPaths(MENUS);
  check("menuPaths: each command's place in the menus (submenus too)", mp["image.fliph"] === "Image" && mp["adj.levels"] === "Image ▸ Adjustments" && mp["layer.dup"] === "Layer", mp);
  const cmds = [{ id: "image.fliph", label: "Flip Canvas Horizontal", path: "Image" }, { id: "layer.dup", label: "Duplicate Layer", path: "Layer" }, { id: "edit.fill", label: "Fill…", path: "Edit" }];
  const found = PA.findIn(cmds, [{ id: "gaussian", name: "Gaussian Blur", group: "Blur" }], "flip the picture");
  check("findIn: words -> the commands that fit (best first) + filters", found.commands[0].id === "image.fliph" && found.commands.length === 1 && PA.findIn(cmds, [{ id: "gaussian", name: "Gaussian Blur", group: "Blur" }], "blur").filters[0].id === "gaussian", found);
  // the tool loop knows them
  const call = LA.parseCall('<tool>{"name": "editor_run", "id": "layer.dup"}</tool>');
  check("llmAgent.parseCall lifts the editor tools' flat keys (id, params, which, …)", call && call.name === "editor_run" && call.args.id === "layer.dup", call);
  check("…editor_ results are shown in the step line (did / label)", /editor_/.test(read("lib/llmAgent.js")) && /ET\(\)\.TOOLS/.test(read("lib/llmAgent.js")));
  // ---- the page: the 🎯 card
  check("ptgoal summaryOf: done / stopped / not finished, where it is saved", /Done - 2 of 2 steps done and checked/.test(PG.summaryOf({ status: "done", plan: [{ status: "done" }, { status: "done" }], dir: "/p/agent/runs/x" }))
    && /saved in \/p\/agent\/runs\/x/.test(PG.summaryOf({ status: "done", plan: [], dir: "/p/agent/runs/x" })) && /Stopped - 1 of 3/.test(PG.summaryOf({ status: "stopped", plan: [{ status: "done" }, { status: "skipped" }, { status: "skipped" }] }))
    && /Not finished - Stopped at step 2/.test(PG.summaryOf({ status: "failed", summary: "Stopped at step 2: x", plan: [{ status: "done" }, { status: "failed" }] })));
  check("…stepHtml: the mark, the step, what it saw, escaped", (() => { const h = PG.stepHtml({ do: "<b>x</b>", status: "done", said: "ok", tools: [{ tool: "editor_new", ok: true }] }, 0, -1); return /✓/.test(h) && /&lt;b&gt;x/.test(h) && /→ ok/.test(h) && /editor new/.test(h); })());

  // ---- wiring pins
  const ie = JSON.parse(read("ext/imageeditdock/ext.json")).scripts, pd = JSON.parse(read("ext/promptdock/ext.json")).scripts;
  check("ext.json: pcagent.js before imageedit.js (loaded before the editor mounts); ptgoal.js after ptapp.js", ie.indexOf("pcagent.js") > 0 && ie.indexOf("pcagent.js") < ie.indexOf("imageedit.js") && pd.indexOf("ptgoal.js") === pd.indexOf("ptapp.js") + 1);
  check("imageedit.js installs PCAgent after PCAssist", /PCAssist\.install\(E\);\s*\n\s*if \(win\.PCAgent && win\.PCAgent\.install\) win\.PCAgent\.install\(E\);/.test(read("ext/imageeditdock/imageedit.js")));
  check("the prompt docker has 🎯 (ptGoal) after 🎛", /id="ptApp"[\s\S]*id="ptGoal"[\s\S]*>🎯<\/button>/.test(read("ext/promptdock/dock.html")));
  const ix = read("static/index.html");
  check("chatSend: Goal mode takes the message before the screenplay / docker routes", ix.indexOf("H3Goal.route(t)") > 0 && ix.indexOf("H3Goal.route(t)") < ix.indexOf("bgScenes.maybeScreenplay(t)"));
  check("ptapp.js: editor_ asks -> PCAgent.act; polls while a goal runs", /\^editor_\//.test(read("ext/promptdock/ptapp.js")) && /PCAgent\.act\(act\)/.test(read("ext/promptdock/ptapp.js")) && /H3Goal\.running\(\)/.test(read("ext/promptdock/ptapp.js")));
  check("ptagent.js: the 🔌 hardware ask (its own yes, no 'yes to all')", /a\.kind === "hardware"/.test(read("ext/promptdock/ptagent.js")) && /🔌 Yes, send it/.test(read("ext/promptdock/ptagent.js")));
  check("webSearch.chatTurn: hands each tool step on (opts.onStep) and gives 🎛 turns an asker", /opts\.onStep\(s\)/.test(read("routes/webSearch.js")) && /if \(o\.app && !o\.ask\)/.test(read("routes/webSearch.js")));
  const routes = []; require("../routes/agent").mount({ get: (p) => routes.push("GET " + p), post: (p) => routes.push("POST " + p), delete: (p) => routes.push("DELETE " + p) });
  check("routes/agent.js: POST goal, GET goal/:id, GET goals, POST stop / note", ["POST /api/agent/goal", "GET /api/agent/goal/:id", "GET /api/agent/goals", "POST /api/agent/goal/:id/stop", "POST /api/agent/goal/:id/note"].every((x) => routes.includes(x)), routes);
  check("never in server.js", !/goalAgent|editorAgentTools/.test(read("misc/server.js")));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
