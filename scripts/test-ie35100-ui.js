#!/usr/bin/env node
/* bitGen Studio 3.51.0 against the RUNNING app (+ a real browser): ✨ Harmonize (a pasted layer matched to the scene's
 * light and colour, the shadow layer, one undo, replace, the ✨ AI pass's mask) and THE WAITING PILL everywhere (a slow
 * call that does something, jobs waited on - one pill, awaitJob, heavy work painted first, the editor's heavy()).
 * No Playwright = SKIP. */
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
  const ev = (f, a) => p.evaluate(f, a);
  const pill = () => ev(() => { const el = document.getElementById("h3Activity"); return el && !el.hidden ? el.textContent : ""; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.harmonize, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await p.waitForFunction(() => !H3Busy.activity().length, null, { timeout: 30000 }).catch(() => {});
    // the scene: a bright blue sky over dark green ground; the pasted layer: an orange block standing on the ground
    const scene = (name) => ev((n) => {
      const E = window.imageEditorInstance.E;
      E.openDoc(240, 160, n, (g) => { g.fillStyle = "#c8dcff"; g.fillRect(0, 0, 240, 90); g.fillStyle = "#284628"; g.fillRect(0, 90, 240, 70); });
      const L = E.makeLayer("Pasted", 240, 160), g = L.canvas.getContext("2d"); g.fillStyle = "#fa9f3c"; g.fillRect(100, 60, 40, 70);
      E.addLayer(L, "paste", false); E.setTool("move");
      return E.S.layers.length;
    }, name);
    const lpx = (name, x, y) => ev(([n, x, y]) => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === n); return L ? Array.from(L.canvas.getContext("2d").getImageData(x, y, 1, 1).data) : null; }, [name, x, y]);

    /* ---- ✨ Harmonize: the command, the right-click menu, Properties */
    await scene("harm.png");
    const cmd = await ev(() => { const E = window.imageEditorInstance.E, c = E.ui.CMD.get("layer.harmonize"); const items = E.ui.layerMenuItems ? JSON.stringify(E.ui.layerMenuItems()) : ""; E.ui.props && E.ui.props();
      return { has: !!c, on: !!(c && c.enabled && c.enabled()), menu: /harmoni/i.test(items), props: !!document.getElementById("ppHarmBtn") }; });
    check("Layer ▸ ✨ Harmonize… is there and enabled on a pasted layer; in the layer's right-click menu; a Properties button", cmd.has && cmd.on && cmd.menu && cmd.props, cmd);
    await p.click("#ppHarmBtn"); await p.waitForTimeout(400);
    const st = await ev(() => { const s = window.imageEditorInstance.E.harmonize.state(); return s ? { dlg: !!document.getElementById("pcHarmDlg"), dir: s.dirAuto, built: !!s.built, ov: (() => { const d = document.getElementById("ieOverlay").getContext("2d").getImageData(120, 75, 1, 1).data; return Array.from(d); })() } : null; });
    check("the dialog opens with a live preview on the canvas; Auto finds the light coming from above (the bright sky)", st && st.dlg && st.built && st.dir.y < -0.5 && st.ov[3] > 0, st);
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await p.click("#phOk"); await p.waitForTimeout(400);
    const after = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; return { names: S.layers.map((l) => l.name + (l.visible ? "" : "(hid)") + (l.blend === "multiply" ? "(x)" : "")), active: S.layers[S.active].name, u: S.undo.length, dlg: !!document.getElementById("pcHarmDlg") }; });
    check("Apply: 'Pasted (harmonized)' on top and picked, a 'Shadow' layer (Multiply) under it, the original hidden; one undo step; the dialog closes",
      after.names.join() === "Background,Pasted(hid),Shadow(x),Pasted (harmonized)" && after.active === "Pasted (harmonized)" && after.u === u0 + 1 && !after.dlg, after);
    const top = await lpx("Pasted (harmonized)", 120, 64), bot = await lpx("Pasted (harmonized)", 120, 126), orig = await lpx("Pasted", 120, 64);
    check("the layer took the scene's cool cast (bluer than the orange it was) and is lit from above (top brighter than bottom)",
      top && orig && top[2] > orig[2] + 20 && top[0] + top[1] + top[2] > bot[0] + bot[1] + bot[2] + 15 && top[3] === 255, { top, bot, orig });
    const sh = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Shadow"), d = L.canvas.getContext("2d").getImageData(0, 0, 240, 160).data; let below = 0, above = 0; for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) { const a = d[(y * 240 + x) * 4 + 3]; if (a > 60) { if (y >= 120) below++; else if (y < 60) above++; } } return { below, above, op: L.opacity }; });
    check("the Shadow lies on the ground at the layer's foot (nothing up in the sky)", sh.below > 80 && sh.above === 0 && sh.op > 0.3, sh);
    await ev(() => document.getElementById("ieStage").focus());
    await p.keyboard.press("Control+z"); await p.waitForTimeout(200);
    const und = await ev(() => window.imageEditorInstance.E.S.layers.map((l) => l.name + (l.visible ? "" : "(hid)")));
    check("one Ctrl+Z: back to Background + Pasted (shown)", und.join() === "Background,Pasted", und);

    /* ---- replace + no shadow + the ✨ AI pass's mask */
    const rep = await ev(async () => {
      const E = window.imageEditorInstance.E, got = {}; const keep = E.runAI;
      E.runAI = async (o) => { got.mode = o.mode; got.strength = o.strength; got.n = o.mask ? o.mask.length : 0; got.inside = o.mask ? o.mask[95 * 240 + 120] : 0; got.edge = o.mask ? o.mask[95 * 240 + 98] : 0; got.far = o.mask ? o.mask[10 * 240 + 10] : 0; got.keep = o.keep && o.keep.name; };
      E.setActive(E.S.layers.findIndex((l) => l.name === "Pasted"));
      E.harmonize.open({ output: "replace", shadow: false, ai: true }); E.harmonize.apply(); E.runAI = keep;
      return { names: E.S.layers.map((l) => l.name), got };
    });
    check("Output ▸ Replace, no shadow: the layer is swapped in place (same name, no copy left)", rep.names.join() === "Background,Pasted", rep);
    check("☐ ✨ AI pass: a Refine at 30 % over the layer and its edge (grown mask, nothing far away), the result kept on the new layer",
      rep.got.mode === "refine" && rep.got.strength === 30 && rep.got.n === 240 * 160 && rep.got.inside === 255 && rep.got.edge === 255 && !rep.got.far && rep.got.keep === "Pasted", rep.got);
    const cant = await ev(() => { const E = window.imageEditorInstance.E; E.setActive(0); const c = E.ui.CMD.get("layer.harmonize"); return c.enabled(); });
    check("on the bottom layer (nothing under it) it is not offered", cant === false);

    /* ---- the waiting pill: a slow call that does something */
    await p.route("**/api/zz35100/slow", async (r) => { await new Promise((ok) => setTimeout(ok, 1800)); r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
    await p.route("**/api/zz35100/save-fast", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await ev(() => { window.__slow = fetch("/api/zz35100/slow", { method: "POST", body: "{}" }); });
    await p.waitForTimeout(450);
    const early = await pill();
    await p.waitForTimeout(800);
    const mid = await pill();
    await ev(() => window.__slow); await p.waitForTimeout(900);
    const gone = await pill();
    check("a slow POST shows the pill (not in its first moments - a quick one never flashes), 'Working…', gone when it answers", !/Working/.test(early) && /Working/.test(mid) && !/Working/.test(gone), { early, mid, gone });
    const fastSeen = await ev(async () => { await fetch("/api/zz35100/save-fast", { method: "POST", body: "{}" }); await new Promise((ok) => setTimeout(ok, 1100)); const el = document.getElementById("h3Activity"); return el && !el.hidden ? el.textContent : ""; });
    check("a quick POST never shows it", !/Saving|Working/.test(fastSeen), fastSeen);

    /* ---- jobs being waited on: ONE pill */
    await ev(() => { H3Busy.jobWait("j1"); }); await p.waitForTimeout(800);
    const q1 = await pill();
    await ev(() => { H3Busy.jobTick("j1", { status: "running", progress: { step: 3, total: 20 } }); }); await p.waitForTimeout(150);
    const r1 = await pill();
    await ev(() => { H3Busy.jobWait("j2"); }); await p.waitForTimeout(150);
    const r2 = await ev(() => ({ t: document.getElementById("h3Activity").textContent, n: document.querySelectorAll("#h3Activity .h3act:not(.ok)").length }));
    await ev(() => { H3Busy.jobEnd("j1"); H3Busy.jobEnd("j2"); }); await p.waitForTimeout(1200);
    const r3 = await pill();
    check("jobs waited on: 'Waiting in the queue' → 'Rendering · step 3 of 20' → one pill for two ('Rendering 2 jobs') → gone when both end",
      /Waiting in the queue/.test(q1) && /Rendering · step 3 of 20/.test(r1) && /Rendering 2 jobs/.test(r2.t) && r2.n === 1 && !/Rendering|Waiting/.test(r3), { q1, r1, r2, r3 });
    // the page's own awaitJob (every docker's render, the editor's ✨ results) - a stand-in job that runs, then finishes
    let polls = 0;
    await p.route("**/api/jobs/zz35100job", (r) => { polls++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(polls < 3 ? { id: "zz35100job", status: "running", progress: { step: 2, total: 10 } } : { id: "zz35100job", status: "done" }) }); });
    await ev(() => { window.__aj = awaitJob("zz35100job"); });
    await p.waitForTimeout(2900);
    const aj1 = await pill();
    const ajr = await ev(() => window.__aj); await p.waitForTimeout(1200);
    const aj2 = await pill();
    check("awaitJob shows it while the job runs ('Rendering · step 2 of 10') and takes it down when the job is done", /step 2 of 10/.test(aj1) && ajr === "done" && !/Rendering/.test(aj2), { aj1, ajr, aj2 });

    /* ---- heavy work: the pill is painted BEFORE the work holds the page */
    const hv = await ev(async () => H3Busy.heavy("Test heavy work", () => { const t = Date.now(); while (Date.now() - t < 300) { /* hold the page */ } const el = document.getElementById("h3Activity"); return el && !el.hidden ? el.textContent : ""; }));
    check("H3Busy.heavy: the pill is on screen when the work starts", /Test heavy work/.test(hv), hv);
    const eh = await ev(async () => {
      const E = window.imageEditorInstance.E; E.openDoc(200, 100, "small.png", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 200, 100); });
      const small = E.heavy("x", () => 7);
      E.openDoc(1400, 1000, "big.png", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 1400, 1000); });
      let seen = ""; const big = E.heavy("Big picture work", () => { const el = document.getElementById("h3Activity"); seen = el && !el.hidden ? el.textContent : ""; return 8; });
      const isP = !!(big && big.then); const bv = await big;
      return { small, isP, bv, seen };
    });
    check("the editor's heavy(): a small picture runs at once; a big one (over 1.2 MP) puts the pill up first, then works", eh.small === 7 && eh.isP && eh.bv === 8 && /Big picture work/.test(eh.seen), eh);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
