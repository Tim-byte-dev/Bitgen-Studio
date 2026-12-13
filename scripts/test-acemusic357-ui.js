#!/usr/bin/env node
/* bitGen Studio 3.357.0 in a REAL browser against a running studio (H3_URL, or H3_PORT - default 8311): 🎵 ACE Music V1 Flash in
 * Settings ▸ Audio ▸ Music styles. Tim: "can you add this as one of our music models please". The starter style is there; its form
 * hides the ComfyUI-only rows (workflow, VAE, steps / cfg / sampler, ▶ Start ComfyUI) and turns Model into a pick of its three GGUFs;
 * another model puts the rows back. Settings ▸ Add-ons lists it with its licence. Nothing is saved. No server / no Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.357.0 browser test did not run"); process.exit(0); }
const URL0 = process.env.H3_URL || ("http://127.0.0.1:" + (process.env.H3_PORT || 8311) + "/");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  try { const r = await fetch(URL0); if (!r.ok) throw 0; } catch { console.log("SKIP: no studio at " + URL0 + " - the 3.357.0 browser test did not run"); process.exit(0); }
  const st = await fetch(URL0 + "api/styles?kind=music").then((r) => r.json()).catch(() => ({}));
  const ace = (st.styles || []).find((s) => s.name === "ACE Music V1 Flash"), step = (st.styles || []).find((s) => s.name === "ACE-Step 1.5");
  check("the ACE Music V1 Flash starter style is in this studio (arch ace-music-v1-flash, the Q8_0 GGUF, no workflow)", ace && ace.arch === "ace-music-v1-flash" && ace.model === "ace-music-v1-flash-q8_0.gguf" && ace.workflow === "", ace);
  const ad = await fetch(URL0 + "api/addons").then((r) => r.json()).catch(() => ({}));
  const me = (ad.addons || []).find((a) => a.id === "acemusic");
  check("Settings ▸ Add-ons: 🎵 ACE Music V1 Flash, its three GGUFs to tick (Q8_0 the default), the licence in what it needs", me && /ACE Music V1 Flash/.test(me.label) && me.items && me.items.length === 3 && me.items.find((i) => i.id === "q8_0").dflt && /Community License/.test(me.needs) && /not installed/.test(me.note), me && { label: me.label, items: me.items, note: me.note });
  if (!ace || !step) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    const ev = (f, a) => p.evaluate(f, a);
    await p.goto(URL0);
    await p.waitForFunction(() => document.getElementById("s_mulist") && document.getElementById("s_mulist").options.length > 1, null, { timeout: 30000 });
    await ev(() => { document.getElementById("openSettings").onclick(); }); await sleep(400);
    await ev(() => document.querySelector('#settings .stabs [data-stab="audio"]').click()); await sleep(300);
    const form = () => ev(() => { const vis = (id) => { const e = document.getElementById(id); return !!(e && e.offsetParent); }; const pk = document.getElementById("s_muggufpick");
      return { arch: document.getElementById("s_muarch").value, wf: vis("s_muwf"), steps: vis("s_musteps"), sampler: vis("s_musampler"), vae: vis("s_muvaecombo"), start: vis("s_mucmstart"), combo: vis("s_mumodelcombo"),
        pick: pk && pk.offsetParent ? [...pk.options].map((o) => o.value) : null, model: document.getElementById("s_mumodel").value, dur: vis("s_mudur"), cap: vis("s_mucaption") }; });
    await ev((id) => { const l = document.getElementById("s_mulist"); l.value = id; l.dispatchEvent(new Event("change")); }, ace.id); await sleep(700);
    const f1 = await form();
    check("its form: the ComfyUI rows hidden (workflow, VAE, steps, sampler, ▶ Start ComfyUI), duration + caption kept", f1.arch === "ace-music-v1-flash" && !f1.wf && !f1.steps && !f1.sampler && !f1.vae && !f1.start && f1.dur && f1.cap, f1);
    check("…Model = a pick of its three GGUFs, the style's Q8_0 picked", !f1.combo && f1.pick && f1.pick.length === 3 && f1.model === "ace-music-v1-flash-q8_0.gguf", f1);
    await ev(() => { const s = document.getElementById("s_muggufpick"); s.value = "ace-music-v1-flash-f16.gguf"; s.dispatchEvent(new Event("change")); });
    const picked = await ev(() => document.getElementById("s_mumodel").value);
    check("…picking F16 sets the style's model field (what Save sends)", picked === "ace-music-v1-flash-f16.gguf", picked);
    await ev((id) => { const l = document.getElementById("s_mulist"); l.value = id; l.dispatchEvent(new Event("change")); }, step.id); await sleep(700);
    const f2 = await form();
    check("another model (ACE-Step 1.5): every ComfyUI row back, the ComfyUI model combo back, no GGUF pick", f2.wf && f2.steps && f2.sampler && f2.vae && f2.combo && !f2.pick, f2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
