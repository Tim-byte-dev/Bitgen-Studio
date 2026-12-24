// bitGen Studio — lib/mossLayout.js (3.536.0): 🧭 A PICTURE FROM SHAPES - where things go in a MOSS-Image picture. Tim (24 Dec, verbatim): "can we use shapes in image
// editor to tell moss where things are placed?"
// MOSS-Image reads a LAYOUT as its prompt: JSON with what the whole picture is and one box for each thing or line of words in it (OpenMOSS' USERGUIDE ▸ Layout
// Prompts, experimental; ComfyUI's MOSSImageLayoutPrompt node writes the same text). The image editor's shapes and texts are the boxes
// (ext/imageeditdock/pclayout.js); they come here as shares of the page and become pixels of the size that is really rendered.
//   clean(layout) (pure)            {caption, items: [{kind: object | character | text | clear, say, text, colours, box: [x, y, w, h] 0..1}]} | null
//   prompt(layout, W, H) (pure)     the JSON MOSS reads: boxes [y0, x0, y1, x1] in pixels from the middle of the picture
//   ofRegions(regions, scene) (pure) the image editor's 🔲 Zones as a layout; null when a zone carries its own LoRA (that needs the areas)
//   fits(style) (pure)              does this image style read one? (MOSS-Image, not its Edit style)
//   words(core, layout, o)          ✨ short words -> a full description for each box by the LLM; the boxes and the words in the picture stay as they are
"use strict";
const MAX = 24, clip = (t, n) => String(t == null ? "" : t).replace(/[ \t]+/g, " ").trim().slice(0, n), num = (v) => (Number.isFinite(+v) ? +v : NaN), KINDS = ["object", "character", "text", "clear"];
const CLEAR = "Calm, empty, uncluttered space with a plain even tone - nothing in it, no objects, no letters";
const fits = (s) => !!s && s.arch === "moss" && !/_edit/.test(String(s.workflow || ""));
function clean(l) {
  if (!l || typeof l !== "object" || !Array.isArray(l.items)) return null; const items = [];
  for (const q of l.items.slice(0, 60)) {
    if (!q || !Array.isArray(q.box) || q.box.length !== 4) continue; let [x, y, w, h] = q.box.map(num); if (![x, y, w, h].every(Number.isFinite)) continue;
    const x1 = Math.min(1, x + w), y1 = Math.min(1, y + h); x = Math.max(0, x); y = Math.max(0, y); if (x1 - x < 0.005 || y1 - y < 0.005) continue;
    const kind = KINDS.includes(q.kind) ? q.kind : "object", text = kind === "text" ? String(q.text || "").replace(/\r/g, "").trim().slice(0, 600) : "", say = kind === "clear" ? CLEAR : clip(q.say, 1500); if (kind === "text" ? !text : !say) continue;
    items.push({ kind, say, text, colours: (Array.isArray(q.colours) ? q.colours : []).filter((c) => /^#[0-9a-f]{6}$/i.test(String(c))).slice(0, 5), box: [x, y, x1 - x, y1 - y] }); if (items.length >= MAX) break;
  }
  return items.length ? { caption: clip(l.caption, 4000), items } : null;
}
function prompt(layout, W, H) {
  const l = clean(layout); if (!l) return ""; const lo = (v, S) => Math.floor(Math.round(v * S * 1e6) / 1e6) - Math.floor(S / 2), hi = (v, S) => Math.ceil(Math.round(v * S * 1e6) / 1e6) - Math.floor(S / 2);
  const items = l.items.map((q) => { const [x, y, w, h] = q.box, o = { label: q.kind === "clear" ? "object" : q.kind, caption: q.say || "Clear, legible lettering" }; if (q.kind === "text") o.text = q.text; if (q.colours.length) o.palette = q.colours; o.bbox = [lo(y, H), lo(x, W), hi(y + h, H), hi(x + w, W)]; return o; });
  return JSON.stringify({ summary: { caption: l.caption || l.items.filter((q) => q.kind !== "clear").map((q) => q.say || q.text).join("; ") }, items, bbox_coord_space: "abs_centralized", bbox_format: "yxyx" });
}
const PERSON = /\b(?:man|men|woman|women|girl|boy|lady|guy|person|people|child|kid|baby)\b/i;
function ofRegions(R, scene) { if (!Array.isArray(R) || R.some((r) => r && r.lora)) return null; return clean({ caption: scene, items: R.filter(Boolean).map((r) => ({ kind: PERSON.test(String(r.text || "")) ? "character" : "object", say: r.text, box: [r.x, r.y, r.w, r.h] })) }); }
const SYS = "You write descriptions for an image generation model. You get what a whole picture is and a numbered list of the things in it. The place and the size of each are fixed already: never mention where a thing is, and never add a thing. "
  + "Answer with ONLY JSON: {\"caption\": \"<the whole picture in 2-4 sentences: the medium, the scene, the light, the mood, the colours>\", \"items\": [{\"n\": 1, \"say\": \"<how this one looks in 1-2 sentences: form, material, colour, pose, light>\"}]}. "
  + "Keep everything the user says. For an item that is lettering describe only its typography (style, weight, colour) and never change or repeat its words. English.";
async function words(core, layout, o) {
  const l = clean(layout), x = o || {}, LC = require("./llmChat"); if (!l) throw Object.assign(new Error("there is nothing in the layout to describe"), { status: 400 });
  const list = l.items.map((q, i) => (q.kind === "clear" ? null : `${i + 1}. ${q.kind === "text" ? `lettering that reads ${JSON.stringify(q.text)}${q.say ? " - " + q.say : ""}` : (q.kind === "character" ? "a person / character: " : "") + q.say}`)).filter(Boolean).join("\n");
  const r = await (x.complete || ((y) => LC.complete(core, y)))({ messages: [{ role: "system", content: SYS }, { role: "user", content: `THE PICTURE: ${l.caption || "(not said - work it out from the things in it)"}\nTHE THINGS IN IT:\n${list}` }], temperature: 0.5, max_tokens: 2400, llm_file: x.llm_file || undefined, think: "low" });
  if (!r || !r.ok) throw new Error((r && r.error) || "the LLM did not answer"); const t = LC.stripThinking ? LC.stripThinking(String(r.text || "")) : String(r.text || "");
  let j = null; try { j = JSON.parse((/\{[\s\S]*\}/.exec(t) || [""])[0]); } catch (e) { j = null; } if (!j || typeof j !== "object") throw new Error("the LLM's answer was not the list asked for - your words are kept");
  const by = new Map((Array.isArray(j.items) ? j.items : []).map((q) => [+(q && q.n), clip(q && q.say, 1500)])); return { caption: clip(j.caption, 4000) || l.caption, items: l.items.map((q, i) => (q.kind === "clear" ? "" : by.get(i + 1) || q.say)) };
}
module.exports = { MAX, KINDS, CLEAR, fits, clean, ofRegions, prompt, words };
