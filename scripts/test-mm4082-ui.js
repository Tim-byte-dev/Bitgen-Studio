#!/usr/bin/env node
/* bitGen Studio — 3.408.2 in a REAL browser: 🧩 WHICH OVERRIDE IS ON decides, and the temporary LoRAs are the model manager's.
 * Tim (16 Dec, verbatim): "sync the temporary lora's in basic settings with modelmanager in overide in modelmanager is set. if overide is
 * only set in basic settings, then style stays the same and the dropdown list shows the models for the style's family. if overide is not set
 * anywhere then use the styles model and settings"
 *  1. Override ONLY in Basic Settings (its ☑ Override style clicked): ticking cards in the model manager changes nothing - the style, the
 *     checkpoint and the temporary LoRAs stay; the checkpoint dropdown lists the style's family only.
 *  2. ☑ Override in the model manager: Basic Settings' temporary LoRAs are EXACTLY its LoRAs (yours - with a switched-off one - set aside).
 *  3. Basic Settings -> the model manager: ✕ a LoRA row, ＋ one and pick it -> the pick follows. The model manager -> Basic Settings: ☑ another
 *     LoRA card -> its row appears.
 *  4. ☐ Override style in Basic Settings -> the model manager's Override goes off too, your temporary LoRAs (the switched-off one too) and
 *     the style come back.
 *  5. Override nowhere: a picture render sends none of Basic Settings (no model, no LoRAs) and a video render says override false.
 * ComfyUI's folder pointed at a fake one (scripts/mmfixture518.js + 3 more LoRAs); every setting it touched put back after. */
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
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "bg4082ui-"));
  const FX = require("./mmfixture518.js"), F = FX.make(T);
  for (const n of ["film_grain", "soft_light", "ink_wash"]) FX.safetensors(path.join(F.models, "loras", n + ".safetensors"), null, ["lora_unet_input_blocks_4_1_proj_in.lora_down.weight"]);
  await api("/api/config", { engine: { comfy: { dir: F.comfy } } });
  await api("/api/basic-use", { image_model: true, image_loras: true, video_model: true, video_loras: true });
  const MINE = [{ path: "anime_lineart.safetensors", weight: 0.5 }, { path: "ink_wash.safetensors", weight: 0.7, on: false }];   // yours, one switched off
  await api("/api/temploras/image", { loras: MINE });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript(() => { try { if (!sessionStorage.getItem("ui4082")) { localStorage.removeItem("h3mm.sel.v1"); localStorage.removeItem("h3.imgckpt"); localStorage.removeItem("h3.famfilter.off.image"); sessionStorage.setItem("ui4082", "1"); } localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let styles0 = null;
  const seen = () => ev(() => ({ mode: document.getElementById("genModeSel").value, ovr: document.getElementById("ovrStyle").checked, mm: !!(document.getElementById("mmOverride") || {}).checked,
    stId: document.getElementById("styleSel").value, st: (document.getElementById("styleSel").selectedOptions[0] || {}).textContent || "", ck: document.getElementById("imgCkpt").value,
    tl: tempLoras("image", null, true), opts: [...document.querySelectorAll("#imgCkptCombo .cmfile option")].filter((o) => o.value && !o.classList.contains("missing") && !/\(not a |hidden by/.test(o.textContent)).map((o) => o.value)   /* the kept current value is listed with its reason */,
    pick: H3ModelMgr.state().sel.loras.map((l) => l.path), msg: (document.getElementById("mmMsg") || {}).textContent || "" }));
  const box = (k) => `#mmGrid .mmcard[data-key="${k}"] .mmck input`;
  const away = async () => { await p.mouse.move(5, 600); await p.waitForFunction(() => !document.querySelector("#mmHover.on"), null, { timeout: 3000 }).catch(() => {}); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ModelMgr && window.H3FamFilter && document.getElementById("mmBtn") && document.getElementById("tliRows"), null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    // the start: 🖼 Image, the Anima style, Override off everywhere
    await ev(() => { const g = document.getElementById("genModeSel"); g.value = "image"; g.onchange(); const o = document.getElementById("ovrStyle"); if (o.checked) o.click(); });
    await ev(() => { const s = document.getElementById("styleSel"); const a = [...s.options].find((o) => o.textContent.trim() === "Anima"); if (a && s.value !== a.value) { s.value = a.value; s.dispatchEvent(new Event("change", { bubbles: true })); } });
    await p.waitForTimeout(2500);
    await ev(() => SecFloat.show("basic", true)); await p.waitForTimeout(500);   // the Basic Settings window, as its button opens it
    const s0 = await seen(); styles0 = s0.stId;
    // ---- 1. Override only in Basic Settings
    await p.locator("#ovrStyle").check({ force: true }); await p.waitForTimeout(300);
    await p.click("#mmBtn"); await p.waitForFunction(() => document.querySelectorAll("#mmGrid .mmcard").length >= 5, null, { timeout: 20000 });
    const jug = await ev(() => H3ModelMgr.state().data.models.find((c) => /juggernaut/i.test(c.key)));
    await p.click(box(jug.key)); await p.waitForTimeout(1500);
    const s1 = await seen();
    check("Override only in Basic Settings: a model ticked in the model manager changes nothing - the style (Anima), the checkpoint, your temporary LoRAs stay",
      s1.ovr && !s1.mm && s1.stId === s0.stId && s1.ck === s0.ck && JSON.stringify(s1.tl) === JSON.stringify(MINE), { s0, s1 });
    check("…and the checkpoint dropdown lists the style's family only - not the SDXL ones (Juggernaut, Pony)", !s1.opts.some((o) => /juggernaut|pony/i.test(o)), s1.opts);
    // ---- 2. ☑ Override in the model manager: the temporary LoRAs ARE its LoRAs
    await p.click('.mmgr [data-mmtab="loras"]'); await p.waitForTimeout(300);
    const lk = await ev(() => Object.fromEntries([...document.querySelectorAll("#mmGrid .mmcard")].map((c) => [c.querySelector(".mmname, .mmt, b") ? c.dataset.key : c.dataset.key, c.dataset.key])));
    const key = (re) => Object.keys(lk).find((k) => re.test(k));
    for (const re of [/film_grain/, /soft_light/]) { await away(); await p.click(box(key(re))); await p.waitForTimeout(150); }
    await away(); await p.check("#mmOverride"); await p.waitForTimeout(2500);
    const s2 = await seen();
    check("☑ Override in the model manager: Basic Settings' temporary LoRAs are EXACTLY its 2 (yours and the switched-off one set aside); the style an SDXL one",
      s2.mm && s2.tl.map((l) => l.path).sort().join() === "film_grain.safetensors,soft_light.safetensors" && s2.pick.sort().join() === "film_grain.safetensors,soft_light.safetensors" && /SDXL/i.test(s2.st), s2);
    // ---- 3. Basic Settings -> the pick: ✕ a row
    await ev(() => SecFloat.show("basic", true)); await p.waitForTimeout(300);
    await p.locator("#tliRows .lorarow", { has: p.locator('input[value="film_grain.safetensors"]') }).locator(".lx").click({ timeout: 5000 }).catch(async () => {
      await ev(() => { const r = [...document.querySelectorAll("#tliRows .lorarow")].find((x) => /film_grain/.test(tempLoras("image", null, true).map((l) => l.path).join()) && x.querySelector("input").value === "film_grain.safetensors"); r.querySelector(".lx").click(); }); });
    await p.waitForTimeout(1200);
    const s3 = await seen();
    check("✕ a LoRA row in Basic Settings: the model manager's pick follows (1 left - soft_light)", s3.tl.map((l) => l.path).join() === "soft_light.safetensors" && s3.pick.join() === "soft_light.safetensors", s3);
    // ＋ a row in Basic Settings and pick ink_wash in it
    await ev(() => SecFloat.show("basic", true)); await p.waitForTimeout(300);   // Basic Settings in front
    await p.locator("#tliAdd").click(); await p.waitForTimeout(300);
    await ev(() => { const rows = document.querySelectorAll("#tliRows .lorarow"), r = rows[rows.length - 1], sel = r.querySelector(".cmfile"), t = r.querySelector("input[type=text], input:not([type])") || r.querySelector("input");
      if (sel && ![...sel.options].some((o) => o.value === "ink_wash.safetensors")) sel.insertAdjacentHTML("beforeend", '<option value="ink_wash.safetensors">ink_wash.safetensors</option>');
      if (sel) { sel.value = "ink_wash.safetensors"; sel.dispatchEvent(new Event("change", { bubbles: true })); } else { t.value = "ink_wash.safetensors"; t.dispatchEvent(new Event("input", { bubbles: true })); } });
    await p.waitForTimeout(1200);
    const s4 = await seen();
    check("＋ a LoRA in Basic Settings: it joins the model manager's pick", s4.pick.sort().join() === "ink_wash.safetensors,soft_light.safetensors", s4);
    // the model manager -> Basic Settings: ☑ another LoRA card
    await ev(() => SecFloat.show("modelmgr", true)); await p.waitForTimeout(300);   // the model manager in front
    await p.click('.mmgr [data-mmtab="loras"]').catch(() => {}); await p.waitForTimeout(400);
    await away(); await p.click(box(key(/anime_lineart/))); await p.waitForTimeout(1500);
    const s5 = await seen();
    check("☑ a LoRA card in the model manager: its row appears in Basic Settings (3 - the same as the pick)", s5.tl.map((l) => l.path).sort().join() === "anime_lineart.safetensors,ink_wash.safetensors,soft_light.safetensors" && s5.pick.length === 3, s5);
    // ---- 4. ☐ Override style in Basic Settings -> the model manager's off too, all back
    await ev(() => SecFloat.show("basic", true)); await p.waitForTimeout(300);
    await p.locator("#ovrStyle").uncheck(); await p.waitForTimeout(2000);
    const s6 = await seen();
    check("☐ Override style in Basic Settings: the model manager's ☑ Override goes off too; your temporary LoRAs (the switched-off one too) and your style come back",
      !s6.ovr && !s6.mm && JSON.stringify(s6.tl) === JSON.stringify(MINE) && s6.stId === s0.stId, s6);
    // ---- 5. Override nowhere: what a render sends
    const body = await ev(() => ({ img: imgBasicsBody({}), vid: window.H3Basic ? H3Basic.collect() : null }));
    check("Override nowhere: a picture render sends nothing of Basic Settings (no model, no LoRAs, no steps); a video render: override false, no LoRAs - the style's own",
      Object.keys(body.img).length === 0 && body.vid && body.vid.override === false && body.vid.loras.length === 0, body);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("no exception: " + (e && e.message), false); }
  finally {
    try { await ev(async (st) => { localStorage.removeItem("h3mm.sel.v1"); store.set("imgckpt", "");
      const g = document.getElementById("genModeSel"); if (g.value !== "video") { g.value = "video"; g.onchange(); }
      const s = document.getElementById("styleSel"); if (st && s.value !== st) { s.value = st; s.dispatchEvent(new Event("change", { bubbles: true })); }
      const d = projectState(); delete d.references; await fetch("/api/projects/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: d }) }); }, styles0); await p.waitForTimeout(800); } catch (e) { /* */ }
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
