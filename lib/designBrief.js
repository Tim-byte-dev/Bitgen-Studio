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
//   3.457.0: o.theme (lib/designTheme.js) - the earlier piece's palette / fonts / look and the site's pictures go to the designer (and to bitGen's own layout)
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
function messages(brief, kind, extra) {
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
    { role: "user", content: "BRIEF: " + String(brief || "").slice(0, 4000) + (extra ? "\n\n" + String(extra).slice(0, 6000) : "") },   // 3.457.0: the house style / the site's pictures (lib/designTheme.js block)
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
  // 3.457.0 (Tim: "keep the same as the last poster you designed"): an earlier piece's theme / a site's pictures (lib/designTheme.js)
  const DT = require("./designTheme"), theme = x.theme || null;
  const msgs = messages(brief, kind, theme ? DT.block(theme) : "");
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
  return { ok: true, spec: theme ? DT.applyTo(templateSpec(brief, kind), theme) : templateSpec(brief, kind), kind, template: true };
}
/* 3.449.0 (Tim: "do number 1" - better built-in layouts): when the model cannot write the spec, bitGen designs it from a set of real layouts -
 * not one plain centred block. The brief's words pick the layout ("minimal", "elegant", "split", "frame", "sale" / "event" …, else one by the
 * brief's own fingerprint so the same brief keeps its look) and the colours (a colour it names, "tiger" = orange, "dark" / "light"). Its
 * quoted words are the text (the first = the title), a web address = the footer, a price = a badge. Every layer is named and editable.
 *   LAYOUTS  poster / flyer / banner …: bold, split, framed, band, minimal     business card: classic, centred (always with its back)
 *   partsOf(brief) -> {title, lines, web, price}   paletteOf(brief) -> {bg, ink, accent, soft, dark}   layoutOf(brief, kind) (pure) */
const LAYOUTS = ["bold", "split", "framed", "band", "minimal"], CARD_LAYOUTS = ["classic", "centred"];
const COLOURS = { red: "#d7263d", crimson: "#b3122b", orange: "#f58a1f", tiger: "#f59e2c", amber: "#f5a623", gold: "#d4a017", yellow: "#f2c230", green: "#2e9d5b", olive: "#7a8b3a", teal: "#14a3a3", blue: "#2a6fdb", navy: "#1d3a6e", purple: "#7a3ff2", violet: "#8f5cf7", pink: "#e9488f", magenta: "#c2185b", brown: "#8a5a3b", silver: "#b8c0cc", white: "#f5f3ee", black: "#111114", grey: "#6b7280", gray: "#6b7280" };
function hashOf(t) { let h = 2166136261; for (const c of String(t || "")) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
/** the text of a brief: quoted words (the first = the title), else its parts; the web address; a price (pure) */
function partsOf(brief, kind) {
  const b0 = String(brief || ""), k = kind || kindOf(b0) || "poster";
  const quoted = [...b0.matchAll(/["“]([^"”]{2,120})["”]/g)].map((m) => m[1].trim());
  // an email and a phone are contact lines (an email's domain is not the web address)
  const emails = [...new Set(b0.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || [])], phones = [...new Set((b0.match(/(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{3,4}\b/g) || []).map((x) => x.trim()).filter((x) => x.replace(/\D/g, "").length >= 8))];
  const b = emails.concat(phones).reduce((t, e) => t.split(e).join(" "), b0);
  const seen = new Set();
  const web = [...new Set((b.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|au|io|dev|app|co|uk|nz)(?:\.[a-z]{2})?(?:\/[^\s,"”]*)?/gi) || []))].filter((w) => { const key = w.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, ""); if (seen.has(key)) return false; seen.add(key); return true; });
  const price = (/(?:^|[\s,(])((?:AU)?\$\s?\d+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?\s?(?:dollars|AUD))\b/i.exec(b) || [])[1] || "";
  let title = quoted[0] || ((/\bfor\s+(?:advertising\s+|promoting\s+)?([^,.:;"”]{2,40})/i.exec(b) || [])[1] || "").trim() || k.toUpperCase();
  let lines = quoted.slice(1);
  const loose = (quoted.length <= 1 ? b.replace(/["“][^"”]*["”]/g, " ") : "").replace(/["“”]/g, "").split(/\s*[,;:.]\s+|\s+-\s+/).map((t) => t.trim()).filter((t) => t.length > 3 && t.length < 90 && !t.toLowerCase().includes(title.toLowerCase()) && !/^(?:a[2-5]|for print|portrait|landscape|an? (?:a[2-5] )?(?:poster|flyer|business cards?)|make|design|create)\b/i.test(t) && !web.some((w) => t.includes(w)) && !(price && t.includes(price)) && !/^(?:a|an|the|for|with|and|in|on)$/i.test(t) && /[\p{L}\p{N}]{2}/u.test(t)).slice(0, 4);
  if (quoted.length <= 1) lines = lines.concat(loose.filter((t) => !/\b(?:dark|light|bright|theme|colou?rs?|red|orange|blue|green|gold|purple|pink|teal|black|white|minimal|framed|vintage|split|band|bold|elegant|modern|style|feel)\b/i.test(t) || /\d/.test(t)));
  lines = lines.concat(emails, phones);
  lines = [...new Set(lines.filter((t) => !web.some((w) => t.includes(w)) && !(price && t.trim() === price)))].slice(0, 5);
  return { title, lines, web, price };
}
/** the colours a brief asks for (pure) */
function paletteOf(brief) {
  const b = String(brief || "").toLowerCase();
  const named = Object.keys(COLOURS).filter((c) => new RegExp("\\b" + c + "\\b").test(b)).filter((c) => !["white", "black"].includes(c));
  const light = /\b(light|white|pastel|bright|airy|clean)\b/.test(b) && !/\b(dark|black|night|neon)\b/.test(b);
  const accent = named.length ? COLOURS[named[0]] : ["#f59e2c", "#e9488f", "#14a3a3", "#7a3ff2", "#2e9d5b"][hashOf(b) % 5];
  const soft = named[1] ? COLOURS[named[1]] : light ? "#efe4d2" : "#1d1813";
  return light ? { bg: "#f6f1e8", ink: "#1b1b1f", accent, soft, dark: false } : { bg: "#0d0d10", ink: "#ffffff", accent, soft, dark: true };
}
/** which layout - a word in the brief, else its fingerprint (pure) */
function layoutOf(brief, kind) {
  const b = String(brief || "").toLowerCase(), card = /business card|card/.test(String(kind || ""));
  if (card) return /\b(cent(?:er|re)d?|symmetric|minimal|simple)\b/.test(b) ? "centred" : /\b(classic|left|traditional|corporate)\b/.test(b) ? "classic" : CARD_LAYOUTS[hashOf(b) % 2];
  if (/\b(minimal|minimalist|simple|clean|elegant|quiet|swiss)\b/.test(b)) return "minimal";
  if (/\b(frame|framed|border|classic|vintage|retro)\b/.test(b)) return "framed";
  if (/\b(split|half|photo top|two tone|two-tone)\b/.test(b)) return "split";
  if (/\b(sale|offer|event|festival|party|concert|launch|band|stripe|bold)\b/.test(b)) return /\bbold\b/.test(b) ? "bold" : "band";
  return LAYOUTS[hashOf(b) % LAYOUTS.length];
}
const shadowT = { color: "#000000", opacity: 0.5, distance: 0.005, size: 0.012 };
/** bitGen's own layout from a brief (pure) */
function templateSpec(brief, kind, o) {
  const b = String(brief || ""), k = kind || kindOf(b) || "poster", x = o || {};
  const P = partsOf(b, k), C = paletteOf(b), lay = x.layout || layoutOf(b, k);
  const theme = /tiger/i.test(b) ? "tiger stripes flowing into glowing digital light trails" : (/(?:theme|about|for)\s+([^,.;"”]{3,50})/i.exec(b.replace(/["“][^"”]*["”]/g, "")) || [])[1] || "abstract flowing light and soft geometric shapes";
  const picPrompt = (where) => `${theme}, ${C.dark ? "dark moody light, rim light, deep shadows" : "bright airy daylight, soft shadows"}, cinematic, high detail, ${where}, no text, no letters, no words, no logos`;
  const T = (name, text, y, size, extra) => Object.assign({ type: "text", name, text, x: 0.08, y, w: 0.84, size, font: "Segoe UI", weight: 400, color: C.ink, align: "center" }, extra || {});
  const lines = (y0, step, align, x0, w) => P.lines.map((t, i) => T(i === 0 ? "Subtitle" : "Line " + (i + 1), t, y0 + i * step, i === 0 ? 0.032 : 0.025, { weight: i === 0 ? 600 : 400, align: align || "center", x: x0 == null ? 0.08 : x0, w: w || 0.84 }));
  const footer = (y, align, x0, w) => (P.web.length ? [T("Footer", P.web.join(" · "), y, 0.024, { weight: 600, align: align || "center", x: x0 == null ? 0.08 : x0, w: w || 0.84 })] : []);
  const badge = (cx, cy) => (P.price ? [{ type: "shape", name: "Price badge", shape: "ellipse", x: cx, y: cy, w: 0.2, h: 0.14, fill: C.accent, shadow: { opacity: 0.45, distance: 0.004, size: 0.01 } },
    T("Price", P.price, cy + 0.045, 0.045, { x: cx, w: 0.2, font: "Impact", color: C.dark ? "#111114" : "#ffffff" })] : []);
  const big = P.title.length > 18 ? 0.072 : 0.1;
  let L = [], bg = { prompt: picPrompt("calm empty space in the lower half"), gradient: { type: "linear", angle: 180, stops: [C.bg, C.soft] } };
  if (/card/.test(k)) {   // business card: front + back
    const name = P.title, rest = P.lines.concat(P.web).slice(0, 4);
    const front = lay === "centred"
      ? [{ type: "shape", name: "Accent rule", shape: "line", x: 0.35, y: 0.47, w: 0.3, h: 0, stroke: { color: C.accent, width: 0.008 } }, T("Name", name, 0.22, 0.11, { weight: 700 }), ...rest.map((t, i) => T(i === 0 ? "Job title" : "Contact " + i, t, 0.53 + i * 0.09, i === 0 ? 0.06 : 0.05, { color: i === 0 ? C.accent : C.ink }))]
      : [{ type: "shape", name: "Side band", shape: "rect", x: 0, y: 0, w: 0.06, h: 1, fill: C.accent }, T("Name", name, 0.2, 0.11, { x: 0.12, w: 0.8, align: "left", weight: 700 }),
        ...rest.map((t, i) => T(i === 0 ? "Job title" : "Contact " + i, t, 0.36 + i * 0.11, i === 0 ? 0.06 : 0.05, { x: 0.12, w: 0.8, align: "left", color: i === 0 ? C.accent : C.ink }))];
    return { kind: k, title: name + " business card", template: true, layout: lay, palette: [C.bg, C.accent, C.ink], background: { gradient: { type: "linear", angle: 135, stops: [C.bg, C.soft] } }, layers: front,
      back: { background: { gradient: { type: "linear", angle: 135, stops: [C.accent, C.dark ? "#1d1813" : "#ffffff"] } }, layers: [T("Back title", name, 0.38, 0.13, { weight: 800, color: C.dark ? "#ffffff" : "#111114" }), ...(P.web[0] ? [T("Website", P.web[0], 0.62, 0.055, { color: C.dark ? "#ffffff" : "#111114" })] : [])] } };
  }
  if (lay === "split") {          // a picture on top, a solid block with the words below
    bg = { gradient: { type: "linear", angle: 180, stops: [C.bg, C.bg] } };
    L = [{ type: "image", name: "Picture", prompt: picPrompt("the subject filling the frame"), x: 0, y: 0, w: 1, h: 0.55, shape: "rect" },
      { type: "shape", name: "Colour block", shape: "rect", x: 0, y: 0.55, w: 1, h: 0.45, fill: C.bg },
      { type: "shape", name: "Accent bar", shape: "rect", x: 0.08, y: 0.585, w: 0.18, h: 0.008, fill: C.accent },
      T("Title", P.title, 0.61, big * 0.9, { align: "left", font: "Impact", color: C.accent, tracking: 20 }), ...lines(0.61 + big + 0.01, 0.045, "left"), ...footer(0.92, "left"), ...badge(0.72, 0.42)];
  } else if (lay === "framed") {  // an inset frame, the title near the top, the details low
    L = [{ type: "shape", name: "Frame", shape: "rect", x: 0.05, y: 0.035, w: 0.9, h: 0.93, stroke: { color: C.accent, width: 0.006 }, fill: "rgba(0,0,0,0)" },
      { type: "shape", name: "Inner frame", shape: "rect", x: 0.07, y: 0.05, w: 0.86, h: 0.9, stroke: { color: C.accent, width: 0.002 }, fill: "rgba(0,0,0,0)" },
      { type: "shape", name: "Shade for the text", shape: "rect", x: 0.07, y: 0.08, w: 0.86, h: 0.2, fill: C.dark ? "rgba(13,13,16,0.55)" : "rgba(246,241,232,0.7)" },
      T("Title", P.title, 0.11, big, { font: "Georgia", weight: 700, color: C.ink, shadow: shadowT }), ...lines(0.7, 0.045), ...footer(0.88), ...badge(0.7, 0.3)];
    bg.prompt = picPrompt("calm space at the top and the bottom");
  } else if (lay === "band") {    // a bold colour band across the middle with the title on it
    L = [{ type: "shape", name: "Band", shape: "rect", x: 0, y: 0.42, w: 1, h: 0.2, fill: C.accent, shadow: { opacity: 0.4, distance: 0.006, size: 0.014 } },
      T("Title", P.title.toUpperCase(), 0.455, big, { font: "Impact", color: C.dark ? "#111114" : "#ffffff", tracking: 40 }),
      { type: "shape", name: "Shade for the text", shape: "rect", x: 0, y: 0.66, w: 1, h: 0.34, gradient: { angle: 180, stops: [[0, C.dark ? "rgba(13,13,16,0)" : "rgba(246,241,232,0)"], [1, C.dark ? "rgba(13,13,16,0.9)" : "rgba(246,241,232,0.92)"]] } },
      ...lines(0.7, 0.045), ...footer(0.92), ...badge(0.72, 0.08)];
    bg.prompt = picPrompt("calm space across the middle");
  } else if (lay === "minimal") { // lots of space, a small accent, the type left aligned
    bg = { gradient: { type: "linear", angle: 180, stops: [C.bg, C.bg] } };
    L = [{ type: "shape", name: "Accent dot", shape: "ellipse", x: 0.1, y: 0.12, w: 0.05, h: 0.035, fill: C.accent },
      T("Title", P.title, 0.6, big * 0.85, { x: 0.1, w: 0.8, align: "left", font: "Segoe UI", weight: 300, tracking: 10 }),
      { type: "shape", name: "Rule", shape: "line", x: 0.1, y: 0.6 + big * 0.85 + 0.045, w: 0.25, h: 0, stroke: { color: C.accent, width: 0.003 } },
      ...lines(0.6 + big * 0.85 + 0.07, 0.04, "left", 0.1, 0.8), ...footer(0.92, "left", 0.1, 0.8), ...badge(0.7, 0.08)];
  } else {                        // bold: the picture full, a shade, the big title over it
    L = [{ type: "shape", name: "Shade for the text", shape: "rect", x: 0, y: 0.5, w: 1, h: 0.5, gradient: { angle: 180, stops: [[0, C.dark ? "rgba(13,13,16,0)" : "rgba(246,241,232,0)"], [1, C.dark ? "rgba(13,13,16,0.9)" : "rgba(246,241,232,0.92)"]] } },
      T("Title", P.title, 0.58, big, { font: "Impact", color: C.accent, tracking: 40, shadow: shadowT }), ...lines(0.7, 0.05), { type: "shape", name: "Footer rule", shape: "line", x: 0.08, y: 0.9, w: 0.84, h: 0, stroke: { color: C.accent, width: 0.003 } }, ...footer(0.92), ...badge(0.72, 0.06)];
  }
  return { kind: k, title: P.title + " " + k, template: true, layout: lay, palette: [C.bg, C.accent, C.ink], background: bg, layers: L };
}
module.exports = { KINDS, FONTS, kindOf, messages, parseSpec, design, templateSpec, partsOf, paletteOf, layoutOf, LAYOUTS, CARD_LAYOUTS, setComplete };
