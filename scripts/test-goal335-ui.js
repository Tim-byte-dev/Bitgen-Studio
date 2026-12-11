#!/usr/bin/env node
/* bitGen Studio 3.335.0 against the RUNNING app (+ a real browser): 🎯 Goal mode and 🖼 the image editor as the LLM's tools.
 * The prompt docker's 🎯 (kept), a message sent with it on going to /api/agent/goal (not the ordinary chat) with the switches and
 * the app's state, the live plan card (planning, ⏳ the step running, ✓ done with what was seen and the tools, ⏹ / ✎ note),
 * the reply saying how it went and where it is saved; then the REAL editor through window.PCAgent.act (a new picture, the
 * registry found by words, a command run with the state after it, a dialog command refused, a filter, a text layer, the
 * selection) and a hardware command refused without approval; an 🎛 editor ask from the tool loop answered by the page
 * (ptapp.js -> PCAgent) and a 🔌 hardware ask shown with its own yes / no (ptagent.js). No Playwright = SKIP.
 * Tim: "so i ask for something, the llm builds the plan and executes it with all the tools we have like i would". */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  let started = null, polls = 0, chatHit = 0, fakeAsks = []; const answers = [];
  const plan = (st) => ({ ok: true, id: "g1", goal: "make a sale poster", status: st, current: st === "running" ? 1 : -1, ended: st === "done" ? Date.now() : 0, dir: "/proj/agent/runs/2026-12-11T10-00-00", summary: "", notes: [],
    plan: st === "planning" ? [] : [
      { do: "make a new 1080 x 1080 picture", check: "it is open", status: "done", said: "1080 × 1080 open", tools: [{ tool: "editor_new", ok: true }, { tool: "editor_state", ok: true }] },
      { do: "add the title SALE", check: "a text layer", status: st === "done" ? "done" : "doing", said: st === "done" ? "a text layer SALE" : "", tools: [] }] });
  try {
    await p.route("**/api/agent/goal", async (rt) => { started = JSON.parse(rt.request().postData() || "{}"); await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: "g1" }) }); });
    await p.route("**/api/agent/goal/g1", async (rt) => { polls++; const st = polls < 2 ? "planning" : polls < 4 ? "running" : "done"; await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(plan(st)) }); });
    await p.route("**/api/chat", async (rt) => { chatHit++; await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ session: "s", reply: "ordinary" }) }); });
    await p.route("**/api/agent/asks", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ asks: fakeAsks }) }));
    await p.route("**/api/agent/answer", async (rt) => { const a = JSON.parse(rt.request().postData() || "{}"); answers.push(a); fakeAsks = fakeAsks.filter((x) => x.id !== a.id); await rt.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Goal && document.getElementById("ptGoal") && window.imageEditorInstance && window.imageEditorInstance.E && window.PCAgent && window.PCAgent.E, null, { timeout: 60000 });
    await p.waitForTimeout(1000);

    /* ---- 🎯 the button */
    await ev(() => localStorage.setItem("h3.chat.goal", "0"));
    await ev(() => document.getElementById("ptGoal").click());
    check("🎯 Goal mode: the prompt docker's button turns it on (pressed, kept)", await ev(() => document.getElementById("ptGoal").getAttribute("aria-pressed") === "true" && localStorage.getItem("h3.chat.goal") === "1" && H3Goal.on()));

    /* ---- a goal: planned, done step by step, the card live */
    const sendP = ev(() => chatSend("make a sale poster"));
    await p.waitForSelector("#chatlog .goalcard", { state: "attached", timeout: 10000 });
    await p.waitForTimeout(300);
    const live = await ev(() => { const c = [...document.querySelectorAll("#chatlog .goalcard")].pop(); return { title: c.querySelector(".gtitle").textContent, stop: getComputedStyle(c.querySelector(".gstop")).display !== "none", note: !!c.querySelector(".gnotein"), busy: H3Goal.running() }; });
    check("…the message went to /api/agent/goal (not the chat) with the model and the 🧰 / 🎮 / 🌐 switches and the app's state", started && started.goal === "make a sale poster" && "llm_file" in started && "files" in started && "ue" in started && "web" in started && "app_state" in started && chatHit === 0, started);
    check("…a live 🎯 card in the chat: the goal, ⏹ Stop and a ✎ note box while it runs", live.title === "make a sale poster" && live.stop && live.note && live.busy, live);
    await p.waitForFunction(() => [...document.querySelectorAll("#chatlog .goalcard .gstep")].length === 2, null, { timeout: 10000 });
    const mid = await ev(() => [...document.querySelectorAll("#chatlog .goalcard .gstep")].map((s) => s.dataset.st + ":" + s.textContent.replace(/\s+/g, " ").trim()));
    check("…the plan's steps: ✓ done with what it saw and its tools, ⏳ the one running", /^done:✓1\. make a new 1080 x 1080 picture→ 1080 × 1080 open/.test(mid[0]) && /editor new/.test(mid[0]) && /^doing:⏳2\. add the title SALE/.test(mid[1]), mid);
    await sendP;
    const end = await ev(() => { const L = [...document.querySelectorAll("#chatlog > *")]; const c = [...document.querySelectorAll("#chatlog .goalcard")].pop(); return { last: L[L.length - 1].textContent, steps: [...c.querySelectorAll(".gstep")].map((s) => s.dataset.st), stop: getComputedStyle(c.querySelector(".gstop")).display, running: H3Goal.running() }; });
    check("…when it ends: both steps ✓, ⏹ gone, the reply says how it went and where the run is saved", end.steps.join() === "done,done" && end.stop === "none" && !end.running && /🎯 Done - 2 of 2 steps done and checked/.test(end.last) && /agent\/runs/.test(end.last), end);
    await ev(() => document.getElementById("ptGoal").click());
    await ev(() => chatSend("hello there"));
    check("🎯 off: an ordinary chat message again", chatHit === 1 && await ev(() => !H3Goal.on()));

    /* ---- 🖼 the real editor through PCAgent */
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.waitForTimeout(500);
    const act = (a) => ev(async (a) => { const r = await PCAgent.act(a); return Object.assign({}, r, { res: r.result ? JSON.parse(r.result) : null }); }, a);
    let r = await act({ do: "editor_new", width: 400, height: 300, background: "#204060", name: "agent.png" });
    check("editor_new: a 400 × 300 picture, the state after it in the answer", r.ok && r.res.state.picture.w === 400 && r.res.state.picture.h === 300 && r.res.state.layers.length === 1, r);
    r = await act({ do: "editor_find", what: "flip horizontal" });
    const reg = r.res;
    check("editor_find (the registry, read from the editor): commands by words with their menu path; the editor's whole table counted", r.ok && reg.total > 200 && reg.commands.some((c) => /flip/i.test(c.label) && c.path) && reg.commands[0].enabled !== undefined, reg && { total: reg.total, first: reg.commands.slice(0, 3) });
    const blur = (await act({ do: "editor_find", what: "gaussian blur" })).res.filters;
    check("…filters with their settings (range min / max)", blur.some((f) => f.id === "gaussian" && f.params.some((q) => q.type === "range" && q.max > q.min)), blur);
    r = await act({ do: "editor_run", id: "layer.dup" });
    check("editor_run: a command runs (an undo step), the state after it (2 layers)", r.ok && r.res.changed && r.res.state.layers.length === 2, r);
    const dlgId = await ev(() => [...PCAgent.E.ui.CMD.values()].find((c) => /…$/.test(c.label) && (!c.enabled || c.enabled())).id);
    r = await act({ do: "editor_run", id: dlgId });
    check("…a command that opens a dialog is refused (no dialog left open)", !r.ok && /opens a dialog/.test(r.why) && await ev(() => ![...document.querySelectorAll(".kxdlg")].some((d) => d.offsetParent !== null)), r);
    r = await act({ do: "editor_run", id: "file.print" });
    check("…🔌 a hardware command (print) is refused without the user's approval", !r.ok && /approval/.test(r.why), r);
    r = await act({ do: "editor_filter", id: "gaussian", params: { radius: 3 } });
    check("editor_filter: Gaussian Blur applied with its setting", r.ok && /Gaussian/.test(r.res.name) && /Gaussian/.test(r.res.state.lastStep), r);
    r = await act({ do: "editor_layer", action: "text", text: "SALE", x: 40, y: 60, size: 48, color: "#ffffff" });
    check("editor_layer text: a text layer SALE, picked", r.ok && r.res.state.layers.some((l) => l.type === "text") && r.res.state.layers.length === 3, r);
    r = await act({ do: "editor_layer", action: "rename", value: "Title" });
    check("…rename the picked layer", r.ok && r.res.state.picked === "Title", r);
    r = await act({ do: "editor_select", what: "rect", x: 10, y: 20, w: 100, h: 50 });
    check("editor_select rect: the selection's box in the state", r.ok && r.res.state.selection && Math.abs(r.res.state.selection.x - 10) <= 2 && Math.abs(r.res.state.selection.w - 100) <= 3, r);
    r = await act({ do: "editor_layer", action: "spin" });
    check("…an action it does not know says which there are", !r.ok && /new, text, select/.test(r.why), r);

    /* ---- the tool loop's asks, answered by the page */
    await ev(() => { localStorage.setItem("h3.chat.app", "1"); window.chatSetBusy(true); });
    fakeAsks = [{ id: "a1", kind: "app", action: { do: "editor_state" } }];
    await p.waitForFunction(() => true); for (let i = 0; i < 30 && !answers.some((a) => a.id === "a1"); i++) await p.waitForTimeout(150);
    const a1 = answers.find((a) => a.id === "a1");
    check("🎛 an editor ask from the tool loop: ptapp.js hands it to PCAgent, the state answered", a1 && a1.ok && JSON.parse(a1.result).picture.w === 400, a1);
    fakeAsks = [{ id: "h1", kind: "hardware", what: "file.print", detail: "The LLM wants to run the image editor's command \"file.print\"" }];
    await p.waitForSelector("#agentAskDlg[open]", { timeout: 6000 }).catch(() => {});
    const dl = await ev(() => ({ open: !!document.querySelector("#agentAskDlg[open]"), title: (document.getElementById("agAskTitle") || {}).textContent, yes: (document.getElementById("agAskYes") || {}).textContent, all: getComputedStyle(document.getElementById("agAskAll")).display }));
    check("🔌 a hardware ask: its own dialog (send to hardware, 🔌 Yes, no 'yes to all')", dl.open && /hardware/.test(dl.title) && /Yes, send it/.test(dl.yes) && dl.all === "none", dl);
    await ev(() => document.getElementById("agAskNo").click());
    for (let i = 0; i < 20 && !answers.some((a) => a.id === "h1"); i++) await p.waitForTimeout(100);
    check("…No = not approved", answers.some((a) => a.id === "h1" && a.ok === false), answers);
    await ev(() => { window.chatSetBusy(false); localStorage.setItem("h3.chat.app", "0"); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
