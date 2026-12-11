#!/usr/bin/env node
/* bitGen Studio 3.328.0 against the RUNNING app (+ a real browser): ✂ EXPLODE - a yellow square with a bar subtracted through it (a shape
 * layer whose path has a boolean op): right-click its row in the Layers panel -> ✂ Explode into separate shapes is there (not for a plain
 * shape); clicked -> two shape layers "<name> 1" (top half) and "<name> 2" (bottom), the same yellow, each painting only its half; one
 * undo step puts the one shape back. Screenshot /tmp/ie3328.png */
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
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.explode && window.imageEditorInstance.E.reflect && window.imageEditorInstance.E.reflect.pickAt, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const r = await ev(() => {
      const E = window.imageEditorInstance.E, D = window.PCDoc, S = E.S, out = {};
      E.openDoc(600, 400, "explode3328.png", (g) => { g.fillStyle = "#203040"; g.fillRect(0, 0, 600, 400); });
      const sq = (x0, y0, x1, y1, op) => ({ closed: true, op, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) });
      const L = E.makeLayer("Cut square", 600, 400, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [sq(150, 80, 450, 320, "add"), sq(120, 180, 480, 220, "subtract")] }, fill: "#ffd000", fillOn: true, strokeOn: false }); D.rasterize(L); E.addLayer(L, "cut square");
      const P = E.makeLayer("Plain", 600, 400, "shape"); P.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [sq(10, 10, 60, 60, "add")] }, fill: "#00ff00", fillOn: true }); D.rasterize(P); E.addLayer(P, "plain");
      out.plainCan = E.explode.canExplode(P); E.setActive(S.layers.indexOf(L)); out.can = E.explode.canExplode(L);
      return out;
    });
    check("a square with a bar subtracted can be exploded; a plain square cannot", r.can === true && r.plainCan === false, r);
    const menuOf = async (name) => { await ev((name) => { const E = window.imageEditorInstance.E, i = E.S.layers.findIndex((x) => x.name === name); const row = document.querySelector('.kxlayer[data-i="' + i + '"]'); row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 300, clientY: 300 })); }, name); await p.waitForTimeout(300); return ev(() => [...document.querySelectorAll(".kxmenu div")].map((d) => d.textContent)); };
    const m1 = await menuOf("Plain"); await ev(() => document.querySelectorAll(".kxmenu").forEach((x) => x.remove()));
    const m2 = await menuOf("Cut square");
    check("right-click its Layers row: ✂ Explode into separate shapes is there (and not on the plain square's)", m2.some((t) => /✂ Explode into separate shapes/.test(t)) && !m1.some((t) => /Explode/.test(t)), { m1: m1.length, m2: m2.filter((t) => /Explode/.test(t)) });
    const u0 = await ev(() => window.imageEditorInstance.E.S.undo.length);
    await ev(() => [...document.querySelectorAll(".kxmenu div")].find((d) => /✂ Explode into separate shapes/.test(d.textContent)).click()); await p.waitForTimeout(500);
    const r2 = await ev((u0) => {
      const E = window.imageEditorInstance.E, S = E.S, ls = S.layers.filter((x) => /^Cut square/.test(x.name)), px = (L, x, y) => L.canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
      return { names: ls.map((x) => x.name).sort().join(), kinds: ls.map((x) => x.shape.kind + ":" + x.shape.fill).join(), undo: S.undo.length - u0,
        one: ls.find((x) => x.name === "Cut square 1"), a1: [px(ls.find((x) => x.name === "Cut square 1"), 300, 120), px(ls.find((x) => x.name === "Cut square 1"), 300, 280)], a2: [px(ls.find((x) => x.name === "Cut square 2"), 300, 120), px(ls.find((x) => x.name === "Cut square 2"), 300, 280)] };
    }, u0);
    check("✂ Explode: two shape layers (the same yellow) - 1 = the top half, 2 = the bottom half; one undo step", r2.names === "Cut square 1,Cut square 2" && r2.kinds === "path:#ffd000,path:#ffd000" && r2.a1[0] > 200 && r2.a1[1] === 0 && r2.a2[0] === 0 && r2.a2[1] > 200 && r2.undo === 1, r2);
    await p.screenshot({ path: "/tmp/ie3328.png" });
    const back = await ev(() => { const E = window.imageEditorInstance.E; E.undo(); return E.S.layers.filter((x) => /^Cut square/.test(x.name)).map((x) => x.name).join(); });
    check("Ctrl+Z: the one shape back", back === "Cut square", back);

    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
