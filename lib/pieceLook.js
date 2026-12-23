// bitGen Studio — lib/pieceLook.js (3.530.0): 👁 A DESIGNED PIECE LOOKED AT - for the creative director (lib/directorJason.js). A piece's .bgi carries its picture
// (preview.png - ext/imageeditdock/pcbgi.js); the model that sees (the chat model's own eyes, else the vision model - lib/captioner.js) says what is really
// there: what the eye meets first, what is hard to read, what looks wrong. Kept until the piece changes (designs/_looks.json).
//   previewOf(bgi) -> Buffer | null    look(core, piece, {project, describe, budgetMs}) -> {seen, facts}    facts(piece, theme) (pure)
"use strict";
const fs = require("fs"), path = require("path");
const ASK = "You are looking at a finished design (a poster, flyer, card, logo …) for its creative director. In 4-6 short sentences say only what you really see: what the eye meets first; the pictures, their light and mood; the main colours; the words, their order and size; anything that is hard to read, "
  + "too small, crowded, cut off, covered, crooked or empty; and the feeling it gives. No praise, no advice.";
async function previewOf(bgi) {
  try { const z = await require("jszip").loadAsync(fs.readFileSync(require("./bgFiles").file("bgi", bgi))), f = z.file("preview.png"); return f ? await f.async("nodebuffer") : null; } catch (e) { return null; }
}
/** what bitGen knows about it (pure) */
function facts(piece, theme) {
  const p = piece || {}, t = theme || {}, L = [`"${p.title}" - ${p.kind || "piece"}${p.size ? ", " + p.size : ""}${p.print ? ", for print" : ""}`];
  if ((p.texts || []).length) L.push("the words on it: " + p.texts.slice(0, 16).map((x) => `${x.name} "${String(x.text).slice(0, 120)}"`).join("; "));
  if ((t.palette || []).length) L.push("its colours: " + t.palette.slice(0, 5).join(", ")); if ((t.fonts || []).length) L.push("its fonts: " + t.fonts.join(", "));
  if (t.brief) L.push("what was asked for: " + String(t.brief).slice(0, 500));
  return L.join("\n");
}
async function look(core, piece, o) {
  const x = o || {}, DT = require("./designTheme"), C = core || require("./core"), rec = DT.list(C, x.project).find((t) => t.id === piece.id), out = { facts: facts(piece, rec), seen: "" };
  let key = ""; try { const s = fs.statSync(require("./bgFiles").file("bgi", piece.bgi)); key = `${piece.bgi}|${s.size}|${Math.round(s.mtimeMs)}`; } catch (e) { return out; }
  const cf = path.join(DT.dir(C, x.project), "_looks.json"); let cache = {}; try { cache = JSON.parse(fs.readFileSync(cf, "utf8")) || {}; } catch (e) { cache = {}; }
  if (cache[key]) { out.seen = cache[key]; return out; }
  const png = await previewOf(piece.bgi); if (!png) return out;
  const tmp = path.join(require("os").tmpdir(), `piece-look-${process.pid}-${Date.now()}.png`); let timer = null;
  try {
    fs.writeFileSync(tmp, png); const describe = x.describe || ((files) => require("./captioner").describe(C, files));
    const d = await Promise.race([describe([{ path: tmp, mimetype: "image/png", originalname: "piece.png", max_tokens: 320, prompt: ASK }]), new Promise((ok) => { timer = setTimeout(() => ok(null), x.budgetMs || 120000); })]);
    const s = String((d && d[0]) || "").replace(/\s+/g, " ").trim().slice(0, 1600);
    if (s.length > 20 && !/^(?:error|sorry|i can'?t)|returned nothing/i.test(s)) { out.seen = s; const keep = Object.entries(cache).filter(([k]) => !k.startsWith(piece.bgi + "|")).slice(-30); keep.push([key, s]); try { fs.writeFileSync(cf, JSON.stringify(Object.fromEntries(keep), null, 1)); } catch (e) { /* looked at again next time */ } }
  } catch (e) { out.why = String((e && e.message) || e).slice(0, 200); /* no model that sees: the facts */ }
  finally { clearTimeout(timer); try { fs.unlinkSync(tmp); } catch (e) { /* gone */ } }
  return out;
}
module.exports = { ASK, previewOf, facts, look };
