#!/usr/bin/env node
/* bitGen Studio 3.436.0 against the RUNNING app (+ a real browser): ⏳ A CHARACTER'S SENSE OF TIME. Tim (17 Dec, verbatim): "can we make
 * it so the character has temporal awareness?".
 *   A character you last talked with 3 days ago (its history), opened from the prompt chat's ＋ tab, a message typed and sent with Enter:
 *   /api/characters/talk is answered by the REAL lib/characterMind.js talk() in this process (a stand-in LLM): the prompt it gets has
 *   today's moment, the week spelled out, "you last talked 3 days ago" and the memory's age; the reply shows in the chat. */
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
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), HS = require(path.join(ROOT, "lib", "historyStore.js")), core = require(path.join(ROOT, "lib", "core.js")), T = require(path.join(ROOT, "lib", "timeSense.js"));
  const NAME = "UI436 Wren Clocksworth", now = new Date(), then = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3, 20, 2, 11);
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A cheerful bookbinder.", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Wren" } }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  HS.writeDay(dir, ymd(then), "[8:02:11 pm] You: the gold leaf for the spine arrived\n\n[8:02:15 pm] Wren: Lovely - I'll use it on the Dickens.\n\n", ["gold", "leaf", "spine"], "Conversation with Wren\n\n");
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let sys = "";
  try {
    await p.route("**/api/characters/talk", async (r) => {
      const q = JSON.parse(r.request().postData() || "{}");
      const j = await M.talk(core, { name: q.name, text: q.text, turns: q.turns || [], complete: async (o) => { sys = o.messages[0].content; return { ok: true, text: "It did - the spine looks wonderful!" }; } });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }); });
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && document.getElementById("chatTabs") && window.H3Talk, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("chatdock"); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("chatdock", Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === "chatdock")); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); if (H3Talk.who()) H3Talk.set(""); });
    await p.waitForTimeout(400);
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: NAME }).locator(".ctone").click(); await p.waitForTimeout(500);
    check("the prompt chat's ＋ ▸ 💬 Wren: talking to her", (await ev(() => H3Talk.who())) === NAME);
    await p.locator("#prompt").fill("did the gold leaf for the spine work out?"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => /the spine looks wonderful/.test(document.getElementById("chatlog").textContent), null, { timeout: 20000 });
    check("…sent with Enter, her reply in the chat", true);
    const today = T.long(now);
    check("her prompt: today's moment (weekday, date, part of the day, season) and the week spelled out", sys.includes("NOW: " + today) && /The next 7 days: /.test(sys) && /(summer|autumn|winter|spring)/.test(sys), sys.slice(sys.indexOf("NOW:"), sys.indexOf("NOW:") + 300));
    check("…'you last talked with them 3 days ago', in the evening", /SINCE YOU LAST TALKED: You last talked with them 3 days ago \([A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}\), in the evening\. This is a new conversation\./.test(sys), sys.slice(sys.indexOf("SINCE"), sys.indexOf("SINCE") + 200));
    check("…and the memory of the gold leaf with its age", new RegExp("\\[" + ymd(then) + " 8:02:11 pm, 3 days ago \\(").test(sys) && /You: the gold leaf for the spine arrived/.test(sys), sys.slice(sys.indexOf("FROM YOUR MEMORY"), sys.indexOf("FROM YOUR MEMORY") + 300));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => window.H3Talk && H3Talk.set("")); } catch (e) { /* fine */ }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
