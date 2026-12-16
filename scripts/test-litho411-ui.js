#!/usr/bin/env node
/* bitGen Studio 3.411.0 in a REAL browser: 💡 the lithophane maker in the Sketcher. Tim (verbatim): "please add a lithophane maker to
 * sketcher". The 💡 button on the Shapes strip -> the dialog; a picture through its file input (what the app's file dialog hands it);
 * the lit-from-behind preview; Shape ▸ Cylinder (the border row hidden, Ø said); ⬇ Save .stl (a binary STL download, mm); ➕ Into
 * the model (a group of faces in the Sketcher). Against the running app (H3_URL, default :8311). No Playwright = SKIP. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "litho-")), pic = path.join(tmp, "moon.png");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=white:s=320x200,drawbox=x=0:y=0:w=160:h=200:color=black:t=fill", "-frames:v", "1", pic]);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 }, acceptDownloads: true });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPLitho && window.PPPrim, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      localStorage.setItem("h3.dockmax.off", "1"); d.scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(1500);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(800);
    const tip = await ev(() => { const x = document.getElementById("ppT_litho"); return x && x.title; });
    check("💡 Lithophane maker on the Sketcher's Shapes strip", /lithophane/i.test(tip || ""), tip);
    await p.click("#ppT_litho"); await p.waitForSelector("#liDlg[open]", { timeout: 10000 });
    const d0 = await ev(() => ({ stl: document.getElementById("liStl").disabled, model: document.getElementById("liModel").disabled }));
    check("the dialog opens with no picture: ⬇ Save .stl and ➕ Into the model off", d0.stl && d0.model, d0);
    await ev(() => { window.__li = []; const o = window.H3TestEvent; window.H3TestEvent = (k, v) => { window.__li.push([k, v]); if (o) try { o(k, v); } catch (e) { /* fine */ } }; });
    await p.setInputFiles("#liInput", pic);
    await p.waitForFunction(() => !document.getElementById("liStl").disabled, null, { timeout: 10000 });
    const d1 = await ev(() => { const cv = document.getElementById("liLit"), g = cv.getContext("2d"), px = (x) => g.getImageData(x, 160, 1, 1).data[0];
      return { name: document.getElementById("liName").textContent, info: document.getElementById("liInfo").textContent, left: px(200), right: px(440), ev: window.__li.map((x) => x[0]) }; });
    check("a picture in: its name, the preview LIT FROM BEHIND (the black side dark, the white side bright), the size and triangles said",
      d1.name === "moon.png" && d1.right > d1.left + 80 && /lit from behind · 106 × 68\.5 mm/.test(d1.info) && /k triangles/.test(d1.info) && d1.ev.includes("litho_preview"), d1);
    await p.selectOption('#liDlg [data-li="shape"]', "cylinder");
    await p.waitForTimeout(200);
    const d2 = await ev(() => ({ info: document.getElementById("liInfo").textContent, border: document.querySelector("#liDlg .liborder").hidden, arc: document.querySelector("#liDlg .liarc").hidden }));
    check("Shape ▸ Cylinder (lamp shade): round - its diameter said; no border row, no arc row", /round \(Ø 31\.8 mm\)/.test(d2.info) && d2.border && d2.arc, d2);
    await p.selectOption('#liDlg [data-li="shape"]', "flat");
    const dl = p.waitForEvent("download", { timeout: 30000 });
    await p.click("#liStl");
    const f = await dl, out = path.join(tmp, f.suggestedFilename()); await f.saveAs(out);
    const buf = fs.readFileSync(out), n = buf.readUInt32LE(80);
    check("⬇ Save .stl: lithophane_moon_flat.stl, a binary STL (84 + 50 bytes a triangle), thousands of triangles", f.suggestedFilename() === "lithophane_moon_flat.stl" && buf.length === 84 + 50 * n && n > 20000 && buf.slice(0, 24).toString() === "bitGen Studio lithophane", { name: f.suggestedFilename(), n, len: buf.length });
    const f0 = await ev(() => H3PushPull.state.M.f.length);
    await p.click("#liModel");
    await p.waitForFunction((k) => H3PushPull.state.M.f.length > k + 1000, f0, { timeout: 60000 });
    const m = await ev(() => { const M = H3PushPull.state.M, gr = (M.g || []).find((x) => /Lithophane moon/.test(x.name || "")); let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; M.v.forEach((v) => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } });
      return { faces: M.f.length, group: !!gr, dlg: !!document.getElementById("liDlg"), h: Math.round((mx[2] - mn[2]) * 1000), w: Math.round((mx[0] - mn[0]) * 1000) }; });
    check("➕ Into the model: the dialog closes, a group \"Lithophane moon\" of faces in the Sketcher, standing up 106 mm wide × 68.5 mm high (with its border)", m.group && !m.dlg && m.faces > f0 + 1000 && Math.abs(m.w - 106) <= 1 && Math.abs(m.h - 68.5) <= 1, m);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the browser run finished", false, String(e && e.stack || e).slice(0, 900)); }
  finally {
    await b.close();
    try { if (ds0) fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
