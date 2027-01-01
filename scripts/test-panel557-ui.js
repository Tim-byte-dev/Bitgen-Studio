#!/usr/bin/env node
/* bitGen Studio 3.557.0 against the RUNNING app - Tim (27 Dec): "can you add the cockpit and instrument panel + overhead panel please ... use
 * only sketcher tools". What the cockpit needed, with clicks and keys: small buttons side by side (Alt = no snapping), drawn from any
 * corner and extruded OUT of the panel, all of them picked with Shift+click in the Outline, one that ends on the panel's edge used up
 * too; a panel tilted by typing 75x, and drawn on again where it stands; lettering put where you click, a solid of its own; 1.5mm
 * typed into ◺ Chamfer while its preview comes back. */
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
    await file("⛶ Maximize"); await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700); await view("top"); if (!(await ev(() => H3PushPull.state.V.isOrtho))) await p.click("#ppOrtho");
    const zoom = async (q, want) => { for (let i = 0; i < 90; i++) { const k = await ev(() => { const V = H3PushPull.state.V, c = V.cam(); return V.canvas.getBoundingClientRect().height / ((c.top - c.bottom) / (c.zoom || 1)); }); if (k > want * 0.9) break; const a = await at(q); await p.mouse.move(a[0], a[1]); await p.mouse.wheel(0, want / k > 2 ? -400 : -120); await p.waitForTimeout(40); } };
    const drawAlt = async (a, b2, size) => { await p.keyboard.down("Alt"); await clk(a); const q = await at(b2); await p.mouse.move(q[0], q[1]); await p.keyboard.up("Alt"); await type(size); };
    const btn = async (t) => { const h = await p.evaluateHandle((t) => [...document.querySelectorAll("#pushpulldock button")].find((x) => x.offsetParent && x.textContent.trim().startsWith(t)) || null, t), e = h.asElement(); if (!e) throw new Error("no button " + t); await e.click(); await p.waitForTimeout(200); };
    const fld = (k) => p.locator('#pushpulldock [data-k="' + k + '"]').first(), ok = async () => { await btn("✓ OK"); await idle(); };
    const loose = () => ev(() => H3PushPull.state.M.f.filter((F) => !F.grp).length);
    /* ---- a panel, and buttons 2 mm apart on it */
    await zoom([0.15, 0.1, 0], 2600); await p.click("#ppT_rect"); await drawAlt([0, 0, 0], [0.2, 0.15, 0], "300mm,200mm"); await p.keyboard.press("Escape"); await p.click("#ppT_select"); await row("Shape 1"); await p.click("#ppT_sx_extrude"); await idle(); await fld("dist").fill("10mm"); await fld("dist").press("Tab"); await idle(); await ok();
    let S = await solids(); check("the panel: 300 × 200 × 10 mm", S.length === 1 && near(S[0].max[0] - S[0].min[0], 0.3, 1e-4) && near(S[0].max[2], 0.01, 1e-5), S);
    await clk([0.15, 0.1, 0.01]); await p.click("#ppT_rect");
    for (let i = 0; i < 5; i++) await drawAlt([0.05 + i * 0.022, 0.08, 0.01], [0.066 + i * 0.022, 0.064, 0.01], "20mm,20mm");
    await drawAlt([0.2, 0.2, 0.01], [0.216, 0.184, 0.01], "20mm,20mm");
    const gaps = await ev(() => { const M = H3PushPull.state.M; return M.f.filter((F) => !F.grp).map((F) => { const x = F.loops[0].map((i) => M.v[i][0]); return [Math.min(...x), Math.max(...x)]; }).sort((a, b) => a[0] - b[0]); });
    check("Alt held: five 20 mm buttons with 2 mm between them, each its own shape (they snapped together)", gaps.length === 6 && gaps.slice(0, 4).every((g, i) => near(gaps[i + 1][0] - g[1], 0.002, 6e-4)), gaps);
    await p.keyboard.press("Escape"); await p.click("#ppT_select"); await row("Shape 1"); await row("Shape 6", ["Shift"]); const picked = (await M()).sel.f;
    check("Outline: the first clicked, Shift+click on the last = all six picked (only the first was)", picked === 6, picked);
    await p.click("#ppT_sx_extrude"); await idle(); await ev(() => { const s = [...document.querySelectorAll('#pushpulldock [data-k="into"]')].find((x) => x.offsetParent); if (s) { s.value = "new"; s.onchange(); } }); await idle(); await fld("dist").fill("5mm"); await fld("dist").press("Tab"); await idle(); await ok();
    S = await solids(); check("extruded: out of the panel, though drawn from their upper left corner (they went into it)", S.length === 2 && near(S[1].min[2], 0.01, 1e-5) && near(S[1].max[2], 0.015, 1e-5), S);
    check("... the one that ends on the panel's edge is used up too: no loose shape left", (await loose()) === 0, await loose());
    /* ---- 1.5mm typed key by key while the preview is worked out */
    await p.click("#ppT_sx_chamfer"); await idle(); await fld("dist").click(); await p.keyboard.press("Control+A"); await p.keyboard.type("1.5mm", { delay: 260 }); await p.keyboard.press("Tab"); await idle();
    const cv2 = await ev(() => { const x = [...document.querySelectorAll('#pushpulldock [data-k="dist"]')].find((x) => x.offsetParent); return x && x.value; }); check("◺ Chamfer, 1.5mm typed slowly: it says 1.5 mm (it kept the first key: 1 m, too big)", /^1\.5\s*mm$/.test(cv2 || ""), cv2); await btn("✕ Cancel").catch(() => p.keyboard.press("Escape")); await idle();
    /* ---- tilted, and drawn on where it stands */
    await p.keyboard.press("Escape"); await p.click("#ppT_select"); await row("Solid 1"); await row("Solid 2", ["Shift"]); await p.click("#ppT_rotate"); await p.keyboard.down("Alt"); await clk([0.15, 0.01, 0.01]); await p.keyboard.up("Alt"); await type("75x"); await idle();
    S = await solids(); check("⟳ Rotate, a click, 75x typed: both lean back 75° round the red axis (it only turned flat)", near(S[0].max[2] - S[0].min[2], 0.2 * Math.sin(75 * Math.PI / 180) + 0.01 * Math.cos(75 * Math.PI / 180), 1e-3) && S[1].max[2] > 0.05, S);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(500); S = await solids(); check("Ctrl+Z: flat again", near(S[0].max[2], 0.01, 1e-4), S[0]); await p.keyboard.press("Control+y"); await p.waitForTimeout(700); S = await solids(); check("Ctrl+Y: leaned again", S[0].max[2] > 0.15, S[0]);
    await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await p.click("#ppT_select"); await view("front");
    const face = await ev(() => { const s = PPSolid.solids(H3PushPull.state.M)[0], a = 75 * Math.PI / 180, W = (x, y, z) => PPSolid.toWorld(s.fr, [x, y, z]); void a; const M = H3PushPull.state.M, F = M.f.filter((f) => f.grp === s.gid).map((f) => ({ f, n: PPGeo.faceNormal(M, f), a: PPGeo.faceArea(M, f) })).filter((x) => x.n[1] < -0.9).sort((x, y) => y.a - x.a)[0]; void W; const P = F.f.loops[0].map((i) => M.v[i]); return { n: F.n, p: [0, 1, 2].map((k) => P.reduce((t, q) => t + q[k], 0) / P.length) }; });
    await row("Solid 1"); await btn("✏ Draw on it"); await clk(face.p); await p.waitForTimeout(900); await btn("T Text…"); await p.waitForTimeout(300);
    if (!(await p.locator("#ppSurfPin.on").count())) await p.click("#ppSurfPin"); await p.fill("#ppSurfSize", "12mm");
    const on = (dx, dz) => { const n = face.n, u = [1, 0, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; return face.p.map((x, k) => x + u[k] * dx + v[k] * dz); };
    for (const [t, dx, dz] of [["FUEL", -0.05, 0.03], ["APU", 0.06, -0.03]]) { await p.fill("#ppSurfText", t); await p.press("#ppSurfText", "Enter"); await p.waitForTimeout(500); await clk(on(dx, dz)); await p.waitForTimeout(500); }
    const col0 = await ev(() => H3PushPull.state.color || null); void col0; await p.click("#ppSurfOwn"); await idle();
    S = await solids(); const T = S.find((x) => /^Lettering/.test(x.name)), plane = await ev(([n, q]) => { const M = H3PushPull.state.M, s = PPSolid.solids(M).find((x) => /^Lettering/.test(x.name)); if (!s) return null; const d = []; M.f.forEach((F) => { if (F.grp === s.gid) F.loops[0].forEach((i) => d.push(M.v[i].reduce((t, x, k) => t + (x - q[k]) * n[k], 0))); }); return [Math.min(...d), Math.max(...d)]; }, [face.n, face.p]);
    check("✏ Draw on it, 📍 two words clicked into place, 🧊 Own solid: a solid of its own, lying ON the leaned panel (it lay where the panel had been)", !!T && !!plane && Math.abs(plane[0]) < 2e-4 && plane[1] > 2e-4 && plane[1] < 0.005, { T, plane });
    check("... the two words apart, where they were clicked", !!T && T.max[0] - T.min[0] > 0.1, T);
    await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "panel557.png") });
    /* ---- kept drawings */
    const kept = await ev(() => { const V = H3PushPull.state.V, g = V.faceMeshes().map((m) => m.geometry); V.rebuild(); const h = V.faceMeshes().map((m) => m.geometry); return [g.length, h.filter((x) => g.includes(x)).length]; });
    check("drawn again with nothing changed: every solid's drawing is used again", kept[0] >= 3 && kept[0] === kept[1], kept);
    /* ---- ◿ Tilt */
    await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await ev(() => H3PushPull.newModel()); await p.waitForTimeout(700); await view("iso"); if (!(await ev(() => H3PushPull.state.V.isOrtho))) await p.click("#ppOrtho");
    await p.click("#ppT_rect"); await clk([0, 0, 0]); { const a = await at([1.5, 1, 0]); await p.mouse.move(a[0], a[1]); } await type("2,1"); await p.keyboard.press("Escape"); await p.click("#ppT_select"); await row("Shape 1"); await p.click("#ppT_sx_extrude"); await idle(); await fld("dist").fill("100mm"); await fld("dist").press("Tab"); await idle(); await ok();
    await p.click("#ppT_tilt"); await clk([0, 0, 0]); await clk([2, 0, 0]); const msg = await ev(() => document.getElementById("ppMsg").textContent); await type("30"); await idle();
    S = await solids(); check("◿ Tilt: two corners for the hinge, 30 typed: the far edge goes up, the hinge stays", /hinge is set/.test(msg) && near(S[0].max[2], 0.5 + 0.1 * Math.cos(Math.PI / 6), 2e-3) && near(S[0].min[2], 0, 2e-3), { msg, S });
    await type("10"); await idle(); S = await solids(); check("another angle typed right after: the same tilt is 10° now, not 10 more", near(S[0].max[2], Math.sin(Math.PI / 18) + 0.1 * Math.cos(Math.PI / 18), 2e-3), S);
    await p.keyboard.press("Control+z"); await p.waitForTimeout(500); S = await solids(); check("Ctrl+Z: flat again", near(S[0].max[2], 0.1, 1e-3), S);
    await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await p.click("#ppT_select"); await row("Solid 1"); await p.click("#ppT_tilt"); await clk([1, 1, 0.1]); await type("45"); await idle(); S = await solids();
    check("... or one click on an edge: the whole edge is the hinge", S[0].max[2] - S[0].min[2] > 0.6 && near(S[0].max[1], 1, 0.1), S); await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
    /* ---- the cockpit in the File menu */
    const ck = await file("✈ The A310 cockpit", "🎁 Free models"); await p.waitForFunction(() => window.PPSolid.solids(H3PushPull.state.M).length > 100, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); const n = (await solids()).length, nm = await ev(() => document.getElementById("ppName").value);
    check("File ▸ Examples ▸ ✈ The A310 cockpit opens as a model of the project, 165 solids", ck && n === 165 && /^A310 cockpit/.test(nm), { n, nm }); await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "panel557-cockpit.png") });
    /* ---- the Tobago in the File menu */
    const tb = await file("🏝 The Tobago", "🎁 Free models"); await p.waitForTimeout(2500); const T10 = await ev(() => ({ n: document.getElementById("ppName").value, a: H3PushPull.state.M.aero && H3PushPull.state.M.aero.kind, open: !!document.getElementById("ppAeroBox"), fly: !!document.getElementById("ppAeroFly") }));
    check("File ▸ Examples ▸ 🏝 The Tobago TB10 - a new model with it in, the Aerospace panel open, ▶ Fly there", tb && /^Tobago TB10/.test(T10.n) && T10.a === "tb10" && T10.open && T10.fly, T10);
    const cb = await ev(() => { const b = document.getElementById("goComfyStart"); return b ? { bar: !!b.closest("#menubar"), t: b.textContent, s: b.dataset.state, d: b.offsetParent !== null || getComputedStyle(b).display } : null; }); check("▶ Start ComfyUI is in the menu bar at the top, not in the prompt docker", !!cb && cb.bar && cb.t === "▶" && !(await ev(() => !!document.querySelector("#promptdock #goComfyStart"))), cb);
    await file("⇲ Dock");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); await p.screenshot({ path: "/tmp/panel557-crash.png" }).catch(() => {}); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
