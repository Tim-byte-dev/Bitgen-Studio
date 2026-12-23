// bitGen Studio — lib/sceneKeep.js (3.525.0): THE PICTURES OF SCENES THAT LEAVE THE BOARD STAY THEIRS.
//
// Tim: "please audit the story board". A scene's own pictures (its references, First / Last frames, 🌍 place, ✎ First frame) live in
// projects/<p>/scene_refs/<scene id>/ and its storyboard picture under the same id - and every board starts at clip_01 again. So the next
// chapter's (movie's, song's) scene 1 showed the last one's storyboard picture, and its First frame wrote over the old scene's. And a chapter
// put away with ＋ Chapter could not come back: the save that cleared the board deleted its scene files.
//   retire(project, st)          -> st with every scene under an id of its own (one_clip_01 …), its pictures moved along: before a board is
//                                   put away (＋ Chapter, Clear, New movie, Load movie, another song)
//   newId(id, chapter, taken)    the id a retired scene gets (pure)
//   bundle(project, st, dir)     the scenes' pictures into a saved movie's folder   unbundle(project, st, dir)   and back
//   rowOf(r) / wear(row, kept, shift)   what a chapter's scene file keeps of a scene, and putting it back on a loaded one (pure)
"use strict";
const fs = require("fs"), path = require("path");
const OWN = /^(clip|bridge)_\d+b*$/;                  // a board's own numbering - these repeat on every board

function newId(id, chapter, taken) {
  const s = String(id || "clip");
  if (!OWN.test(s) && !(taken && taken.has(s))) return s;                  // has an id of its own already
  const tag = String(chapter || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "main";
  let out = `${tag}_${s}`, k = 2;
  while (taken && taken.has(out)) out = `${tag}${k++}_${s}`;
  return out;
}
function retire(project, state) {
  const SR = require("./sceneRefs"), SB = require("./storyboard"), scenes = require("./scenes");
  const st = scenes.safe(state), map = new Map();
  const root = path.dirname(SR.dir(project, "x")), taken = new Set();
  try { for (const d of fs.readdirSync(root)) if (!OWN.test(d)) taken.add(d); } catch { /* no pictures yet */ }
  for (const id of SB.ids(project)) if (!OWN.test(id)) taken.add(id);
  for (const id of scenes.keptIds(project)) if (!OWN.test(id)) taken.add(id);
  for (const r of st.list) {
    const to = OWN.test(r.id) ? newId(r.id, r.chapter, taken) : r.id;
    taken.add(to); if (to === r.id) continue;
    map.set(r.id, to);
    try { const a = SR.dir(project, r.id), b = SR.dir(project, to); if (fs.existsSync(a) && !fs.existsSync(b)) fs.renameSync(a, b); } catch { /* the pictures stay where they are */ }
    SB.rename(project, r.id, to);
    r.id = to;
  }
  if (!map.size) return st;
  const to = (id) => map.get(String(id)) || id;
  st.pending = (st.pending || []).map(to);
  if (st.plan) st.plan = { ...st.plan, shots: (st.plan.shots || []).map((x) => (x && typeof x === "object" ? { ...x, id: to(x.id),
    ...(x.visual_context_source ? { visual_context_source: to(x.visual_context_source) } : {}) } : x)) };
  return st;
}

const copy = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.cpSync(a, b, { recursive: true, force: true }); };
function bundle(project, st, dir) {
  const SR = require("./sceneRefs"), SB = require("./storyboard"); let n = 0;
  for (const r of (st.list || [])) {
    const d = SR.dir(project, r.id);
    try { if (fs.existsSync(d)) { copy(d, path.join(dir, "scene_refs", path.basename(d))); n++; } } catch { /* said by the count */ }
  }
  const items = SB.list(project, st.list || []);
  for (const it of items) try { copy(path.join(SB.dir(project), it.file), path.join(dir, "storyboard", it.file)); } catch { /* gone */ }
  if (items.length) fs.writeFileSync(path.join(dir, "storyboard", "index.json"), JSON.stringify(items, null, 1));
  return { scenes: n, storyboard: items.length };
}
function unbundle(project, st, dir) {
  const SR = require("./sceneRefs"), SB = require("./storyboard"); let n = 0;
  for (const r of (st.list || [])) {
    const d = SR.dir(project, r.id), from = path.join(dir, "scene_refs", path.basename(d));
    try { if (fs.existsSync(from)) { copy(from, d); n++; } } catch { /* the rest still comes */ }
  }
  let items = []; try { items = JSON.parse(fs.readFileSync(path.join(dir, "storyboard", "index.json"), "utf8")); } catch { /* saved before 3.525.0 */ }
  for (const it of items) {
    const row = (st.list || []).find((r) => r.id === it.id), f = path.join(dir, "storyboard", path.basename(String(it.file || "")));
    if (row && fs.existsSync(f)) SB.setFromFile(project, row, f, it.label, it.style, it.prompt);
  }
  return { scenes: n, storyboard: items.length };
}

// what a scene's file carries besides its words: everything of the row but the running jobs
const NOT = new Set(["n", "id", "chapter", "prompt", "length", "seed", "job", "upjob", "lost", "tl_pending"]);
function rowOf(r) { const o = {}; for (const k of Object.keys(r || {})) if (!NOT.has(k) && r[k] !== undefined && r[k] !== "") o[k] = r[k]; if (o.status === "running") o.status = "idle"; return o; }
/** a loaded row gets back what its file kept (shift = how far its number moved: a picked frame names a scene NUMBER) */
function wear(row, kept, shift) {
  for (const [k, v] of Object.entries(kept || {})) if (!NOT.has(k)) row[k] = v;
  if (Number.isFinite(row.cont_src)) row.cont_src += shift || 0;
  return row;
}
module.exports = { OWN, newId, retire, bundle, unbundle, rowOf, wear };
