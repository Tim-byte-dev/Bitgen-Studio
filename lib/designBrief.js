// bitGen Studio — lib/designBrief.js (3.349.0): 🎨 THE DESIGNER - a brief in plain words ("a poster for our jazz night on 14 March at the Blue
// Room, $20 entry") -> a DESIGN SPEC the image editor builds layer by layer (ext/imageeditdock/pcdesign.js). Tim: "when the user is in goal
// mode and the user asks for a poster or business cards, can we get the llm to create the prompt for the background and describe what needs
// to be done then python does it (like a smart macro) ... it does a graphic designers job using bitgen studio tools".
// ONE focused LLM call as a senior graphic designer: the piece's kind and page, the AI background's prompt (no text in it - text is set by
// the editor, crisp and editable), a layer per part (title, name, date & place, features, footer …) placed on a grid with margins, a type
// hierarchy, two fonts the editor has, a palette, shapes / gradient fills / shadows / strokes / glows where they help legibility. The
// user's own words and details are used as given; nothing personal is made up (a missing phone / email = a [placeholder]).
// 3.350.0 (Tim: "business cards get a front but no back ... fix this"): a business card always gets a BACK ("back": {background, layers}),
// other pieces when two sides are asked for - pcdesign.js makes each side a page of the document (Front / Back).
// Used by the 🎯 goal's editor_design tool (lib/editorAgentTools.js), the image editor's File ▸ 🎨 Design from a Brief… (routes/design.js).
//   kindOf(text) (pure)              poster | flyer | business card | banner | social | story | thumbnail | invitation | certificate | menu | cover | ""
//   messages(brief, kind) (pure)     the designer's system + the brief
//   parseSpec(text) (pure)           the JSON spec in a reply (a ```json fence or bare) -> spec | null (needs layers or a background)
//   design(core, {brief, kind, llm_file, complete}) -> {ok, spec, kind} | {ok:false, error} - one retry when the JSON is broken
//   3.445.0: then bitGen's own layout (templateSpec - the brief's quoted words, an AI background; {template: true}) unless o.template === false
"use strict";

const KINDS = [
  ["business card", /\bbusiness\s*cards?\b|\bvisiting\s*cards?\b|\bname\s*cards?\b/i], ["poster", /\bposters?\b/i], ["flyer", /\bfl[iy]ers?\b|\bleaflets?\b|\bbrochures?\b/i],
  ["banner", /\bbanners?\b|\bheader\s+image\b|\bcover\s+photo\b/i], ["story", /\b(instagram|ig|facebook)\s+stor(y|ies)\b|\breels?\s+cover\b/i],
  ["social", /\bsocial(\s+media)?\s+posts?\b|\binstagram\s+posts?\b|\bfacebook\s+posts?\b/i], ["thumbnail", /\b(youtube\s+)?thumbnails?\b/i],
  ["invitation", /\binvitations?\b|\binvites?\b/i], ["certificate", /\bcertificates?\b|\bdiplomas?\b/i], ["menu", /\bmenus?\b(?!\s*(bar|item|command))/i],
  ["cover", /\balbum\s+covers?\b|\bbook\s+covers?\b|\bpodcast\s+covers?\b/i],
];
const FONTS = ["Arial", "Helvetica", "Georgia", "Times New Roman", "Verdana", "Impact", "Trebuchet MS", "Segoe UI", "Courier New"];
/** which piece a brief asks for (pure) */
function kindOf(text) { const s = String(text || ""); const k = KINDS.find(([, re]) => re.test(s)); return k ? k[0] : ""; }

const SCHEMA = `{
 "kind": "poster",
 "title": "Jazz Night poster",
 "palette": ["#0f1424", "#e8b04a", "#f4efe6"],
 "background": {"prompt": "<an image prompt for the AI background: subject, setting, light, mood, style, camera - NO text, letters, words, logos or signs in it; calm space where the text goes>", "gradient": {"type": "linear", "angle": 180, "stops": ["#0f1424", "#2a1b3d"]}},
 "layers": [
  {"type": "shape", "name": "Shade for the text", "shape": "rect", "x": 0, "y": 0.55, "w": 1, "h": 0.45, "gradient": {"angle": 180, "stops": [[0, "rgba(10,12,20,0)"], [1, "rgba(10,12,20,0.85)"]]}},
  {"type": "text", "name": "Title", "text": "JAZZ NIGHT", "x": 0.08, "y": 0.62, "w": 0.84, "size": 0.1, "font": "Impact", "weight": 400, "color": "#e8b04a", "align": "center", "tracking": 60, "shadow": {"color": "#000000", "opacity": 0.6, "distance": 0.006, "size": 0.012}},
  {"type": "text", "name": "Date & place", "text": "Friday 14 March · 8 pm · The Blue Room", "x": 0.08, "y": 0.75, "w": 0.84, "size": 0.032, "font": "Segoe UI", "weight": 600, "color": "#f4efe6", "align": "center"},
  {"type": "shape", "name": "Price badge", "shape": "ellipse", "x": 0.72, "y": 0.06, "w": 0.2, "h": 0.14, "fill": "#e8b04a", "shadow": {"opacity": 0.5, "distance": 0.004, "size": 0.01}},
  {"type": "text", "name": "Price", "text": "$20", "x": 0.72, "y": 0.105, "w": 0.2, "size": 0.045, "font": "Impact", "color": "#0f1424", "align": "center"},
  {"type": "shape", "name": "Footer rule", "shape": "line", "x": 0.08, "y": 0.9, "w": 0.84, "h": 0, "stroke": {"color": "#e8b04a", "width": 0.003}},
  {"type": "text", "name": "Footer", "text": "Tickets at the door · bluroom.example", "x": 0.08, "y": 0.92, "w": 0.84, "size": 0.022, "font": "Segoe UI", "color": "#f4efe6", "align": "center"}
 ]
}`;
/** the designer's messages (pure) */
function messages(brief, kind) {
  const k = kind || kindOf(brief) || "poster";
  return [
    { role: "system", content: "You are a senior graphic designer working in bitGen Studio's image editor. You do not draw - you write the DESIGN SPEC "
      + "the editor builds exactly, layer by layer, with its own tools (text layers, vector shapes, gradient fills, drop shadows, strokes, glows) "
      + "and an AI-generated background picture.\n\nRULES\n"
      + "- Positions and sizes are SHARES of the page: x and w of its width, y and h of its height (0 = left / top, 1 = right / bottom). A text's "
      + "\"size\" is its letter height as a share of the page height (a poster title 0.07-0.12, body 0.02-0.035; a business card's name 0.09-0.13, "
      + "details 0.045-0.06). A text layer's box is x, y (its top), w (it wraps inside w; align left | center | right inside the box).\n"
      + "- Layers are listed BOTTOM FIRST. Name every layer for its part (Title, Subtitle, Name, Job title, Contact, Date & place, Features, Footer, Logo …).\n"
      + "- A real designer's layout: margins of at least 0.06 on every side, a clear hierarchy (one dominant title, a subtitle, details, a footer), "
      + "elements aligned to the same left edge or the centre line, enough empty space, at most TWO fonts from: " + FONTS.join(", ") + ".\n"
      + "- A palette of 3-5 colours that suits the subject; text must be readable on the background: put a gradient shade, a band or a card "
      + "(shape layers, semi-transparent rgba colours are fine) behind text over a busy picture, and use a soft drop shadow on large text over pictures.\n"
      + "- background.prompt: a rich prompt for the AI picture behind everything (subject, setting, light, mood, style, camera) that NEVER asks for "
      + "text, letters, words, logos or signs (the editor sets all text) and leaves calm space where the text goes. Also give background.gradient "
      + "(it shows while the picture is made). For a clean, corporate business card a gradient or a single colour without a prompt is fine.\n"
      + "- image layers {\"type\": \"image\", \"name\", \"prompt\", x, y, w, h, \"shape\": \"rect\" | \"ellipse\"} are AI pictures in a box (a product, a portrait, "
      + "an illustration) - use them only when the piece needs one; no text in their prompts either.\n"
      + "- shapes: rect (radius = a share of its smaller side, 0.5 = a pill), ellipse, line (x, y to x + w, y + h, with stroke {color, width}), "
      + "triangle, polygon (sides). fill \"#hex\" or a gradient {type: linear | radial, angle (as in CSS: 180 = top to bottom, 90 = left to right), stops: [\"#hex\", …] or [[0, \"#hex\"], [1, \"rgba(…)\"]]}; "
      + "opacity 0-1. Effects on any layer: shadow {color, opacity, angle, distance, size}, glow {color, opacity, size} (distances / sizes as shares of "
      + "the page height); on text also outline {color, size} and gradient {angle, stops}, uppercase true, tracking (letter spacing, 0-400), "
      + "weight 100-900, leading (line height, 1.0-1.5).\n"
      + "- TWO SIDES: a business card ALWAYS has a back - give \"back\": {\"background\": {…}, \"layers\": […]} beside the front's background and "
      + "layers (the same page size, the same palette): usually the logo / company mark large and centred with the company name, a tagline or the "
      + "website, on a palette colour or a gradient (shapes make a pattern if you like). Other pieces get a back only when the user asks for two sides "
      + "(a flyer's back, an invitation's inside).\n"
      + "- Use the user's own words, names, dates, prices and details exactly. Never invent personal details (a phone number, an email, an address, "
      + "a website) - when one is needed and not given, write a clear placeholder like [Phone] or [Email].\n"
      + "- The piece is a " + k + (k === "business card" ? " (90 × 55 mm, landscape: the FRONT with name, job title, company, contact details and a logo mark from shapes if there is no logo; the BACK in \"back\")" : "") + ".\n\n"
      + "Reply with ONLY the JSON spec, like this example (a different piece - design your own):\n" + SCHEMA },
    { role: "user", content: "BRIEF: " + String(brief || "").slice(0, 4000) },
  ];
}
/** the spec in a reply (pure) */
function parseSpec(text) {
  const s = String(text || ""), f = /```(?:json)?\s*([\s\S]*?)```/i.exec(s), raw = f ? f[1] : s;
  for (const cand of [raw, (/\{[\s\S]*\}/.exec(raw) || [""])[0]]) {
    if (!cand) continue;
    try { const v = JSON.parse(cand); if (v && typeof v === "object" && (Array.isArray(v.layers) && v.layers.length || (v.background && v.background.prompt))) return v; } catch (e) { /* not JSON */ }
  }
  return null;
}
let completeFn = null; function setComplete(f) { completeFn = f; }   // tests
async function design(core, o) {
  const x = o || {}, brief = String(x.brief || "").trim();
  if (!brief) return { ok: false, error: "say what to design (a poster for …, business cards for …)" };
  const kind = String(x.kind || "").trim().toLowerCase() || kindOf(brief) || "poster";
  const complete = x.complete || completeFn || ((y) => require("./llmChat").complete(core, y));
  const msgs = messages(brief, kind);
  for (let tryN = 0; tryN < 2; tryN++) {
    const r = await complete({ messages: msgs, temperature: 0.7, max_tokens: 2600, llm_file: x.llm_file || undefined });
    if (!r || !r.ok) return { ok: false, error: (r && r.error) || "the LLM did not answer" };
    const spec = parseSpec(require("./llmChat").stripThinking ? require("./llmChat").stripThinking(String(r.text || "")) : r.text);
    if (spec) { if (!spec.kind) spec.kind = kind; return { ok: true, spec, kind }; }
    msgs.push({ role: "assistant", content: String(r.text || "").slice(0, 6000) }, { role: "user", content: "That was not valid JSON with a \"layers\" list. Reply with ONLY the JSON spec." });
  }
  // 3.445.0 (Tim: GLM 4.7 Flash "doesn't even generate backgrounds or images"): a small model that cannot write the JSON still gets a design -
  // bitGen's own layout from the brief (its quoted words as the text, an AI background), every layer editable afterwards
  if (x.template === false) return { ok: false, error: "the LLM did not write a design spec (its reply was not the JSON asked for)" };
  return { ok: true, spec: templateSpec(brief, kind), kind, template: true };
}
/** bitGen's own layout from a brief: the quoted words (else the brief's parts), a title, lines, a footer with the web address (pure) */
function templateSpec(brief, kind) {
  const b = String(brief || ""), k = kind || kindOf(b) || "poster";
  const quoted = [...b.matchAll(/["“]([^"”]{2,120})["”]/g)].map((m) => m[1].trim());
  const seen = new Set();
  const web = [...new Set((b.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|au|io|dev|app|co|uk|nz)(?:\.[a-z]{2})?(?:\/[^\s,"”]*)?/gi) || []))].filter((w) => { const k = w.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, ""); if (seen.has(k)) return false; seen.add(k); return true; });
  let title = quoted[0] || ((/\bfor\s+(?:advertising\s+|promoting\s+)?([^,.:;"”]{2,40})/i.exec(b) || [])[1] || "").trim() || k.toUpperCase();
  let lines = quoted.slice(1);
  if (!lines.length) lines = b.replace(/["“”]/g, "").split(/\s*[,;:.]\s+|\s+-\s+/).map((t) => t.trim()).filter((t) => t.length > 3 && t.length < 90 && !t.toLowerCase().includes(title.toLowerCase()) && !/^(?:a[2-5]|for print|portrait|landscape|an? (?:a[2-5] )?(?:poster|flyer)|make|design)\b/i.test(t) && !web.some((w) => t.includes(w))).slice(0, 3);
  lines = lines.filter((t) => !web.some((w) => t.includes(w))).slice(0, 4);
  const dark = !/\b(light|white|pastel|bright)\b/i.test(b), bg = dark ? "#0d0d10" : "#f6f1e8", ink = dark ? "#ffffff" : "#1b1b1f", accent = /tiger|orange/i.test(b) ? "#f59e2c" : dark ? "#f59e2c" : "#c2410c";
  const L = [
    { type: "shape", name: "Shade for the text", shape: "rect", x: 0, y: 0.5, w: 1, h: 0.5, gradient: { angle: 180, stops: [[0, dark ? "rgba(13,13,16,0)" : "rgba(246,241,232,0)"], [1, dark ? "rgba(13,13,16,0.9)" : "rgba(246,241,232,0.92)"]] } },
    { type: "text", name: "Title", text: title, x: 0.07, y: 0.58, w: 0.86, size: title.length > 18 ? 0.075 : 0.1, font: "Impact", weight: 400, color: accent, align: "center", tracking: 40, shadow: { color: "#000000", opacity: 0.5, distance: 0.005, size: 0.012 } },
  ];
  lines.forEach((t, i) => L.push({ type: "text", name: i === 0 ? "Subtitle" : "Line " + (i + 1), text: t, x: 0.08, y: 0.7 + i * 0.05, w: 0.84, size: i === 0 ? 0.034 : 0.026, font: "Segoe UI", weight: i === 0 ? 600 : 400, color: ink, align: "center" }));
  L.push({ type: "shape", name: "Footer rule", shape: "line", x: 0.08, y: 0.9, w: 0.84, h: 0, stroke: { color: accent, width: 0.003 } });
  if (web.length) L.push({ type: "text", name: "Footer", text: web.join(" · "), x: 0.08, y: 0.92, w: 0.84, size: 0.026, font: "Segoe UI", weight: 600, color: ink, align: "center" });
  const theme = /tiger/i.test(b) ? "tiger stripes flowing into glowing digital light trails" : "abstract flowing light and soft geometric shapes";
  return { kind: k, title: title + " " + k, template: true, palette: [bg, accent, ink],
    background: { prompt: `${theme}, ${dark ? "dark moody background, rim light, deep shadows" : "bright airy background, soft daylight"}, cinematic, high detail, calm empty space in the lower half, no text, no letters, no words, no logos`,
      gradient: { type: "linear", angle: 180, stops: [bg, dark ? "#1d1410" : "#efe4d2"] } }, layers: L };
}
module.exports = { KINDS, FONTS, kindOf, messages, parseSpec, design, templateSpec, setComplete };
