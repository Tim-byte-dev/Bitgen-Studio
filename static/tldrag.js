/* bitGen Studio — static/tldrag.js (3.524.0): THE TIMELINE'S CLIPS IN THE HAND - moved, trimmed, put on another layer; window.H3TlDrag.
 *
 * Tim (23 Dec 2026): "do an audit of timeline". Measured with the mouse: a clip dragged by its pictures went nowhere (the browser dragged the
 * picture), a clip landed on tenths of a second (between two frames - gaps and overlaps of a few hundredths at the cuts), trimming the left
 * edge moved the clip back to where it had started, Esc did not let go, nothing scrolled at the edge, clips did not meet, and a clip could
 * not be put on another layer.
 *   begin(e, o)     one drag: o = {move(ds, ev), drop(ds, ev), cancel()} - ds = seconds from where it began (the scrolling counted in). It
 *                   starts after 3 px, Esc / a lost pointer puts it back, near the left / right edge the timeline scrolls along
 *   points(tl, skip, extra)   where clips begin and end on every layer (+ 0, the marker, ▼ …) -> [seconds]      (pure)
 *   meet(ts, pts, tol)  the nearest point one of the times ts can meet -> {d, at} | null                       (pure)
 *   frame(t, fps)   the nearest frame                                                                          (pure)
 *   place(tl, from, to, c, start)  the clip on another layer of its kind -> "" or why not                      (pure)
 *   free(clips, a, b, len)  nothing of the layer lies in a..b                                                  (pure)
 * The page (static/index.html dragClip / trimHandles / imgHandles) and ext/timelinedock/tlclipkeys.js use it. Alt = free (no meeting). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory({});
  else root.H3TlDrag = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  var EPS = 1e-6;
  function frame(t, fps) { return Math.round(Math.round(Math.max(0, +t || 0) * fps) / fps * 1e6) / 1e6; }
  function lenOf(c, kind) {
    if (kind === "image") return Math.max(0, +(c.len != null ? c.len : c.dur != null ? c.dur : 3));
    if (root.H3ClipFx && c.fx && H3ClipFx.retimed(c.fx)) return Math.max(0, H3ClipFx.clipLen(Object.assign({}, c, { out: c.out != null ? c.out : c.dur })) || 0);
    return Math.max(0, (c.out != null ? +c.out : +c.dur || 5) - (+c.in || 0));
  }
  function points(tl, skip, extra) {
    var s = { 0: 1 }, put = function (t) { if (Number.isFinite(t) && t >= 0) s[Math.round(t * 1e4) / 1e4] = 1; };
    var each = function (list, kind) { (list || []).forEach(function (c) { if (c === skip) return; put(+c.start || 0); put((+c.start || 0) + lenOf(c, kind)); }); };
    each(tl.video, "video");
    [["vlayers", "video"], ["audio", "audio"], ["images", "image"]].forEach(function (k) { (tl[k[0]] || []).forEach(function (L) { each(L.clips, k[1]); }); });
    (tl.seqMarkers || []).forEach(function (m) { put(+m.t); });
    if (tl.sel) { put(tl.sel.a); put(tl.sel.b); }
    (extra || []).forEach(put);
    return Object.keys(s).map(Number).sort(function (a, b) { return a - b; });
  }
  function meet(ts, pts, tol) {
    var best = null;
    ts.forEach(function (t) { pts.forEach(function (p) { var d = p - t; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d) - 1e-9)) best = { d: d, at: p }; }); });
    return best;
  }
  function free(clips, a, b, kind, skip) { return !(clips || []).some(function (c) { var s = +c.start || 0; return c !== skip && s < b - EPS && s + lenOf(c, kind) > a + EPS; }); }
  var kindOf = function (lk) { return lk === "v1" || /^vl:/.test(lk) ? "video" : /^a:/.test(lk) ? "audio" : "image"; };
  function layer(tl, lk) {
    if (lk === "v1") return { clips: tl.video };
    var m = /^(vl|a|i):(\d+)$/.exec(lk || ""); return m ? (tl[m[1] === "vl" ? "vlayers" : m[1] === "a" ? "audio" : "images"] || [])[+m[2]] || null : null;
  }
  /** things a file of frames is not: they are drawn on a layer of their own and cannot be the base track */
  function onlyLayer(c) { return !!(c.m3d || c.nul || c.gen || c.shape || c.particles || c.lottie || c.parent || c.d3); }
  function place(tl, from, to, c, start) {
    if (from === to) return "it is on that layer";
    if (kindOf(from) !== kindOf(to)) return kindOf(from) === "audio" ? "a sound goes on a sound layer" : kindOf(from) === "image" ? "a picture or text goes on a picture layer" : "a video goes on V1 or a video layer";
    var A = layer(tl, from), B = layer(tl, to); if (!A || !B) return "that layer is not there";
    if (to === "v1" && onlyLayer(c)) return "that clip needs a layer of its own (V1 is the base picture)";
    if (B.path || B.karaoke || A.karaoke) return "that layer is made by its own tool";
    var i = A.clips.indexOf(c); if (i < 0) return "that clip is gone";
    A.clips.splice(i, 1); c.start = start; B.clips.push(c); B.clips.sort(function (x, y) { return (+x.start || 0) - (+y.start || 0); });
    return "";
  }
  var api = { frame: frame, lenOf: lenOf, points: points, meet: meet, free: free, kindOf: kindOf, layer: layer, onlyLayer: onlyLayer, place: place };
  if (!root.document) return api;

  /* ---------------- live */
  var doc = root.document, now = null;
  function css() {
    if (doc.getElementById("tldragCss")) return;
    var s = doc.createElement("style"); s.id = "tldragCss";
    s.textContent = "#tlinner .clip img{-webkit-user-drag:none;user-select:none}#tlmeet{position:absolute;top:0;bottom:0;width:0;border-left:1px dashed var(--tiger,#f59e2c);z-index:6;pointer-events:none}"
      + "#tlinner .tltrack.tldropto{outline:1px solid var(--tiger,#f59e2c);outline-offset:-1px}#tlinner .tltrack.tldropno{outline:1px dashed var(--bad,#d66);outline-offset:-1px}";
    doc.head.appendChild(s);
    // a picture inside a clip is the clip: the browser's own picture drag ended the timeline's
    doc.addEventListener("dragstart", function (e) { if (e.target && e.target.closest && e.target.closest("#tlinner .clip")) e.preventDefault(); }, true);
  }
  function line(t) {
    var inner = doc.getElementById("tlinner"), l = doc.getElementById("tlmeet");
    if (t == null || !inner) { if (l) l.remove(); return; }
    if (!l) { l = doc.createElement("div"); l.id = "tlmeet"; }
    if (l.parentNode !== inner) inner.appendChild(l);
    l.style.left = (LABW + t * PXS) + "px";
  }
  function begin(e, o) {
    if (e.button !== 0 || now) return false;
    css();
    var sc = doc.getElementById("tlscroll"), x0 = e.clientX, s0 = sc ? sc.scrollLeft : 0, on = false, last = e, raf = 0, id = e.pointerId;
    var ds = function (ev) { return (ev.clientX - x0 + (sc ? sc.scrollLeft - s0 : 0)) / PXS; };
    var edge = function () {                                            // near an edge the timeline comes along
      raf = 0; if (!on || !sc) return;
      var r = sc.getBoundingClientRect(), l = r.left + LABW, v = last.clientX > r.right - 28 ? last.clientX - (r.right - 28) : last.clientX < l + 28 && sc.scrollLeft > 0 ? last.clientX - (l + 28) : 0;
      if (v) { var b = sc.scrollLeft; sc.scrollLeft += Math.max(-24, Math.min(24, v * 0.5)); if (sc.scrollLeft !== b) o.move(ds(last), last); raf = root.requestAnimationFrame(edge); }
    };
    var mv = function (ev) {
      if (ev.pointerId !== id) return;
      last = ev; if (!on && Math.abs(ev.clientX - x0) < 3 && Math.abs(ev.clientY - e.clientY) < 5) return;
      on = true; o.move(ds(ev), ev); if (!raf) raf = root.requestAnimationFrame(edge);
    };
    var end = function () {
      root.removeEventListener("pointermove", mv, true); root.removeEventListener("pointerup", up, true); root.removeEventListener("pointercancel", lost, true); root.removeEventListener("keydown", key, true); root.removeEventListener("blur", lost, true);
      if (raf) root.cancelAnimationFrame(raf); raf = 0; now = null; line(null);
    };
    var up = function (ev) { if (ev.pointerId !== id) return; end(); if (on) { swallow(); o.drop(ds(ev), ev); } };
    var lost = function (ev) { if (ev && ev.type === "blur" && ev.target !== root) return; end(); if (on) o.cancel(); };
    var key = function (ev) { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); lost(); } };
    root.addEventListener("pointermove", mv, true); root.addEventListener("pointerup", up, true); root.addEventListener("pointercancel", lost, true); root.addEventListener("keydown", key, true); root.addEventListener("blur", lost, true);
    now = { cancel: lost };
    return true;
  }
  /** the click the browser sends after a drag is not a click on the clip */
  function swallow() {
    var f = function (ev) { root.removeEventListener("click", f, true); if (ev.target.closest && ev.target.closest("#tlinner")) { ev.stopPropagation(); ev.preventDefault(); } };
    root.addEventListener("click", f, true); setTimeout(function () { root.removeEventListener("click", f, true); }, 0);
  }
  /** t (or one of ts moved along) on a frame, or meeting a clip's end within 8 px (Alt: only the frame) -> the shift to add */
  function settle(ts, tl, skip, ev) {
    var fps = TLFPS, m = ev && ev.altKey ? null : meet(ts, points(tl, skip, typeof playhead === "number" ? [playhead] : []), 8 / PXS);
    line(m ? m.at : null);
    return m ? m.d : frame(ts[0], fps) - ts[0];
  }
  css();
  return Object.assign(api, { begin: begin, settle: settle, line: line, busy: function () { return !!now; } });
});
