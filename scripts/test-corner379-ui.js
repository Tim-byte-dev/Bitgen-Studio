#!/usr/bin/env node
/* bitGen Studio 3.379.0 against the RUNNING app (+ a real browser): ◎ LIVE CORNERS IN THE 📏 SKETCHER - real drags on the ◎ of a 2 × 1 m
 * face drawn on the ground (ext/pushpulldock/ppcorner.js). Tim: "can we add this to image-editor all shape /line/pen tools and sketcher":
 *   a click on the face picks it (✥ Move comes on) - four ◎ show         drag one inwards = a round corner (one undo step, Ctrl+Z back)
 *   Alt + drag = inverted round          Alt + double-click & drag = a chamfer          Shift + drag = every corner
 *   drag a rounded one back to its corner = sharp again          Esc while dragging = nothing changed
 *   Alt + click a rounded one = its kind changes          a pushed box's top shows none          saved + opened: the corners stay
 * Screenshot /tmp/corner379.png */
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
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const info = () => ev(() => {
    const S = H3PushPull.state, M = S.M, F = M.f.find((x) => x.nm === "c379") || M.f[0];
    return { n: F ? F.loops[0].length : 0, cr: F && F.cr ? F.cr.map((r) => ({ kind: r.kind, r: +r.r.toFixed(3), c: r.c })) : [], undo: S.undo.length, tool: S.T.name(),
      w: window.PPCorner.widgets().length, picked: (S.sel.f || []).length, msg: (document.getElementById("ppMsg") || {}).textContent || "", faces: M.f.length };
  });
  // the widget of the corner nearest the 3D point c: client coords + its corner's screen point
  const wAt = (c) => ev((c) => {
    const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(c);
    const ws = window.PPCorner.widgets(); if (!ws.length) return null;
    const w = ws.reduce((a, x) => (Math.hypot(x.cx - s[0], x.cy - s[1]) < Math.hypot(a.cx - s[0], a.cy - s[1]) ? x : a));
    return { x: r.left + w.x, y: r.top + w.y, cx: r.left + w.cx, cy: r.top + w.cy, rec: w.rec, kind: w.kind };
  }, c);
  const fresh = async () => {
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(500);
    await ev(() => {
      const S = H3PushPull.state, before = H3PushPull.snapshot(), F = PPGeo.addFace(S.M, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]); F.nm = "c379";
      H3PushPull.commit("face", before); H3PushPull.setSel({}); H3PushPull.tool("select");
      const V = S.V; V.view("iso"); V.frameBox ? V.frameBox({ min: [-0.3, -0.3, 0], max: [2.3, 1.3, 0.2] }) : V.extents();
    });
    await p.waitForTimeout(700);
    const mid = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([1, 0.5, 0]); return [r.left + s[0], r.top + s[1]]; });
    await p.mouse.click(mid[0], mid[1]); await p.waitForTimeout(700);
  };
  /** press on the widget, drag toward / away from the corner by k × (widget - corner) on screen */
  const drag = async (w, k, mods, o) => {
    for (const m of mods || []) await p.keyboard.down(m);
    const dx = (w.x - w.cx), dy = (w.y - w.cy), L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, d = (o && o.px) != null ? o.px : k * L;
    if (o && o.dbl) { await p.mouse.move(w.x, w.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(120); }
    await p.mouse.move(w.x, w.y); await p.mouse.down();
    await p.mouse.move(w.x + ux * d / 2, w.y + uy * d / 2, { steps: 4 }); await p.mouse.move(w.x + ux * d, w.y + uy * d, { steps: 4 });
    if (o && o.esc) { await p.keyboard.press("Escape"); await p.waitForTimeout(200); }
    await p.mouse.up(); for (const m of (mods || []).slice().reverse()) await p.keyboard.up(m); await p.waitForTimeout(500);
  };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPCorner && window.CornerGeo && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP"); localStorage.setItem("h3.dockmax.off", "1"); });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => document.getElementById("ppMaxBtn").click()); await p.waitForTimeout(2500);
    const had = await ev(() => fetch("/api/pushpull").then((r) => r.json()).then((j) => (j.models || []).map((m) => m.name || m)));   // the models made here are removed at the end

    await fresh(); let a = await info();
    check("a click on a flat face picks it (✥ Move comes on) and its four corners show a ◎ (CornerGeo + PPCorner loaded)", a.picked === 1 && a.tool === "move" && a.w === 4, a);
    const hud = await ev(() => { const h = document.getElementById("ppCornerHud"); if (!h) return 0; const g = h.getContext("2d"), d = g.getImageData(0, 0, h.width, h.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100 && d[i + 2] > 180 && d[i] < 120) n++; return n; });
    check("…drawn on the view (blue ◎ pixels on #ppCornerHud)", hud > 20, hud);
    let w = await wAt([0, 0, 0]);
    await drag(w, 0, [], { px: 12 }); a = await info();
    check("drag the (0,0) ◎ inwards: a ROUND corner - one record, the outline 10 points, ONE undo step", a.cr.length === 1 && a.cr[0].kind === "round" && a.cr[0].r > 0.02 && a.n === 10 && a.undo === 2, a);
    check("…the face stays picked, its corner still has a ◎ (4)", a.picked === 1 && a.w === 4, a);
    check("…and it says so (round + the radius)", /round/.test(a.msg) && /(cm|mm| m)/.test(a.msg), a.msg);
    const vl = await ev(() => [document.getElementById("ppVcbL").textContent, document.getElementById("ppVcb").value]);
    check("…the Measurements box shows ◎ Radius and the size", /Radius/.test(vl[0]) && /\d/.test(vl[1]), vl);
    await ev(() => { const b = document.getElementById("ppVcb"); b.focus(); b.value = ""; });
    await p.keyboard.type("10cm"); await p.keyboard.press("Enter"); await p.waitForTimeout(500); a = await info();
    check("typing 10cm + Enter right after: the radius is exactly 0.1 m - the same ONE undo step (replaced, not added)", a.cr.length === 1 && a.cr[0].r === 0.1 && a.undo === 2, a);
    await ev(() => document.getElementById("ppVcb").blur());
    const r1 = a.cr[0].r;
    w = await wAt([0, 0, 0]); await drag(w, 0, [], { px: 12 }); a = await info();
    check("drag the same ◎ further in: the radius grows, still one record (one more undo step)", a.cr.length === 1 && a.cr[0].r > r1 && a.undo === 3, a);
    w = await wAt([0, 0, 0]); await drag(w, 0, [], { px: -400 }); a = await info();
    check("drag it back past its corner: sharp again (no record, 4 points)", a.cr.length === 0 && a.n === 4, a);
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(400); a = await info();
    check("Ctrl+Z (↶): the rounded corner is back (its record too - undo keeps F.cr)", a.cr.length === 1 && a.cr[0].kind === "round", a);

    await fresh(); w = await wAt([2, 0, 0]); await drag(w, 3, ["Alt"]); a = await info();
    check("Alt + drag: an INVERTED round corner at (2,0)", a.cr.length === 1 && a.cr[0].kind === "inverted" && a.cr[0].c[0] === 2, a);
    w = await wAt([2, 0, 0]);
    await p.keyboard.down("Alt"); await p.mouse.move(w.x, w.y); await p.mouse.down(); await p.mouse.up(); await p.keyboard.up("Alt"); await p.waitForTimeout(500);
    a = await info();
    check("one Alt + click (no drag) on the inverted corner: it stays inverted (Alt alone = inverted), nothing added", a.cr.length === 1 && a.cr[0].kind === "inverted", a);
    await fresh(); w = await wAt([2, 1, 0]); await drag(w, 3, ["Alt"], { dbl: true }); a = await info();
    check("Alt + double-click & drag: a CHAMFER at (2,1) - two points instead of the corner (5 in all)", a.cr.length === 1 && a.cr[0].kind === "chamfer" && a.n === 5, a);
    w = await wAt([2, 1, 0]);
    await p.keyboard.down("Alt"); await p.mouse.move(w.x, w.y); await p.mouse.down(); await p.mouse.up(); await p.keyboard.up("Alt"); await p.waitForTimeout(500);
    a = await info();
    check("Alt + click on the chamfer: it becomes an inverted round, its size kept (one step)", a.cr.length === 1 && a.cr[0].kind === "inverted" && a.n > 5, a);

    await fresh(); const u0 = (await info()).undo; w = await wAt([0, 1, 0]); await drag(w, 3, ["Shift"]); a = await info();
    check("Shift + drag: EVERY corner rounded at once (four records) - one undo step", a.cr.length === 4 && a.cr.every((r) => r.kind === "round") && a.undo === u0 + 1, a);
    check("…the words give the real radius (at most half the short side: 50 cm), not the pointer's", /round 50 cm/.test(a.msg), a.msg);
    await p.screenshot({ path: "/tmp/corner379.png" });
    await ev(() => H3PushPull.save(true)); await p.waitForTimeout(800);
    const nm = await ev(() => H3PushPull.state.name);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(500);
    await ev((n) => H3PushPull.open(n), nm); await p.waitForTimeout(1500);
    a = await info();
    check("saved and opened again: the four rounded corners are still recorded (" + nm + ")", a.cr.length === 4, a);

    await fresh(); const u1 = (await info()).undo; w = await wAt([0, 0, 0]); await drag(w, 3, [], { esc: true }); a = await info();
    check("Esc while dragging: nothing changed (no record, no undo step)", a.cr.length === 0 && a.n === 4 && a.undo === u1, a);

    // a pushed box: the top's corners are the box's edges - no ◎
    await ev(() => { const S = H3PushPull.state, F = S.M.f[0]; const before = H3PushPull.snapshot(); PPGeo.pushPull(S.M, F.id, 0.5); H3PushPull.commit("push/pull", before); H3PushPull.setSel({}); });
    await p.waitForTimeout(500);
    const top = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen([1, 0.5, 0.5]); return [r.left + s[0], r.top + s[1]]; });
    await p.mouse.click(top[0], top[1]); await p.waitForTimeout(600); a = await info();
    check("a pushed box's top picked: no ◎ (its corners belong to the side faces too)", a.picked >= 1 && a.w === 0, a);
    check("no page errors", errs.length === 0, errs);
    await ev(() => { H3PushPull.state.dirty = false; clearTimeout(H3PushPull.state.saveT); return H3PushPull.newModel(); }); await p.waitForTimeout(1800);
    const gone = await ev(async (had) => { const j = await fetch("/api/pushpull").then((r) => r.json()); const mine = (j.models || []).map((m) => m.name || m).filter((n) => !had.includes(n));
      for (const n of mine) await fetch("/api/pushpull/" + encodeURIComponent(n), { method: "DELETE" }); return mine.length; }, had);
    console.log("(" + gone + " autosaved test models removed)");
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
