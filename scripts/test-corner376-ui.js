#!/usr/bin/env node
/* bitGen Studio 3.376.0 against the RUNNING app: ◎ LIVE CORNERS - real drags on a rectangle's corner widgets. Tim (14 Dec, an
 * Illustrator card): round = click & drag, inverted round = Alt + click & drag, chamfer = Alt + double-click & drag. A 300 x 200 red
 * rectangle; with the Move tool: drag the top-left ◎ in = round (the rectangle becomes a path, one undo step); Alt + drag the top-right =
 * inverted; Alt + double-click + drag the bottom-right = chamfer; Shift + drag = every corner; Ctrl+Z steps back; with the Pen tool a
 * press on a ◎ does not start a pen path. Screenshot /tmp/corner376.png */
"use strict";
const path = require("path"), zlib = require("zlib");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
/** a PNG: white, a gold band over the middle (what an edit model gives back for "gold bars") */
function png(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * (w * 3 + 1) + 1 + x * 3, gold = x > w * 0.05 && x < w * 0.95 && y > h * 0.2 && y < h * 0.8;
    raw[o] = gold ? 212 : 255; raw[o + 1] = gold ? 175 : 255; raw[o + 2] = gold ? 55 : 255;
  }
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function parse(buf) {
  const out = { fields: {}, files: {} }, s = buf.toString("latin1"), bound = s.slice(0, s.indexOf("\r\n"));
  for (const part of s.split(bound).slice(1, -1)) {
    const i = part.indexOf("\r\n\r\n"), head = part.slice(0, i), data = part.slice(i + 4, -2), m = /name="([^"]+)"(?:; filename="([^"]*)")?/.exec(head);
    if (!m) continue; if (m[2] != null) out.files[m[1]] = Buffer.from(data, "latin1"); else out.fields[m[1]] = data;
  }
  return out;
}
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.liveCorner, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "corners.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Box", 600, 400, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "rect", x: 150, y: 100, w: 300, h: 200, fill: "#d00000", fillOn: true, strokeOn: false, radius: 0 });
      D.rasterize(L); E.addLayer(L, "shape", false); E.renderLayersPanel(); E.setTool("move");
    });
    await p.waitForTimeout(300);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const W = () => ev(() => { const E = window.imageEditorInstance.E, PC = window.PCLiveCorner, z = E.S.zoom || 1; return E.liveCorner.corners().map((c) => ({ C: c.C, w: PC.widgetAt(c, c.r, 12 / z), b: c.b, rec: c.rec, r: c.r, kind: c.kind })); });
    const shape = () => ev(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.name === "Box"), s = L.shape; return { kind: s.kind, n: s.kind === "path" ? s.path.subs[0].pts.length : 4, crs: s.kind === "path" ? s.path.subs[0].pts.filter((a) => a.cr).map((a) => a.cr.kind + ":" + Math.round(a.cr.r)) : [], undo: window.imageEditorInstance.E.S.undo.length, fill: s.fill }; });
    let w = await W();
    check("a rectangle with the Move tool: four ◎ widgets, one inside each corner", w.length === 4 && w.every((x) => x.w[0] > 150 && x.w[0] < 450 && x.w[1] > 100 && x.w[1] < 300), w);
    const dragW = async (k, dx, dy, mods) => { const c = w[k]; const a = await T(c.w[0], c.w[1]), e2 = await T(c.w[0] + dx, c.w[1] + dy);
      for (const m of mods || []) await p.keyboard.down(m);
      await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move((a[0] + e2[0]) / 2, (a[1] + e2[1]) / 2); await p.mouse.move(e2[0], e2[1]); await p.mouse.up();
      for (const m of (mods || []).slice().reverse()) await p.keyboard.up(m);
      await p.waitForTimeout(250); };
    const tl = w.findIndex((x) => x.C[0] === 150 && x.C[1] === 100), u0 = (await shape()).undo;
    await dragW(tl, 14, 14);
    let s1 = await shape();
    check("drag the top-left ◎ in: a ROUND corner - the rectangle became a path, its look kept (red), 5 anchors, one undo step", s1.kind === "path" && s1.n === 5 && s1.crs.length === 2 && /^round:/.test(s1.crs[0]) && s1.fill === "#d00000" && s1.undo === u0 + 1, s1);
    w = await W();
    const tr = w.findIndex((x) => Math.abs(x.C[0] - 450) < 0.01 && Math.abs(x.C[1] - 100) < 0.01);
    await dragW(tr, -12, 12, ["Alt"]);
    let s2 = await shape();
    check("Alt + drag the top-right ◎: an INVERTED round corner", s2.crs.some((x) => /^inverted:/.test(x)) && s2.n === 6, s2);
    w = await W();
    const br = w.findIndex((x) => Math.abs(x.C[0] - 450) < 0.01 && Math.abs(x.C[1] - 300) < 0.01);
    { const c = w[br], a = await T(c.w[0], c.w[1]), e2 = await T(c.w[0] - 12, c.w[1] - 12);
      await p.keyboard.down("Alt"); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(80);
      await p.mouse.down(); await p.mouse.move((a[0] + e2[0]) / 2, (a[1] + e2[1]) / 2); await p.mouse.move(e2[0], e2[1]); await p.mouse.up(); await p.keyboard.up("Alt"); await p.waitForTimeout(250); }
    let s3 = await shape();
    check("Alt + double-click + drag the bottom-right ◎: a CHAMFER", s3.crs.some((x) => /^chamfer:/.test(x)) && s3.n === 7, s3);
    await p.screenshot({ path: "/tmp/corner376.png" });
    w = await W();
    const rec = w.findIndex((x) => x.rec && x.kind === "round");
    check("…a rounded corner keeps its ◎ (at the arc's middle), its kind and size known", rec >= 0 && w[rec].r > 5, w);
    await dragW(rec, -40, -40);
    let s4 = await shape();
    check("drag the round corner's ◎ back out past the corner: sharp again (its two anchors back to one)", s4.n === 6 && !s4.crs.some((x) => /^round:/.test(x)), s4);
    w = await W();
    const bl = w.findIndex((x) => Math.abs(x.C[0] - 150) < 0.01 && Math.abs(x.C[1] - 300) < 0.01);
    await dragW(bl, 10, -10, ["Shift"]);
    let s5 = await shape();
    check("Shift + drag: EVERY corner rounded the same (four round corners, the others made round too)", s5.crs.length === 8 && s5.crs.every((x) => /^round:/.test(x)) && new Set(s5.crs).size === 1, s5);
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(200);
    check("Ctrl+Z: one drag back", (await shape()).n === s4.n, await shape());
    // the Pen tool: a press on a ◎ shapes the corner, it does not start a pen path
    await ev(() => window.imageEditorInstance.E.setTool("pen")); await p.waitForTimeout(150);
    w = await W(); const layers0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    const any = w.findIndex((x) => !x.rec);
    await dragW(any, 8, 8);
    const s6 = await shape(), layers1 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    check("with the Pen tool: the ◎ rounds the corner, no pen path started", s6.crs.length > s4.crs.length && layers1 === layers0, { s6, layers0, layers1 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
