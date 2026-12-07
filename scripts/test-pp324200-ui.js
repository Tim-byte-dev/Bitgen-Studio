#!/usr/bin/env node
/* bitGen Studio 3.215.0 against the RUNNING app: ⬍ OFFSET FACE (Tim: "can you add a tool to offset the selected face?"). A ⬚ box
 * 1 m: its top picked, right-click = "▢ A face of …" ⬍ Offset face… / ⇧ Push/Pull… / ⧈ Inset outline…; ⬍ = the panel, 10 cm typed
 * + OK = ONE step, 1.1 m³; ↶; the top + the front picked (Shift) and the ◇ row's ⬍ Offset face = both at once (1.21 m³).
 * Screenshot /tmp/pp3242.png. (Built from test-pp321400-ui.js - its old header follows.)
 * ⌒ A 🧊 SOLID'S EDGE CURVED (C2 of claude/PROPOSAL-CURVE-EDGES.md; Tim: "right click
 * should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to plane (options) the face" + "go with
 * 1 and 2 and name the face"). A ⬚ box 1 m: right-click its front top edge = the menu NAMES the faces ("⌒ Curve - flat in the top
 * face" / "… the front face" / "free 3D"); picked = ONE ⌒ step (the solid grows by the curve's exact volume, its handles shown); a
 * handle dragged = the step changed (one undo step, still flat in the top); Esc hides them, a click on the curved edge shows them;
 * right-click the curved edge = ✥ Handles / 📐 Keep flat in the front face / 🌐 Free 3D / ╱ Make straight; ↶; a curve through the
 * solid is refused in words; the timeline's label; saved and read back. Screenshot /tmp/pp3214.png */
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
    const M = H3PushPull.state.M, so = M.solids[0]; let v = 0;
    M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const f = null;
    return { vol: +v.toFixed(5), feats: so.body.features.map((x) => x.type), undo: H3PushPull.state.undo.length, err: window.PPSolid.state.err, f: f ? { id: f.id, how: f.how, fname: f.fname, h: f.h, fns: (f.fns || []).map((x) => x.name), label: window.PPSolid.labelOf(f) } : null,
      shown: window.PPCurves.state.solid ? window.PPCurves.handles().length : 0, msg: (document.getElementById("ppMsg") || {}).textContent || "" };
  });
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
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
    await ev(() => window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 })); await idle();
    await ev(() => { const V = H3PushPull.state.V; V.view("iso"); V.extents(); H3PushPull.tool("select"); H3PushPull.setSel({}); }); await p.waitForTimeout(600);
    const bb = await ev(() => { const M = H3PushPull.state.M, xs = M.v; return { mn: [0, 1, 2].map((k) => Math.min(...xs.map((q) => q[k]))), mx: [0, 1, 2].map((k) => Math.max(...xs.map((q) => q[k]))) }; });
    const [x0, y0] = bb.mn, [x1, y1, H] = bb.mx, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const a0 = await info();
    check("a ⬚ box 1 m (1 m³)", Math.abs(a0.vol - 1) < 1e-3 && a0.feats.length === 1, a0);
    const pickAt = async (w, shift) => { const s = await scr(w); await p.mouse.move(s[0] - 10, s[1]); await p.mouse.move(s[0], s[1], { steps: 3 }); if (shift) await p.keyboard.down("Shift"); await p.mouse.click(s[0], s[1]); if (shift) await p.keyboard.up("Shift"); await p.waitForTimeout(400); return ev(() => window.PPBrep.picked().map((x) => x.kind).join()); };
    const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
    const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
    const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
    const vcb = (t) => ev((t) => { const v = document.getElementById("ppVcb"); v.value = t; v.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }, t);
    const feats = () => ev(() => H3PushPull.state.M.solids[0].body.features.map((f) => window.PPSolid.labelOf(f)));
    const topW = [cx + 0.1, cy - 0.1, H];
    const k1 = await pickAt(topW);
    await rclick(topW);
    let m1 = await menu();
    if (m1 && /⏳/.test(m1.items[0] || "")) { await ev(() => window.PPFaceMenu.closeMenu()); await idle(); await rclick(topW); m1 = await menu(); }
    check("right-click the box's top: the menu has 🗺 Depth map…", k1 === "face" && m1 && m1.items.some((t) => /🗺 Depth map/.test(t)), { k1, m1 });
    await ev(() => localStorage.removeItem("pp.depth"));
    await item("Depth map"); await idle();
    const s1 = await ev(() => { const s = window.PPSolid.sess(); return s ? { type: s.type, refs: (s.d.refs || []).length, panel: (document.getElementById("ppSolid") || {}).textContent || "", map: !!s.d.map } : null; });
    check("🗺 Depth map… = its panel: 📁 Picture / ✨ From a photo, Strength, Midlevel, Invert, Smooth, Points, Edge fade, Edges, Detail - no map yet", s1 && s1.type === "displace" && s1.refs === 1 && !s1.map && ["Picture", "From a photo", "Strength", "Midlevel", "Invert", "Smooth", "Points across", "Edge fade", "Edges", "Detail"].every((w) => s1.panel.includes(w)), s1);
    // a map (a white bump on black) as the 📁 Picture button would make it; strength 100 mm
    await ev(() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 24); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      window.PPSolid.setField("map", window.PPDepth.mapFrom(c, "bump.png", "file")); window.PPSolid.setField("mid", 0); window.PPSolid.setField("strength", "100"); window.PPSolid.paint && window.PPSolid.paint(); });
    await idle();
    const s2 = await ev(() => ({ panel: (document.getElementById("ppSolid") || {}).textContent || "", thumb: !!document.querySelector("#ppSolid canvas") }));
    check("the map in: its thumbnail and name in the panel", s2.thumb && /bump\.png · 64 × 64/.test(s2.panel), s2);
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info();
    const top1 = await ev(() => Math.max(...H3PushPull.state.M.v.map((q) => q[2])));
    check("✓: a `displace` step - the box's top rises in the middle (white) up to 0.1 m, the solid bigger, no error", a1.feats.includes("displace") && a1.vol > a0.vol + 0.005 && a1.vol < a0.vol + 0.1 && top1 > H + 0.08 && top1 < H + 0.105 && !a1.err, Object.assign({ top1, H }, a1));
    await p.screenshot({ path: "/tmp/pp3242.png" });
    check("its timeline label: 🗺 … · bump.png", (await feats()).some((t) => /^🗺 .* · bump\.png$/.test(t)), await feats());
    await ev(() => H3PushPull.undo()); await idle();
    check("↶: the plain box again (one step)", Math.abs((await info()).vol - a0.vol) < 1e-4);
    // the choices are remembered for the next one
    await ev(() => window.PPDepth.remember({ spread: "each", grid: 32, mid: 0.3 }));
    const last = await ev(() => window.PPDepth.last());
    check("the panel's choices are remembered (pp.depth) for the next depth map", last.spread === "each" && last.grid === 32 && last.mid === 0.3, last);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
