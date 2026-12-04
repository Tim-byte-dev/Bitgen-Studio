#!/usr/bin/env node
/* bitGen Studio 3.176.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ✏ DRAW ON A CURVED SURFACE in the 📏
 * Sketcher - a cylinder r 50 × 100 mm; its panel's ✏ Draw on it + a click on its side = the sketch plane touching it there; a
 * 40 × 20 mm rectangle drawn with the ▭ tool (two clicks) shows laid on the surface (the live preview); T Text "Hi" (Open Sans)
 * adds outlines; ◠ Wrap = a decal on the cylinder (the rectangle's curves 2 × 40 + 2 × 20 = 120 mm long, Project's longer);
 * ✓ Finish = a ✏ Surface sketch step (one undo step, the drawn face used up, the solid's volume unchanged, its curves in the
 * mesh); ✎ it: Turn 90° (live, ✓ OK). Screenshots /tmp/pp3176a.png (drawing) /tmp/pp3176b.png (finished). */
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
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const c = window.PPSolid.MESH.get(so.id), m = c && c.mesh;
    const len = (L) => { let s = 0; for (let i = 0; i + 5 < L.length; i += 6) s += Math.hypot(L[i + 3] - L[i], L[i + 4] - L[i + 1], L[i + 5] - L[i + 2]); return s; };
    return { vol: +v.toFixed(9), feats: JSON.parse(JSON.stringify(so.body.features)), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, loose: M.f.filter((F) => !F.grp).length,
      sk: m && m.sketches ? m.sketches.map((x) => ({ id: x.id, kind: x.kind, note: x.note, n: x.lines.length, len: len(x.lines) })) : null, warn: m && m.warnings };
  });
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
  const overlayLines = () => ev(() => { const V = H3PushPull.state.V, g = V.scene.children.find((x) => x.name === "pp-surf"); let n = 0; const col = {}; if (g) g.children.forEach((c) => { const a = c.geometry.getAttribute("position"); n += a ? a.count : 0; col[c.material.color.getHexString()] = 1; }); return { n, col: Object.keys(col) }; });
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
    // a circle (the Circle tool's 24 sides = a true circle) r 50 mm at (0.05, 0.05), extruded 100 mm up
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), pts = []; for (let i = 0; i < 24; i++) { const a = (2 * Math.PI * i) / 24; pts.push([0.05 + 0.05 * Math.cos(a), 0.05 + 0.05 * Math.sin(a), 0]); } const F = window.PPGeo.addFace(s.M, pts); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "100")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(600);
    const a0 = await info();
    check("a cylinder r 50 × 100 mm = π 0.05² × 0.1 m³ (within 0.5 %)", Math.abs(a0.vol / (Math.PI * 0.0025 * 0.1) - 1) < 0.005, a0.vol);
    const btn = await ev(() => { const x = document.querySelector("#ppSolid button[data-surf]"); return x && x.textContent; });
    check("the solid's panel offers ✏ Draw on it", btn === "✏ Draw on it", btn);
    await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
    // the side facing the eye, half way up
    const side = []; for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; side.push({ a, w: [0.05 + 0.05 * Math.cos(a), 0.05 + 0.05 * Math.sin(a), 0.05] }); }
    const ss = []; for (const x of side) ss.push(Object.assign(x, { s: await scr(x.w) }));
    const front = ss.sort((u, v) => u.s[2] - v.s[2])[0], aim = [0.05 + 0.05 * Math.cos(front.a) * 0.98, 0.05 + 0.05 * Math.sin(front.a) * 0.98, 0.05];
    const c0 = await scr(aim); await p.mouse.move(c0[0], c0[1]); await p.waitForTimeout(300); await p.mouse.click(c0[0], c0[1]); await idle();
    const s1 = await ev(() => { const S = window.PPSurf.state, pl = window.PPSketchPlane.get(); return { on: S.on, W: S.W, at: S.at, pl: pl && { n: pl.n, label: pl.label }, tool: H3PushPull.state.T && H3PushPull.state.T.name && H3PushPull.state.T.name(), bar: !!document.getElementById("ppSurfBar") }; });
    const nr = s1.W ? [s1.W.n[0], s1.W.n[1]] : [0, 0], radial = [Math.cos(front.a), Math.sin(front.a)];
    check("a click on its side: drawing on it - the sketch plane touches the side there (its normal = the side's, level), ▭ picked, the ✏ bar", s1.on && s1.bar && s1.pl && /surface of Solid/.test(s1.pl.label) && Math.abs(nr[0] * radial[0] + nr[1] * radial[1] - 1) < 0.02 && Math.abs(s1.W.n[2]) < 0.02 && s1.tool === "rect", s1);
    // ▭ a 40 × 20 mm rectangle round the touch point, two clicks on the plane (the view looks straight at it)
    await p.waitForTimeout(800);
    const W = s1.W, onPl = (x, y) => [0, 1, 2].map((k) => W.o[k] + W.X[k] * x + W.Y[k] * y);
    const q1 = await scr(onPl(-0.02, -0.01)), q2 = await scr(onPl(0.02, 0.01));
    await p.mouse.move(q1[0], q1[1]); await p.waitForTimeout(200); await p.mouse.click(q1[0], q1[1]); await p.waitForTimeout(300);
    await p.mouse.move(q2[0], q2[1], { steps: 8 }); await p.waitForTimeout(200); await p.mouse.click(q2[0], q2[1]); await p.waitForTimeout(900);
    const cur = await ev(() => { const c = window.PPSurf.current(); return { ids: c.ids, pr: c.profiles.map((x) => x.outer.length) }; });
    const ov1 = await overlayLines();
    check("▭ drawn on the tangent plane = one shape of the sketch, shown laid on the surface (orange lines)", cur.ids.length === 1 && cur.pr[0] === 4 && ov1.n > 40 && ov1.col.includes("f59e2c"), { cur, ov1 });
    await ev(() => window.PPSurf.setHow("wrap")); await p.waitForTimeout(600);
    const note = await ev(() => window.PPSurf.state.note);
    check("◠ Wrap: the live preview knows the face is a cylinder r 50 mm", /cylinder r 50/.test(note), note);
    await ev(() => { document.querySelector("#ppSurfBar button").parentNode; [...document.querySelectorAll("#ppSurfBar button")].find((x) => x.textContent === "T Text…").click(); });
    await p.waitForTimeout(300);
    await ev(() => { document.getElementById("ppSurfText").value = "Hi"; const f = document.getElementById("ppSurfFont"); const o = document.createElement("option"); o.value = o.textContent = "Open Sans"; f.appendChild(o); f.value = "Open Sans"; document.getElementById("ppSurfSize").value = "12mm"; document.getElementById("ppSurfAddText").click(); });
    await p.waitForFunction(() => window.PPSurf.state.texts.length > 0, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(800);
    const tx = await ev(() => { const S = window.PPSurf.state; return S.texts.map((t) => ({ text: t.text, n: t.profiles.length, holes: t.profiles.reduce((a, x) => a + x.holes.length, 0) })); });
    check("T Text \"Hi\" in Open Sans 12 mm: its outlines (H, i's stem and dot = 3 shapes) join the sketch", tx.length === 1 && tx[0].n === 3, tx);
    await p.screenshot({ path: "/tmp/pp3176a.png" });
    const u0 = (await info()).undo;
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    await ev(() => window.PPSolid.cancel()); await idle();   // 3.177.0: the chooser opens at ⧈ Emboss - ✕ Cancel = the sketch only
    const a1 = await info(), f1 = a1.feats[a1.feats.length - 1], sk1 = a1.sk && a1.sk.find((x) => x.id === f1.id);
    check("✓ Finish: a ✏ Surface sketch step (wrap, at the touch point), one undo step, the drawn face used up, the solid's volume unchanged, the bar gone",
      f1.type === "surfsketch" && f1.how === "wrap" && f1.at && a1.undo === u0 + 1 && a1.loose === 0 && Math.abs(a1.vol / a0.vol - 1) < 1e-6 && !(await ev(() => window.PPSurf.state.on || !!document.getElementById("ppSurfBar"))) && !(a1.warn || []).length, { f1, a1: { undo: a1.undo, loose: a1.loose, vol: a1.vol, warn: a1.warn } });
    check("its curves come with the solid (OpenCascade's, laid on a cylinder) and stay drawn on it (blue)", sk1 && sk1.kind === "cylinder" && sk1.n > 60 && (await overlayLines()).col.includes("2680eb"), { sk1, ov: await overlayLines() });
    await ev(() => window.PPSolid.edit(H3PushPull.state.M.solids[0].id, H3PushPull.state.M.solids[0].body.features.slice(-1)[0].id)); await idle();
    const ks = await ev(() => [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k));
    check("✎ the step: Lay / Turn / Size / Move X / Move Y", ["how", "turn", "size", "ox", "oy"].every((k) => ks.includes(k)), ks);
    await ev(() => window.PPSolid.setField("how", "project")); await idle();
    const proj = (await info()).sk.find((x) => x.id === f1.id);
    check("Project instead (live): the same sketch laid straight down - longer curves on the cylinder than wrapped", proj && proj.kind === "plane" && proj.len > sk1.len * 1.01, { proj, wrap: sk1 });
    await ev(() => window.PPSolid.setField("how", "wrap")); await idle();
    await ev(() => window.PPSolid.setField("turn", "90")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info(), f2 = a2.feats.find((x) => x.id === f1.id), sk2 = a2.sk.find((x) => x.id === f1.id);
    check("Turn 90° + ✓ OK: kept (turn 90), its curves the same length (a cylinder's decal turned round its touch point keeps its sizes)", f2.turn === "90" && f2.how === "wrap" && sk2 && Math.abs(sk2.len / sk1.len - 1) < 0.01 && !a2.err, { f2: f2 && { turn: f2.turn, how: f2.how }, sk2, sk1 });
    await pickSolid(); await p.waitForTimeout(600);
    await p.screenshot({ path: "/tmp/pp3176b.png" });
    const tl = await ev(() => [...document.querySelectorAll("#ppTimeline *")].map((x) => x.title || "").filter((t) => /Surface sketch/.test(t)).slice(0, 1));
    check("the timeline names it (✏ Surface sketch 1 - wrapped, turned 90°)", tl.length && /✏ Surface sketch 1 - wrapped, turned 90°/.test(tl[0]), tl);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
