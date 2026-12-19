#!/usr/bin/env node
/* bitGen Studio 3.465.0 against the RUNNING app (+ a real browser): ⚠ A STYLE THAT DROPS REFERENCE PICTURES SAYS SO ON THE QUEUE ROW.
 * Tim (19 Dec): "the wardrobe still doesn't add to refs, i am using krea2" - offered then and picked: a Queue warning when a style drops
 * reference pictures.
 *   Three pictures put in the reference images the way you do it (the tray's ＋ -> bitGen's Open dialog), Image mode, the Krea 2 Turbo style,
 *   the 🖼 Generate Image button: the Queue card says "⚠ Krea 2 Turbo takes no reference pictures - 3 left out" while it runs and after.
 *   FLUX 3 Klein edit (4 slots): no warning. And a character's shot with its own 🎨 style (FLUX 3 Klein edit) while the docker is on Krea 2:
 *   its pictures ARE sent (they were left out before sending) and no warning.
 * No ComfyUI here: its start / preflight / the models check are stood in; the jobs are cancelled at once. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a3c10000000049454e44ae426082", "hex");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const NAME = "RefDrop465ui Ava " + process.pid;
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const os = require("os"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui465-"));
  for (const n of ["refdrop465_a.png", "refdrop465_b.png", "refdrop465_c.png"]) fs.writeFileSync(path.join(tmp, n), PNG);
  const C = require(path.join(ROOT, "lib", "characters.js")), CM = require(path.join(ROOT, "lib", "characterModel.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const jobs = [];
  try {
    await p.route("**/api/comfy/status", (r) => r.abort());
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && typeof startImageJob === "function" && typeof styleList !== "undefined" && styleList.length, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    // the three pictures into the reference images: the tray's ＋, bitGen's Open dialog (all three picked)
    await ev(() => { const a = [...document.querySelectorAll("#tray .slot")].find((x) => /＋|\+/.test(x.textContent)) || document.querySelector("#tray .slot.add, #tray [title*='Add']"); a.click(); });
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => /refdrop465_c/.test((document.querySelector(".fdlg .fd-main") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click('.fdlg .fd-main [data-i="2"]', { modifiers: ["Shift"] }); await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => refs.filter((x) => x.file && /^refdrop465_/.test(x.file.name)).length === 3, null, { timeout: 10000 });
    check("three pictures in the reference images (the tray's ＋ and bitGen's Open dialog)", true);
    await ev(() => { const sel = document.getElementById("genModeSel"); sel.value = "image"; sel.dispatchEvent(new Event("change")); });
    const ids = await ev(() => ({ krea: (styleList.find((s) => s.name === "Krea 2 Turbo") || {}).id || "", edit: (styleList.find((s) => s.name === "FLUX 3 Klein edit") || {}).id || "" }));
    check("the Krea 2 Turbo and FLUX 3 Klein edit styles are in the list", !!(ids.krea && ids.edit), ids);
    // 🖼 Generate Image, as you press it - ComfyUI's start, preflight and the models check stood in (no ComfyUI here)
    const stub = () => ev(() => { window.__ecr = ensureComfyReady; window.__cpf = comfyPreflight; ensureComfyReady = async () => true; comfyPreflight = async () => null;
      if (window.H3ModelsFound) { window.__mf = H3ModelsFound.ensure; H3ModelsFound.ensure = async () => true; } });
    const unstub = () => ev(() => { ensureComfyReady = window.__ecr; comfyPreflight = window.__cpf; if (window.__mf) H3ModelsFound.ensure = window.__mf; });
    const pressGo = async (prompt, extra, arg) => {
      await p.fill("#prompt", prompt);
      const resp = p.waitForResponse((r) => /\/api\/genimage$/.test(r.url()) && r.request().method() === "POST", { timeout: 60000 });
      await stub();
      if (extra) await ev(extra, arg); else await p.click("#goImg");
      const r = await resp, j = await r.json().catch(() => ({}));
      const id = j.id || "";
      if (id) jobs.push(id);
      return { body: JSON.parse(r.request().postData() || "{}"), id, j };
    };
    await p.selectOption("#styleSel", ids.krea);
    const one = await pressGo("a woman in a red dress on a lounge, Krea 465");
    check("Krea 2 Turbo: the request says 3 pictures were in the dock and sends none (the style has no slots)", one.body.refs_offered === 3 && !(one.body.images || []).length, { offered: one.body.refs_offered, images: one.body.images });
    await p.waitForFunction(() => /Krea 2 Turbo takes no reference pictures - 3 left out/.test((document.querySelector("#genq") || {}).textContent || ""), null, { timeout: 20000 }).catch(() => null);
    const card = await ev(() => { const w = document.querySelector("#genq .gqwarn"); return w ? w.textContent : ""; });
    check("the Queue card says \"⚠ Krea 2 Turbo takes no reference pictures - 3 left out\"", /^⚠ Krea 2 Turbo takes no reference pictures - 3 left out/.test(card), card);
    if (one.id) await ev((x) => fetch("/api/jobs/" + encodeURIComponent(x) + "/cancel", { method: "POST" }), one.id);
    await unstub();
    await p.waitForTimeout(2500);
    await ev(() => { const t = document.querySelector('.qtab[data-qtab="done"]'); if (t) t.click(); });
    await p.waitForFunction(() => [...document.querySelectorAll("#genq .gqwarn, #jobs .gqwarn")].some((w) => /3 left out/.test(w.textContent)), null, { timeout: 15000 }).catch(() => null);
    const done = await ev(() => [...document.querySelectorAll("#genq .gqwarn, #jobs .gqwarn")].map((w) => w.textContent));
    check("…still said on the Done tab once it is over", done.some((t) => /Krea 2 Turbo takes no reference pictures - 3 left out/.test(t)), done);
    await ev(() => { const t = document.querySelector('.qtab[data-qtab="pending"]'); if (t) t.click(); });
    await p.waitForTimeout(800);
    // FLUX 3 Klein edit (4 slots): the three go, no warning
    await p.selectOption("#styleSel", ids.edit);
    const two = await pressGo("a woman in a red dress on a lounge, Klein 465");
    const job2 = two.id ? await ev(async (x) => (await fetch("/api/jobs/" + encodeURIComponent(x))).json(), two.id) : {};
    check("FLUX 3 Klein edit: the three pictures are sent and nothing is left out", (two.body.images || []).length === 3 && job2.params && !job2.params.ref_warning, { images: two.body.images, w: job2.params && job2.params.ref_warning });
    if (two.id) await ev((x) => fetch("/api/jobs/" + encodeURIComponent(x) + "/cancel", { method: "POST" }), two.id);
    await unstub();
    await p.waitForTimeout(2500);
    // a character's shot with its own 🎨 picture style while the docker is on Krea 2 (a 🤳 hands Generate its name - window.H3GenNow)
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "stand-in.gguf" }));
    CM.save(M.mindDir(NAME), { image_style: ids.edit });
    await p.selectOption("#styleSel", ids.krea);
    const charShot = (tag) => pressGo("a selfie of her in the red dress, 465 " + tag, (nm) => { window.H3GenNow = { character: nm }; startImageJob().catch(() => null).finally(() => { window.H3GenNow = null; }); }, NAME);
    const jobOf = async (id) => (id ? await ev(async (x) => (await fetch("/api/jobs/" + encodeURIComponent(x))).json(), id) : {});
    // Basic Settings: the S key (not typing, the pointer off the editor / timeline) - its ☑ Override style, as you tick it
    const openBasic = async () => { await ev(() => document.activeElement && document.activeElement.blur()); await p.mouse.move(5, 5);
      if (!(await ev(() => !!(document.getElementById("ovrStyle") || {}).offsetParent))) await p.keyboard.press("s"); await p.waitForTimeout(400); };
    await openBasic();
    // the ☰ menu docker can float over Basic Settings in this window size: a click where nothing covers the box, else the click sent to it
    const tick = async () => { await p.locator("#ovrStyle").scrollIntoViewIfNeeded();
      try { await p.click("#ovrStyle", { timeout: 3000 }); } catch (e) { await p.locator("#ovrStyle").dispatchEvent("click"); } };
    const ovrWas = await p.isChecked("#ovrStyle");
    if (!ovrWas) await tick();
    const three = await charShot("ovr");
    const job3 = await jobOf(three.id);
    check("Override on (☑ Use model): the docker's Krea 2 decides - no pictures sent, and the Queue's warning says Override put the character's own style aside",
      three.body.basic_override === true && !(three.body.images || []).length && job3.params && job3.params.style_id === ids.krea && /Override with ☑ Use model is on, so the character's own 🎨 picture style is not used/.test(job3.params.ref_warning || ""),
      { ovr: three.body.basic_override, images: three.body.images, st: job3.params && job3.params.style_id, w: job3.params && job3.params.ref_warning });
    if (three.id) await ev((x) => fetch("/api/jobs/" + encodeURIComponent(x) + "/cancel", { method: "POST" }), three.id);
    await unstub(); await p.waitForTimeout(2500);
    await openBasic(); await tick();   // Override off
    const four = await charShot("own");
    check("Override off: a character with its own style (FLUX 3 Klein edit), the docker on Krea 2 - its pictures ARE sent", (four.body.images || []).length === 3 && four.body.character === NAME && four.body.basic_override !== true, { images: four.body.images, character: four.body.character, ovr: four.body.basic_override });
    const job4 = await jobOf(four.id);
    check("…it renders with its style and nothing is left out", job4.params && job4.params.style_id === ids.edit && (job4.params.images || []).length === 3 && !job4.params.ref_warning, job4.params && { st: job4.params.style_id, n: (job4.params.images || []).length, w: job4.params.ref_warning });
    if (four.id) await ev((x) => fetch("/api/jobs/" + encodeURIComponent(x) + "/cancel", { method: "POST" }), four.id);
    await unstub(); await p.waitForTimeout(1500);
    await openBasic(); if ((await p.isChecked("#ovrStyle")) !== ovrWas) await tick();   // as it was
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const id of jobs) { try { await ev((x) => fetch("/api/jobs/" + encodeURIComponent(x) + "/cancel", { method: "POST" }), id); } catch (e) { /* gone */ } }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  try { C.remove(NAME); } catch (e) { /* gone */ }
  // the reference tray keeps its pictures between visits: take this test's copies out again (images, Assets, reference, asset_links)
  const PD = path.join(ROOT, "projects", "default"), MINE = /^refdrop465_/;
  for (const d of ["images", "Assets", path.join("reference", "images")]) { try { for (const f of fs.readdirSync(path.join(PD, d))) if (MINE.test(f)) fs.rmSync(path.join(PD, d, f), { force: true }); } catch (e) { /* none */ } }
  try { const al = path.join(PD, "asset_links.json"), j = JSON.parse(fs.readFileSync(al, "utf8")); for (const [k, v] of Object.entries(j)) if (MINE.test(k.replace(/^p:/, "")) || MINE.test(String(v))) delete j[k]; fs.writeFileSync(al, JSON.stringify(j, null, 1)); } catch (e) { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
