#!/usr/bin/env node
/* bitGen Studio 3.340.0 against the RUNNING app (+ a real browser): 🌱 a character learns, with Tim as the gate. A made-up character
 * (through the API, removed after) with three proposals its LLM made (learning/proposed.json): its card shows 🌱3; clicking it opens
 * the chat with it and the review card; a corrected ✓ is written into family.info (the real route, checked on disk), ✕ writes nothing,
 * ✓ all puts the heard one into its knowledge; 🌱 with nothing waiting asks its LLM (stood in for); every 8th exchange it thinks it over
 * by itself. lib/characterLearn.js itself: scripts/test-learn340.js. No Playwright = SKIP. Tim: "assign an llm to them so they can become
 * real and learn and interact with each other and me". */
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
const NAME = "Bea Learntest";
const M = require("../lib/characterMind");
const fs = require("fs");
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  const learns = []; let talkN = 0;
  try {
    await p.route("**/api/characters/talk", async (rt) => { const j = JSON.parse(rt.request().postData() || "{}"); talkN++;
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: j.name, reply: "Mm, I see - " + talkN, llm: "bea.gguf", recalled: 0, knowledge: 0 }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Talk && window.H3Learn && document.getElementById("chatLearn") && window.bgCharacters, null, { timeout: 60000 });
    await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}); localStorage.setItem("h3.chat.talk", ""); }, NAME);
    await ev(async (n) => { await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, persona: "A beekeeper." }) });
      await fetch("/api/characters/llm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, llm_file: "bea.gguf" }) }); }, NAME);
    // what its LLM proposed (as lib/characterLearn.js stores it - that half is test-learn340.js)
    const dir = M.mindDir(NAME); fs.mkdirSync(path.join(dir, "learning"), { recursive: true });
    fs.writeFileSync(path.join(dir, "learning", "proposed.json"), JSON.stringify({ items: [
      { id: "pa", at: "2026-12-12T09:00:00Z", status: "pending", file: "family.info", text: "Tim's daughter is called An", topic: "ann", source: "said", from: "Tim" },
      { id: "pb", at: "2026-12-12T09:00:00Z", status: "pending", file: "knowledge", text: "The bridge closes on Sundays", topic: "bridge", source: "heard", from: "Tim" },
      { id: "pc", at: "2026-12-12T09:00:00Z", status: "pending", file: "behaviour.info", text: "Tim wants Bea to sing", topic: "songs", source: "said", from: "Tim" }] }));
    await ev(async () => { const d = document.getElementById("videodock"); if (d && d.classList.contains("dockgone")) toggleDockGone("videodock", "tVD"); await bgCharacters.refresh(); });
    await p.waitForFunction((n) => { const c = document.querySelector('#chList .chcard[data-name="' + n + '"]'); return c && c.querySelector(".chlearn"); }, NAME, { timeout: 15000 });
    check("its card in the Video docker shows 🌱3 - three things it learned wait for your ✓", await ev((n) => document.querySelector('#chList .chcard[data-name="' + n + '"] .chlearn').textContent, NAME) === "🌱3");
    await ev((n) => document.querySelector('#chList .chcard[data-name="' + n + '"] .chlearn').click(), NAME);
    await p.waitForFunction(() => document.querySelector("#chatlog .learncard"), null, { timeout: 10000 });
    await p.waitForTimeout(400);
    const c1 = await ev(() => { const c = document.querySelector("#chatlog .learncard"); return { who: H3Talk.who(), rows: c.querySelectorAll(".lrow").length, heard: /👂 Tim/.test(c.textContent), kn: /📚 knowledge/.test(c.textContent), btn: document.getElementById("chatLearn").textContent, shown: getComputedStyle(document.getElementById("chatLearn")).display !== "none" }; });
    check("…clicking it: the chat with that character, the card 'What Bea learned' with each line (where it goes, 👂 heard from Tim); 🌱 3 on the chat bar", c1.who === NAME && c1.rows === 3 && c1.heard && c1.kn && c1.btn === "🌱 3" && c1.shown, c1);
    await ev(() => { const r = document.querySelector('#chatlog .learncard .lrow[data-id="pa"]'); r.querySelector(".ltext").value = "Tim's daughter is called Ann"; r.querySelector(".lok").click(); });
    await p.waitForTimeout(600);
    const fam = fs.readFileSync(path.join(dir, "family.info"), "utf8");
    check("✓ after correcting the line: written into its family.info (\"thing | detail | date\") - the card says where", /^Tim's daughter is called Ann \| ann \| \d{4}-\d{2}-\d{2}$/m.test(fam) && await ev(() => /→ family\.info/.test(document.querySelector("#chatlog .learncard").textContent)), fam);
    await ev(() => document.querySelector('#chatlog .learncard .lrow[data-id="pc"] .lno').click()); await p.waitForTimeout(500);
    check("✕: nothing written (no behaviour.info), the line struck through", !fs.existsSync(path.join(dir, "behaviour.info")) && await ev(() => !!document.querySelector('#chatlog .learncard .lrow[data-id="pc"] span[style*="line-through"]')));
    await ev(() => document.querySelector("#chatlog .learncard .lall").click()); await p.waitForTimeout(700);
    const K = M.knowledgeOf(dir, "");
    check("✓ all: the heard one goes into its knowledge (.kind ok + .know, 'heard from Tim' kept); 🌱 back to empty, the card's badge gone",
      K.kind.length === 1 && K.kind[0].status === "ok" && /heard from Tim/.test(K.know[K.kind[0].id].text) && await ev(() => document.getElementById("chatLearn").textContent === "🌱") && await ev((n) => !document.querySelector('#chList .chcard[data-name="' + n + '"] .chlearn'), NAME), K);
    // 🌱 with nothing waiting = its LLM thinks it over now (stood in for here)
    await p.route("**/api/characters/learn", async (rt) => { learns.push(JSON.parse(rt.request().postData() || "{}")); await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, items: [], skipped: 2 }) }); });
    await ev(() => window.__busyW = []); await ev(() => { const o = H3Busy.task; H3Busy.task = (w, f) => { window.__busyW.push(w); return o.call(H3Busy, w, f); }; });
    await ev(() => document.getElementById("chatLearn").click()); await p.waitForTimeout(800);
    const m1 = await ev(() => { const L = [...document.querySelectorAll("#chatlog .cm.assistant")]; const e = L[L.length - 1]; return { who: e.querySelector(".who").textContent, text: e.textContent }; });
    check("🌱 with nothing waiting: its own LLM is asked now (POST /api/characters/learn, the busy pill) - 'learned nothing new (2 it already knew)'",
      learns.length === 1 && learns[0].name === NAME && /thinking over what was said/.test((await ev(() => window.__busyW.join("|")))) && m1.who === "🌱" && /nothing new/.test(m1.text) && /2 thing/.test(m1.text), { learns, m1 });
    // every 8th exchange it thinks it over by itself
    for (let i = 0; i < 8; i++) await ev((i) => chatSend("tell me about the hives " + i), i);
    await p.waitForTimeout(1200);
    check("…and every 8th exchange with a character it thinks it over by itself (with the talk so far)", learns.length === 2 && learns[1].turns.length >= 8 && talkN === 8, { learns: learns.length, talkN, turns: learns[1] && learns[1].turns.length });
    await p.screenshot({ path: "/tmp/learn340.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); localStorage.setItem("h3.chat.talk", ""); }, NAME); } catch (e) { /* fine */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
