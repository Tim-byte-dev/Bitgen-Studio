#!/usr/bin/env node
/* bitGen Studio 3.170.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ⤳ SWEEP FACE in the 📏 Sketcher - a
 * 200 mm cube; ◇ Pick ▸ ▢ Faces, its +X side clicked; ⤳ Sweep: the session (Distance, Bend °, Bend toward with the ways in that
 * face - ↑ up among them, End width / height %); bent 45° up over 157 mm (radius 200) = 0.008 + 0.04 × 0.15708 m³ (Pappus), rising
 * above the cube, one ⤳ step in the timeline; ✎ changed to End width 50 % (smaller); a minus distance on the top = a cut.
 * Screenshot /tmp/pp3170.png */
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
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "200")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await pickSolid(); await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); }); await p.waitForTimeout(600);
    const a0 = await info();
    check("a 200 mm cube = 0.008 m³", Math.abs(a0.vol - 0.008) < 1e-7, a0.vol);
    const pk = await pickFace([0.2, 0.1, 0.1]);
    check("◇ Pick ▸ ▢ Faces: its +X side picked", pk.length === 1 && pk[0].kind === "face" && pk[0].ref.n && Math.abs(pk[0].ref.n[0] - 1) < 1e-6, pk);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "⤳ Sweep").click()); await idle();
    const ss = await ev(() => { const b = document.getElementById("ppSolid"); return { head: (b.querySelector(".sh") || {}).textContent, ks: [...b.querySelectorAll("[data-k]")].map((x) => x.dataset.k), ways: [...b.querySelectorAll('select[data-k="bend"] option')].map((o) => o.value + ":" + o.textContent) }; });
    check("⤳ Sweep: the session '⤳ Sweep face' - Distance, Bend °, Bend toward (Straight + the ways in an X-facing face: ±Y, ↑ up, ↓ down), End width / height %",
      /⤳ Sweep face/.test(ss.head) && ["dist", "angle", "bend", "scaleX", "scaleY"].every((k) => ss.ks.includes(k)) && ss.ways.map((w) => w.split(":")[0]).join() === "none,+y,-y,+z,-z", ss);
    await ev(() => window.PPSolid.setField("angle", "45")); await idle();
    const auto = await ev(() => window.PPSolid.sess().d.bend);
    await ev(() => window.PPSolid.setField("bend", "+z")); await idle();
    await ev(() => window.PPSolid.setField("dist", String(200 * Math.PI / 4))); await idle();
    await p.screenshot({ path: "/tmp/pp3170.png" });
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info(), want = 0.008 + 0.04 * (0.2 * Math.PI / 4), f1 = a1.feats[a1.feats.length - 1];
    check("a Bend of 45° picks a way by itself (" + auto + "); ↑ up, 157 mm: + 0.04 × 0.15708 m³ (Pappus) within 0.3 %, rising above the cube (its tilted end's top at z ≈ 0.229 m), one undo step",
      auto === "+y" && Math.abs(a1.vol / want - 1) < 0.003 && a1.zmax > 0.22 && f1.type === "facesweep" && f1.bend === "+z" && a1.undo === a0.undo + 1, { vol: a1.vol, want, zmax: a1.zmax, f1, undo: [a0.undo, a1.undo], err: a1.err });
    await pickSolid(); await p.waitForTimeout(400);
    const tl = await ev(() => [...document.querySelectorAll("#ppTimeline [title]")].map((x) => x.textContent + " " + x.title).join(" | "));
    check("the timeline shows '⤳ Sweep face 1 - …, bent 45°'", /⤳ Sweep face 1/.test(tl) && /bent 45°/.test(tl), tl.slice(0, 300));
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [a1.id, f1.id]); await p.waitForTimeout(500);
    await ev(() => window.PPSolid.setField("scaleX", "50")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a2 = await info();
    check("✎ changed to End width 50 %: smaller than before, still more than the cube", a2.vol < a1.vol - 1e-4 && a2.vol > 0.008 + 1e-4, [a1.vol, a2.vol]);
    const pk2 = await pickFace([0.1, 0.1, 0.2]);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "⤳ Sweep").click()); await idle();
    await ev(() => window.PPSolid.setField("dist", "-50")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const a3 = await info();
    check("a minus distance on the top face = a cut (0.04 × 0.05 m³ less)", pk2.length === 1 && Math.abs((a2.vol - a3.vol) - 0.002) < 2e-6, { pk2, d: a2.vol - a3.vol, err: a3.err });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
