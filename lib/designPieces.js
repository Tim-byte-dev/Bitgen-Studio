// bitGen Studio — lib/designPieces.js (3.529.0): 🎨 THE PIECES THE DESIGNER MADE, to work on again. Tim (24 Dec, verbatim): "can we make him edit
// his last job?"
// Every piece leaves its theme (lib/designTheme.js themes.json, newest first); from 3.529.0 the record also has the file it is kept as (its .bgi in the
// project), whether it was made to print, its size and the words on it - so "make the title bigger" opens THAT piece and changes it.
//   list(core, project, n)          the pieces there still are (their .bgi exists), the last worked on first -> [{id, bgi, title, kind, print, size, at, texts}]
//   pick(pieces, words) (pure)      the one meant: its title, its kind ("the business card"), "the one before", else the last
//   madeFor(pieces, name, words, core, project)   3.535.0: "Jason's design" = the newest piece he asked for (kept with it; for older ones: his own talks) -> piece | null
//   remember(core, id, more, project)  what is on it now, after a change (it is the last job again)
//   backup(bgi) / restore(bgi)      the file as it was before the last change (bgi/.before/<name>) - "put it back"; restore swaps the two
//   block(pieces, now) (pure)       what the designer is told about them
"use strict";
const fs = require("fs"), path = require("path");
const DT = () => require("./designTheme"), BF = () => require("./bgFiles");

function files() { try { return BF().list("bgi"); } catch (e) { return []; } }
/** a piece from before 3.529.0 has no file name in its record: the .bgi of its title saved after it was made */
function fileOf(t, F) {
  const low = (s) => String(s || "").toLowerCase();
  if (t.bgi) { const f = F.find((x) => low(x.name) === low(t.bgi)); return f ? f.name : ""; }
  let stem = ""; try { stem = BF().safeName("bgi", t.title || "").replace(/\.bgi$/i, ""); } catch (e) { return ""; }
  const c = F.filter((x) => { const n = x.name.replace(/\.bgi$/i, ""); return (low(n) === low(stem) || (low(n).startsWith(low(stem) + " ") && /^ \d+$/.test(n.slice(stem.length)))) && x.mtime >= t.at - 5000; });
  return c.length ? c.sort((a, b) => a.mtime - b.mtime)[0].name : "";
}
function list(core, project, n) {
  const F = files(), seen = new Set(), out = [];
  for (const t of DT().list(core, project)) {
    if (t.source !== "design") continue;
    const bgi = fileOf(t, F); if (!bgi || seen.has(bgi)) continue; seen.add(bgi);
    out.push({ id: t.id, bgi, title: t.title || bgi.replace(/\.bgi$/i, ""), kind: t.kind || "piece", print: t.print == null ? /\b(?:print(?:ed|ing)?|pdf|a[0-7]|dl)\b/i.test(t.brief || "") : !!t.print, size: t.size || "", at: t.edited || t.at, texts: t.texts || [], by: t.by || "", brief: t.brief || "" });
    if (out.length >= (n || 6)) break;
  }
  return out;
}
/** the one Tim means (pure) */
function pick(pieces, words) {
  const P = pieces || []; if (!P.length) return null;
  const w = String(words || "").toLowerCase(), plain = (s) => String(s || "").toLowerCase().replace(/\.bgi$/, "").replace(/\b(?:poster|flyer|card|business card|design|banner|logo)\b/g, " ").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  const flat = " " + w.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ") + " ";
  const named = P.filter((p) => { const t = plain(p.title); return t.length > 2 && flat.includes(" " + t + " "); });
  const DB = require("./designBrief"), said = /\b(?:the|that|my|our|this|his|your|last|previous|first|other)\s+(?:(?:last|previous|first|other|same)\s+)?((?:business |greeting |birthday )?[a-z]+)\b/gi; let kind = "";
  for (const m of w.matchAll(said)) { const k = DB.kindOf(m[1]); if (k && P.some((p) => p.kind === k)) { kind = k; break; } }
  let L = named.length ? named : P; if (kind && L.some((p) => p.kind === kind)) L = L.filter((p) => p.kind === kind);
  return (/\b(?:the one before|before (?:that|last)|second last|previous one)\b/.test(w) && L[1]) || L[0];
}
/** "add it to jason's design": the newest piece a director asked for. T = his memory as text, for the pieces from before it was kept with them (pure) */
function madeFor(pieces, name, words, T) {
  const first = String(name || "").trim().split(/\s+/)[0]; if (first.length < 3 || !new RegExp("\\b" + first.replace(/[^\p{L}\p{N}]/gu, "") + "(?:['’]?s)?\\b(?!\\s*,)", "iu").test(String(words || ""))) return null;
  const P = pieces || [], own = P.filter((p) => String(p.by || "").toLowerCase() === String(name).toLowerCase()); if (own.length) return pick(own, words);
  const flat = (s) => String(s || "").toLowerCase().replace(/\s+/g, " "), t = flat(T), old = t ? P.filter((p) => p.brief && flat(p.brief).length > 12 && t.includes(flat(p.brief).slice(0, 90))) : []; return old.length ? pick(old, words) : null;
}
function remember(core, id, more, project) {
  const t = DT().list(core, project).find((x) => x.id === id); if (!t) return null;
  return DT().save(core, Object.assign({}, t, more || {}, { edited: Date.now() }), project);
}
function beforeOf(bgi) { const f = BF().file("bgi", bgi); return path.join(path.dirname(f), ".before", path.basename(f)); }
function backup(bgi) { const f = BF().file("bgi", bgi), b = beforeOf(bgi); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b); return b; }
function restore(bgi) {
  const f = BF().file("bgi", bgi), b = beforeOf(bgi); if (!fs.existsSync(b)) throw new Error(`there is no earlier version of ${bgi} to put back`);
  const now = fs.readFileSync(f); fs.copyFileSync(b, f + ".part"); fs.renameSync(f + ".part", f); fs.writeFileSync(b, now); return true;   // asked again = the change is back
}
const ago = (at, now) => { const m = Math.max(0, Math.round((now - at) / 60000)); return m < 2 ? "just now" : m < 60 ? m + " minutes ago" : m < 36 * 60 ? Math.round(m / 60) + " hours ago" : Math.round(m / 1440) + " days ago"; };
/** what the designer is told (pure) */
function block(pieces, now) {
  const P = (pieces || []).slice(0, 5); if (!P.length) return "";
  return "PIECES YOU MADE (kept in bitGen - you can open and CHANGE any of them; the first is your last job):\n"
    + P.map((p, i) => `${i + 1}. "${p.title}" - ${p.kind}${p.size ? ", " + p.size : ""}${p.print ? ", for print" : ""}${p.by ? `, made for ${p.by} ("${p.by.split(" ")[0]}'s design")` : ""}, ${ago(p.at, +(now || Date.now()))}${p.texts.length ? "; on it: " + p.texts.slice(0, 8).map((t) => `${t.name} "${String(t.text).slice(0, 60)}"`).join(", ") : ""}`).join("\n")
    + "\nTO CHANGE one of them (words, a colour, bigger / smaller, moved, something added or taken out, another picture, put back as it was) write a line of its own at the end of your answer, exactly like this:\n"
    + "EDIT: <its title> | <every change Tim asked for, with the exact words>\n"
    + "The piece stays as it is apart from that, and its print PDF is made again. A change to a piece you made is ALWAYS an EDIT line, never a DESIGN line (DESIGN makes a new piece - for \"another one\", \"a new version\" or a different piece). "
    + "If Tim does not say which piece, it is your last job. If he only says he wants changes, ask what to change.";
}
module.exports = { list, pick, madeFor, remember, backup, restore, block, fileOf };
