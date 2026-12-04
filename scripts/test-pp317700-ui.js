#!/usr/bin/env node
/* bitGen Studio 3.177.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⧈ EMBOSS / ▣ DEBOSS A SURFACE SKETCH -
 * a cylinder r 50 × 100 mm; ✏ Draw on it, a 40 × 20 rectangle (▭, two clicks), ◠ Wrap, ✓ Finish: THE CHOOSER opens at once set to
 * ⧈ Emboss 2 mm (a twentieth of the drawing) with a live preview and a Height arrow - + 0.4 (52² − 50²) × 20 = 1632 mm³ (it follows the
 * cylinder); ✓ OK = one more undo step, "⧈ … embossed 2 mm"; ✎ Deboss = − 0.4 (50² − 48²) × 20 = 1568 mm³; a second sketch + ✕ Cancel =
 * the sketch only. Screenshot /tmp/pp3177.png */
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
    // ✏ Draw on it, a click on the side facing the eye, half way up
    const draw = async (z, w2, h2) => {
      await pickSolid(); await p.waitForTimeout(500);
      await ev(() => document.querySelector("#ppSolid button[data-surf]").click()); await idle();
      const side = []; for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; side.push({ a, w: [0.05 + 0.05 * Math.cos(a), 0.05 + 0.05 * Math.sin(a), z] }); }
      for (const x of side) x.s = await scr(x.w);
      const front = side.sort((u, v) => u.s[2] - v.s[2])[0], c0 = await scr([0.05 + 0.049 * Math.cos(front.a), 0.05 + 0.049 * Math.sin(front.a), z]);
      await p.mouse.move(c0[0], c0[1]); await p.waitForTimeout(300); await p.mouse.click(c0[0], c0[1]); await idle(); await p.waitForTimeout(800);
      const W = await ev(() => window.PPSurf.state.W), onPl = (x, y) => [0, 1, 2].map((k) => W.o[k] + W.X[k] * x + W.Y[k] * y);
      const q1 = await scr(onPl(-w2, -h2)), q2 = await scr(onPl(w2, h2));
      await p.mouse.move(q1[0], q1[1]); await p.waitForTimeout(200); await p.mouse.click(q1[0], q1[1]); await p.waitForTimeout(300);
      await p.mouse.move(q2[0], q2[1], { steps: 8 }); await p.waitForTimeout(200); await p.mouse.click(q2[0], q2[1]); await p.waitForTimeout(900);
      await ev(() => window.PPSurf.setHow("wrap")); await p.waitForTimeout(400);
      return ev(() => window.PPSurf.current().ids.length);
    };
    const n1 = await draw(0.05, 0.02, 0.01);
    const u0 = (await info()).undo;
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    const ch = await ev(() => { const s = window.PPSolid.sess(); return s && { type: s.type, mode: s.mode, d: Object.assign({}, s.d), ks: [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k), hk: window.PPSolid.handles().map((h) => h.k + ":" + h.kind), err: window.PPSolid.state.err }; });
    const a1 = await info();
    check("✓ Finish (one shape drawn): THE CHOOSER - the step's panel open at once, Use ⧈ Emboss, Height 2 mm (a twentieth of 40), Flat top, a Height arrow on the model, no error", n1 === 1 && ch && ch.type === "surfsketch" && ch.mode === "edit" && ch.d.use === "emboss" && +ch.d.height === 2 && ["use", "height", "flat", "how"].every((k) => ch.ks.includes(k)) && ch.hk.includes("height:arrow") && !ch.err, ch);
    const want1 = 0.4 * (52 * 52 - 50 * 50) * 20 * 1e-9;
    check("the live preview: + 0.4 (52² − 50²) × 20 mm³ = 1632 mm³ (a wrapped emboss follows the cylinder - within 3 %)", Math.abs((a1.vol - a0.vol) / want1 - 1) < 0.03, { dv: a1.vol - a0.vol, want1 });
    await p.waitForTimeout(600); await p.screenshot({ path: "/tmp/pp3177.png" });
    await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info(), f2 = a2.feats[a2.feats.length - 1], lab = await ev(() => { const so = H3PushPull.state.M.solids[0]; return window.PPSolid.labelOf(so.body.features[so.body.features.length - 1]); });
    check("✓ OK: kept - one more undo step (the sketch, then the emboss), \"⧈ Surface sketch 1 - wrapped, embossed 2 mm\"", f2.use === "emboss" && a2.undo === u0 + 2 && /^⧈ Surface sketch 1 - wrapped, embossed 2 mm/.test(lab) && Math.abs((a2.vol - a0.vol) / want1 - 1) < 0.03, { lab, undo: [u0, a2.undo], f2: { use: f2.use, height: f2.height } });
    await ev(() => { const so = H3PushPull.state.M.solids[0]; window.PPSolid.edit(so.id, so.body.features[so.body.features.length - 1].id); }); await idle();
    await ev(() => window.PPSolid.setField("use", "deboss")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a3 = await info(), want3 = -0.4 * (50 * 50 - 48 * 48) * 20 * 1e-9;
    check("✎ Use ▣ Deboss + ✓ OK: − 0.4 (50² − 48²) × 20 = 1568 mm³ (its floor follows the cylinder)", a3.feats[a3.feats.length - 1].use === "deboss" && Math.abs((a3.vol - a0.vol) / want3 - 1) < 0.03 && !a3.err, { dv: a3.vol - a0.vol, want3, err: a3.err });
    const n2 = await draw(0.08, 0.01, 0.005);
    await ev(() => window.PPSurf.finish()); await idle(); await idle();
    await ev(() => window.PPSolid.cancel()); await idle();
    const a4 = await info(), f4 = a4.feats[a4.feats.length - 1];
    check("a second sketch, then ✕ Cancel in the chooser: the sketch only (✏, no volume change)", n2 === 1 && f4.type === "surfsketch" && f4.use === "sketch" && Math.abs(a4.vol - a3.vol) < 1e-10 && a4.feats.length === a3.feats.length + 1, { n2, f4: f4 && { type: f4.type, use: f4.use }, dv: a4.vol - a3.vol });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
