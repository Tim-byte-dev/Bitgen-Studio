#!/usr/bin/env node
/* bitGen Studio 3.291.0 against the RUNNING app: 🗺 a depth map - D3, EVERY PIXEL + 🎨 PAINT IT IN THE IMAGE EDITOR
 * (claude/PROPOSAL-DEPTHMAP.md). A ⬚ box 1 m: right-click its top ▸ 🗺 Depth map… ▸ Detail: Every pixel = Points greyed + a ▦ line;
 * 🎨 Paint… = the map (midlevel grey) opens in the image editor as its own picture (depthBack set); a white square painted there +
 * 💾 = the panel's map is the painted one; ✓ = ONE displace step (the top up 0.1 m in the square, a B-spline face); 💾 again after a
 * black square = the STEP changed (featSet, one undo step); ↶ = the white square again. Screenshot /tmp/pp3291.png.
 * (Built from test-pp329000-ui.js.) */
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
    await ev(() => { const sel = document.querySelector('#ppSolid select[data-k="detail"]'); sel.value = "pixel"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.waitForTimeout(300);
    const s1 = await ev(() => { const sel = document.querySelector('#ppSolid select[data-k="detail"]'), g = document.querySelector('#ppSolid input[data-k="grid"]'), pb = [...document.querySelectorAll("#ppSolid button")].find((x) => /🎨 Paint/.test(x.textContent));
      return { opts: [...sel.options].map((o) => o.textContent), detail: window.PPSolid.sess().d.detail, gridOff: !!(g && g.disabled), panel: (document.getElementById("ppSolid") || {}).textContent || "", paint: pb ? !pb.disabled : null }; });
    check("Detail ▸ Smooth solid / Every pixel; Every pixel greys Points across and says so (▦); 🎨 Paint… is live", s1.opts.join("|") === "Smooth solid|Every pixel" && s1.detail === "pixel" && s1.gridOff && /▦ every pixel of the map/.test(s1.panel) && s1.paint === true, s1);
    await ev(() => { window.PPSolid.setField("mid", 0.5); window.PPSolid.setField("strength", "200"); window.PPSolid.setField("fade", 0); });
    await idle();
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => /🎨 Paint/.test(x.textContent)).click());
    await p.waitForTimeout(1500);
    const e1 = await ev(() => { const E = window.imageEditorInstance && window.imageEditorInstance.E, S = E && E.S, s = window.PPSolid.sess(); return S ? { name: S.name, w: S.w, h: S.h, back: S.depthBack, key: s && s.d.map && s.d.map.key, mapSrc: s && s.d.map && s.d.map.src } : null; });
    check("🎨 Paint…: the map (midlevel grey, 256 px) opens in the image editor as its own picture, told where it goes back (the step's map has the same key)", e1 && /^🗺 depth map · /.test(e1.name) && e1.w === 256 && e1.back && e1.back.key && e1.back.key === e1.key && e1.mapSrc === "paint", e1);
    // paint a white square in its middle (as the brush would) and 💾
    const paintSq = (col) => ev(async (col) => { const E = window.imageEditorInstance.E, L = E.S.layers[E.S.active], g = L.canvas.getContext("2d"); g.fillStyle = col; g.fillRect(64, 64, 128, 128); if (E.refresh) E.refresh(); return await E.saveToImages(); }, col);
    const sv1 = await paintSq("#ffffff"); await idle();
    const s2 = await ev(() => { const s = window.PPSolid.sess(), m = s && s.d.map; return m ? { name: m.name, src: m.src, w: m.w, key: m.key, mid: atob(m.g).charCodeAt(128 * 256 + 128), edge: atob(m.g).charCodeAt(10 * 256 + 10) } : null; });
    check("💾 in the image editor: the painted map is in the open 🗺 panel (its middle white, its edge still grey, the same key)", sv1 && s2 && s2.src === "paint" && s2.mid === 255 && Math.abs(s2.edge - 128) <= 1 && s2.key === e1.key, { sv1, s2 });
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info();
    const top1 = await ev(() => Math.max(...H3PushPull.state.M.v.map((q) => q[2])));
    check("✓: one `displace` step, every pixel - the square in the middle up 0.1 m (+0.025 m³ for the square's quarter of the top), no error", a1.feats.includes("displace") && Math.abs(top1 - (H + 0.1)) < 3e-3 && a1.vol > a0.vol + 0.02 && a1.vol < a0.vol + 0.03 && !a1.err, Object.assign({ top1, H }, a1));
    await p.screenshot({ path: "/tmp/pp3291.png" });
    const u1 = a1.undo;
    // the panel closed: the picture painted again (a black square = down) and 💾 -> the STEP itself changes
    const sv2 = await paintSq("#000000"); await idle();
    const a2 = await info();
    check("💾 again with the panel closed: the 🗺 step itself takes the new map (one undo step) - the square now sinks", sv2 && a2.vol < a0.vol - 0.02 && a2.vol > a0.vol - 0.03 && a2.undo === u1 + 1 && !a2.err, { sv2, a2, u1 });
    await ev(() => H3PushPull.undo()); await idle();
    check("↶: the raised square again", Math.abs((await info()).vol - a1.vol) < 1e-3);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
