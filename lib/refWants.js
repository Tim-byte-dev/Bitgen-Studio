// bitGen Studio — lib/refWants.js (3.499.0): 🖼 "CAN I HAVE THAT?" - a character asks Tim for something it likes in his reference pictures.
// Tim (22 Dec, verbatim): "let the characters look through the reference pictures, if they like something they ask, can i have (reference
// picture) and user can agree or disagree, if user agrees add to assets or wardrobe if it is clothing automatically for that character".
// Every talk already SEES the reference docker (lib/refDocker.js talkBlock, 3.490.0). Now:
//   block(L, asked)     the rule for its system prompt: it may ask (in its own words) for ONE thing it does not have, then a line
//                       "WANT: <picture n> | <the thing> | wear | own"; what it asked before and Tim's answers (never asked again) (pure)
//   parse(reply, L)     -> {text (the WANT line out), want: {n, file, thing, kind} | null} - a picture that is in the docker (pure)
//   kindOf(thing, said) "wear" (clothing -> 👗 wardrobe) | "own" (🎒 assets): its own word, else the clothing words (pure)
//   asked(dir) / ask(dir, want, ref, now)   characters/<id>/bitgen/wants.json - one ask per picture + thing; -> the record or null
//   decide(dir, id, yes, now)   ✓ = the line into wardrobe.info / assets.info (its 🏷 id - lib/characterItems.js) + the picture on it
//                       (lib/characterPictures.js, its 👁 look kept) -> {status, file, line}; ✗ = remembered, never asked again
// The page shows the ask as a card under the reply (static/refwant.js); POST /api/characters/refwant (routes/refWants.js).
"use strict";
const fs = require("fs");
const path = require("path");

const WEARABLE = () => require("./characterOwn").WEARABLE;
const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 80);
const words = (s) => String(s || "").toLowerCase().match(/[a-z][a-z-]+/g) || [];

/** what it is: "wear" or "own" */
function kindOf(thing, said) {
  const s = String(said || "").toLowerCase().trim();
  if (/^(wear|wearing|clothing|clothes|wardrobe|outfit|garment)$/.test(s)) return "wear";
  if (/^(own|asset|assets|thing|object|item|have)$/.test(s)) return "own";
  const W = WEARABLE(); return words(thing).some((w) => W.includes(w) || W.includes(w.replace(/s$/, ""))) ? "wear" : "own";
}
const sayStatus = (a) => a.status === "yes" ? "he said yes - it is yours now (in your " + (a.kind === "wear" ? "wardrobe" : "things") + ")"
  : a.status === "no" ? "he said no - do not ask for it again" : "waiting for his answer - do not ask again";
/** the rule (only when the docker has pictures) */
function block(L, asked) {
  if (!L || !L.length) return "";
  const A = (asked || []).slice(-12);
  return "ASKING TIM FOR SOMETHING IN HIS PICTURES: if you genuinely like something in one of those reference pictures that you do not have - "
    + "a piece of clothing you would wear, or a thing you would own - you may ask him for it in your own words (\"can I have that red dress?\"). "
    + "At most one thing in a reply, only when it fits the talk, and not in every talk. When you ask, end your reply with ONE line:\n"
    + "WANT: <picture number> | <the thing, a few words> | wear (clothing) or own\n"
    + "He answers yes or no on a card - you do not have it until he says yes."
    + (A.length ? "\nWhat you asked him for before:\n" + A.map((a) => `- ${a.thing} (${a.file}): ${sayStatus(a)}`).join("\n") : "");
}
/** its WANT line -> the want (a picture in the docker), the line taken out */
function parse(reply, L) {
  const keep = []; let want = null;
  for (const l of String(reply || "").split(/\r?\n/)) {
    const m = /^\s*[*_`>•-]*\s*\**\s*WANT\s*\**\s*:\s*(.+)$/i.exec(l);
    if (!m) { keep.push(l); continue; }
    if (want) continue;
    const c = m[1].replace(/[*_`]+/g, "").split("|").map((x) => x.trim());
    const n = parseInt((/(\d+)/.exec(c[0] || "") || [])[1], 10), r = (L || []).find((x) => x.n === n);
    const thing = clip((c[1] || "").replace(/^(the|a|an|that|this|your)\s+/i, ""), 80);
    if (r && thing) want = { n, file: r.file, thing, kind: kindOf(thing, c[2]) };
  }
  return { text: keep.join("\n").trim(), want };
}

/* ---- the asks (characters/<id>/bitgen/wants.json) */
const fileOf = (dir) => path.join(dir, "wants.json");
function asked(dir) { try { const a = JSON.parse(fs.readFileSync(fileOf(dir), "utf8")); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function save(dir, a) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(fileOf(dir), JSON.stringify(a.slice(-60), null, 1)); }
const same = (a, b) => a.file === b.file && words(a.thing).slice(-1)[0] === words(b.thing).slice(-1)[0];
/** a new ask - once per picture + thing (a yes, a no or one waiting all count) -> the record, or null when asked before */
function ask(dir, want, ref, now) {
  if (!want || !want.file || !want.thing) return null;
  const A = asked(dir); if (A.some((a) => same(a, want))) return null;
  let size = 0; try { size = fs.statSync(ref && ref.path).size; } catch (e) { size = 0; }
  const rec = { id: "rw" + (+now || Date.now()).toString(36) + Math.floor(Math.random() * 1296).toString(36), file: want.file, n: want.n, thing: want.thing,
    kind: want.kind, look: clip(ref && (ref.look || ref.desc), 300), size, at: new Date(+now || Date.now()).toISOString(), status: "asked" };
  A.push(rec); save(dir, A); return rec;
}
/** a line into wardrobe.info / assets.info (its words exactly - a red dress is new even when she has a dress) -> the line (with its 🏷 id) */
function addLine(dir, file, thing, now) {
  const N = require("./characterNotes"), p = path.join(dir, file);
  let head = ["# " + (file === "wardrobe.info" ? "what I wear" : "what I own")], lines = [];
  try { const pi = N.parseInfo(fs.readFileSync(p, "utf8")); head = pi.head.length ? pi.head : head; lines = pi.lines; } catch (e) { /* a new file */ }
  const t = String(thing).toLowerCase();
  if (!lines.some((l) => String(l.text || "").toLowerCase() === t && /Tim's reference picture/.test(l.detail || ""))) {
    lines.push({ text: thing, detail: "from Tim's reference picture", date: new Date(+now || Date.now()).toISOString().slice(0, 10) });
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(p, N.infoText(head, lines));
  }
  let withIds = []; try { withIds = require("./characterItems").sync(dir, file); } catch (e) { withIds = []; }
  return [...withIds].reverse().find((l) => String(l.text || "").toLowerCase() === t) || { text: thing };
}
/** Tim's ✓ / ✗. refPath = the picture in the reference docker now (it may have gone: then the line still comes, without a picture) */
function decide(dir, id, yes, refPath, now) {
  const A = asked(dir), a = A.find((x) => x.id === id);
  if (!a) throw Object.assign(new Error("that ask is not there any more"), { status: 404 });
  if (a.status !== "asked") return { status: a.status, already: true, thing: a.thing, kind: a.kind };
  a.status = yes ? "yes" : "no"; a.decided = new Date(+now || Date.now()).toISOString();
  let line = null, picture = null;
  if (yes) {
    const file = a.kind === "wear" ? "wardrobe.info" : "assets.info";
    line = addLine(dir, file, a.thing, now);
    if (refPath && fs.existsSync(refPath)) {
      try {
        const P = require("./characterPictures");
        picture = P.add(dir, file, a.thing, refPath, a.file, now, line && line.id);
        if (a.look) P.setLooks(dir, picture.id, a.look);
      } catch (e) { picture = null; a.pictureError = e.message; }
    }
    a.note = file;
  }
  save(dir, A);
  return { status: a.status, thing: a.thing, kind: a.kind, file: a.note || "", line, picture: picture ? { id: picture.id, file: picture.file } : null };
}
module.exports = { kindOf, block, parse, asked, ask, decide, addLine };
