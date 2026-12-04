#!/usr/bin/env node
/* bitGen Studio 3.166.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ➰ SWEEP ALONG A 3D PATH in the 📏
 * Sketcher - a 100 mm square profile + three lines that leave every plane (up, across, up and sideways), ➰ Sweep: the panel has
 * Twist / End width % / End height % / Round corners (auto 75 mm), ✓ OK = a solid of the square's area × the (rounded) path's
 * length; ✎ from the timeline: the end at 50 % (the volume drops to ~0.58), twist 90° (the volume stays); a 0 mm corner radius on
 * a sharp path = a warning, not a crash. Screenshot /tmp/pp3166.png */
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
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy(), null, { timeout: 180000 }); await p.waitForTimeout(300); };
  const info = () => ev(() => {
    const M = H3PushPull.state.M, so = (M.solids || [])[0]; if (!so) return null;
    let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const f = so.body.features[0];
    return { vol: +v.toFixed(7), type: f.type, twist: f.twist, sx: f.scaleX, sy: f.scaleY, round: f.round, label: window.PPSolid.labelOf(f), path3: !!so.sk[f.path].shapePath3, warn: window.PPSolid.warnsOf(so.id).map((w) => w.msg), err: window.PPSolid.state.err };
  });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      localStorage.setItem("h3.pp.section.open", "0");
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    /* a 100 mm square at the origin (facing up) + a path: up 0.5, across X 0.5, then up 0.5 and along Y 0.5 */
    await ev(() => {
      const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo;
      const F = G.addFace(s.M, [[-0.05, -0.05, 0], [0.05, -0.05, 0], [0.05, 0.05, 0], [-0.05, 0.05, 0]]);
      G.addEdge(s.M, [0, 0, 0], [0, 0, 0.5]); G.addEdge(s.M, [0, 0, 0.5], [0.5, 0, 0.5]); G.addEdge(s.M, [0.5, 0, 0.5], [0.5, 0.5, 1]);
      P.commit("t", b0); P.setSel({ f: [F.id], e: s.M.e.filter((E) => Math.hypot(...E.a ? [0] : [0]) >= 0).map((E) => E.id).filter((id) => { const E = s.M.e.find((x) => x.id === id); const a = s.M.v[E.a], b = s.M.v[E.b]; return !(a[2] === 0 && b[2] === 0); }) });
      s.V.view("iso"); s.V.extents(); window.PPSolid.run("sx_sweep");
    }); await idle();
    const f0 = await ev(() => { const s = window.PPSolid.sess(); return s && { type: s.type, p3: !!s.d.p3, fields: [...document.querySelectorAll("#ppSolid label.sr span")].map((x) => x.textContent), round: s.d.round }; });
    check("➰ Sweep with a profile + three lines that leave every plane: no 'must lie in one plane' - the panel has Twist (°), End width %, End height %, Round corners (auto 75 mm)",
      f0 && f0.type === "sweep" && f0.p3 && ["Twist (°)", "End width %", "End height %", "Round corners"].every((x) => f0.fields.includes(x)) && f0.round === "75", f0);
    await ev(() => window.PPSolid.ok()); await idle();
    const i1 = await info();
    // the path's length with its two corners rounded r 60 mm: the straight parts lose 2 × r·tan(θ/2) a corner, the arcs add r·θ
    const segLen = 0.5 + 0.5 + Math.hypot(0.5, 0.5), c1 = Math.PI / 2, c2 = Math.acos(0), r = 0.075;
    const want = 0.01 * (segLen - 2 * r * Math.tan(c1 / 2) + r * c1 - 2 * r * Math.tan(c2 / 2) + r * c2);
    await p.screenshot({ path: "/tmp/pp3166.png" });
    check("✓ OK: a solid swept along the 3D path (shapePath3) = the square's area × the rounded path's length (" + want.toFixed(5) + " m³, within 1 %)", i1 && i1.type === "sweep" && i1.path3 && Math.abs(i1.vol - want) < want * 0.01 && !i1.warn.length, { i1, want });

    /* ✎ from the timeline: the end at 50 %, then a 90° twist */
    await ev(() => { window.PPTimeline.paint(); document.querySelectorAll("#ppTimeline .tli")[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); }); await idle();
    const e1 = await ev(() => { const s = window.PPSolid.sess(); return s && { mode: s.mode, p3: !!s.d.p3, round: s.d.round }; });
    await ev(() => { window.PPSolid.setField("scaleX", "50"); window.PPSolid.setField("scaleY", "50"); }); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i2 = await info();
    check("double-click it on the timeline: ✎ Change Sweep (its 3D fields back, round 75 mm); End width / height 50 % = the volume × ~0.583 (the area shrinking evenly), labelled 'end 50 %'",
      e1 && e1.mode === "edit" && e1.p3 && e1.round === "75" && i2.sx === "50" && i2.sy === "50" && Math.abs(i2.vol / i1.vol - (1 - 0.5 + 0.25 / 3)) < 0.01 && /end 50 %/.test(i2.label), { e1, i2, ratio: i2.vol / i1.vol });
    await ev(() => { document.querySelectorAll("#ppTimeline .tli")[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); }); await idle();
    await ev(() => { window.PPSolid.setField("scaleX", "100"); window.PPSolid.setField("scaleY", "100"); window.PPSolid.setField("twist", "90"); }); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const i3 = await info();
    check("twist 90° (the end back at 100 %): the same volume as untwisted, labelled 'twist 90°'", i3.twist === "90" && Math.abs(i3.vol - i1.vol) < i1.vol * 0.005 && /twist 90°/.test(i3.label), { i3, i1: i1.vol });

    /* sharp corners: said, not a crash */
    await ev(() => { document.querySelectorAll("#ppTimeline .tli")[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); }); await idle();
    await ev(() => { window.PPSolid.setField("round", "0"); }); await idle();
    const e2 = await ev(() => ({ err: window.PPSolid.state.err, warn: (window.PPSolid.sess() || {}).warn, ok: document.getElementById("ppSolidOk") && document.getElementById("ppSolidOk").disabled }));
    check("Round corners 0 on the sharp path: no page error - either built (OpenCascade's own sharp corner) or said in words with ✓ OK off", !errs.length && (!e2.err || (/profile|path|OpenCascade/.test(e2.err) && e2.ok)), e2);
    await ev(() => window.PPSolid.cancel()); await idle();
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
