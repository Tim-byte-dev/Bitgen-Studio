/* bitGen Studio — static/speakeredit.js (3.34.0, EDITOR-GAP Round 2 item 2b): EDITING BY WHO SPEAKS (window.H3SpeakerEdit).
 * Tim: "great, go next". The speakers 3.33.0 finds (cue.spk - 💬 Captions ▸ 🗣 per speaker) drive two edits:
 *   autoCuts(turns, map, o)  🎥 MULTI-CAMERA AUTO-SWITCH: each speaker's angle when they speak - a cut `lead` s before they
 *                            start, no shot shorter than `minShot` (a short reply stays on the speaker before), a WIDE angle
 *                            (optional) when nobody speaks for `wideAfter` s; a speaker with no angle keeps the shot.
 *                            turns [{start, end, spk}], map {spk: angle}, o {lead 0.25, minShot 1.5, wide null, wideAfter 2,
 *                            a (the range's start), b (its end)} -> cuts [{t, a}] (static/multicam.js tidy form)
 *   turns(cues)              the captions' cues -> who speaks when [{start, end, spk}] (one speaker's run joined)
 *   checker(clips, cues, list, o)  ⇵ CHECKERBOARD DIALOGUE: each speaker's lines cut from the clip that says them onto a sound
 *                            track of their own ("🗣 <name>"), a few frames of handle (o.pad 0.15 s) either side - so each
 *                            voice is mixed on its own fader. clips [{c, kind: v1 | vl | aud}] (the clips that speak, not
 *                            retimed) -> {tracks: [{name, spk, clips}], used: [clip]} (the clips whose own sound goes off)
 * Pure (Node + the page): the tests run these exact functions. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.H3SpeakerEdit = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function n(v, d) { var x = Number(v); return Number.isFinite(x) ? x : d; }
  function r4(v) { return Math.round(v * 10000) / 10000; }

  function turns(cues) {
    var out = [];
    (cues || []).filter(function (c) { return c && c.spk >= 0 && n(c.end, 0) > n(c.start, 0); })
      .sort(function (p, q) { return n(p.start, 0) - n(q.start, 0); })
      .forEach(function (c) {
        var L = out[out.length - 1];
        if (L && L.spk === c.spk && n(c.start, 0) - L.end < 1.2) L.end = Math.max(L.end, n(c.end, 0));
        else out.push({ start: n(c.start, 0), end: n(c.end, 0), spk: c.spk });
      });
    return out;
  }

  function autoCuts(T, map, o) {
    o = o || {};
    var lead = n(o.lead, 0.25), minShot = n(o.minShot, 1.5), wideAfter = n(o.wideAfter, 2), a0 = n(o.a, 0), b0 = n(o.b, Infinity);
    var wide = o.wide == null || o.wide === "" ? null : +o.wide;
    var ev = [], prevEnd = null;
    (T || []).slice().sort(function (p, q) { return p.start - q.start; }).forEach(function (t) {
      var ang = map && map[t.spk] != null && map[t.spk] !== "" ? +map[t.spk] : null;
      if (wide != null && prevEnd != null && t.start - prevEnd >= wideAfter) ev.push({ t: prevEnd + 0.3, a: wide, wide: true });
      if (ang != null) ev.push({ t: Math.max(a0, t.start - lead), a: ang, len: t.end - t.start });
      prevEnd = prevEnd == null ? t.end : Math.max(prevEnd, t.end);
    });
    var cuts = [];
    ev.sort(function (p, q) { return p.t - q.t; }).forEach(function (e) {
      if (e.t >= b0) return;
      var L = cuts[cuts.length - 1];
      if (L && L.a === e.a) return;
      if (L && e.t - L.t < minShot) {
        // too soon after the last cut: a short reply stays on the shot before - unless the last cut was itself a blip
        if (!L.wide && cuts.length > 1 && cuts[cuts.length - 2].a === e.a) { cuts.pop(); return; }
        return;
      }
      cuts.push({ t: r4(e.t), a: e.a, wide: !!e.wide });
    });
    if (!cuts.length) return [];
    if (cuts[0].t > a0) cuts.unshift({ t: r4(a0), a: cuts[0].a });
    else cuts[0].t = r4(a0);
    var out = [];
    cuts.forEach(function (c) { if (!out.length || out[out.length - 1].a !== c.a) out.push({ t: c.t, a: c.a }); });
    return out;
  }

  function len(c) { return Math.max(0, n(c.out, n(c.dur, 0)) - n(c.in, 0)); }
  function retimed(c) { var f = c && c.fx; return !!(f && ((f.speed && f.speed !== 1) || f.ramp || f.remap || f.reverse)); }
  function checker(clips, cues, list, o) {
    o = o || {};
    var pad = n(o.pad, 0.15), tracks = {}, used = [];
    var C = (clips || []).filter(function (x) { return x && x.c && x.c.name && !retimed(x.c); });
    (cues || []).slice().sort(function (p, q) { return n(p && p.start, 0) - n(q && q.start, 0); }).forEach(function (q) {
      if (!(q && q.spk >= 0)) return;
      var mid = (n(q.start, 0) + n(q.end, 0)) / 2;
      var hit = C.filter(function (x) { var s = n(x.c.start, 0); return mid >= s && mid < s + len(x.c); })[0];
      if (!hit) return;
      var c = hit.c, s = n(c.start, 0), i0 = n(c.in, 0), L = len(c);
      var t0 = Math.max(s, n(q.start, 0) - pad), t1 = Math.min(s + L, n(q.end, 0) + pad);
      if (t1 - t0 < 0.05) return;
      var k = q.spk, T = tracks[k] || (tracks[k] = { name: "🗣 " + String((list && list[k] && list[k].name) || "Speaker " + (k + 1)), spk: k, clips: [] });
      var prev = T.clips[T.clips.length - 1];
      if (prev && prev.from === c && t0 >= prev.start && prev.start + (prev.out - prev.in) >= t0 - 0.02) {   // touching: one clip
        prev.out = r4(i0 + (t1 - s));
      } else {
        T.clips.push({ name: c.name, src: c.src, start: r4(t0), in: r4(i0 + (t0 - s)), out: r4(i0 + (t1 - s)), dur: c.dur, from: c, dialogue: k });
      }
      if (used.indexOf(c) < 0) used.push(c);
    });
    var out = Object.keys(tracks).map(Number).sort(function (a, b) { return a - b; }).map(function (k) {
      var T = tracks[k]; T.clips.forEach(function (x) { delete x.from; }); return T;
    });
    return { tracks: out, used: used };
  }
  return { turns: turns, autoCuts: autoCuts, checker: checker, retimed: retimed };
});
