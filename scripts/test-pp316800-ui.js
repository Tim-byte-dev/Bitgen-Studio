#!/usr/bin/env node
/* bitGen Studio 3.168.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◎ STATIONS on a 3D sweep in the 📏
 * Sketcher - a 100 mm square swept straight up 1 m (+ a box elsewhere); 👁 isolated, the ✂ section cuts at 0.5 m: its panel offers
 * ◎ Station; click = a station at 50 % (one undo step), listed in the solid's panel; its X / Y set to 50 % = the volume 7⁄12 of
 * the straight one (the size blended straight 1 → 0.5 → 1); turned 45° = the same volume; ✕ takes it out (the volume back);
 * ✎ Path draws its ring. Screenshot /tmp/pp3168.png */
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
  const sw = () => ev(() => {
    const M = H3PushPull.state.M, so = M.solids.find((s) => s.body.features[0].type === "sweep"); if (!so) return null;
    let v = 0; M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const f = so.body.features[0], V = H3PushPull.state.V, PE = window.PPPath.state, g = V.scene.getObjectByName("pp-path");
    return { vol: +v.toFixed(7), nodes: so.sk[f.path].shapePath3.nodes, on: PE.on, sel: PE.sel, work: PE.nodes.length, ghost: !!(V.ghost && V.ghost.has(so.gid)), only: V.only ? [...V.only] : null, overlay: !!g, preview: !!(g && g.children.some((c) => c.userData.preview)), undo: H3PushPull.state.undo.length, gid: so.gid, err: window.PPSolid.state.err };
  });
  const nodeAt = (i) => ev((i) => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.body.features[0].type === "sweep"), V = s.V, n = window.PPPath.state.nodes[i], w = window.PPSolid.toWorld(so.fr, n.p), r = V.canvas.getBoundingClientRect(), q = V.screen(w); return [r.left + q[0], r.top + q[1]]; }, i);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPPath && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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
    await ev(() => { const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), F = window.PPGeo.addFace(s.M, [[3, 3, 0], [3.5, 3, 0], [3.5, 3.5, 0], [3, 3.5, 0]]); P.commit("t", b0); P.setSel({ f: [F.id] }); window.PPSolid.run("sx_extrude"); }); await idle();
    await ev(() => window.PPSolid.setField("dist", "2000")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    await ev(() => {
      const P = window.H3PushPull, s = P.state, b0 = P.snapshot(), G = window.PPGeo, before = new Set(s.M.e.map((E) => E.id));
      const F = G.addFace(s.M, [[-0.05, -0.05, 0], [0.05, -0.05, 0], [0.05, 0.05, 0], [-0.05, 0.05, 0]]); G.addEdge(s.M, [0, 0, 0], [0, 0, 1]);
      P.commit("t", b0); P.setSel({ f: [F.id], e: s.M.e.filter((E) => !before.has(E.id)).map((E) => E.id) }); window.PPSolid.run("sx_sweep");
    }); await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const pick = () => ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.body.features[0].type === "sweep"); H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    await pick(); await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); }); await p.waitForTimeout(500);
    const i0 = await sw();
    check("a 100 mm square swept straight up 1 m = 0.01 m³", i0 && Math.abs(i0.vol - 0.01) < 1e-5, i0);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "👁 Isolate").click()); await p.waitForTimeout(500);
    await ev(() => window.PPSection.set({ mode: "one", axis: "z", hi: 0.5, lo: null })); await p.waitForTimeout(500);
    const btn = await ev(() => { const x = document.querySelector('#ppSection button[data-station]'); return x && { t: x.textContent, title: x.title }; });
    check("👁 isolated + the section cut at 0.5 m: its panel offers ◎ Station (where it crosses the sweep's path, 50 %)", btn && btn.t === "◎ Station" && /50 %/.test(btn.title), btn);
    await ev(() => document.querySelector('#ppSection button[data-station]').click()); await idle();
    await ev(() => window.PPSection.reset()); await pick(); await p.waitForTimeout(500);
    const i1 = await sw(), rows = await ev(() => [...document.querySelectorAll("#ppSolid [data-station]")].map((r) => r.textContent.trim()));
    const st1 = await ev(() => { const so = H3PushPull.state.M.solids.find((x) => x.body.features[0].type === "sweep"); return so.body.features[0].stations; });
    check("◎ Station: a station at t 0.5 on the sweep (one undo step), listed in the solid's panel as '50 %'; the solid the same", st1 && st1.length === 1 && Math.abs(st1[0].t - 0.5) < 0.01 && rows.length === 1 && /^50 %/.test(rows[0]) && Math.abs(i1.vol - i0.vol) < 1e-6 && i1.undo === i0.undo + 1, { st1, rows, i1 });
    const setBox = async (k, v) => { await ev(([k, v]) => { const x = document.querySelector('#ppSolid [data-station="0"] input[data-k="' + k + '"]'); x.value = v; x.dispatchEvent(new Event("change")); }, [k, v]); await idle(); await pick(); await p.waitForTimeout(300); };
    await setBox("sx", "50"); await setBox("sy", "50");
    const i2 = await sw();
    check("its X and Y set to 50 %: the volume = 7⁄12 of the straight one (the size blended straight 1 → 0.5 → 1), within 0.5 %", Math.abs(i2.vol / i0.vol - 7 / 12) < 0.005, { v0: i0.vol, v2: i2.vol, r: i2.vol / i0.vol });
    await setBox("sx", "100"); await setBox("sy", "100"); await setBox("a", "45");
    const i3 = await sw();
    check("back to 100 % and turned 45°: the same volume as straight (a turn does not cut the corners), within 0.3 %", Math.abs(i3.vol / i0.vol - 1) < 0.003, { v0: i0.vol, v3: i3.vol });
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "✎ Path").click()); await p.waitForTimeout(600);
    const ring = await ev(() => { const g = H3PushPull.state.V.scene.getObjectByName("pp-path"); return !!(g && g.children.some((c) => c.userData.station)); });
    await p.screenshot({ path: "/tmp/pp3168.png" });
    check("✎ Path draws the station's ring", ring);
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(300); await pick(); await p.waitForTimeout(300);
    await ev(() => document.querySelector('#ppSolid [data-station="0"] button').click()); await idle(); await pick(); await p.waitForTimeout(300);
    const i4 = await sw(), st4 = await ev(() => H3PushPull.state.M.solids.find((x) => x.body.features[0].type === "sweep").body.features[0].stations || []);
    check("✕: the station out - none left, the volume the straight one's", st4.length === 0 && Math.abs(i4.vol - i0.vol) < 1e-6, { st4, v: i4.vol });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
