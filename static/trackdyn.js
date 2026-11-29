/* bitGen Studio — static/trackdyn.js (3.26.0): a TRACK's DYNAMICS - gate, de-esser, compressor, limiter (H3TrackDyn).
 *
 * Tim: "continue with the commercial stuff" -> docs/EDITOR-GAP.md Round 1, item 4: a compressor / limiter / gate / de-esser
 * per track. ONE file for the 🎚 mixer (ext/timelinedock/mixer.js: the ⚡ button, the WebAudio preview), the server
 * (lib/trackDyn.js re-exports it for /api/export) and the tests; scripts/mixfx.py track_dyn() turns the same numbers into
 * ffmpeg's agate, deesser, acompressor and alimiter on the track's own bus (its clips mixed first).
 *
 * L.dyn = {gate: {on, thr dB, range dB}, deess: {on, amount 0..1}, comp: {on, thr dB, ratio, attack ms, release ms, makeup dB},
 *          limit: {on, ceiling dB}}     the order of the chain: gate -> de-esser -> compressor -> limiter
 * The live preview has the compressor and the limiter (WebAudio's DynamicsCompressorNode); the gate and the de-esser are
 * heard in the compile.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.H3TrackDyn = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var num = function (v, lo, hi, d) { var x = Number(v); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  var DEF = { gate: { on: false, thr: -50, range: -30 }, deess: { on: false, amount: 0.5 },
              comp: { on: false, thr: -18, ratio: 3, attack: 10, release: 150, makeup: 3 }, limit: { on: false, ceiling: -1 } };
  var PRESETS = [
    { id: "off", label: "Off", dyn: null },
    { id: "voice", label: "Voice (clear, even)", dyn: { gate: { on: true, thr: -50, range: -24 }, deess: { on: true, amount: 0.45 }, comp: { on: true, thr: -20, ratio: 3, attack: 8, release: 140, makeup: 4 }, limit: { on: true, ceiling: -1 } } },
    { id: "podcast", label: "Podcast (broadcast)", dyn: { gate: { on: true, thr: -45, range: -30 }, deess: { on: true, amount: 0.6 }, comp: { on: true, thr: -24, ratio: 4, attack: 5, release: 120, makeup: 6 }, limit: { on: true, ceiling: -1 } } },
    { id: "music", label: "Music bed (glue)", dyn: { comp: { on: true, thr: -16, ratio: 2, attack: 25, release: 250, makeup: 2 }, limit: { on: true, ceiling: -1 } } },
    { id: "loud", label: "Loud & tight", dyn: { comp: { on: true, thr: -28, ratio: 6, attack: 3, release: 80, makeup: 9 }, limit: { on: true, ceiling: -0.5 } } },
    { id: "limit", label: "Limiter only", dyn: { limit: { on: true, ceiling: -1 } } },
  ];
  function clean(d) {
    if (!d || typeof d !== "object") return null;
    var g = d.gate || {}, s = d.deess || {}, c = d.comp || {}, l = d.limit || {};
    var o = {
      gate: { on: !!g.on, thr: num(g.thr, -80, 0, DEF.gate.thr), range: num(g.range, -80, 0, DEF.gate.range) },
      deess: { on: !!s.on, amount: num(s.amount, 0, 1, DEF.deess.amount) },
      comp: { on: !!c.on, thr: num(c.thr, -60, 0, DEF.comp.thr), ratio: num(c.ratio, 1, 20, DEF.comp.ratio), attack: num(c.attack, 0.1, 200, DEF.comp.attack),
              release: num(c.release, 5, 2000, DEF.comp.release), makeup: num(c.makeup, 0, 24, DEF.comp.makeup) },
      limit: { on: !!l.on, ceiling: num(l.ceiling, -24, 0, DEF.limit.ceiling) },
    };
    return o.gate.on || o.deess.on || o.comp.on || o.limit.on ? o : null;
  }
  function preset(id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i]; return null; }
  /** a preset's settings over the defaults (what the dialog shows) */
  function full(d) {
    var o = JSON.parse(JSON.stringify(DEF));
    if (d) ["gate", "deess", "comp", "limit"].forEach(function (k) { if (d[k]) for (var q in d[k]) o[k][q] = d[k][q]; });
    return o;
  }
  var lin = function (dB) { return Math.pow(10, dB / 20); };
  /** ffmpeg's filters for it, in order (scripts/mixfx.py track_dyn builds exactly these - the tests compare them) */
  function ffmpeg(d) {
    var o = clean(d); if (!o) return [];
    var f = [];
    if (o.gate.on) f.push("agate=threshold=" + lin(o.gate.thr).toFixed(5) + ":ratio=10:range=" + lin(o.gate.range).toFixed(5) + ":attack=5:release=120");
    if (o.deess.on) f.push("deesser=i=" + o.deess.amount.toFixed(3) + ":m=0.5:f=0.5:s=o");
    if (o.comp.on) f.push("acompressor=threshold=" + lin(o.comp.thr).toFixed(5) + ":ratio=" + o.comp.ratio.toFixed(2) + ":attack=" + o.comp.attack.toFixed(2)
      + ":release=" + o.comp.release.toFixed(1) + ":makeup=" + lin(o.comp.makeup).toFixed(4));
    if (o.limit.on) f.push("alimiter=limit=" + Math.max(0.0625, lin(o.limit.ceiling)).toFixed(5) + ":attack=5:release=50:level=disabled");
    return f;
  }
  /** WebAudio DynamicsCompressorNode settings for the preview: [{threshold, knee, ratio, attack s, release s, makeup (gain)}] */
  function webaudio(d) {
    var o = clean(d); if (!o) return [];
    var out = [];
    if (o.comp.on) out.push({ threshold: o.comp.thr, knee: 6, ratio: o.comp.ratio, attack: o.comp.attack / 1000, release: o.comp.release / 1000, makeup: lin(o.comp.makeup) });
    if (o.limit.on) out.push({ threshold: o.limit.ceiling, knee: 0, ratio: 20, attack: 0.001, release: 0.05, makeup: 1 });
    return out;
  }
  function summary(d) {
    var o = clean(d); if (!o) return "";
    return [o.gate.on ? "gate" : "", o.deess.on ? "de-ess" : "", o.comp.on ? "comp " + o.comp.ratio + ":1" : "", o.limit.on ? "limit " + o.limit.ceiling + " dB" : ""].filter(Boolean).join(" · ");
  }
  return { DEF: DEF, PRESETS: PRESETS, clean: clean, preset: preset, full: full, ffmpeg: ffmpeg, webaudio: webaudio, summary: summary };
});
