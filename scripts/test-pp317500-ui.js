#!/usr/bin/env node
/* bitGen Studio 3.175.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⊙ HOLE, ⊞ PATTERN, ⇋ MIRROR in the 📏
 * Sketcher on a 100 mm cube - ⊞ Pattern (three in a row, 150 apart) = 3 ×; ⇋ Mirror (a plane facing X at its +X side) = 2 × (the
 * copy touching it, one solid); ◇ Pick ▸ the top face ▸ ⊙ Hole ⌀ 20 right through = − π 10² × 100 mm³; each one ⊞ / ⇋ / ⊙ step in
 * the timeline (one undo step). Screenshot /tmp/pp3175.png */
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
    const btns = await ev(() => [...document.querySelectorAll("#ppSolid button[data-feat]")].map((x) => x.textContent));
    check("the solid's panel offers ⊞ Pattern and ⇋ Mirror", btns.join() === "⊞ Pattern,⇋ Mirror", btns);
    await ev(() => document.querySelector('#ppSolid button[data-feat="pattern"]').click()); await idle();
    const pk = await ev(() => { const b = document.getElementById("ppSolid"); return { head: (b.querySelector(".sh") || {}).textContent, ks: [...b.querySelectorAll("[data-k]")].map((x) => x.dataset.k), d: window.PPSolid.sess().d }; });
    check("⊞ Pattern's panel: Of / Kind / Direction / Count / Spacing / Direction 2 / Count 2 - three in a row along +X, 150 apart", /⊞ Pattern/.test(pk.head) && ["of", "kind", "dir", "count", "spacing", "dir2", "count2"].every((k) => pk.ks.includes(k)) && pk.d.count === "3" && pk.d.dir === "x" && +pk.d.spacing === 150, pk);
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info();
    check("✓ OK: three cubes (3 ×), a ⊞ step, one undo step", Math.abs(a1.vol / v0 - 3) < 1e-3 && a1.feats[a1.feats.length - 1].type === "pattern" && a1.undo === a0.undo + 1, { r: a1.vol / v0, undo: [a0.undo, a1.undo] });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(700); await pickSolid(); await p.waitForTimeout(400);
    await ev(() => document.querySelector('#ppSolid button[data-feat="mirror"]').click()); await idle();
    const md = await ev(() => Object.assign({}, window.PPSolid.sess().d));
    await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info();
    check("⇋ Mirror (a plane facing X at its +X side, x 100): the copy beside it - 2 ×, one solid, a ⇋ step", md.axis === "x" && Math.abs(md.o[0] - 100) < 1e-6 && Math.abs(a2.vol / v0 - 2) < 1e-3 && a2.feats[a2.feats.length - 1].type === "mirror", { md, r: a2.vol / v0 });
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(700);
    const pk2 = await pickFace([0.05, 0.05, 0.1]);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "⊙ Hole").click()); await idle();
    await ev(() => window.PPSolid.setField("dia", "20")); await idle(); await ev(() => window.PPSolid.setField("thru", true)); await idle();
    await p.screenshot({ path: "/tmp/pp3175.png" });
    await ev(() => window.PPSolid.ok()); await idle();
    const a3 = await info(), want = v0 - Math.PI * 0.01 ** 2 * 0.1, f3 = a3.feats[a3.feats.length - 1];
    check("◇ Pick ▸ the top face ▸ ⊙ Hole ⌀ 20 right through: − π 10² × 100 mm³ (within 0.5 %), a ⊙ step at the picked point", pk2.length === 1 && f3.type === "hole" && f3.pts.length === 1 && f3.thru && Math.abs(a3.vol / want - 1) < 0.005, { vol: a3.vol, want, f3: f3 && { pts: f3.pts, thru: f3.thru, dia: f3.dia }, err: a3.err });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
