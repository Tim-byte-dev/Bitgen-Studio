#!/usr/bin/env node
/* bitGen Studio 3.197.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ➤ SELECT PICKS A SOLID'S FACE, EDGE
 * OR CORNER STRAIGHT AWAY + ▭ WINDOW / CROSSING BOXES (B3 - Tim's cases: faces / edges needed ◇ Pick first; no window / crossing
 * box). A ⬚ box 1 m: the pointer lights the face / the edge / the corner it is over; a click picks that (the panel's actions -
 * ⇧ Push/Pull for a face, ◜ Fillet picked for an edge); Shift+click adds; an edge picked + ◜ Fillet picked + ✓ OK = a fillet of
 * just that edge; a double-click = the whole solid; Esc clears. Two drawn squares + the box: a window box round one square picks
 * only it; a crossing box touching the other square and the box picks both (the box as one thing). Screenshot /tmp/pp3197.png */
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
    const hf = await hov([cx + 0.15, cy - 0.1, H]), he = await hov([cx, y0, H]), hc = await hov([x1, y0, H]);
    check("➤ the pointer over the box lights what a click picks: the top face (its 2 triangles) / an edge / a corner", hf && hf.kind === "face" && hf.tris === 2 && he && he.kind === "edge" && hc && hc.kind === "vertex", { hf, he, hc });
    const top = await scr([cx + 0.15, cy - 0.1, H]);
    await p.mouse.move(top[0], top[1]); await p.mouse.click(top[0], top[1]); await p.waitForTimeout(500);
    const k1 = await picks();
    check("a click on the top = that FACE picked (no ◇ mode): the panel offers ⇧ Push/Pull, ⧈ Offset", k1.auto && k1.k.join() === "face" && k1.btn.includes("⇧ Push/Pull") && k1.btn.includes("⧈ Offset") && /1 face of Box 1 picked/.test(k1.msg), k1);
    const side = await ev(() => { const M = H3PushPull.state.M, V = H3PushPull.state.V, so = M.solids[0], G = window.PPGeo, r = V.canvas.getBoundingClientRect();
      const c = M.f.filter((F) => F.grp === so.gid).map((F) => ({ F, n: G.faceNormal(M, F) })).filter((x) => Math.abs(x.n[2]) < 0.1).map((x) => { const P = x.F.loops[0].map((i) => M.v[i]), m = [0, 1, 2].map((k) => (P[0][k] + P[1][k] + P[2][k]) / 3), s = V.screen(m); return [r.left + s[0], r.top + s[1], s[2]]; });
      return c.sort((u, v) => u[2] - v[2])[0]; });
    await p.keyboard.down("Shift"); await p.mouse.move(side[0], side[1]); await p.mouse.click(side[0], side[1]); await p.keyboard.up("Shift"); await p.waitForTimeout(400);
    const k2 = await picks();
    check("Shift+click a side face = 2 faces picked", k2.k.join() === "face,face", k2);
    const ed = await scr([cx, y0, H]);
    await p.mouse.move(ed[0], ed[1]); await p.mouse.click(ed[0], ed[1]); await p.waitForTimeout(400);
    const k3 = await picks();
    check("a click on an edge = that EDGE picked (the faces go): ◜ Fillet picked / ◺ Chamfer picked in the panel", k3.k.join() === "edge" && k3.btn.includes("◜ Fillet picked") && k3.btn.includes("◺ Chamfer picked"), k3);
    await p.screenshot({ path: "/tmp/pp3197.png" });
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((b) => b.textContent.trim() === "◜ Fillet picked").click()); await idle();
    await ev(() => window.PPSolid.setField("radius", "100")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info();
    check("◜ Fillet picked + ✓ OK = a fillet of just that edge (r 100 mm: 1 − (1 − π/4)·0.01 m³)", a1.feats.length === 2 && /^fillet/.test(a1.feats[1]) && Math.abs(a1.vol - (1 - (1 - Math.PI / 4) * 0.01)) < 6e-4, a1);
    await clear(); await ev(() => window.PPBrep.clearAuto());
    const mid = await scr([cx + 0.1, cy - 0.1, H]);
    await p.mouse.move(mid[0], mid[1]); await p.mouse.dblclick(mid[0], mid[1]); await p.waitForTimeout(500);
    const k4 = await picks(), all = await ev(() => H3PushPull.state.M.f.filter((F) => F.grp === H3PushPull.state.M.solids[0].gid).length);
    check("double-click = the whole solid (all its faces picked, no part picked)", !k4.auto && k4.selF === all && /the whole solid/.test(k4.msg), { k4, all });
    await p.mouse.click(mid[0], mid[1]); await p.waitForTimeout(300); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    check("Esc clears the parts picked", !(await ev(() => window.PPBrep.state.auto)));
    // ▭ boxes: two squares drawn beside the box
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(); window.PPGeo.addFace(s.M, [[-3, 0, 0], [-2.5, 0, 0], [-2.5, 0.5, 0], [-3, 0.5, 0]]); window.PPGeo.addFace(s.M, [[-1.8, 0, 0], [-1.3, 0, 0], [-1.3, 0.5, 0], [-1.8, 0.5, 0]]); P.commit("t", b0); P.setSel({}); s.V.view("top"); s.V.extents(); H3PushPull.tool("select"); });
    await p.waitForTimeout(600);
    const sqA = await ev(() => H3PushPull.state.M.f.find((F) => !F.grp && H3PushPull.state.M.v[F.loops[0][0]][0] < -2.4).id), sqB = await ev(() => H3PushPull.state.M.f.find((F) => !F.grp && H3PushPull.state.M.v[F.loops[0][0]][0] > -2).id);
    const A0 = await scr([-3.1, 0.6, 0]), A1 = await scr([-2.4, -0.1, 0]);
    await p.mouse.move(Math.min(A0[0], A1[0]), Math.min(A0[1], A1[1])); await p.mouse.down(); await p.mouse.move(Math.max(A0[0], A1[0]), Math.max(A0[1], A1[1]), { steps: 8 });
    const look = await ev(() => { const e = document.getElementById("ppBoxSel"); return e ? e.style.borderStyle || e.style.border : null; });
    await p.mouse.up(); await p.waitForTimeout(400);
    const w1 = await ev(() => H3PushPull.state.sel.f.slice());
    check("▭ a WINDOW box (left → right, a solid outline) round one square = only that square", w1.length === 1 && w1[0] === sqA && /solid/.test(String(look)), { w1, sqA, look });
    const B0 = await scr([-1.5, 0.1, 0]), B1 = await scr([x1 + 0.3, cy, 0]);                  // from empty ground right of the box, leftward into the square
    await p.mouse.move(B1[0], B1[1]); await p.mouse.down(); await p.mouse.move(B0[0], B0[1], { steps: 8 });
    const look2 = await ev(() => { const e = document.getElementById("ppBoxSel"); return e ? e.style.borderStyle || e.style.border : null; });
    await p.mouse.up(); await p.waitForTimeout(400);
    const c1 = await ev((b) => { const s = H3PushPull.state, so = s.M.solids[0]; return { n: s.sel.f.length, hasB: s.sel.f.includes(b), solid: s.M.f.filter((F) => F.grp === so.gid).every((F) => s.sel.f.includes(F.id)), noA: !s.sel.f.some((id) => { const F = window.PPGeo.face(s.M, id); return F && !F.grp && s.M.v[F.loops[0][0]][0] < -2.4; }) }; }, sqB);
    check("▭ a CROSSING box (right → left, dashed) touching the other square and the box = both (the box as one whole thing), not the first square", c1.hasB && c1.solid && c1.noA && /dashed/.test(String(look2)), { c1, look2 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
