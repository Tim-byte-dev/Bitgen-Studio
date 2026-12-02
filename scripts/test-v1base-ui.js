#!/usr/bin/env node
/* bitGen Studio 3.126.0 against the RUNNING app (+ a real browser): the storyboard's first scene lands on an EMPTY V1 (the
 * next ones on new layers, as before), and ⚙ Compile with V1 empty but a scene on V2 goes to /api/export instead of
 * stopping (the route gives V1 a black base - lib/v1Base.js); an empty timeline still says so. */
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
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const alerts = []; p.on("dialog", (d) => { alerts.push(d.message()); d.dismiss().catch(() => {}); });
  const sent = [];
  await p.route("**/api/export", async (r) => { try { sent.push(JSON.parse(r.request().postData() || "{}")); } catch (e) { sent.push(null); } await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "v1test", status: "queued" }) }); });
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof window.tlPlaceScene === "function" && window.TlHasContent && document.getElementById("tlExport"), null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const keep = await ev(() => JSON.stringify(tl));
    // 1 the storyboard places scene 1, then scene 2 right after it
    const s1 = await ev(() => {
      tl = EMPTY_TL();
      window.tlPlaceScene({ n: 1, name: "scene1_take.mp4", label: "Scene 1", start: 0, dur: 4 });
      window.tlPlaceScene({ n: 2, name: "scene2_take.mp4", label: "Scene 2", after: "scene1_take.mp4", start: 4, dur: 3 });
      return { v1: tl.video.map((c) => [c.name, c.start]), layers: tl.vlayers.map((L) => [L.name, L.clips.map((c) => [c.name, c.start])]) };
    });
    check("the storyboard's scene 1 goes on the EMPTY V1; scene 2 on a new layer right after it (4 s)",
      JSON.stringify(s1.v1) === '[["scene1_take.mp4",0]]' && s1.layers.length === 1 && s1.layers[0][0] === "Scene 2" && JSON.stringify(s1.layers[0][1]) === '[["scene2_take.mp4",4]]', s1);
    // 2 V1 emptied, a scene on V2: ⚙ Compile goes ahead
    await ev(() => { tl.video = []; });
    await ev(() => { if (window.TlCanvas && TlCanvas.beforeExport) TlCanvas.beforeExport = () => Promise.resolve(); document.getElementById("tlExport").click(); });
    await p.waitForTimeout(1200);
    check("⚙ Compile with V1 empty and a scene on V2: no 'add a video clip' stop - the compile is asked for (V1 empty, the layer in it)",
      sent.length === 1 && sent[0] && Array.isArray(sent[0].video) && sent[0].video.length === 0 && (sent[0].video_layers || []).length === 1 && !alerts.some((a) => /video clip/i.test(a)), { sent: sent.map((s) => s && { v: s.video, l: (s.video_layers || []).length }), alerts });
    // 3 nothing at all: it says so, nothing sent
    await ev(() => { window.__notes = []; const a0 = window.alert; window.alert = (m) => { window.__notes.push(String(m)); return a0(m); }; tl = EMPTY_TL(); document.getElementById("tlExport").click(); });   // the app's alert is its own note (appNote)
    alerts.push(...(await ev(() => window.__notes)));
    await p.waitForTimeout(500);
    check("an empty timeline: '… is empty - add a clip first', nothing sent", sent.length === 1 && alerts.some((a) => /empty - add a clip first/.test(a)), { n: sent.length, alerts });
    check("TlHasContent: a title alone or a sound alone counts", await ev(() => TlHasContent({ video: [], vlayers: [], images: [{ clips: [{ name: "t" }] }], audio: [] }) && TlHasContent({ video: [], audio: [{ clips: [{ name: "s.wav" }] }] }) && !TlHasContent({ video: [], vlayers: [{ clips: [] }] })));
    await ev((k) => { tl = JSON.parse(k); if (typeof tlSave === "function") tlSave(); if (typeof renderTimeline === "function") renderTimeline(); }, keep);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the test ran", false, String(e.stack || e).slice(0, 600)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
