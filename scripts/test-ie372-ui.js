#!/usr/bin/env node
/* bitGen Studio 3.372.0 against the RUNNING app: ✏ EDIT OF A TYPE LAYER SEES THE LETTERS. Tim (14 Dec, 2 screenshots): "it looks like it is
 * putting nonsense text inside the text" - a red GOLD type layer on white, Edit "make the text look like gold bars" (Qwen Image 2.1 edit)
 * gave red boxes with gold made-up words. The layer was edited ALONE with its see-through parts filled with its own colours (2.553.0's
 * clip path): the picture sent ("crop") was all red, ComfyUI drops the alpha -> the model saw a red box. Now a type / shape layer, or a
 * layer whose pixels cover under 60 % of its box, is edited AS SEEN: crop = the picture as it looks (red letters on white, opaque), the
 * area = its outline grown, a soft edge (no clip). A solid photo-like layer keeps 2.553.0 (alone, its outline kept). /api/aiedit is faked
 * and its form read. */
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
/** the multipart form -> {fields, files: {name: Buffer}} */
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
  await p.route("**/api/aiedit", async (r) => { posts.push(parse(r.request().postDataBuffer())); r.fulfill({ json: { mode: "edit", jobs: [{ id: "ie372", seed: 7 }], workflow: "w/edit.json" } }); });
  await p.route(/\/api\/jobs\/ie372$/, (r) => r.fulfill({ json: { id: "ie372", status: "running" } }));
  const ev = (fn, a) => p.evaluate(fn, a);
  // the posted PNG's pixels, read in the page (the crop: opaque? red-only? the mask's selected share)
  const look = (b64) => ev(async (b64) => {
    const im = new Image(); await new Promise((ok) => { im.onload = ok; im.src = "data:image/png;base64," + b64; });
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let opaque = 0, white = 0, red = 0, sel = 0, green = 0; const n = d.length / 4;
    for (let i = 0; i < n; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], A = d[i * 4 + 3]; if (A > 250) opaque++; if (R > 230 && G > 230 && B > 230) white++; if (R > 180 && G < 60 && B < 60) red++; if (A < 128) sel++; if (G > R + 30 && G > 80) green++; }
    return { w: c.width, h: c.height, opaque: opaque / n, white: white / n, red: red / n, sel: sel / n, green: green / n };
  }, b64);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.mountImageEditor && typeof generateFrom === "function", null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); mountImageEditor(); });
    await p.waitForFunction(() => window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.pending, null, { timeout: 30000 });
    await ev(async () => {
      const E = imageEditorInstance.E, D = E.D; E.setFull(true);
      E.openDoc(1920, 1080, "pic.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1920, 1080); });
      const L = E.makeLayer("Text", 1920, 1080, "text");
      L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "GOLD", font: "DejaVu Sans", x: 500, y: 300, size: 260, color: "#e00000", align: "left", weight: 700 });
      D.rasterize(L); E.addLayer(L, "text", false); E.renderLayersPanel();
      await new Promise((r) => setTimeout(r, 400)); if (window.H3ImgOp) window.H3ImgOp.set("edit");
    });
    await ev(() => generateFrom("image", "make the text look like gold bars")); await p.waitForTimeout(3000);
    check("✏ Edit with the GOLD type layer selected: one edit sent", posts.length === 1 && posts[0].fields.mode === "edit", posts.map((x) => x.fields));
    let c = await look(posts[0].files.crop.toString("base64")), m = await look(posts[0].files.mask.toString("base64"));
    check("the picture sent is the letters AS SEEN - opaque, white around red letters (was: all red, see-through)", c.opaque > 0.99 && c.white > 0.4 && c.red > 0.1 && c.red < 0.5, c);
    check("…the area to change = the letters' outline grown (part of the crop, not all of it)", m.sel > 0.25 && m.sel < 0.95, m);
    const card = await ev(() => imageEditorInstance.E.pending.items.map((i) => ({ label: i.label, mode: i.mode })));
    check("…a ⏳ Pending card \"✏ Text edit\"", card.length === 1 && card[0].label === "✏ Text edit", card);

    // a solid photo-like pixel layer (covers its box) keeps 2.553.0: edited alone, its outline kept
    await ev(async () => { const E = imageEditorInstance.E; E.pending.clear();
      const L = E.makeLayer("Photo", 1920, 1080); const g = L.canvas.getContext("2d"); const gr = g.createLinearGradient(300, 0, 1300, 0); gr.addColorStop(0, "#2a6"); gr.addColorStop(1, "#246"); g.fillStyle = gr; g.fillRect(300, 200, 1000, 600); L.ver++;
      E.addLayer(L, "photo", false); E.renderLayersPanel(); await new Promise((r) => setTimeout(r, 300)); });
    await ev(() => generateFrom("image", "make it a sunset")); await p.waitForTimeout(3000);
    check("a solid photo layer: edited alone as before (2.553.0 - its pixels only)", posts.length === 2 && posts[1].fields.mode === "edit", posts.length);
    c = await look(posts[1].files.crop.toString("base64"));
    check("…its crop has no white page in it (the layer alone)", c.white < 0.02, c);

    // a sparse pixel layer (a logo - thin red ring) is edited as seen
    await ev(async () => { const E = imageEditorInstance.E; E.pending.clear();
      const L = E.makeLayer("Logo", 1920, 1080); const g = L.canvas.getContext("2d"); g.strokeStyle = "#e00000"; g.lineWidth = 18; g.beginPath(); g.arc(960, 540, 220, 0, Math.PI * 2); g.stroke(); L.ver++;
      E.addLayer(L, "logo", false); E.renderLayersPanel(); await new Promise((r) => setTimeout(r, 300)); });
    await ev(() => generateFrom("image", "make it a gold ring")); await p.waitForTimeout(3000);
    c = posts[2] ? await look(posts[2].files.crop.toString("base64")) : null;
    check("a thin logo pixel layer (covers < 60 % of its box): edited as seen too (the photo behind it in the picture, opaque)", c && c.opaque > 0.99 && c.green > 0.3 && c.red > 0.02, c);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
