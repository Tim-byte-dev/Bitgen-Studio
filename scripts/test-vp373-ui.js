#!/usr/bin/env node
/* bitGen Studio 3.373.0 against the RUNNING app: TEXT ON A VANISHING-POINT PLANE IS TYPED ON IN PLACE, AND THE AI KEEPS IT ON THE PLANE.
 * Tim (14 Dec, a screenshot - gold "BITGEN STUDIO" back flat over his box, past the grid): "allow text to be edited in place at all times
 * even when inside a vanishing point grid. when using ai to render text make sure it keeps inside the vanishing point grid, maybe convert
 * to line drawing(save to temp) while keeping the layer in tact,before render ?"
 * A 600 x 400 picture, a red "HELLO" type layer on the cube preset, Enter (live on its plane, 3.370.0). Then:
 *  - a double-click on the letters (Move tool) = a box to type in, the grid stays shut, the letters redraw ON the plane as you type;
 *  - E.vpDbl (any other tool) does the same; Ctrl+double-click is the grid (test-vp370-ui);
 *  - Filter ▸ Vanishing Point with the layer picked = the grid with it on it; a double-click on it there types too, the grid stays open;
 *  - ✏ Edit (prompt docker) on it: the AI gets the words FLAT on a white page (/api/aiedit faked, its form read), the layer untouched;
 *    the result (a gold band on white, faked) comes back with the white keyed out and ON the plane - every gold pixel inside the planes.
 * Screenshot /tmp/vp373.png */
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
  await p.route("**/api/aiedit", (r) => { posts.push(parse(r.request().postDataBuffer())); r.fulfill({ json: { mode: "edit", jobs: [{ id: "vp373", seed: 7 }], workflow: "w/edit.json" } }); });
  await p.route(/\/api\/jobs\/vp373$/, (r) => r.fulfill({ json: { id: "vp373", status: "done", outputs: ["vp373.png"], output: "vp373.png" } }));
  await p.route("**/outputs/vp373.png*", (r) => r.fulfill({ body: png(320, 160), contentType: "image/png" }));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.onPlane && typeof generateFrom === "function", null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D;
      E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const L = E.makeLayer("Sign", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.renderLayersPanel(); E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
    });
    await p.waitForTimeout(300);
    await p.locator("#ieStage").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await ev(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press("Enter"); await p.waitForTimeout(500);
    const red = () => ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, L = E.S.layers.find((x) => x.name === "Sign"), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data, qs = E.vanish.planes().map((x) => x.q);
      let n = 0, inside = 0, pt = null; for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const i = (y * 600 + x) * 4; if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (!pt) { const j = ((y + 2) * 600 + x) * 4; if (d[j + 3] > 200) pt = [x, y + 2]; } } }
      const ta = document.querySelector("#ieStage .pctext");
      return { n, inside, pt, vp: !!(L.vp && L.vp.item), str: L.text.str, type: L.type, grid: !!E.vanish.state(), ta: !!ta, taVal: ta ? ta.value : null, focus: document.activeElement === ta }; });
    const r0 = await red();
    check("set up: HELLO live on its plane after Enter (3.370.0)", r0.vp && !r0.grid && r0.n > 200 && r0.inside / r0.n > 0.97 && r0.pt, r0);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };

    // 1. a double-click on the letters with the Move tool: typing, right there (3.374.0: its first click opens the grid with it - the
    //    typing goes on in the grid; Esc ends the typing, a second Esc closes the grid with the words on the plane)
    await ev(() => window.imageEditorInstance.E.setTool("move"));
    let sp = await T(r0.pt[0] + 0.5, r0.pt[1] + 0.5); await p.mouse.dblclick(sp[0], sp[1]); await p.waitForTimeout(400);
    const r1 = await red();
    check("a double-click on the text on the plane: a box to type in (focused, HELLO in it) - in the grid opened by its first click", r1.ta && r1.focus && r1.taVal === "HELLO" && r1.grid, r1);
    await p.keyboard.type(" BOX"); await p.waitForTimeout(400);
    const r2 = await red();
    check("…typing \" BOX\": the words change", r2.str === "HELLO BOX", r2);
    await p.keyboard.press("Escape"); await p.waitForTimeout(250);
    await ev(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    const r3 = await red();
    check("…Esc, Esc: done typing, the grid gone, HELLO BOX redrawn ON the plane (more red, all inside the planes, still live)", !r3.ta && !r3.grid && r3.vp && r3.str === "HELLO BOX" && r3.n > r0.n * 1.3 && r3.inside / r3.n > 0.97, { r0n: r0.n, r3 });
    const keep = await ev(({ x, y }) => { const L = window.imageEditorInstance.E.S.layers.find((l) => l.name === "Sign"); return L.canvas.getContext("2d").getImageData(x, y, 1, 1).data[3]; }, { x: r0.pt[0], y: r0.pt[1] });
    check("…the letter double-clicked stays where it was on the plane (the line grows to the right like flat type, not from its middle)", keep > 200, keep);

    // 2. any other tool: E.vpDbl (imageedit.js's double-click) types too
    const r4 = await ev(({ x, y }) => { const E = window.imageEditorInstance.E; E.setTool("hand"); const ok = E.vpDbl(x, y, false); const ta = document.querySelector("#ieStage .pctext"); const g = !!E.vanish.state(); if (ta) ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); if (E.vanish.state()) E.vanish.leave(true); return { ok, ta: !!ta, grid: g }; }, { x: r0.pt[0] + 0.5, y: r0.pt[1] + 0.5 });
    check("another tool (✋): a double-click on it types too (E.vpDbl), no grid", r4.ok && r4.ta && !r4.grid, r4);
    await p.waitForTimeout(300);

    // 3. Filter ▸ Vanishing Point with it picked: the grid, it on it; a double-click there types with the grid open
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); E.ui.run("flt.vanish"); });
    await p.waitForTimeout(400);
    const g1 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), it = V && V.items[V.active], L = E.S.layers.find((x) => x.name === "Sign"); return { open: !!V, mode: V && V.mode, own: !!(it && it.own === L.id), w: it && it.w }; });
    check("Filter ▸ Vanishing Point with the Sign picked: the grid, the Sign on it picked", g1.open && g1.mode === "place" && g1.own, g1);
    sp = await T(r0.pt[0] + 0.5, r0.pt[1] + 0.5); await p.mouse.dblclick(sp[0], sp[1]); await p.waitForTimeout(400);
    const g2 = await red();
    check("…a double-click on it in the grid: a box to type in, the grid still open", g2.ta && g2.grid && g2.taVal === "HELLO BOX", g2);
    await p.keyboard.type("!"); await p.waitForTimeout(400);
    const g3 = await ev(() => { const E = window.imageEditorInstance.E, V = E.vanish.state(), it = V && V.items[V.active], L = E.S.layers.find((x) => x.name === "Sign"); return { str: L.text.str, w: it && it.w, open: !!V }; });
    check("…typing \"!\" there: the words change and the grid's picture of them grows", g3.str === "HELLO BOX!" && g3.open && g3.w > g1.w, { g1, g3 });
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    await ev(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press("Enter"); await p.waitForTimeout(500);
    const g4 = await red();
    check("…Enter: the grid shuts, HELLO BOX! live on the plane", !g4.grid && g4.vp && g4.str === "HELLO BOX!" && g4.inside / g4.n > 0.97, g4);
    const vl = await ev(() => window.imageEditorInstance.E.S.layers.filter((l) => /^Vanishing Point/.test(l.name)).length);
    check("…and no second, baked copy of the words on a new \"Vanishing Point\" layer (3.370.0 made one at every Enter - the old words showed through edits)", vl === 0, vl);
    await p.screenshot({ path: "/tmp/vp373.png" });

    // 4. ✏ Edit with the AI: flat words in, the result back ON the plane
    const before = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.name === "Sign"); return { ver: JSON.stringify(L.vp), str: L.text.str }; });
    await ev(async () => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); E.renderLayersPanel(); if (window.H3ImgOp) window.H3ImgOp.set("edit"); await new Promise((r) => setTimeout(r, 300)); });
    await ev(() => generateFrom("image", "make the text look like gold bars"));
    await p.waitForFunction(() => window.imageEditorInstance.E.pending.items.some((i) => i.layer), null, { timeout: 15000 }).catch(() => {});
    check("✏ Edit with the Sign (on a plane) picked: one edit sent, a Pending card \"✏ Sign edit (on its plane)\"", posts.length === 1 && posts[0].fields.mode === "edit" && await ev(() => window.imageEditorInstance.E.pending.items.some((i) => i.label === "✏ Sign edit (on its plane)")), { n: posts.length, labels: await ev(() => window.imageEditorInstance.E.pending.items.map((i) => i.label)) });
    const crop = posts[0] ? await ev(async (b64) => {
      const im = new Image(); await new Promise((ok) => { im.onload = ok; im.src = "data:image/png;base64," + b64; });
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; let op = 0, white = 0, red = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, n = d.length / 4;
      for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (d[i * 4 + 3] > 250) op++; if (R > 230 && G > 230 && B > 230) white++; if ((R > 150 && G < 90 && B < 90) || (R < 90 && G < 90 && B < 90)) { red++; const x = i % c.width, y = (i / c.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      return { op: op / n, white: white / n, red: red / n, aspect: (x1 - x0 + 1) / Math.max(1, y1 - y0 + 1), cw: c.width, ch: c.height };
    }, posts[0].files.crop.toString("base64")) : null;
    check("…the picture sent = the words FLAT on a white page the size of the canvas (3.374.1: a line drawing - black outlines; opaque, mostly white, wide like a line of type)", crop && crop.op > 0.99 && crop.white > 0.4 && crop.red > 0.001 && crop.aspect > 3 && Math.abs(crop.cw / crop.ch - 1.5) < 0.05, crop);
    const after = await ev(() => { const L = window.imageEditorInstance.E.S.layers.find((x) => x.name === "Sign"); return { ver: JSON.stringify(L.vp), str: L.text.str, type: L.type }; });
    check("…the Sign itself untouched (still type, the same words, the same place on the plane)", after.type === "text" && after.str === before.str && after.ver === before.ver, { before, after });
    const res = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, it = E.pending.items.find((i) => i.layer), qs = E.vanish.planes().map((x) => x.q); if (!it) return null;
      const c = it.layer.canvas || it.layer, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let gold = 0, inside = 0, whiteOpaque = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3] > 100 && d[i] > 150 && d[i + 2] < 90) { gold++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; } if (d[i + 3] > 200 && d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) whiteOpaque++; }
      return { gold, inside, whiteOpaque, w: c.width, h: c.height }; });
    check("…the result comes back ON the plane: gold, every gold pixel inside the planes, no white page left", res && res.gold > 300 && res.inside / res.gold > 0.98 && res.whiteOpaque < 20, res);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
