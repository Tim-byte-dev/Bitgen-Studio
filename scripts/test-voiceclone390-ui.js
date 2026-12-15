#!/usr/bin/env node
/* bitGen Studio 3.390.0 against the RUNNING app (+ a real browser): 🔊 CLONE A VOICE IN THE CHARACTER EDITOR, ON A SELECTABLE WAVEFORM.
 * Tim (15 Dec, verbatim): "can we add voice clone to the character editor docker (omnigen) with the selectable waveform? to make it easier
 * to create a new voice". A character of the test's own with a 12 s voice clip (made here); the Video docker's character list ▸ its card
 * (the editor) ▸ 🔊 Voice: "Now: its clip, cloned each time", its clip in From; picked -> the waveform drawn; a DRAG selects 3-9 s (said back); a
 * click clears; ⌶ Transcribe sends the clip with the selection (a stand-in transcriber); 💾 Save cuts the selection on the PC (REAL: ffmpeg,
 * lib/tts.js) as a clone named after the character and PICKS it; ▶ Try it says a line (a stand-in /api/characters/speak). Removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI390 Voice";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
/** a 12 s mono 16 kHz WAV - bursts of tone like syllables */
function wav(sec) {
  const sr = 16000, n = sr * sec, b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const t = i / sr, on = Math.sin(t * Math.PI * 3) > 0 ? 1 : 0.05; b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 220 * t) * 12000 * on), 44 + i * 2); }
  return b;
}
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", voices: ["voice_ui390.wav"] }));
  fs.writeFileSync(path.join(Ch.charDir(NAME), "voice_ui390.wav"), wav(12));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { window.__played = []; const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); return Promise.resolve(); }; window.__pl = pl; });
  const tr = [], spoke = [];
  await p.route("**/api/asr/transcribe-upload", (r) => { tr.push(r.request().postData() || ""); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "G'day, this is my new voice for the studio.", language: "en" }) }); });
  await p.route("**/api/characters/speak", (r) => { spoke.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ name: "UI390_says.wav" }) }); });
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharVoiceClone && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const tabs = await ev(() => [...document.querySelectorAll("#chDlg .chtabbtn")].map((x) => x.textContent.trim()));
    check("the character editor has a 🔊 Voice tab", tabs.includes("🔊 Voice"), tabs);
    await p.locator('#chDlg .chtabbtn[data-chtab="chTabVoice"]').click();
    await p.waitForFunction(() => /its clip, cloned each time/.test((document.querySelector("#chTabVoice .vclnow") || {}).textContent || ""), null, { timeout: 6000 });
    const o = await ev(() => [...document.querySelectorAll("#chTabVoice .vclsrc option")].map((x) => x.value + "=" + x.textContent));
    check("🔊 Voice: it says what it speaks with now (its clip, cloned each time); From lists its own clip first (then the project's sounds / videos), a file too",
      /^c:voice_ui390\.wav=🎭 UI390 Voice's clip - voice_ui390\.wav$/.test(o[1] || "") && !!(await ev(() => document.querySelector("#chTabVoice .vclfile"))), o.slice(0, 3));
    await p.selectOption("#chTabVoice .vclsrc", "c:voice_ui390.wav");
    await p.waitForFunction(() => !document.querySelector("#chTabVoice .vclplay").disabled, null, { timeout: 8000 });
    const w0 = await ev(() => { const c = document.querySelector("#chTabVoice .vclwave"), g = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) lit++; return { lit, sel: document.querySelector("#chTabVoice .vclsel").textContent }; });
    check("picked: the waveform is drawn and it says how long the clip is (12 s)", w0.lit > 2000 && /12\.0 s/.test(w0.sel), w0);
    const box = await p.locator("#chTabVoice .vclwave").boundingBox();
    await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2); await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 6 }); await p.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 6 }); await p.mouse.up();
    const s1 = await ev(() => ({ t: document.querySelector("#chTabVoice .vclsel").textContent, tiger: (() => { const c = document.querySelector("#chTabVoice .vclwave"), x = Math.round(c.width / 2); const d = c.getContext("2d").getImageData(x - 40, 0, 80, c.height).data; let o = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 120 && d[i + 2] < 120 && d[i + 3]) o++; return o; })() }));
    check("a DRAG across the waveform selects 3 s → 9 s - said back, the selection coloured", /^3\.\d\ds → 9\.\d\ds \(6\.\d\ds\)/.test(s1.t) && /^(2\.9|3\.0)/.test(s1.t) && s1.tiger > 0, s1);
    await p.mouse.click(box.x + box.width * 0.1, box.y + box.height / 2);
    const s2 = await ev(() => document.querySelector("#chTabVoice .vclsel").textContent);
    await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 8 }); await p.mouse.up();
    check("…a click clears it (then dragged again)", /drag across the waveform/.test(s2), s2);
    await p.locator("#chTabVoice .vcltr").click();
    await p.waitForFunction(() => /G'day/.test(document.querySelector("#chTabVoice .vcltext").value), null, { timeout: 6000 });
    check("⌶ Transcribe: the clip goes with its selection (start / end) and the words come back into the box", tr.length === 1 && /name="start"/.test(tr[0]) && /name="end"/.test(tr[0]) && /voice_ui390\.wav/.test(tr[0]), tr.map((x) => x.slice(0, 120)));
    if (process.env.SHOT) await p.locator("#chDlg").screenshot({ path: process.env.SHOT + "/voiceclone390.png" });
    await p.locator("#chTabVoice .vclsave").click();
    await p.waitForFunction(() => /speaks with it now|⚠/.test(document.querySelector("#chTabVoice .vclmsg").textContent), null, { timeout: 30000 });
    const sv = await ev(async (n) => ({ msg: document.querySelector("#chTabVoice .vclmsg").textContent, now: document.querySelector("#chTabVoice .vclnow").textContent,
      v: await (await fetch("/api/characters/voice/" + encodeURIComponent(n))).json(), voice: ((await (await fetch("/api/tts")).json()).voices || []).find((x) => x.name === n) }), NAME);
    check("💾 Save: the SELECTION (~6 s, cut on the PC) is a voice clone named after it, with the words - and it is PICKED for it",
      /UI390 speaks with it now|UI390 Voice speaks with it now/.test(sv.msg) && sv.v.how === "picked" && sv.v.voice === NAME && sv.voice && sv.voice.kind === "clone" && sv.voice.text === "G'day, this is my new voice for the studio." && sv.voice.seconds > 5.5 && sv.voice.seconds < 6.6, sv);
    await p.locator("#chTabVoice .vcltry").click();
    await p.waitForFunction(() => window.__played.some((u) => /UI390_says\.wav/.test(u)), null, { timeout: 6000 });
    check("▶ Try it: it says a line in the new voice", spoke.length === 1 && spoke[0].name === NAME, spoke);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(async (n) => { await fetch("/api/tts/voices/" + encodeURIComponent(n), { method: "DELETE" }); try { document.getElementById("chDlg").close(); } catch (e) { /* */ } }, NAME); } catch (e) { /* the page went */ }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
