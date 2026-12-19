// bitGen Studio — lib/characterPortrait.js (3.408.3): 📸 A CHARACTER WITHOUT A PICTURE GETS ONE - made from its description.
// Tim (16 Dec, verbatim): "selfie is not working, if no photo is set for a character or no dataset is available then just generate one based
// on the characters description, then use that picture if none is set for video reference".
//
// A selfie (lib/characterSelfie.js) needs the character's LIKENESS as its reference: its first picture (profile.images[0]), else a picture
// of its dataset (characters/<id>/dataset/ - the RefMod training set). With neither, a picture style had only words to go on and a video
// style that needs a reference picture had nothing. Now the page (static/charselfie.js) first makes a PORTRAIT from the description -
// a head-and-shoulders photo, front on, plain background, so it is a good reference - with a picture style, and it is ADOPTED as the
// character's own picture (lib/characters.js addAsset: profile.images + the dataset). From then on it is the reference for its selfies, its
// video selfies and every other video of it that takes the character's picture.
//   likeness(p, project)      -> {photo (url), photoName, from: "photo" | "dataset" | ""}
//   describe(p) (pure)        -> the portrait prompt (type, age, man / woman from the pronouns, height, the look - notes / appearance -,
//                                the wardrobe; a persona's first sentence when there is no look at all)
//   pictureStyle(styles, id) (pure) -> the style to make it with: the one given when it makes pictures from words (not an edit / inpaint /
//                                chain style), else the first such style on this computer -> {id, name} | null
//   plan(name, project, styleId) -> {ok, needed, prompt, style_id, style, likeness}
//   adopt(name, output, project) -> {ok, photo, photoName}  (a finished render's output file copied in as the character's picture)
"use strict";
const fs = require("fs");
const path = require("path");
const IMG = /\.(png|jpe?g|webp)$/i;

const clean = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 400);
function genderWord(p) {
  const pr = String((p && p.pronouns) || "").toLowerCase();
  return /^she|her\b/.test(pr) ? "woman" : /^he\b|^him|his\b/.test(pr) ? "man" : "person";
}
/** the portrait prompt from what the character's profile says it looks like (pure) */
function describe(p) {
  const x = p || {}, type = String(x.type || "person");
  if (type === "animal" || type === "vehicle") {
    const what = [x.color, x.breed || x.model, x.subtype || type, x.year].filter(Boolean).map((s) => clean(s, 60)).join(" ");
    return clean(`a clear photo of ${what || "the " + type}, the whole of it in view, plain neutral background, soft even light, photographic, sharp focus`
      + (x.notes ? ", " + clean(x.notes, 400) : ""), 1200);
  }
  const age = /^\d{1,3}$/.test(String(x.age || "").trim()) ? `${String(x.age).trim()}-year-old ` : x.age ? clean(x.age, 30) + " " : "";
  const look = clean(x.notes || (x.bitgen && x.bitgen.appearance) || "", 500);
  const persona = !look && x.persona ? clean(String(x.persona).split(/(?<=[.!?])\s/)[0], 240) : "";
  return clean([`a head-and-shoulders portrait photo of a ${age}${genderWord(x)}`, look, persona && `(${persona.replace(/^you are\s+/i, "")})`,
    x.height && `${clean(x.height, 30)} tall`, x.wardrobe && `wearing ${clean(x.wardrobe, 200)}`,
    "looking at the camera, natural expression, plain neutral background, soft natural light, photographic, sharp focus, the face clearly visible"]
    .filter(Boolean).join(", "), 1400);
}
/** a style that makes a picture from words: not an edit / inpaint / Kontext / Fill style, not a ControlNet chain (pure) */
function makesPictures(st) {
  if (!st || st.chain || (st.kind && st.kind !== "image")) return false;
  try { return require("./famFilter").typeOf(st, "image") === "image"; } catch (e) { return true; }
}
function pictureStyle(styles, id) {
  const L = (styles || []).filter(Boolean), given = L.find((s) => s.id === id);
  if (given && makesPictures(given)) return { id: given.id, name: given.name };
  const local = L.find((s) => makesPictures(s) && String(s.runs_on || "local") !== "remote") || L.find(makesPictures);
  return local ? { id: local.id, name: local.name } : null;
}
const C = () => require("./characters");
const fileUrl = (name, file, dataset) => `/api/characters/${encodeURIComponent(name)}/file/${encodeURIComponent(file)}${dataset ? "?from=dataset" : ""}`;
/** its first picture, else its dataset's first picture */
function likeness(p, project) {
  const img = ((p && p.images) || [])[0];
  if (img) return { photo: fileUrl(p.name, img), photoName: img, from: "photo" };
  try {
    const d = C().datasetDir(p.name, project);
    // 3.462.0 (Tim: "the minimax skin is looking very shiny and plasticy now, it used to look good"): YOUR pictures first - its own AI
    // shots (made_*, lib/characterDatasetAuto.js) only when there is nothing else: a copy of a copy drifts to smooth, shiny skin
    const all = fs.readdirSync(d).filter((n) => IMG.test(n) && fs.statSync(path.join(d, n)).isFile()).sort(), own = all.filter((n) => !/^made_/i.test(n));
    const f = (own.length ? own : all)[0];
    if (f) return { photo: fileUrl(p.name, f, true), photoName: f, from: "dataset" };
  } catch (e) { /* no dataset */ }
  return { photo: "", photoName: "", from: "" };
}
/** 3.468.0 (Tim: "put the first 2 pics of the character in the reference docker"): its first n pictures - its own pictures (✏ the character
 *  editor) in their order, then YOUR dataset pictures (sorted), its AI shots (made_*) only when there is nothing else -> [{photo, photoName, from}] */
function likenesses(p, project, n) {
  const want = Math.max(1, n || 2), out = [], seen = new Set();
  const put = (photo, photoName, from) => { if (out.length < want && photoName && !seen.has(photoName)) { seen.add(photoName); out.push({ photo, photoName, from }); } };
  for (const img of ((p && p.images) || [])) put(fileUrl(p.name, img), img, "photo");
  if (out.length < want) try {
    const d = C().datasetDir(p.name, project);
    const all = fs.readdirSync(d).filter((f) => IMG.test(f) && fs.statSync(path.join(d, f)).isFile()).sort(), own = all.filter((f) => !/^made_/i.test(f));
    for (const f of (own.length ? own : all)) put(fileUrl(p.name, f, true), f, "dataset");
  } catch (e) { /* no dataset */ }
  return out;
}
function plan(name, project, styleId) {
  const p = C().readProfile(name, project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const lk = likeness(p, project);
  if (lk.from) return { ok: true, needed: false, likeness: lk };
  let styles = []; try { styles = require("./styles").read(require("./core").STYLES_DIR, "image"); } catch (e) { styles = []; }
  // 3.426.0: their own 🎨 picture style first (lib/characterModel.js), when it still makes pictures from words
  let own = ""; try { const CM = require("./characterModel"), mm = CM.read(require("./characterMind").mindDir(p.name, project)); own = mm.use ? mm.image_style : ""; } catch (e) { own = ""; }   // 3.430.0: only with ☑ Use their model settings
  const st = (own && pictureStyle(styles, own).id === own ? pictureStyle(styles, own) : null) || pictureStyle(styles, String(styleId || ""));
  if (!st) return { ok: false, needed: true, error: "no picture style to make a portrait with - make one in Settings ▸ Image (or 🧩 the model manager's ✚ New style)" };
  return { ok: true, needed: true, prompt: describe(p), style_id: st.id, style: st.name, likeness: lk };
}
/** where a finished render (its output file name) is: the project's output, its final folder, the project, the app's output (3.416.0:
 *  shared with lib/characterSelfie.js keep - the last selfie) */
function findOutput(base, core) {
  const proj = core.getProject();
  const dirs = [core.pDir("output"), path.join(core.projDir(proj), "final"), core.projDir(proj), core.OUTPUT_DIR].filter(Boolean);
  return dirs.map((d) => path.join(d, path.basename(String(base || "")))).find((f) => fs.existsSync(f)) || "";
}
/** a finished render (its output file name) copied in as the character's picture -> its photo url */
function adopt(name, output, project, o) {
  const p = C().readProfile(name, project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const base = path.basename(String(output || ""));
  if (!IMG.test(base)) throw Object.assign(new Error("not a picture: " + base), { status: 400 });
  const src = findOutput(base, (o && o.core) || require("./core"));
  if (!src) throw Object.assign(new Error("the portrait " + base + " is not in the project's output"), { status: 404 });
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const r = C().addAsset(p.name, src, `portrait_${stamp}${path.extname(base).toLowerCase()}`, project);
  return { ok: true, photo: fileUrl(p.name, r.file), photoName: r.file, profile: { name: r.profile.name, images: r.profile.images } };
}
module.exports = { describe, genderWord, makesPictures, pictureStyle, likeness, likenesses, plan, adopt, findOutput, fileUrl, IMG };
