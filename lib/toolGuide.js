// bitGen Studio — lib/toolGuide.js (3.408.0): 🎨 KEVIN KNOWS HOW TO USE THE IMAGE EDITOR, THE 📏 SKETCHER AND THE TIMELINE.
// Tim (16 Dec, verbatim): "also add all knowledge about how to use image-editor and sketcher and timeline to kevin smith".
//
// ALL of it, kept current: the knowledge is bitGen's own guide (docs/USAGE.md - what the 📖 Help window shows), not a copy. Its sections
// about the three tools (each "## " / "### " section, a long one in pieces - lib/helpRecall.js chunks) are found by their heading and first
// lines (areasOf); on each of the designer's turns the pieces that fit what Tim said go into his prompt with the rule to answer from them
// (the docker, the menu, the button, the steps) - never an invented button. The index is rebuilt when the guide changes (a new release adds
// its sections), so a feature added later is known to Kevin the day it ships.
// Unlike the general help recall (lib/helpRecall.js noteFor, every character), this one searches ONLY the three tools, on EVERY turn of the
// designer (a lower bar: a design request is not phrased as a help question) and with more room.
//   AREAS, areasOf(chunk) (pure), chunksOf(md) (pure) -> the three tools' pieces, each with .areas
//   indexOf(base) -> {ix, counts} (kept until docs/USAGE.md changes)
//   noteFor(base, query, {budget, max, min}) -> the system-message block ("" = nothing fits)
//   counts(base) -> {pieces, editor, sketcher, timeline}
"use strict";
const fs = require("fs");
const path = require("path");
const H = () => require("./helpRecall");

const BUDGET = 5200, MAX = 4, MIN = 6;
const AREAS = [
  { id: "editor", label: "🖼 image editor", re: /\bimage[- ]editor\b|🖼 Image editor|\bthe editor's\b|\bthe editor\b/i },
  { id: "sketcher", label: "📏 Sketcher", re: /sketcher|📏|\bCAD\b|extrud|fillet|chamfer|sheet metal|flange|sketch layer|\bsolids?\b|dieline|box generator|📄 Plans|title sheet/i },
  { id: "timeline", label: "🎞 timeline", re: /\btimeline\b|🎞/i },
];
/** which of the three tools a guide piece is about (its heading + its first 600 characters) (pure) */
function areasOf(c) {
  const t = String((c && c.title) || "") + "\n" + String((c && c.text) || "").slice(0, 600);
  return AREAS.filter((a) => a.re.test(t)).map((a) => a.id);
}
/** the guide's pieces about the three tools (pure) */
function chunksOf(md) {
  const cs = H().chunks(md).map((c) => Object.assign(c, { areas: areasOf(c) })), byTitle = new Map();
  for (const c of cs) byTitle.set(c.title, [...new Set((byTitle.get(c.title) || []).concat(c.areas))]);   // a long section's later pieces are its tools too
  return cs.map((c) => Object.assign(c, { areas: byTitle.get(c.title) || [] })).filter((c) => c.areas.length);
}

const CACHE = { key: "", ix: null, counts: null };
function indexOf(base) {
  const f = path.join(base || path.join(__dirname, ".."), "docs", "USAGE.md");
  let key = ""; try { const st = fs.statSync(f); key = f + ":" + st.mtimeMs + ":" + st.size; } catch (e) { return null; }
  if (CACHE.key === key && CACHE.ix) return CACHE;
  let md = ""; try { md = fs.readFileSync(f, "utf8"); } catch (e) { return null; }
  const cs = chunksOf(md), counts = { pieces: cs.length };
  for (const a of AREAS) counts[a.id] = cs.filter((c) => c.areas.includes(a.id)).length;
  Object.assign(CACHE, { key, ix: H().indexChunks(cs), counts });
  return CACHE;
}
function counts(base) { const c = indexOf(base); return c ? c.counts : { pieces: 0, editor: 0, sketcher: 0, timeline: 0 }; }
/** the block for the designer's system message: the pieces of the three tools' guide that fit what Tim said */
function noteFor(base, query, o) {
  const x = o || {}, q = String(query || "").slice(0, 2000); if (!q.trim()) return "";
  const c = indexOf(base); if (!c || !c.ix) return "";
  const hits = H().search(c.ix, q, x.max || MAX), min = x.min || MIN;
  if (!hits.length || hits[0].score < min) return "";
  const keep = hits.filter((h) => h.score >= Math.max(min * 0.6, hits[0].score * 0.3));
  let left = x.budget || BUDGET; const parts = [];
  for (const h of keep) {
    if (left < 300) break;
    const where = h.chunk.areas.map((a) => AREAS.find((y) => y.id === a).label).join(" / ");
    const t = h.chunk.text.slice(0, left); parts.push(`### ${h.chunk.title} (${where})\n${t}`); left -= t.length + h.chunk.title.length + 30;
  }
  return "HOW bitGen'S IMAGE EDITOR, 📏 SKETCHER AND TIMELINE WORK - the parts of bitGen's own guide (the 📖 Help window) that fit what Tim just said. "
    + "You know these tools inside out: when he asks how to do something - or you explain how you'd make a design - say where it is (the docker, "
    + "the toolbar, the menu, the button), the steps and the shortcut, from these, in your own words, the way a colleague shows someone at the desk. "
    + "If they don't cover it, say you're not sure and point him to 📖 Help - never invent a button, a menu, a setting or a shortcut.\n\n"
    + parts.join("\n\n");
}

module.exports = { AREAS, BUDGET, MAX, MIN, areasOf, chunksOf, indexOf, counts, noteFor };
