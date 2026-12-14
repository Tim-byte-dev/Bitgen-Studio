#!/usr/bin/env node
/* bitGen Studio 3.374.0 against the RUNNING app: PICK THE TEXT ON A ⊞ PLANE = THE GRID, EDITABLE; Esc / ANOTHER LAYER / ANOTHER TOOL =
 * THE GRID GOES, THE WORDS STAY ON THE PLANE. Tim (14 Dec, 2 screenshots on 3.373.0 - his gold came back flat at the words' old flat
 * place, the red words flat there too): "vanishing point text fails. it is drawing the text in a different position and artifacts are
 * left in the grid, the grid never sissappears. when text is added to a vanishing point grid the handles should change to match the text
 * in the grid. when the user selects the text show the whole grid with all of its nodes, the grid will remain editable and the text will
 * remain editable, when user presses esc or a different layer the grid vanishes but it's content remains."
 * Causes found: another tool picked with the grid open closed it WITHOUT putting the live words back (L.vp is lifted off while the grid is
 * open) - they went flat to their old place; ✏ Edit with the grid open saw no L.vp - the result went flat there too.
 * Screenshot /tmp/vp374.png */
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
  await p.route("**/api/aiedit", (r) => { posts.push(parse(r.request().postDataBuffer())); r.fulfill({ json: { mode: "edit", jobs: [{ id: "vp374", seed: 7 }], workflow: "w/edit.json" } }); });
  await p.route(/\/api\/jobs\/vp374$/, (r) => r.fulfill({ json: { id: "vp374", status: "done", outputs: ["vp374.png"], output: "vp374.png" } }));
  await p.route("**/outputs/vp374.png*", (r) => r.fulfill({ body: png(320, 160), contentType: "image/png" }));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.liveOf && typeof generateFrom === "function", null, { timeout: 60000 });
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
    const st = () => ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, L = E.S.layers.find((x) => x.name === "Sign"), V = E.vanish.state(), d = L.canvas.getContext("2d").getImageData(0, 0, 600, 400).data, qs = E.vanish.planes().map((x) => x.q);
      let n = 0, inside = 0, flat = 0, pt = null; for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const i = (y * 600 + x) * 4; if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 90) { n++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (x >= 60 && x < 220 && y >= 160 && y < 215) flat++; if (!pt) { const j = ((y + 2) * 600 + x) * 4; if (d[j + 3] > 200) pt = [x, y + 2]; } } }
      const it = V && V.items.find((x) => x.own === L.id);
      return { grid: !!V, attached: V ? V.attached === L.id : false, mode: V && V.mode, onGrid: !!it, n, inside, flat, pt, vp: !!(L.vp && L.vp.item), tool: E.S.tool, undo: E.S.undo.length, last: (() => { const u = E.S.undo[E.S.undo.length - 1]; return u ? (u.label || u.name || u.what || Object.keys(u).join(",")) : null; })(), active: E.layer() && E.layer().name, layers: E.S.layers.map((x) => x.name) }; });
    const s0 = await st();
    check("set up: HELLO live on the plane, the grid shut after Enter (it does not open again by itself)", !s0.grid && s0.vp && s0.n > 200 && s0.inside / s0.n > 0.97, s0);
    // picking: another layer, then the Sign in the Layers panel
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); });
    await p.waitForTimeout(150);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); });
    await p.waitForTimeout(400);
    const s1 = await st();
    check("the Sign picked in Layers: the grid opens with it on it, picked - its handles are the grid's (place mode)", s1.grid && s1.attached && s1.onGrid && s1.mode === "place", s1);
    const hd = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Sign"), b = E.dockers.boxOf(L); return { b, flatBox: E.D.textBox(L.text, L.canvas.getContext("2d")) }; });
    // the Move tool's handles / Object bar box of a layer on a plane = where it is drawn (was its flat box - the handles far from the words)
    await ev(() => window.imageEditorInstance.E.vanish.leave(false)); await p.waitForTimeout(200);
    const hd2 = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Sign"), b = E.dockers.boxOf(L), a = E.alphaBox(L.canvas); return { b, a }; });
    check("…the box the Move tool / Object bar use = where the words are drawn on the plane, not their flat box", hd2.b && hd2.a && Math.abs(hd2.b.x - hd2.a.x) < 1 && Math.abs(hd2.b.w - hd2.a.w) < 1, { hd, hd2 });
    // a press on the letters with the Move tool: the grid
    await ev(() => window.imageEditorInstance.E.setTool("move")); await p.waitForTimeout(100);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    let sp = await T(s0.pt[0] + 0.5, s0.pt[1] + 0.5); await p.mouse.click(sp[0], sp[1]); await p.waitForTimeout(400);
    const s2 = await st();
    check("a click on the letters with the Move tool: the grid opens with it (picked)", s2.grid && s2.attached && s2.onGrid, s2);
    // nothing changed + Esc = gone, no undo step
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    const s3 = await st();
    check("Esc (nothing changed): the grid goes, the words stay on the plane, no undo step added", !s3.grid && s3.vp && s3.inside / s3.n > 0.97 && s3.undo === s2.undo && Math.abs(s3.n - s0.n) < s0.n * 0.05, { s2u: s2.undo, s3 });
    // open again, drag a plane corner (the grid stays editable with the text on it) -> the words follow; Esc keeps it
    sp = await T(s0.pt[0] + 0.5, s0.pt[1] + 0.5); await p.mouse.click(sp[0], sp[1]); await p.waitForTimeout(400);
    const cr = await ev(() => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => x.name === "Sign"), V = E.vanish.state(), it = V.items.find((x) => x.own === L.id), pl = E.vanish.planes().find((x) => x.id === it.pl);
      // the corner of the text's plane farthest from the words (so the drag starts on a node, not on the picture)
      const c = pl.q.map((q, k) => ({ k, q, d: Math.hypot(q[0] - 120, q[1] - 185) })).sort((a, b) => b.d - a.d)[0]; return { k: c.k, q: c.q, id: pl.id }; });
    let a = await T(cr.q[0], cr.q[1]), bb = await T(cr.q[0] + 25, cr.q[1] - 20);
    await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move((a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2); await p.mouse.move(bb[0], bb[1]); await p.mouse.up(); await p.waitForTimeout(300);
    const moved = await ev(({ id, k }) => { const E = window.imageEditorInstance.E; const pl = E.vanish.planes().find((x) => x.id === id); return pl.q[k]; }, cr);
    check("with the text picked, a plane's corner node drags (the grid stays editable)", Math.hypot(moved[0] - cr.q[0] - 25, moved[1] - cr.q[1] + 20) < 3, { was: cr.q, now: moved });
    await p.screenshot({ path: "/tmp/vp374.png" });
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    const s4 = await st();
    check("…Esc: the grid goes, the words redrawn on the CHANGED plane (inside it), one undo step", !s4.grid && s4.vp && s4.inside / s4.n > 0.97 && s4.undo === s3.undo + 1, s4);
    // another layer picked with the grid open = gone, kept
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); }); 
    await ev(() => { const E = window.imageEditorInstance.E; if (!E.vanish.state()) E.vanish.attach(E.S.layers.find((x) => x.name === "Sign")); }); await p.waitForTimeout(300);
    const s5a = await st();
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); }); await p.waitForTimeout(400);
    const s5 = await st();
    check("grid open, ANOTHER layer picked: the grid goes, the words stay on the plane (nothing changed - no undo step)", s5a.grid && !s5.grid && s5.vp && s5.inside / s5.n > 0.97 && s5.flat < 80 && s5.undo === s5a.undo, { s5a, s5 });
    // another TOOL with the grid open (Tim's flat words): kept on the plane
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); }); await p.waitForTimeout(400);
    const s6a = await st();
    await ev(() => window.imageEditorInstance.E.setTool("brush")); await p.waitForTimeout(400);
    const s6 = await st();
    check("grid open, ANOTHER TOOL picked (🖌): the grid goes, the words stay ON the plane - not flat at their old place (3.373.0 dropped them there)", s6a.grid && !s6.grid && s6.tool === "brush" && s6.vp && s6.inside / s6.n > 0.97 && s6.flat < 80, { s6a, s6 });
    // ✏ Edit with the grid OPEN: the result lands on the plane
    await ev(() => { const E = window.imageEditorInstance.E; E.setTool("move"); E.setActive(E.S.layers.findIndex((x) => x.name === "Background")); }); await p.waitForTimeout(400);
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); }); await p.waitForTimeout(400);
    const s7 = await st();
    await ev(async () => { if (window.H3ImgOp) window.H3ImgOp.set("edit"); await new Promise((r) => setTimeout(r, 200)); });
    await ev(() => generateFrom("image", "make the text into gold bars"));
    await p.waitForFunction(() => window.imageEditorInstance.E.pending.items.some((i) => i.layer), null, { timeout: 15000 }).catch(() => {});
    const labels = await ev(() => window.imageEditorInstance.E.pending.items.map((i) => i.label));
    check("✏ Edit with the grid OPEN on the text: sent as the plane edit (\"✏ Sign edit (on its plane)\")", s7.grid && posts.length === 1 && labels.includes("✏ Sign edit (on its plane)"), { grid: s7.grid, n: posts.length, labels });
    const res = await ev(() => { const E = window.imageEditorInstance.E, P = window.PCVanish, it = E.pending.items.find((i) => i.layer), qs = E.vanish.planes().map((x) => x.q); if (!it) return null;
      const c = it.layer.canvas || it.layer, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let gold = 0, inside = 0, flatGold = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3] > 100 && d[i] > 150 && d[i + 2] < 90) { gold++; if (qs.some((q) => P.inQuad(q, x + 0.5, y + 0.5))) inside++; if (x >= 60 && x < 220 && y >= 160 && y < 215) flatGold++; } }
      return { gold, inside, flatGold }; });
    check("…the gold comes back ON the plane (all inside the planes) - not at the words' flat place", res && res.gold > 300 && res.inside / res.gold > 0.98, res);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
