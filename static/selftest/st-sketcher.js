/* bitGen Studio — static/selftest/st-sketcher.js (3.371.0): 🔬 the self-test's scripts for the 📏 Sketcher's face drag and speed
 * (3.371.0, 3.372.0): a drag moves a face along its normal (also when it was clicked first), Alt+drag turns it on its normal, Ctrl+drag
 * scales it (an extrusion's end face - also with fillets); no shader
 * is compiled while you hover and drag. They need an EMPTY Sketcher (a ⬚ box is made in it): with a model of yours open the script is
 * skipped and says so - nothing of yours is touched. After a run the Sketcher is left empty again (the box is not saved). The drags
 * are real pointer events on the 3D view. Registered with window.H3SelfTest (static/selftest.js). */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const idle = async (t) => { await t.sleep(300); await t.waitFor(() => !(window.PPSolid && window.PPSolid.busy && window.PPSolid.busy()) && !(window.PPBrep && window.PPBrep.state.waiting), 180000, "the Sketcher to finish"); await t.sleep(400); };
  /** the Sketcher open, EMPTY (else skipped), a 1 m box in it seen from Iso, ➤ Select; left empty (not saved) after */
  async function boxIn(t) {
    const P = window.H3PushPull;
    if (!P || !window.PPPrim || !window.PPFaceDrag || !window.PPBrep) t.skip("the 📏 Sketcher extension (3.371.0) is not installed");
    const d = document.getElementById("pushpulldock"), was = { gone: !!(d && d.classList.contains("dockgone")), collapsed: !!(d && d.classList.contains("collapsed")) };
    if (was.gone && window.toggleDockGone) toggleDockGone("pushpulldock", "tX_pushpulldock");
    if (d && d.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("pushpulldock");
    await t.waitFor(() => P.state.booted && P.state.T && P.state.V, 40000, "the Sketcher");
    const M = P.state.M, n = M && M.solids ? M.solids.length : 0, loose = M && M.f ? M.f.length : 0;
    if (n || loose) t.skip("needs an empty 📏 Sketcher - your model is open (" + (n ? n + " solid" + (n > 1 ? "s" : "") : loose + " faces") + "): save it, start a New model, then ▶ Run this");
    t.after(async () => {
      try { P.state.dirty = false; await P.newModel(); } catch (e) { /* fine */ }
      const dk = document.getElementById("pushpulldock");
      if (was.collapsed && dk && !dk.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("pushpulldock");
      if (was.gone && dk && !dk.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("pushpulldock", "tX_pushpulldock");
    });
    await fresh(t);
    return P;
  }
  async function fresh(t) {
    const P = window.H3PushPull;
    try { P.state.dirty = false; await P.newModel(); } catch (e) { /* fine */ }
    await t.sleep(500);
    window.PPPrim.make("pr_box", { w: 1000, d: 1000, h: 1000 }); await idle(t);
    const V = P.state.V; V.view("iso"); V.extents(); P.setSel({}); if (window.PPBrep.clearAuto) window.PPBrep.clearAuto(); P.tool("select");
    await t.sleep(500);
  }
  /** the +X face's middle on screen (the box is x -0.5 .. 0.5) */
  const at = (w) => { const V = window.H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w || [0.5, 0, 0.5]); return [r.left + s[0], r.top + s[1]]; };
  const pe = (type, x, y, o) => { const cv = window.H3PushPull.state.V.canvas; cv.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 41, pointerType: "mouse", button: 0, buttons: type === "pointerup" ? 0 : 1 }, o || {}))); };
  /** a press, 10 moves to (x + dx, y + dy), a release - with Alt / Ctrl held when asked */
  async function drag(t, pt, dx, dy, mods) {
    const o = { altKey: !!(mods && mods.alt), ctrlKey: !!(mods && mods.ctrl) };
    const C = window.H3PushPull.state.V.controls, was = C ? C.enabled : null; if (C) C.enabled = false;   // the orbit controls would capture the made-up pointer (an error)
    try { await drag0(t, pt, dx, dy, o); } finally { if (C) C.enabled = was; }
  }
  async function drag0(t, pt, dx, dy, o) {
    pe("pointermove", pt[0], pt[1], Object.assign({ buttons: 0 }, o)); await t.sleep(40);
    pe("pointerdown", pt[0], pt[1], o); await t.sleep(40);
    for (let i = 1; i <= 10; i++) { pe("pointermove", pt[0] + dx * i / 10, pt[1] + dy * i / 10, o); await t.sleep(30); }
    pe("pointerup", pt[0] + dx, pt[1] + dy, o); await idle(t);
  }
  async function click(t, pt) { const C = window.H3PushPull.state.V.controls, was = C ? C.enabled : null; if (C) C.enabled = false; try { pe("pointerdown", pt[0], pt[1]); await t.sleep(40); pe("pointerup", pt[0], pt[1]); await t.sleep(500); } finally { if (C) C.enabled = was; } }
  /** the box now: its extent, the +X face's corners, its features */
  function info() {
    const M = window.H3PushPull.state.M, so = M.solids[0], xs = []; M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => xs.push(M.v[i])); });
    const r = xs.filter((q) => q[0] > 0.3), span = (k, L) => [L.reduce((a, q) => Math.min(a, q[k]), Infinity), L.reduce((a, q) => Math.max(a, q[k]), -Infinity)].map((x) => +x.toFixed(3));   // a loop - a filleted mesh is too many for Math.min(...)
    return { x: span(0, xs), y: span(1, xs), z: span(2, xs), rx: span(0, r), ry: span(1, r), rz: span(2, r), feats: so.body.features.map((f) => f.type), err: window.PPSolid.state.err };
  }

  ST.register({ version: "3.371.0", id: "sk-face-drag", feature: "▢ A solid's face is one face", needs: ["the 📏 Sketcher", "an empty model"], async run(t) {
    await boxIn(t);
    t.log("a ⬚ box 1 m; ➤ Select; the +X face dragged up and right on screen");
    await drag(t, at(), 40, -30);
    let a = info();
    t.check("a drag on the face: a ⇧ Push/Pull along its normal - longer in X only", a.feats[1] === "pushface" && a.x[1] > 0.52 && a.y[0] === -0.5 && a.y[1] === 0.5 && a.z[1] === 1, a);
    await fresh(t);
    await click(t, at());
    t.check("a click picks the face (◇ 1 face)", window.PPBrep.picked().length === 1 && window.PPBrep.picked()[0].kind === "face");
    await drag(t, at(), 40, -30);
    a = info();
    t.check("…then a drag on it: the same Push/Pull, no sideways slide (Y and Z unchanged)", a.feats[1] === "pushface" && a.x[1] > 0.52 && a.y[0] === -0.5 && a.y[1] === 0.5 && a.z[0] === 0 && a.z[1] === 1, a);
    await t.shot("the box pushed out along X", "window");
  } });

  ST.register({ version: "3.371.0", id: "sk-face-tilt-scale", feature: "⟳ ⤡ Alt+drag tilts, Ctrl+drag scales a face", needs: ["the 📏 Sketcher", "an empty model"], async run(t) {
    await boxIn(t);
    // 3.372.0: Alt turns the face ON ITS NORMAL (Tim: "not tilt") - the end face of an extrusion (the box's top); a fillet does not stop it
    const top = () => at([0, 0, 1]), off = () => at([0.3, 0.3, 1]);
    t.log("a ⬚ box 1 m; Alt+drag on its TOP, right from the middle");
    await drag(t, top(), 80, 0, { alt: true });
    let tw = +window.H3PushPull.state.M.solids[0].body.features[0].twist;
    t.check("Alt+drag on the top: the box's extrusion TWISTED round the normal (its Twist ≥ 20°), one feature, built", Math.abs(tw) >= 20 && info().feats.length === 1 && !info().err, { tw, f: info() });
    await fresh(t);
    t.log("Ctrl+drag from near a corner of the +X SIDE face, further out (not an extrusion's end: its corners scale)");
    const sm = at(), sq = at([0.5, 0.35, 0.8]);
    await drag(t, sq, (sq[0] - sm[0]) * 0.6, (sq[1] - sm[1]) * 0.6, { ctrl: true });
    const a = info();
    t.check("Ctrl+drag on a side face: it SCALED in its plane (a ✥ Move corners step, still at x = 0.5, over 1.1 m wide and tall)", a.feats[1] === "vmove" && !a.err && a.rx[0] === 0.5 && a.rx[1] === 0.5 && a.ry[1] - a.ry[0] > 1.1 && a.rz[1] - a.rz[0] > 1.1, a);
    await t.shot("the +X face scaled", "window");
  } });

  ST.register({ version: "3.372.0", id: "sk-fillet-face", feature: "⟳ ⤡ Alt+drag tilts, Ctrl+drag scales a face", needs: ["the 📏 Sketcher", "an empty model"], async run(t) {
    await boxIn(t);
    const top = () => at([0, 0, 1]), off = () => at([0.3, 0.3, 1]);
    await window.PPSolid.addFeat(window.H3PushPull.state.M.solids[0].id, { type: "fillet", radius: "60", edges: "all" }); await idle(t);
    t.log("a 60 mm fillet on every edge; Ctrl+drag from near a corner of the top, further out");
    const m = top(), q = off();
    await drag(t, q, (q[0] - m[0]) * 0.8, (q[1] - m[1]) * 0.8, { ctrl: true });
    const sc = +window.H3PushPull.state.M.solids[0].body.features[0].scale;
    t.check("Ctrl+drag on the FILLETED top: the whole face scales (End size > 120 %), built - not snapped back", sc > 120 && info().feats.length === 2 && !info().err, { sc, f: info() });
    await drag(t, top(), -70, 0, { alt: true });
    const tw = +window.H3PushPull.state.M.solids[0].body.features[0].twist;
    t.check("Alt+drag on the filleted top: it twists too (the fillet made again)", Math.abs(tw) >= 20 && !info().err, { tw });
    await t.shot("the filleted box scaled + twisted", "window");
  } });

  ST.register({ version: "3.371.0", id: "sk-smooth", feature: "▢ A solid's face is one face", needs: ["the 📏 Sketcher", "an empty model"], async run(t) {
    const P = await boxIn(t), V = P.state.V, gl = V.R && V.R.getContext ? V.R.getContext() : null;
    if (!gl) t.skip("the 3D view has no WebGL context here");
    const pt = at(), hover = async () => { for (let i = 0; i < 20; i++) { pe("pointermove", pt[0] - 120 + i * 12, pt[1] + Math.sin(i) * 30, { buttons: 0 }); await t.sleep(25); } };
    await hover();                                                        // the first highlights' materials are made here
    let n = 0; const o = gl.compileShader; gl.compileShader = function (sh) { n++; return o.call(gl, sh); };
    t.after(() => { gl.compileShader = o; });
    await hover();
    t.check("the same hover again (faces, edges, corners lighting up): no shader compiled", n === 0, n);
    await drag(t, pt, 40, -30);
    t.check("a face drag + its release (a Push/Pull step): no shader compiled - the materials stay made (before 3.371.0: 2 - 3 a step)", n === 0 && info().feats[1] === "pushface", n);
    t.log("shader programs in the view: " + V.R.info.programs.length);
  } });
  ST.manual("3.372.0", "sk-twist-panel", "the ✎ panel's fields are typed by hand - open ✎ Extrude on a box, set Twist 45 and End size 60, press OK");
})();
