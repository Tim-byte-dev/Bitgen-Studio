#!/usr/bin/env node
/* bitGen Studio 3.556.0 against the RUNNING app - Tim (26 Dec): "add an a310 ... use only sketcher tools like a i would in a maximized docker
 * ... this will also prove that the sketcher tools are working". Everything here is a click, a key or a menu, as in the film: File ▸
 * Maximize - the whole window from a docked Sketcher; a circle drawn in the Right view stands upright; Delete deletes what a click
 * picked; a corner moves by typed x, y, z; Ctrl+Z does not make the next move a copy; the keys go to the drawing after a View; an
 * aerofoil of four points (◠ Smooth), copied, scaled, picked in the Outline with Ctrl, lofted; ⇋ Mirror across the model's middle; a
 * copied solid is a solid; Esc closes a menu. */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); }); await p.waitForTimeout(1500);
    const rect = () => ev(() => { const r = document.getElementById("pushpulldock").getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; });
    const menuItem = (t) => p.evaluateHandle((t) => [...document.querySelectorAll(".ppmenu div")].find((x) => x.textContent.startsWith(t)) || null, t).then((h) => h.asElement());
    const file = async (t, sub) => { await p.click("#ppFile"); await p.waitForTimeout(200); if (sub) { const s = await menuItem(sub); if (!s) return false; await s.click(); await p.waitForTimeout(200); } const m = await menuItem(t); if (!m) return false; await m.click(); await p.waitForTimeout(700); return true; };
    const at = (q) => ev((q) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(q); return [r.left + s[0], r.top + s[1]]; }, q);
    const clk = async (q, o) => { const a = await at(q); await p.mouse.move(a[0], a[1], { steps: 2 }); if (o && o.ctrl) await p.keyboard.down("Control"); await p.mouse.click(a[0], a[1], { button: o && o.right ? "right" : "left" }); if (o && o.ctrl) await p.keyboard.up("Control"); await p.waitForTimeout(180); };
    const type = async (t) => { await p.keyboard.type(t, { delay: 10 }); await p.keyboard.press("Enter"); await p.waitForTimeout(250); };
    const view = async (v) => { await p.selectOption("#ppViewSel", v); await p.waitForTimeout(250); };
    const M = () => ev(() => { const M = H3PushPull.state.M, s = H3PushPull.state.sel; const L = M.f.filter((F) => !F.grp); return { faces: L.length, lines: M.e.length, box: L.length ? PPGeo.bbox(M, [...new Set(L.flatMap((F) => F.loops[0]))]) : null, sel: { f: s.f.length, p: (s.p || []).length, e: (s.e || []).length }, tool: H3PushPull.state.T.name(), msg: document.getElementById("ppMsg").textContent, focus: document.activeElement === H3PushPull.state.V.canvas }; });
    const solids = () => ev(() => { const M = H3PushPull.state.M; return PPSolid.solids(M).map((s) => { const v = new Set(); M.f.forEach((F) => { if (F.grp === s.gid) F.loops[0].forEach((i) => v.add(i)); }); const b = PPGeo.bbox(M, [...v]); return { name: s.name, min: b.min, max: b.max }; }); });
    const near = (a, b, e) => Math.abs(a - b) < (e || 0.02), row = async (t, o) => { const h = await p.evaluateHandle((t) => [...document.querySelectorAll("#pushpulldock .orow")].find((r) => new RegExp(t + "(?!\\d)").test(r.innerText)) || null, t), e = h.asElement(); if (!e) throw new Error("no row " + t); await e.click({ modifiers: o || [], position: { x: 60, y: 8 } }); await p.waitForTimeout(250); };
    /* ---- the whole window */
    const r0 = await rect(); const okm = await file("⛶ Maximize"); const r1 = await rect();
    check("docked in its column: File ▸ ⛶ Maximize - the whole window fills the window (it only filled the column)", okm && r1[0] === 0 && r1[1] === 0 && r1[2] === 1700 && r1[3] >= 930, { before: r0, after: r1 });
    await p.click("#ppFile"); await p.waitForTimeout(200); const back = await menuItem("⇲ Dock"); const tool0 = (await M()).tool; await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    check("the menu offers ⇲ Dock now; Esc closes the menu and leaves the tool alone", !!back && !(await ev(() => document.querySelector(".ppmenu"))) && (await M()).tool === tool0);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700);
    /* ---- upright in a side view */
    await view("right"); check("after a View the keys belong to the drawing (they went into the list)", (await M()).focus === true, await M());
    if (!(await ev(() => H3PushPull.state.V.isOrtho))) await p.click("#ppOrtho"); await p.keyboard.press("c"); await clk([0, 0, 0]); { const a = await at([0, 0.6, 0]); await p.mouse.move(a[0], a[1]); } await type("0.5");
    let m = await M(); check("Right view: a circle at the origin, 0.5 typed = upright, facing you (it lay on the ground, a line)", m.faces === 1 && near(m.box.size[0], 0, 1e-6) && near(m.box.size[1], 1, 0.01) && near(m.box.size[2], 1, 0.01), m);
    await p.click("#ppT_select"); await clk([0, 0.12, 0.12]); await type("2,0,1"); m = await M(); check("picked with a click, 2,0,1 typed: moved", m.faces === 1 && near(m.box.center[0], 2, 1e-6) && near(m.box.center[2], 1, 1e-6), m);
    await p.keyboard.press("Delete"); await p.waitForTimeout(200); m = await M(); check("Delete takes it away (a pick turns ✥ Move on - Delete did nothing)", m.faces === 0, m);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(300); m = await M(); check("Ctrl+Z: back", m.faces === 1, m);
    await p.click("#ppT_select"); await clk([2, 0.12, 1.12]); await p.keyboard.press("Control+z"); await p.waitForTimeout(250); await p.click("#ppT_select"); await clk([0, 0.12, 0.12]); await p.keyboard.press("Control+c").catch(() => {}); await type("0,0,2"); m = await M();
    check("a key with Ctrl in between: the typed move is a move, not a copy", m.faces === 1 && near(m.box.center[2], 2, 1e-6), m);
    await p.click("#ppExt"); await p.waitForTimeout(200); await p.click("#ppT_select"); const v0 = await ev(() => H3PushPull.state.M.v[0].slice()); await clk(v0); m = await M(); const sp = m.sel.p; await type("0.3,0,0"); const v1 = await ev(() => H3PushPull.state.M.v[0].slice());
    check("a corner picked, 0.3,0,0 typed: that corner moves (it stopped with an error)", sp === 1 && near(v1[0] - v0[0], 0.3, 1e-6), { sp, v0, v1 });
    /* ---- an aerofoil, copied, scaled, lofted, mirrored */
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700); await view("front"); if (!(await ev(() => H3PushPull.state.V.isOrtho))) await p.click("#ppOrtho");
    const Q = [[-1, 0, 0.5], [0, 0, 0.8], [2, 0, 0.5], [0, 0, 0.25]]; await p.click("#ppT_line"); for (const q of Q) await clk(q); await clk(Q[0]); m = await M();
    check("Front view: four clicks and the first point again with ╱ Line = one upright face, no loose lines", m.faces === 1 && m.lines === 0 && near(m.box.size[1], 0, 1e-6), m);
    for (const i of [1, 3, 0]) { await clk(Q[i], { right: true }); const h = await p.evaluateHandle(() => [...document.querySelectorAll("button,div")].find((x) => x.offsetParent && x.textContent.trim().startsWith("◠ Smooth")) || null), e = h.asElement(); if (e) await e.click(); await p.waitForTimeout(250); }
    const cv = () => ev(() => { const M = H3PushPull.state.M; return (M.cv || []).map((c) => ({ mid: M.v[c.mid[7]], a: M.v[c.a], h: c.h })); });
    check("right-click ▸ ◠ Smooth on three of them: four curves", (await cv()).length === 4, await cv());
    await p.click("#ppT_select"); await p.keyboard.press("Escape"); await p.click("#ppT_select"); await clk((await cv())[1].mid); m = await M(); check("a click on a curve picks the curve (its handles), not one of the hidden points in it", m.sel.p === 0, m);
    await p.click("#ppT_select"); await p.keyboard.press("Escape"); await p.click("#ppT_select"); await clk([0.1, 0, 0.5]); await p.keyboard.press("m"); await clk([-1, 0, 0.5], { ctrl: true }); await type("0,-3,0"); m = await M(); const c1 = await cv();
    check("✥ Move with Ctrl, 0,-3,0: a copy, with curves of its own that went along", m.faces === 2 && c1.length === 8 && c1.slice(4).every((c) => near(c.h[0][1], -3, 1e-6) && near(c.a[1], -3, 1e-6)), c1);
    await p.click("#ppT_scale"); await clk([1, 0, 0.5]); await type("0.5"); const c2 = await cv(), len = (c) => Math.hypot(c.h[0][0] - c.a[0], c.h[0][2] - c.a[2]);
    check("⤡ Scale 0.5: its handles are half as long", c2.slice(4).every((c, i) => near(len(c) / len(c2[i]), 0.5, 1e-3)), c2.map(len));
    await p.keyboard.press("Escape"); const shapes = await ev(() => [...document.querySelectorAll("#pushpulldock .orow")].map((r) => (/Shape \d+/.exec(r.innerText) || [""])[0]).filter(Boolean)); await row(shapes[0]); await row(shapes[1], ["Control"]); m = await M(); check("Outline: Ctrl+click adds the second shape (it picked only the new one)", m.sel.f === 2, m);
    await p.click("#ppT_sx_loft"); await idle(); const ok = async () => { await p.evaluate(() => [...document.querySelectorAll("#pushpulldock button")].find((x) => x.offsetParent && x.textContent.trim() === "✓ OK").click()); await idle(); }; await ok();
    let S = await solids(); check("⧖ Loft: a wing panel from chord 3 to chord 1.5 (crooked while the handles stayed behind)", S.length === 1 && near(S[0].min[1], -3) && near(S[0].max[1], 0) && near(S[0].min[0], -1, 0.05) && near(S[0].max[0], 2, 0.05), S);
    await p.evaluate(() => [...document.querySelectorAll("#pushpulldock button")].find((x) => x.offsetParent && x.textContent.trim() === "⇋ Mirror").click()); await idle();
    const names = await ev(() => [...document.querySelector('#pushpulldock [data-k="axis"]').options].map((o) => o.text)); await p.selectOption('#pushpulldock [data-k="axis"]', { label: "A plane facing Y" }); await idle(); await p.fill('#pushpulldock [data-k="at"]', "0"); await p.keyboard.press("Tab"); await idle(); await ok(); S = await solids();
    check("⇋ Mirror ▸ A plane facing Y, At 0 = across the model's middle: the other wing", names.join("|") === "A plane facing X|A plane facing Y|A plane facing Z" && S.length === 1 && near(S[0].min[1], -3) && near(S[0].max[1], 3), { names, S });
    await row("Solid 1"); await p.keyboard.press("m"); await clk([1.5, 0, 1.3], { ctrl: true }); await type("0,0,2"); S = await solids(); check("a 🧊 solid copied with Ctrl is a second solid (its triangles went into the first)", S.length === 2 && near(S[1].min[2] - S[0].min[2], 2, 1e-3), S);
    const steps = await ev(() => PPSolid.solids(H3PushPull.state.M).map((s) => s.body.features.length)); check("... with the same steps", steps.join() === "2,2", steps);
    await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "sketch556.png") });
    const exm = await file("✈ The A310 airliner", "🎁 Free models"); await p.waitForFunction(() => PPSolid.solids(H3PushPull.state.M).length > 20, null, { timeout: 60000 }).catch(() => {}); S = await solids(); const nm = await p.inputValue("#ppName");
    check("File ▸ Examples ▸ ✈ The A310 airliner opens as a model of the project, 409 solids (3.559.0: with its cockpit, tanks, bays and lights; 3.560.0: seats, gear doors)", exm && S.length === 409 && /^A310/.test(nm) && Math.max(...S.map((x) => x.max[1])) > 21.9, { n: S.length, nm });
    await p.waitForTimeout(1500); const near1 = await ev(() => H3PushPull.state.V.cam().near); check("a big model seen from outside: the view starts further than 1 cm away (thin things on it do not flicker)", near1 > 0.05, near1); await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "sketch556-a310.png") });
    const file2 = await file("⇲ Dock"), r2 = await rect(); check("File ▸ ⇲ Dock: back in its column", file2 && r2[2] < 1700, r2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); await p.screenshot({ path: "/tmp/sketch556-crash.png" }).catch(() => {}); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
