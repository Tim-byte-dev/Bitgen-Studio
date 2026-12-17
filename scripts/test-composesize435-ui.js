#!/usr/bin/env node
/* bitGen Studio 3.435.0 against the RUNNING app (+ a real browser): COMPOSE AT YOUR SIZE. Tim (17 Dec, verbatim): "when i want to compose
 * an image in 16:9 and use 9:16 reference images it defaults to 9:16 and i don't get the edit i want".
 *   A 9:16 picture put in the reference images the way you do it (the tray's ＋ -> bitGen's Open dialog), the Ideogram 4.6 edit style
 *   picked, Basic Settings ▸ ☑ Override style, Size 1536, Aspect 16:9, Generate: the REAL /api/genimage makes a job that composes at
 *   1536 x 864 with the picture as a reference (compose_size, the note says so); Aspect 9:16 = the picture's own shape = the edit as
 *   before. No ComfyUI here: its start / preflight / the models check are stood in; the jobs are cancelled at once. */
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
const PNG = (w, h) => { const zlib = require("zlib"); const crc = (b) => { let c, t = [], r = 0xffffffff; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } for (const x of b) r = t[(r ^ x) & 0xff] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const ch = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; const raw = Buffer.alloc((w * 3 + 1) * h, 160);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ch("IHDR", ih), ch("IDAT", zlib.deflateSync(raw)), ch("IEND", Buffer.alloc(0))]); };
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const os = require("os"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ui435-"));
  fs.writeFileSync(path.join(tmp, "tall_couple_435.png"), PNG(144, 256));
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
    // the picture into the reference images: the tray's ＋, bitGen's Open dialog
    await ev(() => { const a = [...document.querySelectorAll("#tray .slot")].find((x) => /＋|\+/.test(x.textContent)) || document.querySelector("#tray .slot.add, #tray [title*='Add']"); a.click(); });
    await p.waitForSelector(".fdlg .fd-main", { state: "visible", timeout: 15000 });
    await ev(() => document.querySelector(".fdlg .fd-addr").dispatchEvent(new MouseEvent("click")));
    await p.fill(".fdlg .fd-addrin", tmp); await p.press(".fdlg .fd-addrin", "Enter");
    await p.waitForFunction(() => /tall_couple_435/.test((document.querySelector(".fdlg .fd-main") || {}).textContent || ""), null, { timeout: 15000 });
    await p.click('.fdlg .fd-main [data-i="0"]'); await p.click(".fdlg .fd-ok");
    await p.waitForFunction(() => refs.some((x) => x.file && x.file.name === "tall_couple_435.png"), null, { timeout: 10000 });
    check("your 9:16 picture is in the reference images (the tray's ＋ and bitGen's Open dialog)", true);
    // Image mode, the Ideogram 4.6 edit style, Basic Settings: ☑ Override style, 1536, 16:9 - picked as you pick them
    await ev(() => { const sel = document.getElementById("genModeSel"); sel.value = "image"; sel.dispatchEvent(new Event("change")); });
    const sid = await ev(() => (styleList.find((s) => s.name === "Ideogram 4.6 edit") || {}).id || "");
    check("the Ideogram 4.6 edit style is in the list", !!sid, sid);
    await p.selectOption("#styleSel", sid);
    // Basic Settings: the S key (not typing, the pointer off the editor / timeline), then its 🖼 Image tab
    await ev(() => document.activeElement && document.activeElement.blur()); await p.mouse.move(5, 5);
    if (!(await ev(() => !!document.getElementById("imgRes").offsetParent))) await p.keyboard.press("s");
    await p.waitForTimeout(400);

    const vis = await ev(() => ({ res: !!document.getElementById("imgRes").offsetParent, ovr: !!document.getElementById("ovrStyle").offsetParent }));
    check("Basic Settings shows the image Size / Aspect and ☑ Override style", vis.res && vis.ovr, vis);
    if (!(await p.isChecked("#ovrStyle"))) await p.click("#ovrStyle");
    await p.selectOption("#imgRes", "1536"); await p.selectOption("#imgAr", "16:9");
    check("Basic Settings reads 1536 × 864", /1536×864/.test(await p.textContent("#imgWh")), await p.textContent("#imgWh"));
    const press = async () => {
      const resp = p.waitForResponse((r) => /\/api\/genimage$/.test(r.url()) && r.request().method() === "POST", { timeout: 60000 });
      await ev(() => { window.__ecr = ensureComfyReady; window.__cpf = comfyPreflight; ensureComfyReady = async () => true; comfyPreflight = async () => null;
        if (window.H3ModelsFound) { window.__mf = H3ModelsFound.ensure; H3ModelsFound.ensure = async () => true; }
        startImageJob("the two of them walking on a beach at sunset, wide shot").catch(() => null).finally(() => { ensureComfyReady = window.__ecr; comfyPreflight = window.__cpf; if (window.__mf) H3ModelsFound.ensure = window.__mf; }); });
      const r = await resp, j = await r.json().catch(() => ({}));
      const id = j.id || (j.jobs && j.jobs[0] && (j.jobs[0].id || j.jobs[0])) || "";
      if (id) { jobs.push(id); await ev((x) => fetch("/api/jobs/" + encodeURIComponent(x) + "/cancel", { method: "POST" }), id); }
      const job = id ? await ev(async (x) => (await fetch("/api/jobs/" + encodeURIComponent(x))).json(), id) : {};
      return { body: JSON.parse(r.request().postData() || "{}"), job, j };
    };
    const one = await press(), pr = (one.job && one.job.params) || {};
    check("Generate (16:9): the request carries 1536 x 864 and your picture", one.body.width === 1536 && one.body.height === 864 && (one.body.images || []).some((x) => /tall_couple_435|\.png$/.test(x)), one.body);
    check("…the job composes at 1536 x 864 with the picture as a reference (compose_size) - not in the picture's 9:16",
      pr.compose_size === true && pr.width === 1536 && pr.height === 864 && /composed at 1536×864 \(16:9\) - the reference pictures \(picture 1 is 9:16\) are used whole, not cropped/.test(pr.workflow_note || ""), [one.j, pr.compose_size, pr.workflow_note]);
    await p.selectOption("#imgAr", "9:16");
    const two = await press(), pr2 = (two.job && two.job.params) || {};
    check("Aspect 9:16 (the picture's own shape): the edit as before - no compose", two.body.width === 864 && two.body.height === 1536 && !pr2.compose_size && (two.job.params || null) !== null, [two.body.width, two.body.height, pr2.compose_size]);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  // the reference tray keeps its pictures between visits: take this test's copies out again (images, Assets, reference, asset_links)
  const PD = path.join(ROOT, "projects", "default"), MINE = /^tall_couple_435/;
  for (const d of ["images", "Assets", path.join("reference", "images")]) { try { for (const f of fs.readdirSync(path.join(PD, d))) if (MINE.test(f)) fs.rmSync(path.join(PD, d, f), { force: true }); } catch (e) { /* none */ } }
  try { const al = path.join(PD, "asset_links.json"), j = JSON.parse(fs.readFileSync(al, "utf8")); for (const [k, v] of Object.entries(j)) if (MINE.test(k.replace(/^p:/, "")) || MINE.test(String(v))) delete j[k]; fs.writeFileSync(al, JSON.stringify(j, null, 1)); } catch (e) { /* none */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
