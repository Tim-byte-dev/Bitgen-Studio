#!/usr/bin/env node
/* bitGen Studio 3.367.0 against the RUNNING app (OpenCascade in the browser): ▤ sheet metal - a PARTIAL flange (offsets from the side's
 * ends) with BEND RELIEFS (rectangular / round / none - notched into the sheet beside each end, in the model and the flat pattern), and
 * HEMS (flat / open - the edge folded right back). FUSION-GAP 12's open items ("partial flanges and corner reliefs ... a hem as a flange
 * preset"); Tim: "continue with the sketcher work please". A 100 × 60 × 2 mm sheet; its +X side (60 mm long) flanged. */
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
  const answer = async (text) => { await p.waitForSelector(".ppask input", { timeout: 10000 }); await p.fill(".ppask input", text); await p.click(".ppask .r button:last-child"); await p.waitForTimeout(400); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSheet && window.PPSurf && window.PPBrep && window.PPPrim && window.PPFlat, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); window.PPSection.state.open = true; document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
    await ev(() => window.PPPrim.make("pr_box", { w: 100, d: 60, h: 2 })); await idle();
    const sid = await ev(() => H3PushPull.state.M.solids[0].id);
    const pickSolid = () => ev(() => { const s = H3PushPull.state, so = s.M.solids[0]; H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); });
    const bbox = () => ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached ? window.PPSolid.meshCached(so) : null; if (!m) return null; const V = m.vertices, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); } return { mn, mx }; });
    const menuItems = () => ev(() => [...document.querySelectorAll(".ppmenu div")].map((x) => x.textContent));
    const menuClick = (re) => ev((s) => { const d = [...document.querySelectorAll(".ppmenu div")].find((x) => new RegExp(s).test(x.textContent)); if (d) d.click(); return !!d; }, re.source);
    const rclick = (sel) => ev((sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + 4 })); return true; }, sel);
    const vol = () => ev(() => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached(so); if (!m) return null; const V = m.vertices, T = m.triangles; let v = 0;
      for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3; v += V[a] * (V[b + 1] * V[c + 2] - V[b + 2] * V[c + 1]) - V[a + 1] * (V[b] * V[c + 2] - V[b + 2] * V[c]) + V[a + 2] * (V[b] * V[c + 1] - V[b + 1] * V[c]); } return Math.abs(v / 6); });
    const beyond = (x0) => ev((x0) => { const so = H3PushPull.state.M.solids[0], m = window.PPSolid.meshCached(so), V = m.vertices; let y0 = 1e9, y1 = -1e9, n = 0; for (let i = 0; i < V.length; i += 3) if (V[i] > x0) { n++; y0 = Math.min(y0, V[i + 1]); y1 = Math.max(y1, V[i + 1]); } return { n, y0, y1, w: y1 - y0 }; }, x0);
    const setF = (patch) => ev(({ sid, patch }) => window.PPSolid.now(sid, (so) => { const f = so.body.features.find((x) => x.type === "flange"); Object.assign(f, patch); }, "test", true), { sid, patch });
    await pickSolid(); await p.waitForTimeout(400);
    await ev(() => document.getElementById("ppSheetMake").click()); await idle(); await pickSolid(); await p.waitForTimeout(400);
    const sheet = await ev(() => H3PushPull.state.M.solids[0].body.sheet);
    const b0 = await bbox(), v0 = await vol();
    check("the sheet: 100 × 60 × 2 mm, sheet metal 2 mm thick, bend r 2 mm", sheet.t === 2 && sheet.r === 2 && b0 && Math.abs(b0.mx[0] - b0.mn[0] - 100) < 0.01 && Math.abs(v0 - 12000) < 1, { sheet, b0, v0 });
    // ---- ⌐ Flange on the +X side through its panel: Extent ▸ partial, offsets 20 / 20, rectangular reliefs
    await ev((sid) => { window.PPBrep.start(sid, "face"); window.PPBrep.state.picks = [{ kind: "face", sid, g: 0, ref: { p: [b0x(), 0, 1], n: [1, 0, 0] } }]; window.PPSolid.paint(); function b0x() { const so = H3PushPull.state.M.solids[0], V = window.PPSolid.meshCached(so).vertices; let m = -1e9; for (let i = 0; i < V.length; i += 3) m = Math.max(m, V[i]); return m; } }, sid); await p.waitForTimeout(400);
    await ev(() => [...document.querySelectorAll("#ppSolid button")].find((x) => /^⌐ Flange/.test(x.textContent)).click()); await idle();
    const k1 = await ev(() => [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k).join());
    const shapes = await ev(() => [...document.querySelectorAll('#ppSolid select[data-k="hem"] option')].map((o) => o.value).join());
    check("⌐ Flange's fields now: Length, Length is, Shape (a flange / ↩ flat hem / ↩ open hem), Angle, Bend radius, Bend, Extent, Ends", k1 === "length,lenRef,hem,angle,radius,side,extent,taper" && shapes === ",flat,open", { k1, shapes });
    await ev(() => { const s = document.querySelector('#ppSolid select[data-k="extent"]'); s.value = "partial"; s.dispatchEvent(new Event("change")); }); await idle();
    const k2 = await ev(() => [...document.querySelectorAll("#ppSolid [data-k]")].map((x) => x.dataset.k).join());
    check("Extent ▸ partial: Offset, start / Offset, end, Bend relief (rectangular / round / none), Relief width / depth (blank = t / r + t)", k2 === "length,lenRef,hem,angle,radius,side,extent,off1,off2,relief,rw,rd,taper", k2);
    await ev(() => { const put = (k, v) => { const i = document.querySelector('#ppSolid [data-k="' + k + '"]'); i.value = v; i.dispatchEvent(new Event("change")); }; put("length", "15mm"); put("off1", "20mm"); put("off2", "20mm"); }); await idle();
    await ev(() => document.getElementById("ppSolidOk").click()); await idle(); await pickSolid(); await p.waitForTimeout(500);
    const f1 = await ev(() => { const so = H3PushPull.state.M.solids[0], f = so.body.features.find((x) => x.type === "flange"); return { f: { extent: f.extent, off1: f.off1, off2: f.off2, relief: f.relief, length: f.length }, label: window.PPSheet.label(f, (x) => x + " mm"), warn: so.err || null }; });
    const bp = await bbox(), wp = await beyond(b0.mx[0] + 0.5), vp = await vol();
    check("a partial flange: only 20 mm of the 60 mm side (20 mm in from each end) is flanged - 15 mm up", f1.f.extent === "partial" && Math.abs(wp.w - 20) < 0.05 && Math.abs(wp.y0 - (-10)) < 0.05 && Math.abs(bp.mx[2] - (2 + 15 + 2)) < 0.3, { f1, wp, bp });
    // the rectangular reliefs: 2 notches 2 (t) wide × 4 (r + t) deep × 2 thick = 32 mm³ out of the sheet; the flange itself adds the rest
    await setF({ relief: "none" }); await idle(); const vn = await vol();
    check("…rectangular BEND RELIEFS cut beside each end: 2 notches t wide, r + t deep (2 × 2 × 4 × 2 = 32 mm³ less than with none)", Math.abs((vn - vp) - 32) < 1, { vp, vn, diff: vn - vp });
    await setF({ relief: "round" }); await idle(); const vr = await vol();
    check("…round reliefs: the notches end in a half circle (≈ 30.3 mm³)", Math.abs((vn - vr) - (2 * 2 * (2 * 3 + Math.PI / 2))) < 1, { vr, diff: vn - vr });
    await ev(() => { const V = H3PushPull.state.V; H3PushPull.setSel({}); V.view("iso"); V.extents(); }); await p.waitForTimeout(800);
    await p.screenshot({ path: "/tmp/sheet367-partial.png", clip: { x: 330, y: 100, width: 1000, height: 780 } });
    check("…its timeline label says so", /partial \(20 mm \/ 20 mm from the ends, rectangular reliefs\)/.test(f1.label), f1.label);
    // ▭ the flat pattern: the partial flange laid out 20 mm wide, the reliefs as notches
    await setF({ relief: "" }); await idle();
    const fl = await ev(async () => { const so = H3PushPull.state.M.solids[0], r = await window.PPFlat.run(so); const P = r.net.polys[0].outer; let x0 = 1e9, x1 = -1e9; P.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); });
      const b = r.net.bends[0], bl = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); return { pts: P.length, w: x1 - x0, bl, area: r.area, skipped: r.skipped.length, xs: P.map((q) => Math.round(q[0] * 10) / 10) }; });
    const ba = (Math.PI / 2) * (2 + 0.44 * 2);
    check("▭ flat pattern: the flange laid flat only over its 20 mm (the bend line 20 mm long), out by BA + 15 mm, the reliefs notched in (more outline points)", fl.skipped === 0 && Math.abs(fl.bl - 20) < 0.05 && Math.abs(fl.w - (100 + ba + 15)) < 0.1 && fl.pts >= 12, fl);
    // ↩ HEMS: the whole side folded right back (flat: gap t/2 -> r 0.5; open: gap t -> r 1); Length = the folded-back part
    await setF({ hem: "flat", extent: "", length: "6" }); await idle(); const bh = await bbox();
    check("↩ flat hem: the edge folded back over the sheet - its top at t + 2r + t = 5 mm, out to the side + r + t (2.5 mm)", Math.abs(bh.mx[2] - 5) < 0.05 && Math.abs(bh.mx[0] - (b0.mx[0] + 2.5)) < 0.05, { bh, side: b0.mx[0] });
    await setF({ hem: "open" }); await idle(); const bo = await bbox(), vo = await vol();
    check("↩ open hem: a gap of the thickness - top at 6 mm, out 3 mm; the folded part sits over the sheet (6 mm back)", Math.abs(bo.mx[2] - 6) < 0.05 && Math.abs(bo.mx[0] - (b0.mx[0] + 3)) < 0.05 && vo > 12000 + 60 * 2 * 6, { bo, vo });
    const lh = await ev(() => window.PPSheet.label(H3PushPull.state.M.solids[0].body.features.find((x) => x.type === "flange"), (x) => x + " mm"));
    check("…the timeline says \"↩ … a open hem 6 mm up\"", /^↩ .* - a open hem 6 mm up$/.test(lh), lh);
    const flh = await ev(async () => { const r = await window.PPFlat.run(H3PushPull.state.M.solids[0]); let x0 = 1e9, x1 = -1e9; r.net.polys[0].outer.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); }); return { w: x1 - x0, bend: r.net.bends[0] && { angle: r.net.bends[0].angle, kind: r.net.bends[0].kind } }; });
    check("…its flat pattern: out by the 180° bend's allowance π(r + K t) + 6 mm, the bend line marked a hem at 180°", Math.abs(flh.w - (100 + Math.PI * (1 + 0.44 * 2) + 6)) < 0.1 && flh.bend && flh.bend.angle === 180 && flh.bend.kind === "hem", flh);
    // the offsets refused when they leave no flange
    await setF({ hem: "", extent: "partial", off1: "35", off2: "30" }); await idle();
    const bad = await ev((sid) => ({ warn: JSON.stringify(window.PPSolid.warnsOf(sid)), w: (() => { const m = window.PPSolid.meshCached(H3PushPull.state.M.solids[0]), V = m.vertices; let x = -1e9; for (let i = 0; i < V.length; i += 3) x = Math.max(x, V[i]); return x; })() }), sid);
    check("offsets of 35 + 30 mm on a 60 mm side: the flange step is marked ⚠ saying why (they leave no flange), the sheet built without it", /leave no flange/.test(bad.warn) && Math.abs(bad.w - b0.mx[0]) < 0.01, bad);
    await p.screenshot({ path: "/tmp/sheet367.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
