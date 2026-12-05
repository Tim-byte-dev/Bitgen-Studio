#!/usr/bin/env node
/* bitGen Studio 3.196.0 against the RUNNING app (+ a real browser, OpenCascade in the page): A SOLID'S FACE IS ONE FACE (B2 -
 * ppsolface.js). A ⬚ box 1 m: the pointer over its top lights the whole top (2 triangles), the status counts 6 faces (not 12);
 * ➤ Select: press on the top and drag up = the face follows LIVE (the box's top rises, still 12 triangles - no triangle pulled
 * out) and the release = ONE step, a ⇧ Push/Pull feature in its timeline (volume 1 + d); typed 2 m + Enter = that Push/Pull
 * changed (volume 3); ↶ = back to the dragged one; the ⇧ Push/Pull tool on a side face (click, move, click) = another Push/Pull;
 * ⧈ Offset on a face = the solid's ⧈ Offset; a ⌭ cylinder's curved side lights up whole and is not pushed. Screenshot /tmp/pp3196.png */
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
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await clear(); await p.waitForTimeout(600);
    const box0 = await ev(() => { const M = H3PushPull.state.M, so = M.solids[0], xs = []; M.v.forEach((q) => xs.push(q)); return { o: so.fr.o, mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const cx = (box0.mn[0] + box0.mx[0]) / 2, cy = (box0.mn[1] + box0.mx[1]) / 2, H = box0.mx[2];
    const a0 = await info();
    check("a ⬚ box 1 m: 1 m³, 12 triangles, the status line says 6 faces (its real faces, not its triangles)", Math.abs(a0.vol - 1) < 1e-3 && a0.tris === 12 && /\b6 faces\b/.test(a0.status), a0);
    await ev(() => H3PushPull.tool("select"));
    const top = await scr([cx + 0.2, cy - 0.15, H]);
    await p.mouse.move(top[0] - 20, top[1]); await p.mouse.move(top[0], top[1], { steps: 4 }); await p.waitForTimeout(400);
    const hv = await ev(() => { const V = H3PushPull.state.V, h = V.hover, b = window.PPBrep && window.PPBrep.state.hover; return h && h.face ? { n: V.region(h.face).length } : b && b.kind === "face" ? { n: b.gr[1] / 3, brep: true } : null; });   // 3.197.0: over a solid ◇'s own light
    check("➤ the pointer over the box's top (not picked): the whole top lights up - its 2 triangles, one face", hv && hv.n === 2, hv);
    await p.mouse.down(); await p.mouse.move(top[0], top[1] - 40, { steps: 6 }); await p.mouse.move(top[0], top[1] - 80, { steps: 6 }); await p.waitForTimeout(300);
    const mid = await info();
    check("drag up: the top follows LIVE (higher than 1 m), still 12 triangles - no triangle pulled out, no step yet", mid.zmax > H + 0.02 && mid.tris === 12 && mid.undo === a0.undo, mid);
    await p.mouse.up(); await idle(); await p.waitForTimeout(400);
    const a1 = await info(), d1 = a1.zmax - H;
    check("release = ONE step: a ⇧ Push/Pull feature in the solid's timeline; volume 1 × (1 + d), 12 triangles, nothing loose", a1.feats.length === 2 && /^pushface:/.test(a1.feats[1]) && a1.undo === a0.undo + 1 && Math.abs(a1.vol - (1 + d1)) < 2e-3 && d1 > 0.02 && a1.tris === 12 && !a1.loose && !a1.err, a1);
    await p.screenshot({ path: "/tmp/pp3196.png" });
    await ev(() => { const v = document.getElementById("ppVcb"); v.value = "2m"; v.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }); await idle(); await p.waitForTimeout(400);
    const a2 = await info();
    check("typed 2m + Enter right after = that Push/Pull changed to 2 m (volume 3 m³, top at 3 m, one more step, still 2 features)", a2.feats.length === 2 && a2.feats[1] === "pushface:2000" && Math.abs(a2.vol - 3) < 2e-3 && Math.abs(a2.zmax - (H + 2)) < 1e-3 && a2.undo === a1.undo + 1, a2);
    await ev(() => H3PushPull.undo()); await idle(); await p.waitForTimeout(300);
    const a3 = await info();
    check("↶ = back to the dragged distance", Math.abs(a3.vol - a1.vol) < 2e-3 && a3.feats.length === 2 && a3.feats[1] === a1.feats[1], a3);
    // the ⇧ Push/Pull tool on the front side face (y = mn): click, move, click
    await clear(); await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); }); await p.waitForTimeout(400);
    const side = await ev((a) => { const M = H3PushPull.state.M, V = H3PushPull.state.V, so = M.solids[0], G = window.PPGeo; const r = V.canvas.getBoundingClientRect();
      const c = M.f.filter((F) => F.grp === so.gid).map((F) => ({ F, n: G.faceNormal(M, F) })).filter((x) => x.n[2] < -0.5 + 1 && Math.abs(x.n[2]) < 0.1).map((x) => { const P = x.F.loops[0].map((i) => M.v[i]), m = [0, 1, 2].map((k) => (P[0][k] + P[1][k] + P[2][k]) / 3); const s = V.screen(m); return { n: x.n, m, s: [r.left + s[0], r.top + s[1], s[2]] }; });
      return c.sort((u, v) => u.s[2] - v.s[2])[0]; }, null);
    await ev(() => H3PushPull.tool("pushpull"));
    await p.mouse.move(side.s[0], side.s[1]); await p.waitForTimeout(300); await p.mouse.click(side.s[0], side.s[1]); await p.waitForTimeout(200);
    const out = await scr(side.m.map((x, k) => x + side.n[k] * 0.4));
    await p.mouse.move(out[0], out[1], { steps: 8 }); await p.waitForTimeout(300);
    const mid2 = await info();
    await p.mouse.click(out[0], out[1]); await idle(); await p.waitForTimeout(400);
    const a4 = await info();
    check("⇧ Push/Pull tool on a side face: live while moving, the click = a 2nd Push/Pull feature (the box bigger, 12 triangles)", mid2.tris === 12 && a4.feats.length === 3 && /^pushface:/.test(a4.feats[2]) && a4.vol > a3.vol + 0.05 && a4.tris === 12 && !a4.err, { mid2, a4 });
    // ⧈ Offset tool on the top = the solid's own ⧈ Offset (its panel), not an outline on a triangle
    await ev(() => H3PushPull.tool("offset")); await p.waitForTimeout(200);
    const top2 = await scr([cx + 0.1, cy - 0.1, a4.zmax]);
    await p.mouse.move(top2[0], top2[1]); await p.waitForTimeout(200); await p.mouse.click(top2[0], top2[1]); await idle();
    const off = await ev(() => { const s = window.PPSolid.sess(); return s && { type: s.type, ref: s.d.ref, n: H3PushPull.state.M.f.length }; });
    check("⧈ Offset tool on the box's top = the solid's ⧈ Offset session (its face's reference points up)", off && off.type === "offsetface" && off.ref && off.ref.n[2] > 0.99, off);
    await ev(() => window.PPSolid.cancel(true)); await idle();
    // a cylinder: its curved side lights up whole and is not pushed
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_cylinder", {})); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("front"); V.extents(); H3PushPull.tool("select"); }); await clear(); await p.waitForTimeout(500);
    const c0 = await info(), cm = await ev(() => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.move(cm[0] + 8, cm[1] + 4); await p.mouse.move(cm[0], cm[1], { steps: 3 }); await p.waitForTimeout(400);
    const ch = await ev(() => { const V = H3PushPull.state.V, h = V.hover, b = window.PPBrep && window.PPBrep.state.hover; return h && h.face ? V.region(h.face).length : b && b.kind === "face" ? b.gr[1] / 3 : 0; });
    await p.mouse.down(); await p.mouse.move(cm[0] + 40, cm[1] - 40, { steps: 6 }); await p.mouse.up(); await idle();
    const c1 = await info();
    check("a ⌭ cylinder: its curved side lights up whole (many triangles, one face); a drag on it pushes nothing (the status says why)", ch > 20 && c1.feats.length === c0.feats.length && Math.abs(c1.vol - c0.vol) < 1e-6 && c1.tris === c0.tris && /curved face/.test(c1.msg), { ch, c0, c1 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  finally { try { await ev(() => { const d = document.getElementById("pushpulldock"); if (d && d.classList.contains("maxed")) document.getElementById("ppMaxBtn").click(); }); await p.waitForTimeout(500); } catch (e) { /* closed */ } }   // leave no maximized Sketcher behind (the saved layout)
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
