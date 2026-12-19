#!/usr/bin/env node
/* bitGen Studio 3.460.0 against the RUNNING app (+ a real browser): Tim's image editor queue - "Save the traced .svg into the project; a
 * 'Trace to SVG' right-click on Assets / Gallery pictures" (static/tracesvgmenu.js, ext/imageeditdock/pctrace.js, lib/dtpStore.js unique).
 *   - right-click a Gallery picture ▸ ✒ Trace to SVG… = the picture opens in the image editor, Trace on Detailed
 *   - Trace + save .svg = the .svg kept in the project's dtp folder (Gallery ▸ Documents lists it, an SVG icon), nothing downloaded;
 *     a second trace of the same picture = a name of its own, never over the first
 *   - right-click an Assets picture: ✒ Trace to SVG… in its menu (with Move / Delete …) - the same
 * The pictures are made here (outputs/ and the project's images folder) and removed at the end. Screenshot /tmp/tracemenu460.png */
"use strict";
const path = require("path"), fs = require("fs");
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
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const core = require(path.join(__dirname, "..", "lib", "core.js"));
  let cur = "default"; try { cur = (await (await fetch(URL_ + "api/projects")).json()).current || "default"; } catch (e) { /* default */ }
  const T = "tr460_" + process.pid, made = [];
  const pic = (f, col) => { fs.mkdirSync(path.dirname(f), { recursive: true }); execSync(`ffmpeg -y -v error -f lavfi -i "color=c=white:s=320x200,drawbox=x=60:y=50:w=200:h=100:color=${col}:t=fill" -frames:v 1 "${f}"`); made.push(f); };
  pic(path.join(core.projDir(cur), "output", T + "_gal.png"), "0x2050e0");   // the Gallery shows the project's output folder
  pic(path.join(core.projDir(cur), "images", T + "_asset.png"), "0xe05020");
  const dtp = path.join(core.projDir(cur), "dtp");
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => { errs.push("native dialog: " + d.message()); d.dismiss().catch(() => {}); });
  let downloads = 0; p.on("download", () => { downloads++; });
  const ev = (f, a) => p.evaluate(f, a);
  const traceAndSave = async () => {
    await p.waitForSelector("#pcTraceDlg", { timeout: 15000 });
    const dlg = await ev(() => ({ mode: document.getElementById("trMode").value, go: document.getElementById("trGo").textContent }));
    const before = await ev(() => (window.imageEditorInstance.E.trace.lastSaved || {}).name || "");
    await ev(() => { const $ = (i) => document.getElementById(i); $("trLevels").value = "96"; $("trGo").click(); });
    await p.waitForFunction((was) => { const s = window.imageEditorInstance.E.trace.lastSaved; return s && s.name !== was; }, before, { timeout: 120000 }).catch(() => {});
    const saved = await ev(() => window.imageEditorInstance.E.trace.lastSaved);
    if (saved && saved.name) made.push(path.join(dtp, saved.name));
    return { dlg, saved, doc: await ev(() => window.imageEditorInstance.E.S.name) };
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3TraceSvg && window.AssetGroups, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { document.querySelectorAll(".secfloat").forEach((e) => { e.style.display = "none"; });
      for (const id of ["rdock", "assetsdock"]) { const d = document.getElementById(id); if (d && d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone(id, Object.keys(window.H3GoneDocks || {}).find((k) => window.H3GoneDocks[k] === id)); if (d && d.classList.contains("collapsed")) toggleCollapse(id); } });
    // ---- the Gallery
    await p.locator('.gtabs button[data-gtab="images"]').click().catch(() => {});
    await ev(() => { document.getElementById("gallery").dataset.gtab = ""; refreshGallery(); });
    const gal = p.locator(`#gallery .thumb[data-name="${T}_gal.png"]`);
    await gal.waitFor({ timeout: 10000 });
    await gal.scrollIntoViewIfNeeded(); await gal.click({ button: "right" });
    const gm = await ev(() => [...document.querySelectorAll(".agmenu.trmenu button")].map((x) => x.textContent));
    check("Gallery: a right-click on a picture = a menu with ✒ Trace to SVG…", gm.join() === "✒ Trace to SVG…", gm);
    await p.locator(".agmenu.trmenu button", { hasText: "Trace to SVG" }).click();
    const r1 = await traceAndSave();
    check("…it opens the picture in the image editor and Trace on Detailed (\"Trace + save .svg\")", r1.doc === T + "_gal.png" && r1.dlg.mode === "detailed" && r1.dlg.go === "Trace + save .svg", r1);
    const L1 = (await (await fetch(URL_ + "api/documents")).json()).files;
    check("Trace + save .svg keeps the .svg in the PROJECT (its dtp folder) - Gallery ▸ Documents lists it as an SVG; nothing downloaded",
      r1.saved && r1.saved.name === T + "_gal traced.svg" && fs.existsSync(path.join(dtp, r1.saved.name)) && /<svg[\s>]/.test(fs.readFileSync(path.join(dtp, r1.saved.name), "utf8")) && L1.some((f) => f.folder === "dtp" && f.name === r1.saved.name && f.kind === "vector") && downloads === 0, { r1, downloads });
    await ev(() => window.imageEditorInstance.E.trace.dialog({ mode: "detailed" }));
    const r2 = await traceAndSave();
    check("…traced again: a name of its own (never over the first)", r2.saved && r2.saved.name === T + "_gal traced (2).svg" && fs.existsSync(path.join(dtp, r1.saved.name)), r2.saved);
    // ---- Assets
    await ev(() => { if (typeof refreshAssets === "function") refreshAssets(); });
    await p.locator('#assettabs button[data-atab="images"]').click().catch(() => {});
    const as = p.locator(`#assetsdock [data-agname="${T}_asset.png"]`);
    await as.waitFor({ timeout: 10000 });
    await as.scrollIntoViewIfNeeded(); await as.click({ button: "right" });
    const am = await ev(() => [...document.querySelectorAll(".agmenu button")].map((x) => x.textContent));
    check("Assets: a picture's right-click menu has ✒ Trace to SVG… (beside Move / Delete …)", am.includes("✒ Trace to SVG…") && am.some((t) => /Delete/.test(t)), am);
    await p.locator(".agmenu button", { hasText: "Trace to SVG" }).click();
    const r3 = await traceAndSave();
    check("…it opens that picture and its .svg is kept in the project too", r3.doc === T + "_asset.png" && r3.saved && r3.saved.name === T + "_asset traced.svg" && fs.existsSync(path.join(dtp, r3.saved.name)), r3);
    await p.screenshot({ path: "/tmp/tracemenu460.png" });
    check("no page errors, no native dialogs", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
