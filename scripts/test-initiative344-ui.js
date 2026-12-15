#!/usr/bin/env node
/* bitGen Studio 3.344.0 against the RUNNING app (+ a real browser): 💌 a character may message you first. A made-up character (through
 * the API, removed after): 💌 on the chat bar shows only with a character picked, off at first, a click turns it on (the real route); not
 * idle = nobody writes; when it may, its message comes up under its name with 💌 and 💬 Reply (which picks it in 🗣 with its message as
 * the first turn); 💌 again = off. Who is due and the message are stood in for - lib/characterInitiative.js: test-initiative344.js. */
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
const NAME = "Ivy Initui";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  let composed = 0;
  try {
    await p.route("**/api/characters/initiative/due", (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, due: [NAME] }) }));
    await p.route("**/api/characters/initiative/compose", async (rt) => { composed++; await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: NAME, text: "Have the tulips come up yet?" }) }); });
    await p.route("**/api/characters/talk", async (rt) => { const j = JSON.parse(rt.request().postData() || "{}"); await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: j.name, reply: "Lovely!", turns: j.turns }) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Initiative && window.H3Talk && document.getElementById("chatInit"), null, { timeout: 60000 });
    await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}); await fetch("/api/characters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n }) }); localStorage.setItem("h3.chat.talk", ""); }, NAME);
    check("💌 is hidden while you talk with the assistant", await ev(() => getComputedStyle(document.getElementById("chatInit")).display === "none"));
    await ev((n) => H3Talk.talkWith(n), NAME); await p.waitForTimeout(600);
    const s0 = await ev(() => { const b = document.getElementById("chatInit"); return { shown: getComputedStyle(b).display !== "none", lit: /solid/.test(b.style.outline), title: b.title }; });
    check("…with a character picked: 💌 shows, OFF (not lit; its tooltip says it is off until you turn it on)", s0.shown && !s0.lit && /off until you turn it on/.test(s0.title), s0);
    await ev(() => document.getElementById("chatInit").click()); await p.waitForTimeout(600);
    const st = await ev(async (n) => (await (await fetch("/api/characters/initiative?name=" + encodeURIComponent(n))).json()), NAME);
    check("…click: turned ON for that character (the real route), 💌 lit", st.on === true && await ev(() => /solid/.test(document.getElementById("chatInit").style.outline)), st);
    check("not idle (you just clicked): the page does not let anyone write", (await ev(() => H3Initiative.tick(false))) === null && composed === 0);
    await ev(() => H3Initiative.tick(true)); await p.waitForTimeout(400);
    const m = await ev(() => { const L = [...document.querySelectorAll("#chatlog .cm.initmsg")]; const e = L[L.length - 1]; return e ? { who: e.querySelector(".who").textContent, text: e.textContent, reply: !!e.querySelector(".initreply") } : null; });
    check("when it may (idle, the server's rules): its message comes up in the chat under its name with 💌 and 💬 Reply", composed === 1 && m && m.who === "💌 " + NAME && /Have the tulips come up yet\?/.test(m.text) && m.reply, m);
    await ev(() => { H3Talk.set(""); }); await p.waitForTimeout(200);
    // 3.405.0: its message lives in ITS tab of the prompt chat (ext/chatdock/chattabs.js) - open that tab, then 💬 Reply
    await p.locator(`#chatTabs .ctab[data-id="c:${NAME}"]`).click(); await p.waitForTimeout(200);
    await ev(() => { const L = [...document.querySelectorAll("#chatlog .cm.initmsg .initreply")]; L[L.length - 1].click(); }); await p.waitForTimeout(400);
    check("💬 Reply: that character picked in 🗣, and its message is the first turn of the talk", await ev((n) => H3Talk.who() === n && H3Talk.turns[n] && H3Talk.turns[n].some((t) => t.role === "assistant" && /tulips/.test(t.content)), NAME));
    await ev(() => document.getElementById("chatInit").click()); await p.waitForTimeout(500);
    check("💌 again: off", (await ev(async (n) => (await (await fetch("/api/characters/initiative?name=" + encodeURIComponent(n))).json()).on, NAME)) === false);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  try { await ev(async (n) => { await fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }); localStorage.setItem("h3.chat.talk", ""); localStorage.removeItem("h3.chattabs.v1"); }, NAME); } catch (e) { /* fine */ }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
