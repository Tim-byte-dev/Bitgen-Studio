/* bitGen Studio — 3.125.0: GLOBAL EDIT (Illustrator's Start Global Edit), Illustrator gap Round F item 2.
 *
 * Pick a shape, Edit ▸ 🌐 Global Edit: every SIMILAR shape is found (the same kind, size and outline - wherever it is,
 * whatever its colour; ☑ Same look too = only those that also have the same fill / outline / appearance) and marked with
 * magenta corners. Then an edit to any one of them goes to all of them: its outline (nodes, corners, a resize, a turn) and
 * the look settings it changed (fill, outline, gradient, appearance stack) - a colour you did not touch stays. Each keeps
 * its own place: moving one moves only that one (they keep their centres). Pick any of them to carry on from that one;
 * Esc, ✓ Done or picking something else ends it. The others' change is part of the same undo step as the edit.
 *
 * Pure (Node-testable): geomOf, lookOf, similar, sigOf, placeLike, applyChange. */
(function (root) {
  "use strict";
  const PP = () => root.PCPath || null;
  const POS = ["x", "y", "_bb"];
  const LOOK = ["fill", "fillOn", "stroke", "strokeW", "strokeOn", "dash", "grad", "gradient", "fillGrad", "strokeGrad", "appear", "opacity", "cap", "join", "arrows", "profile", "varw", "mesh"];
  const r2 = (v) => Math.round(v * 100) / 100;
  const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
  /** the shape's outline, where it is left out: kind, size, turn, the kind's own numbers, a path's nodes from its box's corner */
  function geomOf(s) {
    if (!s) return null;
    if (s.kind === "path" && Array.isArray(s._bb) && PP() && (s._bb[0] !== s.x || s._bb[1] !== s.y || s._bb[2] !== s.w || s._bb[3] !== s.h)) s = PP().fitShape(clone(s));   // moved / resized, nodes not caught up yet
    const g = {};
    for (const k of Object.keys(s)) if (!POS.includes(k) && !LOOK.includes(k) && k !== "path" && typeof s[k] !== "object") g[k] = typeof s[k] === "number" ? r2(s[k]) : s[k];
    if (s.kind === "path" && s.path && Array.isArray(s.path.subs)) {
      const bx = s.x || 0, by = s.y || 0;
      g.subs = s.path.subs.map((sub) => ({ c: !!sub.closed, op: sub.op || "add", p: (sub.pts || []).map((a) => [a.x - bx, a.y - by, a.ix - bx, a.iy - by, a.ox - bx, a.oy - by].map(r2)) }));
    }
    return g;
  }
  /** the shape's look (what Same look too compares) */
  function lookOf(s) { const o = {}; if (s) for (const k of LOOK) if (s[k] !== undefined) o[k] = s[k]; return o; }
  /** are a and b (shapes) the same outline within tol px (and the same look when `look`)? */
  function similar(a, b, tol, look) {
    const A = geomOf(a), B = geomOf(b); if (!A || !B) return false;
    tol = tol == null ? 0.5 : tol;
    const keys = new Set(Object.keys(A).concat(Object.keys(B)));
    for (const k of keys) {
      if (k === "subs") continue;
      const x = A[k], y = B[k];
      if (typeof x === "number" && typeof y === "number") { if (Math.abs(x - y) > (k === "w" || k === "h" ? tol : 1e-6 + (k === "rot" || k === "angle" ? 0.5 : 0))) return false; }
      else if (x !== y) return false;
    }
    if (A.subs || B.subs) {
      if (!A.subs || !B.subs || A.subs.length !== B.subs.length) return false;
      for (let i = 0; i < A.subs.length; i++) {
        const p = A.subs[i], q = B.subs[i];
        if (p.c !== q.c || p.op !== q.op || p.p.length !== q.p.length) return false;
        for (let j = 0; j < p.p.length; j++) for (let k = 0; k < 6; k++) if (Math.abs(p.p[j][k] - q.p[j][k]) > tol) return false;
      }
    }
    return !look || JSON.stringify(lookOf(a)) === JSON.stringify(lookOf(b));
  }
  /** what a change to the edited shape is compared by (where it is does not count) */
  const sigOf = (s) => JSON.stringify([geomOf(s), lookOf(s)]);
  /** the edited shape `m`, put where `o` (a member's shape) is - centre on centre - as a new shape for that member */
  function placeLike(m, o) {
    const t = clone(m), isPath = t.kind === "path" && t.path && PP();
    if (isPath && !Array.isArray(t._bb)) PP().syncShape(t);                   // its box from its nodes first
    const dx = ((o.x || 0) + (o.w || 0) / 2) - ((t.x || 0) + (t.w || 0) / 2), dy = ((o.y || 0) + (o.h || 0) / 2) - ((t.y || 0) + (t.h || 0) / 2);
    t.x = (t.x || 0) + dx; t.y = (t.y || 0) + dy;
    if (isPath) PP().fitShape(t);                                              // the nodes follow the box (pcpath.js)
    return t;
  }
  /** what the edit did (`before` -> `after`, the edited shape) done to another shape `o`: the outline if it changed (each
   *  keeps its place), and only the look settings that changed (R2's rounder corners don't bring R2's blue to an orange one) */
  function applyChange(before, after, o) {
    const geo = JSON.stringify(geomOf(before)) !== JSON.stringify(geomOf(after));
    let t;
    if (geo) { t = placeLike(after, o); for (const k of LOOK) { if (o[k] === undefined) delete t[k]; else t[k] = clone(o[k]); } }
    else t = clone(o);
    for (const k of LOOK) {
      if (JSON.stringify(before ? before[k] : undefined) === JSON.stringify(after[k])) continue;
      if (after[k] === undefined) delete t[k]; else t[k] = clone(after[k]);
    }
    return t;
  }
  const pure = { geomOf, lookOf, similar, sigOf, placeLike, applyChange, LOOK };

  function install(E) {
    const S = E.S, D = E.D, say = E.say || (() => {}), store = E.store, doc = E.doc || root.document;
    if (!E.ui || !E.ui.addCmd || !D || !D.render || !E.stage) return;
    const opt = Object.assign({ look: false }, store.get("globaledit", {}) || {});
    let ge = null, bar = null, applying = false, panelT = 0;   // ge = {ids: Set, master: id, sig}
    const byId = (id) => S.layers.find((L) => L.id === id);
    const usable = (L) => !!L && L.type === "shape" && !!L.shape && !L.frame && !L.lpaint && !L.vblend && !(L.locks && L.locks.all);
    function members() { return ge ? S.layers.filter((L) => ge.ids.has(L.id)) : []; }
    function start() {
      const M = E.layer();
      if (!usable(M)) return say("🌐 Global Edit: pick a shape first (a vector shape layer)");
      const ids = new Set(S.layers.filter((L) => usable(L) && similar(M.shape, L.shape, 0.5, opt.look)).map((L) => L.id));
      ids.add(M.id);
      if (ids.size < 2) { ge = null; showBar(); E.drawOverlay(); return say(`🌐 Global Edit: no other shape like ${M.name || "this one"}${opt.look ? " with the same look" : ""}`); }
      ge = { ids, master: M.id, sig: sigOf(M.shape), prev: clone(M.shape), redoLen: S.redo.length };
      say(`🌐 Global Edit: ${ids.size} shapes like ${M.name || "this one"} - an edit to one goes to all (they keep their places; Esc ends)`);
      showBar(); E.drawOverlay();
    }
    function stop(why) { if (!ge) return; ge = null; showBar(); E.drawOverlay(); if (why) say(why); }
    /** the edited one changed: the others take its outline and look, each where it is (true = something changed) */
    function spread() {
      const M = byId(ge.master); if (!M || !M.shape) { stop("🌐 Global Edit ended - the shape is gone"); return false; }
      const sig = sigOf(M.shape); if (sig === ge.sig) return false;
      const before = ge.prev; ge.sig = sig; ge.prev = clone(M.shape); applying = true;
      try {
        for (const L of members()) {
          if (L === M || !L.shape) continue;
          L.shape = before ? applyChange(before, M.shape, L.shape) : placeLike(M.shape, L.shape);
          D.rasterize(L);
        }
      } finally { applying = false; }
      clearTimeout(panelT); panelT = root.setTimeout(() => { if (E.renderLayersPanel) E.renderLayersPanel(); }, 250);
      return true;
    }
    /** after an undo / redo every shape is as it was then - nothing to spread, only what counts as 'changed' */
    function resync() {
      for (const id of [...ge.ids]) if (!byId(id)) ge.ids.delete(id);
      const M = byId(ge.master); if (M && M.shape) { ge.sig = sigOf(M.shape); ge.prev = clone(M.shape); }
      ge.redoLen = S.redo.length;
    }
    const prevRender = D.render;
    D.render = function (d, env) {
      if (ge && !applying && env && env.screen && d && d.layers === S.layers) {
        if (S.redo.length !== ge.redoLen) resync();                       // an undo / redo (the History panel too) - each shape back as it was
        for (const id of [...ge.ids]) if (!byId(id)) ge.ids.delete(id);
        const A = E.layer();
        if (A && ge.ids.has(A.id) && A.id !== ge.master) { spread(); if (ge) { ge.master = A.id; ge.sig = sigOf(A.shape); ge.prev = clone(A.shape); } }   // carry on from the one picked now
        else if (A && !ge.ids.has(A.id)) { root.setTimeout(() => stop("🌐 Global Edit ended - something else was picked"), 0); }
        if (ge && ge.ids.size < 2) root.setTimeout(() => stop("🌐 Global Edit ended - one shape left"), 0);
        else if (ge) spread();
      }
      return prevRender.apply(this, arguments);
    };
    // the others' change goes into the SAME undo step as the edit (undo gives each one back its own earlier outline and look)
    const prevPush = E.onPush;
    E.onPush = function (e) {
      if (prevPush) { try { prevPush.apply(this, arguments); } catch (er) { /* theirs */ } }
      if (!ge || applying || !e) return;
      ge.redoLen = S.redo.length;
      if (spread() && ge) { if (e.t === "struct" && E.snapStruct) e.after = E.snapStruct(); else if (e.t === "doc" && E.snapDoc) e.after = E.snapDoc(); }
    };
    // the members: magenta corners (the edited one: solid)
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (!ge) return;
      const z = px || 1 / Math.max(0.05, S.zoom || 1);
      g.save(); g.strokeStyle = "#ff2fa8"; g.lineWidth = 1.5 * z;
      for (const L of members()) {
        const b = E.dockers && E.dockers.boxOf ? E.dockers.boxOf(L) : null; if (!b || !(b.w > 0)) continue;
        const k = Math.min(10 * z, b.w / 3, b.h / 3), x0 = b.x - 2 * z, y0 = b.y - 2 * z, x1 = b.x + b.w + 2 * z, y1 = b.y + b.h + 2 * z;
        g.setLineDash(L.id === ge.master ? [] : [3 * z, 2 * z]);
        g.beginPath();
        for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(cx + sx * k, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * k); }
        g.stroke();
      }
      g.restore();
    });
    const host = E.host || E.stage.parentNode || E.stage;
    host.addEventListener("keydown", (e) => {
      if (!ge || e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey || S.drag) return;
      const t = e.target, tag = (t && t.tagName) || "";
      if ((/INPUT|TEXTAREA|SELECT/.test(tag) && t.type !== "range") || (t && t.isContentEditable)) return;
      e.preventDefault(); e.stopImmediatePropagation(); stop("🌐 Global Edit ended");
    }, true);
    function showBar() {
      if (!ge) { if (bar) bar.style.display = "none"; return; }
      if (!bar) {
        bar = doc.createElement("div"); bar.id = "pcGeBar"; bar.className = "pcgebar";
        if (!doc.getElementById("pcGeCss")) {
          const st = doc.createElement("style"); st.id = "pcGeCss";
          st.textContent = ".kx .pcgebar{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:31;display:flex;gap:8px;align-items:center;padding:4px 8px;border:1px solid #ff2fa8;border-radius:6px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,.35);white-space:nowrap}.kx .pcgebar button{padding:2px 8px}.kx .pcgebar label{display:flex;gap:4px;align-items:center}";
          doc.head.appendChild(st);
        }
        E.stage.appendChild(bar);
        bar.onpointerdown = (e) => e.stopPropagation();
        bar.ondblclick = (e) => e.stopPropagation();
      }
      bar.innerHTML = `<span>🌐 Global Edit: <b>${ge.ids.size}</b> shapes</span><label title="Only the shapes that also have the same fill, outline and appearance"><input type="checkbox" id="pcGeLook"${opt.look ? " checked" : ""}> Same look too</label><button type="button" id="pcGeDone" title="End Global Edit (Esc)">✓ Done</button>`;
      bar.style.display = "";
      bar.querySelector("#pcGeLook").onchange = (e) => { opt.look = !!e.target.checked; store.set("globaledit", opt); const id = ge && ge.master; if (id != null) { const i = S.layers.findIndex((L) => L.id === id); if (i >= 0 && i !== S.active) E.setActive(i); } start(); };
      bar.querySelector("#pcGeDone").onclick = (e) => { e.stopPropagation(); stop("🌐 Global Edit ended"); };
    }
    E.ui.addCmd("edit.globaledit", "🌐 Global Edit", "", () => (ge ? stop("🌐 Global Edit ended") : start()), { checked: () => !!ge, enabled: () => !!ge || usable(E.layer()) }, ["Edit", "edit.recolor"]);
    E.globalEdit = { start, stop, on: () => !!ge, members: () => members().map((L) => L.id), master: () => (ge ? ge.master : null), opt };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCGlobalEdit = api;
})(typeof window !== "undefined" ? window : globalThis);
