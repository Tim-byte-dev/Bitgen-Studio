#!/usr/bin/env node
/* bitGen Studio 3.110.0 against the RUNNING app (+ a real browser): pattern transparency (stripes: black = Start, white =
 * End), the Merge mode, the drop shadow's Flat feather edge, the block shadow ⤓ To shape. Screenshot /tmp/transp3110.png */
"use strict";
const path = require("path");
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
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.PCTransp && window.PCTransp.patternAlpha, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      E.openDoc(900, 500, "transp3110.png", (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 900, 500); g.fillStyle = "#00aa00"; g.fillRect(0, 0, 300, 500); });
      E.structOp("layers", () => {
        const mk = (n, sh) => { const R = E.makeLayer(n, S.w, S.h, "shape"); R.shape = Object.assign({}, D.SHAPE_DEFAULT, sh); D.rasterize(R); S.layers.push(R); return R; };
        mk("Pat", { kind: "rect", x: 40, y: 60, w: 220, h: 220, fill: "#d02020", fillOn: true });
        const Sh = mk("Shadowed", { kind: "rect", x: 360, y: 60, w: 160, h: 160, fill: "#2040d0", fillOn: true });
        Sh.styles = Object.assign({}, Sh.styles, { shadow: Object.assign({}, D.STYLE_DEFAULTS.shadow, { on: true, color: "#000000", opacity: 1, angle: 90, distance: 0, size: 40 }) }); D.rasterize(Sh);
        const Bk = mk("Sign", { kind: "rect", x: 620, y: 60, w: 160, h: 100, fill: "#f0c000", fillOn: true });
        Bk.styles = Object.assign({}, Bk.styles, { blockShadow: { on: true, color: "#333333", angle: 135, depth: 60 } }); D.rasterize(Bk);
      });
    });
    // pattern transparency on "Pat" through the bar
    const pt = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, P = S.layers.find((l) => l.name === "Pat");
      E.setActive(S.layers.indexOf(P)); E.setLayer(P, "t", (x) => { x.transp = window.PCTransp.clean({ on: true, a0: 1, a1: 0 }); });
      E.setTool("transparency"); E.renderOptions();
      const sel = document.getElementById("ptpPat"), opts = [...sel.options].map((o) => o.value);
      sel.value = "stripes"; sel.dispatchEvent(new Event("change")); E.renderOptions();
      return { opts: opts.length, hasStripes: opts.includes("stripes"), pat: P.transp.pattern, scale: !!document.getElementById("ptpPs") };
    });
    check("Transparency bar: Pattern lists the built-in patterns; Stripes picked = a pattern transparency, Scale appears", pt.hasStripes && pt.opts >= 10 && pt.pat === "stripes" && pt.scale, pt);
    const sp = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); const row = []; for (let y = 60; y < 280; y += 2) { const d = g.getImageData(150, y, 1, 1).data; row.push(d[0] > 180 && d[1] < 90 ? "R" : d[1] > 120 && d[0] < 60 ? "G" : "?"); } return row.join(""); });
    check("…drawn: the box is red where the pattern is black, see-through (the green page shows) where it is white - bands down it", /R{2,}G{2,}R{2,}/.test(sp), sp.slice(0, 60));
    // merge mode
    const mg = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, P = S.layers.find((l) => l.name === "Pat"); E.setLayer(P, "move", (x) => { window.imageEditorInstance.E.dockers.xformLayer(x, [1, 0, 0, 1, 180, 0], []); }); E.setActive(S.layers.indexOf(P)); E.renderOptions(); const m = document.getElementById("ptpMerge"); m.value = "multiply"; m.dispatchEvent(new Event("change")); const g = E.flatten().getContext("2d"), d = [...g.getImageData(250, 100, 1, 1).data], d2 = [...g.getImageData(250, 140, 1, 1).data]; return { blend: P.blend, a: d, b: d2 }; });
    const dark = (p) => p[0] < 60 && p[1] < 60;
    check("Merge = Multiply: the layer's blend mode; red multiplied over the green page goes dark where solid", mg.blend === "multiply" && (dark(mg.a) || dark(mg.b)), mg);
    // feather edge Flat on the drop shadow
    const fe = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, Lh = S.layers.find((l) => l.name === "Shadowed");
      const ramp = () => { const g = E.flatten().getContext("2d"), v = []; for (let x = 520; x < 560; x += 2) v.push(g.getImageData(x, 140, 1, 1).data[0]); return v; };
      const before = ramp();
      E.setActive(S.layers.indexOf(Lh)); E.setTool("dropshadow"); E.renderOptions();
      const s = document.getElementById("pdsFe"), had = !!s; if (s) { s.value = "flat"; s.dispatchEvent(new Event("change")); }
      return { had, fedge: Lh.styles.shadow.fedge, before, after: ramp() };
    });
    const mids = (v) => v.filter((x) => x > 30 && x < 225).length;
    check("Drop shadow bar: Edge; Flat = the soft ramp becomes a hard band (far fewer in-between greys past the box's edge)", fe.had && fe.fedge === "flat" && mids(fe.after) < mids(fe.before) / 2 && mids(fe.before) >= 6, { b: fe.before, a: fe.after });
    // block shadow -> shape
    const bk = await ev(() => {
      const E = window.imageEditorInstance.E, S = E.S, B = S.layers.find((l) => l.name === "Sign"), n0 = S.undo.length;
      E.setActive(S.layers.indexOf(B)); E.setTool("dropshadow");
      const st = E.store && E.store.get ? 1 : 0; document.querySelectorAll("[data-dsk]").forEach((b) => { if (b.dataset.dsk === "block") b.click(); });
      const btn = document.getElementById("pdsBShape"); if (btn) btn.click();
      const N = S.layers.find((l) => l.name === "Sign block shadow");
      return { btn: !!btn, made: !!N, below: N && S.layers.indexOf(N) === S.layers.indexOf(B) - 1, fill: N && N.shape.fill, kind: N && N.shape.kind, subs: N && N.shape.path.subs.length, off: B.styles.blockShadow.on, undo: S.undo.length - n0, box: N && window.PCPath.bbox(N.shape.path) };
    });
    check("Block shadow ⤓ To shape: a vector shape “Sign block shadow” right under the layer, its colour, the style off, one undo step", bk.btn && bk.made && bk.below && bk.fill === "#333333" && bk.kind === "path" && bk.subs >= 1 && bk.off === false && bk.undo === 1, bk);
    check("…the shape covers the swept shadow (the sign's box swept ~42 px down-right at 135°, 60 px deep)", bk.box && bk.box.x < 625 && bk.box.x + bk.box.w > 815 && bk.box.y + bk.box.h > 195, bk.box);
    const px2 = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"); return [...g.getImageData(800, 180, 1, 1).data]; });
    check("…and it is drawn (dark grey down-right of the sign)", px2[0] < 80 && px2[1] < 80, px2);
    await p.screenshot({ path: "/tmp/transp3110.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
