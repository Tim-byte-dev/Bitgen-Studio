/* bitGen Studio — static/tlrender.js (2.418.0): REAL-TIME PLAYBACK maths (Premiere's render bar + "Render In to Out"),
 * shared by the page (ext/timelinedock/tlrender.js ⚡), the server (lib/tlRender.js) and the unit tests
 * (window.H3TlRender / require).
 *
 * Tim: "continue with the next part please the gap is getting smaller - soon bitgen should be superior" (the last row:
 * "GPU real-time playback").
 *
 *   cuts(tl, lenOf)            -> the sorted moments where any picture layer's clip starts or ends (0 .. the end)
 *   stretches(tl, o)           -> [{a, b, cost, level: "ok" | "yellow" | "red", why: [..], fp}] - the timeline cut at
 *                                 every clip edge; cost = what the canvas must do per frame there (decodes, grades,
 *                                 effects, masks, keys, retimes it seeks frame by frame, 3D, adjustment layers); fp =
 *                                 a fingerprint of everything that decides that stretch's picture (a change there -
 *                                 and only there - makes it red / yellow again)
 *                                 3.605.0 (an audit, BG-A08): everything of the timeline counts but what is known to be sound or the session's own
 *                                 state (it was a list of what counts: the frame size, solo, a layer's blend, the output's colour were not on it, nor
 *                                 that a file had been made again under its name) - o.ver = {file name: its version} from the server
 *   files(tl)                  -> the names of the files its picture is made of
 *   status(st, rendered)       -> st with .rendered (its fp is in the render) - Premiere's GREEN
 *   at(list, t)                -> the stretch under t
 *   costOf(c, kind, L)         -> one clip's cost + why
 *   hash(s)                    -> FNV-1a 32-bit, 8 hex digits; fingerprints are two of them (16)
 * o = {lenOf(c, kind), fx (static/clipfx.js), yellow: 3, red: 6}
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.H3TlRender = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var YELLOW = 3, RED = 6;
  var HEAVY = ["blur", "sharpen", "glow", "grain", "vignette", "lens", "mirror", "warp", "stabilise"];

  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function hash(s) {
    var h = 0x811c9dc5;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  function fp2(s) { return hash(s) + hash("b" + s.length + ":" + s.slice(s.length >> 1) + s.slice(0, s.length >> 1)); }
  function FXof(o) {
    if (o && o.fx) return o.fx;
    if (typeof self !== "undefined" && self.H3ClipFx) return self.H3ClipFx;
    try { return require("./clipfx.js"); } catch (e) { return null; }
  }
  /** a clip's length on the timeline (retimed clips by their own maths) */
  function defaultLen(FX) {
    return function (c, kind) {
      if (kind === "img") return Math.max(0.04, num(c.len, 3));
      var i0 = num(c.in, 0), o0 = c.out != null ? num(c.out, 0) : num(c.dur, 0), L = Math.max(0, o0 - i0);
      if (FX && c.fx && FX.retimed && FX.retimed(c.fx)) { try { return FX.timelineLen(L, FX.normalize(c.fx)); } catch (e) { return L; } }
      return L;
    };
  }
  // what does not change the picture: the session's own state, the sound, the export's settings
  var NOT_TL = { video: 1, vlayers: 1, images: 1, audio: 1, v1: 1, playhead: 1, sel: 1, selLayer: 1, selClip: 1, marks: 1, markers: 1, seqMarkers: 1, guides: 1, ranges: 1, zoom: 1, scroll: 1, snap: 1, deliver: 1, deliverRange: 1, deliverHw: 1, c2pa: 1, previewRender: 1, previewUse: 1, playRes: 1, glComp: 1, mix: 1, master: 1, tc: 1, name: 1, saved: 1 };
  var NOT_L = { clips: 1, name: 1, volume: 1, muted: 1, mute: 1, pan: 1, dyn: 1, role: 1, locked: 1, lock: 1, h: 1, height: 1, collapsed: 1, visible: 1, solo: 1, eq: 1, sends: 1 };
  function without(o, not) { var r = {}; Object.keys(o || {}).sort().forEach(function (k) { if (!not[k] && k.charAt(0) !== "_" && o[k] !== undefined) r[k] = o[k]; }); return r; }
  var MEDIA = /^[^\/\\]+\.(mp4|m4v|mov|webm|mkv|avi|png|jpe?g|webp|gif|avif|bmp|tiff?|svg|cube|glb|gltf|json|exr|hdr)$/i;
  function filesOf(o, into, d) { if (o && typeof o === "object" && (d || 0) < 8) Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === "string") { var n = v.split(/[\/\\]/).pop().split("?")[0]; if (MEDIA.test(n)) into[n] = 1; } else filesOf(v, into, (d || 0) + 1); }); return into; }
  function files(tl) { var into = {}; layers(tl || {}).forEach(function (Ly) { Ly.clips.forEach(function (c) { filesOf(c, into, 0); }); filesOf(without(Ly.L, NOT_L), into, 0); }); return Object.keys(into); }
  function layers(tl) {
    var out = [];
    var solo = !!((tl.v1 || {}).solo || [].concat(tl.vlayers || [], tl.images || [], tl.audio || []).some(function (L) { return L && L.solo; }));
    var v1 = tl.v1 || {};
    out.push({ lk: "v1", kind: "v1", L: v1, clips: tl.video || [] });
    (tl.vlayers || []).forEach(function (L, i) { out.push({ lk: "vl:" + i, kind: "vl", L: L, clips: L.clips || [] }); });
    (tl.images || []).forEach(function (L, i) { out.push({ lk: "i:" + i, kind: "img", L: L, clips: L.clips || [] }); });
    return out.filter(function (x) { return x.L.visible !== false && (!solo || x.L.solo); });   // 3.605.0: solo, as the export does it
  }
  function cuts(tl, lenOf) {
    var s = { "0.0000": 1 };
    layers(tl || {}).forEach(function (Ly) {
      Ly.clips.forEach(function (c) {
        var a = num(c.start, 0), b = a + lenOf(c, Ly.kind);
        s[a.toFixed(4)] = 1; s[b.toFixed(4)] = 1;
      });
    });
    return Object.keys(s).map(Number).sort(function (x, y) { return x - y; });
  }
  function costOf(c, kind, L, FX) {
    var why = [], cost = 0;
    var add = function (n, w) { cost += n; why.push(w); };
    if (c.m3d) add(3, "3D");
    else if (c.adjust) add(2, "adjustment layer");
    else if (kind === "img") add(c.text && c.text.fx ? 0.5 : 0.2, c.text ? "text" : "picture");
    else add(kind === "v1" ? 0.6 : 1, "video");
    var fx = c.fx && FX && FX.normalize ? FX.normalize(c.fx) : (c.fx || null);
    if (fx) {
      if (FX && FX.graded && FX.graded(fx)) add(1, "grade");
      var v = fx.vfx || {};
      HEAVY.forEach(function (k) { if (v[k]) add(k === "stabilise" ? 0.5 : 1, k); });
      if (v.key) add(1, "key");
      if (v.crop) add(0.2, "crop");
      if (fx.mask) add(fx.mask.track ? 2 : 1.5, "mask");
      if (fx.reverse || fx.ramp) add(1.5, fx.reverse ? "reversed" : "ramp");
    }
    if (c.kf && c.kf.length) add(0.2, "keyframes");
    if (L && L.opacity != null && +L.opacity < 1) add(0.2, "layer opacity");
    return { cost: +cost.toFixed(2), why: why };
  }
  var DROP = ["thumb", "_sel", "sel"];
  function fpClip(c) {
    var o = {};
    Object.keys(c).sort().forEach(function (k) { if (DROP.indexOf(k) < 0 && k.charAt(0) !== "_") o[k] = c[k]; });
    return o;
  }
  function stretches(tl, o) {
    o = o || {};
    var FX = FXof(o), lenOf = o.lenOf || defaultLen(FX);
    var Y = num(o.yellow, YELLOW), R = num(o.red, RED);
    var T = tl || {}, Ls = layers(T), ct = cuts(T, lenOf), out = [];
    var G = without(T, NOT_TL); if (G.captions && G.captions.visible === false) G.captions = null;
    var mattes = []; (T.vlayers || []).concat(T.images || []).forEach(function (L, n) { if (L && (L.visible === false || L.solo === false) && L.matte) mattes.push([n, L]); });   // a hidden layer that cuts another one out
    var glob = JSON.stringify([G, Ls.map(function (x) { return x.lk; }), mattes]), ver = o.ver || null, vOf = function (c) { if (!ver) return 0; return Object.keys(filesOf(c, {}, 0)).sort().map(function (n) { return n + "@" + (ver[n] == null ? "?" : ver[n]); }); };
    // a transition (or a clip held under the next one) shows the neighbour too: it counts for the stretch that touches it
    var sides = function (Ly, c, a, b) { var out2 = [], tr = [Ly.L.transitionIn, Ly.L.transitionOut].some(function (t) { return t && (typeof t === "string" ? t : t.type || "none") !== "none"; }); Ly.clips.forEach(function (n) { if (n === c) return; var s = num(n.start, 0), e = s + lenOf(n, Ly.kind), tail = Math.max(0, num(n.tail, 0)); if ((tr && ((e <= a + 1e-3 && a - e < 0.05 && Math.abs(a - num(c.start, 0)) < 1e-3) || (s >= b - 1e-3 && s - b < 0.05))) || (tail > 0 && e <= a + 1e-3 && e + tail > a)) out2.push([fpClip(n), vOf(n)]); }); return out2; };
    for (var i = 0; i + 1 < ct.length; i++) {
      var a = ct[i], b = ct[i + 1];
      if (b - a < 1e-4) continue;
      var mid = (a + b) / 2, cost = 0, why = [], parts = [];
      Ls.forEach(function (Ly) {
        Ly.clips.forEach(function (c) {
          var s = num(c.start, 0), e = s + lenOf(c, Ly.kind);
          if (mid < s || mid >= e) return;
          var k = costOf(c, Ly.kind, Ly.L, FX);
          cost += k.cost; k.why.forEach(function (w) { if (why.indexOf(w) < 0) why.push(w); });
          parts.push([Ly.lk, without(Ly.L, NOT_L), fpClip(c), vOf(c), sides(Ly, c, a, b)]);
        });
      });
      // two or more layers on top of each other: blending them is work of its own
      if (parts.length > 1) cost += 0.3 * (parts.length - 1);
      cost = +cost.toFixed(2);
      out.push({ a: +a.toFixed(4), b: +b.toFixed(4), cost: cost, level: cost >= R ? "red" : cost >= Y ? "yellow" : "ok", why: why,
                 fp: fp2(a.toFixed(4) + "|" + b.toFixed(4) + "|" + glob + "|" + JSON.stringify(parts)) });
    }
    return out;
  }
  function status(list, rendered) {
    var have = {};
    ((rendered && rendered.fps) || []).forEach(function (f) { have[f] = 1; });
    return list.map(function (s) { return Object.assign({}, s, { rendered: !!have[s.fp] }); });
  }
  function at(list, t) {
    for (var i = 0; i < list.length; i++) if (t >= list[i].a - 1e-6 && t < list[i].b - 1e-6) return list[i];
    return null;
  }
  return { files: files, cuts: cuts, stretches: stretches, status: status, at: at, costOf: function (c, kind, L) { return costOf(c, kind, L, FXof()); },
           hash: hash, YELLOW: YELLOW, RED: RED };
});
