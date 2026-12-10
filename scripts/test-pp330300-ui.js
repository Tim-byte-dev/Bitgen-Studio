#!/usr/bin/env node
/* bitGen Studio 3.303.0 against the RUNNING app (+ a real browser, OpenCascade in the page): ƒx THE PARAMETERS TABLE in the 📏 Sketcher
 * (ppparams.js) - a 100 mm cube; ƒx Parameters ▸ ＋ width = 60 ▸ ✓ Apply; ✎ the Extrude ▸ Distance "width" typed = 60 mm tall; the table
 * changed to 80 = the cube follows (one undo step); width renamed w = the step says w; w deleted while used = refused; saved with the
 * model. Screenshot /tmp/pp3303.png */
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
    const sid = await ev(() => H3PushPull.state.M.solids[0].id), fid = a0.feats[0].id;
    await pickSolid(); await p.waitForTimeout(400);
    const hasBtn = await ev(() => !!document.querySelector('#ppSolid button[data-params]'));
    check("the solid's panel has ƒx Parameters", hasBtn);
    await ev(() => document.querySelector('#ppSolid button[data-params]').click()); await p.waitForTimeout(200);
    await ev(() => document.querySelector('#ppParams button[data-act="add"]').click()); await p.waitForTimeout(100);
    const setRow = (i, k, v) => ev(([i, k, v]) => { const x = document.querySelector('#ppParams input[data-i="' + i + '"][data-k="' + k + '"]'); x.value = v; x.dispatchEvent(new Event("change")); }, [i, k, v]);
    await setRow(0, "name", "width"); await setRow(0, "expr", "60");
    const shown = await ev(() => [...document.querySelectorAll("#ppParams td.v")].map((x) => x.textContent).join("|"));
    check("the table: width = 60 shows its value", /6 cm|60 mm|0\.06 m/.test(shown), shown);
    await ev(() => document.querySelector('#ppParams button[data-act="apply"]').click()); await idle();
    const t1 = await ev(() => ({ params: H3PushPull.state.M.params, undo: H3PushPull.state.undo.length }));
    check("✓ Apply: the model's table is width = 60, one undo step", JSON.stringify(t1.params) === JSON.stringify([{ name: "width", expr: "60", note: "" }]) && t1.undo === a0.undo + 1, t1);
    // ✎ the Extrude: type "width" in its Distance box
    await ev(([sid, fid]) => window.PPSolid.edit(sid, fid), [sid, fid]); await idle();
    await ev(() => { const x = document.querySelector('#ppSolid input[data-k="dist"]'); x.value = "width"; x.dispatchEvent(new Event("change")); }); await idle();
    const box = await ev(() => ({ v: document.querySelector('#ppSolid input[data-k="dist"]').value, d: window.PPSolid.sess().d.dist }));
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info();
    check("Distance typed 'width': kept as the formula, the cube 60 mm tall", box.v === "width" && box.d === "width" && a1.feats[0].dist === "width" && Math.abs(a1.vol - 0.0006) < 1e-8, { box, dist: a1.feats[0].dist, vol: a1.vol, err: a1.err });
    await pickSolid(); await p.waitForTimeout(400);
    const lab = await ev(() => [...document.querySelectorAll("#ppSolid .sf span")].map((x) => x.textContent).find((t) => /width/.test(t)) || "");
    check("the timeline: '… width (6 cm)'", /width \((6 cm|60 mm|0\.06 m)\)/.test(lab), lab);
    // change the table: 80
    await ev(() => window.PPParams.open()); await p.waitForTimeout(100);
    await setRow(0, "expr", "80");
    const u2 = await ev(() => H3PushPull.state.undo.length);
    await ev(() => document.querySelector('#ppParams button[data-act="apply"]').click()); await idle();
    const a2 = await info();
    check("width = 80 ▸ ✓ Apply: the cube follows - 80 mm tall, one undo step", Math.abs(a2.vol - 0.0008) < 1e-8 && Math.abs(a2.zmax - 0.08) < 1e-6 && a2.undo === u2 + 1, { vol: a2.vol, zmax: a2.zmax, undo: [u2, a2.undo] });
    await p.screenshot({ path: "/tmp/pp3303.png" });
    // rename width -> w
    await ev(() => window.PPParams.open()); await p.waitForTimeout(100);
    await setRow(0, "name", "w");
    await ev(() => document.querySelector('#ppParams button[data-act="apply"]').click()); await idle();
    const a3 = await info(), t3 = await ev(() => H3PushPull.state.M.params);
    check("renamed width -> w: the table and the Extrude's Distance both say w, the cube unchanged", t3[0].name === "w" && a3.feats[0].dist === "w" && Math.abs(a3.vol - 0.0008) < 1e-8, { t3, dist: a3.feats[0].dist });
    // delete w while it is used: refused
    await ev(() => window.PPParams.open()); await p.waitForTimeout(100);
    await ev(() => document.querySelector('#ppParams button[title^="Delete this parameter"]').click()); await p.waitForTimeout(100);
    await ev(() => document.querySelector('#ppParams button[data-act="apply"]').click()); await idle();
    const ref = await ev(() => ({ err: (document.querySelector("#ppParams .bad") || {}).textContent || "", params: H3PushPull.state.M.params }));
    check("deleting w while the Extrude uses it: refused in words, nothing changed", /w is used by Solid/.test(ref.err) && ref.params.length === 1, ref);
    await ev(() => window.PPParams.close());
    // undo back to width = 60 in two steps (rename, 80)
    await ev(() => { H3PushPull.undo(); H3PushPull.undo(); }); await p.waitForTimeout(900);
    const a4 = await info(), t4 = await ev(() => H3PushPull.state.M.params);
    check("↶ ↶: width = 60 again, the cube 60 mm tall", t4[0].name === "width" && t4[0].expr === "60" && Math.abs(a4.vol - 0.0006) < 1e-8, { t4, vol: a4.vol });
    const saved = await ev(() => JSON.parse(JSON.stringify(window.PPGeo.toJson(H3PushPull.state.M))).params);
    check("saved with the model", JSON.stringify(saved) === JSON.stringify(t4), saved);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
