#!/usr/bin/env node
/* bitGen Studio 3.290.0 against the RUNNING app: 🗺 a depth map - D2, EDGES THAT MOVE (claude/PROPOSAL-DEPTHMAP.md; Tim: edges "both,
 * context menu to choose"). A ⬚ box 1 m: right-click its top ▸ 🗺 Depth map… ▸ Edges: Move too = Edge fade greyed + a line saying the
 * faces beside it stretch; an all-white map, strength 100 mm, ✓ = ONE displace step: the WHOLE top 0.1 m up, corners too (1.1 m³ -
 * with Stay put the corners would hold), the label "↕ edges move"; ↶; the choice remembered. Screenshot /tmp/pp3290.png.
 * (Built from test-pp324200-ui.js.) */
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
    const s1 = await ev(() => { const s = window.PPSolid.sess(); const sel = document.querySelector('#ppSolid select[data-k="rim"]'); return s ? { type: s.type, opts: sel ? [...sel.options].map((o) => o.textContent) : null } : null; });
    check("🗺 Depth map… = its panel: Edges ▸ Stay put / Move too (no \"next release\" any more)", s1 && s1.type === "displace" && s1.opts && s1.opts.join("|") === "Stay put|Move too", s1);
    await ev(() => { const sel = document.querySelector('#ppSolid select[data-k="rim"]'); sel.value = "move"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.waitForTimeout(300);
    const s2 = await ev(() => { const fade = document.querySelector('#ppSolid input[data-k="fade"]'); return { rim: window.PPSolid.sess().d.rim, fadeOff: !!(fade && fade.disabled), panel: (document.getElementById("ppSolid") || {}).textContent || "", kept: window.PPDepth.last().rim }; });
    check("Move too: Edge fade greyed out, a line says the faces beside it stretch to meet them, the choice remembered", s2.rim === "move" && s2.fadeOff && /faces beside it stretch/.test(s2.panel) && s2.kept === "move", s2);
    // an all-white map: the whole top (corners too) goes up the strength
    await ev(() => { const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 16, 16);
      window.PPSolid.setField("map", window.PPDepth.mapFrom(c, "white.png", "file")); window.PPSolid.setField("mid", 0); window.PPSolid.setField("strength", "100"); window.PPSolid.paint && window.PPSolid.paint(); });
    await idle();
    await ev(() => window.PPSolid.ok()); await idle();
    const a1 = await info();
    const tops = await ev(() => { const M = H3PushPull.state.M, mx = Math.max(...M.v.map((q) => q[2])), mn = Math.min(...M.v.filter((q) => q[2] > 0.5).map((q) => q[2])); return [mx, mn]; });
    check("✓: one `displace` step - the whole top up 0.1 m, its corners and the side walls with it (1.1 m³), no error", a1.feats.includes("displace") && Math.abs(a1.vol - 1.1) < 2e-3 && Math.abs(tops[0] - (H + 0.1)) < 2e-3 && Math.abs(tops[1] - (H + 0.1)) < 2e-3 && !a1.err, Object.assign({ tops, H }, a1));
    await p.screenshot({ path: "/tmp/pp3290.png" });
    check("its timeline label: 🗺 … ↕ edges move · white.png", (await feats()).some((t) => /^🗺 .* ↕ edges move · white\.png$/.test(t)), await feats());
    await ev(() => H3PushPull.undo()); await idle();
    check("↶: the plain box again (one step)", Math.abs((await info()).vol - a0.vol) < 1e-4);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
