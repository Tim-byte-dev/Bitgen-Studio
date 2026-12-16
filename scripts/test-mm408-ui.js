#!/usr/bin/env node
/* bitGen Studio — 3.408.0 in a REAL browser: 🧩 the model manager's ☑ Override changes what Basic Settings SHOWS.
 * Tim (16 Dec, verbatim): "the model manager says basic settings now render with, but the basic settings docker is unchanged. if overide
 * the style's model is checked in modelmanager change the basic settings dropdowns to match the model and add the loras to temporary
 * lora's and check the use model checkbox and use lora checkbox".
 * Why it looked unchanged: Basic Settings follows the prompt docker's Generate mode - in 🎬 Video (the default) its picture set is hidden,
 * and 3.404.0 wrote an image model into that hidden set (its test never looked at what is visible). And a comment in the 3.404.0 boot line
 * switched off restoring ☑ Override after a reload.
 *  1. Basic Settings in 🎬 Video, ☑ an image model + 2 LoRAs, ☑ Override -> 🖼 Image mode, the picture set SHOWN, its checkpoint dropdown
 *     showing the model, the 2 LoRAs as temporary LoRA rows, ☑ Use model + ☑ Use temporary LoRAs.
 *  2. 3.408.1 (Tim: "when overide settings is checked and a model is picked, change the style in the prompt docker to a style that suits the
 *     model"): the prompt docker's style becomes one of the model's family (SDXL for Juggernaut; Wan for a Wan video model); a model with no
 *     style for it on this computer (a Flux GGUF here) keeps the style and the model manager says why; ☐ Override puts the styles back.
 *  3. ☐ Override -> 🎬 Video again, the checkpoint + LoRAs + boxes put back.
 *  4. ☑ Override, reload -> still ticked and applied (the boot line).
 * ComfyUI's folder pointed at a fake one (scripts/mmfixture518.js); every setting it touched put back after. */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const snap = (f) => { try { return fs.readFileSync(path.join(ROOT, f)); } catch (e) { return null; } };
const back = (f, b) => { try { if (b === null) fs.rmSync(path.join(ROOT, f), { force: true }); else fs.writeFileSync(path.join(ROOT, f), b); } catch (e) { /* fine */ } };

(async () => {
  const cfg0 = await api("/api/config"), use0 = await api("/api/basic-use"), tl0 = await api("/api/temploras");
  const files0 = { "basic.cfg": snap("basic.cfg"), "misc/basic_settings.tmp": snap("misc/basic_settings.tmp"), "docker_status.json": snap("docker_status.json") };   // + the windows' layout (a window left open covers other tests' clicks)
  const keep = { comfyDir: ((cfg0.engine || {}).comfy || {}).dir || "" };
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "bg408ui-"));
  const FX = require("./mmfixture518.js"), F = FX.make(T);
  await api("/api/config", { engine: { comfy: { dir: F.comfy } } });
  await api("/api/basic-use", { image_model: false, image_loras: false, video_model: true, video_loras: true });   // so ☑ Override has to tick them
  await api("/api/temploras/image", { loras: [] });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1900, height: 1150 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => { try { if (!sessionStorage.getItem("ui408")) { localStorage.removeItem("h3mm.sel.v1"); localStorage.setItem("h3.genmode", "video"); localStorage.removeItem("h3.imgckpt"); sessionStorage.setItem("ui408", "1"); } localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let styles0 = null;   // the prompt docker's image + video style at the start (put back after)
  const ready = () => p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ModelMgr && window.H3OvrUse && document.getElementById("mmBtn") && document.getElementById("useImgModel"), null, { timeout: 90000 });
  const seen = () => ev(() => { const sel = document.querySelector("#imgCkptCombo .cmfile"), o = sel && sel.options[sel.selectedIndex];
    return { mode: document.getElementById("genModeSel").value, iset: !document.getElementById("iset").classList.contains("hidden"), vset: !document.getElementById("vset").classList.contains("hidden"),
      shown: o ? o.textContent : "", ck: document.getElementById("imgCkpt").value, rows: [...document.querySelectorAll("#tliRows .lorarow")].map((r) => (r.querySelector(".cmfile") || {}).value).filter(Boolean),
      st: (document.getElementById("styleSel").selectedOptions[0] || {}).textContent || "", stId: document.getElementById("styleSel").value,
      vst: (document.getElementById("videoStyleSel").selectedOptions[0] || {}).textContent || "", vstId: document.getElementById("videoStyleSel").value,
      um: document.getElementById("useImgModel").checked, ul: document.getElementById("useImgLoras").checked, ovr: document.getElementById("ovrStyle").checked, msg: (document.getElementById("mmMsg") || {}).textContent || "",
      box: !!(document.getElementById("mmOverride") || {}).checked }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(1500);
    // 🎬 Video, as bitGen starts (a project saved in another mode would bring that back)
    await ev(() => { const g = document.getElementById("genModeSel"); if (g.value !== "video") { g.value = "video"; g.onchange(); } }); await p.waitForTimeout(300);
    const s0 = await seen(); styles0 = [s0.stId, s0.vstId];
    check("to start: 🎬 Video - Basic Settings shows the video set, the picture set hidden", s0.mode === "video" && s0.vset && !s0.iset, s0);
    await p.click("#mmBtn");
    await p.waitForFunction(() => document.querySelectorAll("#mmGrid .mmcard").length >= 5, null, { timeout: 20000 });
    const jug = await ev(() => H3ModelMgr.state().data.models.find((c) => /juggernaut/i.test(c.key)));
    const box = (k) => `#mmGrid .mmcard[data-key="${k}"] .mmck input`;
    const away = async () => { await p.mouse.move(5, 600); await p.waitForFunction(() => !document.querySelector("#mmHover.on"), null, { timeout: 3000 }).catch(() => {}); };
    await p.click(box(jug.key)); await p.waitForTimeout(200);
    await p.click('.mmgr [data-mmtab="loras"]'); await p.waitForTimeout(300);
    const lk = await ev(() => [...document.querySelectorAll("#mmGrid .mmcard")].map((c) => c.dataset.key));
    for (const k of lk.slice(0, 2)) { await away(); await p.click(box(k)); await p.waitForTimeout(150); }
    const lpaths = await ev(() => H3ModelMgr.state().sel.loras.map((l) => l.path));
    // the fixture's prompt docker style is another family -> with the family filter on, the model does not fit it
    await away(); await p.check("#mmOverride"); await p.waitForTimeout(1200);
    const s1 = await seen();
    check("☑ Override with an image model: the Generate mode becomes 🖼 Image - Basic Settings now SHOWS the picture set (the video set hidden)", s1.mode === "image" && s1.iset && !s1.vset, s1);
    check("…its checkpoint dropdown shows the model; the 2 LoRAs are temporary LoRA rows; ☑ Use model + ☑ Use temporary LoRAs; Override style on",
      s1.ck === jug.name && s1.shown.replace(/^[^/]*\//, "").startsWith(jug.name) && lpaths.length === 2 && lpaths.every((x) => s1.rows.includes(x)) && s1.um && s1.ul && s1.ovr, { s1, lpaths });
    check("3.408.1 …the prompt docker's style becomes an SDXL one (it was " + s0.st + "): said, and its checkpoint dropdown no longer says \"not a … model\"",
      /SDXL/i.test(s1.st) && s1.stId !== s0.stId && /^Prompt docker style: .*SDXL.*now renders with .*\+ 2 LoRAs/i.test(s1.msg) && !/not a /.test(s1.shown), { st0: s0.st, s1 });
    // a Flux GGUF: no Flux picture style on this computer -> the style stays (SDXL), the model manager says why
    const flux = await ev(() => (H3ModelMgr.state().data.models.find((c) => /mystery/i.test(c.key)) || {}));
    await p.click('.mmgr [data-mmtab="models"]'); await p.waitForTimeout(300); await away();
    if (flux.key) { await p.click(box(flux.key)); await p.waitForTimeout(2500); }
    const s2 = await seen();
    check("3.408.1 a model with no style for it here (" + (flux.family || "?") + "): the style stays, the model manager says it does not fit and why (✚ New style)",
      !!flux.key && s2.stId === s1.stId && /^Basic Settings shows .* - but/.test(s2.msg) && /New style/.test(s2.msg), { flux: { key: flux.key, family: flux.family }, s2 });
    // a Wan video model: 🎬 Video, the video style a Wan one
    const wan = await ev(() => (H3ModelMgr.state().data.models.find((c) => /wan2/i.test(c.key)) || {}));
    await away(); if (wan.key) { await p.click(box(wan.key)); await p.waitForTimeout(2500); }
    const s2v = await seen();
    check("3.408.1 a Wan video model: 🎬 Video, the prompt docker's video style a Wan one", !!wan.key && s2v.mode === "video" && /wan/i.test(s2v.vst) && /Prompt docker style: .*Wan/i.test(s2v.msg), { wan: { key: wan.key, family: wan.family, cat: wan.category }, s2v });
    // back to Juggernaut for the rest
    await away(); await p.click(box(jug.key)); await p.waitForTimeout(2500);
    // ☐ Override -> all put back
    await p.uncheck("#mmOverride"); await p.waitForTimeout(1200);
    const s3 = await seen();
    check("☐ Override: 🎬 Video again, the checkpoint back to what it was, the 2 LoRAs gone, ☐ Use model / ☐ Use temporary LoRAs as they were",
      s3.mode === "video" && s3.vset && s3.ck === s0.ck && !lpaths.some((x) => s3.rows.includes(x)) && !s3.um && !s3.ul, s3);
    check("3.408.1 …and the prompt docker's image AND video styles are the ones you had", s3.stId === s0.stId && s3.vstId === s0.vstId, { s0: [s0.st, s0.vst], s3: [s3.st, s3.vst] });
    // ☑ Override + reload -> still on, still applied (the 3.404.0 boot line)
    await p.check("#mmOverride"); await p.waitForTimeout(1200);
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(4500);
    const s4 = await seen();
    check("☑ Override survives a reload: the box ticked and Basic Settings showing the model again (🖼 Image, the checkpoint, the LoRAs)",
      s4.box && s4.mode === "image" && s4.ck === jug.name && lpaths.every((x) => s4.rows.includes(x)) && /SDXL/i.test(s4.st), s4);
    await p.uncheck("#mmOverride").catch(async () => { await p.click("#mmBtn"); await p.uncheck("#mmOverride"); }); await p.waitForTimeout(1000);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("no exception: " + (e && e.message), false); }
  finally {
    // put the page and the project's saved state back as they were (🎬 Video, the styles it had) - the project's state is saved now, not in 30 s
    try { await ev(async (st) => { localStorage.removeItem("h3mm.sel.v1"); store.set("imgckpt", "");
      const g = document.getElementById("genModeSel"); if (g.value !== "video") { g.value = "video"; g.onchange(); }
      if (st) [["styleSel", st[0]], ["videoStyleSel", st[1]]].forEach(([id, v]) => { const e = document.getElementById(id); if (e && e.value !== v) { e.value = v; e.dispatchEvent(new Event("change", { bubbles: true })); } });
      const d = projectState(); delete d.references; await fetch("/api/projects/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: d }) }); }, styles0); await p.waitForTimeout(500); } catch (e) { /* */ }
    await b.close();
    await api("/api/config", { engine: { comfy: { dir: keep.comfyDir } } });
    await api("/api/basic-use", use0);
    for (const k of ["image", "video"]) await api("/api/temploras/" + k, { loras: tl0[k] || [] });
    for (const f of Object.keys(files0)) back(f, files0[f]);
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
