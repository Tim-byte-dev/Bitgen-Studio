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

/** the place kept on a scene row (pure) - undefined when there is none */
function safePlace(p) {
  if (!p || typeof p !== "object") return undefined;
  const loc = clip(p.loc, 60).replace(/[^\w-]/g, "");
  if (!loc) return undefined;
  const sub = clip(p.sub, 60).replace(/[^\w-]/g, "");
  return { loc, sub: sub || undefined, label: clip(p.label, 80) || undefined, file: p.file ? path.basename(String(p.file)).slice(0, 80) : undefined };
}

const thingsOf = (s, A) => (s.assets || []).map((id) => ((A || []).find((a) => a.id === id) || {}).name).filter(Boolean);
/** the picker's list */
function choices() {
  const A = E().assets();
  return E().locations().map((l) => ({ id: l.id, name: l.name, kind: l.kind || "", subs: (l.subs || []).map((s) => ({ id: s.id, name: s.name,
    pics: (s.media || []).filter((m) => m.type === "image").length, things: thingsOf(s, A).slice(0, 12) })) }));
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

/** set (or clear, loc "") scene n's place - its picture into the scene's pictures */
function pick(project, n, locId, subId) {
  const S = require("./scenes"), SR = require("./sceneRefs");
  const st = S.load(project), r = S.at(st, n);
  if (!r) throw bad(`no scene ${n}`, 404);
  const old = safePlace(r.place);
  if (old && old.file && (r.refs || []).some((x) => x.file === old.file)) SR.remove(project, r, old.file);
  if (!locId) { r.place = undefined; S.save(st, project); return { row: r, note: `scene ${r.n}: no 🌍 place` }; }
  const l = E().locById(String(locId));
  if (!l) throw bad("no such location in 🌍 Environments", 404);
  const s = subId ? (l.subs || []).find((e) => e.id === String(subId)) : null;
  if (subId && !s) throw bad(`${l.name} has no such part`, 404);
  const label = l.name + (s ? " - " + s.name : "");
  r.place = { loc: l.id, sub: s ? s.id : undefined, label };
  let note = `scene ${r.n} is set in ${label}`;
  const pic = bestPic(l, s, (r.prompt || []).join(" "));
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
      + "\nWHERE EACH SCENE IS SET:\n" + where.join("\n");
  }
  if (!locs.length) return "";
  return "\n\nPLACES YOU MAY SET SCENES IN - the user's 🌍 library (real places with pictures). When the story fits one, use it and its parts, "
    + "with the SAME words every time; the things in brackets are there:\n"
    + locs.slice(0, MAX_PLACES).map((l) => locLines(l, A).join("\n")).join("\n");
}

/** one scene's place, for a rewrite of that scene (pure) */
function sceneNote(row, L, A) {
  const p = safePlace(row && row.place); if (!p) return "";
  const l = (L || []).find((x) => x.id === p.loc); if (!l) return "";
  const s = p.sub ? (l.subs || []).find((e) => e.id === p.sub) : null;
  const th = s ? thingsOf(s, A) : [];
  return `\n\nTHIS SCENE IS SET IN: ${l.name}${s ? " - " + s.name : ""}${(s && s.description) || l.description ? ": " + clip((s && s.description) || l.description, 200) : ""}`
    + (th.length ? ` (things there: ${th.slice(0, 10).join(", ")})` : "") + ". Keep it there unless the instruction moves it; describe it with those words.";
}

const disk = () => { let L = [], A = []; try { L = E().locations(); A = E().assets(); } catch (e) { L = []; A = []; } return { L, A }; };
function forProject(project) { try { const { L, A } = disk(); return writerNote(require("./scenes").load(project).list, L, A); } catch (e) { return ""; } }
function forScene(project, n) { try { const S = require("./scenes"), { L, A } = disk(); return sceneNote(S.at(S.load(project), n), L, A); } catch (e) { return ""; } }

module.exports = { safePlace, choices, bestPic, pick, writerNote, sceneNote, forProject, forScene, MAX_PLACES };
