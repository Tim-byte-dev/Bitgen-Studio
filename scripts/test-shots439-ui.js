#!/usr/bin/env node
/* bitGen Studio 3.439.0 against the RUNNING app (+ a real browser): 🤳 A CHARACTER SENDS SELFIES WHEN ASKED, AND OF ITS OWN WITH 💌 ON. Tim (17 Dec,
 * verbatim): "if the character may message button is on then allow the character to send selfie pictures or selfie videos when they choose to.
 * they can generate without my approval 3 pictures and or videos in 1 hour if i don't respond. if i ask for a selfie or a picture or a pic, they
 * can automatically send one to queue , if i ask for a vid or video they can send a video selfie to the queue to start generating automatically."
 *   Talking to Ivy in the prompt chat: "send me a pic" + Enter -> her answer, then her 🤳 goes to Generate by itself (no 🤳 of yours);
 *   "can you send me a video?" -> her 🎥 starts by itself (its photo first). 💌 clicked on; while you are away (the 💌 tick - its timer
 *   stood in by calling it) she sends a selfie of her own: "🤳 Ivy sent you a selfie" in her tab, its render started; at once again = not
 *   yet (15 min apart, 3 an hour). Her words: a stand-in LLM through the REAL talk() / selfie lib in this process; Generate watched.
 *   The server must run in the 💌 hours (9 am - 9 pm its local time) for the last part - else that refusal is what is checked. */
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
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js")), SF = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const NAME = "UI439 Ivy Shots";
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", age: 29, notes: "short black hair", persona: "A potter.", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ivy" } }));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const sel = [];
  try {
    await p.route("**/api/characters/talk", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      const j = await M.talk(core, { name: q.name, text: q.text, turns: q.turns || [], complete: async () => ({ ok: true, text: /video/.test(q.text) ? "On it - rolling!" : "Sure, one sec!" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/characters/selfie", async (r) => { const q = JSON.parse(r.request().postData() || "{}"); sel.push({ kind: q.kind, own: !!q.own });
      const j = await SF.prompt(core, { name: q.name, kind: q.kind, shot: q.shot, own: q.own === true, turns: [], complete: async () => ({ ok: true, text: q.own
        ? "KIND: photo\nNOW: nothing\nSAY: The glaze came out - look!\nPROMPT: a selfie of a 29-year-old woman holding a blue bowl in her studio"
        : "NOW: nothing\nSAY: Here I am!\nFRAME: a selfie of a 29-year-old woman at a potter's wheel\nPROMPT: a selfie of a 29-year-old woman at a potter's wheel, clay on her hands" }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && window.H3Talk && window.H3Selfie && window.H3Initiative && typeof window.generateFrom === "function", null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { window.__gen = []; window.generateFrom = async (k, t) => { const o = window.H3GenOnce || {}; window.__gen.push({ k, t, frameOf: o.frameOf || "", character: o.character || "" }); }; });
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); if (H3Talk.who()) H3Talk.set(""); });
    await p.waitForTimeout(400);
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: NAME }).locator(".ctone").click(); await p.waitForTimeout(500);
    // ---- asked in words: a pic
    await p.locator("#prompt").fill("send me a pic"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => window.__gen.length >= 1, null, { timeout: 20000 });
    await p.waitForTimeout(400);
    const g1 = await ev(() => window.__gen[0]), log1 = await ev(() => [...document.querySelectorAll("#chatlog .cm:not(.day)")].map((e) => (e.classList.contains("user") ? "U:" : "A:") + (e.querySelector(".ctext") || e).textContent.trim().slice(0, 60)));
    check("'send me a pic': her answer, then her 🤳 goes to Generate BY ITSELF (a picture, her prompt) - no 🤳 of yours", g1.k === "image" && /potter's wheel/.test(g1.t) && g1.character === NAME && sel[0] && sel[0].kind === "image" && !sel[0].own
      && log1.some((l) => /^A:Sure, one sec!/.test(l)) && log1.some((l) => /^A:Here I am!/.test(l)) && !log1.some((l) => /^U:🤳$/.test(l)), { g1, log1, sel });
    // ---- asked in words: a video
    await p.locator("#prompt").fill("can you send me a video?"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => window.__gen.length >= 2, null, { timeout: 20000 });
    const g2 = await ev(() => window.__gen[1]), q2 = await ev(() => GQ.items.filter((x) => x.hold && x.mode === "video").length);
    check("'can you send me a video?': her 🎥 starts by itself - its photo first, the video waiting in the queue for it", sel[1] && sel[1].kind === "video" && g2.k === "image" && g2.frameOf === "video" && q2 >= 1, { g2, q2, sel });
    // ---- 💌 on: one of her own while you are away
    await p.locator("#chatInit").click(); await p.waitForTimeout(500);
    check("💌 clicked: on - its tip says she may send selfies of her own (3 an hour while you do not answer)", await ev(() => document.getElementById("chatInit").getAttribute("aria-pressed") === "true" && /selfie or video selfie of its own \(at most 3 an hour/.test(document.getElementById("chatInit").title)));
    const due = await ev(async () => (await (await fetch("/api/characters/initiative/shots")).json()).due || []);
    const inHours = due.includes(NAME);
    if (inHours) {
      const n0 = await ev(() => window.__gen.length);
      const t1 = await ev(async () => { const r = await H3Initiative.shotTick(true); return r ? { name: r.name, kind: r.kind } : null; });
      await p.waitForTimeout(500);
      const own = await ev(() => { const e = [...document.querySelectorAll("#chatlog .cm.initshot")].pop(); return e ? { who: e.querySelector(".who").textContent, text: e.querySelector(".ctext").textContent } : null; });
      const g3 = await ev((i) => window.__gen[i], n0);
      check("while you are away (the 💌 tick): a selfie of HER OWN - '🤳 Ivy sent you a selfie' with her line, its render started", t1 && t1.name === NAME && t1.kind === "image" && own && /🤳 Ivy sent you a selfie/.test(own.who) && /The glaze came out/.test(own.text) && g3 && g3.k === "image" && /blue bowl/.test(g3.t) && sel.some((x) => x.own), { t1, own, g3 });
      const t2 = await ev(async () => !!(await H3Initiative.shotTick(true)));
      check("…at once again: not yet (15 minutes apart; 3 an hour while you do not answer)", t2 === false && !(await ev(async () => (await (await fetch("/api/characters/initiative/shots")).json()).due || [])).includes(NAME));
    } else {
      console.log("NOTE: the server is outside the 💌 hours (9 am - 9 pm its local time) - checking the refusal instead");
      check("outside the 💌 hours: she sends none of her own", (await ev(async () => !!(await H3Initiative.shotTick(true)))) === false);
    }
    await p.locator("#chatInit").click(); await p.waitForTimeout(300);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { H3Talk.set(""); GQ.items.length = 0; paintQueue(); }); } catch (e) { /* fine */ }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
