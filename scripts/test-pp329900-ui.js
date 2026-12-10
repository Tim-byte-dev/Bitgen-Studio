#!/usr/bin/env node
/* bitGen Studio 3.299.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ▱ CONSTRUCTION PLANES FROM A SOLID in
 * the 📏 Sketcher (ppplanes.js) on a 100 mm cube - ◇ Pick ▸ the top face ▸ ▱ Plane (offset 50 = z 150 mm, a ▱ step, the solid
 * unchanged, one undo step), drawn in the view, listed in Construction ▸ Planes (a click = the sketch plane there), ⇋ Mirror across
 * it (2 ×); at an angle / midway / through 3 corners. Screenshot /tmp/pp3299.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(400); };
  const info = () => ev(() => {
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0, zmax = -1e9;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); [a, b, c].forEach((q) => { zmax = Math.max(zmax, q[2]); }); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { id: so.id, vol: +v.toFixed(8), zmax, feats: so.body.features, undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err };
  });
  const at = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
  const idle2 = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting, null, { timeout: 180000 }); await p.waitForTimeout(300); };
  const pickFace = async (w) => {
    await pickSolid(); await p.waitForTimeout(400);
    await p.click('#ppSolid button[data-pick="face"]'); await idle2();
    const f1 = await at(w); await p.mouse.move(f1[0], f1[1]); await p.waitForTimeout(300); await p.mouse.click(f1[0], f1[1]); await p.waitForTimeout(300);
    return ev(() => window.PPBrep.state.picks.map((x) => ({ kind: x.kind, ref: x.ref })));
  };  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPFlex && window.PPBrep && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      localStorage.setItem("h3.pp.section.open", "1");
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [0.1, 0, 0], [0.1, 0.1, 0], [0, 0.1, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "100")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await pickSolid(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(500);
    const a0 = await info(), v0 = a0.vol;
    check("a 100 mm cube = 0.001 m³", Math.abs(v0 - 0.001) < 1e-8, v0);
    const pk = await pickFace([0.05, 0.05, 0.1]);
    const has = await ev(() => [...document.querySelectorAll("#ppSolid button")].some((x) => x.textContent === "▱ Plane"));
    check("◇ Pick ▸ the top face: ▱ Plane is offered", pk.length === 1 && has, { pk: pk.length, has });
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "▱ Plane").click()); await idle();
    const s1 = await ev(() => { const b = document.getElementById("ppSolid"), s = window.PPSolid.sess(); return { head: (b.querySelector(".sh") || {}).textContent, ks: [...b.querySelectorAll("[data-k]")].map((x) => x.dataset.k), type: s && s.type, d: s && s.d, arrows: window.PPSolid.handles().map((h) => h.kind + ":" + h.k) }; });
    check("▱ Plane's panel: How / Offset (about a quarter of the cube), an Offset arrow on the canvas", /▱ Plane/.test(s1.head) && s1.type === "plane" && s1.d.how === "offset" && s1.ks.includes("how") && s1.ks.includes("dist") && +s1.d.dist >= 15 && +s1.d.dist <= 30 && s1.arrows.join() === "arrow:dist", s1);
    await ev(() => window.PPSolid.setField("dist", "50")); await idle();
    const drawn0 = await ev(() => { const g = H3PushPull.state.V.scene.getObjectByName("pp-solid-planes"); return g ? g.children.length : -1; });
    check("the draft plane is drawn while the panel is open", drawn0 >= 2, drawn0);
    await p.screenshot({ path: "/tmp/pp3299.png" });
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info(), f1 = a1.feats[a1.feats.length - 1];
    check("✓ OK: a ▱ step (offset 50), the solid unchanged, one undo step", f1.type === "plane" && f1.how === "offset" && +f1.dist === 50 && Math.abs(a1.vol - v0) < 1e-9 && a1.undo === a0.undo + 1, { f1, vol: a1.vol, undo: [a0.undo, a1.undo] });
    const lab = await ev(() => [...document.querySelectorAll("#ppSolid .sf span")].map((x) => x.textContent).find((t) => /▱/.test(t)) || "");
    check("the timeline shows it: ▱ Plane 1 - … off", /▱ Plane 1 - .* off/.test(lab), lab);
    const W = await ev(() => window.PPPlanes.solidPlanes(H3PushPull.state.M, window.Body3D, window.PPSolid.spanOf));
    check("in the world: z 0.15 m (the top 0.1 + 50 mm), facing up", W.length === 1 && Math.abs(W[0].o[2] - 0.15) < 1e-9 && Math.abs(W[0].n[2] - 1) < 1e-9, W);
    await p.waitForTimeout(600);
    const drawn = await ev(() => { const g = H3PushPull.state.V.scene.getObjectByName("pp-solid-planes"); return g ? g.children.length : -1; });
    check("drawn in the view (a square + its dashed rim)", drawn === 2, drawn);
    const rows = await ev(() => window.PPPlanes.rows(H3PushPull.state.M, null));
    check("Construction ▸ Planes lists it as 'Plane 1 · <solid>'", rows.length === 1 && /^Plane 1 · /.test(rows[0].label) && rows[0].splane.fid === W[0].fid, rows);
    const inPanel = await ev(() => { if (window.PPOutline && window.PPOutline.paint) window.PPOutline.paint(); return [...document.querySelectorAll("[data-key^='splane:']")].length; });
    const used = await ev((r) => { window.PPPlanes.use(r.splane, false); const sp = window.PPSketchPlane.get(); return sp ? { n: sp.n, p: sp.p } : null; }, rows[0]);
    check("a click on it: the sketch plane goes there (z 0.15, facing up)", used && Math.abs(used.p[2] - 0.15) < 1e-9 && Math.abs(used.n[2] - 1) < 1e-9, { used, inPanel });
    await ev(() => window.PPSketchPlane.clear && window.PPSketchPlane.clear());
    // ⇋ Mirror across it
    await pickSolid(); await p.waitForTimeout(400);
    await ev(() => document.querySelector('#ppSolid button[data-feat="mirror"]').click()); await idle();
    const opts = await ev(() => [...document.querySelectorAll('#ppSolid select[data-k="axis"] option')].map((o) => o.value + "=" + o.textContent));
    check("⇋ Mirror offers 'Across: ▱ Plane 1'", opts.some((x) => /^plane:.*=▱ Plane 1$/.test(x)), opts);
    await ev(() => { const s = document.querySelector('#ppSolid select[data-k="axis"]'); s.value = [...s.options].find((o) => /^plane:/.test(o.value)).value; s.dispatchEvent(new Event("change")); }); await idle();
    const md = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info();
    check("⇋ across ▱ Plane 1 (z 150): the copy from z 200 to 300 - 2 ×", md.axis === "plane" && md.planeId === W[0].fid && Math.abs(a2.vol / v0 - 2) < 1e-3 && a2.zmax > 0.299 && a2.zmax < 0.301, { md: [md.axis, md.planeId], r: a2.vol / v0, zmax: a2.zmax, err: a2.err });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(700);
    // at an angle / midway / through 3 corners (from picks)
    const so = await ev(() => H3PushPull.state.M.solids[0].id);
    const ang = await ev((sid) => { const so = H3PushPull.state.M.solids.find((x) => x.id === sid); window.PPPlanes.start(so, "face", [{ ref: { p: [50, 50, 100], n: [0, 0, 1] } }]); window.PPSolid.setField("how", "angle"); window.PPSolid.setField("angle", "90"); return Object.assign({}, window.PPSolid.sess().d); }, so);
    await idle();
    await ev(() => { const h = document.querySelector('#ppSolid select[data-k="hinge"]'); h.value = [...h.options].map((o) => o.value).find((v) => /y/.test(v)); h.dispatchEvent(new Event("change")); }); await idle();
    const ks = await ev(() => [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k));
    await ev(() => window.PPSolid.ok()); await idle();
    let W2 = await ev(() => window.PPPlanes.solidPlanes(H3PushPull.state.M, window.Body3D, window.PPSolid.spanOf));
    const wA = W2[W2.length - 1];
    check("At an angle 90° round Y (picked in Round): a plane standing up through the top's middle, facing ±X (kept on ✓ OK)", ks.includes("angle") && ks.includes("hinge") && Math.abs(wA.n[2]) < 1e-9 && Math.abs(Math.abs(wA.n[0]) - 1) < 1e-9 && Math.abs(wA.o[2] - 0.1) < 1e-9, { ks, wA, ang: [ang.how, ang.hingeKey] });
    await ev((sid) => { const so = H3PushPull.state.M.solids.find((x) => x.id === sid); window.PPPlanes.start(so, "face", [{ ref: { p: [50, 50, 100], n: [0, 0, 1] } }, { ref: { p: [30, 20, 40], n: [0, 0, -1] } }]); }, so); await idle();
    const midD = await ev(() => window.PPSolid.sess().d.how); await ev(() => window.PPSolid.ok()); await idle();
    W2 = await ev(() => window.PPPlanes.solidPlanes(H3PushPull.state.M, window.Body3D, window.PPSolid.spanOf));
    check("two parallel faces (z 100 and z 40): Midway - z 0.07 (kept on ✓ OK)", midD === "mid" && Math.abs(W2[W2.length - 1].o[2] - 0.07) < 1e-9, W2[W2.length - 1]);
    await ev((sid) => { const so = H3PushPull.state.M.solids.find((x) => x.id === sid); window.PPPlanes.start(so, "vertex", [{ ref: { p: [0, 0, 0] } }, { ref: { p: [100, 0, 0] } }, { ref: { p: [0, 100, 100] } }]); }, so); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    W2 = await ev(() => window.PPPlanes.solidPlanes(H3PushPull.state.M, window.Body3D, window.PPSolid.spanOf));
    const w3 = W2[W2.length - 1];
    check("three corners (0,0,0) (100,0,0) (0,100,100): a slanted plane, its normal ⟂ to X at 45°", W2.length === 4 && Math.abs(w3.n[0]) < 1e-9 && Math.abs(Math.abs(w3.n[1]) - Math.SQRT1_2) < 1e-6 && Math.abs(Math.abs(w3.n[2]) - Math.SQRT1_2) < 1e-6, w3);
    const vEnd = (await info()).vol;
    check("planes add no material: the cube is still 0.001 m³", Math.abs(vEnd - v0) < 1e-9, vEnd);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
