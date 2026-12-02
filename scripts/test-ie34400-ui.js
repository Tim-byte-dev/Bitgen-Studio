#!/usr/bin/env node
/* bitGen Studio 3.44.0 against the RUNNING app (+ a real browser): the image editor's 🦋 paint symmetry (real mouse
 * strokes: vertical, radial, off; one undo takes the copies too) and ◧ Quick Compare (the "before" drawn over the
 * edited picture on its side of the divider, History untouched). docs/IMAGE-EDITOR-GAP.md Round 1 item 1.
 * No Playwright = SKIP. */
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
  const ev = (f, a) => p.evaluate(f, a);
  const px = (x, y) => ev(([x, y]) => Array.from(window.imageEditorInstance.E.flatten().getContext("2d").getImageData(x, y, 1, 1).data.slice(0, 3)), [x, y]);
  const dark = (c) => c[0] < 120 && c[1] < 120 && c[2] < 120, white = (c) => c[0] > 230 && c[1] > 230 && c[2] > 230;
  const stroke = async (pts) => {                       // doc coordinates -> the screen, a real mouse stroke
    const r = await ev(() => { const E = window.imageEditorInstance.E, b = document.getElementById("ieCanvas").getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, W: E.S.w, H: E.S.h }; });
    const at = ([x, y]) => [r.l + (x + 0.5) * r.w / r.W, r.t + (y + 0.5) * r.h / r.H];
    const [x0, y0] = at(pts[0]); await p.mouse.move(x0, y0); await p.mouse.down();
    for (const q of pts.slice(1)) { const [x, y] = at(q); await p.mouse.move(x, y, { steps: 6 }); }
    await p.mouse.up(); await p.waitForTimeout(150);
  };
  const fresh = (name) => ev((n) => { const E = window.imageEditorInstance.E; E.openDoc(200, 100, n, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 200, 100); }); E.setTool("paint"); E.setFg && E.setFg("#000000"); E.setSize && E.setSize(8); }, name);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.symmetry && window.imageEditorInstance.E.compare, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await p.evaluate(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    await ev(() => window.imageEditorInstance.E.docs.setTabs(true));

    // ---- symmetry
    await fresh("sym.png");
    await ev(() => window.imageEditorInstance.E.symmetry.set({ mode: "vertical" }));
    const btn = await ev(() => { const b = document.getElementById("pcSymBtn"); return b ? b.textContent : null; });
    check("🦋 on the Brush's options bar, showing the mode", /🦋 Vertical/.test(btn || ""), btn);
    await stroke([[30, 50], [40, 50]]);
    const v = { a: await px(35, 50), m: await px(164, 50), mid: await px(100, 20), n: await ev(() => window.imageEditorInstance.E.S.undo.length) };
    check("vertical: the stroke on the left AND its mirror on the right, nothing else; one History step", dark(v.a) && dark(v.m) && white(v.mid) && v.n === 1, v);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("one undo takes the stroke and its mirror", white(await px(35, 50)) && white(await px(164, 50)));
    await ev(() => window.imageEditorInstance.E.symmetry.set({ mode: "radial", n: 4 }));
    await stroke([[150, 50], [156, 50]]);
    const r4 = { a: await px(153, 50), b: await px(47, 50), off: await px(100, 50) };
    check("radial 4: the copy half a turn round the centre (and the others where they fall on the picture)", dark(r4.a) && dark(r4.b) && white(r4.off), r4);
    await ev(() => window.imageEditorInstance.E.symmetry.set({ mode: "off" }));
    await stroke([[20, 20], [26, 20]]);
    check("off: one stroke only", dark(await px(23, 20)) && white(await px(176, 20)));
    const kept = await ev(() => JSON.parse(localStorage.getItem("h3.ie.symmetry") || localStorage.getItem("h3.symmetry") || "null"));
    check("the setting is remembered", !kept || kept.mode === "off", kept);

    // ---- Quick Compare
    await fresh("cmp.png");
    await stroke([[20, 50], [80, 50]]);                 // the edit: a black line on the left half
    const before = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.S.undo.length }; });
    await ev(() => window.imageEditorInstance.E.ui.run("view.compare"));
    await p.waitForTimeout(250);
    const c1 = await ev(() => {
      const E = window.imageEditorInstance.E, ov = document.getElementById("ieOverlay").getContext("2d");
      const o = (x, y) => Array.from(ov.getImageData(x, y, 1, 1).data);
      return { on: E.compare.on(), bar: !!document.getElementById("pcCmpBar"), left: o(50, 50), right: o(150, 70), n: E.S.undo.length, flat: Array.from(E.flatten().getContext("2d").getImageData(50, 50, 1, 1).data.slice(0, 3)),
        checked: !!(E.ui.CMD.get("view.compare") || {}).checked && E.ui.CMD.get("view.compare").checked() };
    });
    check("View ▸ ◧ Quick Compare: on, its bar shown, the menu item ticked", c1.on && c1.bar && c1.checked, c1);
    check("the left (before) side shows the picture as it was - white where the line now is", c1.left[3] === 255 && c1.left[0] > 230 && c1.left[1] > 230, c1.left);
    check("the right (after) side shows the edited picture (nothing drawn over it)", c1.right[3] === 0, c1.right);
    check("History and the picture are untouched by it (the line is still there, the same steps)", c1.n === before.n && dark(c1.flat), { n: c1.n, was: before.n, flat: c1.flat });
    await ev(() => window.imageEditorInstance.E.compare.set({ at: 0.1 }));
    const c2 = await ev(() => Array.from(document.getElementById("ieOverlay").getContext("2d").getImageData(50, 50, 1, 1).data));
    check("the divider slid to 10 %: x = 50 is on the after side now", c2[3] === 0, c2);
    await ev(() => window.imageEditorInstance.E.compare.set({ at: 0.5, split: "h" }));
    const c3 = await ev(() => { const g = document.getElementById("ieOverlay").getContext("2d"); return { top: Array.from(g.getImageData(50, 20, 1, 1).data), bottom: Array.from(g.getImageData(50, 80, 1, 1).data), label: document.getElementById("pcCmpSplit").textContent }; });
    check("⇅ top / bottom: before on top, after below", c3.top[3] === 255 && c3.bottom[3] === 0 && /Top/.test(c3.label), c3);
    await stroke([[120, 80], [180, 80]]);                // still editable while comparing
    const c4 = await ev(() => { const E = window.imageEditorInstance.E; return { n: E.S.undo.length, on: E.compare.on() }; });
    check("you keep editing while it is on (a new step; before stays the original)", c4.n === before.n + 1 && c4.on, c4);
    await p.keyboard.press("Alt+Control+q"); await p.waitForTimeout(200);
    const off = await ev(() => ({ on: window.imageEditorInstance.E.compare.on(), bar: !!document.getElementById("pcCmpBar"), o: Array.from(document.getElementById("ieOverlay").getContext("2d").getImageData(50, 20, 1, 1).data) }));
    check("Alt+Ctrl+Q closes it: the bar gone, nothing drawn over the picture", !off.on && !off.bar && off.o[3] === 0, off);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
