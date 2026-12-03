#!/usr/bin/env node
/* bitGen Studio 3.143.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ON-CANVAS HANDLES in the 📏
 * Sketcher's 🧊 solid sessions - ⬆ Extrude's arrow (+ a Two sides extrude's second one), ↻ Revolve's angle handle, ◜ Fillet's
 * size handle; a clicked face of a solid names the sketch plane after it, ⊥ Look at, and a circle drawn there extruded
 * into the solid by dragging its arrow down (Join turns into Cut). Volumes from the model's own triangles.
 * Screenshot /tmp/pp3143.png */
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
const roundBox = (a, b, c, r) => (a - 2 * r) * (b - 2 * r) * (c - 2 * r) + 2 * r * ((a - 2 * r) * (b - 2 * r) + (b - 2 * r) * (c - 2 * r) + (a - 2 * r) * (c - 2 * r)) + Math.PI * r * r * (a + b + c - 6 * r) + (4 / 3) * Math.PI * r * r * r;
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  p.on("dialog", (d) => { d.accept().catch(() => {}); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(200); };
  const face = (pts) => ev((pts) => { const P = window.H3PushPull, st = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(st.M, pts); P.commit("test face", b0); P.setSel({ f: [F.id] }); return F.id; }, pts);
  const info = () => ev(() => {
    const st = window.H3PushPull.state, M = st.M, out = {};
    for (const so of M.solids || []) {
      let v = 0; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; [a, b, c].forEach((q) => q.forEach((x, k) => { mn[k] = Math.min(mn[k], x); mx[k] = Math.max(mx[k], x); })); });
      out[so.name] = { vol: +v.toFixed(6), box: [mn.map((x) => +x.toFixed(4)), mx.map((x) => +x.toFixed(4))], feats: so.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "")) };
    }
    return { solids: out, undo: st.undo.length };
  });
  /** handle i of the open session on the PAGE: its grab point and where `mm` more puts the pointer (arrows / size); the step */
  const hnd = (i, mm) => ev(([i, mm]) => {
    const S = window.PPSolid, h = S.handles()[i], o = h && S.onScreen(h, h.v), r = window.H3PushPull.state.V.canvas.getBoundingClientRect(); if (!o) return h ? { kind: h.kind, k: h.k, v: h.v, hidden: true } : null;
    const sg = h.v < 0 ? -1 : 1, g = h.kind === "arrow" ? [o.a[0] + o.u[0] * sg * 46 * 0.7, o.a[1] + o.u[1] * sg * 46 * 0.7] : o.a.slice();
    const to = o.u ? [g[0] + o.u[0] * mm * o.per, g[1] + o.u[1] * mm * o.per] : null;
    return { kind: h.kind, k: h.k, v: h.v, word: h.word, from: [r.left + g[0], r.top + g[1]], to: to && [r.left + to[0], r.top + to[1]], step: o.per ? S.stepOf(o.per) : 1 };
  }, [i, mm]);
  const arcAt = (deg) => ev((deg) => { const S = window.PPSolid, h = S.handles()[0], V = window.H3PushPull.state.V, s = V.screen(h.at(deg)), r = V.canvas.getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; }, deg);
  const drag = async (A, C, shot) => {
    await p.mouse.move(A[0], A[1]); await p.mouse.down();
    for (let k = 1; k <= 10; k++) { await p.mouse.move(A[0] + ((C[0] - A[0]) * k) / 10, A[1] + ((C[1] - A[1]) * k) / 10); await p.waitForTimeout(30); }
    const mid = await ev(() => window.PPSolid.dragging()); if (shot) await p.screenshot({ path: shot });
    await p.mouse.up(); await idle(); return mid;
  };
  const d = () => ev(() => Object.assign({}, window.PPSolid.sess() && window.PPSolid.sess().d));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSolid.handles && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700);

    /* ⬆ Extrude: drag the arrow up 250 mm */
    await face([[0, 0, 0], [1, 0, 0], [1, 0.5, 0], [0, 0.5, 0]]);
    await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); window.PPSolid.run("sx_extrude"); }); await idle();
    const h0 = await hnd(0, 250), hud = await ev(() => !!document.getElementById("ppSolidHud"));
    const mid = await drag(h0.from, h0.to, "/tmp/pp3143.png"), d1 = await d();
    check("⬆ Extrude's panel open: an arrow in the view (Distance 500 mm, the HUD canvas over the view); dragged 250 mm further = Distance ≈ 750 mm (a round step of " + h0.step + " mm), the live preview rebuilt",
      h0 && h0.kind === "arrow" && h0.k === "dist" && h0.v === 500 && hud && mid === true && Math.abs(+d1.dist - 750) <= h0.step && Math.abs(+d1.dist / h0.step - Math.round(+d1.dist / h0.step)) < 1e-6, { h0, d1, mid });
    const D1 = +d1.dist;
    await ev(() => window.PPSolid.ok()); await idle();
    const i1 = await info();
    check("✓ OK: Solid 1 is 1 × 0.5 × " + (D1 / 1000) + " m (its own triangles), one undo step", i1.solids["Solid 1"] && Math.abs(i1.solids["Solid 1"].box[1][2] - D1 / 1000) < 1e-4 && Math.abs(i1.solids["Solid 1"].vol - 0.5 * D1 / 1000) < 1e-6, i1);

    /* ✎ the extrude: Two sides - the second arrow */
    await ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; window.PPSolid.edit(so.id, so.body.features[0].id); }); await idle();
    await ev(() => { window.PPSolid.setField("dir", "two"); window.PPSolid.setField("dist2", "200"); }); await idle();
    const n2 = await ev(() => window.PPSolid.handles().map((h) => h.k + " " + h.v).join(", ")), h2 = await hnd(1, 100);
    await drag(h2.from, h2.to); const d2 = await d();
    await ev(() => window.PPSolid.ok()); await idle(); const i2 = await info();
    check("✎ its extrude set to Two sides (Other side 200 mm): two arrows; the second dragged 100 mm = Other side ≈ 300 mm; OK = the solid from z −" + (+d2.dist2 / 1000) + " to " + (D1 / 1000),
      n2 === "dist " + D1 + ", dist2 200" && h2.word === "Other side" && Math.abs(+d2.dist2 - 300) <= h2.step && Math.abs(i2.solids["Solid 1"].box[0][2] + d2.dist2 / 1000) < 1e-4, { n2, h2, d2, box: i2.solids["Solid 1"].box });
    const H = (D1 + +d2.dist2) / 1000;

    /* ◜ Fillet: the size handle */
    await ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.run("sx_fillet"); }); await idle();
    await ev(() => window.PPSolid.setField("radius", "20")); await idle();
    const hf = await hnd(0, 0), f40 = await ev(() => { const S = window.PPSolid, h = S.handles()[0], V = H3PushPull.state.V, s = V.screen(h.at(40)), r = V.canvas.getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; });
    await drag(hf.from, f40); const d3 = await d();
    await ev(() => window.PPSolid.ok()); await idle(); const i3 = await info(), R = +d3.radius / 1000, vr = roundBox(1, 0.5, H, R);
    check("◜ Fillet (all edges, r 20 mm): a size handle on a rounded edge; dragged to where r 40 lies = Radius ≈ 40 mm; OK = the rounded box's volume (" + vr.toFixed(5) + " m³ within 0.5 %)",
      hf && hf.kind === "size" && hf.k === "radius" && hf.v === 20 && Math.abs(+d3.radius - 40) <= Math.max(1, hf.step) && Math.abs(i3.solids["Solid 1"].vol - vr) / vr < 0.005, { hf, d3, vol: i3.solids["Solid 1"].vol, vr });

    /* ↻ Revolve: the angle handle */
    await face([[3, 0, 0], [3.2, 0, 0], [3.2, 0, 0.5], [3, 0, 0.5]]);
    await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); window.PPSolid.run("sx_revolve"); }); await idle();
    await ev(() => window.PPSolid.setField("angle", "90")); await idle();
    const ha = await ev(() => { const h = window.PPSolid.handles()[0]; return h && { kind: h.kind, k: h.k, v: h.v }; });
    const a90 = await arcAt(90); await p.mouse.move(a90[0], a90[1]); await p.mouse.down();
    for (let k = 1; k <= 9; k++) { const q = await arcAt(90 + k * 10); await p.mouse.move(q[0], q[1]); await p.waitForTimeout(30); }
    await p.mouse.up(); await idle(); const d4 = await d();
    await ev(() => window.PPSolid.ok()); await idle(); const i4 = await info(), vh = (Math.PI * 0.04 * 0.5) / 2;
    check("↻ Revolve an upright 0.2 × 0.5 m face (90°): an angle handle; dragged round to 180° = Angle 180; OK = half a cylinder r 0.2 (" + vh.toFixed(5) + " m³ within 1 %)",
      ha && ha.kind === "arc" && ha.v === 90 && d4.angle === "180" && Math.abs(i4.solids["Solid 2"].vol - vh) / vh < 0.01, { ha, d4, s2: i4.solids["Solid 2"] });

    /* sketch on a face of Solid 1: Select its top, ⊥ Look at, a circle on it, its arrow dragged INTO the solid */
    await ev(() => { const S = H3PushPull.state; S.T.use("select"); S.V.view("iso"); S.V.extents(); }); await p.waitForTimeout(300);
    const top = await ev((z) => { const V = H3PushPull.state.V, s = V.screen([0.3, 0.25, z]), r = V.canvas.getBoundingClientRect(); return [r.left + s[0], r.top + s[1]]; }, D1 / 1000);
    await p.mouse.click(top[0], top[1]); await p.waitForTimeout(400);
    const sp = await ev(() => { const s = window.PPSketchPlane.get(); return s && { label: s.label, n: s.n.map((v) => +v.toFixed(3)) }; });
    await ev(() => document.getElementById("ppLookAt").click()); await p.waitForTimeout(400);
    check("a click on Solid 1's top with Select: the sketch plane is 'a face of Solid 1' (+Z); ⊥ Look at works on it", sp && sp.label === "a face of Solid 1" && sp.n[2] === 1, sp);
    await face(await ev((z) => window.PPGeo.circlePts([0.5, 0.25, z], 0.1, [0, 0, 1], 24), D1 / 1000));
    await ev(() => window.PPSolid.run("sx_extrude")); await idle();
    const hs = await hnd(0, -150), into0 = (await d()).into, v0 = hs ? hs.v : 0;
    await ev(() => H3PushPull.state.V.view("iso")); await p.waitForTimeout(300);
    const hv = await hnd(0, -(v0 + 150));                              // from its remembered distance down to about −150 mm
    await drag(hv.from, hv.to); const d5 = await d();
    check("a circle on that face, ⬆ Extrude: Into Join · Solid 1 by itself; its arrow hidden while looking straight down it, there in Iso; dragged down into the solid = a minus distance and Into turns to Cut · Solid 1",
      /^join:/.test(into0) && hs && hs.hidden === true && hv && !hv.hidden && +d5.dist < 0 && /^cut:/.test(d5.into), { into0, hs, hv, d5 });
    await ev(() => window.PPSolid.cancel()); await idle();
    check("✕ Cancel: the HUD is cleared (no handles)", (await ev(() => window.PPSolid.handles().length)) === 0);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); try { await p.screenshot({ path: "/tmp/pp3143.png" }); } catch (x) { /* fine */ } }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
