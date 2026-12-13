#!/usr/bin/env node
/* bitGen Studio 3.372.0 against the RUNNING app: 🔊 characters speak their replies in their own voices (static/charvoice.js). The speech
 * route and the sound files are faked: two lines queued -> spoken ONE AT A TIME in order (the second asked for only after the first
 * finished playing); 🔇 = nothing asked for; a character with no voice is said once and skipped; the 👥 Room's bar has the 🔊 switch. */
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
function wav(ms) { const n = Math.round(8000 * ms / 1000), b = Buffer.alloc(44 + n); b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40); b.fill(128, 44); return b; }
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = [], asked = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  await p.route("**/api/characters/speak", async (r) => { const j = JSON.parse(r.request().postData()); asked.push({ name: j.name, at: Date.now() });
    if (j.name === "Mute") return r.fulfill({ status: 400, json: { error: "Mute has no voice yet - add a voice clip" } });
    r.fulfill({ json: { name: j.name + "_says.wav", how: "clip", who: j.name } }); });
  await p.route("**/passets/sound/*_says.wav", (r) => r.fulfill({ body: wav(600), contentType: "audio/wav" }));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharVoice, null, { timeout: 60000 });
    await ev(() => { localStorage.setItem("h3.charVoice", "1"); H3CharVoice.say("Kevin", "Hello, I am Kevin."); H3CharVoice.say("Ann", "And I am Ann."); });
    await p.waitForFunction(() => !H3CharVoice.speaking() && !H3CharVoice.queued(), null, { timeout: 20000 });
    check("two lines: both spoken, in order (Kevin, then Ann)", asked.map((x) => x.name).join() === "Kevin,Ann", asked);
    check("…one at a time: Ann's asked for only after Kevin's ~0.6 s line finished", asked.length === 2 && asked[1].at - asked[0].at >= 450, asked.map((x) => x.at - asked[0].at));
    asked.length = 0;
    await ev(() => { H3CharVoice.say("Mute", "…"); H3CharVoice.say("Mute", "again"); H3CharVoice.say("Kevin", "still here"); });
    await p.waitForFunction(() => !H3CharVoice.speaking() && !H3CharVoice.queued(), null, { timeout: 20000 });
    check("a character with no voice: asked, refused, the next line goes on (Kevin still speaks)", asked.map((x) => x.name).join() === "Mute,Mute,Kevin", asked);
    asked.length = 0;
    await ev(() => { H3CharVoice.setOn(false); H3CharVoice.say("Kevin", "quiet please"); });
    await p.waitForTimeout(800);
    check("🔇: nothing asked for", asked.length === 0, asked);
    await ev(() => H3CharVoice.setOn(true));
    const room = await ev(async () => { const d = document.getElementById("roomdock"); if (!d) return { none: true };
      if (d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("roomdock", "tX_roomdock"); if (d.classList.contains("collapsed")) toggleCollapse("roomdock");
      for (let i = 0; i < 50 && !document.getElementById("rmVoice"); i++) await new Promise((r) => setTimeout(r, 200));
      const v = document.getElementById("rmVoice"); return { btn: v ? v.textContent : null }; });
    check("the 👥 Room's bar: the 🔊 switch", room.btn === "🔊", room);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
