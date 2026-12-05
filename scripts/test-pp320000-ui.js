#!/usr/bin/env node
/* bitGen Studio 3.200.0 against the RUNNING app: FACES, NOT TRIANGLES (Tim: "fix the faces, right now each face on a cube is
 * split into 2 triangles instead of 1 square, use rectangular topology like blender"). A ⬚ box with one corner moved: the three
 * faces it bends stay ONE face each (body3docc ruledQuad - 6 faces, 6 face groups); ⧉ Plain on a box = 6 real square faces in
 * the model (ppsolface tidy - it was 12 triangles); ⧉ Plain on a ⌭ cylinder = each cap ONE face, the side facets one quad each
 * (no triangle left). Screenshot /tmp/pp3200b.png */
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
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0, zx = -1e9;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); [a, b, c].forEach((q) => { zx = Math.max(zx, q[2]); }); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    return { vol: +v.toFixed(6), zmax: +zx.toFixed(4), tris: M.f.filter((F) => F.grp === so.gid).length, feats: so.body.features.map((f) => f.type + ":" + (f.dist || "")), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, loose: M.f.filter((F) => !F.grp).length,
      status: (document.getElementById("ppInfo") || {}).textContent || "", msg: (document.getElementById("ppMsg") || {}).textContent || "" };
  });
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const clear = () => ev(() => H3PushPull.setSel({}));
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
    const plainOf = async (kind) => {
      await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
      await ev((k) => window.PPPrim.make(k, {}), kind); await idle();
      await ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id), e: [], k: [] }); s.V.view("iso"); s.V.extents(); }); await p.waitForTimeout(400);
      const before = await ev(() => H3PushPull.state.M.f.length);
      const b = await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent.trim() === "⧉ Plain")); 
      await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => x.textContent.trim() === "⧉ Plain").click()); await idle(); await p.waitForTimeout(400);
      return ev((b) => { const M = H3PushPull.state.M, ns = M.f.map((F) => F.loops[0].length); return { before: b, n: M.f.length, solids: M.solids.length, sides: ns, tris: ns.filter((x) => x === 3).length, status: (document.getElementById("ppInfo") || {}).textContent || "" }; }, before);
    };
    const bx = await plainOf("pr_box");
    check("⧉ Plain on a ⬚ box = 6 real SQUARE faces in the model (it kept its 12 triangles before), no longer a solid", bx.before === 12 && bx.n === 6 && bx.solids === 0 && bx.sides.every((x) => x === 4), bx);
    await p.screenshot({ path: "/tmp/pp3200b.png" });
    const cy = await plainOf("pr_cylinder");
    check("⧉ Plain on a ⌭ cylinder = each cap ONE face (an n-gon), the side's flat facets one quad each - no triangle left", cy.solids === 0 && cy.tris === 0 && cy.sides.filter((x) => x > 4).length === 2 && cy.n < cy.before / 1.9, cy);
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const un = await ev(() => ({ solids: H3PushPull.state.M.solids.length }));
    check("Ctrl+Z = the solid back", un.solids === 1, un);
    // the bent box: one corner moved - its 3 faces stay one face each
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const s = H3PushPull.state, so = s.M.solids[0], R = so.fr; window.PPSolid.moveCorners(so.id, [{ p: [500, 500, 1000], d: [300, 0, 300] }]); }); await idle(); await p.waitForTimeout(500);
    const bt = await ev(() => { const s = H3PushPull.state, so = s.M.solids[0], m = window.PPSolid.meshCached(so); return { feats: so.body.features.map((f) => f.type), fg: m ? m.faceGroups.length : -1, err: window.PPSolid.state.err }; });
    check("a box's corner moved out and up (✥ Move corners) = 6 faces - the 3 it bends are ruled quads, not 2 triangles each", bt.feats.join() === "extrude,vmove" && bt.fg === 6 && !bt.err, bt);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
