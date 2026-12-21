#!/usr/bin/env node
/* bitGen Studio 3.488.0 against the RUNNING app (+ a real browser, OpenCascade in the page) - Tim (21 Dec): "fillet works in sketcher, but
 * it doesn't show the changes in realtime. also when user selects an edge and presses f, go into fillet mode, if use presses c go in chamfer
 * mode, shift+c will be equal distance chamfer. double click on an edge will add a vertex to that edge on the point the mouse cursor is
 * pointing". A ⬚ box 1 m: click its top front edge, F = ◜ Fillet on it; the radius changed several times in a row - the preview is rebuilt
 * WHILE it changes (not only after it stops); Esc; C = ◺ two distances; Shift+C = one. A drawn square: double-click its edge = a vertex
 * there. (The browser part copied from test-pp319700-ui.js.) */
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
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting && !window.PPSurf.state.busy, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  const info = () => ev(() => {
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0, zx = -1e9;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); [a, b, c].forEach((q) => { zx = Math.max(zx, q[2]); }); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { vol: +v.toFixed(6), zmax: +zx.toFixed(4), tris: M.f.filter((F) => F.grp === so.gid).length, feats: so.body.features.map((f) => f.type + ":" + (f.dist || "")), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, loose: M.f.filter((F) => !F.grp).length,
      status: (document.getElementById("ppInfo") || {}).textContent || "", msg: (document.getElementById("ppMsg") || {}).textContent || "" };
  });
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const clear = () => ev(() => H3PushPull.setSel({}));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); }); await clear(); await p.waitForTimeout(600);
    const bb = await ev(() => { const M = H3PushPull.state.M, xs = M.v; return { mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const [x0, y0] = bb.mn, [x1, y1, H] = bb.mx, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const hov = async (w) => { const s = await scr(w); await p.mouse.move(s[0] - 15, s[1] + 5); await p.mouse.move(s[0], s[1], { steps: 3 }); await p.waitForTimeout(350); return ev(() => { const h = window.PPBrep.state.hover; return h ? { kind: h.kind, tris: h.gr ? h.gr[1] / 3 : null } : null; }); };
    const picks = () => ev(() => ({ auto: window.PPBrep.state.auto, k: window.PPBrep.picked().map((x) => x.kind), btn: [...document.querySelectorAll("#ppSolid button")].map((b) => b.textContent.trim()), selF: (H3PushPull.state.sel.f || []).length, msg: (document.getElementById("ppMsg") || {}).textContent || "" }));
    const ed = await scr([cx, y0, H]);
    const pickEdge = async () => { await ev(() => { if (window.PPSolid.sess()) window.PPSolid.cancel(); window.PPBrep.stop(); H3PushPull.tool("select"); }); await clear(); await p.waitForTimeout(300);
      await p.mouse.move(ed[0] - 10, ed[1] + 4); await p.mouse.move(ed[0], ed[1], { steps: 3 }); await p.waitForTimeout(350); await p.mouse.click(ed[0], ed[1]); await p.waitForTimeout(400);
      return ev(() => window.PPBrep.picked().map((x) => x.kind).join()); };
    const sess = () => ev(() => { const s = window.PPSolid.sess(); return s ? { type: s.type, d: { radius: s.d.radius, dist: s.d.dist, dist2: s.d.dist2, edges: s.d.edges, refs: (s.d.refs || []).length },
      labels: [...document.querySelectorAll("#ppSolid label, #ppSolid .sr span, #ppSolid .sl")].map((x) => x.textContent.trim()).filter(Boolean).slice(0, 20), html: (document.getElementById("ppSolid") || {}).textContent || "" } : null; });
    check("a click on the box's top front edge = that edge picked", (await pickEdge()) === "edge");
    await p.keyboard.press("f"); await idle();
    const f1 = await sess();
    check("F with the edge picked = ◜ Fillet on just that edge (the live session)", f1 && f1.type === "fillet" && f1.d.edges === "picked" && f1.d.refs === 1, f1);
    // live: the radius changed every 80 ms - previews built WHILE it changes (they used to wait for 220 ms of quiet)
    // (the build runs in the page's own thread - so the radii the preview was BUILT with are read from its key after each change)
    const live = await ev(async () => { const seen = new Set();
      for (const r of ["60", "70", "80", "90", "100", "110", "120", "130", "140", "150"]) { window.PPSolid.setField("radius", r); await new Promise((ok) => setTimeout(ok, 120)); const k = (window.PPSolid.sess() || {}).key; if (k) seen.add(JSON.parse(k).radius); }
      await new Promise((ok) => setTimeout(ok, 4000)); return { during: [...seen], radius: window.PPSolid.sess().d.radius, key: window.PPSolid.sess().key }; });
    check("realtime: the fillet's preview is rebuilt while the radius keeps changing (several radii built during the changes, not only the last), the last value wins", live.during.filter((r) => r !== "150").length >= 2 && live.radius === "150" && /"radius":"150"/.test(live.key || ""), live);
    await ev(() => window.PPSolid.cancel()); await idle();
    check("(Esc / ✕ - nothing kept)", (await ev(() => H3PushPull.state.M.solids[0].body.features.filter((f) => f.type === "fillet").length)) === 0);
    await pickEdge(); await p.keyboard.press("c"); await idle();
    const c1 = await sess();
    check("C = ◺ Chamfer with TWO distances: Distance + Distance 2 (twice it) + ⇄ Swap sides in its panel", c1 && c1.type === "chamfer" && c1.d.dist2 && +c1.d.dist2 > +c1.d.dist && /Distance 2/.test(c1.html) && /Swap sides/.test(c1.html), c1 && { d: c1.d, html: c1.html.slice(0, 300) });
    await ev(() => window.PPSolid.ok()); await idle();
    const ch = await ev(() => { const f = H3PushPull.state.M.solids[0].body.features.find((x) => x.type === "chamfer"); return f ? { dist: f.dist, dist2: f.dist2, label: window.PPSolid.labelOf(f) } : null; });
    check("…✓ OK: the chamfer kept with both distances (its timeline name says d × d2)", ch && ch.dist2 && / × /.test(ch.label), ch);
    await ev(() => { const s = H3PushPull.state; s.undo.length && H3PushPull.undo && H3PushPull.undo(); }); await idle();
    await pickEdge(); await p.keyboard.down("Shift"); await p.keyboard.press("C"); await p.keyboard.up("Shift"); await idle();
    const c2 = await sess();
    check("Shift+C = ◺ Chamfer, one distance (equal) - no Distance 2", c2 && c2.type === "chamfer" && c2.d.dist2 == null && !/Distance 2/.test(c2.html), c2 && { d: c2.d });
    await ev(() => window.PPSolid.cancel()); await idle();
    // nothing picked: C is still the circle tool
    await ev(() => { window.PPBrep.stop(); H3PushPull.setSel({}); }); await p.mouse.move(ed[0] + 200, ed[1] - 200); await p.keyboard.press("c"); await p.waitForTimeout(300);
    check("nothing picked: C is the ◯ circle tool as before (no chamfer)", (await ev(() => !window.PPSolid.sess() && H3PushPull.state.T.name() !== "select")) === true, await ev(() => H3PushPull.state.T.name()));
    await ev(() => H3PushPull.tool("select"));
    // a drawn square: double-click its edge = a vertex there
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const M = H3PushPull.state.M, G = window.PPGeo; G.addFace(M, [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]]); H3PushPull.commit && H3PushPull.commit("t", null); const V = H3PushPull.state.V; V.view("top"); V.extents(); V.draw && V.draw(); H3PushPull.tool("select"); });
    await p.waitForTimeout(800);
    const nv0 = await ev(() => H3PushPull.state.M.v.length), at = await scr([0.5, 0, 0]);
    await p.mouse.move(at[0], at[1]); await p.mouse.dblclick(at[0], at[1]); await p.waitForTimeout(600);
    const vx = await ev(() => { const M = H3PushPull.state.M, F = M.f[0]; return { n: M.v.length, loop: F ? F.loops[0].length : 0, near: M.v.some((q) => Math.abs(q[1]) < 1e-6 && q[0] > 0.3 && q[0] < 0.7), msg: (document.getElementById("ppMsg") || {}).textContent || "" }; });
    check("double-click on the square's bottom edge (a quarter of the way along) = a vertex there - in the face's border (5 corners), one undo step", vx.n === nv0 + 1 && vx.loop === 5 && vx.near, { nv0, vx });
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
