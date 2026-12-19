#!/usr/bin/env node
/* bitGen Studio 3.445.0 against the RUNNING app (+ a real browser): 🎨 KEVIN MAKES THE POSTER EVEN WHEN HIS MODEL FORGETS HOW. Tim (17 Dec,
 * verbatim): "kevin just built a plain html, he can't build a pdf ready for printing or use any of the image editor tools. and doesn't even
 * generate backgrounds or images. his llm is glm 4.7 flash."
 *   Kevin's tab in the prompt chat; "an a3 poster for bitgen studio …" -> he asks (as GLM did); "generate it as a pdf" -> GLM's answer again:
 *   HTML + "I can't generate the PDF" (the REAL talk() in this process, a stand-in for GLM) -> the safety net: no HTML in the chat, "I'm making
 *   it in bitGen now", his 🎯 card -> bitGen's own plan (no model planning), each tool run directly in THIS page's REAL image editor
 *   (PCAgent.act): the layout (GLM writes no JSON -> bitGen's layout), the proof, the print PDF -> 📄 open the print PDF on the card. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  const BGI = await require("./bgikeep").snap(process.env.H3_URL || "http://127.0.0.1:8311/");   // 3.458.0: the .bgi files the designs make go again
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const GA = require(path.join(ROOT, "lib", "goalAgent.js")), DB = require(path.join(ROOT, "lib", "designBrief.js"));
  const NAME = "UI445 Kevin Net";
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A graphic designer.", designer: true, specialty: "graphic designer", llm_file: "glm-4.7-flash.gguf", bitgen: { speaksAs: "Kev" } }));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const HTML = "Right, I need to be straight with you. I can write you the HTML and you'd convert it with Smallpdf.\n\nBut I can't generate the PDF file directly from here.\n\n```html\n<!DOCTYPE html>\n<html><body><h1>BITGEN STUDIO</h1></body></html>\n```";
  const goals = [], acts = [];
  try {
    DB.setComplete(async () => ({ ok: true, text: "Sure! a creative tiger-stripe layout." }));   // GLM writes no layout JSON
    await p.route("**/api/characters/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      const j = await M.talk(core, { name: q.name, text: q.text, turns: q.turns || [], complete: async (o) => {
        if (/Write the design brief for what Tim wants made NOW/.test(o.messages[0].content)) return { ok: true, text: 'An A3 poster for print: "BITGEN STUDIO", "Free, open-source AI studio for your own computer", "No cloud · No subscription", "www.tigerart.com.au"; dark, tiger orange' };
        return { ok: true, text: /generate it as a pdf/.test(q.text) ? HTML : "What should it say - a tagline, the web address? A3?" }; } });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    // his goal: the REAL goal agent here; each tool's page action done by THIS page's REAL image editor (PCAgent.act)
    const appRun = async (d) => { acts.push(d.action.do); return ev(async (act) => { if (typeof showEditor === "function") { try { await showEditor(); } catch (e) { /* open */ } }
      try { return await window.PCAgent.act(act); } catch (e) { return { ok: false, why: String(e.message || e) }; } }, d.action); };
    await p.route("**/api/agent/goal", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); goals.push(q);
      const s = GA.start(core, { goal: q.goal, llm_file: q.llm_file, who: q.who, char: q.char, dir: "", appRun, ask: async () => ({ ok: true }),
        complete: async () => ({ ok: true, text: "GOOD: it reads well" }), turn: async () => ({ ok: false, error: "GLM's tool call was not read" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(s) }); });
    await p.route(/\/api\/agent\/goal\/g[^/]+$/, async (r) => { let v; try { v = GA.view(r.request().url().split("/").pop()); } catch (e) { v = { error: e.message }; } await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(v) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && window.H3Talk && window.H3Goal && window.PCAgent, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click();
    await ev(() => { if (H3Talk.who()) H3Talk.set(""); if (H3Goal.on()) H3Goal.set(false); const d = document.getElementById("chatdock"); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: NAME }).locator(".ctone").click(); await p.waitForTimeout(500);
    const say = async (t) => { await p.locator("#prompt").fill(t); await p.locator("#prompt").press("Enter"); };
    await say("hi kevin, please design an a3 poster for bitgen studio, www.tigerart.com.au");
    await p.waitForFunction(() => /What should it say/.test(document.getElementById("chatlog").textContent), null, { timeout: 20000 });
    check("his first ask: Kevin asks what goes on it - nothing started yet", goals.length === 0);
    await say("generate it as a pdf");
    await p.waitForFunction(() => /📄 open the print PDF/.test(document.getElementById("chatlog").textContent) || /🎯 (Done|Not finished)/.test(document.getElementById("chatlog").textContent.split("generate it as a pdf").pop()), null, { timeout: 90000 });
    const log = await ev(() => document.getElementById("chatlog").textContent.split("generate it as a pdf").pop());
    check("'generate it as a pdf' + GLM's HTML answer: no HTML or 'I can't' in the chat - 'I'm making it in bitGen now'", /I'm making it in bitGen now/.test(log) && !/DOCTYPE|Smallpdf|can't generate/.test(log), log.slice(0, 500));
    check("…his 🎯 goal started by itself, on his model, with the brief from the talk (the words in quotes)", goals.length === 1 && goals[0].llm_file === "glm-4.7-flash.gguf" && goals[0].char === NAME && /"BITGEN STUDIO"/.test(goals[0].goal), goals[0]);
    const v = GA.view(GA.list()[0].id);
    check("…bitGen's own plan, each tool done by the page's REAL image editor: the layout, the proof, the print PDF (GLM's tool calls never needed)", acts.join() === "editor_design,editor_proof,editor_print_pdf" && v.plan.map((s) => s.status).join() === "done,done,done", { acts, plan: v.plan.map((s) => [s.status, s.said]), status: v.status, summary: v.summary });
    const ed = await ev(() => { const E = window.imageEditorInstance && window.imageEditorInstance.E, S = E && E.S; return { n: S ? S.layers.length : -1, names: S ? S.layers.map((l) => l.name) : [], w: S && S.w, h: S && S.h }; });
    check("…the image editor holds the poster: A3 portrait, a named layer per part (Title, Footer …)", ed.n >= 4 && ed.names.includes("Title") && ed.names.includes("Footer") && ed.h > ed.w, ed);
    check("…the card: '📄 open the print PDF'", /📄 open the print PDF/.test(await ev(() => document.getElementById("chatlog").textContent)));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  DB.setComplete(null);
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  if (ds0) fs.writeFileSync(DSF, ds0);
  BGI.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
