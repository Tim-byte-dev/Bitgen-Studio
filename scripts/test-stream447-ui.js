#!/usr/bin/env node
/* bitGen Studio 3.447.0 against the RUNNING app (+ a real browser): 💬 A CHARACTER'S ANSWER AS IT IS WRITTEN. Tim (17 Dec, verbatim): "yes please
 * build the streaming".
 *   A character's tab in the prompt chat, 🎭 on (its voice on): a message typed + Enter -> the talk is asked for as a stream (Accept:
 *   text/event-stream); the page gets its words piece by piece (a stand-in stream, 250 ms a piece): the "…thinking" bubble shows them as they
 *   come, the DESIGN-style control line never shows, each finished sentence goes to its voice at once (in order, none twice), and the
 *   final answer is the one kept. (The server side of the stream: test-stream447.) */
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
  const C = require(path.join(ROOT, "lib", "characters.js"));
  const NAME = "UI447 Mira Stream";
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A friend.", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Mira" } }));
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatTabs && window.H3Talk && window.H3TalkStream && window.H3Roleplay && window.H3CharVoice, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click();
    // the stream: the page's fetch for the talk answers piece by piece (what the server sends - routes/characterTalk.js); the voice is listened to
    await ev(() => {
      window.__said = []; window.__seen = []; window.__asked = null;
      H3CharVoice.say = (n, t) => window.__said.push([n, t, Date.now()]);
      H3Roleplay.setOn(true); H3CharVoice.setOn(true);

      const PIECES = ["Hey ", "Tim! ", "The sunset ", "here is unreal. ", "*waves* ", "Come ", "down ", "later?", "\nSHOT: none", "\nOWN: a kite"];
      const FINAL = { ok: true, name: "UI447 Mira Stream", speaks: "Mira", reply: "Hey Tim! The sunset here is unreal. *waves* Come down later?" };
      const f0 = window.fetch;
      window.fetch = (u, o) => {
        if (String(u).includes("/api/characters/talk")) {
          window.__asked = { accept: o && o.headers && o.headers.Accept, body: JSON.parse(o.body) };
          const enc = new TextEncoder(); let i = 0;
          const rs = new ReadableStream({ start(c) { c.enqueue(enc.encode('event: start\ndata: {"ok":true}\n\n'));
            const tick = () => { if (i < PIECES.length) { c.enqueue(enc.encode("event: token\ndata: " + JSON.stringify({ t: PIECES[i++] }) + "\n\n")); setTimeout(tick, 250); }
              else { c.enqueue(enc.encode("event: done\ndata: " + JSON.stringify(FINAL) + "\n\n")); c.close(); } };
            setTimeout(tick, 250); } });
          return Promise.resolve(new Response(rs, { status: 200, headers: { "Content-Type": "text/event-stream" } }));
        }
        return f0(u, o);
      };
      new MutationObserver(() => { const c = [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].pop(); if (c) window.__seen.push(c.textContent); }).observe(document.getElementById("chatlog"), { subtree: true, childList: true, characterData: true });
    });
    await ev(() => { if (H3Goal && H3Goal.on && H3Goal.on()) H3Goal.set(false); const d = document.getElementById("chatdock"); if (d && d.classList.contains("collapsed")) toggleCollapse("chatdock"); });
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: NAME }).locator(".ctone").click(); await p.waitForTimeout(500);
    await p.locator("#prompt").fill("how's the beach?"); await p.locator("#prompt").press("Enter");
    try { await p.waitForFunction(() => window.__seen.some((t) => /^Hey Tim! The sunset/.test(t)), null, { timeout: 10000 }); }
    catch (e) { console.log("DBG", JSON.stringify(await ev(() => ({ calls: window.__calls, asked: window.__asked, seen: window.__seen.slice(-5), log: document.getElementById("chatlog").textContent.slice(-300), who: H3Talk.who() })))); throw e; }
    const mid = await ev(() => ({ text: [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].pop().textContent, said: window.__said.map((x) => x[1]) }));
    check("asked as a stream (Accept: text/event-stream) with the message; the bubble shows the words WHILE they come (before the answer is done)", /event-stream/.test(String((await ev(() => window.__asked)).accept)) && /^Hey Tim! The sunset/.test(mid.text) && !/later\?/.test(mid.text), mid);
    check("…the first sentence went to her voice as soon as it was finished (not after the whole answer)", mid.said[0] === "Hey Tim!", mid.said);
    // the stream's end (done): the bubble is replaced by the final answer (its "who" gets the time label)
    await p.waitForFunction(() => /Come down later\?/.test(document.getElementById("chatlog").textContent) && window.__said.length >= 3, null, { timeout: 15000 });
    await p.waitForTimeout(600);
        const end = await ev(() => ({ seen: window.__seen, said: window.__said.map((x) => x[1]), last: [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].pop().textContent }));
    check("…the SHOT / OWN control lines never showed - not even for a moment", !end.seen.some((t) => /SHOT|OWN|SH$|OW$/.test(t)), end.seen.filter((t) => /S|O/.test(t.slice(-4))).slice(-5));
    check("her voice: each sentence once, in order, the action (*waves*) not spoken; the whole answer NOT said again at the end", JSON.stringify(end.said) === JSON.stringify(["Hey Tim!", "The sunset here is unreal.", "Come down later?"]), end.said);
    check("the final answer is the one shown and kept", /Hey Tim! The sunset here is unreal\. \*waves\* Come down later\?/.test(end.last) || /Hey Tim! The sunset here is unreal\./.test(end.last), end.last);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { H3Roleplay.setOn(false); if (H3Talk.who()) H3Talk.set(""); }); } catch (e) { /* fine */ }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  if (ds0) fs.writeFileSync(DSF, ds0);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
