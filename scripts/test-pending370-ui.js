#!/usr/bin/env node
/* bitGen Studio 3.370.0 against the RUNNING app: the prompt docker's ✨ GENERATE goes to ⏳ PENDING again. Tim: "the pending docker no
 * longer shows the generated images from prompt docker". A 640 x 480 picture; the prompt docker's ✏ Edit queues a card (as before);
 * its ✨ Generate with no selection (mount.js H3OnGenerated) -> a finished card, no new layer until ✔ Apply; a picture made at the
 * canvas's size (pcaifill takeGenerated) -> a card that applies over the whole canvas; E.pending.auto keeps the old straight-in way. */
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
function png(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 30; raw[o + 1] = 60; raw[o + 2] = 220; }
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.route("**/api/aiedit", (r) => r.fulfill({ json: { mode: "edit", jobs: [{ id: "pj370", seed: 7 }], workflow: "w/edit.json" } }));
    await p.route(/\/api\/jobs\/pj370$/, (r) => r.fulfill({ json: { id: "pj370", status: "done", outputs: ["pend370_small.png"], output: "pend370_small.png" } }));
    await p.route("**/outputs/pend370_small.png*", (r) => r.fulfill({ body: png(64, 48), contentType: "image/png" }));
    await p.route("**/outputs/pend370_full.png*", (r) => r.fulfill({ body: png(640, 480), contentType: "image/png" }));
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.mountImageEditor && typeof generateFrom === "function", null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); mountImageEditor(); });
    await p.waitForFunction(() => window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.pending, null, { timeout: 30000 });
    await ev(async () => { const E = imageEditorInstance.E; E.setFull(true); E.openDoc(640, 480, "pic.png", (g) => { g.fillStyle = "#c33"; g.fillRect(0, 0, 640, 480); }); await new Promise((r) => setTimeout(r, 800)); });
    const st = () => ev(() => { const E = imageEditorInstance.E, bx = E.pending.panel; return { items: E.pending.items.length, ready: E.pending.items.filter((i) => i.layer).length, shown: !!(bx && bx.offsetParent), layers: E.S.layers.map((l) => l.name), caps: E.pending.items.map((i) => i.label + "|" + i.prompt) }; });
    check("Pending is on (not the old auto way)", await ev(() => imageEditorInstance.E.pending.auto === false && typeof imageEditorInstance.E.pending.take === "function"));

    // ✏ Edit from the prompt docker - a queued card, as before
    await ev(() => { if (window.H3ImgOp) window.H3ImgOp.set("edit"); return generateFrom("image", "make it blue"); });
    await p.waitForFunction(() => imageEditorInstance.E.pending.items.some((i) => i.layer), null, { timeout: 15000 }).catch(() => {});
    let s = await st();
    check("✏ Edit from the prompt docker: a finished card in ⏳ Pending", s.items === 1 && s.ready === 1 && s.shown, s);
    await ev(() => { imageEditorInstance.E.pending.clear(); if (window.H3ImgOp) window.H3ImgOp.set("generate"); });

    // ✨ Generate, no selection: H3OnGenerated -> a card, no layer yet
    const n = await ev(() => window.H3OnGenerated({ job: "g370", outputs: ["pend370_small.png"], text: "a red barn at dusk" }));
    s = await st();
    check("✨ Generate (no selection): the picture waits in ⏳ Pending", n === 1 && s.items === 1 && s.ready === 1 && s.shown, { n, s });
    check("… and no layer was added before ✔ Apply", s.layers.length === 1, s);
    check("… the card says what it was", /Generate\|a red barn at dusk/.test(s.caps[0] || ""), s);
    const ap = await ev(() => { const E = imageEditorInstance.E, L = E.pending.apply(E.pending.items[0]); if (!L) return null;
      const d = L.canvas.getContext("2d").getImageData(320, 240, 1, 1).data, e = L.canvas.getContext("2d").getImageData(2, 2, 1, 1).data;
      return { mid: [d[0], d[1], d[2], d[3]], edge: e[3], layers: E.S.layers.map((l) => l.name), left: E.pending.items.length }; });
    check("✔ Apply: a new layer with the picture, centred (scaled to fit)", ap && ap.mid[2] > 200 && ap.mid[3] === 255 && ap.left === 0 && ap.layers.length === 3, ap);
    check("… fitted, not stretched (a 64 x 48 picture - the corner is empty)", ap && ap.edge === 0, ap);
    const un = await ev(() => { const E = imageEditorInstance.E; E.undo(); return E.S.layers.length; });
    check("Ctrl+Z takes the applied picture out", un === 1, un);

    // made at the canvas's size: over the whole canvas
    await ev(() => { if (window.H3ImageSize) window.H3ImageSize({}); });
    await ev(() => window.H3OnGenerated({ job: "g370b", outputs: ["pend370_full.png"], text: "a whole canvas picture" }));
    s = await st();
    check("a picture made at the canvas's size: also a card in ⏳ Pending", s.items === 1 && s.ready === 1 && s.layers.length === 1, s);
    const full = await ev(() => { const E = imageEditorInstance.E, L = E.pending.apply(E.pending.items[0]); if (!L) return null; const e = L.canvas.getContext("2d").getImageData(2, 2, 1, 1).data; return [e[2], e[3]]; });
    check("… ✔ Apply covers the whole canvas", full && full[0] > 200 && full[1] === 255, full);

    // the old way stays for E.pending.auto
    const old = await ev(async () => { const E = imageEditorInstance.E; E.pending.auto = true; const before = E.S.layers.length; await window.H3OnGenerated({ job: "g370c", outputs: ["pend370_small.png"], text: "old way" }); const r = { added: E.S.layers.length - before, items: E.pending.items.length }; E.pending.auto = false; return r; });
    check("E.pending.auto: straight in as a layer, as before", old.added === 1 && old.items === 0, old);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
