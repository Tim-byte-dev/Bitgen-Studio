/* 3.454.0 - 🧹 a character's FRESH START (Tim, 18 Dec: "kevin is still resisting, add a clear chat button to each characters chat, it might
 * be doing a rag and repeating itself"). Clearing a character's chat also stops its memory search from bringing back talks from before the
 * clear - the old answers it keeps copying. Nothing is deleted: its history files, knowledge, notes and day log stay; ↺ undoes it.
 *
 *   mark(name, project, now?)  -> {since}       profile.bitgen.freshSince = the moment (ISO)
 *   undo(name, project)        -> {since: ""}   recalls everything again
 *   since(profile)             -> Date | null
 *   keep(recalled, since, atOf) -> the recalled lines from the fresh start on (atOf(r) -> Date | null; a line whose time cannot be read
 *                                  is kept when its day is the fresh start's day or later) - pure */
"use strict";
const C = () => require("./characters");
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function since(p) {
  const s = p && p.bitgen && p.bitgen.freshSince; if (!s) return null;
  const d = new Date(s); return isNaN(d.getTime()) ? null : d;
}
function write(name, project, val) {
  const p = C().readProfile(String(name || ""), project);
  if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const b = Object.assign({}, p.bitgen || {}); if (val) b.freshSince = val; else delete b.freshSince;
  C().writeProfile(Object.assign({}, p, { bitgen: b }), project);
  return { name: p.name, since: val || "" };
}
const mark = (name, project, now) => write(name, project, (now instanceof Date ? now : new Date()).toISOString());
const undo = (name, project) => write(name, project, "");
function keep(recalled, from, atOf) {
  if (!from) return recalled || [];
  const day = ymd(from);
  return (recalled || []).filter((r) => { let at = null; try { at = atOf ? atOf(r) : null; } catch (e) { at = null; }
    return at instanceof Date && !isNaN(at.getTime()) ? at.getTime() >= from.getTime() : String(r && r.date || "") >= day; });
}
module.exports = { mark, undo, since, keep };
