#!/usr/bin/env node
/* bitGen Studio 3.217.0 against the RUNNING app: SPACE AFTER A MOVE = ITS DIMENSIONS (L2; Tim: "if user presses spacebar after a move
 * show the dimensions and allow user to change dimensions"). A square on the ground picked, ✥ moved 0.5 m along red (typed): Space
 * = the box (X 0.5 m …); X set to 1 m + Enter = the square 1 m from where it was, still ONE undo step; Space again = ➤ Select. A
 * ⟳ turn of 30° typed, Space, 45 = turned 45° in all. A ⬚ box's top picked, moved up 0.5 m (1.5 m³), Space, Distance 0.2 + Enter =
 * 1.2 m³, one ✥ step; Esc closes. Screenshot /tmp/pp3217.png. (Built from test-pp321600-ui.js:)
 * ⌒ CURVED EDGES C3 (claude/PROPOSAL-CURVE-EDGES.md). A square on the ground, its back
 * edge curved: a handle dragged with SHIFT = the other one mirrored (a symmetric curve, one step). A ⬚ box: its ▤ Top rim picked
 * (4 edges), right-click one of them = "╱ 4 edges of …" ⌒ Curve 4 edges - flat in the top face = ONE step, 4 ⌒ features, the exact
 * volume; ↶. A curved line + ⊚ Pipe = the pipe's path is ONE Bézier span (2 nodes with handles). Screenshot /tmp/pp3216.png */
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
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const U = () => ev(() => H3PushPull.state.undo.length);
  const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && window.PPPrim && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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

    const info = () => ev(() => { const S = H3PushPull.state, F = S.M.f.find((F) => !F.grp); return { xs: F ? F.loops[0].map((i) => S.M.v[i].slice()) : null, undo: S.undo.length, tool: S.T.name(), dims: !!document.getElementById("ppDims") }; });
    const vcb = (t) => ev((t) => { const v = document.getElementById("ppVcb"); v.value = t; v.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }, t);
    const space = async () => { await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press(" "); await p.waitForTimeout(400); };
    const field = (k, v) => ev(([k, v]) => { const i = document.querySelector('#ppDims input[data-k="' + k + '"]'); if (!i) return false; i.value = v; i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); return true; }, [k, v]);
    /* 1. a drawn square moved */
    await ev(() => { const st = H3PushPull.state; window.PPGeo.addFace(st.M, [[0, 0, 0], [0.2, 0, 0], [0.2, 0.2, 0], [0, 0.2, 0]]); st.V.rebuild(); st.V.view("iso"); st.V.extents(); H3PushPull.setSel({ f: st.M.f.map((F) => F.id) }); H3PushPull.tool("move"); });
    await p.waitForTimeout(500);
    const b0 = await info();
    await vcb("0.5,0,0"); await p.waitForTimeout(400);
    const b1 = await info();
    await space();
    const d1 = await ev(() => { const b = document.getElementById("ppDims"); return b ? [...b.querySelectorAll("input")].map((i) => i.dataset.k + "=" + i.value).join("|") : null; });
    check("✥ a square moved 0.5 m (typed); Space = the box at it: X / Y / Z / Distance", Math.abs(b1.xs[0][0] - 0.5) < 1e-9 && b1.undo === b0.undo + 1 && d1 && /^x=/.test(d1) && /\|d=/.test(d1) && /0\.5|50/.test(d1), { b1, d1 });
    await field("x", "1"); await p.waitForTimeout(500);
    const b2 = await info();
    await p.screenshot({ path: "/tmp/pp3217.png" });
    check("X set to 1 m + Enter: the square 1 m from where it was (not 1.5), still ONE undo step, the box open with X 1 m", Math.abs(b2.xs[0][0] - 1) < 1e-9 && b2.undo === b0.undo + 1 && b2.dims, b2);
    await vcb("0.25"); await p.waitForTimeout(500);
    const b3 = await info();
    check("the Measurements box types into it: 0.25 = that distance the same way (0.25 m from the start), one step", Math.abs(b3.xs[0][0] - 0.25) < 1e-9 && b3.undo === b0.undo + 1, b3);
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press(" "); await p.waitForTimeout(400);
    const b4 = await info();
    check("Space again (the box open) = closed + ➤ Select", !b4.dims && b4.tool === "select", b4);
    await ev(() => H3PushPull.undo()); await p.waitForTimeout(300);
    const b5 = await info();
    check("↶ once = the square back where it started", Math.abs(b5.xs[0][0]) < 1e-9 && b5.undo === b0.undo, b5);
    /* 2. a turn */
    await ev(() => { const st = H3PushPull.state; H3PushPull.setSel({ f: st.M.f.map((F) => F.id) }); H3PushPull.tool("rotate"); });
    await vcb("30"); await p.waitForTimeout(400); await space();
    const r1 = await ev(() => { const i = document.querySelector('#ppDims input[data-k="a"]'); return i ? i.value : null; });
    await field("a", "45"); await p.waitForTimeout(500);
    const r2 = await info(), ang = Math.atan2(r2.xs[1][1] - r2.xs[0][1], r2.xs[1][0] - r2.xs[0][0]) * 180 / Math.PI;
    check("⟳ turned 30° (typed), Space = Angle 30; 45 + Enter = turned 45° in all, one step", r1 === "30" && Math.abs(ang - 45) < 1e-6 && r2.undo === b0.undo + 1, { r1, ang, r2 });
    await ev(() => window.PPDims.close());
    /* 3. a solid's picked face */
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); }); await p.waitForTimeout(600);
    const bb = await ev(() => { const M = H3PushPull.state.M, xs = M.v; return { mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const cx = (bb.mn[0] + bb.mx[0]) / 2, cy = (bb.mn[1] + bb.mx[1]) / 2, H = bb.mx[2];
    const vol = () => ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; let v = 0; st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => st.M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return { v: +v.toFixed(5), undo: st.undo.length, feats: so.body.features.map((f) => f.type), tool: st.T.name() }; });
    const s0 = await scr([cx + 0.1, cy - 0.1, H]); await p.mouse.move(s0[0] - 10, s0[1]); await p.mouse.move(s0[0], s0[1], { steps: 3 }); await p.mouse.click(s0[0], s0[1]); await p.waitForTimeout(500);
    const v0 = await vol();
    await vcb("0,0,0.5"); await idle();
    const v1 = await vol();
    await space();
    const dd = await ev(() => !!document.getElementById("ppDims"));
    check("a box's top picked (✥), typed 0,0,0.5 = 1.5 m³; Space = the box", v0.tool === "move" && Math.abs(v1.v - 1.5) < 2e-3 && v1.undo === v0.undo + 1 && dd, { v0, v1, dd });
    await field("d", "0.2"); await idle();
    const v2 = await vol();
    check("Distance 0.2 + Enter = 1.2 m³, still ONE ✥ step (the first one taken back)", Math.abs(v2.v - 1.2) < 2e-3 && v2.undo === v0.undo + 1 && v2.feats.join() === "extrude,vmove", v2);
    await ev(() => H3PushPull.state.V.canvas.focus()); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    check("Esc closes the box", !(await ev(() => !!document.getElementById("ppDims"))));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
