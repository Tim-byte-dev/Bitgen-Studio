// bitGen Studio — 🖼 every character SEES the reference docker (3.490.0). Tim (21 Dec): "yes, please let all characters see whats in the
// reference docker, it will be more useful than explaining some content. if i want my logo, he can get if from the reference docker".
// The reference docker is kept in the project as it changes (static/refkeep.js -> <project>/reference/images + the .prj manifest), so the
// server reads what is in it now:
//   list(core, project)          -> [{n, file, path, desc, role}] the pictures in the docker, in its order (their files on disk)
//   looks(core, list, o)         -> the same list, each with `look` = what the picture shows: Tim's own words under it, else the 👁 vision
//                                   model's one sentence (lib/captioner.js; cached in reference/images/_looks.json by name + size + time,
//                                   within a time budget - a picture not described in time goes by its name)
//   talkBlock(list)              what a character's model is told in a talk (lib/characterMind.js) (pure)
//   designPictures(list)         the pictures for a 🎯 design (lib/editorAgentTools.js -> lib/designTheme.js) - served at /projrefs/images/<name> (pure)
"use strict";
const fs = require("fs");
const path = require("path");
const IMG = /\.(png|jpe?g|webp|gif|bmp)$/i;
const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 200);

function list(core, project) {
  const C = core || require("./core"), p = project || C.getProject();
  let data = null; try { data = require("./durableFile").readJson(C.prjPath(p)); } catch (e) { data = null; }
  const imgs = (data && data.references && Array.isArray(data.references.images)) ? data.references.images : [];
  const dir = path.join(C.projDir(p), "reference", "images"), out = [];
  for (const m of imgs) {
    const file = path.basename(String((m && m.file) || "")); if (!file || !IMG.test(file)) continue;
    const f = path.join(dir, file); if (!fs.existsSync(f)) continue;
    out.push({ n: out.length + 1, file, path: f, desc: clip(m.desc, 300), role: String((m && m.role) || "").slice(0, 30) });
    if (out.length >= 12) break;
  }
  return out;
}
const failed = new Map();   // key -> when the 👁 model could not describe it (not asked again for 10 minutes - a talk never waits on it twice)
const FAIL_MS = 10 * 60 * 1000;
const cacheFile = (list0) => (list0.length ? path.join(path.dirname(list0[0].path), "_looks.json") : "");
const keyOf = (r) => { try { const s = fs.statSync(r.path); return `${r.file}|${s.size}|${Math.round(s.mtimeMs)}`; } catch (e) { return r.file; } };
async function looks(core, list0, o) {
  const x = o || {}, L = (list0 || []).map((r) => Object.assign({}, r)); if (!L.length) return L;
  const cf = cacheFile(L); let cache = {}; try { cache = JSON.parse(fs.readFileSync(cf, "utf8")) || {}; } catch (e) { cache = {}; }
  const t0 = Date.now(), budget = x.budgetMs != null ? x.budgetMs : 25000, describe = x.describe || ((files) => require("./captioner").describe(core || require("./core"), files));
  let changed = false, asked = 0;
  for (const r of L) {
    if (r.desc) { r.look = r.desc; continue; }
    const k = keyOf(r); if (cache[k]) { r.look = cache[k]; continue; }
    if (x.describeNone || Date.now() - t0 > budget || (failed.get(k) && Date.now() - failed.get(k) < FAIL_MS) || (x.max != null && asked >= x.max)) continue;
    asked++;
    try {
      const d = await Promise.race([describe([{ path: r.path, mimetype: /\.png$/i.test(r.file) ? "image/png" : /\.webp$/i.test(r.file) ? "image/webp" : "image/jpeg", max_tokens: 120,
        prompt: "Describe this picture in one short sentence - what it is (a logo, a photo of …, a drawing …), its main colours and any words in it. No \"the image shows\"." }]),
        new Promise((ok) => setTimeout(() => ok(null), Math.max(1000, budget - (Date.now() - t0))))]);
      const s = clip(String((d && d[0]) || "").replace(/^(the image shows|this (image|picture|photo) shows|it is|this is)\s*/i, ""), 240);
      if (s && !/^(error|sorry|i can'?t)/i.test(s)) { r.look = s; cache[k] = s; changed = true; } else failed.set(k, Date.now());
    } catch (e) { failed.set(k, Date.now()); /* no vision model - by its name */ }
  }
  if (changed) { try { fs.writeFileSync(cf, JSON.stringify(cache, null, 1)); } catch (e) { /* fine */ } }
  return L;
}
const nameWords = (f) => String(f || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
/** what a character's model is told - "" with an empty docker (pure) */
function talkBlock(L) {
  if (!L || !L.length) return "";
  return "TIM'S REFERENCE DOCKER - the pictures he has put in it right now (you can see them through these lines; when he says \"my logo\", "
    + "\"this photo\", \"the picture\" he means one of these - use it, don't ask him to describe it):\n"
    + L.map((r) => `<Picture ${r.n}> ${r.file}${r.role && r.role !== "object" ? " (" + r.role + ")" : ""}: ${r.look || r.desc || "(not described yet - its name: " + nameWords(r.file) + ")"}`).join("\n");
}
/** the docker's pictures for a design - real pictures the designer can place (pure) */
function designPictures(L) {
  return (L || []).map((r) => ({ src: "/projrefs/images/" + encodeURIComponent(r.file), file: r.file, desc: "Tim's reference picture " + r.n + " (" + r.file + "): " + (r.look || r.desc || nameWords(r.file)), refDocker: true }));
}
module.exports = { list, looks, talkBlock, designPictures, _failed: failed };
