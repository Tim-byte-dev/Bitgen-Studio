#!/usr/bin/env node
/* bitGen Studio 3.268.0 in a REAL browser: the Edit Booth's 🎛 KEY MAP (synthmap.js) - the server's /api/synth/maps faked (nothing written
 * in the tree): the SynthStation 49's map picked by the input's name (bitGen-Synth), 🎓 a key -> a sample (the synth no longer plays it,
 * + synth = both), 🎓 a CC button -> ⚡ an octave up (once a press), 🎓 a SysEx button -> 🧩 a macro of two steps with a wait, 🎓 Stop
 * (1 byte), ⇶ two sounds onto keys from a pressed first key, ⏸ the map off, another keyboard = "Any keyboard", 🗑 a line, saved each
 * time. Screenshot /tmp/synthmap3268.png */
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1100 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  let stored = {}; const posts = [];
  await p.route("**/api/synth/maps", (r) => { if (r.request().method() === "POST") { stored = JSON.parse(r.request().postData()); posts.push(stored); return r.fulfill({ json: { ok: true, saved: true } }); } r.fulfill({ json: stored }); });
  const midi = (d, from) => ev((a) => window.H3Synth.midi(Uint8Array.from(a[0]), a[1]), [d, from]);
  const mi = () => ev(() => window.H3SynthMap.info());
  const rows = () => ev(() => [...document.querySelectorAll("#syMapRows .symrow")].map((r) => r.querySelector(".symsrc").textContent));
  const setIn = (row, f, v) => ev((a) => { const r = [...document.querySelectorAll("#syMapRows .symrow")][a[0]]; const el = r.querySelector(`[data-f="${a[1]}"]`); if (el.type === "checkbox") el.checked = a[2]; else el.value = a[2]; el.dispatchEvent(new Event("change", { bubbles: true })); }, [row, f, v]);
  let tab0 = null;
  const saved = () => (posts.length ? posts[posts.length - 1] : null);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3Synth && window.H3SynthMap && typeof dsReady !== "undefined" && dsReady && document.querySelector("#synthdock .autabs"), null, { timeout: 60000 });
    tab0 = await ev(() => window.H3Audio.active());
    await ev(() => { window.H3Audio.tab("synthdock"); window.toggleMax("synthdock", true); }); await sleep(600);
    await p.click("#syBody", { position: { x: 900, y: 6 } });
    await ev(() => window.H3Synth.refresh()); await sleep(300);
    const closed = await ev(() => ({ panel: getComputedStyle(document.getElementById("syMap")).display, btn: !!document.getElementById("syMapBtn"), txt: document.getElementById("synthdock").innerText }));
    check("🎛 Map is on the Edit Booth's top bar; the panel shut at first (no maker's name on the booth while it is shut)", closed.btn && closed.panel === "none" && !/akai|synth ?station/i.test(closed.txt), closed.panel);
    await p.click("#syMapBtn"); await sleep(400);
    await midi([0x90, 60, 100], "bitGen-Synth"); await sleep(80);
    const a1 = await ev(() => ({ title: document.getElementById("syMapTitle").textContent, last: document.getElementById("syMapLast").textContent, down: window.H3Synth.info().down, empty: (document.querySelector("#syMapRows .symempty") || {}).textContent || "" }));
    await midi([0x80, 60, 0], "bitGen-Synth");
    check("a note from 'bitGen-Synth' (the Wi-Fi adapter): the Akai SynthStation 49's map picked by itself, 'last in' shows it, nothing mapped yet = the synth plays it",
      a1.title === "Akai SynthStation 49" && /bitGen-Synth · last in: 🎹 C4 \(note 60\) · ch 1 = 100/.test(a1.last) && a1.down.includes(60) && /Nothing mapped on the Akai SynthStation 49/.test(a1.empty), a1);
    await p.click("#syMapLearn"); await sleep(100);
    const l0 = await ev(() => document.getElementById("syMapLearn").textContent);
    await midi([0x90, 48, 90], "bitGen-Synth"); await sleep(450);
    const r1 = await rows(), d1 = await ev(() => window.H3Synth.info().down), s1 = saved();
    await midi([0x80, 48, 0], "bitGen-Synth");
    check("🎓 Learn, then a key: a line for C3 (note 48, its channel) - the key did not play the synth; saved in the SynthStation's map",
      /press a key, pad or button/.test(l0) && r1.length === 1 && r1[0] === "🎹 C3 (note 48) · ch 1" && !d1.includes(48) && s1 && s1.profiles.find((x) => x.id === "synthstation49").maps.length === 1, { l0, r1, d1 });
    const kit = await ev(() => { const s = document.querySelector('#syMapRows .symrow [data-f="snd"]'); return [...s.options].filter((o) => /^kit:/.test(o.value)).map((o) => o.value); });
    await setIn(0, "snd", kit[1]); await setIn(0, "mode", "loop"); await sleep(450);
    const f0 = (await mi()).fired;
    await midi([0x90, 48, 127], "bitGen-Synth"); await sleep(500);
    const pl1 = await mi(), rowCls = await ev(() => document.querySelector("#syMapRows .symrow").className);
    await midi([0x80, 48, 0], "bitGen-Synth"); await midi([0x90, 48, 127], "bitGen-Synth"); await sleep(200);
    const pl2 = await mi();
    check("the key plays its sound (🔁 loop: on with one press - the line lit green - off with the next), the synth still silent on it",
      saved().profiles.find((x) => x.id === "synthstation49").maps[0].to.snd === kit[1] && pl1.fired === f0 + 1 && pl1.playing.length === 1 && /playing/.test(rowCls) && pl2.playing.length === 0 && pl2.fired === f0 + 2, { pl1, pl2, rowCls, kit: kit[1] });
    await setIn(0, "thru", true); await sleep(100);
    await midi([0x90, 48, 100], "bitGen-Synth"); await sleep(80);
    const d2 = await ev(() => window.H3Synth.info().down); await midi([0x80, 48, 0], "bitGen-Synth"); await midi([0x90, 48, 100], "bitGen-Synth"); await midi([0x80, 48, 0], "bitGen-Synth");
    check("+ synth ticked: the key plays its sound AND the synth", d2.includes(48), d2);
    await p.click("#syMapLearn"); await midi([0xb0, 20, 127], "bitGen-Synth"); await midi([0xb0, 20, 0], "bitGen-Synth"); await sleep(150);
    await setIn(1, "k", "act"); await sleep(100); await setIn(1, "act", "oct.up"); await sleep(100);
    const o0 = (await ev(() => window.H3Synth.info())).oct;
    await midi([0xb0, 20, 127], "bitGen-Synth"); await midi([0xb0, 20, 127], "bitGen-Synth"); await midi([0xb0, 20, 0], "bitGen-Synth"); await sleep(100);
    const o1 = (await ev(() => window.H3Synth.info())).oct;
    await midi([0xb0, 20, 127], "bitGen-Synth"); await midi([0xb0, 20, 0], "bitGen-Synth"); await sleep(100);
    const o2 = (await ev(() => window.H3Synth.info())).oct;
    check("🎓 a CC button (CC 20) -> ⚡ an octave up: once a press (127, 127 again, 0 = one), the next press one more", (await rows())[1] === "🎚 CC 20 · ch 1" && o1 === Math.min(5, o0 + 1) && o2 === Math.min(5, o0 + 2), { o0, o1, o2, rows: await rows() });
    await p.click("#syMapLearn"); await midi([0xf0, 0x47, 0x7f, 0x10, 0xf7], "bitGen-Synth"); await sleep(150);
    await setIn(2, "k", "mac"); await sleep(100); await setIn(2, "sact", "oct.down"); await sleep(50);
    await ev(() => [...document.querySelectorAll("#syMapRows .symrow")][2].querySelector('[data-f="sadd"]').click()); await sleep(100);
    await setIn(2, "sact", "oct.down"); await sleep(450);
    const mac = await ev(() => { const r = [...document.querySelectorAll("#syMapRows .symrow")][2]; return { acts: [...r.querySelectorAll('[data-f="sact"]')].map((s) => s.value), waits: [...r.querySelectorAll('[data-f="wait"]')].map((s) => s.value) }; });
    await ev(() => { const r = [...document.querySelectorAll("#syMapRows .symrow")][2]; const s = r.querySelectorAll('[data-f="sact"]')[1]; s.value = "oct.down"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    const m0 = (await ev(() => window.H3Synth.info())).oct;
    await midi([0xf0, 0x47, 0x7f, 0x10, 0xf7], "bitGen-Synth"); await sleep(60);
    const m1 = (await ev(() => window.H3Synth.info())).oct; await sleep(450);
    const m2 = (await ev(() => window.H3Synth.info())).oct;
    check("🎓 a SysEx button -> 🧩 a macro of 2 steps (⬇, wait 200 ms, ⬇): the first at once, the second after its wait",
      (await rows())[2].startsWith("🧾 SysEx f0 47 7f 10 f7") && mac.waits.join() === "200" && m1 === m0 - 1 && m2 === m0 - 2 && saved().profiles.find((x) => x.id === "synthstation49").maps[2].to.steps.length === 2, { mac, m0, m1, m2 });
    await p.click("#syMapLearn"); await midi([0xfc], "bitGen-Synth"); await sleep(120);
    check("🎓 Stop (a 1-byte real-time message) is learnt too", (await rows())[3] === "⏯ Stop", await rows());
    await p.click("#syMapSpread"); await sleep(150);
    await ev(() => { const s = document.getElementById("syMapSnds"); [...s.options].filter((o) => /^kit:/.test(o.value)).slice(0, 2).forEach((o) => { o.selected = true; }); });
    await p.click("#syMapFirstLearn"); await midi([0x90, 72, 99], "bitGen-Synth"); await midi([0x80, 72, 0], "bitGen-Synth"); await sleep(100);
    const first = await ev(() => document.getElementById("syMapFirst").value);
    await p.click("#syMapSpreadGo"); await sleep(200);
    const r5 = await rows();
    check("⇶ two sounds, the first key pressed (C5 = 72): one sound a key - C5, C#5 - the box shut again", first === "72" && r5.slice(-2).join() === "🎹 C5 (note 72),🎹 C#5 (note 73)" && (await ev(() => document.getElementById("syMapSpreadBox").style.display)) === "none", { first, r5 });
    await setIn(0, "thru", false); await sleep(50);
    await p.click("#syMapOn"); await sleep(450);
    const f1 = (await mi()).fired;
    await midi([0x90, 48, 100], "bitGen-Synth"); await sleep(60);
    const off = { down: (await ev(() => window.H3Synth.info())).down, fired: (await mi()).fired, btn: await ev(() => document.getElementById("syMapOn").textContent), on: saved().on };
    await midi([0x80, 48, 0], "bitGen-Synth"); await p.click("#syMapOn"); await sleep(450);
    check("⏸ the map off: C3 plays the synth again, nothing fired (kept, saved as off) - ▶ on again", off.down.includes(48) && off.fired === f1 && /Map off/.test(off.btn) && off.on === false && saved().on === true, off);
    await midi([0x90, 48, 100], "Keystation 49"); await sleep(80);
    const other = { title: await ev(() => document.getElementById("syMapTitle").textContent), down: (await ev(() => window.H3Synth.info())).down, fired: (await mi()).fired };
    await midi([0x80, 48, 0], "Keystation 49");
    check("another keyboard (Keystation 49): 'Any keyboard' - the SynthStation's lines do not touch it", other.title === "Any keyboard" && other.down.includes(48) && other.fired === f1, other);
    await midi([0x90, 61, 1], "bitGen-Synth"); await midi([0x80, 61, 0], "bitGen-Synth");
    const n0 = (await rows()).length;
    await ev(() => document.querySelectorAll('#syMapRows [data-f="del"]')[3].click()); await sleep(450);
    const r7 = await rows();
    check("🗑 a line out (Stop) - the others kept, saved", r7.length === n0 - 1 && !r7.includes("⏯ Stop") && saved().profiles.find((x) => x.id === "synthstation49").maps.length === n0 - 1, r7);
    await ev(() => { const s = document.getElementById("syMapProf"); s.value = "any"; s.dispatchEvent(new Event("change")); }); await sleep(450);
    const pick = { title: await ev(() => document.getElementById("syMapTitle").textContent), cur: saved().cur };
    await ev(() => { const s = document.getElementById("syMapProf"); s.value = "auto"; s.dispatchEvent(new Event("change")); }); await sleep(450);
    check("the keyboard picked by hand wins (Any keyboard), ⚙ auto back", pick.title === "Any keyboard" && pick.cur === "any" && saved().cur === "auto", pick);
    await ev(() => { window.H3SynthMap.stopAll(); document.getElementById("syMap").scrollIntoView(); });
    await p.screenshot({ path: "/tmp/synthmap3268.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev((t) => { if (window.H3SynthMap) window.H3SynthMap.stopAll(); if (window.toggleMax) window.toggleMax("synthdock", false); if (t && window.H3Audio) window.H3Audio.tab(t); }, tab0).catch(() => {}); await sleep(500); await b.close(); }   // the Audio docker as it was (the next suite's first look)
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
