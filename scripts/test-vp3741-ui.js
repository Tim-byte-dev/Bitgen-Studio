#!/usr/bin/env node
/* bitGen Studio 3.374.1 against the RUNNING app: ANYTHING ON A ⊞ PLANE MOVES / SIZES / TURNS ON THE GRID; THE AI SEES THE WHOLE CANVAS.
 * Tim (14 Dec, 3 screenshots on 3.374.0 - the gold "BITGEN STUDIO" came back on the plane but bigger than the red words, cut at the
 * box's ends): "allow anything inside a vanishing point grid to be rotated and scaled - the ai is not rendering the text properly to
 * scale in vanishing point (would a line drawing of the text with a white background the same size as the canvas work? then remove the
 * white background automatically)".
 *  - a PICTURE layer put on the grid stays live (its flat pixels kept): picked again = the grid with it; sized / turned there; undo / redo
 *    redraw it (its pixels follow L.vp); the first Apply undone = flat again
 *  - ✏ Edit on a plane text: the whole canvas, white, the words as a line drawing; the result keyed and kept LIVE on the plane - pick
 *    the applied result = the grid with it, size / turn it
 * Screenshot /tmp/vp3741.png */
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const posts = [];
  await p.route("**/api/aiedit", (r) => { posts.push(parse(r.request().postDataBuffer())); r.fulfill({ json: { mode: "edit", jobs: [{ id: "vp3741", seed: 7 }], workflow: "w/edit.json" } }); });
  await p.route(/\/api\/jobs\/vp3741$/, (r) => r.fulfill({ json: { id: "vp3741", status: "done", outputs: ["vp3741.png"], output: "vp3741.png" } }));
  await p.route("**/outputs/vp3741.png*", (r) => r.fulfill({ body: png(600, 400), contentType: "image/png" }));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.adopt && typeof generateFrom === "function", null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    // a picture layer (a blue block) put on the cube's planes
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const P = E.makeLayer("Logo", 600, 400); const g = P.canvas.getContext("2d"); g.fillStyle = "#1040e0"; g.fillRect(80, 150, 120, 60); P.ver = (P.ver || 0) + 1; E.addLayer(P, "logo", false);
      E.renderLayersPanel(); E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
    });
    await p.waitForTimeout(300);
    await p.locator("#ieStage").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await ev(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press("Enter"); await p.waitForTimeout(500);
    const blue = (name) => ev((name) => { const E = window.imageEditorInstance.E, P = window.PCVanish, L = E.S.layers.find((x) => x.name === name), V = E.vanish.state(), qs = E.vanish.planes().map((x) => x.q), c = L.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0, inside = 0, flat = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3] > 128 && d[i + 2] > 150 && d[i] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (x >= 80 && x < 200 && y >= 150 && y < 210) flat++; } }
      const it = V && V.items.find((x) => x.own === L.id);
      return { n, inside, flat, vp: !!(L.vp && L.vp.item), pic: !!L.vpPic, grid: !!V, attached: V ? V.attached === L.id : false, item: it ? { k: it.k, rot: it.rot, pix: !!it.pix } : null, undo: E.S.undo.length, layers: E.S.layers.map((x) => x.name) }; }, name);
    const b0 = await blue("Logo");
    check("a picture layer put on the planes (Enter): drawn on them and kept LIVE (its flat pixels kept, L.vp) - no extra \"Vanishing Point\" layer", !b0.grid && b0.vp && b0.pic && b0.n > 300 && b0.inside / b0.n > 0.97 && !b0.layers.some((x) => /^Vanishing Point/.test(x)), b0);
    // picked again = the grid with it; size x1.6 and turn 25° on the grid (what its handles do), Esc
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); }); await p.waitForTimeout(350);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Logo")); }); await p.waitForTimeout(450);
    const b1 = await blue("Logo");
    check("the picture picked: the grid opens with it on it (it can be moved / sized / turned there)", b1.grid && b1.attached && b1.item && b1.item.pix, b1);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Logo"), V = E.vanish.state(), it = V.items.find((x) => x.own === L.id); it.k *= 1.6; it.rot = 25; V.dirty = true; E.drawOverlay(); });
    await p.keyboard.press("Escape"); await p.waitForTimeout(450);
    const b2 = await blue("Logo");
    check("…sized ×1.6 and turned 25° on the grid, Esc: redrawn bigger on the plane (still inside it, still live), one undo step", !b2.grid && b2.vp && b2.n > b0.n * 1.8 && b2.inside / b2.n > 0.97 && b2.undo === b1.undo + 1, { b0n: b0.n, b2 });
    await ev(() => window.imageEditorInstance.E.undo()); await p.waitForTimeout(450);
    const b3 = await blue("Logo");
    check("Ctrl+Z: back to its size before (its pixels follow its place on the plane)", b3.vp && Math.abs(b3.n - b0.n) < b0.n * 0.08 && b3.inside / b3.n > 0.97, { b0n: b0.n, b3 });
    await ev(() => window.imageEditorInstance.E.redo()); await p.waitForTimeout(450);
    const b4 = await blue("Logo");
    check("…redo: bigger again", Math.abs(b4.n - b2.n) < b2.n * 0.08, { b2n: b2.n, b4 });
    await ev(() => { const E = window.imageEditorInstance.E; E.undo(); E.undo(); }); await p.waitForTimeout(450);
    const b5 = await blue("Logo");
    check("…undo past its first Apply: the picture FLAT again where it was (nothing in perspective)", !b5.vp && b5.flat > 6500 && b5.n < 7400, b5);
    await ev(() => { const E = window.imageEditorInstance.E; E.redo(); }); await p.waitForTimeout(450);
    const b6 = await blue("Logo");
    check("…redo: on the plane again", b6.vp && b6.inside / b6.n > 0.97 && b6.flat < 1500, b6);
    // 3.460.0 (Tim's queue): saved as a .bgi and opened again - the picture is STILL live on its plane (its flat pixels kept in vppics/)
    const re = await ev(async () => { const E = window.imageEditorInstance.E, out = await E.bgi.toBytes(); await E.bgi.openBytes(out.bytes, "box.bgi");
      const L = E.S.layers.find((x) => x.name === "Logo"); return { pic: !!(L && L.vpPic), live: !!(L && L.vpPic && L.ver === L._vpVer), vp: !!(L && L.vp && L.vp.item), planes: E.vanish.planes().length,
        files: Object.keys(out).join() }; });
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); }); await p.waitForTimeout(350);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Logo")); }); await p.waitForTimeout(450);
    const b7 = await blue("Logo");
    check("…saved as a .bgi and opened again: the picture is still LIVE on its plane (its own pixels back) - picked, the grid opens with it (move / size / turn)", re.pic && re.live && re.planes > 0 && b7.grid && b7.attached && b7.item && b7.item.pix, { re, b7 });
    await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Logo"), V = E.vanish.state(), it = V.items.find((x) => x.own === L.id); it.k *= 1.5; V.dirty = true; E.drawOverlay(); });
    await p.keyboard.press("Escape"); await p.waitForTimeout(450);
    const b8 = await blue("Logo");
    check("…and sized ×1.5 there after reopening: redrawn bigger on the plane from its own pixels (still live)", b8.vp && b8.pic && b8.n > b6.n * 1.7 && b8.inside / b8.n > 0.97, { b6n: b6.n, b8 });

    // ✏ Edit on a plane text: the whole canvas as a line drawing; the result live on the plane
    await ev(() => { const E = window.imageEditorInstance.E, D = E.D; const L = E.makeLayer("Sign", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false); E.renderLayersPanel(); });
    await p.waitForTimeout(400);
    await ev(() => { const E = window.imageEditorInstance.E; if (E.vanish.state()) E.vanish.leave(true); E.ui.run("flt.vanish"); }); await p.waitForTimeout(400);
    await ev(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await ev(() => { const E = window.imageEditorInstance.E; E.vanish.leave(true); }); await p.waitForTimeout(400);
    const sg = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.name === "Sign"); return !!(L.vp && L.vp.item); });
    check("set up: the text on the plane too", sg, sg);
    await ev(async () => { const E = window.imageEditorInstance.E; if (E.vanish.state()) E.vanish.leave(true); E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); await new Promise((r) => setTimeout(r, 400)); if (window.H3ImgOp) window.H3ImgOp.set("edit"); });
    await ev(() => generateFrom("image", "make the text into 3d gold bars"));
    await p.waitForFunction(() => window.imageEditorInstance.E.pending.items.some((i) => i.layer), null, { timeout: 15000 }).catch(() => {});
    const crop = posts[0] ? await ev(async (b64) => {
      const im = new Image(); await new Promise((ok) => { im.onload = ok; im.src = "data:image/png;base64," + b64; });
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let white = 0, black = 0, red = 0, n = d.length / 4, x0 = 1e9, x1 = -1;
      for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (R > 230 && G > 230 && B > 230) white++; if (R < 80 && G < 80 && B < 80) { black++; const x = i % c.width; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } if (R > 150 && G < 90 && B < 90) red++; }
      return { w: c.width, h: c.height, white: white / n, black: black / n, red: red / n, span: x1 - x0 };
    }, posts[0].files.crop.toString("base64")) : null;
    check("the AI gets the WHOLE canvas (its 3:2 shape, not a strip round the words), white, the words as a LINE DRAWING (black outlines, no red)", crop && Math.abs(crop.w / crop.h - 1.5) < 0.03 && crop.white > 0.9 && crop.black > 0.002 && crop.red < 0.001, crop);
    const lab = await ev(() => window.imageEditorInstance.E.pending.items.map((i) => i.label));
    const ap = await ev(() => { const E = window.imageEditorInstance.E, it = E.pending.items.find((i) => i.layer); if (!it) return null; const L = E.pending.apply(it); return L ? { name: L.name, vp: !!(L.vp && L.vp.item), pic: !!L.vpPic, type: L.type } : null; });
    check("…the result applied from ⏳ Pending is a LIVE picture on the plane (its flat picture kept)", ap && ap.vp && ap.pic && ap.type === "pixel", { lab, ap });
    await p.waitForTimeout(500);
    const gr = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), L = E.layer(); return { grid: !!V, attached: V ? V.attached === L.id : false, name: L.name }; });
    check("…picked (it is the active layer after Apply): the grid with it - size / turn it there", gr.grid && gr.attached, gr);
    await p.screenshot({ path: "/tmp/vp3741.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
