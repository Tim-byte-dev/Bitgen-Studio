/* bitGen Studio — static/selftest/st-sheet.js (3.367.0): 🔬 the self-test's scripts for ▤ sheet metal in the 📏 Sketcher - a partial
 * flange with bend reliefs, hems, zoom extents on a small part. Like the box scripts they need an EMPTY Sketcher (skipped, saying why,
 * with a model of yours open) and leave it empty, unsaved. A 100 × 60 × 2 mm sheet; its +X side flanged. Registered with H3SelfTest. */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const F1 = "▤ Partial flanges, bend reliefs and hems";
  async function sketcher(t) {
    if (!window.H3PushPull || !window.PPPrim || !window.PPSolid || !window.PCBoxDesign) t.skip("the 📏 Sketcher extension is not installed");
    const d = document.getElementById("pushpulldock"), was = { gone: !!(d && d.classList.contains("dockgone")), collapsed: !!(d && d.classList.contains("collapsed")) };
    const P = await window.PCBoxDesign.sketcher();
    const n = P.state.M && P.state.M.solids ? P.state.M.solids.length : 0;
    if (n) t.skip("needs an empty 📏 Sketcher - your model is open (" + n + " solid" + (n > 1 ? "s" : "") + "): save it, start a New model, then ▶ Run this");
    t.after(async () => {
      P.state.dirty = false; try { await P.newModel(); } catch (e) { /* fine */ }
      const dk = document.getElementById("pushpulldock");
      if (was.collapsed && dk && !dk.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("pushpulldock");
      if (was.gone && dk && !dk.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("pushpulldock", "tX_pushpulldock");
    });
    return P;
  }
  const idle = async (t) => { await t.sleep(300); await t.waitFor(() => !(window.PPSolid.busy && window.PPSolid.busy()), 180000, "the Sketcher to finish"); await t.sleep(300); };
  const meshOf = () => { const so = window.H3PushPull.state.M.solids[0]; return window.PPSolid.meshCached(so); };
  function vol() { const m = meshOf(); if (!m) return 0; const V = m.vertices, T = m.triangles; let v = 0;
    for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3; v += V[a] * (V[b + 1] * V[c + 2] - V[b + 2] * V[c + 1]) - V[a + 1] * (V[b] * V[c + 2] - V[b + 2] * V[c]) + V[a + 2] * (V[b] * V[c + 1] - V[b + 1] * V[c]); } return Math.abs(v / 6); }
  function box() { const m = meshOf(), V = m.vertices, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); } return { mn, mx }; }
  /** a 100 × 60 × 2 sheet (sheet metal, 2 mm, r 2) -> {sid, x1 (its +X side)} */
  async function sheet(t) {
    await sketcher(t);
    if (window.Body3D && window.Body3D.setEngine) window.Body3D.setEngine("occ");
    await window.PPPrim.make("pr_box", { w: 100, d: 60, h: 2 }); await idle(t);
    const sid = window.H3PushPull.state.M.solids[0].id;
    await window.PPSolid.now(sid, (so) => { so.body.sheet = { t: 2, r: 2, k: 0.44 }; }, "self-test sheet", true); await idle(t);
    t.log("a 100 × 60 × 2 mm sheet, sheet metal 2 mm (bend r 2 mm)");
    return { sid, x1: box().mx[0] };
  }
  const flange = (sid, x1, f) => window.PPSolid.now(sid, (so) => { const old = so.body.features.findIndex((x) => x.type === "flange"); const nf = window.Body3D.normFeature(Object.assign({ type: "flange", id: "fself", name: "Flange 1", refs: [{ p: [x1, 0, 1], n: [1, 0, 0] }], length: "15", angle: "90", side: "up" }, f)); if (old >= 0) so.body.features[old] = nf; else so.body.features.push(nf); }, "self-test flange", true);
  // 3.372.0: the 3.355.0 sheet-metal items that had no script (Tim: "next do the self test scripts") - the ▤ row's gauge, the flange's outside height
  const pickSolid = () => { const s = window.H3PushPull.state, so = s.M.solids[0]; window.H3PushPull.setSel({ f: s.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); };
  const setSel = (id, v) => { const e = document.getElementById(id); if (!e) return false; e.value = v; e.dispatchEvent(new Event("change")); return true; };
  ST.register({ version: "3.355.0", id: "sheet-gauge", feature: F1, needs: ["an empty 📏 Sketcher"], async run(t) {
    const { sid } = await sheet(t);
    pickSolid(); await t.sleep(500);
    if (!document.getElementById("ppSheetGaugeSys")) t.skip("the solid panel's ▤ sheet-metal row is not showing");
    const sys = [...document.querySelectorAll("#ppSheetGaugeSys option")].map((o) => o.textContent);
    t.check("the ▤ row: Thickness by mm / Sheet steel / Galvanised / Stainless / Aluminium gauge", sys.length >= 5 && sys.some((x) => /Sheet steel/.test(x)) && sys.some((x) => /Aluminium/.test(x)), sys);
    setSel("ppSheetGaugeSys", "steel"); await idle(t); pickSolid(); await t.sleep(300);
    setSel("ppSheetGauge", "steel:18"); await idle(t); pickSolid(); await t.sleep(400);
    const so = window.H3PushPull.state.M.solids.find((x) => x.id === sid), b = box();
    t.check("Sheet steel ▸ 18 ga: the sheet 1.214 mm (the bend radius follows), the base 1.214 mm thick", so.body.sheet.t === 1.214 && so.body.sheet.r === 1.214 && so.body.sheet.gauge === "steel:18" && Math.abs(b.mx[2] - b.mn[2] - 1.214) < 0.01, { sheet: so.body.sheet, thick: +(b.mx[2] - b.mn[2]).toFixed(3) });
    await t.shot("the ▤ row on 18 ga", "window");
  } });
  ST.register({ version: "3.355.0", id: "sheet-flange-outside", feature: F1, needs: ["an empty 📏 Sketcher"], async run(t) {
    const { sid, x1 } = await sheet(t);
    await flange(sid, x1, { length: "20" }); await idle(t); pickSolid(); await t.sleep(400);
    const bw = box();
    t.log("a 20 mm flange on the +X side, its Length measured the wall only: the top at " + bw.mx[2].toFixed(3) + " mm");
    if (!setSel("ppSheetLen", "outside")) t.skip("the ▤ row's Flange length is not showing");
    await idle(t); pickSolid(); await t.sleep(400);
    const bo = box(), drop = bw.mx[2] - bo.mx[2];
    t.check("Flange length = the outside height: the same 20 mm now reaches 20 mm to the outer corner - r + t (4 mm) shorter at 90°", Math.abs(drop - 4) < 0.05, { wall: +bw.mx[2].toFixed(3), outside: +bo.mx[2].toFixed(3), drop: +drop.toFixed(3) });
    setSel("ppSheetLen", "wall"); await idle(t);
  } });
  ST.register({ version: "3.367.0", id: "flange-partial", feature: F1, needs: ["an empty 📏 Sketcher"], async run(t) {
    const { sid, x1 } = await sheet(t), v0 = vol();
    await flange(sid, x1, { extent: "partial", off1: "20", off2: "20", relief: "none" }); await idle(t); const vn = vol();
    const m = meshOf(), V = m.vertices; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < V.length; i += 3) if (V[i] > x1 + 0.5) { y0 = Math.min(y0, V[i + 1]); y1 = Math.max(y1, V[i + 1]); }
    t.check("⌐ Extent ▸ partial, offsets 20 / 20 on the 60 mm side: only its middle 20 mm is flanged", Math.abs((y1 - y0) - 20) < 0.05, { from: y0, to: y1 });
    await flange(sid, x1, { extent: "partial", off1: "20", off2: "20", relief: "" }); await idle(t); const vr = vol();
    t.check("rectangular bend reliefs notched beside each end (t wide, r + t deep: 32 mm³ of sheet)", Math.abs((vn - vr) - 32) < 1, { without: Math.round(vn), with: Math.round(vr) });
    await t.shot("the partial flange with its reliefs", window.H3PushPull.state.V && window.H3PushPull.state.V.canvas);
    const r = await window.PPFlat.run(window.H3PushPull.state.M.solids[0]), b = r.net.bends[0];
    t.check("▭ the flat pattern lays out just the 20 mm (its bend line 20 mm long), the notches in the outline", b && Math.abs(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) - 20) < 0.05 && r.net.polys[0].outer.length >= 12, { bend: b, points: r.net.polys[0].outer.length });
    t.log("the sheet alone: " + Math.round(v0) + " mm³");
  } });
  ST.register({ version: "3.367.0", id: "flange-hem", feature: F1, needs: ["an empty 📏 Sketcher"], async run(t) {
    const { sid, x1 } = await sheet(t);
    await flange(sid, x1, { hem: "flat", length: "6" }); await idle(t); const bf = box();
    t.check("↩ a flat hem: the edge folded right back - its top at 5 mm (t + a gap of t/2 + t), out 2.5 mm", Math.abs(bf.mx[2] - 5) < 0.05 && Math.abs(bf.mx[0] - (x1 + 2.5)) < 0.05, bf);
    await flange(sid, x1, { hem: "open", length: "6" }); await idle(t); const bo = box();
    t.check("↩ an open hem: a gap of the thickness - top at 6 mm, out 3 mm", Math.abs(bo.mx[2] - 6) < 0.05 && Math.abs(bo.mx[0] - (x1 + 3)) < 0.05, bo);
    const r = await window.PPFlat.run(window.H3PushPull.state.M.solids[0]);
    t.check("▭ the flat pattern marks it a hem, 180°", r.net.bends[0] && r.net.bends[0].kind === "hem" && r.net.bends[0].angle === 180, r.net.bends[0]);
    await t.shot("the open hem", window.H3PushPull.state.V && window.H3PushPull.state.V.canvas);
  } });
  ST.register({ version: "3.367.0", id: "zoom-small", feature: F1, needs: ["an empty 📏 Sketcher"], async run(t) {
    await sheet(t);
    const V = window.H3PushPull.state.V; V.view("iso"); V.extents(); await t.sleep(500);
    const b = box(), r = V.canvas.getBoundingClientRect(), xs = [];
    for (const x of [b.mn[0], b.mx[0]]) for (const y of [b.mn[1], b.mx[1]]) { const s = V.screen([x / 1000, y / 1000, 0]); xs.push(s[0]); }
    const span = (Math.max(...xs) - Math.min(...xs)) / r.width;
    t.check("⤢ zoom extents on the 10 cm sheet: it fills a good part of the view (" + Math.round(span * 100) + " % of its width)", span > 0.3, { span, width: r.width });
    await t.shot("the 10 cm sheet framed", V.canvas);
  } });
})();
