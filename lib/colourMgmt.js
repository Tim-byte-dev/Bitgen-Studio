// bitGen Studio — lib/colourMgmt.js (3.41.0): 🎨 colour management on the compile's side.
//
// A clip's input colour space is fx.cin (static/clipfx.js keeps it); the timeline's OUTPUT is tl.colour.out ("rec709" |
// "srgb", the page sends it as `colour`). The look table (lib/clipFx.bakedLut -> static/clipfx.js buildLut ->
// static/colourmgmt.js) needs both, so before /api/export maps the clips this puts the timeline's output on every managed
// clip's fx (and on the fx of each of its colour keys) as fx.cout - exactly what the canvas does with tl.colour
// (static/gradegl.js, static/glcomp.js -> H3Colour.withOut), so the movie gets the table the preview showed.
//
//   out(colour)   -> "rec709" | "srgb"
//   resolve(t)    the /api/export body, changed in place (returns it)
"use strict";

const CM = require("../static/colourmgmt.js");

function out(colour) { return colour && colour.out === "srgb" ? "srgb" : "rec709"; }

function onFx(fx, o) {
  if (!fx || typeof fx !== "object" || typeof fx.cin !== "string" || !CM.input(fx.cin) || fx.cin === "display") return fx;
  const f = Object.assign({}, fx);
  if (o === "srgb") f.cout = "srgb"; else delete f.cout;
  return f;
}
function onClip(c, o) {
  if (!c || typeof c !== "object") return;
  if (c.fx) c.fx = onFx(c.fx, o);
  if (c.ak && Array.isArray(c.ak.grade)) c.ak = Object.assign({}, c.ak, { grade: c.ak.grade.map((k) => (k && k.fx ? Object.assign({}, k, { fx: onFx(k.fx, o) }) : k)) });
}
function resolve(t) {
  if (!t || typeof t !== "object") return t;
  const o = out(t.colour);
  (Array.isArray(t.video) ? t.video : []).forEach((c) => onClip(c, o));
  (Array.isArray(t.video_layers) ? t.video_layers : []).forEach((L) => (L && Array.isArray(L.clips) ? L.clips : []).forEach((c) => onClip(c, o)));
  return t;
}

module.exports = { out, resolve };
