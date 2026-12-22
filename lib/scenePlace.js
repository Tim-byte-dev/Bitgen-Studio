// bitGen Studio — lib/scenePlace.js (3.466.0): 🌍 A STORYBOARD SCENE IS SET IN A PLACE FROM YOUR LIBRARY.
//
// Tim (19 Dec, the aim): "build a full movie with a self writing story with a little guidance". Suggested then and picked (19 Dec): StoryBoard
// scenes pick a 🌍 library location / part (lib/envLibrary.js - environments/<Location>/<Part>/), and the screenplay writer is told the parts
// and what is in them. (Not lib/environments.js - the board's own 360° Locations, which stay as they are.)
//   row.place = {loc, sub, label, file}          the scene's place: a location's id, a part's id (none = the whole location), its words,
//                                                and which of the scene's own pictures (lib/sceneRefs.js) is the place's - the best picture
//                                                of that part (a ✨ built one first, then the one whose description fits the scene's words)
//   safePlace(p) (pure)                          the record kept on a scene row (lib/scenes.js safe / fromPlan keep it, like refs)
//   choices()                                    the picker's list: [{id, name, kind, subs: [{id, name, pics, things}]}]
//   bestPic(l, sub, words) (pure on a location)  -> {file, path, desc} | null
//   pick(project, n, loc, sub)                   sets / changes / clears (loc "") scene n's place; its picture joins the scene's pictures (the
//                                                previous place's picture goes) - on a native-audio board they ride that scene's render
//   writerNote(rows, L, A) (pure)                the screenplay writer's lines: the places the scenes are set in, their parts and the things in
//                                                them, and where each scene is set - else (none picked) the library's places it may use
//   sceneNote(row, L, A) (pure)                  ONE scene's place, for a rewrite of that scene
//   forProject(project) / forScene(project, n)   the same, read from disk
// Routes: routes/scenePlace.js (GET /api/scenes/places, POST /api/scenes/:n/place); the writer: routes/characters.js.
"use strict";
const path = require("path");

const E = () => require("./envLibrary");
const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n);
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const MAX_PLACES = 6;
// 3.501.0: the writer names the place of every scene it writes - settle() turns it into the scene's 🌍 place (and picture)
const PLACE_FIELD = "Give EVERY shot a \"place\" field naming where it is set, as \"<place> - <part>\" with the names exactly as written here "
  + "(e.g. \"place\": \"Kevins house - Kitchen\"), or a few words of your own when it is none of these.";

/** the place kept on a scene row (pure) - undefined when there is none */
function safePlace(p) {
  if (!p || typeof p !== "object") return undefined;
  const loc = clip(p.loc, 60).replace(/[^\w-]/g, "");
  if (!loc) return undefined;
  const sub = clip(p.sub, 60).replace(/[^\w-]/g, "");
  return { loc, sub: sub || undefined, label: clip(p.label, 80) || undefined, file: p.file ? path.basename(String(p.file)).slice(0, 80) : undefined,
    by: p.by === "writer" ? "writer" : undefined };   // 3.501.0: the screenplay writer chose it (the user's pick never is)
}

const thingsOf = (s, A) => (s.assets || []).map((id) => ((A || []).find((a) => a.id === id) || {}).name).filter(Boolean);
/** the picker's list */
function choices() {
  const A = E().assets();
  return E().locations().map((l) => ({ id: l.id, name: l.name, kind: l.kind || "", subs: (l.subs || []).map((s) => ({ id: s.id, name: s.name,
    pics: (s.media || []).filter((m) => m.type === "image").length, things: thingsOf(s, A).slice(0, 12), pano: !!(s.pano && s.pano.use !== false) })) }));   // 3.502.0: 🌐
}

/** the part's picture that fits the words best: a ✨ built one first, then the description's words (pure on the location) */
function bestPic(l, sub, words) {
  const s = sub || (l && E().subIn(l, words));
  if (!l || !s) return null;
  const pics = (s.media || []).filter((m) => m.type === "image");
  if (!pics.length) return null;
  const tw = new Set(String(words || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
  const score = (m) => (String(m.desc || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length > 2 && tw.has(w)).length * 2 + (m.built ? 3 : 0);
  const m = pics.slice().sort((a, b) => score(b) - score(a))[0];
  const p = E().mediaPath({ loc: l.id, sub: s.id, file: m.file });
  return p ? { file: m.file, path: p, desc: m.desc || "", sub: s } : null;
}

/** 3.502.0 (Tim: "give user option for 360 pic"): the part's 🌐 360° picture, seen through its camera (lib/placePano.js view - ffmpeg v360,
 *  the render's size), when it has one and "use" is on -> {file, path, desc, sub} | null */
function panoPic(l, sub, words) {
  const s = sub || (l && E().subIn(l, words));
  if (!l || !s || !s.pano || s.pano.use === false) return null;
  let size = null; try { const d = require("./core").getConfig().defaults || {}; size = { width: d.width, height: d.height }; } catch (e) { size = null; }
  const v = require("./placePano").view({ loc: l.id, sub: s.id }, size);
  if (!v || !v.ok) return null;
  const c = v.camera || {};
  return { file: "360_view.png", path: v.view, desc: `its 360° picture, looking ${c.yaw >= 0 ? c.yaw + "° right" : -c.yaw + "° left"}${c.pitch ? ", " + Math.abs(c.pitch) + "° " + (c.pitch > 0 ? "up" : "down") : ""}, ${c.fov}° wide`, sub: s, pano: true };
}
/** set (or clear, loc "") scene n's place - its picture into the scene's pictures */
function pick(project, n, locId, subId, o) {
  const S = require("./scenes"), SR = require("./sceneRefs");
  const st = S.load(project), r = S.at(st, n);
  if (!r) throw bad(`no scene ${n}`, 404);
  const old = safePlace(r.place);
  if (old && old.file && (r.refs || []).some((x) => x.file === old.file)) SR.remove(project, r, old.file);
  if (!locId) { r.place = undefined; r.place_said = undefined; S.save(st, project); return { row: r, note: `scene ${r.n}: no 🌍 place` }; }   // 3.501.0: cleared by the user - the writer's choice goes too
  const l = E().locById(String(locId));
  if (!l) throw bad("no such location in 🌍 Environments", 404);
  const s = subId ? (l.subs || []).find((e) => e.id === String(subId)) : null;
  if (subId && !s) throw bad(`${l.name} has no such part`, 404);
  const label = l.name + (s ? " - " + s.name : "");
  r.place = { loc: l.id, sub: s ? s.id : undefined, label, by: o && o.by === "writer" ? "writer" : undefined };
  let note = `scene ${r.n} is set in ${label}`;
  const pic = panoPic(l, s, (r.prompt || []).join(" ")) || bestPic(l, s, (r.prompt || []).join(" "));   // 3.502.0: its 🌐 360° view first
  if (pic) {
    const ext = path.extname(pic.file) || ".png";
    const out = SR.add(project, r, [{ path: pic.path, originalname: "place_" + (l.name + (s ? "_" + s.name : "")).replace(/[^\w-]+/g, "_").slice(0, 40) + ext }]);
    if (out.added.length) {
      const x = r.refs.find((y) => y.file === out.added[0]);
      if (x) x.label = ("🌍 " + label + (pic.sub && !s ? " - " + pic.sub.name : "")).slice(0, 60);
      r.place.file = out.added[0];
      note += " - its picture rides this scene" + (pic.desc ? ` (${clip(pic.desc, 80)})` : "");
    } else note += ` - its picture was not added (${(out.skipped[0] || {}).why || "?"})`;
  } else note += ` - ${s ? s.name : l.name} has no picture yet (add one in 🌍 Environments; the writer is told the place either way)`;
  S.save(st, project);
  return { row: r, note };
}

/** 3.501.0: the writer's words for a place ("Kevins house - Kitchen", "the kitchen at Kevins house", "Ocean Grill") -> {loc, sub} | null (pure
 *  on the locations): the location whose name the words carry (the longest match), then its part the rest names (subIn) */
function resolve(said, L) {
  const norm = (t) => " " + String(t || "").toLowerCase().replace(/['’]s\b/g, "s").replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  const t = norm(said); if (t.trim().length < 2) return null;
  const hits = (L || []).filter((l) => l && l.name && t.includes(norm(l.name))).sort((a, b) => b.name.length - a.name.length);
  const l = hits[0]; if (!l) return null;
  const rest = t.replace(norm(l.name), " ");
  const s = (l.subs || []).filter((x) => x && x.name && rest.includes(norm(x.name))).sort((a, b) => b.name.length - a.name.length)[0] || null;
  return { loc: l.id, sub: s ? s.id : undefined, label: l.name + (s ? " - " + s.name : "") };
}
/** 3.501.0 (Tim: the movies idea - "the writer picking each scene's place itself"): after the writer wrote, each scene whose place THE USER did
 *  not pick takes the place its shot named (row.place_said): pick(…, {by: "writer"}) - its picture joins the scene. A user's pick is never
 *  changed; a name the library does not have is left (said). -> [notes] */
function settle(project, o) {
  const S = require("./scenes"), x = o || {}, L = x.locations || E().locations(), notes = [];
  const st = S.load(project);
  for (const r of (st.list || [])) {
    if (!r || !r.place_said || r.bridge) continue;
    const cur = safePlace(r.place);
    if (cur && cur.by !== "writer") continue;                     // the user's own pick
    const w = resolve(r.place_said, L);
    if (!w) { notes.push(`scene ${r.n}: the writer set it in "${r.place_said}" - not a 🌍 place of yours (left as words)`); continue; }
    if (cur && cur.loc === w.loc && (cur.sub || undefined) === (w.sub || undefined)) continue;
    try { const p = (x.pick || pick)(project, r.n, w.loc, w.sub, { by: "writer" }); notes.push("🌍 " + p.note + " (the writer's choice)"); } catch (e) { notes.push(`scene ${r.n}: ${e.message}`); }
  }
  return notes;
}
/** 3.501.0: a board the WRITER wrote saved, then its places settled -> the board as saved (+ place_notes when the writer set places) */
function savePlaced(state, project) {
  const S = require("./scenes"), saved = S.save(state, project);
  let notes = []; try { notes = settle(project); } catch (e) { notes = []; }
  return notes.length ? Object.assign({}, S.load(project), { place_notes: notes }) : saved;
}
/** 3.501.0 (Tim: the movies idea - "a location's LoRA riding its scenes"): the 🧬 LoRAs of the scene's 🌍 place (the whole location's and
 *  its picked part's, of this kind) joined to the cast's (lib/characterLoras.js forCast) - 6 at most together, the cast first.
 *  castL = {loras [{path, weight}], triggers, notes} -> the same, with the place's (pure on the location; o.locById for tests) */
function withPlace(castL, row, kind, o) {
  const c = castL || { loras: [], triggers: [], notes: [] }, p = safePlace(row && row.place); if (!p) return c;
  let l = null; try { l = ((o && o.locById) || E().locById)(p.loc); } catch (e) { l = null; }
  if (!l || !Array.isArray(l.loras) || !l.loras.length) return c;
  const k = kind || "video", out = { ...c, loras: (c.loras || []).slice(), triggers: (c.triggers || []).slice(), notes: (c.notes || []).slice() };
  const seen = new Set(out.loras.map((x) => x.path));
  for (const e of l.loras) {
    if (!e || !e.path || seen.has(e.path) || out.loras.length >= 6) continue;
    if (e.sub && e.sub !== p.sub) continue;                      // another part's LoRA
    if (e.kind && e.kind !== "both" && e.kind !== k) continue;   // a picture-only LoRA on a video render
    seen.add(e.path); out.loras.push({ path: e.path, weight: Number.isFinite(+e.weight) ? +e.weight : 0.8 });
    if (e.trigger && !out.triggers.includes(e.trigger)) out.triggers.push(e.trigger);
    out.notes.push(`🌍 ${p.label || l.name}: LoRA ${e.path} @ ${Number.isFinite(+e.weight) ? +e.weight : 0.8}`);
  }
  return out;
}
/** one location's lines: the place, then each part with its description and the things in it (pure) */
function locLines(l, A, only) {
  const subs = (l.subs || []).filter((s) => !only || only.has(s.id));
  return [`- ${l.name}${l.kind ? " (" + l.kind + ")" : ""}${l.description ? ": " + clip(l.description, 240) : ""}`]
    .concat(subs.map((s) => { const th = thingsOf(s, A); return `  · ${s.name}${s.description ? ": " + clip(s.description, 160) : ""}${th.length ? " (things there: " + th.slice(0, 10).join(", ") + ")" : ""}`; }));
}

/** the writer's lines for the board (pure on its rows, the locations and the assets) */
function writerNote(rows, L, A) {
  const locs = L || [], byId = new Map(locs.map((l) => [l.id, l]));
  const set = (rows || []).map((r) => ({ r, p: safePlace(r && r.place) })).filter((x) => x.p && byId.has(x.p.loc));
  if (set.length) {
    const used = [...new Set(set.map((x) => x.p.loc))].slice(0, MAX_PLACES).map((id) => byId.get(id));
    const where = set.map(({ r, p }) => { const l = byId.get(p.loc), s = p.sub ? (l.subs || []).find((e) => e.id === p.sub) : null; return `- scene ${r.n}: ${l.name}${s ? " - " + s.name : ""}`; });
    return "\n\nTHE PLACES - from the user's 🌍 library; these scenes are SET there and a picture of each place rides its scene. Describe a place "
      + "with the SAME words every time it appears, from what is written here; the things in brackets ARE there - put one in a scene only "
      + "when it is in view (someone uses it, looks at it, stands beside it). Never move a scene somewhere else:\n"
      + used.map((l) => locLines(l, A).join("\n")).join("\n")
      + "\nWHERE EACH SCENE IS SET:\n" + where.join("\n")
      + (locs.length > used.length ? "\nOTHER PLACES OF THE USER'S (for the scenes not listed above): " + locs.filter((l) => !used.includes(l)).slice(0, MAX_PLACES).map((l) => l.name + ((l.subs || []).length ? " (" + l.subs.map((x) => x.name).slice(0, 6).join(", ") + ")" : "")).join("; ") : "")
      + "\n" + PLACE_FIELD;
  }
  if (!locs.length) return "";
  return "\n\nPLACES YOU MAY SET SCENES IN - the user's 🌍 library (real places with pictures). When the story fits one, use it and its parts, "
    + "with the SAME words every time; the things in brackets are there. "
    + PLACE_FIELD + "\n"
    + locs.slice(0, MAX_PLACES).map((l) => locLines(l, A).join("\n")).join("\n");
}

/** one scene's place, for a rewrite of that scene (pure) */
function sceneNote(row, L, A) {
  if (!row) return "";   // no such scene
  const p = safePlace(row && row.place);
  if (!p || p.by === "writer") {   // 3.501.0: not the user's - the writer may (re)place it
    if (!(L || []).length) return "";
    return "\n\nPLACES THIS SCENE MAY BE SET IN - the user's 🌍 library" + (p ? " (it is set in " + (p.label || "") + " now - keep it there unless the instruction moves it)" : "") + ":\n"
      + (L || []).slice(0, MAX_PLACES).map((l) => locLines(l, A).join("\n")).join("\n") + "\n" + PLACE_FIELD;
  }
  const l = (L || []).find((x) => x.id === p.loc); if (!l) return "";
  const s = p.sub ? (l.subs || []).find((e) => e.id === p.sub) : null;
  const th = s ? thingsOf(s, A) : [];
  return `\n\nTHIS SCENE IS SET IN: ${l.name}${s ? " - " + s.name : ""}${(s && s.description) || l.description ? ": " + clip((s && s.description) || l.description, 200) : ""}`
    + (th.length ? ` (things there: ${th.slice(0, 10).join(", ")})` : "") + ". Keep it there unless the instruction moves it; describe it with those words.";
}

const disk = () => { let L = [], A = []; try { L = E().locations(); A = E().assets(); } catch (e) { L = []; A = []; } return { L, A }; };
function forProject(project) { try { const { L, A } = disk(); return writerNote(require("./scenes").load(project).list, L, A); } catch (e) { return ""; } }
function forScene(project, n) { try { const S = require("./scenes"), { L, A } = disk(); return sceneNote(S.at(S.load(project), n), L, A); } catch (e) { return ""; } }

module.exports = { safePlace, choices, bestPic, panoPic, pick, resolve, settle, savePlaced, withPlace, PLACE_FIELD, writerNote, sceneNote, forProject, forScene, MAX_PLACES };
