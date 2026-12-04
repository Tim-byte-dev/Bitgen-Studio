#!/usr/bin/env node
/* bitGen Studio 3.172.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ◎ SHAPES ALONG A PATH in the 📏 Sketcher -
 * a ⊚ pipe ⌀ 50 straight up 1 m; the ✂ section at 0.5 m ▸ ◎ Station; the station's Shape line: ▭ Rect (W / H start at the pipe's
 * 50) - the pipe becomes a 50 mm square by halfway and stays square (0.002361 m³ within 1 %); W 80 = bigger; ◯ Round ⌀ 30 = smaller;
 * Shape: same = the round pipe again (0.0019635 m³). Screenshot /tmp/pp3172.png */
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
    await lines([[0, 0, 0], [0, 0, 1]]);
    await ev(() => window.PPSolid.run("sx_pipe")); await idle();
    await ev(() => window.PPSolid.setField("dia", "50")); await idle(); await ev(() => window.PPSolid.ok()); await idle();
    const pick = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    await pick(); await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); }); await p.waitForTimeout(500);
    const a0 = await info(), v0 = a0.solids[0].vol;
    check("a ⊚ pipe ⌀ 50 up 1 m = π 25² × 1000 mm³ (0.0019635 m³) within 0.5 %", Math.abs(v0 / 0.0019635 - 1) < 0.005, v0);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent === "👁 Isolate").click()); await p.waitForTimeout(400);
    await ev(() => window.PPSection.set({ mode: "one", axis: "z", hi: 0.5, lo: null })); await p.waitForTimeout(500);
    await ev(() => document.querySelector('#ppSection button[data-station]').click()); await idle();
    await ev(() => window.PPSection.reset()); await pick(); await p.waitForTimeout(500);
    const line = await ev(() => { const r = document.querySelector('#ppSolid [data-station-shape="0"]'); return r && { sel: r.querySelector('select[data-k="shape"]').value, opts: [...r.querySelectorAll("option")].map((o) => o.value) }; });
    check("◎ Station at 50 %: under its row a Shape line (same / ◯ Round / ▭ Rect), set to 'same'", line && line.sel === "" && line.opts.join() === ",round,rect", line);
    const setK = async (k, v) => { await ev(([k, v]) => { const x = document.querySelector('#ppSolid [data-station-shape="0"] [data-k="' + k + '"]'); x.value = v; x.dispatchEvent(new Event("change")); }, [k, v]); await idle(); await pick(); await p.waitForTimeout(300); };
    await setK("shape", "rect");
    const a1 = await info(), q1 = a1.solids[0].feats[0].stations[0];
    const wh = await ev(() => [...document.querySelectorAll('#ppSolid [data-station-shape="0"] input')].map((x) => x.dataset.k + ":" + x.value));
    await p.screenshot({ path: "/tmp/pp3172.png" });
    check("▭ Rect: W / H start at the pipe's 50; the pipe becomes a 50 mm square by halfway and stays square - 0.002361 m³ within 1 %, one undo step",
      q1.shape === "rect" && q1.sw === "50" && q1.sh === "50" && wh.join() === "sw:50,sh:50" && Math.abs(a1.solids[0].vol / 0.002361 - 1) < 0.01 && a1.undo === a0.undo + 2 && !a1.err, { q1, wh, vol: a1.solids[0].vol, undo: [a0.undo, a1.undo], err: a1.err });
    await setK("sw", "80");
    const a2 = await info();
    check("W 80: bigger", a2.solids[0].vol > a1.solids[0].vol + 1e-4, [a1.solids[0].vol, a2.solids[0].vol]);
    await setK("shape", "round"); await setK("sd", "30");
    const a3 = await info();
    check("◯ Round ⌀ 30: smaller than the plain pipe (it narrows to ⌀ 30 by halfway and stays)", a3.solids[0].feats[0].stations[0].shape === "round" && a3.solids[0].vol < v0 - 2e-4, a3.solids[0].vol);
    await setK("shape", "");
    const a4 = await info(), q4 = a4.solids[0].feats[0].stations[0];
    check("Shape: same - the round pipe again (no shape kept on the station)", !q4.shape && !q4.sd && Math.abs(a4.solids[0].vol - v0) < 2e-6, { q4, v: a4.solids[0].vol });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
