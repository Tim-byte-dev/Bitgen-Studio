#!/usr/bin/env node
/* bitGen Studio 3.179.0 against the RUNNING app (+ a real browser, OpenCascade in the page): 〰 A PIPE ALONG A LINE DRAWN ON A CURVED
 * SURFACE - a cylinder r 50 × 100 mm; ✏ Draw on it, an open ╱ line 40 mm across (two clicks + Esc) = a line of the sketch, shown laid
 * on the surface; ✓ Finish opens the chooser at 〰 Pipe along its lines; ⌀ 6 half sunk = Pappus round the cylinder's axis
 * (φ = the drawn line's angle round it, half a disc r 3 at ρ 50: φ (π 9 / 2 · 50 + 2 · 27 / 3)) within 3 %; a groove; ✓ OK - the label.
 * Screenshot /tmp/pp3179.png */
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
    await pickSolid(); await p.waitForTimeout(500);
    await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
    const side = []; for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; side.push({ a, w: [0.05 + 0.05 * Math.cos(a), 0.05 + 0.05 * Math.sin(a), 0.05] }); }
    for (const x of side) x.s = await scr(x.w);
    const front = side.sort((u, v) => u.s[2] - v.s[2])[0], c0 = await scr([0.05 + 0.049 * Math.cos(front.a), 0.05 + 0.049 * Math.sin(front.a), 0.05]);
    await p.mouse.move(c0[0], c0[1]); await p.waitForTimeout(300); await p.mouse.click(c0[0], c0[1]); await idle(); await p.waitForTimeout(800);
    const W = await ev(() => window.PPSurf.state.W), onPl = (x, y) => [0, 1, 2].map((k) => W.o[k] + W.X[k] * x + W.Y[k] * y);
    await ev(() => H3PushPull.tool("line"));
    const q1 = await scr(onPl(-0.02, 0)), q2 = await scr(onPl(0.02, 0));
    await p.mouse.move(q1[0], q1[1]); await p.waitForTimeout(200); await p.mouse.click(q1[0], q1[1]); await p.waitForTimeout(300);
    await p.mouse.move(q2[0], q2[1], { steps: 8 }); await p.waitForTimeout(200); await p.mouse.click(q2[0], q2[1]); await p.waitForTimeout(300);
    await p.keyboard.press("Escape"); await p.waitForTimeout(900);
    const cur = await ev(() => { const c = window.PPSurf.current(); return { paths: c.paths, n: c.profiles.length, bar: (document.getElementById("ppSurfBar") || {}).textContent || "" }; });
    const ov = await ev(() => { const V = H3PushPull.state.V, g = V.scene.children.find((x) => x.name === "pp-surf"); let n = 0; if (g) g.children.forEach((c) => { const a = c.geometry.getAttribute("position"); n += a ? a.count : 0; }); return n; });
    const L = cur.paths[0] ? Math.hypot(cur.paths[0][1][0] - cur.paths[0][0][0], cur.paths[0][1][1] - cur.paths[0][0][1]) : 0;
    check("an open ╱ line drawn on the tangent plane = a line of the sketch (~40 mm - a click may snap), shown laid on the surface; the bar counts it", cur.paths.length === 1 && cur.n === 0 && Math.abs(L - 40) < 5 && ov > 20 && /1 line/.test(cur.bar), { cur, ov, L });
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    const ch = await ev(() => { const s = window.PPSolid.sess(); return s && { type: s.type, d: Object.assign({}, s.d), ks: [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k), err: window.PPSolid.state.err }; });
    check("✓ Finish (only a line): the chooser opens at 〰 Pipe along its lines - Diameter (a twentieth of the line, round) and Sits", ch && ch.d.use === "path" && +ch.d.dia >= 1.5 && +ch.d.dia <= 2.5 && ch.ks.includes("dia") && ch.ks.includes("place") && !ch.ks.includes("height") && !ch.err, ch);
    const xs = cur.paths[0].map((q) => q[0]), phi = Math.abs(Math.asin(Math.max(...xs) / 50) - Math.asin(Math.min(...xs) / 50)), want = phi * ((Math.PI * 9) / 2 * 50 + (2 * 27) / 3) * 1e-9;
    await ev(() => { window.PPSolid.setField("dia", "6"); window.PPSolid.setField("place", "half"); }); await idle(); await idle();
    const a1 = await info();
    check("⌀ 6 half sunk (live): Pappus round the cylinder's axis - φ (π 9/2 · 50 + 18), φ = the line's angle round it, within 3 %", Math.abs((a1.vol - a0.vol) / want - 1) < 0.03 && !a1.err, { dv: a1.vol - a0.vol, want });
    await p.waitForTimeout(500); await p.screenshot({ path: "/tmp/pp3179.png" });
    await ev(() => window.PPSolid.setField("place", "groove")); await idle(); await idle();
    const a2 = await info(), wantG = -phi * ((Math.PI * 9) / 2 * 50 - (2 * 27) / 3) * 1e-9;
    check("a groove (cut in): φ (π 9/2 · 50 − 18) taken away, within 3 %", Math.abs((a2.vol - a0.vol) / wantG - 1) < 0.03 && !a2.err, { dv: a2.vol - a0.vol, wantG });
    await ev(() => window.PPSolid.ok()); await idle();
    const lab = await ev(() => { const so = H3PushPull.state.M.solids[0]; return window.PPSolid.labelOf(so.body.features[so.body.features.length - 1]); }), a3 = await info();
    check("✓ OK: \"〰 Surface sketch 1 - projected, a groove ⌀ 6 mm\", the drawn line used up", lab === "〰 Surface sketch 1 - projected, a groove ⌀ 6 mm" && !(await ev(() => H3PushPull.state.M.e.length)), { lab, e: await ev(() => H3PushPull.state.M.e.length) });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
