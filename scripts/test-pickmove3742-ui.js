#!/usr/bin/env node
/* bitGen Studio 3.374.2 against the RUNNING app: A LAYER PICKED IN THE LAYERS PANEL = THE MOVE / TRANSFORM TOOL. Tim (14 Dec, 6
 * screenshots - his ⊞ Vanishing Point sign works "but it is awkward to use"): "when a layer is selected the move/transform tool must also
 * be selected automatically this makes a more comfortable ux". Real clicks on Layers rows: Brush -> a row (the picked one too) = Move; the eye button = no
 * change; a text on a ⊞ plane = its grid (the grid's own Move); View ▸ Pick a layer = Move tool off = the tool kept. */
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
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pickMove, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, D = E.D; E.store.set("ui.pickMove", true);
      E.openDoc(600, 400, "box.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 400); });
      const P = E.makeLayer("Paint", 600, 400); const g = P.canvas.getContext("2d"); g.fillStyle = "#1040e0"; g.fillRect(80, 250, 120, 60); P.ver = (P.ver || 0) + 1; E.addLayer(P, "paint", false);
      const L = E.makeLayer("Sign", 600, 400, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "HELLO", font: "DejaVu Sans", x: 60, y: 160, size: 50, color: "#d00000", align: "left" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.renderLayersPanel();
    });
    const row = (name) => p.locator(".kxlayer", { hasText: name }).first().locator(".nm");
    const st = () => ev(() => { const E = window.imageEditorInstance.E; return { tool: E.S.tool, active: E.layer() && E.layer().name, grid: !!(E.vanish && E.vanish.state()) }; });
    await ev(() => window.imageEditorInstance.E.setTool("brush")); await p.waitForTimeout(200);
    await row("Paint").click(); await p.waitForTimeout(300);
    const s1 = await st();
    check("Brush on, the Paint layer clicked in Layers: picked and the Move tool is on", s1.active === "Paint" && s1.tool === "move", s1);
    await ev(() => window.imageEditorInstance.E.setTool("brush")); await p.waitForTimeout(200);
    await row("Paint").click(); await p.waitForTimeout(300);
    const s2 = await st();
    check("…the SAME layer clicked again with the Brush: the Move tool too (selecting it = Move)", s2.tool === "move", s2);
    await ev(() => window.imageEditorInstance.E.setTool("brush")); await p.waitForTimeout(150);
    await p.locator(".kxlayer", { hasText: "Sign" }).first().locator(".eye").click(); await p.waitForTimeout(300);
    const s3 = await st();
    check("…the eye of another layer clicked: no tool change", s3.tool === "brush", s3);
    await p.locator(".kxlayer", { hasText: "Sign" }).first().locator(".eye").click(); await p.waitForTimeout(200);
    // View ▸ Pick a layer = Move tool off
    await ev(() => window.imageEditorInstance.E.ui.run("view.pickmove")); await p.waitForTimeout(150);
    await row("Sign").click(); await p.waitForTimeout(300);
    const s4 = await st();
    check("View ▸ 🖐 Pick a layer = Move tool OFF: another layer picked, the Brush kept", s4.active === "Sign" && s4.tool === "brush", s4);
    await ev(() => window.imageEditorInstance.E.ui.run("view.pickmove")); await p.waitForTimeout(150);
    check("…and on again (stored)", await ev(() => window.imageEditorInstance.E.store.get("ui.pickMove", true) === true));
    // a text on a ⊞ plane picked from Layers with the Brush: its grid (the grid's own Move)
    await ev(() => { const E = window.imageEditorInstance.E; E.setActive(E.S.layers.findIndex((x) => x.name === "Sign")); E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click(); });
    await p.waitForTimeout(300); await ev(() => window.imageEditorInstance.E.vanish.leave(true)); await p.waitForTimeout(300);
    await ev(() => window.imageEditorInstance.E.setTool("brush")); await row("Paint").click(); await p.waitForTimeout(350);
    await ev(() => window.imageEditorInstance.E.setTool("brush")); await p.waitForTimeout(150);
    await row("Sign").click(); await p.waitForTimeout(500);
    const s5 = await st();
    check("the text on a ⊞ plane clicked in Layers (Brush on): the grid opens with it - the grid's Move to size / turn it", s5.active === "Sign" && s5.grid && s5.tool === "vanishpt", s5);
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    const s6 = await st();
    check("…Esc: the grid goes and the Move tool is left on (not the Brush)", !s6.grid && s6.tool === "move", s6);
    await row("Sign").click(); await p.waitForTimeout(500);
    const s7 = await st();
    check("…the same text clicked in Layers again: its grid opens again", s7.grid && s7.active === "Sign", s7);
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
