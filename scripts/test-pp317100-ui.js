#!/usr/bin/env node
/* bitGen Studio 3.171.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◯ PIPE in the 📏 Sketcher - three lines
 * drawn any way in 3D (up 0.5 m, across, then sideways), picked: ◯ Pipe's session (Shape, Diameter, Wall, Smooth path, Round
 * corners …); ⌀ 50 wall 5 = π (25² − 20²) × the path's length with its corners rounded (r 40 by itself) within 0.5 %; the
 * timeline step '⊚ Pipe 1 - ⌀ …'; ✎ changed to ⌀ 80 solid (bigger, the corners follow); ✎ Path offered; a smooth one has handles;
 * a closed square of lines = a ring. Screenshot /tmp/pp3171.png */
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
    const M = H3PushPull.state.M;
    return { solids: (M.solids || []).map((so) => { let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
      return { id: so.id, vol: +v.toFixed(9), feats: so.body.features, sk: so.sk }; }), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err };
  });
  const lines = (pts, closed) => ev(([pts, closed]) => {
    const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo, before = new Set(s.M.e.map((E) => E.id));
    for (let i = 0; i + 1 < pts.length; i++) G.addEdge(s.M, pts[i], pts[i + 1]); if (closed) G.addEdge(s.M, pts[pts.length - 1], pts[0]);
    P.commit("t", b0); P.setSel({ f: [], e: s.M.e.filter((E) => !before.has(E.id)).map((E) => E.id) });
  }, [pts, closed]);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPFlex && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await lines([[0, 0, 0], [0, 0, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0.5]]);
    await ev(() => window.PPSolid.run("sx_pipe")); await idle();
    const ss = await ev(() => { const b = document.getElementById("ppSolid"); return { head: (b.querySelector(".sh") || {}).textContent, ks: [...b.querySelectorAll("[data-k]")].map((x) => x.dataset.k), d: window.PPSolid.sess() && window.PPSolid.sess().d }; });
    check("⊚ Pipe on three picked lines: the session '⊚ Pipe' - Shape, Diameter, Wall, Smooth path, Twist …, Round corners, Into (no Keep the profile)",
      /⊚ Pipe/.test(ss.head) && ["pshape", "dia", "wall", "smooth", "round", "into"].every((k) => ss.ks.includes(k)) && !ss.ks.includes("keep") && ss.d.pshape === "round", ss);
    await ev(() => window.PPSolid.setField("dia", "50")); await idle();
    const rnd = await ev(() => window.PPSolid.sess().d.round);
    await ev(() => window.PPSolid.setField("wall", "5")); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); }); await p.waitForTimeout(500);
    const a1 = await info(), s1 = a1.solids[0], r = 0.04, Lp = 1.5 - 2 * (2 * r - Math.PI * r / 2), want = Math.PI * (0.025 ** 2 - 0.02 ** 2) * Lp;
    check("⌀ 50 wall 5: the corners rounded r 40 by themselves (1.5 × the half width); the volume π (25² − 20²) × " + (Lp * 1000).toFixed(0) + " mm within 0.5 %",
      rnd === "40" && s1 && Math.abs(s1.vol / want - 1) < 0.005 && s1.feats[0].pshape === "round" && !a1.err, { rnd, vol: s1 && s1.vol, want, err: a1.err });
    await ev((gid) => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); }); await p.waitForTimeout(500);
    const tl = await ev(() => [...document.querySelectorAll("#ppTimeline [title]")].map((x) => x.title).join(" | "));
    const hasPath = await ev(() => [...document.querySelectorAll("#ppSolid button")].some((x) => x.textContent === "✎ Path"));
    await p.screenshot({ path: "/tmp/pp3171.png" });
    check("the timeline step '⊚ Pipe 1 - ⌀ …, wall …'; the solid's panel offers ✎ Path (bend it later)", /⊚ Pipe 1 - ⌀ /.test(tl) && /wall/.test(tl) && hasPath, { tl: tl.slice(0, 300), hasPath });
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [s1.id, s1.feats[0].id]); await p.waitForTimeout(500);
    const ek = await ev(() => [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k));
    await ev(() => window.PPSolid.setField("dia", "80")); await idle(); await ev(() => window.PPSolid.setField("wall", "0")); await idle();
    const r2 = await ev(() => window.PPSolid.sess().d.round);
    await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info(), L2 = 1.5 - 2 * (2 * 0.06 - Math.PI * 0.06 / 2), want2 = Math.PI * 0.04 ** 2 * L2;
    check("✎ Change Pipe: Diameter / Wall (no Smooth path); ⌀ 80 solid - the corners follow (r 60), π 40² × " + (L2 * 1000).toFixed(0) + " mm within 0.5 %",
      ek.includes("dia") && ek.includes("wall") && !ek.includes("smooth") && r2 === "60" && Math.abs(a2.solids[0].vol / want2 - 1) < 0.005, { ek, r2, vol: a2.solids[0].vol, want2 });
    await lines([[1.5, 0, 0], [1.5, 0, 0.4], [1.9, 0.2, 0.6], [2.2, 0.2, 0.6]]);
    await ev(() => window.PPSolid.run("sx_pipe")); await idle();
    await ev(() => window.PPSolid.setField("dia", "40")); await idle(); await ev(() => window.PPSolid.setField("smooth", true)); await idle();
    await ev(() => window.PPSolid.setField("into", "new")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a3 = await info(), s3 = a3.solids[1], n3 = s3 && s3.sk[s3.feats[0].path].shapePath3.nodes;
    check("Smooth path: a second pipe whose inner points have handles (a curve), built", s3 && n3.length === 4 && n3[1].i && n3[1].o && n3[2].i && s3.vol > 0, { n3, err: a3.err });
    await lines([[0, 2, 0], [0.4, 2, 0], [0.4, 2.4, 0], [0, 2.4, 0]], true);
    await ev(() => window.PPSolid.run("sx_pipe")); await idle();
    await ev(() => window.PPSolid.setField("dia", "40")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a4 = await info(), s4 = a4.solids[2], L4 = 1.6 - 4 * (2 * 0.03 - Math.PI * 0.03 / 2), w4 = Math.PI * 0.02 ** 2 * L4;
    check("a closed square of lines = a ring (corners r 30), π 20² × " + (L4 * 1000).toFixed(0) + " mm within 0.5 %", s4 && s4.sk[s4.feats[0].path].shapePath3.closed && Math.abs(s4.vol / w4 - 1) < 0.005, { vol: s4 && s4.vol, w4, err: a4.err });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
