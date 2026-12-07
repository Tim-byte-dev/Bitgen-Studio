/* pcxf3d.js — THE 3D LAYER'S TRANSFORM GIZMO + TOP-BAR FIELDS (3.245.0), window.PCXf3D.
 *
 * Tim (verbatim, 7 Dec): "when user clicks on a 3d layer show 3d transform tools" - his answer: BOTH a gizmo on the canvas
 * and the fields on the top bar (part 2 of claude/PROPOSAL-IE-3D-TRIM.md).
 *
 *   With the Move tool and a 3D layer picked, the picked body (the layer's active one) gets a gizmo at its pivot:
 *     → X / Y / Z arrows (red / green / blue) - drag = move along that axis of the layer's 3D space
 *     ◯ X / Y / Z rings - drag round = turn round that axis (the turn is added to the body's own, Shift = 15° steps)
 *     ■ the middle square - drag = move flat to the screen;  ◢ the corner square - drag right / up = bigger (uniform scale)
 *   Each drag is live and ONE undo step. The Move tool's 2D handles step aside for a 3D layer (pchandles target()).
 *   The top bar (the Move tool's options) gets 🧊 X Y Z (place), ⟳ X Y Z (turn, degrees) and Scale % - each change one undo step.
 *   The scale is the body's new `scl` (pcbody itemXf: uniform, round the pivot) - combine / export / pick follow it.
 * 3.246.0 (part 3 - Tim: "double click on empty space on a 3d layer will orbit like sketcher" + his answer: a double-click ON the
 *   model picks the whole body): with the Move tool, a double-click inside a 3D layer's box but off its bodies = 🖐 orbit on
 *   (pcbody's orbit: a drag turns the view, one undo step each); Esc or a click without a drag = orbit off. A double-click on a
 *   body = that body picked (the gizmo goes to it).
 * Pure (Node: scripts/test-ie324500.js): axisTurn(rot, axis, deg), scaleFromDrag(s0, dx, dy), along(d, dir), ringSign(view, axis), AXES.
 */
(function (root) {
  "use strict";
  const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], COLS = ["#e5534b", "#3fb950", "#4c8dff"], NAMES = ["X", "Y", "Z"];
  const PB = () => root.PCBody || (typeof require === "function" ? require("./pcbody.js") : null);
  const r2 = (v) => Math.round(v * 100) / 100;
  /** a body's turn [x, y, z] (degrees) turned a further deg round a world axis (0 X, 1 Y, 2 Z) -> its new turn */
  function axisTurn(rot, axis, deg) {
    const B = PB(), M0 = B.rotM({ pitch: (rot || [])[0], yaw: (rot || [])[1], roll: (rot || [])[2] });
    const A = B.rotM(axis === 0 ? { pitch: deg } : axis === 1 ? { yaw: deg } : { roll: deg });
    const M = A.map((r) => [0, 1, 2].map((j) => r[0] * M0[0][j] + r[1] * M0[1][j] + r[2] * M0[2][j]));
    return B.eulerOf(M).map((v) => Math.round(v * 1000) / 1000);
  }
  /** the scale handle: right / up = bigger (x 2 per 150 screen px), never below 1 % */
  function scaleFromDrag(s0, dx, dy) { return Math.max(0.01, Math.round((s0 || 1) * Math.pow(2, (dx - dy) / 150) * 10000) / 10000); }
  /** how far a pointer move d (canvas units) goes along an axis whose canvas direction per world unit is dir -> world units */
  function along(d, dir) { const l2 = dir[0] * dir[0] + dir[1] * dir[1]; return l2 > 1e-12 ? (d[0] * dir[0] + d[1] * dir[1]) / l2 : 0; }
  /** a ring's turn sign: the canvas is y-down, so a turn that looks anticlockwise round an axis pointing AT the viewer is + */
  function ringSign(view, axis) { const z = PB().toScreen(view, AXES[axis])[2]; return z >= 0 ? -1 : 1; }
  const pure = { AXES, axisTurn, scaleFromDrag, along, ringSign };

  function install(E) {
    const { S, doc } = E, stage = E.stage, say = E.say || (() => {});
    if (!stage || !E.body || !E.overlayHooks || !PB()) return;
    const B = PB();
    const isSc = (L) => !!(L && E.body.isScene && E.body.isScene(L));
    const orbiting = () => !!(E.body.orbit && E.body.orbit());
    const cur = () => { if (!S.w || S.tool !== "move" || S.objSel === false || orbiting()) return null; const L = E.layer(); return isSc(L) && !(L.locks && (L.locks.pos || L.locks.all)) ? L : null; };
    const bodyOf = (L) => { const X = L.smart.scene3d; return X.bodies.find((b) => b.id === X.active) || X.bodies[0] || null; };
    let dr = null;                                                               // a drag in progress
    /** the gizmo's geometry on the canvas: O (the pivot), the three axis directions per world unit, its sizes */
    function geo(L) {
      const b = bodyOf(L); if (!b) return null;
      const piv = b.piv || (dr && dr.piv) || E.body.middleOf(L, b), P3 = B.itemXf(Object.assign({}, b, { piv }))(...piv.map((v) => +v || 0));
      const O = E.body.pointOnCanvas(L, P3), dirs = AXES.map((e) => { const q = E.body.pointOnCanvas(L, P3.map((v, i) => v + e[i])); return [q[0] - O[0], q[1] - O[1]]; });
      const px = 1 / (S.zoom || 1), len = 72 * px, m = Math.max(...dirs.map((d) => Math.hypot(d[0], d[1]))) || 1;
      return { L, b, piv, P3, O, dirs, px, len, ring: (56 * px) / m, view: L.smart.scene3d.view };
    }
    const ringPts = (G, i) => { const u = AXES[(i + 1) % 3], v = AXES[(i + 2) % 3], out = []; for (let k = 0; k <= 48; k++) { const t = (k / 48) * Math.PI * 2, c = Math.cos(t) * G.ring, s = Math.sin(t) * G.ring; out.push([G.O[0] + G.dirs[(i + 1) % 3][0] * c + G.dirs[(i + 2) % 3][0] * s, G.O[1] + G.dirs[(i + 1) % 3][1] * c + G.dirs[(i + 2) % 3][1] * s]); } return out; };
    const tipOf = (G, i) => { const d = G.dirs[i], l = Math.hypot(d[0], d[1]); return l > 1e-9 ? [G.O[0] + (d[0] / l) * G.len, G.O[1] + (d[1] / l) * G.len] : null; };
    const shown = (G, i) => Math.hypot(...G.dirs[i]) * (S.zoom || 1) > 0.12 * Math.max(...G.dirs.map((d) => Math.hypot(...d))) * (S.zoom || 1);   // an arrow seen end-on hides
    const sqAt = (G) => [G.O[0] + 34 * G.px, G.O[1] - 34 * G.px];
    /** what of the gizmo is under a canvas point: {k: "axis" | "ring" | "free" | "scale", i} | null */
    function hit(G, p) {
      const tol = 7 * G.px, segD = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
      const sq = sqAt(G); if (Math.abs(p[0] - sq[0]) <= 7 * G.px && Math.abs(p[1] - sq[1]) <= 7 * G.px) return { k: "scale" };
      if (Math.abs(p[0] - G.O[0]) <= 7 * G.px && Math.abs(p[1] - G.O[1]) <= 7 * G.px) return { k: "free" };
      for (let i = 0; i < 3; i++) { const t = tipOf(G, i); if (t && shown(G, i) && segD([G.O[0] + (t[0] - G.O[0]) * 0.2, G.O[1] + (t[1] - G.O[1]) * 0.2], t) <= tol) return { k: "axis", i }; }
      for (let i = 0; i < 3; i++) { const R = ringPts(G, i); for (let k = 1; k < R.length; k++) if (segD(R[k - 1], R[k]) <= tol * 0.8) return { k: "ring", i }; }
      return null;
    }
    E.overlayHooks.push((g, px) => {
      const L = cur(); if (!L) return; const G = geo(L); if (!G) return;
      const on = dr ? dr.h : null, w = (k, i) => (on && on.k === k && on.i === i ? 3 : 1.6) * px;
      g.save(); g.lineCap = "round";
      for (let i = 0; i < 3; i++) { const R = ringPts(G, i); g.strokeStyle = COLS[i]; g.globalAlpha = 0.75; g.lineWidth = w("ring", i); g.beginPath(); R.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const t = tipOf(G, i); if (!t || !shown(G, i)) continue; const a = Math.atan2(t[1] - G.O[1], t[0] - G.O[0]), hl = 10 * px;
        g.strokeStyle = g.fillStyle = COLS[i]; g.lineWidth = w("axis", i); g.beginPath(); g.moveTo(G.O[0], G.O[1]); g.lineTo(t[0], t[1]); g.stroke();
        g.beginPath(); g.moveTo(t[0] + Math.cos(a) * hl, t[1] + Math.sin(a) * hl); g.lineTo(t[0] + Math.cos(a + 2.5) * hl * 0.7, t[1] + Math.sin(a + 2.5) * hl * 0.7); g.lineTo(t[0] + Math.cos(a - 2.5) * hl * 0.7, t[1] + Math.sin(a - 2.5) * hl * 0.7); g.closePath(); g.fill();
        g.font = `${11 * px}px sans-serif`; g.fillText(NAMES[i], t[0] + Math.cos(a) * hl * 1.8 - 3 * px, t[1] + Math.sin(a) * hl * 1.8 + 4 * px);
      }
      const s = 5 * px, sq = sqAt(G);
      g.fillStyle = "#ffffff"; g.strokeStyle = "#1b2733"; g.lineWidth = 1.2 * px; g.fillRect(G.O[0] - s, G.O[1] - s, 2 * s, 2 * s); g.strokeRect(G.O[0] - s, G.O[1] - s, 2 * s, 2 * s);
      g.fillStyle = "#f59e2c"; g.fillRect(sq[0] - s, sq[1] - s, 2 * s, 2 * s); g.strokeRect(sq[0] - s, sq[1] - s, 2 * s, 2 * s);
      g.restore();
    });
    /* a press on the gizmo: the drag is ours (pcselhl asks E.bar3d.wants first; our capture listener stops the rest) */
    const wantsAt = (e) => { const L = cur(); if (!L || e.button !== 0) return null; const G = geo(L); return G ? hit(G, E.pos(e)) : null; };
    if (E.bar3d) { const w0 = E.bar3d.wants; E.bar3d.wants = (e) => !!wantsAt(e) || (w0 ? w0(e) : false); }
    stage.addEventListener("pointerdown", (e) => {
      const h = wantsAt(e); if (!h) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const L = cur(), sm = L.smart, X0 = JSON.parse(JSON.stringify(sm.scene3d)), b = bodyOf(L), G = geo(L);
      dr = { L, h, id: b.id, X0, sm0: { src: sm.src, w: sm.w, h: sm.h, quad: JSON.parse(JSON.stringify(sm.t.quad)) }, p0: (b.pos || [0, 0, 0]).map((v) => +v || 0), r0: (b.rot || [0, 0, 0]).slice(), s0: B.sclOf(b),
        piv: b.piv || G.piv, setPiv: !b.piv, a0: E.pos(e), x: e.clientX, y: e.clientY, G, t: 0, ang0: Math.atan2(E.pos(e)[1] - G.O[1], E.pos(e)[0] - G.O[0]) };
      try { stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      E.drawOverlay();
    }, true);
    stage.addEventListener("pointermove", (e) => {
      if (!dr) return; const o = dr, X = o.L.smart.scene3d, b = X.bodies.find((x) => x.id === o.id); if (!b) return;
      const p = E.pos(e), d = [p[0] - o.a0[0], p[1] - o.a0[1]];
      if (o.setPiv) b.piv = o.piv.slice();
      if (o.h.k === "axis") { const t = along(d, o.G.dirs[o.h.i]); b.pos = o.p0.map((v, i) => r2(v + (i === o.h.i ? t : 0))); }
      else if (o.h.k === "free") b.pos = E.body.dragPos({ sm0: o.sm0, L: o.L, p0: o.p0 }, e.clientX - o.x, e.clientY - o.y);
      else if (o.h.k === "scale") { b.scl = scaleFromDrag(o.s0, e.clientX - o.x, e.clientY - o.y); }
      else if (o.h.k === "ring") {
        let deg = ((Math.atan2(p[1] - o.G.O[1], p[0] - o.G.O[0]) - o.ang0) * 180) / Math.PI; if (deg > 180) deg -= 360; if (deg < -180) deg += 360;
        deg *= ringSign(o.G.view, o.h.i); if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        b.rot = axisTurn(o.r0, o.h.i, deg); o.deg = deg;
      }
      if (!o.t) o.t = root.setTimeout(() => { if (dr !== o) return; o.t = 0; E.body.redraw(o.L, o.L.smart.scene3d, "", true); }, 30);
      E.drawOverlay();
    });
    stage.addEventListener("pointerup", () => {
      if (!dr) return; const o = dr; dr = null; root.clearTimeout(o.t);
      const sm = o.L.smart, after = JSON.parse(JSON.stringify(sm.scene3d));
      sm.scene3d = o.X0; sm.src = o.sm0.src; sm.w = o.sm0.w; sm.h = o.sm0.h; sm.t.quad = o.sm0.quad;   // as it was: the drag = ONE undo step
      const sig = (Y) => JSON.stringify(Y.bodies.map((x) => [x.pos, x.rot, x.scl]));
      if (sig(after) === sig(o.X0)) { E.drawOverlay(); return; }
      const lab = { axis: "move body along " + NAMES[o.h.i], free: "move body", scale: "scale body", ring: "turn body round " + NAMES[o.h.i] }[o.h.k];
      E.body.redraw(o.L, after, lab);
      const b = after.bodies.find((x) => x.id === o.id);
      say(`🧊 ${b.name || "body"}: ${o.h.k === "scale" ? "scale " + Math.round(B.sclOf(b) * 100) + " %" : o.h.k === "ring" ? "turned " + Math.round(o.deg || 0) + "° round " + NAMES[o.h.i] : "at " + (b.pos || [0, 0, 0]).join(", ")} - Ctrl+Z undoes it`);
      paintBar();
    });
    /* ---- the top bar: 🧊 X Y Z · ⟳ X Y Z · Scale % (the Move tool's options, while a 3D layer is picked) */
    function setXf(L, fn, label) {
      const X2 = JSON.parse(JSON.stringify(L.smart.scene3d)), b = X2.bodies.find((x) => x.id === X2.active) || X2.bodies[0]; if (!b) return false;
      if (!b.piv) b.piv = E.body.middleOf(L, b);
      fn(b); return E.body.redraw(L, X2, label);
    }
    function barHtml(L) {
      const b = bodyOf(L), P = (b.pos || [0, 0, 0]).map((v) => +v || 0), R = (b.rot || [0, 0, 0]).map((v) => +v || 0), k = B.sclOf(b);
      const f = (id, v, step, t) => `<input type="number" data-xf3="${id}" step="${step}" value="${r2(v)}" title="${t}" style="width:56px">`;
      return `<span class="sep"></span><span title="The picked body of this 3D layer - drag the gizmo on the canvas, or type here (each change = one undo step)">🧊</span>`
        + NAMES.map((n, i) => `<label>${n} ${f("p" + i, P[i], 1, "Place " + n)}</label>`).join("")
        + `<span class="sep"></span><span title="Turn (degrees, round the body's pivot)">⟳</span>` + NAMES.map((n, i) => `<label>${n} ${f("r" + i, R[i], 15, "Turn round " + n + " (degrees)")}</label>`).join("")
        + `<span class="sep"></span><label title="Uniform scale round the body's pivot">Scale ${f("s", k * 100, 5, "Scale %")}%</label>`;
    }
    let barSig = "";
    function paintBar() {
      const o = doc.getElementById("kxOpts"); if (!o) return;
      let el = o.querySelector(".pcxf3d"); const L = cur();
      if (!L) { if (el) el.remove(); barSig = ""; return; }
      const b = bodyOf(L), sig = L.id + ":" + JSON.stringify([b && b.id, b && b.pos, b && b.rot, b && b.scl]);
      if (el && sig === barSig) return;
      if (el && el.contains(doc.activeElement)) return;                           // typing: leave it
      if (!el) { el = doc.createElement("span"); el.className = "pcxf3d"; el.style.cssText = "display:inline-flex;align-items:center;gap:4px"; o.appendChild(el); }
      el.innerHTML = barHtml(L); barSig = sig;
      el.querySelectorAll("[data-xf3]").forEach((inp) => {
        inp.onchange = () => {
          const k = inp.dataset.xf3, v = +inp.value; if (!isFinite(v)) return;
          const L2 = cur(); if (!L2) return;
          if (k === "s") { if (!(v > 0)) return; setXf(L2, (b2) => { b2.scl = Math.round(v * 100) / 10000; }, "scale body"); }
          else setXf(L2, (b2) => { const key = k[0] === "p" ? "pos" : "rot", a = (b2[key] || [0, 0, 0]).map((x) => +x || 0); a[+k[1]] = v; b2[key] = a; }, k[0] === "p" ? "place body" : "turn body");
          barSig = ""; root.setTimeout(paintBar, 0);
        };
        inp.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === "Enter") inp.blur(); };
      });
    }
    const opts = doc.getElementById("kxOpts");
    if (opts && root.MutationObserver) new root.MutationObserver(() => { if (!opts.querySelector(".pcxf3d")) { barSig = ""; paintBar(); } }).observe(opts, { childList: true });
    E.overlayHooks.push(() => paintBar());
    /* ---- 3.246.0: double-click = orbit (empty space of the 3D layer) / the whole body (on a body) */
    const layerHere = (p) => { const L = S.w && S.tool === "move" ? E.layer() : null; if (!isSc(L)) return null; const bx = E.dockers && E.dockers.boxOf ? E.dockers.boxOf(L) : null; return bx && p[0] >= bx.x && p[1] >= bx.y && p[0] <= bx.x + bx.w && p[1] <= bx.y + bx.h ? L : null; };
    stage.addEventListener("dblclick", (e) => {
      const p = E.pos(e), L = layerHere(p); if (!L || orbiting()) return;
      if (wantsAt(e)) return;                                                    // on the gizmo: nothing more
      e.stopImmediatePropagation(); e.preventDefault();
      const id = E.body.bodyAt(L, p);
      if (id) { E.body.pickBody(L, id, true); S.objSel = true; E.drawOverlay(); const b = L.smart.scene3d.bodies.find((x) => x.id === id); say(`🧊 ${(b && b.name) || "body"} picked (the whole body) - its gizmo moves / turns / scales it`); paintBar(); return; }
      E.body.orbit(true); E.drawOverlay(); paintBar();
      say("🖐 Orbit: drag to turn the 3D layer's view (Shift = roll) - Esc or a click ends it");
    }, true);
    let oc = null;                                                               // a press while orbiting: a click (no drag) ends it
    doc.addEventListener("pointerdown", (e) => { const L = E.layer(); oc = orbiting() && e.button === 0 && stage.contains(e.target) ? { x: e.clientX, y: e.clientY, id: L && L.id } : null; }, true);
    const orbitOff = (keepId) => {
      E.body.orbit(false);
      const i = keepId != null ? S.layers.findIndex((x) => x.id === keepId) : -1;   // the click that ends it keeps the 3D layer picked
      if (i >= 0) { if (i !== S.active) E.setActive(i); S.objSel = true; }
      E.drawOverlay(); paintBar(); say("Orbit off - the gizmo is back");
    };
    doc.addEventListener("pointerup", (e) => {
      const c = oc; oc = null; if (!c || !orbiting() || Math.hypot(e.clientX - c.x, e.clientY - c.y) > 4) return;
      root.setTimeout(() => orbitOff(c.id), 0);                                  // after the editor's own handlers of this click
    }, true);
    // Esc ends the orbit - on the document's capture phase, before the tool's / the editor's own Esc (= no tool)
    doc.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !orbiting() || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target, tag = (t && t.tagName) || ""; if (/INPUT|TEXTAREA|SELECT/.test(tag) || (t && t.isContentEditable)) return;
      e.stopImmediatePropagation(); e.preventDefault(); const L = E.layer(); orbitOff(L && L.id);
    }, true);
    E.xf3d = { owns: (L) => !!L && cur() === L, geo: (L) => geo(L || E.layer()), hit: (p) => { const L = cur(); const G = L && geo(L); return G ? hit(G, p) : null; }, dragging: () => !!dr, setXf, paintBar };
  }
  const PCXf3D = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCXf3D;
  else root.PCXf3D = PCXf3D;
})(typeof window !== "undefined" ? window : globalThis);
