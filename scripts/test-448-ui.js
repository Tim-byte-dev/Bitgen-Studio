#!/usr/bin/env node
/* bitGen Studio 3.448.0 against the RUNNING app (+ a real browser). Tim (17 Dec): "stream websearch answer too, characters describe new libraru
 * entry items themselves, add a dictionary with simalar phrases that i can add …".
 *   📖 ⚙ Settings ▸ Skills ▸ 📖 Phrases: 🧪 Try it "bash out a track about the sea" (nothing known), ＋ Add "create a song" = "bash out a track"
 *      (typed + clicked) -> Try it now hears "create a song about the sea"; in the prompt chat the same words reach the docks' chat routes as
 *      "create a song about the sea" (the page's book reloaded at once)
 *   🌐 a character's answer that searched the web: the bubble says "🌐 searched: …" between the steps, then the answer streams in
 *   ✍ the idle writer: one batch for a character with new library entries (the REAL lib/libraryDescribe.js here, a stand-in for its LLM),
 *      its log line, the entries now in its own words */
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
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), LD = require(path.join(ROOT, "lib", "libraryDescribe.js")), PB = require(path.join(ROOT, "lib", "phraseBook.js"));
  const NAME = "UI448 Sam Web", MINEF = PB.MINE(); let mine0 = null; try { mine0 = fs.readFileSync(MINEF); } catch (e) { mine0 = null; }
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "An assistant.", llm_file: "sam.gguf", bitgen: { speaksAs: "Sam" } }));
  const dir = M.mindDir(NAME), K = path.join(dir, "knowledge"); fs.mkdirSync(K, { recursive: true });
  fs.writeFileSync(path.join(K, "s.kind"), "k1\tok\tcalendar\tleave\n"); fs.writeFileSync(path.join(K, "s.know"), "## k1 | calendar | Leave\n_2026-12-01_\n\nAnnual leave is four weeks.\n");
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.route("**/api/characters/initiative/due", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ due: [] }) }));
    await p.route("**/api/characters/library/describe", async (r) => { const q = JSON.parse(r.request().postData() || "{}");
      const j = await LD.describe(null, { name: q.name, max: q.max, complete: async (o) => ({ ok: true, text: JSON.stringify(Object.fromEntries(o.messages[1].content.split("\n").map((l, i) => [i + 1, "The leave rules I check before anyone books a holiday"]))) }) });
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ ok: true }, j)) }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PhraseSet && window.H3Phrases && window.H3LibIdle && window.H3TalkStream && document.getElementById("phTry"), null, { timeout: 90000 });
    await p.waitForTimeout(800);
    if (await ev(() => document.getElementById("notedlg").open)) await p.locator("#note_ok").click();
    /* 📖 */
    await p.locator("#openSettings").click(); await p.locator('button[data-stab="skills"]').click();
    await p.waitForFunction(() => document.querySelectorAll("#phList .phrow").length >= 10, null, { timeout: 10000 });
    check("⚙ Settings ▸ Skills ▸ 📖 Phrases: bitGen's phrases listed (create a song = make song, build song, write song …)", await ev(() => /create a song\s*=\s*make song/.test(document.getElementById("phList").textContent)));
    await p.locator("#phTry").fill("bash out a track about the sea");
    await p.waitForFunction(() => /hears it as written/.test(document.getElementById("phHeard").textContent), null, { timeout: 5000 });
    check("🧪 Try it: \"bash out a track about the sea\" - nothing known yet, heard as written", true);
    await p.locator("#phMeans").fill("create a song"); await p.locator("#phAlso").fill("bash out a track"); await p.locator("#phAdd").click();
    await p.waitForFunction(() => /bitGen hears: create a song about the sea/.test(document.getElementById("phHeard").textContent), null, { timeout: 8000 });
    check("＋ Add (create a song = bash out a track): saved as yours (my-phrases.json), Try it now hears \"create a song about the sea\"", PB.mine().some((e) => e.means === "create a song" && e.also.includes("bash out a track")) && await ev(() => /bash out a track ✕/.test(document.getElementById("phList").textContent)));
    await p.keyboard.press("Escape"); await ev(() => { const d = document.getElementById("settingsDlg") || document.querySelector("dialog[open]"); if (d && d.open && d.close) d.close(); });
    await ev(() => { window.__heard = []; window.H3ChatRoutes = [async (t) => { window.__heard.push(t); return /create a song/.test(t) ? "🎵 (a dock took it)" : null; }].concat(window.H3ChatRoutes || []); if (H3Talk.who()) H3Talk.set(""); if (H3Goal.on && H3Goal.on()) H3Goal.set(false); });
    await p.locator("#prompt").fill("bash out a track about the sea"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => window.__heard.length > 0, null, { timeout: 8000 });
    check("…in the prompt chat the docks' chat routes hear it as \"create a song about the sea\" (the page's book reloaded at once)", (await ev(() => window.__heard))[0] === "create a song about the sea", await ev(() => window.__heard));
    /* 🌐 */
    await ev(() => {
      const enc = new TextEncoder(), f0 = window.fetch; window.__seen = [];
      const EVS = [["token", { t: '<tool_call>{"name":"web_search"' }], ["reset", { tool: "web_search", args: { query: "cheap flights to china" }, detail: "8 results" }], ["token", { t: "Flights from " }], ["token", { t: "about $500 [1]." }]];
      window.fetch = (u, o) => { if (!String(u).includes("/api/characters/talk")) return f0(u, o); let i = 0;
        const rs = new ReadableStream({ start(c) { const tick = () => { if (i < EVS.length) { const [e, d] = EVS[i++]; c.enqueue(enc.encode("event: " + e + "\ndata: " + JSON.stringify(d) + "\n\n")); setTimeout(tick, 600); }
          else { c.enqueue(enc.encode("event: done\ndata: " + JSON.stringify({ ok: true, name: "UI448 Sam Web", speaks: "Sam", reply: "Flights from about $500 [1].", sources: [] }) + "\n\n")); c.close(); } }; setTimeout(tick, 200); } });
        return Promise.resolve(new Response(rs, { status: 200, headers: { "Content-Type": "text/event-stream" } })); };
      new MutationObserver(() => { const c = [...document.querySelectorAll("#chatlog .cm.assistant .ctext")].pop(); if (c) window.__seen.push(c.textContent); }).observe(document.getElementById("chatlog"), { subtree: true, childList: true, characterData: true });
    });
    await p.locator('#chatTabs .ctab[data-id="+"]').click();
    await p.waitForSelector("#chatTabPop .ctone", { timeout: 6000 });
    await p.locator("#chatTabPop .ctrow", { hasText: NAME }).locator(".ctone").click(); await p.waitForTimeout(500);
    await p.locator("#prompt").fill("find me cheap flights to china"); await p.locator("#prompt").press("Enter");
    await p.waitForFunction(() => /about \$500/.test(document.getElementById("chatlog").textContent), null, { timeout: 15000 });
    await p.waitForTimeout(800);
    const seen = await ev(() => window.__seen);
    check("🌐 a web answer streams too: the bubble says \"🌐 searched: cheap flights to china (8 results) - reading…\" while it reads, then the answer comes in; the tool call never shows",
      seen.some((t) => /^🌐 searched: cheap flights to china \(8 results\) - reading…$/.test(t)) && seen.some((t) => t === "Flights from ") && !seen.some((t) => /tool_call|web_search"/.test(t)), seen);
    /* ✍ */
    const before = LD.counts(dir);
    const r = await ev(() => H3LibIdle.tick({ force: true }));
    check("✍ the idle writer: a character with a new library entry describes it on its own LLM (one batch); its log line", before.left === 1 && r && r.name === NAME && r.wrote === 1 && LD.counts(dir).left === 0 && await ev(() => /\[✍\] UI448 Sam Web described 1 library entry in its own words while bitGen was idle/.test(document.getElementById("log") ? document.getElementById("log").textContent : document.body.textContent)), r);
    check("…bitGen is not idle yet (you just typed) - the minute's own tick writes nothing", (await ev(() => H3LibIdle.tick())) === null);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await ev(() => { if (H3Talk.who()) H3Talk.set(""); }); } catch (e) { /* fine */ }
  await b.close();
  try { C.remove(NAME); } catch (e) { /* fine */ }
  if (mine0) fs.writeFileSync(MINEF, mine0); else fs.rmSync(MINEF, { force: true });
  if (ds0) fs.writeFileSync(DSF, ds0);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
