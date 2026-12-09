/* pcboxlayers.js — 🖼 TEXT AND SHAPES ON THE ROOM BOX (3.282.0 - B3 of claude/PROPOSAL-ROOM-BOX.md), window.PCBoxLayers.
 *
 * Tim (9 Dec): "ojects, shapes, layers, text assigned to a perspective place will be constrained to that plane + offset" + "we will go
 * with your suggestions". A text or shape layer put ON a face of a 💡 Lighting layer's 📦 room box (floor, ceiling, back / left / right
 * wall) is drawn through that face's perspective: its own picture (still text you can type into, still a shape you can restyle) is
 * laid on a 13 x 13 live warp lattice (pclivewarp.js) worked out from the box at every redraw - so a longer word stays on the wall, and
 * the box changing (a corner dragged, L / W / H typed) moves it with the wall.
 *   holder.boxOn = {face, u, v (its middle, shares of the face), off (m into the room), w (its width in m), src (the light layer's id)}
 *   (holder = L.text / L.shape, as the warp grid's). Its height follows the layer's own proportions.
 * Pure (Node: scripts/test-ie328200.js): G4, faceSize(box, face) -> [m across, m along], lattice(box, cam, W, H, on, px) -> the lattice's
 * points on the picture (pclivewarp rest(G4) order) or null. The page: install(E) - PCLiveWarp.fit, ⚙ Properties ▸ 📦 On the room box
 * (face ▾, Across / Up %, Width m, Off m), refresh() after the box changes. */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const RB = () => root.PCRoomBox || (isNode ? require("./pcroombox.js") : null);
  const LWp = () => root.PCLiveWarp || (isNode ? require("./pclivewarp.js") : null);
  const G4 = { c: 4, r: 4, us: [0, 0.25, 0.5, 0.75, 1], vs: [0, 0.25, 0.5, 0.75, 1] };
  /** a face's size in metres: [across its u, along its v] */
  function faceSize(bx, face) { const b = RB().norm(bx); return face === "floor" || face === "ceiling" ? [b.L, b.W] : face === "back" ? [b.L, b.H] : [b.W, b.H]; }
  /** the lattice of a layer whose picture box is px {x, y, w, h} (only its proportions count) placed by on -> [[x, y] in picture px] or
   *  null (a point behind the lens). The layer's top is UP on a wall, AWAY on the floor, toward you on the ceiling (read from below);
   *  on the right wall its left runs toward you (not mirrored) */
  function lattice(bx, cam, W, H, on, px) {
    const [fu, fv] = faceSize(bx, on.face), wm = Math.max(0.01, +on.w || 1), hm = wm * (px.h / Math.max(1, px.w)), out = [];
    const su = on.face === "right" ? -1 : 1, sv = on.face === "ceiling" ? -1 : 1;
    for (const [s, t] of LWp().rest(G4)) {
      const um = (+on.u || 0) * fu + su * (s - 0.5) * wm, vm = (+on.v || 0) * fv + sv * (0.5 - t) * hm;
      const p = RB().onPx(bx, cam, W, H, { face: on.face, u: um / fu, v: vm / fv, off: +on.off || 0 }); if (!p) return null;
      out.push([p.x * W, p.y * H]);
    }
    return out;
  }
  const api = { G4, faceSize, lattice };
  if (isNode) { module.exports = api; return; }

  function install(E) {
    const S = E.S, doc = root.document, LW = LWp(), D = E.D || root.PCDoc; if (!LW || !RB() || !D) return;
    const holder = (L) => LW.holder(L);
    const roomOf = (id) => { const ok = (x) => x && x.type === "adjust" && x.adj && x.adj.kind === "lights" && x.adj.params && x.adj.params.box && x.adj.params.camfit; return S.layers.find((x) => ok(x) && (id == null || String(x.id) === String(id))) || S.layers.find(ok) || null; };
    const camOf = (P) => ({ fov: +P.camfit.fov, tilt: +P.camfit.tilt, hc: +P.camfit.hc });
    /** pclivewarp's draw: the lattice from the box, for the layer's picture box as it is now */
    const AR = new WeakMap();   // 3.284.0: each holder's picture proportions (h / w) as last drawn - place() keeps it off the openings with them
    /** 3.284.0 (B4): pushed off the 🚪 / 🪟 openings on its wall (pcopenings snapBox: its own size + 5 cm round them) */
    const offOpenings = (P, on, ar) => { const O = root.PCOpenings, ops = O ? O.list(P) : []; if (!ops.length) return on; const wm = Math.max(0.01, +on.w || 1); return O.snapBox(P.box, ops, on, wm / 2, wm * ar / 2); };
    LW.fit = (L, h, box) => {
      const on0 = h && h.boxOn, R = on0 && roomOf(on0.src); if (!R || !box) return;
      const P = R.adj.params, ar = box.h / Math.max(1, box.w), on = offOpenings(P, on0, ar); AR.set(h, ar);
      const pts = lattice(P.box, camOf(P), S.w, S.h, on, box); if (!pts) return;
      h.mesh = { P: LW.toRel(pts, box), G: JSON.parse(JSON.stringify(G4)) };
    };
    /** the box changed: every layer on it drawn again */
    function refresh() {
      let n = 0; for (const L of S.layers) { const h = holder(L); if (h && h.boxOn) { try { D.rasterize(L); n++; } catch (e) { /* drawn next time */ } } }
      if (n && E.renderSoon) E.renderSoon(); return n;
    }
    /** put a text / shape layer on a face (null = off it), one undo step */
    function place(A, on) {
      E.setLayer(A, on ? "📦 on the room box" : "📦 off the room box", (x) => {
        const h = holder(x); if (!h) return;
        if (!on) { delete h.boxOn; delete h.mesh; return; }
        h.boxOn = Object.assign({ u: 0.5, v: 0.5, off: 0.01, w: 1 }, h.boxOn, on);
        const R = roomOf(h.boxOn.src); if (R) { const s2 = offOpenings(R.adj.params, h.boxOn, AR.get(h) || 0.3); if (s2 !== h.boxOn) h.boxOn = Object.assign({}, h.boxOn, { u: s2.u, v: s2.v }); }   // 3.284.0 (B4): not on a door / window
        if (!h.mesh) h.mesh = { P: LW.rest(G4), G: JSON.parse(JSON.stringify(G4)) };   // a lattice now (pclivewarp draws it) - fitted to the box at the redraw
      });
      if (LW.dirty) LW.dirty(A); D.rasterize(A); if (E.renderSoon) E.renderSoon(); if (E.refresh) E.refresh();
    }
    const NM = { floor: "⬇ floor", ceiling: "⬆ ceiling", back: "▮ back wall", left: "◧ left wall", right: "◨ right wall" };
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      const h = holder(A); if (!h) return;
      const R = roomOf(h.boxOn && h.boxOn.src); if (!R && !h.boxOn) return;
      const on = h.boxOn || null, faces = R ? (R.adj.params.grids || []).map((g) => g.face).filter(Boolean) : [], pct = (v) => Math.round((+v || 0) * 1000) / 10;
      const num = (k, label, v, step, tip) => `<label title="${tip}" style="display:inline-flex;align-items:center;gap:3px;margin:2px 4px 2px 0">${label} <input type="number" data-pbl="${k}" step="${step}" value="${v}" style="width:54px"></label>`;
      const row = doc.createElement("div"); row.id = "ppBoxOn"; row.style.marginTop = "8px";
      row.innerHTML = `<div><b>📦 On the room box</b> <span style="color:var(--pc-dim)">- laid on a face of the 💡 Lighting layer's box, in its perspective (it stays ${A.type === "text" ? "text you can type into" : "a shape"}; it moves with the box)</span></div>`
        + `<div style="display:flex;flex-wrap:wrap;align-items:center"><label style="margin-right:6px">On <select data-pbl="face"><option value="">—</option>${faces.map((f) => `<option value="${f}"${on && on.face === f ? " selected" : ""}>${NM[f] || f}</option>`).join("")}</select></label>`
        + (on ? num("u", "Across %", pct(on.u), 1, "Where its middle is across the face (0 = its left end, 100 = its right end)") + num("v", on.face === "floor" || on.face === "ceiling" ? "Away %" : "Up %", pct(on.v), 1, "Where its middle is along the face: up a wall (0 = the floor, 100 = the ceiling), away on the floor / ceiling (0 = the front, 100 = the back wall)")
          + num("w", "Width m", Math.round(on.w * 100) / 100, 0.05, "How wide it is on the face (m) - its height follows its own proportions") + num("off", "Off m", on.off, 0.01, "How far it stands off the face into the room (m)") : "")
        + `</div>`;
      box.appendChild(row);
      row.querySelectorAll("[data-pbl]").forEach((el) => {
        const k = el.dataset.pbl; el.onkeydown = (ev) => ev.stopPropagation();
        el.onchange = () => {
          if (k === "face") { if (!el.value) return place(A, null); const r = roomOf(); if (!r) return; const fs = faceSize(r.adj.params.box, el.value); return place(A, { face: el.value, src: r.id, w: on && on.w ? on.w : Math.round(fs[0] * 0.4 * 100) / 100, u: el.value === "left" || el.value === "right" ? 0.75 : 0.5, v: el.value === "floor" || el.value === "ceiling" ? 0.75 : 0.5 }); }   // a new face: its middle (the back part of a floor / ceiling - the front part runs behind you)
          const v = +el.value; if (!Number.isFinite(v) || !on) return;
          place(A, { [k]: k === "u" || k === "v" ? Math.max(0, Math.min(100, v)) / 100 : k === "w" ? Math.max(0.02, v) : Math.max(0, v) });
        };
      });
    }]);
    E.boxLayers = { refresh, place, roomOf };
  }
  api.install = install;
  root.PCBoxLayers = api;
})(typeof window !== "undefined" ? window : globalThis);
