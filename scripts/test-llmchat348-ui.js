#!/usr/bin/env node
/* bitGen Studio 3.348.0 against the RUNNING app (+ a real browser): the quick prompt is the 💬 LLM chat (status bar, title), its 🎭 ▾ lists
 * the characters with ＋ Add new… / ⤓ Import… last; a character picked = it answers (here it has no LLM of its own, so the window offers
 * 🧠 Use <LLM> for it), its own conversation; back to the assistant = the docker's conversation again; ＋ Add new opens the character dialog.
 * Tim: "change quickpromt to llm chat, add a dropdown with our list of characters, with add new and import as the last 2 items in the
 * dropdown. So we can use our specialist for specialty jobs". Screenshot /tmp/llmchat348.png */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const NAME = "Lighting Specialist 348";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && document.getElementById("tQp"), null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await ev(async (name) => { localStorage.removeItem("h3.qp.who"); await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, type: "person" }) }); }, NAME);
    const sb = await ev(() => ({ text: document.getElementById("tQp").textContent, title: document.getElementById("tQp").title, alias: window.H3LLMChat === window.H3QuickPrompt }));
    check("the status bar's button is 💬 LLM chat (Ctrl+Shift+Space); window.H3LLMChat", sb.text === "💬 LLM chat" && /Ctrl\+Shift\+Space/.test(sb.title) && sb.alias, sb);
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev(() => H3QuickPrompt.fillWho(true)); await p.waitForTimeout(500);
    const w = await ev(() => { const s = document.getElementById("qpWho"), o = [...s.options]; const t = document.getElementById("sf-quickprompt"); return { vals: o.map((x) => x.value), texts: o.map((x) => x.textContent), first: s.parentElement.firstElementChild === s, title: t ? t.textContent.slice(0, 60) : "" }; });
    check("the window is the 💬 LLM chat; 🎭 ▾ first on its bar: 💬 bitGen assistant, the characters, ＋ Add new character… and ⤓ Import character… the last two",
      /💬 LLM chat/.test(w.title) && w.first && w.vals[0] === "" && w.vals.includes(NAME) && w.vals.slice(-2).join() === "__new,__import" && /Add new/.test(w.texts[w.texts.length - 2]) && /Import/.test(w.texts[w.texts.length - 1]), w);
    // pick the specialist, ask it something
    await ev((name) => { const s = document.getElementById("qpWho"); s.value = name; s.dispatchEvent(new Event("change")); }, NAME); await p.waitForTimeout(400);
    await ev(async () => { document.getElementById("qpText").value = "how should I light a portrait?"; await H3QuickPrompt.send(); });
    await p.waitForTimeout(400);
    const a = await ev(() => { const S = H3QuickPrompt.state(), log = document.getElementById("qpLog"); return { who: S.who, ph: document.getElementById("qpText").placeholder, msgs: S.msgs.map((m) => ({ role: m.role, need: m.need || "", who: m.who || "", text: m.text.slice(0, 80) })), btn: !!log.querySelector('[data-qp="usellm"]'), btnText: (log.querySelector('[data-qp="usellm"]') || {}).textContent || "" }; });
    check("🎭 the specialist picked: Enter asks IT (POST /api/quick/talk) - with no LLM of its own the window says so and offers 🧠 Use <the prompt docker's LLM> for it",
      a.who === "Lighting Specialist 348" && /ask Lighting Specialist 348/.test(a.ph) && a.msgs.length === 2 && a.msgs[1].need === "Lighting Specialist 348" && a.btn && /🧠 Use .* for Lighting Specialist 348/.test(a.btnText), a);
    // back to the assistant: its own conversation; the empty character talk was not kept
    const hist = await ev(async (name) => (await (await fetch("/api/quick/history?ctx=" + encodeURIComponent("char:" + name))).json()).messages.length, NAME);
    await ev(() => { const s = document.getElementById("qpWho"); s.value = ""; s.dispatchEvent(new Event("change")); }); await p.waitForTimeout(600);
    const back = await ev(() => ({ who: H3QuickPrompt.state().who, kept: localStorage.getItem("h3.qp.who"), empty: !!document.querySelector("#qpLog .qpempty") || H3QuickPrompt.state().msgs.every((m) => !m.need), help: /reads the Help/.test(document.getElementById("qpLog").textContent) || H3QuickPrompt.state().msgs.length > 0 }));
    check("…a failed answer is not kept in its conversation; 💬 bitGen assistant again = the docker's own conversation (the pick remembered)", hist === 0 && back.who === "" && back.kept === "" && back.empty && back.help, { hist, back });
    // ＋ Add new character -> the Video docker's NEW dialog (when the docker is here)
    const nw = await ev(async () => { const has = !!document.getElementById("chNew"); const s = document.getElementById("qpWho"); s.value = "__new"; s.dispatchEvent(new Event("change")); await new Promise((r) => setTimeout(r, 400));
      const dlg = document.getElementById("chDlgTitle"); const box = dlg && dlg.closest("dialog, .modal, .dlg, [role=dialog]"); return { has, title: dlg ? dlg.textContent : "", open: !!(box && (box.open || getComputedStyle(box).display !== "none")), sel: s.value, msg: document.getElementById("qpMsg").textContent }; });
    check("＋ Add new character… opens the character dialog (New character) and the ▾ stays on who it was", (!nw.has && /Video docker/.test(nw.msg)) || (nw.title === "New character" && nw.sel === ""), nw);
    await ev(() => { for (const d of document.querySelectorAll("dialog[open]")) try { d.close(); } catch (e) { /* fine */ } document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    // ⤓ Import character… with a bad file: a clear note, nothing picked
    const im = await ev(async () => { const out = await H3QuickPrompt.importChars([new File(["not a zip"], "notes.txt")]); return { out, msg: document.getElementById("qpMsg").textContent, who: H3QuickPrompt.state().who }; });
    check("⤓ Import character… takes .zip files only (a .txt = a clear note, no one picked)", Array.isArray(im.out) && im.out.length === 0 && /\.zip/.test(im.msg) && im.who === "", im);
    await p.screenshot({ path: "/tmp/llmchat348.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(async (name) => { await fetch("/api/characters/" + encodeURIComponent(name), { method: "DELETE" }); await fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: "char:" + name }) }); localStorage.removeItem("h3.qp.who"); if (H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); }, NAME); await p.waitForTimeout(800); } catch (e) { /* the page went */ }   // closed again (it is remembered)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
