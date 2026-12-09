#!/usr/bin/env node
/* bitGen Studio 3.277.0 in a REAL browser: ✨ the quick prompt (static/quickchat.js) - LOCKED inside the docker it is for (the image
 * editor: put inside it when it opens, dragged out = back inside, follows the docker; a click in another docker does not move it while
 * open), YOUR WORDS (a ✨ Generate kept in the chat as your turn, tagged with the kind / style / where it goes, saved in the project's
 * quick chat), ↻ Retry (a generate made again; a chat asked again) and ⧉ Copy under your turns, ⧉ under replies. */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.H3QuickPrompt && window.SecFloat, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => toggleMax("imageeditdock", true)); await p.waitForTimeout(700);   // a big image editor docker (un-maximized at the end)
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(400, 300, "qp3277.png", (g) => { g.fillStyle = "#777"; g.fillRect(0, 0, 400, 300); }); });
    await ev(async () => { await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "imageedit" }) }); });
    await ev(() => document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await p.keyboard.press("Control+Shift+Space"); await p.waitForTimeout(900);
    const inside = () => ev(() => { const w = document.getElementById("sf-quickprompt") || document.getElementById("qpPanel"), h = document.getElementById("imageeditdock").getBoundingClientRect(), r = w.getBoundingClientRect(); return { ok: r.left >= h.left - 1 && r.top >= h.top - 1 && r.right <= h.right + 1 && r.bottom <= h.bottom + 1, r: [r.left, r.top, r.right, r.bottom].map(Math.round), h: [h.left, h.top, h.right, h.bottom].map(Math.round), ctx: H3QuickPrompt.state().ctx, open: H3QuickPrompt.isOpen() }; });
    const a1 = await inside();
    check("opened from the image editor: its docker = the image editor, the window INSIDE the image editor docker", a1.open && a1.ctx === "imageedit" && a1.ok, a1);
    await ev(() => { const w = document.getElementById("sf-quickprompt") || document.getElementById("qpPanel"); w.style.left = (window.innerWidth - 120) + "px"; w.style.top = "4px"; });
    await p.waitForTimeout(700);
    const a2 = await inside();
    check("dragged out of it (half off the window, over another docker): back inside the image editor", a2.ok, a2);
    await ev(() => { const t = document.getElementById("timelinedock") || document.getElementById("promptdock"); if (t) t.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); });
    await p.waitForTimeout(500);
    const a3 = await inside();
    check("a click in another docker while it is open: it stays with the image editor (its docker and its place)", a3.ctx === "imageedit" && a3.ok, a3);
    // ✨ Generate: your instruction in the chat, tagged, saved; ↻ Retry makes it again; ⧉ Copy
    await ev(() => { window.__seen = []; window.generateFrom = async (gm, text) => { window.__seen.push({ gm, text }); }; const t = document.getElementById("qpType"); t.value = "image"; t.dispatchEvent(new Event("change")); });
    await ev(async () => { document.getElementById("qpText").value = "a lighthouse at night"; await H3QuickPrompt.generate(); });
    await p.waitForTimeout(400);
    const g1 = await ev(async () => { const b = [...document.querySelectorAll("#qpLog .qpm.user")].pop(), h = await (await fetch("/api/quick/history?ctx=imageedit")).json(); return { text: b && b.querySelector(".qptx").textContent, tag: b && (b.querySelector(".qptag") || {}).textContent, btns: b ? [...b.querySelectorAll("[data-qp]")].map((x) => x.dataset.qp) : [], saved: h.messages.slice(-1)[0], seen: window.__seen.length }; });
    check("✨ Generate: your words in the chat as your turn, tagged 🖼 Image (+ where it goes), with ↻ Retry and ⧉ Copy under it", g1.text === "a lighthouse at night" && /🖼 Image/.test(g1.tag || "") && /image editor/.test(g1.tag || "") && g1.btns.join() === "retry,copy" && g1.seen === 1, g1);
    check("…kept in the project's quick chat (gen: image)", g1.saved && g1.saved.text === "a lighthouse at night" && g1.saved.gen && g1.saved.gen.type === "image", g1.saved);
    const g2 = await ev(async () => { const b = [...document.querySelectorAll("#qpLog .qpm.user")].pop(); b.querySelector('[data-qp="retry"]').click(); await new Promise((r) => setTimeout(r, 300)); return { seen: window.__seen.map((x) => x.gm + ":" + x.text), turns: document.querySelectorAll("#qpLog .qpm.user").length }; });
    check("↻ Retry under it: made again, the same kind and words (a new turn in the chat)", g2.seen.join("|") === "image:a lighthouse at night|image:a lighthouse at night" && g2.turns === 2, g2);
    const g3 = await ev(async () => { let got = null; try { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { got = t; } } }); } catch (e) { /* the fallback */ } const b = [...document.querySelectorAll("#qpLog .qpm.user")].pop(), c = b.querySelector('[data-qp="copy"]'); c.click(); await new Promise((r) => setTimeout(r, 100)); return { got, copied: H3QuickPrompt.state().copied, label: c.textContent }; });
    check("⧉ Copy: the turn's words copied (✓ Copied shown)", (g3.got === "a lighthouse at night" || g3.copied === "a lighthouse at night") && /Copied/.test(g3.label), g3);
    // a chat turn: ↻ Retry asks again (the LLM stood in for)
    await ev(() => { const real = window.fetch; window.__asked = []; window.fetch = (u, o) => { if (String(u).includes("/api/quick/chat")) { window.__asked.push(JSON.parse(o.body).text); return Promise.resolve(new Response('{"t":"tok","c":"Try a warm key light."}\n{"t":"done","text":"Try a warm key light."}\n', { headers: { "Content-Type": "application/x-ndjson" } })); } return real(u, o); }; });
    await ev(async () => { await H3QuickPrompt.send("how do I light this?"); });
    const c1 = await ev(async () => { const us = [...document.querySelectorAll("#qpLog .qpm.user")], me = us.pop(), rep = [...document.querySelectorAll("#qpLog .qpm.assistant")].pop(); me.querySelector('[data-qp="retry"]').click(); await new Promise((r) => setTimeout(r, 300)); return { asked: window.__asked, mine: me.querySelector(".qptx").textContent, replyBtns: [...rep.querySelectorAll("[data-qp]")].map((x) => x.dataset.qp) }; });
    check("a chat turn: ↻ Retry asks it again; the reply has ✨ Generate this, ✎ and ⧉ Copy", c1.asked.join("|") === "how do I light this?|how do I light this?" && c1.mine === "how do I light this?" && c1.replyBtns.join() === "gen,edit,copy", c1);
    check("no page errors", errs.length === 0, errs);
    await ev(() => { if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(); toggleMax("imageeditdock", false); });   // leave no open window / maximized docker in the saved layout
    await p.waitForTimeout(800);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); try { await ev(() => { if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(); toggleMax("imageeditdock", false); }); await p.waitForTimeout(600); } catch (x) { /* gone */ } }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
