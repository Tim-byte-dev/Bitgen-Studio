#!/usr/bin/env node
/* bitGen Studio — 3.404.0 in a REAL browser: 🧩 THE MODEL MANAGER, COMPLETE - the ☑ boxes on the cards clicked (one model at a time, up to
 * 4 LoRAs, a 5th refused), ☑ Override (Basic Settings: Override style, the checkpoint, ☑ Use model + ☑ Use temporary LoRAs ticked, the
 * LoRAs as temporary LoRAs), Basic Settings changed by hand (another checkpoint, a LoRA switched off) -> the cards follow, Override off ->
 * all put back. Against the running app (H3_URL, default :8311); ComfyUI's folder pointed at a fake one (scripts/mmfixture518.js + 3 more
 * LoRAs) for the run; every setting it touched put back after. */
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
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();

(async () => {
  const cfg0 = await api("/api/config"), use0 = await api("/api/basic-use");
  const keep = { comfyDir: ((cfg0.engine || {}).comfy || {}).dir || "" };
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "bg404ui-"));
  const FX = require("./mmfixture518.js"), F = FX.make(T);
  for (const n of ["film_grain", "soft_light", "ink_wash"]) FX.safetensors(path.join(F.models, "loras", n + ".safetensors"), null, ["lora_unet_input_blocks_4_1_proj_in.lora_down.weight"]);
  await api("/api/config", { engine: { comfy: { dir: F.comfy } } });
  await api("/api/basic-use", { image_model: false, image_loras: false, video_model: true, video_loras: true });   // so ☑ Override has to tick them
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1150 } });
  await p.addInitScript(() => { try { localStorage.removeItem("h3mm.sel.v1"); localStorage.setItem("h3.menudock.items", "[]"); } catch (e) { /* */ } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  let tl0 = null, ck0 = "";
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ModelMgr && window.H3OvrUse && document.getElementById("mmBtn") && document.getElementById("useImgModel"), null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    tl0 = await ev(() => tempLoras("image", null, true)); ck0 = await ev(() => document.getElementById("imgCkpt").value);
    await p.click("#mmBtn");
    await p.waitForFunction(() => document.querySelectorAll("#mmGrid .mmcard").length >= 5, null, { timeout: 20000 });
    const models = await ev(() => H3ModelMgr.state().data.models.filter((c) => c.category !== "video").map((c) => ({ key: c.key, name: c.name })));
    const pony = models.find((c) => /pony/i.test(c.key)), jug = models.find((c) => /juggernaut/i.test(c.key));
    const box = (k) => `#mmGrid .mmcard[data-key="${k}"] .mmck input`;
    const away = async () => { const r = await ev(() => { const g = document.getElementById("mmGrid").getBoundingClientRect(); return { x: g.left > 40 ? 10 : Math.min(innerWidth - 5, g.right + 20), y: 600 }; }); await p.mouse.move(r.x, r.y); await p.waitForFunction(() => !document.querySelector("#mmHover.on"), null, { timeout: 3000 }).catch(() => {}); };   // the description card shown on hover lies over the next card
    check("every model card has a ☑ box (unticked to start)", await ev(() => [...document.querySelectorAll("#mmGrid .mmcard")].every((c) => { const i = c.querySelector(".mmck input"); return i && !i.checked; })));
    await p.click(box(pony.key)); await p.waitForTimeout(200);
    const s1 = await ev(([a]) => ({ model: H3ModelMgr.state().sel.model, on: [...document.querySelectorAll("#mmGrid .mmck input:checked")].map((i) => i.closest(".mmcard").dataset.key) }), [pony.key]);
    check("☑ Pony: it is THE model, its box ticked, its card lit", s1.model === pony.key && s1.on.join() === pony.key, s1);
    await away(); await p.click(box(jug.key)); await p.waitForTimeout(200);
    const s2 = await ev(() => ({ model: H3ModelMgr.state().sel.model, on: [...document.querySelectorAll("#mmGrid .mmck input:checked")].map((i) => i.closest(".mmcard").dataset.key), sel: [...document.querySelectorAll("#mmGrid .mmcard.sel")].length }));
    check("☑ Juggernaut: Pony unticked, Juggernaut the only one ticked", s2.model === jug.key && s2.on.join() === jug.key && s2.sel === 1, s2);
    await p.click('.mmgr [data-mmtab="loras"]'); await p.waitForTimeout(300);
    const lk = await ev(() => [...document.querySelectorAll("#mmGrid .mmcard")].map((c) => c.dataset.key));
    for (const k of lk.slice(0, 4)) { await away(); await p.click(box(k)); await p.waitForTimeout(150); }
    const s3 = await ev(() => ({ n: H3ModelMgr.state().sel.loras.length, on: document.querySelectorAll("#mmGrid .mmck input:checked").length, lab: document.getElementById("mmSel").textContent }));
    check("LoRAs: 4 ticked - 4 in the pick (LoRAs 4/4), the model kept", lk.length === 5 && s3.n === 4 && s3.on === 4 && /LoRAs 4\/4/.test(s3.lab) && (await ev(() => H3ModelMgr.state().sel.model)) === jug.key, { lk, s3 });
    await away(); await p.click(box(lk[4])); await p.waitForTimeout(250);
    const s4 = await ev((k) => ({ n: H3ModelMgr.state().sel.loras.length, ticked: document.querySelector(`#mmGrid .mmcard[data-key="${k}"] .mmck input`).checked, msg: document.getElementById("mmMsg").textContent }), lk[4]);
    check("…a 5th: refused with a word, its box not ticked", s4.n === 4 && !s4.ticked && /Up to 4 LoRAs - untick one first/.test(s4.msg), s4);
    // ☑ Override
    await away(); await p.check("#mmOverride"); await p.waitForTimeout(900);
    const lpath = await ev(() => H3ModelMgr.state().sel.loras.map((l) => l.path));
    const on = await ev(() => ({ ovr: document.getElementById("ovrStyle").checked, ck: document.getElementById("imgCkpt").value, tl: tempLoras("image").map((l) => l.path), um: document.getElementById("useImgModel").checked, ul: document.getElementById("useImgLoras").checked }));
    const use1 = await api("/api/basic-use");
    check("☑ Override: Basic Settings - Override style on, Juggernaut the checkpoint, the 4 LoRAs as temporary LoRAs, ☑ Use model + ☑ Use temporary LoRAs ticked (and saved)",
      on.ovr && on.ck === jug.name && lpath.every((x) => on.tl.includes(x)) && on.um && on.ul && use1.image_model === true && use1.image_loras === true, { on, lpath, use1 });
    // Basic Settings changed by hand -> the cards follow
    await ev((nm) => { const s = document.querySelector("#imgCkptCombo .cmfile"); if (![...s.options].some((o) => o.value === nm)) s.insertAdjacentHTML("beforeend", `<option value="${nm}">${nm}</option>`); s.value = nm; document.getElementById("imgCkpt").value = nm; s.dispatchEvent(new Event("change", { bubbles: true })); }, pony.name);
    await p.waitForTimeout(800);
    await p.click('.mmgr [data-mmtab="models"]'); await p.waitForTimeout(300);
    const s5 = await ev(() => ({ model: H3ModelMgr.state().sel.model, on: [...document.querySelectorAll("#mmGrid .mmck input:checked")].map((i) => i.closest(".mmcard").dataset.key) }));
    check("Basic Settings' checkpoint picked by hand (Pony): the model manager's pick + tick follow it", s5.model === pony.key && s5.on.join() === pony.key, s5);
    await ev((pth) => { const row = [...document.querySelectorAll("#tliRows .lorarow")].find((r) => { const t = r.querySelector("input[type=text], input:not([type])"); return t && t.value === pth; }); const sw = row.querySelector(".lon"); sw.click(); }, lpath[0]);
    await p.waitForTimeout(800);
    const s6 = await ev(() => H3ModelMgr.state().sel.loras.map((l) => l.path));
    check("a temporary LoRA switched off in Basic Settings: it leaves the pick (3 left)", s6.length === 3 && !s6.includes(lpath[0]), { s6, gone: lpath[0] });
    // Override off: put back
    await away(); await p.uncheck("#mmOverride"); await p.waitForTimeout(900);
    const off = await ev(() => ({ ovr: document.getElementById("ovrStyle").checked, ck: document.getElementById("imgCkpt").value, um: document.getElementById("useImgModel").checked, ul: document.getElementById("useImgLoras").checked }));
    const use2 = await api("/api/basic-use");
    check("☐ Override: the checkpoint and ☐ Use model / ☐ Use temporary LoRAs put back", off.ck === ck0 && !off.um && !off.ul && use2.image_model === false && use2.image_loras === false, { off, ck0, use2 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    try { await ev((t) => { try { localStorage.removeItem("h3mm.sel.v1"); } catch (e) { /* */ } if (t && typeof mountTempLoras === "function") { mountTempLoras("image", "tliRows", t); saveTempLoras("image"); } }, tl0); await p.waitForTimeout(600); } catch { /* closed */ }
    try { await api("/api/config", { engine: { comfy: { dir: keep.comfyDir } } }); } catch { /* fine */ }
    try { await api("/api/basic-use", use0); } catch { /* fine */ }
    await b.close();
    try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
