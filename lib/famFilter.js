/* bitGen Studio — lib/famFilter.js (2.788.0): BASIC SETTINGS' OVERRIDE LISTS SHOW WHAT FITS THE PICKED STYLE.
 * Tim (verbatim): "in the model and lora lists in overide settings, filter the list by the syle selected in the prompt
 * docker dropdowns family of models and the type (image/image-edit/video)"
 *
 *   rule(style, kind) -> {kind, style, arch, families, labels, type}
 *       the families whose files load in that style's workflow (an image style: every family with its architecture,
 *       lib/modelCards.FAMILIES; a video style: MiniMax H3 / LTX / Wan) and the type - "video", "image edit" (an edit /
 *       Kontext / inpaint / fill style, or a family that only edits) or "image". families [] = nothing to filter by.
 *   typeOf(style, kind) -> "video" | "image edit" | "image"
 *   info(cat, name, cards, invs) -> {family, category} - the 🧩 Model manager's card for the file (your edit > Civitai >
 *       its header > its name), else its name; a pod's "<pod name>/<file>" is judged by the file (lib/podInv.resolve)
 *   pick(files, rule) -> {fit, unknown, out}  (pure) files [{name, family, category}]:
 *       fit     the family is one of the rule's; of those, the ones of the rule's type when there are any (FLUX.2 Klein's
 *               edit style keeps its picture models - its family has no edit file)
 *       unknown no family to judge by ("" / other) - kept, listed after the fitting ones
 *       out     another family, or the family's other type
 * Pure parts: scripts/test-famfilter788.js. Route: routes/famFilter.js. Page: static/famfilter.js.
 */
"use strict";
const MC = require("./modelCards");

const VIDEO_FAMILY = [[/^minimax-h3/, "h3"], [/^ltx/, "ltx"], [/^wan/, "wan"], [/hunyuan/, "hunyuan"], [/^pan2$/, "pan2"], [/^longcat/, "longcat"]];
const EDIT_RE = /edit|kontext|inpaint|(^|[^a-z])fill([^a-z]|$)|instruct-?pix/i;
const norm = (s) => String(s || "").replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
const unknownFam = (f) => !f || f === "other";

function familiesOf(style, kind) {
  const arch = String((style && style.arch) || "");
  if (!arch) return [];
  if (kind === "video") { const m = VIDEO_FAMILY.find(([re]) => re.test(arch)); return m ? [m[1]] : []; }
  return Object.keys(MC.FAMILIES).filter((k) => { const F = MC.FAMILIES[k]; return F.arch === arch && !F.kind; });
}
function typeOf(style, kind) {
  if (kind === "video") return "video";
  const s = style || {}, words = [s.name, s.workflow, s.role].filter(Boolean).join(" ");
  if (EDIT_RE.test(words)) return "image edit";
  const fams = familiesOf(s, kind);
  if (fams.length && fams.every((k) => MC.FAMILIES[k].category === "image edit")) return "image edit";
  return "image";
}
function rule(style, kind) {
  const k = kind === "video" ? "video" : "image", families = familiesOf(style, k);
  return { kind: k, style: (style && style.name) || "", id: (style && style.id) || "", arch: String((style && style.arch) || ""),
    families, labels: families.map((f) => MC.FAMILIES[f].label), type: typeOf(style, k) };
}

/** a file's family + type: its card, else its name (pure when cards / invs are given) */
function info(cat, name, cards, invs) {
  let n = String(name || "");
  try { const PI = require("./podInv"); const ref = PI.resolve(n, invs || [], null); if (ref) n = ref.rel; } catch { /* no pods */ }
  const want = norm(n), c = (cards || []).find((x) => x && (!cat || !x.cat || x.cat === cat || (cat !== "loras" && x.cat !== "loras"))
    && (norm(x.name) === want || norm(x.name).endsWith("/" + want) || want.endsWith("/" + norm(x.name))));
  if (c && c.family) return { family: c.family, category: c.category || MC.categoryOf(c.family, { name: n }) };
  const fam = MC.nameFamily(n) || "";
  return { family: fam, category: fam ? MC.categoryOf(fam, { name: n }) : "" };
}

function pick(files, r) {
  const L = files || [], fams = (r && r.families) || [];
  if (!fams.length) return { fit: L.slice(), unknown: [], out: [] };
  const fam = [], unknown = [], out = [];
  for (const f of L) (unknownFam(f.family) ? unknown : fams.includes(f.family) ? fam : out).push(f);
  // 2.798.0 (Tim: "drop the split because some image models like klein can edit as well as generate"): every file of the family -
  // picture and edit models alike (rule.type is still worked out, no longer used to narrow)
  return { fit: fam, unknown, out };
}

/** 3.408.1 (Tim, 16 Dec: "in modelmanager when overide settings is checked and a model is picked, change the style in the prompt docker to a
 *  style that suits the model"): the style for a model card - the reverse of rule(). card = {family, category, name, place}; kind = "image" |
 *  "video"; current = the prompt docker's style id. -> {id, name, why, keep} | {id: "", why} (pure)
 *    fits      familiesOf(style, kind) has the card's family (a chain style, a character-swap style never)
 *    keep      the current style already fits - nothing changes
 *    must      run where the model is (a pod card -> a pod style, else a style on this computer) and be its type (an edit model -> an
 *              edit style, a picture model -> not an edit / inpaint style) - else none: the style stays and the reason says so
 *    ranked    the style's own model is this file > the style's name is the family's ("Pony", "Illustrious") > not an img2img style (it
 *              needs a picture to start from) > the list's order */
function styleFor(styles, card, kind, current) {
  const k = kind === "video" ? "video" : "image", c = card || {}, fam = String(c.family || "");
  if (unknownFam(fam)) return { id: "", why: "the model's family is not known" };
  const fits = (styles || []).filter((st) => st && st.id && !st.chain && !st.swap && familiesOf(st, k).includes(fam));
  if (!fits.length) return { id: "", why: `no ${k} style for ${(MC.FAMILIES[fam] || {}).label || fam} models` };
  const label = (MC.FAMILIES[fam] || {}).label || fam;
  if (c.place === "openrouter") return { id: "", why: "an OpenRouter model has no prompt docker style of its own" };
  const remote = c.place === "runpod", edit = k === "image" && String(c.category || "") === "image edit";
  const ok = fits.filter((st) => (String(st.runs_on || "local") === "remote") === remote && (k !== "image" || (typeOf(st, k) === "image edit") === edit));
  if (!ok.length) return { id: "", why: `no ${label} ${k === "video" ? "video" : edit ? "picture edit" : "picture"} style ${remote ? "on RunPod" : "on this computer"} - ✚ New style makes one from the model` };
  const cur = ok.find((st) => st.id === current);
  if (cur) return { id: cur.id, name: cur.name, why: "the style already fits", keep: true };
  const base = (n) => norm(n).split("/").pop();
  const famWords = [fam, label].map((w) => String(w).toLowerCase()).filter((w) => w.length > 2);
  const i2i = (st) => /(^|[^a-z])(i2i|img2img)([^a-z]|$)/i.test(String(st.name || "") + " " + String(st.workflow || ""));
  const score = (st, i) => (st.model && c.name && base(st.model) === base(c.name) ? 50 : 0) + (famWords.some((w) => String(st.name || "").toLowerCase().includes(w)) ? 20 : 0) - (i2i(st) ? 40 : 0) - i / 1000;
  const best = ok.map((st, i) => ({ st, s: score(st, i) })).sort((a, b) => b.s - a.s)[0].st;
  return { id: best.id, name: best.name, why: "fits " + label + " models" };
}

/** live: the cards of this computer's models + LoRAs (the Model manager's scan, cached there) */
function cards() {
  try { const d = MC.list(); return ((d && d.models) || []).concat((d && d.loras) || []); } catch { return []; }
}
function invs() { try { return require("./podInv").live(); } catch { return []; } }

module.exports = { familiesOf, typeOf, rule, info, pick, styleFor, cards, invs, EDIT_RE };
