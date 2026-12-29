// bitGen Studio — lib/head3d.js (3.574.0): a character's 3D HEAD, kept with the character (characters/<id>/bitgen/head3d.json).
// Tim (29 Dec): "https://github.com/1038lab/ComfyUI-GNM, can we add something like to to our character creator?" The head itself is worked
// out on the page (static/head3d.js); here: keep / read it, its guide pictures for the image model (images/head3d_*.png - written over,
// not a new asset each time), the character's face picture beside it, and what the profile says they look like.
"use strict";
const fs = require("fs"), path = require("path");
const C = () => require("./characters"), core = () => require("./core");
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const fileOf = (name, project) => path.join(C().charDir(name, project), "bitgen", "head3d.json");
function clean(S) { const o = require("../static/head3d.js").clean(S); o.at = new Date().toISOString(); if (S && typeof S.from_picture === "string") o.from_picture = path.basename(S.from_picture).slice(0, 200); return o; }
function read(name, project) {
  const p = name ? C().readProfile(name, project) : null; if (!p) return { character: null, head: null, look: "", picture: null };
  let head = null; try { head = JSON.parse(fs.readFileSync(fileOf(p.name, project), "utf8")); } catch { /* none yet */ }
  return { character: p.name, head, look: words(p), picture: (p.images || [])[0] || null };
}
/** who they are in a few words, for the picture's prompt (pure) */
function words(p) {
  const who = { she: "woman", he: "man" }[String(p.pronouns || "").toLowerCase().split("/")[0]] || "person", age = String(p.age || "").trim();
  const notes = String(p.notes || "").replace(/\s+/g, " ").trim().slice(0, 300);
  return ("a " + (/^\d+$/.test(age) ? age + "-year-old " : age ? age + " " : "") + who).replace(/^a (8|11|18)(?=\d*-)/, "an $1") + (notes ? ", " + notes : "");
}
function keep(name, S, project) {
  const p = C().readProfile(name, project); if (!p) throw bad("save the character first (✏ a name, then Save) - the head is kept with it", 404);
  const f = fileOf(p.name, project); fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!S) { try { fs.rmSync(f); } catch { /* none */ } return { character: p.name, head: null }; }
  const o = clean(S), t = f + ".new"; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, f); return { character: p.name, head: o };
}
const slug = (s) => String(s || "head").normalize("NFC").replace(/[^\p{L}\p{N}._ -]+/gu, "_").replace(/\s+/g, "_").slice(0, 60) || "head";
/** a guide picture for the image model, in the project's images */
function guide(name, buf, what) {
  if (!Buffer.isBuffer(buf) || buf.length < 100 || buf.slice(0, 8).toString("hex") !== "89504e470d0a1a0a") throw bad("the picture must be a PNG");
  const c = core(); c.ensureProject(c.getProject()); const dir = c.pDir("images"); fs.mkdirSync(dir, { recursive: true });
  const n = "head3d_" + slug(name) + (what ? "_" + slug(what) : "") + ".png"; fs.writeFileSync(path.join(dir, n), buf); return { name: n };
}
/** the character's own face picture beside it (their first picture) */
function face(name, project) {
  const p = C().readProfile(name, project), f = p && (p.images || [])[0]; if (!f) throw bad("this character has no picture yet", 404);
  const from = path.join(C().charDir(p.name, project), path.basename(f)); if (!fs.existsSync(from)) throw bad("the picture " + f + " is not in the character's folder", 404);
  const c = core(); c.ensureProject(c.getProject()); const dir = c.pDir("images"); fs.mkdirSync(dir, { recursive: true });
  const n = "head3d_" + slug(p.name) + "_face" + path.extname(f).toLowerCase(); fs.copyFileSync(from, path.join(dir, n)); return { name: n };
}
module.exports = { read, keep, guide, face, clean, words };
