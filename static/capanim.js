/* bitGen Studio — static/capanim.js (3.21.0): ANIMATED CAPTIONS - word by word - and the caption STYLE PRESETS.
 *
 * Tim: "can we catchup to the commercial ones ..." -> docs/EDITOR-GAP.md Round 1, item 1: animated word-by-word captions
 * and a dozen ready-made caption styles.
 *
 * ONE file for the page's canvas (ext/timelinedock/captions.js paints with it), the server (lib/captions.js re-exports
 * it) and the tests; scripts/captions_ass.py writes the same animation into the burned-in subtitles (libass), with the
 * same word timing rule (words() below - mirrored there as _words), so the preview and the compile agree.
 *
 * A cue may carry its words' times: cue.words = [{s, e, w}] (timeline seconds; lib/captions.js cut() keeps them from the
 * speech-to-text). When they no longer match the cue's text (it was typed over) or are missing (a caption added by
 * hand) the cue's time is shared out over its words by their length - so every caption can animate.
 *
 * style.anim:
 *   none       the whole line, as before
 *   highlight  the word being said in hi_color
 *   karaoke    the line fills with hi_color word by word as it is said
 *   pop        the word being said in hi_color and a little bigger
 *   reveal     words appear as they are said
 *   single     one word at a time
 * style.uppercase  shows the words in capitals (the .srt keeps the words as typed)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.H3CapAnim = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ANIMS = [["none", "None"], ["highlight", "Highlight the word"], ["karaoke", "Karaoke fill"], ["pop", "Pop the word"],
               ["reveal", "Word by word"], ["single", "One word at a time"]];
  var ANIM_IDS = ANIMS.map(function (a) { return a[0]; });
  var POP = 1.15;   // how much bigger the popped word is (ASS \fscx115\fscy115 - the same number)

  // two dozen looks (3.36.0: + 12); each one only sets what it changes - the rest stays as the panel has it
  var PRESETS = [
    { id: "classic", label: "Classic", style: { font: "Arial", size: 5.5, color: "#ffffff", outline: 2.5, outline_color: "#000000", box: false, bold: true, anim: "none", uppercase: false, position: "bottom", margin: 6 } },
    { id: "highlight", label: "Highlight (yellow)", style: { font: "Arial", size: 6, color: "#ffffff", outline: 3, outline_color: "#000000", box: false, bold: true, anim: "highlight", hi_color: "#ffe600", uppercase: true, position: "bottom", margin: 12 } },
    { id: "karaoke", label: "Karaoke fill", style: { font: "Verdana", size: 5.5, color: "#ffffff", outline: 2.5, outline_color: "#1a1a1a", box: false, bold: true, anim: "karaoke", hi_color: "#00e5ff", uppercase: false, position: "bottom", margin: 8 } },
    { id: "pop", label: "Pop (green)", style: { font: "Impact", size: 7, color: "#ffffff", outline: 4, outline_color: "#000000", box: false, bold: false, anim: "pop", hi_color: "#39ff14", uppercase: true, position: "middle", margin: 6 } },
    { id: "wordbyword", label: "Word by word", style: { font: "Arial", size: 6, color: "#ffffff", outline: 3, outline_color: "#000000", box: false, bold: true, anim: "reveal", uppercase: false, position: "bottom", margin: 10 } },
    { id: "oneword", label: "One word (big)", style: { font: "Impact", size: 10, color: "#ffffff", outline: 5, outline_color: "#000000", box: false, bold: false, anim: "single", uppercase: true, position: "middle", margin: 6 } },
    { id: "boxed", label: "Boxed", style: { font: "Arial", size: 5, color: "#ffffff", box: true, box_color: "#000000", box_opacity: 0.75, bold: true, anim: "none", uppercase: false, position: "bottom", margin: 6 } },
    { id: "neon", label: "Neon", style: { font: "Trebuchet MS", size: 6, color: "#ff3df5", outline: 4, outline_color: "#2b0040", box: false, bold: true, anim: "highlight", hi_color: "#ffffff", uppercase: true, position: "bottom", margin: 10 } },
    { id: "minimal", label: "Minimal", style: { font: "Helvetica", size: 4.5, color: "#ffffff", outline: 1, outline_color: "#000000", box: false, bold: false, anim: "none", uppercase: false, position: "bottom", margin: 5 } },
    { id: "subtitle", label: "Subtitle band", style: { font: "Georgia", size: 4.5, color: "#ffffff", box: true, box_color: "#101010", box_opacity: 0.5, bold: false, anim: "none", uppercase: false, position: "bottom", margin: 4 } },
    { id: "comic", label: "Comic", style: { font: "Impact", size: 8, color: "#ffde00", outline: 5, outline_color: "#000000", box: false, bold: false, anim: "pop", hi_color: "#ff4d2e", uppercase: true, position: "bottom", margin: 14 } },
    { id: "glow", label: "Glow (karaoke)", style: { font: "Verdana", size: 6, color: "#ffffff", outline: 6, outline_color: "#0077ff", box: false, bold: true, anim: "karaoke", hi_color: "#bfe6ff", uppercase: false, position: "bottom", margin: 10 } },
    // 3.36.0 (EDITOR-GAP R2.4 - "a bigger title / caption template pack"): a dozen more
    { id: "podcast", label: "Podcast (clean box)", style: { font: "Helvetica", size: 5, color: "#ffffff", box: true, box_color: "#1d1d1f", box_opacity: 0.85, bold: true, anim: "highlight", hi_color: "#ffb000", uppercase: false, position: "bottom", margin: 8 } },
    { id: "bold-red", label: "Bold red pop", style: { font: "Impact", size: 8, color: "#ffffff", outline: 5, outline_color: "#000000", box: false, bold: false, anim: "pop", hi_color: "#ff2d2d", uppercase: true, position: "middle", margin: 6 } },
    { id: "typewriter", label: "Typewriter", style: { font: "Courier New", size: 5, color: "#f2f2f2", outline: 1.5, outline_color: "#000000", box: false, bold: true, anim: "reveal", uppercase: false, position: "bottom", margin: 8 } },
    { id: "news", label: "News ticker", style: { font: "Arial", size: 4.5, color: "#ffffff", box: true, box_color: "#b00000", box_opacity: 0.9, bold: true, anim: "none", uppercase: true, position: "bottom", margin: 3 } },
    { id: "cinema", label: "Cinema (top)", style: { font: "Georgia", size: 4.5, color: "#fff6dc", outline: 1.5, outline_color: "#000000", box: false, bold: false, anim: "none", uppercase: false, position: "top", margin: 6 } },
    { id: "gaming", label: "Gaming (cyan pop)", style: { font: "Impact", size: 7.5, color: "#ffffff", outline: 5, outline_color: "#101040", box: false, bold: false, anim: "pop", hi_color: "#00f0ff", uppercase: true, position: "bottom", margin: 12 } },
    { id: "sunset", label: "Sunset karaoke", style: { font: "Trebuchet MS", size: 6, color: "#ffe2c2", outline: 3.5, outline_color: "#5a1a00", box: false, bold: true, anim: "karaoke", hi_color: "#ff7a1a", uppercase: false, position: "bottom", margin: 10 } },
    { id: "story", label: "Story (one word, yellow)", style: { font: "Arial Black", size: 9, color: "#ffe600", outline: 5, outline_color: "#000000", box: false, bold: true, anim: "single", uppercase: true, position: "middle", margin: 6 } },
    { id: "lowkey", label: "Low-key", style: { font: "Helvetica", size: 4, color: "#e6e6e6", outline: 0.8, outline_color: "#000000", box: false, bold: false, anim: "reveal", uppercase: false, position: "bottom", margin: 4 } },
    { id: "pastel", label: "Pastel box", style: { font: "Verdana", size: 5, color: "#3a2a4a", box: true, box_color: "#ffd6ec", box_opacity: 0.92, bold: true, anim: "highlight", hi_color: "#7a3cff", uppercase: false, position: "bottom", margin: 8 } },
    { id: "headline", label: "Headline (top, big)", style: { font: "Impact", size: 8, color: "#ffffff", outline: 4, outline_color: "#000000", box: false, bold: false, anim: "highlight", hi_color: "#ffd84a", uppercase: true, position: "top", margin: 8 } },
    { id: "mint", label: "Mint karaoke", style: { font: "Arial", size: 6, color: "#ffffff", outline: 3, outline_color: "#003b2f", box: false, bold: true, anim: "karaoke", hi_color: "#3dffb5", uppercase: true, position: "bottom", margin: 10 } }
  ];

  function preset(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  /** the cue's words with their times: [{s, e, w, br}] (br: a line break before the word - the text's own "\n") */
  function words(cue) {
    var a = +cue.start || 0, b = Math.max(a + 0.05, +cue.end || a + 0.05);
    var toks = [];
    String(cue.text || "").split("\n").forEach(function (para, p) {
      para.split(/\s+/).filter(Boolean).forEach(function (w, k) { toks.push({ w: w, br: p > 0 && k === 0 }); });
    });
    if (!toks.length) return [];
    var ws = Array.isArray(cue.words) ? cue.words : [];
    var same = ws.length === toks.length && ws.every(function (x, i) { return x && String(x.w) === toks[i].w && isFinite(+x.s) && isFinite(+x.e); });
    if (same) {
      var prev = a;
      return toks.map(function (t, i) {
        var s = Math.min(b, Math.max(prev, a, +ws[i].s)), e = Math.min(b, Math.max(s, +ws[i].e));
        prev = s;
        return { s: s, e: e, w: t.w, br: t.br };
      });
    }
    // shared out by length (a word of n letters gets n + 1 shares)
    var total = toks.reduce(function (n, t) { return n + t.w.length + 1; }, 0), at = a;
    return toks.map(function (t) {
      var d = (b - a) * (t.w.length + 1) / total, s = at;
      at += d;
      return { s: s, e: at, w: t.w, br: t.br };
    });
  }

  /** which word is being said at t: -1 before the first one starts */
  function wordAt(ws, t) {
    var k = -1;
    for (var i = 0; i < ws.length; i++) if (t >= ws[i].s) k = i;
    return k;
  }

  /** how far the karaoke fill is through word k at t (0..1): from its start to the next word's (the last one: to the
   *  cue's end) - the ASS \\kf durations scripts/captions_ass.py writes */
  function fillOf(ws, k, t, cueEnd) {
    if (k < 0) return 0;
    var w = ws[k], end = k + 1 < ws.length ? ws[k + 1].s : (cueEnd != null ? +cueEnd : w.e);
    if (end <= w.s) return 1;
    return Math.max(0, Math.min(1, (t - w.s) / (end - w.s)));
  }

  /** 3.22.0: what a cue shows for tl.captions.show - "" the words as said | a language code (its translation, the
   *  cue's time shared out over it; the words as said where there is none) | "both:<code>" the words, animated, and the
   *  translation as a still line under them. -> {cue, extra}  (scripts/captions_ass.py cues() - the same rule) */
  function display(cue, show) {
    var v = String(show || ""), both = v.indexOf("both:") === 0, code = both ? v.slice(5) : v, tr = (cue && cue.tr) || {};
    var t = String(tr[code] || "").trim();
    if (code && both) return { cue: cue, extra: t };
    if (code && t) return { cue: { start: cue.start, end: cue.end, text: t, spk: cue.spk }, extra: "" };   // 3.33.0: keeps who says it
    return { cue: cue, extra: "" };
  }
  /** 3.33.0: 🗣 a cue's speaker as the captions show it -> {name, color, names} | null (st.speakers off, or no speaker)
   *  (scripts/captions_ass.py _spk - the same rule) */
  function speakerOf(cue, st) {
    var S = st && st.speakers;
    if (!S || S.on === false || !cue || !(cue.spk >= 0)) return null;
    var x = (S.list || [])[cue.spk] || {};
    return { name: String(x.name || "Speaker " + (cue.spk + 1)), color: /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(x.color || "")) ? x.color : null, names: !!S.names };
  }

  function shown(w, st) { return st && st.uppercase ? String(w).toUpperCase() : String(w); }

  return { ANIMS: ANIMS, ANIM_IDS: ANIM_IDS, PRESETS: PRESETS, POP: POP, preset: preset, words: words, wordAt: wordAt,
           fillOf: fillOf, shown: shown, display: display, speakerOf: speakerOf };
});
