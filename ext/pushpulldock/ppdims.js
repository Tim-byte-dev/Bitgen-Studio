/* bitGen Studio — ext/pushpulldock/ppdims.js (3.217.0): SPACE AFTER A MOVE = ITS DIMENSIONS, editable (L2 of
 * claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md) (window.PPDims / require()).
 *
 * Tim (5 Dec, verbatim): "if user presses spacebar after a move show the dimensions and allow user to change dimensions".
 *   Right after a ✥ Move or a ⟳ Rotate (nothing changed since, the tool still on), SPACE opens a small box at the moved part: X / Y /
 *   Z and Distance (a move) or Angle (a turn), each editable - Enter = the move done again with that value instead (the step
 *   before it taken back: still ONE undo step); the Measurements box types into it too (x,y,z, a distance, or degrees). Esc or a
 *   click elsewhere closes it; Space again = ➤ Select (as before). Works for drawn geometry (pptools) and a solid's picked
 *   face / edge / corner (its ✥ Move corners step - ppmoveparts).
 * pptools keeps the last move (T.last() / T.redoLast({t} | {deg})); this file draws the box and reads it.
 *
 * Pure (Node: scripts/test-pp321700.js): vecFrom (the edited field -> the new vector), fmtFields.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  /** the move's new vector when field k ("x" | "y" | "z" | "d") is set to v (metres) */
  function vecFrom(t, k, v) {
    const o = t.slice();
    if (k === "d") { const L = len(t); if (!(L > 1e-12)) return null; return o.map((x) => (x / L) * v); }
    const i = { x: 0, y: 1, z: 2 }[k]; if (i == null) return null; o[i] = v; return o;
  }
  /** the fields shown: a move = x / y / z / d (metres), a turn = a (degrees) */
  function fmtFields(L) { return L.kind === "rotate" ? { a: +(+L.deg).toFixed(4) } : { x: L.t[0], y: L.t[1], z: L.t[2], d: len(L.t) }; }
  /** a Measurements-box text -> {t} | {deg} | null (3 numbers = a vector, 1 = the distance along the move / the angle) */
  function fromText(L, P, text) {
    if (L.kind === "rotate") { const deg = parseFloat(String(text).replace(/[^\d.+-]/g, "")); return Number.isFinite(deg) ? { deg } : null; }
    if (!P || !P.vals || !P.vals.length) return null;
    if (P.vals.length >= 3) return { t: [P.vals[0], P.vals[1], P.vals[2]] };
    const t = vecFrom(L.t, "d", P.vals[0]); return t ? { t } : null;
  }
  const pure = { vecFrom, fmtFields, fromText };
  const doc = root.document;
  if (isNode || !doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; root.PPDims = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), G = () => root.PPGeo;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const U = { box: null, L: null };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function css() {
    if (doc.getElementById("ppDimsCss")) return;
    const s = el("style"); s.id = "ppDimsCss";
    s.textContent = "#ppDims{position:absolute;z-index:9;background:var(--panel,#1f1c17);border:1px solid var(--tiger,#f59e2c);border-radius:6px;padding:5px 7px;font-size:11px;box-shadow:0 6px 20px #0009;min-width:150px}"
      + "#ppDims .h{color:var(--tiger,#f59e2c);font-weight:600;margin-bottom:3px}#ppDims label{display:flex;gap:6px;align-items:center;margin:2px 0}#ppDims label span{width:58px;opacity:.8}#ppDims input{width:90px;font-size:11px}";
    doc.head.appendChild(s);
  }
  const isOpen = () => !!(U.box && U.box.isConnected);
  function close() { if (U.box) U.box.remove(); U.box = null; U.L = null; }
  /** the box near the moved part (its middle on screen) */
  function open() {
    const st = ST(), T = st && st.T, L = T && T.last ? T.last() : null; if (!L || !st.V) return false;
    css(); close(); U.L = L;
    const v = doc.getElementById("ppView"); if (!v) return false;
    const b = el("div"); b.id = "ppDims"; U.box = b;
    ["pointerdown", "pointerup", "click", "dblclick", "wheel", "contextmenu"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation()));
    b.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== "Escape") e.stopPropagation(); });
    fill();
    v.appendChild(b); place();
    // not focused: the keys stay the Sketcher's (a number typed goes to the Measurements box - into this box; G, M … as ever)
    say((L.kind === "rotate" ? "⟳" : "✥") + " the last " + (L.kind === "rotate" ? "turn" : "move") + "'s dimensions - type a value (Measurements box) or change one here + Enter: it is done again with it, one step · Esc closes · Space = Select");
    try { if (root.H3TestEvent) root.H3TestEvent("pp_dims", L.kind); } catch (e) { /* fine */ }
    return true;
  }
  /** beside the moved part (clear of it: 60 px right of its middle, above it), inside the view */
  function place() {
    const st = ST(), b = U.box, L = U.L, v = doc.getElementById("ppView"); if (!st || !st.V || !b || !L || !v) return;
    const r = st.V.canvas.getBoundingClientRect(), vr = v.getBoundingClientRect(), s = L.at ? st.V.screen(L.at) : [r.width / 2, r.height / 2, 0];
    b.style.left = Math.max(4, Math.min(vr.width - 170, r.left - vr.left + s[0] + 60)) + "px"; b.style.top = Math.max(4, Math.min(vr.height - 170, r.top - vr.top + s[1] - 150)) + "px";
  }
  function fill() {
    const b = U.box, L = U.L; if (!b || !L) return;
    b.textContent = "";
    b.appendChild(el("div", "h", L.kind === "rotate" ? "⟳ The turn" : "✥ The move"));
    const F = fmtFields(L), row = (k, label, val) => {
      const r = el("label"), i = el("input"); i.type = "text"; i.dataset.k = k; i.value = k === "a" ? String(val) : G().fmtLen(val);
      i.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); set(k, i.value); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
      r.appendChild(el("span", "", label)); r.appendChild(i); b.appendChild(r);
    };
    if (L.kind === "rotate") row("a", "Angle (°)", F.a);
    else { row("x", "X (red)", F.x); row("y", "Y (green)", F.y); row("z", "Z (blue)", F.z); row("d", "Distance", F.d); }
  }
  /** a field set (text as typed) -> the move / turn done again */
  function set(k, text) {
    const L = U.L, st = ST(); if (!L || !st || !st.T) return false;
    let o = null;
    if (k === "a") { const deg = parseFloat(String(text).replace(/[^\d.+-]/g, "")); if (Number.isFinite(deg)) o = { deg }; }
    else { const v = G().parseVcb(String(text).replace(/\s+/g, "")); if (v && v.vals.length && Number.isFinite(v.vals[0])) { const t = vecFrom(L.t, k, v.vals[0]); if (t) o = { t }; } }
    if (!o) { say("✥ type a length (1.5, 150cm, 1500mm …)" + (L.kind === "rotate" ? " - or degrees" : "")); return false; }
    return redo(o);
  }
  function redo(o) {
    const st = ST(), had = !!(U.box && U.box.contains(doc.activeElement)) && doc.activeElement.dataset.k; U.busy = true; let r0; try { r0 = st.T.redoLast(o); } catch (e) { r0 = false; }
    const pr = Promise.resolve(r0);
    return pr.then((ok) => { U.busy = false; if (!ok) { say("✥ that move cannot be changed any more - something changed since"); close(); return false; } U.L = st.T.last(); if (U.L) { fill(); place(); } else close(); const i = had && U.box ? U.box.querySelector('input[data-k="' + had + '"]') : null; if (i) i.focus(); return true; });   // the field typed in keeps the focus
  }
  /** the Measurements box while the box is open */
  function vcb(text) { const L = U.L; if (!L) return false; const o = fromText(L, G().parseVcb(String(text).replace(/\s+/g, "")), text); if (!o) return false; redo(o); return true; }
  // closed by a click elsewhere, or when the model changed under it
  doc.addEventListener("pointerdown", (e) => { if (isOpen() && !U.box.contains(e.target)) close(); }, true);
  root.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    { const st = ST(), T = st && st.T; if (!T || !T.last || !T.last() || !/^(move|rotate)$/.test(T.name())) { close(); return; } }   // stale (something else happened): Esc etc. are the Sketcher's again
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (e.key === " " && !(e.target && e.target.tagName === "INPUT")) { e.preventDefault(); e.stopImmediatePropagation(); close(); const st = ST(); if (st && st.T) st.T.use("select"); }
  }, true);
  // closed by itself when the move is no longer the last change (anything else done - a group made, another model) or the tool changed
  function watch() {
    const st = ST(); if (!st || !st.V || !st.V.hooks) { root.setTimeout(watch, 500); return; }
    st.V.hooks.push(() => { if (!isOpen() || U.busy) return; const T = st.T, L = T && T.last ? T.last() : null; if (!L || !/^(move|rotate)$/.test(T.name())) close(); });
  }
  watch();
  root.PPDims = Object.assign({}, pure, { state: U, open, close, isOpen, set, vcb });
})(typeof window !== "undefined" ? window : globalThis);
