#!/usr/bin/env node
/* bitGen Studio 3.338.0 against the RUNNING app (+ a real browser): 🗣 talking to a character with its own LLM and memory. A made-up
 * character (made through the API, removed after); its card's 💬 brings the chat docker forward with it picked in 🗣; 🧠 lists the
 * LLM folder and sets the character's own model (POST /api/characters/llm, the real route - checked in its profile); a message goes to
 * /api/characters/talk (not the ordinary chat) and the reply comes back under the CHARACTER's name; the next message carries the
 * conversation so far; a character with no LLM says so and the 🧠 picker lights up; "the assistant" again = the ordinary chat.
 * The LLM itself is stood in for (/api/characters/talk answered here) - lib/characterMind.js is covered by test-mind338.js.
 * No Playwright = SKIP. Tim: "assign an llm to them so they can become real and learn and interact with each other and me". */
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
const NAME = "Orla Talktest";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  const talks = []; let chatHit = 0, needLlm = false;
  try {
    await p.route("**/api/llms", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ files: ["/llm/orla-small.gguf", "/llm/other-7b.gguf"], engine_found: true, running: null }) }));
    await p.route("**/api/characters/talk", async (rt) => { const j = JSON.parse(rt.request().postData() || "{}"); talks.push(j);
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(needLlm ? { ok: false, need: "llm", error: `${j.name} has no LLM of its own yet - pick one` } : { ok: true, name: j.name, reply: "Hello Tim - reply " + talks.length, llm: "orla-small.gguf", recalled: 1, knowledge: 0 }) }); });
    await p.route("**/api/chat", async (rt) => { chatHit++; await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ session: "s", reply: "ordinary" }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Talk && document.getElementById("chatTalk") && window.bgCharacters, null, { timeout: 60000 });
    await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}); localStorage.setItem("h3.chat.talk", ""); }, NAME);
    await ev(async (n) => { await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, persona: "A ferry pilot." }) }); }, NAME);
    await ev(async () => { const d = document.getElementById("videodock"); if (d && d.classList.contains("dockgone")) toggleDockGone("videodock", "tVD"); await bgCharacters.refresh(); });
    await p.waitForFunction((n) => { const c = document.querySelector('#chList .chcard[data-name="' + n + '"]'); return c && c.querySelector(".chtalk"); }, NAME, { timeout: 15000 });
    check("the character's card has 💬 (talk to it)", await ev((n) => /Talk to/.test(document.querySelector('#chList .chcard[data-name="' + n + '"] .chtalk').title), NAME));
    await ev((n) => document.querySelector('#chList .chcard[data-name="' + n + '"] .chtalk').click(), NAME);
    await p.waitForTimeout(600);
    const st = await ev(() => ({ who: H3Talk.who(), sel: document.getElementById("chatTalk").value, llmShown: getComputedStyle(document.getElementById("chatTalkLlm")).display !== "none",
      chat: !document.getElementById("chatdock").classList.contains("dockgone"), editOpen: !!document.querySelector("#chDlg[open]") }));
    check("…💬: the chat docker forward, 🗣 set to the character, 🧠 its LLM picker shown (the card's edit dialog NOT opened)", st.who === NAME && st.sel === NAME && st.llmShown && st.chat && !st.editOpen, st);
    const opts = await ev(() => [...document.getElementById("chatTalkLlm").options].map((o) => o.textContent));
    check("🧠 lists the LLM folder's models, 'pick its own LLM…' first (none set yet - lit up)", /pick its own LLM/.test(opts[0]) && opts.includes("🧠 orla-small.gguf") && await ev(() => /solid/.test(document.getElementById("chatTalkLlm").style.outline)), opts);
    await p.selectOption("#chatTalkLlm", "orla-small.gguf");
    await p.waitForTimeout(500);
    const mind = await ev(async (n) => (await (await fetch("/api/characters/mind?name=" + encodeURIComponent(n))).json()), NAME);
    check("…picking one sets the character's OWN model (its profile, through the real route)", mind.llm_file === "orla-small.gguf", mind);
    await ev(() => chatSend("hi Orla"));
    const m1 = await ev(() => { const L = [...document.querySelectorAll("#chatlog .cm.assistant")]; const e = L[L.length - 1]; return { who: e.querySelector(".who").textContent, text: e.textContent }; });
    check("a message goes to the character (/api/characters/talk, not the chat) and its reply comes back under ITS name", talks.length === 1 && talks[0].name === NAME && talks[0].text === "hi Orla" && chatHit === 0 && (m1.who === NAME || m1.who.endsWith(" : " + NAME) && /^\d{2}:\d{2} : /.test(m1.who)) /* 3.438.0: "12:50 : Orla" */ && /Hello Tim - reply 1/.test(m1.text), { talks, m1, chatHit });
    await ev(() => chatSend("how was the crossing?"));
    check("…the next message carries the conversation so far (turns)", talks.length === 2 && talks[1].turns.length === 2 && talks[1].turns[0].content === "hi Orla" && talks[1].turns[1].content === "Hello Tim - reply 1", talks[1]);
    needLlm = true;
    await ev(() => chatSend("are you there?"));
    const m3 = await ev(() => { const L = [...document.querySelectorAll("#chatlog .cm.assistant")]; return L[L.length - 1].textContent; });
    check("a character with no LLM of its own: the reply says so (⚠) and the 🧠 picker is brought up", /no LLM of its own/.test(m3) && /⚠/.test(m3), m3);
    needLlm = false;
    await p.selectOption("#chatTalk", "");
    await ev(() => chatSend("hello assistant"));
    check("🗣 the assistant again: the ordinary chat (and 🧠 hidden)", chatHit === 1 && talks.length === 3 && await ev(() => getComputedStyle(document.getElementById("chatTalkLlm")).display === "none"));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  try { await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); localStorage.setItem("h3.chat.talk", ""); }, NAME); } catch (e) { /* fine */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
