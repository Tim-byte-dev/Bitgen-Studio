#!/usr/bin/env node
/* bitGen Studio 3.487.0 in a REAL browser - Tim (21 Dec): "please add a play toggle button in each layer (change to stop when playing that
 * layer)". The Edit Booth's timeline: two layers with a note clip each; ▶ on layer 2 plays it alone (⏹ on it, the bar says ■ Stop); ▶ on
 * layer 1 switches to it; ⏹ stops. (The browser part copied from test-ui954-ui.js.) */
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
const ODE = "X:1\nT:Ode to Joy\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nE E F G|G F E D|C C D E|E3/2 D/ D2|]\n";
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1100 }, acceptDownloads: true })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3Synth && window.H3SynthTL && typeof dsReady !== "undefined" && dsReady && document.querySelector("#synthdock .autabs"), null, { timeout: 60000 });
    await ev(() => { window.H3Audio.tab("synthdock"); window.toggleMax("synthdock", true); }); await sleep(600);
    await ev(() => { const n = (m) => [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t) => ({ m, t, d: 0.4, v: 0.8 }));
      window.H3SynthTL.setTL({ layers: [{ name: "Bass", clips: [{ kind: "notes", start: 0, len: 6, notes: n(40) }] }, { name: "Lead", clips: [{ kind: "notes", start: 0, len: 6, notes: n(72) }] }] }); window.H3SynthTL.seek(0); });
    await sleep(500);
    const btns = () => ev(() => [...document.querySelectorAll("#syTHeads [data-lplay]")].map((b) => b.textContent + (b.classList.contains("on") ? "*" : "")));
    const b0 = await btns();
    check("each layer has its own ▶ (2 layers - 2 buttons, none playing)", b0.join() === "▶,▶", b0);
    await p.locator('#syTHeads [data-lplay="1"]').click(); await sleep(700);
    const s1 = { b: await btns(), only: (await ev(() => window.H3SynthTL.info())).only, bar: await ev(() => document.getElementById("syTPlay").textContent) };
    check("▶ on Lead: Lead alone plays - its button is ⏹, the other still ▶, the bar says ■ Stop", s1.b.join() === "▶,⏹*" && s1.only === 1 && /Stop/.test(s1.bar), s1);
    await p.locator('#syTHeads [data-lplay="0"]').click(); await sleep(700);
    const s2 = { b: await btns(), only: (await ev(() => window.H3SynthTL.info())).only };
    check("▶ on Bass while Lead plays: switches to Bass alone (⏹ on Bass, ▶ on Lead)", s2.b.join() === "⏹*,▶" && s2.only === 0, s2);
    await p.locator('#syTHeads [data-lplay="0"]').click(); await sleep(500);
    const s3 = { b: await btns(), bar: await ev(() => document.getElementById("syTPlay").textContent) };
    check("⏹ on Bass: stopped - both ▶ again, the bar ▶ Play", s3.b.join() === "▶,▶" && /Play/.test(s3.bar), s3);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
