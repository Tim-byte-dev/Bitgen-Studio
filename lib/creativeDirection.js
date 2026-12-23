// bitGen Studio — lib/creativeDirection.js (3.530.0): 💡 THE PROJECT'S CREATIVE DIRECTION - the idea, the look, the colours, the type and the line everything
// in the project is made from. Tim (24 Dec, verbatim): "can you create a creative director, lets call him Jason Lee". Jason (lib/directorJason.js) sets it in a
// talk (his DIRECTION lines); it is kept with the project (projects/<p>/designs/direction.json) and used by
//   🎨 the designer   his talk knows it (block), every design's brief gets it and bitGen's own layout its colours and fonts (theme) - what Tim says for ONE
//                     piece (its own colour, "the same as the last poster") always wins
//   🖼 the StoryBoard  the film's writer gets the look and the tone (filmNote)
//   💡 Jason himself  he judges the pieces against it (block)
//   read / save / clear (core, project)   merge(old, now) (pure)   clean(d) (pure)   block(d) / theme(d) / filmNote(d) / lines(d) (pure)
"use strict";
const fs = require("fs"), path = require("path");
const FIELDS = ["name", "idea", "audience", "tone", "look", "line", "avoid"];
const one = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").replace(/^[\s*_`]+|[\s*_`]+$/g, "").trim().slice(0, n);
const file = (core, project) => path.join(require("./designTheme").dir(core, project), "direction.json");

/** a direction with sane values, or null when there is nothing in it (pure) */
function clean(d) {
  const x = d && typeof d === "object" ? d : {}, out = {}, DE = require("./designEdit"), F = require("./designBrief").FONTS;
  for (const k of FIELDS) { const v = one(x[k], k === "look" ? 500 : 300).replace(k === "line" ? /^["“'\s]+|["”'\s]+$/g : /^$/, ""); if (v) out[k] = v; }
  // colours: hex or a colour's name ("deep navy, warm orange #f58a1f") - at most 5
  const said = Array.isArray(x.colours) ? x.colours.join(", ") : String(x.colours || ""), cols = [], names = Object.keys(DE.COLOURS).sort((a, b) => b.length - a.length);
  for (const p of said.split(/\s*(?:,|;|\/|\band\b|\+)\s*/i)) { const h = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i.exec(p), n = h ? "" : names.find((k) => new RegExp("(?:^|[^a-z])" + k + "(?:$|[^a-z])", "i").test(p)), c = h ? DE.hexOf(h[0]) : n ? DE.COLOURS[n] : ""; if (c && !cols.includes(c)) cols.push(c); }
  if (cols.length) out.colours = cols.slice(0, 5);
  // only fonts the editor has: another one would silently become Arial
  const fonts = (Array.isArray(x.fonts) ? x.fonts.join(", ") : String(x.fonts || "")).toLowerCase(), have = F.filter((f) => fonts.includes(f.toLowerCase())).sort((a, b) => fonts.indexOf(a.toLowerCase()) - fonts.indexOf(b.toLowerCase()));
  if (have.length) out.fonts = have.slice(0, 2);
  return Object.keys(out).some((k) => k !== "name") ? out : null;
}
/** a change to it: what is said now, the rest as it was; another campaign's name = a fresh one (pure) */
function merge(old, now) {
  const n = clean(now); if (!n) return old || null; if (!old) return n;
  const low = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (n.name && old.name && low(n.name) !== low(old.name) && n.idea) return n;
  return Object.assign({}, old, n);
}
function read(core, project) { try { const j = JSON.parse(fs.readFileSync(file(core, project), "utf8")); const d = clean(j); return d ? Object.assign(d, { at: j.at || 0, by: one(j.by, 60) }) : null; } catch (e) { return null; } }
function save(core, d, project, by) {
  const c = clean(d); if (!c) throw Object.assign(new Error("there is nothing in that direction"), { status: 400 });
  const f = file(core, project); fs.mkdirSync(path.dirname(f), { recursive: true });
  const rec = Object.assign({}, c, { at: Date.now(), by: one(by || (d && d.by), 60) }); fs.writeFileSync(f + ".part", JSON.stringify(rec, null, 1)); fs.renameSync(f + ".part", f); return rec;
}
function clear(core, project) { const f = file(core, project); let was = null; try { was = read(core, project); fs.rmSync(f, { force: true }); } catch (e) { /* none */ } return was; }
/** one line for each part, as it is shown and told (pure) */
function lines(d) {
  if (!d) return [];
  const L = [["The idea", d.idea], ["For", d.audience], ["Tone", d.tone], ["Every picture", d.look], ["Colours", (d.colours || []).join(", ")], ["Fonts", (d.fonts || []).join(" + ")], ["The line", d.line && `"${d.line}"`], ["Never", d.avoid]];
  return L.filter((x) => x[1]).map(([k, v]) => `${k}: ${v}`);
}
/** what someone working from it is told (pure) */
function block(d) {
  if (!d) return "";
  return `THE CREATIVE DIRECTION of this project${d.name ? ` - "${d.name}"` : ""}${d.by ? ` (set by ${d.by})` : ""}. Work from it; what Tim asks for one piece wins over it:\n` + lines(d).map((l) => "- " + l).join("\n");
}
/** for the designer's layout call and bitGen's own layout: colours and fonts as a theme (lib/designTheme.js) (pure) */
function theme(d) {
  if (!d) return null;
  return { source: "direction", title: d.name || "", palette: d.colours || [], fonts: d.fonts || [], layout: "", background: { prompt: "", gradient: null, src: "" }, pictures: [], direction: d };
}
/** for the film's writer (pure) */
function filmNote(d) {
  if (!d || !(d.idea || d.look || d.tone)) return "";
  return `\n\nTHE CREATIVE DIRECTION of this project${d.name ? ` ("${d.name}")` : ""} - the film belongs to it, unless the user's own words say otherwise:`
    + (d.idea ? `\n- the idea: ${d.idea}` : "") + (d.tone ? `\n- the tone: ${d.tone}` : "") + (d.look ? `\n- how every picture looks (light, colour, distance): ${d.look}` : "") + ((d.colours || []).length ? `\n- its colours: ${d.colours.join(", ")}` : "") + (d.avoid ? `\n- never: ${d.avoid}` : "");
}
const forFilm = (project) => { try { return filmNote(read(null, project)); } catch (e) { return ""; } };
module.exports = { forFilm, FIELDS, clean, merge, read, save, clear, lines, block, theme, filmNote, file };
