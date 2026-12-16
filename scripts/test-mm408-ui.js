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
 *  2. a model the prompt docker's style cannot take: the model manager says so (not "renders with").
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
  const files0 = { "basic.cfg": snap("basic.cfg"), "misc/basic_settings.tmp": snap("misc/basic_settings.tmp") };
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
  const ready = () => p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ModelMgr && window.H3OvrUse && document.getElementById("mmBtn") && document.getElementById("useImgModel"), null, { timeout: 90000 });
  const seen = () => ev(() => { const sel = document.querySelector("#imgCkptCombo .cmfile"), o = sel && sel.options[sel.selectedIndex];
    return { mode: document.getElementById("genModeSel").value, iset: !document.getElementById("iset").classList.contains("hidden"), vset: !document.getElementById("vset").classList.contains("hidden"),
      shown: o ? o.textContent : "", ck: document.getElementById("imgCkpt").value, rows: [...document.querySelectorAll("#tliRows .lorarow")].map((r) => (r.querySelector(".cmfile") || {}).value).filter(Boolean),
      um: document.getElementById("useImgModel").checked, ul: document.getElementById("useImgLoras").checked, ovr: document.getElementById("ovrStyle").checked, msg: (document.getElementById("mmMsg") || {}).textContent || "",
      box: !!(document.getElementById("mmOverride") || {}).checked }; });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(1500);
    const s0 = await seen();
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
      s1.ck === jug.name && s1.shown.startsWith(jug.name) && lpaths.length === 2 && lpaths.every((x) => s1.rows.includes(x)) && s1.um && s1.ul && s1.ovr, { s1, lpaths });
    check("…a model the prompt docker's style cannot take is SAID (not \"renders with\")", /^Basic Settings shows .* - but .*model/.test(s1.msg) && /pick a style of its family/.test(s1.msg) && !/now renders with/.test(s1.msg), s1.msg);
    // family filter off -> it fits: "renders with"
    await ev(() => { localStorage.setItem("h3.famfilter.off.image", "1"); });
    await p.uncheck("#mmOverride"); await p.waitForTimeout(700); await p.check("#mmOverride"); await p.waitForTimeout(1200);
    const s2 = await seen();
    check("…with Basic Settings' family filter off it fits: \"Basic Settings now renders with <model> + 2 LoRAs\"", /now renders with .*\+ 2 LoRAs/.test(s2.msg) && s2.mode === "image", s2.msg);
    // ☐ Override -> all put back
    await p.uncheck("#mmOverride"); await p.waitForTimeout(1200);
    const s3 = await seen();
    check("☐ Override: 🎬 Video again, the checkpoint back to the style's, the 2 LoRAs gone, ☐ Use model / ☐ Use temporary LoRAs as they were",
      s3.mode === "video" && s3.vset && s3.ck === "" && !lpaths.some((x) => s3.rows.includes(x)) && !s3.um && !s3.ul, s3);
    // ☑ Override + reload -> still on, still applied (the 3.404.0 boot line)
    await p.check("#mmOverride"); await p.waitForTimeout(1200);
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(4500);
    const s4 = await seen();
    check("☑ Override survives a reload: the box ticked and Basic Settings showing the model again (🖼 Image, the checkpoint, the LoRAs)",
      s4.box && s4.mode === "image" && s4.ck === jug.name && lpaths.every((x) => s4.rows.includes(x)), s4);
    await p.uncheck("#mmOverride").catch(async () => { await p.click("#mmBtn"); await p.uncheck("#mmOverride"); }); await p.waitForTimeout(1000);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("no exception: " + (e && e.message), false); }
  finally {
    try { await ev(() => { localStorage.removeItem("h3.famfilter.off.image"); localStorage.removeItem("h3mm.sel.v1"); store.set("genmode", "video"); store.set("imgckpt", ""); }); await p.waitForTimeout(500); } catch (e) { /* */ }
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
