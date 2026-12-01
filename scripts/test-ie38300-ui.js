#!/usr/bin/env node
/* bitGen Studio 3.83.0 against the RUNNING app (+ a real browser): + Preset Cube; a red square on the left face, the right
 * face dark. ⎘ Stamp: a real Alt+click on the square, a real stroke from the left face ACROSS THE FOLD onto the right face
 * (stamped on both); Heal Off copies the raw red onto the dark face, Heal On (redone after Ctrl+Z) darkens it there;
 * 🖌 Brush: a real green stroke across the fold - on both faces; Ctrl+Z takes it back. Screenshot /tmp/vp383.png */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.vanish && window.imageEditorInstance.E.vanish.extract, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    const geo = await ev(() => {
      const E = window.imageEditorInstance.E, P = window.PCVanish;
      E.openDoc(600, 400, "cube.png", (g) => { g.fillStyle = "#e8e8e8"; g.fillRect(0, 0, 600, 400); });
      E.ui.run("flt.vanish"); document.getElementById("vpPre").value = "cube"; document.getElementById("vpPreAdd").click();
      const ps = E.vanish.planes(), L = P.planeOf(ps[0].q), Rr = P.planeOf(ps[1].q);
      const red = P.toPic(L, L.W * 0.4, L.H * 0.5), right = P.toPic(Rr, Rr.W * 0.5, Rr.H * 0.5), edge = P.toPic(L, L.W, L.H * 0.5);
      // the picture: a red square on the left face, the right face dark
      const g = E.S.layers[0].canvas.getContext("2d"); g.fillStyle = "#505050"; g.beginPath(); ps[1].q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.fill();
      g.fillStyle = "#d00000"; g.fillRect(red[0] - 9, red[1] - 9, 18, 18); E.S.layers[0].ver = (E.S.layers[0].ver || 0) + 1; E.refresh();
      return { red, right, edgeL: P.toPic(L, L.W * 0.8, L.H * 0.5), edgeR: P.toPic(Rr, Rr.W * 0.25, Rr.H * 0.5), edge, qL: ps[0].q, qR: ps[1].q };
    });
    await p.waitForTimeout(200);
    const T = async (x, y) => { const v = await ev(() => { const s = window.imageEditorInstance.state; return { z: s.zoom, x: s.panX, y: s.panY }; }); const r = await p.locator("#ieStage").boundingBox(); return [r.x + v.x + x * v.z, r.y + v.y + y * v.z]; };
    const idle = () => p.waitForFunction(() => !window.imageEditorInstance.E.vanish.state().busy, null, { timeout: 60000 });
    const stroke = async (pts) => { const a = await T(pts[0][0], pts[0][1]); await p.mouse.move(a[0], a[1]); await p.mouse.down(); for (const q of pts.slice(1)) { const c = await T(q[0], q[1]); await p.mouse.move(c[0], c[1], { steps: 8 }); } await p.mouse.up(); await idle(); await p.waitForTimeout(120); };
    const onFaces = (test) => ev(([qL, qR, test]) => {
      const R = window.imageEditorInstance.E.vanish.render(), d = R.getContext("2d").getImageData(0, 0, 600, 400).data, inQ = window.PCVanish.inQuad, f = new Function("r", "g", "b", "a", "return " + test);
      let l = 0, r = 0; for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const i = (y * 600 + x) * 4; if (!f(d[i], d[i + 1], d[i + 2], d[i + 3])) continue; if (inQ(qL, x, y)) l++; else if (inQ(qR, x, y)) r++; } return { l, r }; }, [geo.qL, geo.qR, test]);
    await p.locator('[data-vpm="stamp"]').click(); await p.waitForTimeout(100);
    const bar = await ev(() => ["vpSize", "vpSHeal", "vpSample"].map((id) => !!document.getElementById(id)));
    check("⎘ Stamp's bar: Size … Heal (Off / On / Luminance), Sample", bar.every(Boolean), bar);
    await ev(() => { const s = document.getElementById("vpSize"); s.value = "40"; s.dispatchEvent(new Event("change")); const h = document.getElementById("vpHard"); h.value = "90"; h.dispatchEvent(new Event("change")); });
    const a0 = await T(geo.red[0], geo.red[1]); await p.keyboard.down("Alt"); await p.mouse.click(a0[0], a0[1]); await p.keyboard.up("Alt"); await p.waitForTimeout(100);
    check("a real Alt+click sets the source on the left face", await ev(() => !!window.imageEditorInstance.E.vanish.state().srcPt));
    // 1 a stroke from the left face across the fold onto the right face
    await stroke([geo.edgeL, geo.edge, geo.edgeR]);
    const s1 = await onFaces("a > 200");
    check("a real stamp stroke goes ACROSS THE FOLD - stamped on both faces", s1.l > 150 && s1.r > 150, s1);
    await p.locator("#ieStage").focus(); await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("Ctrl+Z takes the stroke back", (await onFaces("a > 0")).l + (await onFaces("a > 0")).r === 0);
    // 2 the red square stamped onto the dark right face: Heal Off, then (after Ctrl+Z) Heal On
    const redAt = () => ev(([x, y]) => Array.from(window.imageEditorInstance.E.vanish.render().getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1).data), [geo.right[0], geo.right[1]]);
    const near = [geo.right[0] + 2, geo.right[1] + 1];
    await ev(() => { const S = window.imageEditorInstance.E.vanish.state(); S.srcPt.at = window.PCVanish.toPlane(window.PCVanish.planeOf(window.imageEditorInstance.E.vanish.planes()[0].q), ...S.srcPt.pic); });
    await stroke([geo.right, near]);
    const raw = await redAt();
    await p.locator("#ieStage").focus(); await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    await ev(() => { const s = document.getElementById("vpSHeal"); s.value = "on"; s.dispatchEvent(new Event("change")); });
    await stroke([geo.right, near]);
    const healed = await redAt();
    check("Heal Off: the raw red copied onto the dark face; Heal On: the same stroke darkened by the face's light (still reddish)", raw[0] > 180 && raw[1] < 60 && healed[0] < raw[0] - 40 && healed[0] > healed[1] + 30, { raw, healed });
    await p.screenshot({ path: "/tmp/vp383.png" });
    await p.locator("#ieStage").focus(); await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    // 3 the brush across the fold
    await p.locator('[data-vpm="brush"]').click(); await p.waitForTimeout(100);
    await ev(() => { const c = document.getElementById("vpBCol"); c.value = "#00ff00"; c.dispatchEvent(new Event("change")); });
    await stroke([geo.edgeL, geo.edge, geo.edgeR]);
    const s3 = await onFaces("g > 200 && r < 60 && a > 200");
    check("🖌 a real green brush stroke goes across the fold - green on both faces", s3.l > 150 && s3.r > 150, s3);
    const sizes = await ev(([L, R]) => { const d = window.imageEditorInstance.E.vanish.render().getContext("2d").getImageData(0, 0, 600, 400).data, col = (x) => { let n = 0; for (let y = 0; y < 400; y++) { const i = (y * 600 + x) * 4; if (d[i + 1] > 200 && d[i + 3] > 200) n++; } return n; }; return { l: col(Math.round(L[0])), r: col(Math.round(R[0])) }; }, [geo.edgeL, geo.edgeR]);
    check("...the stroke is as wide as the brush on each face (about 40 px)", sizes.l > 20 && sizes.l < 70 && sizes.r > 20 && sizes.r < 70, sizes);
    await p.locator("#ieStage").focus(); await p.keyboard.press("Control+z"); await p.waitForTimeout(150);
    check("Ctrl+Z takes the brush stroke back", ((s) => s.l + s.r)(await onFaces("g > 200 && r < 60 && a > 200")) === 0);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
