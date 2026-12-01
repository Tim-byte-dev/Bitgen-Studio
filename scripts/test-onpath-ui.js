#!/usr/bin/env node
/* bitGen Studio — 3.25.0 in a REAL browser: ↝ ON A PATH (ext/imageeditdock/pconpath.js) - right-click a text ▸ ↝ Add Text to
 * Path, then click the path; the same with a layer (a pattern of it along the path); the pattern properties in Properties;
 * the Move tool drags the object ALONG its path and the release is its new start.
 * Tim (verbatim): "allow user to select text right click add text to path then click the path, do the same with layers , in
 * properties of text or layer that has been added to a path add the pattern properties, if user clicks an object and drages
 * on the path move the object along the path , make the new start position when user releases the drag"
 * Against the running app (H3_URL, default the e2e server on :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the pen / paths browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); }
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1700, height: 1050 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    try { await fetch(URL_ + "api/docker-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ docks: { imageeditdock: { state: "open", hidden: false, maximized: false } } }) }); } catch { /* older */ }
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.pen && window.PCPath, null, { timeout: 60000 });
    await p.evaluate(() => { const E = window.imageEditorInstance.E; if (E.selHl) E.selHl.hold(true); });   // 2.470.0: these draw and then keep using the tool (no switch to the Move tool after drawing)
    await p.waitForTimeout(1000);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(900);
    await ev(() => { const E = window.imageEditorInstance.E; E.setBg("#ffffff"); E.setFg("#ff0000"); });
    await p.click('#pcMenus .mi[data-menu="File"]'); await p.waitForTimeout(120); await p.click('.kxmenu [data-cmd="file.new"]'); await p.waitForTimeout(200);
    await p.fill(".kxdlg.pcd #pdW", "600"); await p.fill(".kxdlg.pcd #pdH", "400"); await p.click(".kxdlg.pcd .ok"); await p.waitForTimeout(400);
    await ev(() => { const E = window.imageEditorInstance.E; E.ui.showTab("pcPaths"); });
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const click = async (x, y, mods) => { await p.waitForTimeout(120); const [a, c] = await T(x, y); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.click(a, c); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(60); };
    const drag = async (x0, y0, x1, y1, mods, steps) => { await p.waitForTimeout(120); const [a, c] = await T(x0, y0), [d, e] = await T(x1, y1); for (const m of mods || []) await p.keyboard.down(m); await p.mouse.move(a, c); await p.mouse.down(); await p.mouse.move(d, e, { steps: steps || 8 }); await p.mouse.up(); for (const m of mods || []) await p.keyboard.up(m); await p.waitForTimeout(80); };
    const key = async (k) => { await p.locator("#ieStage").focus(); await p.keyboard.press(k); await p.waitForTimeout(80); };
    const I = () => "window.imageEditorInstance";
    void I;
    // the work path: a line from (50, 300) to (550, 300); a text and a red square
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S, D = E.D;
      const pt = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y });
      S.work = { subs: [{ closed: false, op: "add", pts: [pt(50, 300), pt(550, 300)] }] }; S.ptarget = null;
      const R = E.makeLayer("Red", S.w, S.h); const g = R.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(20, 20, 40, 40); E.addLayer(R, "red", false);
      const L = E.makeLayer("Wave", S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: "WAVE", x: 100, y: 100, size: 40, color: "#0000ff", align: "center" }); D.rasterize(L); E.addLayer(L, "text", false);
      E.setTool("move"); });
    const st = () => ev(() => { const S = window.imageEditorInstance.state, A = S.layers[S.active]; return { tool: S.tool, n: S.layers.length, undo: S.undo.length, name: A && A.name,
      path: A && A.text && A.text.path ? JSON.parse(JSON.stringify(A.text.path)) : null, repeat: A && A.repeat ? JSON.parse(JSON.stringify(A.repeat)) : null }; });
    const rgba = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data), [x, y]);
    const anyRed = (x0, y0, w, h) => ev(([x0, y0, w, h]) => { const d = window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x0, y0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60) n++; return n; }, [x0, y0, w, h]);
    const anyBlue = (x0, y0, w, h) => ev(([x0, y0, w, h]) => { const d = window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x0, y0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 180 && d[i] < 80 && d[i + 1] < 80) n++; return n; }, [x0, y0, w, h]);

    /* 1 right-click the text on the picture ▸ ↝ Add Text to Path, then click the path */
    const [tx, ty] = await T(100, 118);
    await p.mouse.click(tx, ty, { button: "right" }); await p.waitForTimeout(250);
    const items = await ev(() => [...document.querySelectorAll('.kxmenu [data-cmd]')].map((x) => x.dataset.cmd));
    check("right-click on the picture: ↝ Add Text to Path and ↝ Add Layer to Path are in the menu", items.includes("layer.addtexttopath") && items.includes("layer.addtopath"), items);
    await p.click('.kxmenu [data-cmd="layer.addtexttopath"]'); await p.waitForTimeout(150);
    let s = await st();
    check("...it asks for the path: the 'click the path' tool is on", s.tool === "onpathpick", s.tool);
    await click(300, 200);       // not on the path
    s = await st();
    check("a click off the paths: still choosing (nothing changed)", s.tool === "onpathpick" && !s.path, s);
    await click(300, 301);
    s = await st();
    check("clicking the path: the text's letters follow it (a curve copied from the path, start 0 %, the tool back to Move)", s.tool === "move" && s.path && s.path.kind === "curve" && s.path.pts.length >= 2 && s.path.offset === 0 && s.path.pat && s.path.pat.count === 1, s);
    check("...the letters now sit on the path (blue near y 290) and not where the text was", (await anyBlue(40, 260, 200, 45)) > 40 && (await anyBlue(40, 60, 140, 50)) === 0);

    /* 2 drag the text ALONG the path: the release is the new start */
    const u0 = (await st()).undo;
    const first = await ev(() => { const S = window.imageEditorInstance.state, A = S.layers[S.active], pp = window.PCText.pathPlaces(A.text, A.canvas.getContext("2d")); const q = pp.places[1]; return [q.x, q.y - 10]; });
    await drag(first[0], first[1], first[0] + 200, first[1] - 60);
    s = await st();
    check("Move: press on the text, drag - it slides along the path (200 px of 500 = 40 %), one undo step; it stays on the path", Math.abs(s.path.offset - 40) < 3 && s.undo === u0 + 1 && (await anyBlue(240, 260, 200, 45)) > 40 && (await anyBlue(40, 260, 150, 45)) === 0, { off: s.path.offset, undo: [u0, s.undo] });

    /* 3 Properties ▸ ↝ On the path: Number 3, to 70 % */
    await ev(() => { window.imageEditorInstance.E.ui.showTab && window.imageEditorInstance.E.ui.showTab("pcProps"); window.imageEditorInstance.E.ui.props(); });
    const has = await ev(() => !!document.getElementById("ppOnPath") && !!document.getElementById("ppOpN"));
    check("Properties shows ↝ On the path (Number, From / To, Size) for the text", has);
    await ev(() => { const n = document.getElementById("ppOpN"); n.value = "3"; n.dispatchEvent(new Event("change")); });
    await ev(() => { const b = document.getElementById("ppOpB"); b.value = "70"; b.dispatchEvent(new Event("change")); });
    s = await st();
    const chars = await ev(() => { const S = window.imageEditorInstance.state, A = S.layers[S.active]; return window.PCText.pathPlaces(A.text, A.canvas.getContext("2d")).places.filter((q) => q.on).length; });
    check("...Number 3, to 70 %: the text three times along the path", s.path.pat.count === 3 && s.path.pat.end === 70 && chars === 12, { pat: s.path.pat, chars });

    /* 4 a layer: ↝ Add Layer to Path (the Layers panel's right-click), then the path */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Red")); });
    await ev(() => window.imageEditorInstance.E.ui.run("layer.addtopath"));
    await click(300, 299);
    s = await st();
    check("↝ Add Layer to Path: a pattern of it on the path (To path, one copy, at the start); the original hidden", s.repeat && s.repeat.o.type === "topath" && s.repeat.o.count === 1 && s.repeat.o.start === 0 && s.repeat.path.k === "work"
      && (await anyRed(30, 280, 40, 40)) > 300 && (await anyRed(15, 15, 50, 50)) === 0, s.repeat);
    const u1 = (await st()).undo;
    await drag(50, 300, 300, 330);
    s = await st();
    check("Move: drag the copy along the path - released at 50 %, that is its new start (one undo step)", Math.abs(s.repeat.o.start - 50) < 2 && s.undo === u1 + 1 && (await anyRed(280, 280, 40, 40)) > 300 && (await anyRed(30, 280, 40, 40)) === 0, { o: s.repeat.o, undo: [u1, s.undo] });
    await ev(() => window.imageEditorInstance.E.ui.props());
    await ev(() => { const n = document.getElementById("ppOpN"); n.value = "4"; n.dispatchEvent(new Event("change")); });
    s = await st();
    check("Properties ▸ ↝ On the path: Number 4 - four copies from the start to the end", s.repeat.o.count === 4 && (await anyRed(530, 280, 40, 40)) > 200, s.repeat.o);

    /* 5 Esc cancels the choosing; Alt-drag still moves a text the old way */
    await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.setActive(S.layers.findIndex((l) => l.name === "Wave")); E.ui.run("layer.addtexttopath"); });
    await key("Escape");
    check("Esc cancels choosing the path", (await st()).tool === "move");
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
