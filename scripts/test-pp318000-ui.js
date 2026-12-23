#!/usr/bin/env node
/* bitGen Studio 3.180.0 against the RUNNING app (+ a real browser): 🏛 the building tools hidden until pressed; THE DRAWING TOOLS
 * AFTER THE FIRST USE (Tim: "check drawing tools they fail after first use") - a small box pushed up, a rectangle started next to
 * the far side's corners (the click that used to snap to a HIDDEN middle and draw nothing) now lands on the top; ◯ Segments in
 * ⚙ Properties (the tool's, the circle just drawn - redrawn with 8, its radius - and a picked circle's); ⬚ Shapes - ◼ Box and
 * ● Sphere from the toolbox (OpenCascade in the page), the box's Height changed in its panel = rebuilt; ✂ Caps Both / Top / None
 * on a cut. Screenshot /tmp/pp3180.png */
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
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1]]; }, w);
  const clk = async (w) => { const q = await scr(w); await p.mouse.move(q[0], q[1], { steps: 5 }); await p.waitForTimeout(120); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(220); };
  const btn = async (id) => { const r = await ev((id) => { const q = document.getElementById(id).getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, id); await p.mouse.click(r[0], r[1]); await p.waitForTimeout(250); };
  const faces = () => ev(() => H3PushPull.state.M.f.length);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await ev(() => { Object.keys(localStorage).filter((k) => /^h3\.pparch/.test(k)).forEach((k) => localStorage.removeItem(k)); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPPrim && window.PPSection && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T && document.getElementById("ppT_pr_box") && document.getElementById("ppArchBtn"), null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(2500);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(800);

    /* 🏛 */
    const a0 = await ev(() => ({ lit: document.getElementById("ppArchBtn").classList.contains("on"), wall: getComputedStyle(document.getElementById("ppT_wall")).display, plan: getComputedStyle(document.getElementById("ppPlan")).display, rect: getComputedStyle(document.getElementById("ppT_rect")).display }));
    check("🏛 Architecture not pressed: the building tools (🧱 Wall, 📐 Plan …) hidden, the drawing tools there", !a0.lit && a0.wall === "none" && a0.plan === "none" && a0.rect !== "none", a0);
    await btn("ppArchBtn");
    const a1 = await ev(() => ({ lit: document.getElementById("ppArchBtn").classList.contains("on"), wall: getComputedStyle(document.getElementById("ppT_wall")).display }));
    await btn("ppArchBtn");
    const a2 = await ev(() => getComputedStyle(document.getElementById("ppT_wall")).display);
    check("…pressed: they show (lit); pressed again: hidden", a1.lit && a1.wall !== "none" && a2 === "none", { a1, a2 });

    /* the drawing tools after the first use */
    await ev(() => H3PushPull.state.V.view("iso")); await p.waitForTimeout(400);
    await btn("ppT_rect"); await clk([0, 0, 0]); await clk([0.5, 0.3, 0]);
    await btn("ppT_rect"); await clk([1, 0, 0]); await clk([1.5, 0.3, 0]);
    const f2 = await faces();
    await ev(() => { const P = H3PushPull, s = P.state, b0 = P.snapshot(), F = s.M.f.find((x) => s.M.v[x.loops[0][0]][0] > 0.9); window.PPGeo.pushPull(s.M, F.id, 0.3); P.commit("t", b0); });
    const f3 = await faces();
    await btn("ppT_rect"); await clk([1.1, 0.05, 0.3]); await clk([1.3, 0.2, 0.3]);
    const top = await ev(() => { const M = H3PushPull.state.M; return { n: M.f.length, onTop: M.f.filter((F) => F.loops[0].every((i) => Math.abs(M.v[i][2] - 0.3) < 1e-6)).length, msg: document.getElementById("ppMsg").textContent }; });
    check("two rectangles; one pushed up 0.3 m; a THIRD rectangle on its top (its first corner beside the far side's hidden corners) is drawn there - a face on the top", f2 === 2 && top.n === f3 + 1 && top.onTop === 2 && /a face/.test(top.msg), { f2, f3, top });
    await clk([0.05, 1, 0]); await clk([0.4, 1.3, 0]);
    check("…and the tool goes on drawing (a fourth on the ground)", (await faces()) === top.n + 1);

    // Esc ends a line run - the Line tool stays on (it used to leave for 🔄 Orbit: the next click turned the view); Esc again = Orbit
    await btn("ppT_line"); const e0 = await ev(() => H3PushPull.state.M.e.length);
    await clk([0, 2.5, 0]); await clk([0.6, 2.5, 0]); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const l1 = await ev(() => ({ tool: H3PushPull.state.T.name(), msg: document.getElementById("ppMsg").textContent }));
    await clk([0, 2.8, 0]); await clk([0.6, 2.8, 0]); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const e2 = await ev(() => H3PushPull.state.M.e.length);
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    const l3 = await ev(() => H3PushPull.state.T.name());
    check("╱ a line + Esc: the line ends, the Line tool stays ('still drawing'); a second line drawn; Esc again = 🔄 Orbit", l1.tool === "line" && /the line ended - still drawing/.test(l1.msg) && e2 === e0 + 2 && l3 === "orbit", { l1, e0, e2, l3 });

    /* ◯ Segments */
    await btn("ppT_circle");
    const pr0 = await ev(() => { const b = document.getElementById("ppProps"), i = b && b.querySelector("input[data-segments]"); return { shown: !!b && b.style.display !== "none", head: b && (b.querySelector(".pph") || {}).textContent, seg: i && i.value }; });
    check("◯ Circle on: ⚙ Properties shows its Segments (24) for the next one", pr0.shown && /◯ Circle - the next one/.test(pr0.head) && pr0.seg === "24", pr0);
    await clk([2.5, 0.5, 0]); await clk([2.8, 0.5, 0]);
    const pr1 = await ev(() => { const b = document.getElementById("ppProps"); return { head: (b.querySelector(".pph") || {}).textContent, seg: (b.querySelector("input[data-segments]") || {}).value, r: (b.querySelector("input[data-radius]") || {}).value }; });
    check("a circle drawn: ⚙ shows the circle just drawn - Segments 24, Radius 0.3", /just drawn/.test(pr1.head) && pr1.seg === "24" && Math.abs(+pr1.r - 0.3) < 1e-3, pr1);
    await ev(() => { const i = document.querySelector("#ppProps input[data-segments]"); i.value = "8"; i.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    const c8 = await ev(() => { const M = H3PushPull.state.M, F = M.f.find((x) => x.circ === "circle"); return { n: F && F.loops[0].length, seg: document.querySelector("#ppProps input[data-segments]").value, undo: H3PushPull.state.undo.length }; });
    check("Segments 8: the circle redrawn with 8 (one ↶ step), the panel follows", c8.n === 8 && c8.seg === "8", c8);
    await ev(() => { const i = document.querySelector("#ppProps input[data-radius]"); i.value = "0.5"; i.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    const cr = await ev(() => { const M = H3PushPull.state.M, F = M.f.find((x) => x.circ === "circle"), C = window.PPGeo.circleOf(M, F); return { r: C.r, n: C.sides, c: C.c }; });
    check("Radius 0.5: redrawn bigger round the same centre, still 8", Math.abs(cr.r - 0.5) < 1e-6 && cr.n === 8 && Math.abs(cr.c[0] - 2.5) < 1e-6, cr);
    await clk([2.5, 2, 0]); await clk([2.7, 2, 0]);
    const n24 = await ev(() => H3PushPull.state.M.f.filter((x) => x.circ === "circle").map((x) => x.loops[0].length).sort().join());
    check("the next circle has 8 too (the tool's Segments followed)", n24 === "8,8", n24);
    await ev(() => H3PushPull.tool("select")); await clk([2.45, 0.55, 0]); await p.waitForTimeout(200);
    const ps = await ev(() => { const b = document.getElementById("ppProps"), s = H3PushPull.state; return { txt: b.textContent, seg: (b.querySelector("input[data-segments]") || {}).value, sel: s.sel.f.map((id) => (window.PPGeo.face(s.M, id) || {}).circ) }; });
    if (ps.seg == null) throw new Error("no Segments for the picked circle: " + JSON.stringify(ps).slice(0, 400));
    await ev(() => { const i = document.querySelector("#ppProps input[data-segments]"); i.value = "12"; i.dispatchEvent(new Event("change")); }); await p.waitForTimeout(200);
    const p12 = await ev(() => { const s = H3PushPull.state, F = window.PPGeo.face(s.M, s.sel.f[0]); return { n: F && F.loops[0].length, circ: F && F.circ }; });
    check("a picked circle (Select): ⚙ Face + ◯ Circle - its Segments; 12 = redrawn, still picked", /◯ Circle/.test(ps.txt) && ps.seg === "8" && p12.n === 12 && p12.circ === "circle", { ps: ps.seg, p12 });

    /* ⬚ Shapes */
    const sc = await ev(() => [...document.querySelectorAll("#ppTools .ppprimsep ~ button.ppprim")].map((x) => x.id).join());
    check("the toolbox has Shapes: ◼ ⌭ ⊙ ● ▲ ◎", sc.startsWith("ppT_pr_box,ppT_pr_cylinder,ppT_pr_tube,ppT_pr_sphere,ppT_pr_cone,ppT_pr_torus"), sc);
    await btn("ppT_pr_box"); await idle();
    const bx = await ev(() => { const s = H3PushPull.state, so = (s.M.solids || []).find((x) => x.prim && x.prim.kind === "box"); if (!so) return null; let z0 = Infinity, z1 = -Infinity, x0 = Infinity; s.M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => { z0 = Math.min(z0, s.M.v[i][2]); z1 = Math.max(z1, s.M.v[i][2]); x0 = Math.min(x0, s.M.v[i][0]); }); }); return { name: so.name, z0, z1, x0, panel: !!document.querySelector("[data-prim=box] input[data-pk=h]"), err: window.PPSolid.state.err }; });
    check("◼ Box: a 1 m 🧊 solid 'Box 1' on the ground beside the drawing; its panel has ⬚ Box Width / Depth / Height", bx && bx.name === "Box 1" && Math.abs(bx.z0) < 1e-6 && Math.abs(bx.z1 - 1) < 1e-4 && bx.x0 > 2.9 && bx.panel && !bx.err, bx);
    await ev(() => { const i = document.querySelector("[data-prim=box] input[data-pk=h]"); i.value = "0.4"; i.dispatchEvent(new Event("change")); }); await idle();
    const bh = await ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.prim && x.prim.kind === "box"); let z1 = -Infinity; s.M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => { z1 = Math.max(z1, s.M.v[i][2]); }); }); return { z1, h: so.prim.h, dist: so.body.features[0].dist }; });
    check("its Height 0.4 m in the panel: rebuilt 0.4 high (the extrusion 400 mm)", Math.abs(bh.z1 - 0.4) < 1e-4 && bh.h === 400 && bh.dist === "400", bh);
    await btn("ppT_pr_sphere"); await idle();
    const sph = await ev(() => { const s = H3PushPull.state, so = s.M.solids.find((x) => x.prim && x.prim.kind === "sphere"), bo = s.M.solids.find((x) => x.prim && x.prim.kind === "box"); if (!so) return null; const ext = (g) => { const e = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }; s.M.f.forEach((F) => { if (F.grp === g) F.loops[0].forEach((i) => { const q = s.M.v[i]; e.x0 = Math.min(e.x0, q[0]); e.x1 = Math.max(e.x1, q[0]); e.z0 = Math.min(e.z0, q[2]); e.z1 = Math.max(e.z1, q[2]); }); }); return e; }; return { name: so.name, s: ext(so.gid), b: ext(bo.gid) }; });
    check("● Sphere: 'Sphere 1' r 0.5 sitting on the ground, to the right of the box", sph && sph.name === "Sphere 1" && Math.abs(sph.s.z0) < 2e-3 && Math.abs(sph.s.z1 - 1) < 2e-3 && sph.s.x0 > sph.b.x1 + 0.2, sph);

    /* ✂ Caps */
    await ev(() => { window.PPSection.open(true); window.PPSection.set({ mode: "one", axis: "z", lo: 0.1, hi: 0.3 }); }); await p.waitForTimeout(400);
    const capsN = () => ev(() => { const g = H3PushPull.state.V.scene.getObjectByName("pp-section"); return g ? g.children.filter((o) => o.userData.cap).length : 0; });
    const k2 = await capsN(), sel = await ev(() => { const x = document.querySelector("#ppSection select[data-caps]"); return x && [...x.options].map((o) => o.value).join() + "|" + x.value; });
    await ev(() => { const x = document.querySelector("#ppSection select[data-caps]"); x.value = "top"; x.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const kt = await capsN();
    await ev(() => { const x = document.querySelector("#ppSection select[data-caps]"); x.value = "none"; x.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const kn = await capsN();
    const row = await ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); return new Promise((r) => setTimeout(() => { const x = document.querySelector("[data-seccaps] select"); r(x ? x.value : null); }, 300)); });
    check("✂ a cut (z 0.1 - 0.3): Caps Both = both cuts filled; ▀ Top = only the top one; ☐ None = none; the solid's panel shows ✂ Caps (None)", k2 === 2 && sel === "both,top,bottom,none|both" && kt === 1 && kn === 0 && row === "none", { k2, sel, kt, kn, row });
    await ev(() => { window.PPSection.set({ caps: "both" }); window.PPSection.reset(); });
    await p.screenshot({ path: "/tmp/pp3180.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
