/* bitGen Studio — static/bgclean.js (3.605.0): A FILE FROM A STRANGER, CLEANED BEFORE IT IS USED (window.BgClean; lib/ requires it too).
 * An audit Tim had made (2 Jan 2027, BG-A07 "Harden BGI and BGS imports"), proved with a real .bgi: a layer's colour held '#36f"><img onerror=…>', the
 * panel put it into its page as it was, and the program in it ran inside the studio - with every key and project in reach.
 *   data(o)            in place, returned: no __proto__ / constructor keys, not deeper than 60, a colour is a colour (else it is left out: the
 *                      default), markup that could run is left out of every setting. Words (name, text, title, note …) stay as written
 *   size(w, h, what)   throws in words when a picture is larger than the editor can hold
 *   model(m)           a Sketcher model's points and faces: numbers, faces that point at points there are, not more than a computer can draw
 * It is one of three walls: the page refuses scripts that are not its own (lib/pageGuard.js), and what is shown is escaped. */
(function (root, make) { const m = make(); if (typeof module === "object" && module.exports) module.exports = m; else root.BgClean = m; })(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const BAD = new Set(["__proto__", "constructor", "prototype"]), COLOUR = /colou?r|fill$|^fill|stroke$|tint|^(col|bg|fg|ink|c[0-9]|paper|shade|glow|edge|line|from|to)$/i, WORDS = /name|text|title|note|label|caption|desc|comment|author|copyright|keyword|html|alt$|words|lines|value/i;
  const RUNS = /<\s*(script|iframe|object|embed|link|meta|base|form)\b|<[a-z!\/?][^>]*\son[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html/i, MAX_SIDE = 65000, MAX_AREA = 700e6;
  function data(o, depth) {
    const d = depth || 0; if (!o || typeof o !== "object" || ArrayBuffer.isView(o)) return o;
    for (const k of Object.keys(o)) {
      if (BAD.has(k)) { delete o[k]; continue; } const v = o[k];
      if (typeof v === "string") { if (COLOUR.test(k) ? /[<>"'`]/.test(v) && !/^url\(|^user:|^\s*[[{]/.test(v) || RUNS.test(v) : !WORDS.test(k) && !Array.isArray(o) && RUNS.test(v)) { if (Array.isArray(o)) o[k] = ""; else delete o[k]; } }
      else if (typeof v === "number") { if (!Number.isFinite(v)) o[k] = 0; }
      else if (v && typeof v === "object") { if (d >= 60) { if (Array.isArray(o)) o[k] = null; else delete o[k]; } else data(v, d + 1); }
    }
    return o;
  }
  function size(w, h, what) { if (!(w > 0 && h > 0) || !Number.isFinite(w * h)) throw new Error((what || "the picture") + " has no size"); if (w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_AREA) throw new Error((what || "the picture") + " is too large to open here: " + Math.round(w) + " × " + Math.round(h)); }
  const LIM = { v: 8e6, f: 8e6, list: 2e5 };
  function model(m) {
    if (!m || typeof m !== "object" || !Array.isArray(m.v) || !Array.isArray(m.f)) throw new Error("that is not a Sketcher model");
    if (m.v.length > LIM.v || m.f.length > LIM.f) throw new Error("the model is too large to open here (" + m.v.length + " points, " + m.f.length + " faces)");
    for (const k of ["e", "g", "solids", "comps", "joints", "slides"]) if (m[k] != null && !Array.isArray(m[k])) delete m[k]; else if (m[k] && m[k].length > (k === "e" ? LIM.v : LIM.list)) throw new Error("the model is too large to open here (" + m[k].length + " " + k + ")");
    return data(m);
  }
  return { data, size, model, RUNS, MAX_SIDE, MAX_AREA };
});
