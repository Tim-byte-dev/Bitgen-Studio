#!/usr/bin/env node
/* bitGen Studio 3.57.0 against the RUNNING app (+ a real browser): 📷 CAMERA RAW - a real DNG (scripts/test-rawdevelop.py
 * --dng makes it: a grey patch shot under a green-warm light, a red patch, a blown-out patch) through File ▸ Open: the
 * dialog, the developed preview, white balance (As shot / a named light / 🎯 a grey picked in the preview), exposure,
 * Open (the document, its profile from the working space), Place as Layer, Cancel (the temp copy gone), a file LibRaw
 * cannot read, a RAW dropped on the picture, and the Download / Cancel box when the add-on is missing.
 * The app must run with 📷 RAW files installed (Settings ▸ Add-ons) or RAW_PY = a Python with rawpy - else it SAYS so
 * and fails. No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const grey = (c, t) => c && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= (t || 6);
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rawui-")), dngPath = path.join(tmp, "t.dng");
  execFileSync(process.env.PYTHON || "python3", [path.join(__dirname, "test-rawdevelop.py"), "--dng", dngPath]);
  const dng = { name: "IMG_RAW.dng", mimeType: "image/x-adobe-dng", buffer: fs.readFileSync(dngPath) };
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.raw, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => { localStorage.removeItem("h3.ie.raw.last"); localStorage.setItem("h3.ie.color.settings", JSON.stringify({ working: "srgb", onOpen: "convert", embed: true })); });
    const st = await (await p.request.get(URL_ + "api/imageedit/raw/status")).json();
    check("📷 RAW files is installed in the running app (Settings ▸ Add-ons, or RAW_PY) - the legs below need LibRaw", st.installed === true, st);
    const acc = await ev(() => document.getElementById("ieFile").accept);
    check("File ▸ Open's chooser offers RAW files (.cr3 .nef .arw .dng …) and still .jxl / .bgi / pictures", /\.cr3/.test(acc) && /\.nef/.test(acc) && /\.dng/.test(acc) && /\.jxl/.test(acc) && /\.bgi/.test(acc) && /image\//.test(acc), acc);
    const developed = () => p.waitForFunction(() => { const c = document.getElementById("rawCanvas"); return c && c.dataset.state === "developed"; }, null, { timeout: 30000 });
    const seqNow = () => ev(() => +(document.getElementById("rawCanvas") || { dataset: {} }).dataset.seq || 0);
    const nextPreview = async (s0) => { await p.waitForFunction((s) => +(document.getElementById("rawCanvas") || { dataset: {} }).dataset.seq > s, s0, { timeout: 30000 }); await p.waitForTimeout(100); };
    // the grey patch in the preview canvas (the left third)
    const prevAt = (fx) => ev((fx) => { const c = document.getElementById("rawCanvas"); return Array.from(c.getContext("2d").getImageData(Math.floor(c.width * fx), Math.floor(c.height / 2), 1, 1).data.slice(0, 3)); }, fx);

    /* ---- File ▸ Open a DNG */
    await p.setInputFiles("#ieFile", dng);
    await p.waitForSelector("#pcRawDlg", { timeout: 20000 }); await developed();
    const d0 = await ev(() => { const d = document.getElementById("pcRawDlg"); return { title: d.querySelector("b").textContent, meta: d.querySelector("#rawMeta").textContent, wb: d.querySelector("#rawWb").value, k: +d.querySelector("#rawK").value, t: +d.querySelector("#rawT").value, ok: d.querySelector("#rawOk").textContent, sp: d.querySelector("#rawSp").value }; });
    check("File ▸ Open a DNG: 📷 Camera Raw opens with its name and size; As shot, the camera's light as a temperature + tint", /IMG_RAW\.dng/.test(d0.title) && d0.meta === "96 × 64" && d0.wb === "shot" && d0.k > 8000 && d0.t > 90 && d0.ok === "Open" && d0.sp === "srgb", d0);
    const g0 = await prevAt(0.15);
    check("…the developed preview: the grey patch is grey (As shot - the camera's white balance from the RAW data)", grey(g0), g0);
    /* ---- a named light: Tungsten = a much cooler (bluer) picture */
    let s0 = await seqNow();
    await p.selectOption("#rawWb", "tungsten"); await nextPreview(s0);
    const gT = await prevAt(0.15), dT = await ev(() => ({ k: +document.getElementById("rawK").value, t: +document.getElementById("rawT").value }));
    check("White balance ▸ Tungsten: the sliders say 2850 K / 0 and the preview turns blue", dT.k === 2850 && dT.t === 0 && gT[2] > gT[0] + 60, { dT, gT });
    /* ---- 🎯 pick the grey patch */
    s0 = await seqNow();
    await p.click("#rawPick");
    const box = await (await p.$("#rawCanvas")).boundingBox();
    await p.mouse.click(box.x + box.width * 0.15, box.y + box.height * 0.5);
    await nextPreview(s0);
    const gP = await prevAt(0.15), dP = await ev(() => ({ wb: document.getElementById("rawWb").value, k: +document.getElementById("rawK").value, t: +document.getElementById("rawT").value }));
    check("🎯 Pick a grey: a click on the grey patch sets the temperature + tint from it (≈ the camera's) and it is grey again", dP.wb === "custom" && Math.abs(dP.k - d0.k) < 60 && Math.abs(dP.t - d0.t) <= 2 && grey(gP), { dP, d0, gP });
    /* ---- exposure */
    s0 = await seqNow();
    await ev(() => { const r = document.getElementById("rawEv"); r.value = "-2"; r.dispatchEvent(new Event("input")); }); await nextPreview(s0);
    const gE = await prevAt(0.15);
    check("Exposure -2 EV: the preview is darker", gE[1] < gP[1] - 40, { gE, gP });
    /* ---- Open */
    await ev(() => { const r = document.getElementById("rawEv"); r.value = "0"; r.dispatchEvent(new Event("input")); });
    s0 = await seqNow(); await nextPreview(s0);
    const pv = await prevAt(0.15);
    await p.click("#rawOk");
    await p.waitForFunction(() => !document.getElementById("pcRawDlg"), null, { timeout: 30000 }); await p.waitForTimeout(300);
    const doc1 = await ev(() => { const E = window.imageEditorInstance.E, g = E.flatten().getContext("2d");
      return { w: E.S.w, h: E.S.h, name: E.S.name, prof: E.S.profile ? E.S.profile.name : null, g: Array.from(g.getImageData(15, 32, 1, 1).data.slice(0, 3)), r: Array.from(g.getImageData(48, 32, 1, 1).data.slice(0, 3)), status: document.getElementById("ieStatus").textContent,
        last: JSON.parse(localStorage.getItem("h3.ie.raw.last") || "{}") }; });
    check("Open: a 96 × 64 document named after the file, sRGB (the working space)", doc1.w === 96 && doc1.h === 64 && /IMG_RAW/.test(doc1.name) && doc1.prof === null, doc1);
    check("…what opens is what the preview showed (the grey patch grey, its brightness the preview's - the preview's gain went with it), the red patch red",
      grey(doc1.g) && Math.abs(doc1.g[1] - pv[1]) <= 6 && doc1.r[0] > doc1.r[1] + 80, { doc: doc1.g, pv, r: doc1.r });
    check("…the settings are kept for the next RAW file", doc1.last.wb === "custom" && doc1.last.highlights === "blend", doc1.last);
    /* ---- the working space: ProPhoto -> the document is ProPhoto */
    await ev(() => localStorage.setItem("h3.ie.color.settings", JSON.stringify({ working: "prophoto", onOpen: "convert", embed: true })));
    await p.setInputFiles("#ieFile", dng); await p.waitForSelector("#pcRawDlg"); await developed();
    const sp = await ev(() => ({ sp: document.getElementById("rawSp").value, wb: document.getElementById("rawWb").value }));
    const gPro = await prevAt(0.15);
    await p.click("#rawOk"); await p.waitForFunction(() => !document.getElementById("pcRawDlg"), null, { timeout: 30000 }); await p.waitForTimeout(400);
    const doc2 = await ev(() => { const E = window.imageEditorInstance.E, v = document.getElementById("ieCanvas").getContext("2d"); return { prof: E.S.profile ? E.S.profile.name : null, badge: (document.getElementById("pcProfile") || {}).textContent || "" }; });
    check("working space ProPhoto RGB: the dialog develops into it (a custom light from before is not reused - As shot again), the preview still grey on screen", sp.sp === "prophoto" && sp.wb === "shot" && grey(gPro), { sp, gPro });
    check("…Open = a ProPhoto RGB document (the badge says so)", doc2.prof === "ProPhoto RGB" && /ProPhoto/.test(doc2.badge), doc2);
    await ev(() => localStorage.setItem("h3.ie.color.settings", JSON.stringify({ working: "srgb", onOpen: "convert", embed: true })));
    /* ---- Place as Layer */
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    await ev(() => { document.getElementById("ieFile").dataset.layer = "1"; });
    await p.setInputFiles("#ieFile", dng); await p.waitForSelector("#pcRawDlg"); await developed();
    const okL = await ev(() => document.getElementById("rawOk").textContent);
    await p.click("#rawOk"); await p.waitForFunction(() => !document.getElementById("pcRawDlg"), null, { timeout: 30000 }); await p.waitForTimeout(300);
    await ev(() => { document.getElementById("ieFile").dataset.layer = ""; });
    const n1 = await ev(() => ({ n: window.imageEditorInstance.E.S.layers.length, name: window.imageEditorInstance.E.layer().name }));
    check("File ▸ Place as Layer with a RAW file: the button says Place as Layer; one new layer named after the file", okL === "Place as Layer" && n1.n === n0 + 1 && n1.name === "IMG_RAW", { okL, n0, n1 });
    /* ---- Cancel: the temp copy is removed */
    await p.setInputFiles("#ieFile", dng); await p.waitForSelector("#pcRawDlg"); await developed();
    const id = await ev(() => window.imageEditorInstance.E.raw.state().id);
    await p.click("#rawX"); await p.waitForTimeout(500);
    const gone = await p.request.post(URL_ + "api/imageedit/raw/develop", { data: { id, opts: {} } });
    check("Cancel: the dialog goes and the server's copy of the RAW file with it (developing it now = 404)", !(await p.$("#pcRawDlg")) && gone.status() === 404, gone.status());
    /* ---- a file LibRaw cannot read */
    await p.setInputFiles("#ieFile", { name: "broken.nef", mimeType: "application/octet-stream", buffer: Buffer.from("this is not a raw file ".repeat(20)) });
    await p.waitForFunction(() => /LibRaw could not read broken\.nef/.test(document.getElementById("ieStatus").textContent), null, { timeout: 20000 }).catch(() => {});
    const bad = await ev(() => ({ dlg: !!document.getElementById("pcRawDlg"), status: document.getElementById("ieStatus").textContent }));
    check("a .nef LibRaw cannot read: no dialog, the status line says why", !bad.dlg && /LibRaw could not read broken\.nef/.test(bad.status), bad);
    /* ---- dropped on the picture */
    const b64 = dng.buffer.toString("base64");
    await ev((b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), dt = new DataTransfer(); dt.items.add(new File([u], "dropped.DNG"));
      window.imageEditorInstance.E.stage.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })); }, b64);
    await p.waitForSelector("#pcRawDlg", { timeout: 20000 }); await developed();
    const dr = await ev(() => document.querySelector("#pcRawDlg b").textContent);
    check("a RAW file dropped on the picture opens 📷 Camera Raw", /dropped\.DNG/.test(dr), dr);
    await ev(() => window.imageEditorInstance.E.raw.close());
    /* ---- not installed: the Download / Cancel box, Cancel = not opened */
    const ni = await ev(async (b64) => {
      const E = window.imageEditorInstance.E, realFetch = window.fetch, realEnsure = window.H3NeedInstall.ensure, asked = [];
      window.fetch = (u, o) => (/\/raw\/open/.test(String(u)) ? Promise.resolve(new Response(JSON.stringify({ ok: false, error: "📷 RAW files (rawpy / LibRaw) is not installed", need: "raw" }), { status: 409, headers: { "Content-Type": "application/json" } })) : realFetch(u, o));
      window.H3NeedInstall.ensure = (which, why) => { asked.push([which, why]); return Promise.resolve(false); };
      try {
        const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), r = await E.raw.open(new File([u], "missing.cr3"), false);
        return { r, asked, dlg: !!document.getElementById("pcRawDlg"), status: document.getElementById("ieStatus").textContent };
      } finally { window.fetch = realFetch; window.H3NeedInstall.ensure = realEnsure; }
    }, b64);
    check("add-on missing: the Download / Cancel box for \"raw\" (saying why); Cancel = nothing opened, the status says so", ni.r === null && ni.asked.length === 1 && ni.asked[0][0] === "raw" && /missing\.cr3/.test(ni.asked[0][1]) && !ni.dlg && /not installed/.test(ni.status), ni);
    const part = await ev(() => window.H3NeedInstall.status ? "ok" : "none");
    check("the \"raw\" part is known to the Download box (its status URL answers installed)", part === "ok" && (await ev(() => window.H3NeedInstall.status("raw"))) === true);
    const fm = await ev(() => JSON.stringify((window.imageEditorInstance.E.ui.MENUS.find((m) => m[0] === "File") || [0, []])[1]));
    check("File ▸ 📷 Open Camera RAW… sits after Open PSD from Project…", fm.indexOf('"file.openraw"') > fm.indexOf('"file.openpsdproj"') && fm.indexOf('"file.openpsdproj"') > 0, fm.slice(0, 300));
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
