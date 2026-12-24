// bitGen Studio — lib/designEdit.js (3.529.0): ✏ WHAT TIM WANTS CHANGED on a piece that is there -> the changes, layer by layer (the page does them:
// ext/imageeditdock/pcpieceedit.js). One focused LLM call sees the piece as a list (every layer, its words, place, size, colours) and answers with ONLY
// the layers that change; a plain change ("change X to Y", "make the title bigger", "remove the price") is read by bitGen itself when the model cannot.
//   messages(changes, view, o) (pure)   parse(text) (pure) -> [op] | null   clean(ops, view) (pure) -> the ones that can be done
//   simple(changes, view) (pure) -> {ops, whole}  (whole = nothing in the words was left over)
//   plan(core, {changes, view, llm_file, complete, pictures}) -> {ops, how: "words" | "model"} | {error}
// An op: {layer: n, text?, size?, x?, y?, w?, h?, color?, fill?, font?, weight?, italic?, align?, opacity?, hide?, delete?, picture?, gradient?, shadow?, outline?}
//        | {add: {a layer as in a design spec}, page?}
// 3.534.0: + the editor's advanced tools on any of them (lib/designCraft.js: preset, clip, frame, blend, fade, rotate, path, warp, extrude, puzzle, cut / union /
//        intersect, plane, backlight, a new shape; null = taken off) | {lighting: {…} | null, page?} | {planes: [{name, corners}], page?}
"use strict";
const COLOURS = { red: "#d7263d", crimson: "#b3122b", maroon: "#6e1423", orange: "#f58a1f", amber: "#f5a623", gold: "#d4a017", yellow: "#f2c230", cream: "#faf3e3", green: "#2e9d5b", "dark green": "#1f4d33", olive: "#7a8b3a", lime: "#a4d233", teal: "#14a3a3", turquoise: "#40c8c0", blue: "#2a6fdb", "light blue": "#8fc3f0", "sky blue": "#6db6f0",
  "dark blue": "#17305c", navy: "#17305c", purple: "#7a3ff2", violet: "#8f5cf7", pink: "#e9488f", "light pink": "#f8c4d8", "hot pink": "#ff2d87", magenta: "#c2185b", brown: "#8a5a3b", beige: "#ead9bf", silver: "#b8c0cc", white: "#ffffff", black: "#111114", grey: "#6b7280", gray: "#6b7280", "dark grey": "#33363b", "dark gray": "#33363b", "light grey": "#d5d8dd", "light gray": "#d5d8dd" };
const CNAMES = Object.keys(COLOURS).sort((a, b) => b.length - a.length), CRE = "(#[0-9a-f]{6}|#[0-9a-f]{3}|" + CNAMES.join("|") + ")";
const hexOf = (c) => { const s = String(c || "").trim().toLowerCase(); return /^#[0-9a-f]{3}$/.test(s) ? "#" + s.slice(1).split("").map((x) => x + x).join("") : /^#[0-9a-f]{6}$/.test(s) ? s : COLOURS[s] || (/^rgba?\([\d\s.,%]+\)$/.test(s) ? s : ""); };
const FONTS = require("./designBrief").FONTS, CRAFT = require("./designCraft"), PC = CRAFT.PC;
const LOGOISH = CRAFT.LOGO;
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

/** the piece as the model reads it (pure) */
function lines(view) {
  const v = view || {}, many = (v.pages || []).length > 1, r = (x) => Math.round(x * 1000) / 1000;
  return (v.layers || []).map((l) => JSON.stringify(Object.assign({ layer: l.n }, many ? { page: l.page } : {}, { name: l.name, is: l.back ? "the background" : l.type === "light" ? "the lighting" : l.type === "adjustment" ? "an adjustment" : l.type === "text" ? "text" : l.type === "shape" ? "shape " + (l.kind || "") : "picture" },
    l.type === "text" ? { text: l.text, size: r(l.size), font: l.font, weight: l.weight, align: l.align, color: l.color } : l.type === "shape" ? { fill: l.fill || undefined, stroke: l.stroke || undefined } : {}, l.back ? {} : { x: r(l.x), y: r(l.y), w: r(l.w), h: r(l.h) }, l.hidden ? { hidden: true } : {}, l.real ? { real: true } : {}, l.craft && Object.keys(l.craft).length ? { has: l.craft } : {}))).join("\n");
}
function messages(changes, view, o) {
  const v = view || {}, x = o || {};
  const PL = Object.entries(v.planes || {}).filter(([, n]) => n && n.length).map(([p, n]) => (Object.keys(v.planes).length > 1 ? p + ": " : "") + n.join(", ")).join("; ");
  return [
    { role: "system", content: (x.open ? "You are a graphic designer working on the document that is open. You see" : "You are a graphic designer changing a piece you already made. You see") + " every layer of it as it is now. Write ONLY what must change so it does what Tim asks - every layer you do not name stays exactly as it is.\n\n"
      + `The page is ${v.w} × ${v.h} px${v.wmm ? ` (${v.wmm} × ${v.hmm} mm)` : ""}. x, y, w, h are the layer's box as SHARES of the page (0 = left / top, 1 = right / bottom); a text's size is its letter height as a share of the page height.\n\n`
      + "Reply with ONLY JSON: {\"changes\": [ … ]}, each one of:\n"
      + "- {\"layer\": 3, \"text\": \"the new words\", \"size\": 0.09, \"x\": 0.1, \"y\": 0.2, \"color\": \"#rrggbb\", \"font\": \"…\", \"weight\": 700, \"italic\": false, \"align\": \"left | center | right\"} - only the keys that change\n"
      + "- {\"layer\": 2, \"fill\": \"#rrggbb\", \"x\", \"y\", \"w\", \"h\", \"opacity\": 0-1} for a shape\n- {\"layer\": 5, \"delete\": true}\n"
      + "- {\"layer\": 1, \"picture\": \"<a prompt for a NEW AI picture: subject, light, mood, style - no text, letters or logos in it>\"} for the background or a picture layer; {\"layer\": 1, \"fill\": \"#rrggbb\"} makes the background one plain colour (its picture goes)\n"
      + "- {\"add\": {\"type\": \"text\", \"name\": \"Phone\", \"text\": \"…\", \"x\": 0.1, \"y\": 0.8, \"w\": 0.8, \"size\": 0.03, \"font\": \"…\", \"color\": \"#rrggbb\", \"align\": \"center\"}, \"page\": \"<the page's name when there are several>\"} - a new layer (type text | shape | image) in a FREE part of the page, in the fonts and colours the piece already has\n"
      + "- {\"layer\": 5, \"src\": \"p1\"} puts one of Tim's pictures (below) in a picture layer. A layer marked \"real\" is Tim's OWN picture (his logo, his photo): never give it a \"picture\" prompt - an AI would draw something else; to change its colour use \"recolor\" or \"preset\"\n"
      + CRAFT.editBlock({ fx: CRAFT.fxNames() })
      + "Use Tim's exact words; never invent a detail. \"Bigger\" = about 1.25 ×, \"a bit\" = 1.12 ×, \"much bigger\" = 1.6 × of what it is now. Fonts: " + FONTS.join(", ") + "."
      + ((x.pictures || []).length ? "\nPictures you can place in an \"add\" of type image with \"src\": " + x.pictures.map((p) => `${p.id} = ${String(p.desc || "").slice(0, 100)}`).join("; ") : "") },
    { role: "user", content: `THE PIECE "${v.title || ""}" NOW (bottom layer first):\n${lines(v)}${PL ? "\nPerspective planes there: " + PL : ""}\n\nTIM WANTS: ${String(changes || "").slice(0, 3000)}`
      + (x.idea ? `\nWhat you had in mind for it: ${String(x.idea).slice(0, 900)}` : "")
      + (x.open ? "\nThis is TIM'S OWN document, open in front of him: add to it, do not take away or cover what is there unless he asks. Vanishing point text = a big text layer on a \"plane\" that runs back to the vanishing point." : "") },
  ];
}
/** the ops in a reply (pure) */
function parse(text) {
  const s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, ""), f = /```(?:json)?\s*([\s\S]*?)```/i.exec(s), raw = f ? f[1] : s;
  for (const c of [raw, (/\{[\s\S]*\}/.exec(raw) || [""])[0], (/\[[\s\S]*\]/.exec(raw) || [""])[0]]) { if (!c) continue; try { const v = JSON.parse(c), L = Array.isArray(v) ? v : v && (v.changes || v.ops || (v.layer != null || v.add ? [v] : null)); if (Array.isArray(L)) return L; } catch (e) { /* not JSON */ } }
  return null;
}
/** the ops that can be done, tidied; a layer named instead of numbered is found (pure) */
const ANEW = /\b(?:new|another|different|other|fresh|replace|swap|redraw|regenerate|generate|draw|paint)\b/i;
function clean(ops, view, o0) {
  const x0 = o0 || {}, lp = CRAFT.logoOf(x0.pictures), asksNew = (l) => !x0.changes || new RegExp("\\b(?:new|another|different|other|fresh|ai|redraw|regenerate|generate|draw|paint)\\b[^.,;]{0,30}\\b(?:" + esc(norm(l.name)) + "|picture|photo|image|logo)\\b", "i").test(String(x0.changes).replace(/['’]/g, "'"));
  const has = (q) => ((view && view.pages) || []).find((p) => norm(p) === norm(q)), L = (view && view.layers) || [], out = [], num = (v, a, b) => { const n = typeof v === "string" && /%\s*$/.test(v) ? parseFloat(v) / 100 : +v; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : undefined; };
  for (const o of (Array.isArray(ops) ? ops : []).slice(0, 40)) {
    if (!o || typeof o !== "object") continue;
    if (o.layer == null && !o.add && (o.lighting !== undefined || o.planes)) {     // the page's own light and planes
      const pg = PC.cleanPage(o, 1000, 1000), p = has(o.page) ? { page: has(o.page) } : {}; if (pg.planes.length) out.push(Object.assign({ planes: o.planes }, p));
      if (pg.lighting) out.push(Object.assign({ lighting: o.lighting }, p)); else if (o.lighting === null || o.lighting === false) { if (L.some((l) => l.type === "light")) out.push(Object.assign({ lighting: null }, p)); } continue;
    }
    if (o.add && typeof o.add === "object" && !Array.isArray(o.add) && o.layer == null) { const a = o.add; if ((a.type === "text" || a.text != null) ? String(a.text || "").trim() : a.type === "image" ? a.prompt || a.src || (LOGOISH.test(a.name || "") && lp) : a.type === "shape" || a.shape) { if (a.type === "image" && !a.src && lp && LOGOISH.test(`${a.name || ""} ${a.prompt || ""}`)) { a.src = lp.id || lp.src; delete a.prompt; } if (a.type === "image" && a.src && LOGOISH.test(a.name || "") && a.cutout === undefined) a.cutout = true; out.push({ add: a, page: o.page }); } continue; }
    const l = L.find((x) => x.n === +o.layer) || L.find((x) => norm(x.name) === norm(o.layer != null ? o.layer : o.name)); if (!l) continue;
    if (o.delete === true || o.remove === true) { if (!l.back) out.push({ layer: l.n, delete: true }); continue; } if (l.type === "light" || l.type === "adjustment") { if (o.lighting) out.push({ lighting: o.lighting, page: l.page }); else if (o.hide === true || o.hidden === true) out.push({ layer: l.n, hide: true }); else if ((o.hide === false || o.hidden === false) && l.hidden) out.push({ layer: l.n, hide: false }); continue; }
    const p = { layer: l.n }, set = (k, v) => { if (v !== undefined && v !== "" && v !== null) p[k] = v; };
    if (l.type === "text") {
      if (typeof o.text === "string" && o.text.trim() && o.text !== l.text) p.text = o.text.replace(/\\n/g, "\n").slice(0, 800);
      const sz = num(o.size, 0.004, 0.6); if (sz !== undefined && Math.abs(sz - l.size) > 0.0008) p.size = sz;
      const c = hexOf(o.color || o.fill); if (c && c !== l.color) p.color = c;
      if (o.font && String(o.font) !== l.font) p.font = String(o.font).slice(0, 40);
      const wt = num(o.weight, 100, 900); if (wt !== undefined && Math.round(wt / 100) * 100 !== l.weight) p.weight = Math.round(wt / 100) * 100;
      if (typeof o.italic === "boolean" && o.italic !== !!l.italic) p.italic = o.italic;
      if (["left", "center", "right"].includes(o.align) && o.align !== l.align) p.align = o.align;
    } else {
      const c = hexOf(o.fill || o.color), pix = l.type === "pixel" && !l.back; if (c && c !== l.fill && !pix) p.fill = c;
      if (pix && c && o.recolor === undefined && o.preset === undefined && !o.picture) { const G = CRAFT.colourOf(o.fill || o.color); Object.assign(o, G || { recolor: c }, { cutout: true }); }
      if (pix && typeof o.src === "string" && o.src.trim() && o.src !== l.real) { p.src = o.src.trim().slice(0, 300); if (LOGOISH.test(l.name) && o.cutout === undefined) o.cutout = true; }
      if (pix && (o.recolor || o.preset) && o.cutout === undefined) o.cutout = true;
      if (o.picture && !p.src && (l.back || l.type !== "shape")) {
        // 3.535.0 (Tim's flyer: "I'll recolour it to a warm gold" had his logo drawn again by the AI - another company's): his own picture is not drawn anew
        // unless he asks for that; the colour that was meant is given to it instead. A logo is never drawn by the AI when he has one
        const logo = LOGOISH.test(l.name); if (l.real && !asksNew(l) || (logo && (l.real || lp))) { const K = CRAFT.logoColour("logo " + (new RegExp("\\b(?:gold(?:en)?|silver|chrome)\\b", "i").exec(String(x0.changes || "")) || new RegExp("\\b(?:gold(?:en)?|silver|chrome)\\b", "i").exec(String(o.picture)) || [""])[0]); if (!l.real && logo && lp) { p.src = lp.id || lp.src; o.cutout = true; } if (K) Object.assign(o, K, { cutout: true }); }
        else p.picture = String(o.picture).trim().slice(0, 1500);
      }
      if (l.type === "shape") { const w = num(o.w, 0.002, 1.5), h = num(o.h, 0, 1.5); if (w !== undefined && Math.abs(w - l.w) > 0.002) p.w = w; if (h !== undefined && Math.abs(h - l.h) > 0.002) p.h = h; }
    }
    if (!l.back) {
      const x = num(o.x, -0.5, 1.2), y = num(o.y, -0.5, 1.2); if (x !== undefined && Math.abs(x - l.x) > 0.002) p.x = x; if (y !== undefined && Math.abs(y - l.y) > 0.002) p.y = y;
      const op = num(o.opacity, 0, 100); if (op !== undefined && Math.abs((op > 1 ? op / 100 : op) - (l.opacity == null ? 1 : l.opacity)) > 0.005) p.opacity = op > 1 ? op / 100 : op;
      if (o.hide === true || o.hidden === true) set("hide", true); else if ((o.hide === false || o.hidden === false) && l.hidden) p.hide = false;
    }
    if (o.gradient && typeof o.gradient === "object") p.gradient = o.gradient; else if (o.gradient === null && l.type !== "pixel") p.gradient = null;
    for (const k of ["shadow", "outline", "glow"]) if (o[k] !== undefined && !l.back) p[k] = o[k] === false ? null : o[k];
    // 3.534.0: the advanced tools - only what the editor will do; the model's own copy of what is there ("has") is not a change
    const cl = PC.clean(o, 1000, 1000, l.type === "pixel" ? "image" : l.type), now = l.craft || {};
    if (cl) for (const [k0, v] of Object.entries(o)) { const k = PC.KEYS.includes(k0) ? k0 : PC.ALIAS[k0]; if (!k || (k0 === "add" && !Array.isArray(v))) continue; const c = ["cut", "add", "intersect"].includes(k) ? cl.parts : k === "preset" ? (cl.preset !== undefined ? cl.preset : cl.fx) : k === "perspective" ? cl.plane : cl[k]; if (c === undefined || (c === null && /^(?:path|warp|extrude|clip|frame|plane|perspective|puzzle|fade)$/.test(k) && !now[k === "perspective" ? "plane" : k]) || (l.back && /^(?:clip|frame|plane|perspective|rotate|path)$/.test(k)) || (typeof v === "string" && String(now[k] || "").toLowerCase() === v.toLowerCase())) continue; p[k === "add" ? "union" : k] = c === null ? null : v; }
    if (o.blend !== undefined && !l.back) { const b = PC.blendOf(o.blend || "normal"); if (b && b !== (now.blend || "normal")) p.blend = b; }
    if (l.type === "shape" && o.shape && norm(o.shape) !== norm(l.kind)) { const s = norm(o.shape), k = PC.shapeName(s) || (/^(?:rect|ellipse|triangle|polygon)$/.test(s) ? s : /circle|oval/.test(s) ? "ellipse" : /square|rectangle/.test(s) ? "rect" : ""); if (k && k !== l.kind) { p.shape = k; if (num(o.points, 3, 60) !== undefined) p.points = Math.round(num(o.points, 3, 60)); } }
    if (Object.keys(p).length > 1) out.push(p);
  }
  return out;
}
/* ---- plain changes, read without a model */
const PARTS = { title: /\b(?:title|heading|headline|big text|main text)\b/, name: /\bname\b/, "job title": /\bjob title\b/, price: /\bprices?\b/, badge: /\bbadge\b/, footer: /\bfooter\b/, date: /\bdate\b|\bday\b/, time: /\btime\b/, place: /\bplace\b|\bvenue\b|\baddress\b|\blocation\b/, phone: /\bphone\b|\bnumber\b/, email: /\bemail\b/, website: /\bweb ?site\b|\burl\b|\bweb address\b/, subtitle: /\bsub ?title\b|\btagline\b/, background: /\bback ?ground\b/, logo: /\blogo\b|\bmark\b/ };
const LOOKS = { price: /[$€£฿]\s?\d|\d\s?(?:dollars|aud|baht)\b/i, phone: /(?:\+?\d[\d\s()-]{7,}\d)/, email: /@/, website: /\b(?:www\.|[\w-]+\.(?:com|net|org|au|io|dev|app|co|shop|art))\b/i, date: /\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(?:january|february|march|april|june|july|august|september|october|november|december)\b/i, time: /\b\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm)\b/i };
/** the layers a few words mean: a part ("the title"), a layer's name, or words that are on it (pure) */
function find(words, view) {
  const w = norm(words).replace(/^(?:the|a|an|my|our|that|this|his)\s+/, "").replace(/\s+(?:text|line|layer)$/, ""), L = ((view && view.layers) || []).filter((l) => !l.hidden); if (!w) return [];
  const T = L.filter((l) => l.type === "text");
  if (/^back ?ground(?: colou?r| picture| image)?$/.test(w)) return L.filter((l) => l.back);
  const by = L.filter((l) => !l.back && norm(l.name) === w); if (by.length) return by;
  const on = T.filter((l) => norm(l.text).includes(w)); if (on.length && w.length > 2 && !PARTS[w]) return on;
  if (/^(?:all )?(?:the )?(?:text|words|writing|everything|fonts?)$/.test(w)) return T;
  if (/^title$|^heading$|^headline$|^main text$/.test(w)) { const t = T.filter((l) => /\b(?:title|heading)\b/i.test(l.name) && !/sub|job/i.test(l.name)); return t.length ? t.slice(0, 1) : T.slice().sort((a, b) => b.size - a.size).slice(0, 1); }
  for (const [k, re] of Object.entries(PARTS)) if (re.test(w)) { const m = L.filter((l) => !l.back && re.test(norm(l.name))); if (m.length) return m; if (LOOKS[k]) { const s = T.filter((l) => LOOKS[k].test(l.text)); if (s.length) return s; } }
  return L.filter((l) => !l.back && w.length > 3 && norm(l.name).includes(w));
}
const MON = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", DAYW = "(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*";
const DATE = new RegExp("\\b(?:" + DAYW + "\\.?,?\\s+)?(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?" + MON + "(?:\\s+\\d{4})?\\b|\\b(?:" + DAYW + "\\.?,?\\s+)?" + MON + "\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b", "i");
/** the bit of a line a part's word means: "change the price to $10" changes the $5 in it, not the rest of the line */
const BIT = { price: /[$€£฿]\s?\d+(?:[.,]\d+)*/, phone: LOOKS.phone, email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/, website: /\b(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|au|io|dev|app|co|shop|art)\S*/i, date: DATE,
  time: /\b\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm)?(?:\s*[-–]\s*\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm))|\b\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm)\b/i };
const swapIn = (text, a, b) => { const re = new RegExp(esc(a).replace(/\s+/g, "\\s+"), "i"); return re.test(text) ? text.replace(re, () => b) : null; };
function simple(changes0, view, o0) {
  const lg = CRAFT.logoAsk(changes0, view, (o0 || {}).pictures), changes = lg.ops.length ? lg.rest : changes0; if (lg.ops.length && !changes) return { ops: clean(lg.ops, view, o0), whole: true, left: [] };
  const q = (s) => String(s || "").trim().replace(/^["'“”]+|["'“”.!]+$/g, "").trim(), ops = [], left = [];
  let all = String(changes || "").replace(/[‘’]/g, "'").trim();
  // quoted words are kept whole while the sentence is cut into its asks
  const Q = []; all = all.replace(/["“]([^"”]*)["”]/g, (m, a) => { Q.push(a); return "\u0001" + (Q.length - 1) + "\u0001"; });
  let last = []; const seek = (t) => { const L = /^(?:it|that|this|them|those)$/i.test(norm(t)) && last.length ? last : find(t, view); if (L.length) last = L; return L; };   // "… and make it bigger" = what was just named
  const whole = (s) => String(s || "").replace(/\u0001(\d+)\u0001/g, (m, n) => '"' + Q[+n] + '"');
  for (const part0 of all.split(/\s*[;\n]\s*|\.\s+(?=[A-Z])|,?\s+and\s+(?=(?:make|change|remove|delete|take|swap|replace|set|move|put|turn|add|give|cut|straighten|curve|arch|bend|rotate|tilt)\b)|,\s*(?=(?:make|change|remove|delete|swap|replace|set|turn|move|put|add|give|cut|straighten|curve|arch|bend|rotate|tilt)\b)/i)) {
    const part = whole(part0).trim().replace(/^(?:(?:can|could|would) (?:you|we) |please |just |ok(?:ay)?,? |now |also |hey kevin,? |kevin,? |mate,? )+/i, "").replace(/[\s,]*(?:please|thanks|mate|for me)?[.!?\s]*$/i, "").trim(); if (!part) continue;
    let m, done = false;
    const cr = CRAFT.simple(part, view, seek); if (cr && cr.length) { ops.push(...cr); done = true; }     // 3.534.0: "put the title on an arc", "cut the picture into puzzle pieces" …
    const colour = new RegExp("^(?:make|change|turn|set|colou?r)\\s+(?:the\\s+)?(.+?)(?:'s)?(?:\\s+colou?r)?(?:\\s+to|\\s+into)?\\s+" + CRE + "$", "i").exec(part);
    if (!done && colour) { const hit = seek(colour[1]); if (hit.length) { const c = hexOf(colour[2]); for (const l of hit) ops.push(l.type === "text" ? { layer: l.n, color: c } : { layer: l.n, fill: c }); done = true; } }
    if (!done && (m = /^(?:change|replace|swap|correct|fix|update|set|make)\s+(?:the\s+)?(.+?)\s+(?:to|with|for|into|should (?:be|say|read))\s+(.+)$/i.exec(part) || /^(?:the\s+)?(.+?)\s+(?:should|needs to|must|has to)\s+(?:be|say|read)\s+(.+)$/i.exec(part))) {
      const a = q(m[1]).replace(/^(?:words?|text)\s+/i, ""), b = q(m[2]), T = view.layers.filter((l) => l.type === "text" && !l.hidden);
      const lit = T.filter((l) => swapIn(l.text, a, b) != null && !(PARTS[norm(a)] && !/^["“]/.test(m[1].trim())));
      if (b && !/^(?:something|a (?:nicer|better|different)|be\b)/i.test(b)) {
        if (lit.length) { last = lit; for (const l of lit) ops.push({ layer: l.n, text: swapIn(l.text, a, b) }); done = true; }
        else { const hit = seek(a).filter((l) => l.type === "text"), k = Object.keys(LOOKS).find((x) => PARTS[x].test(norm(a)));
          if (hit.length === 1) { const l = hit[0];
            // a part's own bit of the line ($5, the date without its time); a line that holds more than what is said, or half a date ("to Sunday"), is the model's
            if (k && BIT[k].test(l.text)) { if (BIT[k].test(b) || k === "phone") { ops.push({ layer: l.n, text: l.text.replace(BIT[k], () => b) }); done = true; } }
            else if (!k) { ops.push({ layer: l.n, text: b }); done = true; } } }
      }
    }
    if (!done && (m = /^(?:(?:remove|delete|drop|lose|hide|get rid of|take (?:out|off|away))\s+(?:the\s+)?(.+)|take\s+(?:the\s+)?(.+?)\s+(?:out|off|away))$/i.exec(part))) { const w = norm(q(m[1] || m[2])).replace(/^(?:the|a|an|my)\s+/, ""); let hit = seek(w).filter((l) => !l.back);
      if (hit.length && w.length > 3) hit = hit.concat(view.layers.filter((l) => l.type === "shape" && !hit.includes(l) && norm(l.name).startsWith(w + " ")));   // the price's badge goes with the price
      if (hit.length && hit.length <= 3) { for (const l of hit) ops.push({ layer: l.n, delete: true }); done = true; } }
    if (!done && (m = /^(?:make|set)\s+(?:the\s+)?(.+?)\s+(?:text\s+)?((?:a (?:little|bit|lot|touch)|much|way|slightly)\s+)?(bigger|larger|smaller|bolder|bold|lighter|italic)$/i.exec(part))) {
      const hit = seek(q(m[1])).filter((l) => l.type === "text"), amt = /little|bit|touch|slight/i.test(m[2] || "") ? 1.12 : /much|lot|way/i.test(m[2] || "") ? 1.6 : 1.25, h = m[3].toLowerCase();
      if (hit.length) { for (const l of hit) ops.push(/bigger|larger/.test(h) ? { layer: l.n, size: l.size * amt } : h === "smaller" ? { layer: l.n, size: l.size / amt } : /bold/.test(h) ? { layer: l.n, weight: Math.min(900, Math.max(700, l.weight + 200)) } : h === "lighter" ? { layer: l.n, weight: 300 } : { layer: l.n, italic: true }); done = true; }
    }
    if (!done && (m = /^(?:move|shift|nudge|put|bring)\s+(?:the\s+)?(.+?)\s+(?:(?:a (?:little|bit|touch)|slightly|(much|a lot))\s+)?(up|down|left|right|higher|lower)(?:\s+(?:a (?:little|bit|touch)|slightly))?$/i.exec(part))) {
      const hit = seek(q(m[1])).filter((l) => !l.back), by = m[2] ? 0.12 : /little|bit|touch|slight/i.test(part) ? 0.03 : 0.06, d = m[3].toLowerCase();
      if (hit.length && hit.length <= 3) { for (const l of hit) ops.push(/up|higher/.test(d) ? { layer: l.n, y: Math.max(0.03, l.y - by) } : /down|lower/.test(d) ? { layer: l.n, y: Math.min(0.97 - l.h, l.y + by) } : d === "left" ? { layer: l.n, x: Math.max(0.03, l.x - by) } : { layer: l.n, x: Math.min(0.97 - l.w, l.x + by) }); done = true; }
    }
    if (!done && (m = /^(?:make|set|have)\s+(?:the\s+)?(price|date|time|phone(?: number)?|email|website)\s+(.+)$/i.exec(part))) { const k = m[1].toLowerCase().replace(/ number$/, ""); if (BIT[k].test(m[2])) { const s = simple(`change the ${k} to ${m[2]}`, view); if (s.whole) { ops.push(...s.ops); done = true; } } }   // "make the price $10"
    if (!done && !/^change /i.test(part) && /^(?:the\s+|my\s+)?[\w "“”-]{2,40}?\s+to\s+\S/i.test(part) && !/^(?:add|put|move|bring|make|turn|set|go|try)\b/i.test(part)) { const s = simple("change " + part, view); if (s.whole) { ops.push(...s.ops); done = true; } }   // "the title to NIGHT MARKET"
    if (!done) left.push(part);
  }
  // two changes of one layer are one
  const one = clean(lg.ops, view, o0); for (const p of clean(ops, view, o0)) { const h = p.layer != null && one.find((y) => y.layer === p.layer); if (h) Object.assign(h, p); else one.push(p); }
  return { ops: one, whole: !left.length && !!ops.length, left };
}
async function plan(core, o) {
  const x = o || {}, LC = require("./llmChat"), complete = x.complete || ((y) => LC.complete(core, y)), S = simple(x.changes, x.view, { pictures: x.pictures, changes: x.changes });
  // 3.539.0 (Tim: "i asked for a vanishing point text and my logo"): what he asked for in so many words is in it, whatever the model wrote (lib/openDoc.js ensure)
  const net = (ops) => { try { require("./openDoc").ensure(ops, x.changes, x.view, x.pictures); } catch (e) { /* as it was */ } return ops; };
  if (S.whole && S.ops.length) return { ops: S.ops, how: "words" };
  const msgs = messages(x.changes, x.view, x); let why = "";
  for (let k = 0; k < 2; k++) {
    let r; try { r = await complete({ messages: msgs, temperature: 0.2, max_tokens: 2400, llm_file: x.llm_file || undefined, think: "low" }); } catch (e) { r = { ok: false, error: e.message }; }
    if (!r || !r.ok) { why = (r && r.error) || "the LLM did not answer"; break; }
    const P = parse(LC.stripThinking ? LC.stripThinking(String(r.text || "")) : r.text), ops = P ? clean(P, x.view, { pictures: x.pictures, changes: x.changes }) : [];
    if (ops.length) return { ops: net(ops), how: "model" };
    why = P ? "it named nothing that changes" : "its answer was not the JSON asked for";
    msgs.push({ role: "assistant", content: String(r.text || "").slice(0, 4000) }, { role: "user", content: (P ? "That changes nothing on the piece (a wrong layer number, or the values it already has)." : "That was not valid JSON.") + " Reply with ONLY {\"changes\": [ … ]} using the layer numbers above." });
  }
  const own = net(S.ops.slice()); if (own.length) return { ops: own, how: "words", left: own.length > S.ops.length ? [] : S.left };   // what bitGen could read itself
  return { error: `could not work out what to change on it (${String(why).slice(0, 160)}) - say it as "change … to …", "make the title bigger" or "remove the …"` };
}
module.exports = { COLOURS, hexOf, lines, messages, parse, clean, find, simple, plan };
