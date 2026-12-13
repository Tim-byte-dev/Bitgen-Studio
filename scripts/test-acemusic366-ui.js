#!/usr/bin/env node
/* bitGen Studio 3.366.0 against the RUNNING app: Generate Music with the 🎵 ACE Music V1 Flash style goes to audio.cpp - it does not
 * start ComfyUI or check the GGUF against ComfyUI's model lists. Tim: "Model will be refused by ComfyUI. you have:
 * ace-music-v1-flash-q8_0.gguf wanted: a diffusion_models (unet_name) ... should we try that way [audio.cpp]?"
 * The real startMusicJob with the starter style: ensureComfyReady / comfyPreflight recorded (not run), /api/genmusic answered by the
 * real server (here the add-on is not built, so it says what to install - the audio.cpp path, not ComfyUI). Control: an ACE-Step
 * style still asks for ComfyUI. */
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
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const styles = ((await (await fetch(URL_ + "api/styles?kind=music")).json()).styles || []);
  const ace = styles.find((s) => s.arch === "ace-music-v1-flash"), step = styles.find((s) => s.arch === "ace-step-1.5");
  check("the starter styles: ACE Music V1 Flash (saved with engine \"comfy\", like every music style) and an ACE-Step 1.5 one", ace && step && ace.engine === "comfy", { ace, step: step && step.name });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = [], dialogs = [], posts = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
  p.on("request", (q) => { if (/\/api\/genmusic$/.test(q.url())) posts.push(q.postDataJSON()); });
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof startMusicJob === "function" && window.H3MuAudiocpp, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const run = (id) => ev(async (sid) => {
      const calls = { comfy: 0, preflight: 0, refusal: [] };
      window.ensureComfyReady = async () => { calls.comfy++; return false; };          // recorded - a ComfyUI style stops here
      window.comfyPreflight = async () => { calls.preflight++; return null; };
      const was = window.showRefusal; window.showRefusal = (t, x) => { calls.refusal.push(t + " | " + x); };
      const sel = document.getElementById("musicSel"); if (![...sel.options].some((o) => o.value === sid)) { const o = document.createElement("option"); o.value = sid; sel.appendChild(o); } sel.value = sid;
      const r = await startMusicJob("[Verse]\nla la la");
      window.showRefusal = was;
      return { r, calls, status: (document.getElementById("muStatus") || {}).textContent };
    }, id);
    const a = await run(ace.id);
    check("Generate with ACE Music V1 Flash: ComfyUI NOT started, its model lists NOT checked, no \"will be refused by ComfyUI\"", a.calls.comfy === 0 && a.calls.preflight === 0 && a.calls.refusal.length === 0, a);
    check("…the song request went to /api/genmusic with the style", posts.length === 1 && posts[0].style_id === ace.id && /la la la/.test(posts[0].prompt), posts);
    check("…the server took the audio.cpp path: here (no add-on built) it says to install 🎵 ACE Music V1 Flash - nothing about ComfyUI", /ACE Music V1 Flash needs its add-on/.test(a.status || "") && !/ComfyUI/.test(a.status || "") && /Add-ons/.test(a.status || ""), { status: a.status, dialogs });
    const s = await run(step.id);
    check("control: an ACE-Step 1.5 style still asks for ComfyUI first", s.calls.comfy === 1 && posts.length === 1, s);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
