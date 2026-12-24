// bitGen Studio — lib/designCraft.js (3.534.0): 🎨 THE IMAGE EDITOR'S ADVANCED TOOLS IN KEVIN'S HANDS. Tim (24 Dec, verbatim): "can we get kevin to use
// image-editors advanced features like clipping mask, blend modes, text on path, insert in frame, shaping tools, drop shadows, gradient fills, puzzle pieces,
// lighting, vanishing point, perspective planes, preset text options etc?"
// The page does them (ext/imageeditdock/pccraft.js - live, editable layers); this file is what the designer is TOLD and the net under him:
//   block(o) (pure)            the craft part of the designer's rules (lib/designBrief.js); o.fx = the names of the text effect presets there are
//   editBlock(o) (pure)        the same for a change to a piece (lib/designEdit.js)
//   asked(text) (pure)         the techniques a brief asks for in so many words -> {puzzle, path, preset, clip, frame, plane, light, extrude, warp, shadow, gradient, blend, badge}
//   ensure(spec, brief) (pure) what was asked for and is not in the spec (a small model left it out, or it is bitGen's own layout) is put in -> [what was added]
//   3.535.0 (Tim: "i asked kevin to add the logo, i don't think kevin can see the reference pictures"): logoOf(pictures) (pure) = his logo among the pictures, logoAsk(changes, view, pictures) (pure)
//                              -> {ops, rest}: "add this logo, make it gold" - his own picture, its plain ground taken away, coloured - never one drawn by the AI
//   used(spec) (pure)          the techniques in a spec, in words
//   simple(part, view, seek) (pure) -> [op] | null: a plain change ("put the title on an arc", "cut the picture into 40 puzzle pieces") read without a model
"use strict";
const PC = require("../ext/imageeditdock/pccraft.js");
const low = (t) => String(t == null ? "" : t).toLowerCase(), noQuotes = (t) => String(t || "").replace(/["“][^"”]*["”]/g, " ~ ");
let FXC = null;
/** the text effect presets there are (built in + imported), their names */
function fxNames() { try { const L = require("./textFx").list(); FXC = L.map((p) => p.name).filter(Boolean).slice(0, 16); } catch (e) { FXC = FXC || []; } return FXC; }

const KEYSAY = (fx) => "\"preset\": " + PC.PRESETS.map((p) => p.toLowerCase()).join(" | ") + (fx.length ? " | " + fx.join(" | ") : "") + " (ready-made letters / shapes); \"blend\": " + PC.BLENDS.slice(1).join(" | ") + "; "
  + "\"fade\": {\"from\": 1, \"to\": 0, \"angle\": 180} (melts away); \"rotate\": degrees; \"bevel\", \"inner_shadow\", \"inner_glow\", \"satin\": true; \"pattern\": {\"pattern\": \"" + PC.PATTERNS.slice(0, 8).join(" | ") + "\", \"color\", \"ground\"}; "
  + "\"puzzle\": {\"look\": \"" + Object.keys(PC.LOOKS).join(" | ") + "\", \"pieces\": 24, \"missing\": 3, \"at\": [0.9, 0.9]} (cut into real pieces, some taken out near \"at\")";
const TEXTSAY = "\"path\": {\"kind\": \"" + PC.CURVES.join(" | ") + "\", \"bend\": 0.1-0.5} (the words on a curve; for circle give the text a square w and h); \"warp\": {\"style\": \"" + PC.WARPS.filter((w) => !/L|U/.test(w)).join(" | ") + "\", \"bend\": 30}; \"extrude\": {\"depth\": 0.012, \"color\"} (3D letters)";
const LOGOSAY = "\"cutout\": true on a picture takes its plain ground away (a logo on white or black - always for a logo); \"recolor\": \"#rrggbb\" gives a picture that colour (\"preset\": \"gold\" | \"chrome\" for metal)";
const PLACESAY = "\"clip\": \"<layer name>\" = shows only inside that layer's shape or letters (a clipping mask - an image layer clipped to the Title fills its letters with the picture); \"frame\": \"<shape layer's name>\" = inserted in that shape; "
  + "\"plane\": {\"name\": \"floor\", \"x\": 0.5, \"y\": 0.5, \"w\": 0.8} = lies on that perspective plane (x, y, w are shares OF THE PLANE); add \"stretch\": true for vanishing point text - long letters running back";
const LIGHTSAY = "{\"dim\": 40, \"lights\": [{\"kind\": \"" + PC.LIGHTS.join(" | ") + "\", \"x\": 0.5, \"y\": 0.1, \"kelvin\": 3200}], \"sun\": {\"height\": 25, \"from\": \"left | right\"}} (real light on the pictures; dim darkens the rest)";
const SHAPESAY = PC.SHAPES.join(", ");

function block(o) {
  const fx = ((o && o.fx) || []).slice(0, 12);
  return "- YOUR ADVANCED TOOLS - use the one to three that make THIS idea better (and every one the brief asks for), never all of them:\n"
    + "  on any layer: " + KEYSAY(fx) + ".\n  on text: " + TEXTSAY + ".\n  on a picture with \"src\": " + LOGOSAY + ". A LOGO is only ever Tim's own picture (its \"src\") or simple shapes - NEVER an image layer with a prompt: the AI would make up another company's logo.\n  layers together: " + PLACESAY + ". Define planes beside \"layers\": \"planes\": [{\"name\": \"floor\", \"corners\": [[0.3, 0.6], [0.7, 0.6], [1.2, 1], [-0.2, 1]]}] "
    + "(four page points, clockwise from the plane's own top left); \"perspective\": [four corners] on a layer stretches just that layer.\n"
    + "  more shapes: " + SHAPESAY + " (star, burst: \"points\"); shaping: \"cut\" / \"add\" / \"intersect\": [{\"shape\", x, y, w, h}] on a shape takes other shapes out of it, joins them to it or keeps where they meet.\n"
    + "  the light, beside \"layers\": \"lighting\": " + LIGHTSAY + "; \"backlight\": {\"mode\": \"halo | lightbox | neon\", \"color\"} on a text or shape makes it a lit sign.\n"
    + "  A framed or clipped picture is listed right after the layer it goes into. Words on a curve, in 3D or with a preset stay short and big (a title, a badge) - details stay plain.\n";
}
function editBlock(o) {
  const fx = ((o && o.fx) || []).slice(0, 12);
  return "- the image editor's advanced tools, on any layer (null takes one off again): " + KEYSAY(fx) + "; \"shadow\", \"glow\", \"outline\", \"gradient\": {…}; on text: " + TEXTSAY + "; on a picture: " + LOGOSAY + "; " + PLACESAY + "; on a shape: \"shape\": \"" + PC.SHAPES.slice(0, 12).join(" | ") + " …\", \"cut\" / \"union\" / \"intersect\": [{\"shape\", x, y, w, h}]; \"backlight\": {\"mode\": \"halo | lightbox | neon\", \"color\"}\n"
    + "- {\"lighting\": " + LIGHTSAY + "} lights the pictures (null = no lighting); {\"planes\": [{\"name\": \"wall\", \"corners\": [[x, y] × 4, clockwise from its top left]}]} makes perspective planes to put layers on\n";
}

/* ---- 3.535.0: Tim's logo */
const LOGO = /\blogos?\b|\bbrand ?mark\b|\bemblem\b/i, METAL = { gold: "Gold", golden: "Gold", silver: "Chrome", chrome: "Chrome", neon: "Neon", platinum: "Chrome" };
const CW = "(#[0-9a-f]{6}|(?:shiny |metallic |real |warm |bright )*(?:gold(?:en)?|silver|chrome|platinum|neon)(?: foil)?|(?:dark |light |hot |sky )?(?:red|crimson|maroon|orange|amber|yellow|cream|green|olive|lime|teal|turquoise|blue|navy|purple|violet|pink|magenta|brown|beige|white|black|gr[ae]y))";
/** the colour a few words give the logo -> {preset} | {recolor} | null (pure) */
function colourOf(w) { const s = low(w).replace(/\b(?:shiny|metallic|real|warm|bright|foil)\b/g, " ").replace(/\s+/g, " ").trim(); if (METAL[s]) return { preset: METAL[s] }; const h = require("./designEdit").hexOf(s); return h ? { recolor: h } : null; }
function logoColour(t) {
  const s = noQuotes(t).replace(/\s+/g, " "), m = new RegExp("\\b" + CW + "\\s+logo\\b", "i").exec(s) || new RegExp("\\blogo\\b[^.,;~]{0,24}?\\b(?:in|to|as|is|be|into|it)?\\s*" + CW + "\\b", "i").exec(s) || new RegExp("\\blogo\\b[^.]{0,60}\\b(?:make|turn|colou?r|recolou?r) it (?:to |into |in )?" + CW + "\\b", "i").exec(s); return m ? colourOf(m[1]) : null;
}
/** Tim's logo among the pictures he gave (pure): the one called / seen as a logo, else the only picture in the reference docker; the one put in last when several fit */
function logoOf(pictures) {
  const P = (pictures || []).filter((p) => p && p.src).reverse(), R = P.filter((p) => p.refDocker), n = (p) => String(p.desc || "") + " " + String(p.file || "");
  return R.find((p) => LOGO.test(n(p))) || (R.length === 1 ? R[0] : null) || P.find((p) => LOGO.test(n(p))) || R[0] || null;
}
/** a corner / edge with nothing on it for a small square picture, shares of the page (pure) */
function freeBox(layers, ar) {
  const B = (layers || []).filter((l) => l && (l.type === "text" || l.text || (l.type === "shape" && +l.w * +l.h < 0.25 && l.shape !== "line") || l.type === "image")).map((l) => ({ x: +l.x || 0, y: +l.y || 0, w: +l.w || 0.8, h: +l.h || (+l.size || 0.04) * 1.35 * Math.max(1, Math.ceil((String(l.text || "").length * (+l.size || 0.04) * 0.55) / ((+l.w || 0.8) * ar))) }));
  const hit = (c) => B.some((b) => c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y);
  for (const w of [0.26, 0.2, 0.15, 0.11]) { const h = w * ar; for (const y of [0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.95 - h]) for (const x of [0.07, (1 - w) / 2, 0.93 - w]) { const c = { x, y, w, h }; if (y + h <= 0.96 && !hit(c)) return c; } }
  return { x: 0.8, y: 0.05, w: 0.13, h: 0.13 * ar };
}
/** "add this logo to the flyer, make the logo gold" / "make the logo gold and add it to Jason's design" / "use my real logo" on a piece -> {ops, rest} (pure) */
function logoAsk(changes, view, pictures) {
  let t = String(changes || ""); const none = { ops: [], rest: t }; if (!LOGO.test(noQuotes(t))) return none;
  const pic = logoOf(pictures), have = ((view && view.layers) || []).filter((l) => l.type === "pixel" && !l.back && LOGO.test(l.name)), C = logoColour(t), ops = [];
  const put = /(?:^|[.,;]\s*|\b(?:and|then|please|you|to|just)\s+)(?:please\s+)?(?:add|put|place|include|insert|use|stick|drop|bring back|get|swap in|change (?:the |that )?logo (?:to|for|with)|replace (?:the |that )?logo (?:with|by))\s+(?:in\s+|on\s+)?(?:(?:this|my|the|our|that|a|his|it|real|own|actual|right|correct|proper|original)\s+)*(?:[\w#]+\s+){0,2}?(?:logo|it)\b(?:\s*(?:file|picture|image))?(?:\s*(?:<picture \d+>|\(?picture \d+\)?))?(?:\s+(?:(?:to|on|onto|in|into|at|for|from)\s+|(?=top|bottom|upper|lower|middle|cent))[^,.;]{1,60}?)?(?=\s*(?:[,.;!]|$|\s(?:and|then)\s))/i;
  const paint = new RegExp("(?:^|[.,;]\\s*|\\b(?:and|then|please)\\s+)(?:please\\s+)?(?:make|turn|colou?r|recolou?r|change|set|do)\\s+(?:(?:the|my|this|our|that)\\s+)?(?:logo|it)(?:'s)?(?:\\s+colou?r)?(?:\\s+(?:in|to|into))?(?:\\s+an?)?\\s+" + CW + "(?:\\s+colou?r)?(?=\\s*(?:[,.;!]|$|\\s(?:and|then)\\s))", "i");
  const m = put.exec(noQuotes(t)), says = !!m && (/logo/i.test(m[0]) || paint.test(t)), wants = says || (!!pic && !have.length && !!C && paint.test(t)); if (wants && !pic) return none;   // "make the logo gold" with none on it: his, in gold
  const W = /\b(?:(top|upper|bottom|lower)[ -]?(left|right|cent(?:er|re)|middle)?|(left|right)(?= (?:corner|side)))\b/i.exec(wants && m ? m[0] : ""), spot = (w, h) => (W ? { x: /left/i.test(W[0]) ? 0.07 : /right/i.test(W[0]) ? 0.93 - w : (1 - w) / 2, y: /bottom|lower/i.test(W[0]) ? 0.95 - h : 0.05 } : {});
  const cut = (re2) => { t = t.replace(re2, " "); };
  if (wants) {
    const l = have[0], colour = C || {};
    if (l) { const same = l.real && l.real === pic.src; if (!same || !C) ops.push(Object.assign({ layer: l.n, src: pic.id || pic.src, cutout: true }, colour, spot(l.w, l.h))); else ops.push(Object.assign({ layer: l.n, cutout: true }, colour, spot(l.w, l.h))); }
    else { const f = freeBox(((view && view.layers) || []).filter((x) => !x.hidden && !x.back && x.type !== "light" && x.type !== "adjustment" && (x.type !== "pixel" || x.w * x.h < 0.5)).map((x) => ({ type: x.type === "pixel" ? "image" : x.type, shape: x.kind, x: x.x, y: x.y, w: x.w, h: x.h, text: x.text })), view.w / view.h); ops.push({ add: Object.assign({ type: "image", name: "Logo", src: pic.id || pic.src, cutout: true }, colour, f, spot(f.w, f.h)), page: (view.pages || []).length > 1 ? view.pages[0] : undefined }); }
    cut(put); cut(paint); cut(put);
  } else if (paint.test(t) && have.length && C) { ops.push(...have.map((l) => Object.assign({ layer: l.n, cutout: true }, C))); cut(paint); }
  const rest = t.replace(/\s+/g, " ").replace(/^[\s,.;]*(?:(?:and|then|please|also|to it|hey|kevin|(?:can|could|would|will) you|can|could)\b[\s,.;]*)*|[\s,.;]*(?:\b(?:and|then|please|also)[\s,.;]*)*$/gi, "").trim(), tail = ops.length ? new RegExp("^(?:in\\s+)?(?:an?\\s+)?" + CW + "$", "i").exec(rest) : null, C2 = tail && colourOf(tail[1]);   // "use my real logo, in gold"
  if (C2) { for (const o of ops) Object.assign(o.add || o, C2); return { ops, rest: "" }; } return { ops, rest };
}

/* ---- what a brief asks for, in so many words */
const TXT = "(?:text|title|words?|letters?|lettering|writing|heading|headline|slogan|tagline|name|type|typography)", PIC = "(?:pictures?|photos?|images?|artwork|portrait)";
const PRE = "(gold(?:en)?|chrome|silver|neon|emboss(?:ed)?|glass|3[- ]?d pop|retro|fire|flam(?:es?|ing)|ice|icy|frozen|letterpress)";
const re = (s, f) => new RegExp(s.replace(/TXT/g, TXT).replace(/PIC/g, PIC).replace(/PRE/g, PRE), f || "i");
const FRAME_SHAPE = "(heart|star|circle|oval|cloud|house|moon|drop|arch|shield|bubble|burst|leaf|hexagon|triangle)";
function which(b) { return re("\\b(?:sub ?title|tagline|slogan)\\b[^.,;]{0,24}\\b(?:on|along|around|in)\\b").test(b) ? "sub" : "title"; }
function asked(text) {
  const b = low(noQuotes(text)).replace(/\s+/g, " "), a = {};
  const no = (w) => re("\\b(?:no|without|not|don'?t|avoid)\\s+(?:any |a |the |use )?(?:\\w+ ){0,2}" + w).test(b);
  if (/\b(?:puzzle|jigsaw) (?:pieces?|effect|look|cut|style)|\b(?:as|like|into|in) (?:a )?(?:\w+ )?(?:jigsaw|puzzle)\b|\bjigsaw puzzle (?:pieces?|effect)\b/.test(b) && !no("(?:puzzle|jigsaw)")) {
    const n = /(\d{1,3}) (?:\w+ )?pieces/.exec(b), m = /(\d{1,2}|one|two|three|a few|some|few) (?:\w+ )?(?:pieces? )?(?:are |is )?(?:missing|taken out|falling|out|gone|loose)|missing pieces?/.exec(b), w = { one: 1, two: 2, three: 3 };
    a.puzzle = Object.assign({ look: "jigsaw", pieces: n ? +n[1] : 24 }, m ? { missing: m[1] ? w[m[1]] || +m[1] || 3 : 3 } : {});
  } else if (/\bstained[- ]glass (?:effect|look|style|window)|\b(?:shattered|smashed|broken)[- ]glass (?:effect|look)|\bmosaic (?:effect|look)/.test(b)) a.puzzle = { look: PC.lookOf(b.match(/stained|shattered|smashed|mosaic|broken/)[0] + " glass"), pieces: 40 };
  if (re("\\b(?:curved|arched|curvy)\\s+TXT\\b|\\bTXT\\b[^.,;]{0,30}\\b(?:on|along|in|around|following|over)\\s+(?:an?\\s+|the\\s+)?(?:\\w+\\s+)?(?:arc|curve|circle|wave|path|arch|ring)\\b|\\btext on (?:a )?path\\b").test(b) && !no("curv")) a.path = { which: which(b), kind: /\b(?:circle|ring|circular|around the badge)\b/.test(b) ? "circle" : /\bwav[ey]/.test(b) ? "wave" : /\bsmile|\bdownward/.test(b) ? "smile" : "arc" };
  let m = re("\\bPRE(?:[- ](?:foil|metal(?:lic)?|effect|style))*\\s+TXT\\b").exec(b) || re("\\bTXT\\b(?:\\s+(?:is|are|should be|set|done|made))?\\s+(?:in|of|as|like)\\s+(?:a |an |shiny |real |solid )*PRE\\b(?!\\s+(?:frame|background|rule|line|border))").exec(b);
  if (m && !no("PRE")) a.preset = PC.presetOf(m[1].replace(/^icy$/, "ice").replace(/^flaming$/, "fire").replace(/[- ]/g, " ").replace("3 d", "3d")) || "";
  if (!a.preset) { const f = fxNames().find((n) => n.length > 4 && low(text).includes(low(n))); if (f) a.preset = f; } if (!a.preset) delete a.preset;
  if (re("\\bPIC\\b[^.,;]{0,40}\\b(?:inside|in|through|clipped (?:in)?to|fill(?:ing|s)?)\\s+(?:the\\s+)?(?:\\w+\\s+)?(?:letters|lettering|TXT)\\b|\\b(?:letters|TXT)\\s+(?:is |are )?filled with\\b(?!\\s+(?:a\\s+)?(?:gradient|colou?r|gold))|\\bclipping mask").test(b)) a.clip = true;
  m = re("\\b(?:in|inside|into)\\s+(?:an?|the)\\s+(?:\\w+\\s+)?" + FRAME_SHAPE + "(?:[- ]shaped?)?(?:\\s+(?:frame|shape|window))?\\b").exec(b); const fr = re("\\b" + FRAME_SHAPE + "[- ](?:shaped )?frame\\b").exec(b);
  if ((m && re("\\bPIC\\b").test(b) && !re("\\bTXT\\b[^.,;]{0,20}\\b(?:in|inside)\\s+(?:an?|the)\\s+(?:\\w+\\s+)?" + FRAME_SHAPE).test(b)) || fr) a.frame = (fr || m)[1];
  if (re("\\bTXT\\b[^.,;]{0,40}\\b(?:on|painted on|across|lying on)\\s+the\\s+(?:\\w+\\s+)?(floor|ground|road|street|wall|building)\\b|\\bvanishing point\\b|\\bperspective planes?\\b|\\b(?:in|with)\\s+perspective\\b").test(b)) a.plane = /\b(?:wall|building)\b/.test(b) ? "wall" : "floor";
  if (/\bspot ?lights?\b|\bstage lights?\b|\blighting effects?\b|\blit (?:by|from)\b|\bwith (?:\w+ )?lighting\b|\badd (?:some )?light(?:ing|s)\b|\bsun ?light (?:from|across)|\bflood ?lights?\b|\bstreet ?lamps? lighting/.test(b) && !no("light")) a.light = /\bsun/.test(b) ? { sun: { height: 25, from: /\bright\b/.test(b) ? "right" : "left" }, dim: 20 } : { dim: 40, lights: /\bflood|\bstadium/.test(b) ? [{ kind: "stadium", x: 0.2, y: 0.06 }, { kind: "stadium", x: 0.8, y: 0.06 }] : [{ kind: "down", x: 0.3, y: 0.05, kelvin: 3200 }, { kind: "down", x: 0.7, y: 0.05, kelvin: 3200 }] };
  if (re("\\b(?:3[- ]?d|three[- ]dimensional|extruded)\\s+TXT\\b|\\bTXT\\s+in\\s+3[- ]?d\\b").test(b) && a.preset !== "3D Pop") a.extrude = true;
  if (re("\\b(?:warped|bulging|flag[- ]shaped|wavy)\\s+TXT\\b|\\bwarp(?:ed)? the TXT\\b").test(b) && !a.path) a.warp = /\bbulg/.test(b) ? "bulge" : /\bflag/.test(b) ? "flag" : "wave";
  if (/\bdrop ?shadows?\b/.test(b) && !no("(?:drop )?shadow")) a.shadow = true;
  if (/\bgradient(?:s|\s+fills?)?\b/.test(b) && !no("gradient")) a.gradient = true;
  m = /\b(multiply|screen|overlay|darken|lighten|colou?r dodge|colou?r burn|hard light|soft light|difference|exclusion|luminosity)\b(?= (?:blend|mode|the|over|a|it)|$|[.,;])/.exec(b); if (/\bblend(?:ing)? modes?\b/.test(b) || (m && /\bblend/.test(b))) a.blend = PC.blendOf(m ? m[1] : "") || "soft-light";
  m = /\b(starburst|sunburst|burst|star|ribbon|shield|heart|tag|bubble)(?:[- ]shaped)? (?:price )?(?:badge|sticker|tag|banner|seal)\b/.exec(b) || /\bprice (?:in|on) (?:a|the) (starburst|sunburst|burst|star|ribbon|shield|heart|tag|bubble)\b/.exec(b); if (m) a.badge = PC.shapeName(m[1]) || "burst";
  return a;
}
const texts = (s) => (s.layers || []).filter((l) => l && (l.type === "text" || (l.text && !l.type))), titleOf = (s) => { const T = texts(s); return T.find((l) => /\btitle\b|headline|heading/i.test(l.name || "") && !/sub/i.test(l.name)) || T.slice().sort((x, y) => (+y.size || 0) - (+x.size || 0))[0] || null; };
const subOf = (s) => texts(s).find((l) => /sub ?title|tagline|slogan/i.test(l.name || "")) || titleOf(s);
const craftOf = (l, type) => PC.clean(l, 1000, 1400, type || l.type) || {};
function has(s) {
  const L = s.layers || [], c = L.map((l) => craftOf(l, l.type || (l.text ? "text" : l.shape ? "shape" : "image"))), any = (k) => c.some((x) => x[k]);
  const bg = s.background && typeof s.background === "object" ? PC.clean(s.background, 1000, 1400, "image") || {} : {}, st = JSON.stringify(L);
  return { puzzle: any("puzzle") || !!bg.puzzle, path: any("path"), preset: any("preset") || any("fx"), clip: any("clip"), frame: any("frame"), plane: any("plane"), light: !!PC.cleanPage(s, 1000, 1400).lighting || any("backlight"), extrude: any("extrude"), warp: any("warp"),
    shadow: L.some((l) => l && l.shadow), gradient: /"gradient"/.test(st), blend: L.some((l) => l && PC.blendOf(l.blend || l.blend_mode) && PC.blendOf(l.blend || l.blend_mode) !== "normal"), badge: L.some((l) => l && l.type === "shape" && PC.shapeName(l.shape)) };
}
const SAY = { puzzle: "cut into pieces", path: "words on a curve", preset: "preset letters", clip: "the picture inside the letters", frame: "a picture in a shape", plane: "a perspective plane", light: "lighting", extrude: "3D letters", warp: "warped letters", shadow: "a drop shadow", gradient: "a gradient fill", blend: "a blend mode", badge: "a shaped badge" };
const used = (spec) => { const h = has(spec || {}), b = spec && spec.back ? has(spec.back) : {}; return Object.keys(SAY).filter((k) => h[k] || b[k]).map((k) => SAY[k]); };
function ensure(spec, brief, pictures) {
  const a = asked(brief), added = []; if (!spec || !Array.isArray(spec.layers)) return added;
  const lg = LOGO.test(noQuotes(brief)) && spec.kind !== "logo" ? logoOf(pictures, brief) : null;
  if (lg) {                                                                        // his logo: placed as it is, never drawn by the AI
    const L0 = spec.layers.concat((spec.back && spec.back.layers) || []), mine = L0.filter((l) => l && l.type === "image" && (l.src === lg.id || l.src === lg.src)), made = L0.filter((l) => l && l.type === "image" && !l.src && /\blogo\b|\bbrand ?mark\b/i.test(`${l.name || ""} ${l.prompt || ""}`)), C = logoColour(brief);
    for (const l of made) { l.src = lg.id || lg.src; delete l.prompt; delete l.shape; mine.push(l); }
    if (!mine.length) { const S0 = Array.isArray(spec.size) ? spec.size : [1000, 1414], l = Object.assign({ type: "image", name: "Logo", src: lg.id || lg.src }, freeBox(spec.layers, S0[0] / S0[1])); spec.layers.push(l); mine.push(l); added.push("your logo"); }
    for (const l of mine) { l.cutout = true; if (C && !l.preset && !l.recolor) Object.assign(l, C); }
  }
  if (!Object.keys(a).length) return added; const h = has(spec), L = spec.layers, T = titleOf(spec), put = (k) => added.push(SAY[k]);
  const S = Array.isArray(spec.size) ? spec.size : [1000, 1414], ar = S[0] / S[1], bg = spec.background && typeof spec.background === "object" ? spec.background : (spec.background = {}), pics = L.filter((l) => l && l.type === "image");
  const subject = (/(?:pictures?|photos?|images?|portrait) of (?:a |an |the |my |our )?([^,.;~]{3,60}?)(?= (?:in|inside|on|with|as)\b|[,.;~]|$)/i.exec(noQuotes(brief)) || [])[1] || "", prompt = (subject ? subject + ", " : "") + String(bg.prompt || "rich colourful scene, cinematic light, high detail, no text, no letters");
  if (a.puzzle && !h.puzzle) { const big = pics.sort((x, y) => (y.w || 0) * (y.h || 0) - (x.w || 0) * (x.h || 0))[0]; if (big) big.puzzle = a.puzzle; else bg.puzzle = a.puzzle; put("puzzle"); }
  if (a.badge && !h.badge) { const b = L.find((l) => l && l.type === "shape" && /badge|seal|price|sticker/i.test(l.name || "")); if (b) { b.shape = a.badge; put("badge"); } }
  if (a.shadow && !h.shadow && T) { T.shadow = { color: "#000000", opacity: 0.55, distance: 0.005, size: 0.012 }; put("shadow"); }
  const gradient = () => { if (!a.gradient || h.gradient || !T) return; const p = (spec.palette || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)), c0 = T.color || "#ffffff", G = { angle: 180, stops: [c0, p.find((c) => c.toLowerCase() !== c0.toLowerCase() && c !== p[0]) || "#f0a030"] }, F = T.preset ? L.find((l) => l && l.type === "shape" && l.shape !== "line" && l.fill && !l.gradient) : T; if (F) F.gradient = G; else bg.gradient = G; put("gradient"); };   // ready-made letters have their own colours: the gradient goes on a shape
  if (a.blend && !h.blend) { const t = pics[0]; if (t) t.blend = a.blend; else L.unshift({ type: "shape", name: "Colour wash", shape: "rect", x: 0, y: 0, w: 1, h: 1, fill: (spec.palette || [])[1] || "#e8b04a", opacity: 0.55, blend: a.blend }); put("blend"); }
  if (T && a.preset && !h.preset) { T.preset = a.preset; delete T.gradient; put("preset"); }
  if (T && a.extrude && !h.extrude) { T.extrude = { depth: 0.012 }; put("extrude"); }
  if (T && a.warp && !h.warp && !a.path) { T.warp = { style: a.warp, bend: 35 }; put("warp"); }
  if (T && a.path && !h.path) {
    const t = a.path.which === "sub" ? subOf(spec) : T, w = Math.min(0.84, +t.w || 0.84);
    if (a.path.kind === "circle") { t.path = { kind: "circle" }; t.w = 0.46; t.h = 0.46 * ar; t.x = 0.27; t.y = 0.06; t.size = Math.min(+t.size || 0.05, 0.05); }
    else { const bend = 0.16, up = a.path.kind === "arc" ? bend * w * 0.5 * ar : a.path.kind === "wave" ? bend * w * 0.25 * ar : 0; t.path = { kind: a.path.kind, bend }; t.y = Math.max(0.05, (+t.y || 0.1) - up); }
    t.align = "center"; put("path");
  }
  if (T && a.plane && !h.plane) {
    const was = Array.isArray(spec.planes) ? spec.planes : []; spec.planes = was.filter((p) => p && p.name !== a.plane).concat([a.plane === "wall" ? { name: "wall", corners: [[0.06, 0.1], [0.62, 0.2], [0.62, 0.5], [0.06, 0.56]] } : { name: "floor", corners: [[0.3, 0.56], [0.7, 0.56], [1.05, 0.86], [-0.05, 0.86]] }]);
    const t = a.path && a.path.which !== "sub" ? subOf(spec) : T; t.plane = Object.assign({ name: a.plane, x: 0.5, y: 0.5, w: 0.9 }, a.plane === "floor" && /vanishing/i.test(brief) ? { stretch: true } : {});  if (a.plane === "floor") {      // 3.539.0: the lines that stood where the floor is go under it
      const F = spec.planes[spec.planes.length - 1], O = texts(spec).filter((l) => l !== t && +l.y > 0.5 && +l.y < 0.8).sort((p, q) => p.y - q.y); if (O.length) { for (const c of F.corners) if (c[1] > 0.7) c[1] = 0.77; let y = 0.79; for (const l of O) { l.y = y; y += (+l.size || 0.03) * 1.45; } } const bar = L.findIndex((l) => l && l.name === "Accent bar"); if (bar >= 0 && spec.template) L.splice(bar, 1);
    } put("plane");
  }
  if (T && a.clip && !h.clip) {                                                     // the picture goes INTO the letters: the ground behind is plain, or they would not show
    L.splice(L.indexOf(T) + 1, 0, { type: "image", name: "Picture in the letters", prompt, x: +T.x || 0.08, y: +T.y || 0.1, w: +T.w || 0.84, h: Math.min(0.4, (+T.size || 0.1) * 1.6), clip: T.name || "Title" });
    if (bg.prompt && !a.puzzle) { delete bg.prompt; if (!bg.gradient && !bg.color) bg.color = (spec.palette || [])[0] || "#101014"; } T.weight = 900; if ((+T.size || 0) < 0.12 && String(T.text).length < 12) T.size = 0.13; put("clip");
  }
  if (a.frame && !h.frame) {
    const sh = { circle: "ellipse", oval: "ellipse", hexagon: "polygon", triangle: "triangle" }[a.frame] || a.frame, name = a.frame[0].toUpperCase() + a.frame.slice(1) + " frame", w = 0.5, hh = Math.min(0.42, w * ar), old = pics.find((p) => !p.clip);
    const box = old ? { x: +old.x || 0.25, y: +old.y || 0.1, w: +old.w || w, h: +old.h || hh } : { x: 0.25, y: 0.08, w, h: hh }, at = old ? L.indexOf(old) : Math.max(0, L.findIndex((l) => l && (l.type === "text" || l.text)));
    const F = Object.assign({ type: "shape", name, shape: sh, fill: (spec.palette || [])[1] || "#e8b04a", shadow: { opacity: 0.45, distance: 0.005, size: 0.014 } }, box), P = old ? Object.assign(old, { frame: name, shape: "rect" }) : Object.assign({ type: "image", name: "Picture", prompt, frame: name }, box);
    if (old) L.splice(at, 1, F, P); else { L.splice(at, 0, F, P); if (!subject && bg.prompt) { delete bg.prompt; if (!bg.gradient && !bg.color) bg.color = (spec.palette || [])[0] || "#101014"; } } put("frame");
  }
  gradient();
  if (a.light && !h.light) { spec.lighting = a.light; put("light"); }
  return added;
}

/* ---- a plain change, read without a model */
const AM = "(?:the\\s+)?";
function simple(part, view, seek) {
  const s = String(part || "").trim(), R = (x) => re(x).exec(s); let m;
  const T = (w) => seek(w).filter((l) => l.type === "text"), any = (w) => seek(w).filter((l) => l.type !== "light"), each = (L, o, max) => (L.length && L.length <= (max || 3) ? L.map((l) => Object.assign({ layer: l.n }, o)) : null);
  const picOf = (w) => { const L = any(w).filter((l) => l.type === "pixel"); if (L.length) return L.slice(0, 1); if (/\b(?:picture|photo|image|artwork)\b/i.test(w)) { const P = view.layers.filter((l) => l.type === "pixel" && !l.hidden), f = P.filter((l) => !l.back); return (f.length === 1 ? f : f.length ? [] : P.slice(0, 1)); } return []; };
  if ((m = R("^(?:put|set|place|bend|wrap|run|make)\\s+" + AM + "(.+?)\\s+(?:go\\s+|run\\s+|follow\\s+)?(?:on|along|in|into|around|round)\\s+(?:to\\s+)?(?:an?\\s+)?(?:(slight|gentle|big|strong|deep)\\s+)?(arc|arch|curve|circle|wave|smile)$"))) return each(T(m[1]), { path: { kind: m[3] === "arch" || m[3] === "curve" ? "arc" : low(m[3]), bend: /slight|gentle/i.test(m[2] || "") ? 0.12 : m[2] ? 0.5 : 0.25 } }, 1);
  if ((m = R("^(?:curve|arch|bend)\\s+" + AM + "(.+?)(\\s+down(?:wards?)?)?$"))) return each(T(m[1]), { path: { kind: m[2] ? "smile" : "arc", bend: 0.25 } }, 1);
  if ((m = R("^(?:straighten|flatten)\\s+" + AM + "(.+?)(?:\\s+(?:out|again))?$") || R("^(?:remove|take off|lose|undo)\\s+(?:the\\s+)?(?:curve|arc|circle|wave|warp)\\s+(?:from|on|of)\\s+(.+)$") || R("^make\\s+" + AM + "(.+?)\\s+straight(?:\\s+again)?$"))) { const L = T(m[1]).filter((l) => l.craft && (l.craft.path || l.craft.warp || l.craft.rotate)); return L.length ? L.map((l) => Object.assign({ layer: l.n }, l.craft.path ? { path: null } : {}, l.craft.warp ? { warp: null } : {}, l.craft.rotate ? { rotate: 0 } : {})) : null; }
  if ((m = R("^(?:cut|turn|make|break|chop)\\s+" + AM + "(.+?)\\s+(?:up\\s+)?(?:into|in|to|like|a)\\s+(?:a\\s+)?(?:(\\d{1,3})\\s+)?(?:pieces? of (?:a )?)?(?:(jigsaw|puzzle|stained[- ]glass|shattered[- ]glass)\\s*)+(?:pieces?|window)?(?:\\s+(?:of|with)\\s+(\\d{1,3})\\s+pieces)?(?:,?\\s+(?:with|and)\\s+(\\d{1,2}|one|two|three|a few|some)\\s+(?:pieces?\\s+)?(?:missing|out|gone))?$"))) {
    const W = { one: 1, two: 2, three: 3 }, L = picOf(m[1]).concat(any(m[1]).filter((l) => l.type !== "pixel")).slice(0, 1); return each(L, { puzzle: Object.assign({ look: PC.lookOf(m[3].replace("-", " ")), pieces: +(m[2] || m[4] || 24) }, m[5] ? { missing: W[low(m[5])] || +m[5] || 3 } : {}) }, 1); }
  if ((m = R("^(?:remove|take off|lose|undo)\\s+(?:the\\s+)?(?:jigsaw|puzzle)(?:\\s+(?:pieces|effect|cut))?(?:\\s+(?:from|on)\\s+.+)?$"))) { const L = view.layers.filter((l) => l.craft && l.craft.puzzle); return L.length ? L.map((l) => ({ layer: l.n, puzzle: null })) : null; }
  const FX = "((?:soft|strong|big|heavy|subtle|light|dark|nice|bigger)\\s+)?(drop[- ]?shadow|shadow|glow|outline|bevel|inner shadow|inner glow|gradient)";
  if ((m = R("^(?:add|put|give me)\\s+(?:an?\\s+|some\\s+)?" + FX + "\\s+(?:to|on|under|behind|around|round|over)\\s+(.+)$")) || (m = R("^give\\s+" + AM + "(.+?)\\s+(?:an?\\s+)?" + FX + "$")) && (m = [m[0], m[2], m[3], m[1]])) {
    const L = any(m[3]).filter((l) => !l.back), k = { "drop shadow": "shadow", "drop-shadow": "shadow", dropshadow: "shadow", "inner shadow": "inner_shadow", "inner glow": "inner_glow" }[low(m[2])] || low(m[2]), big = /strong|big|heavy|dark/i.test(m[1] || ""), soft = /soft|subtle|light/i.test(m[1] || "");
    if (k === "gradient") return null; return each(L, { [k]: k === "shadow" ? { opacity: big ? 0.8 : soft ? 0.35 : 0.55, distance: big ? 0.01 : 0.006, size: soft ? 0.02 : 0.012 } : k === "outline" ? { color: "#ffffff", size: 0.003 } : k === "glow" ? { opacity: big ? 1 : 0.8, size: big ? 0.03 : 0.018 } : true });
  }
  if ((m = R("^(?:remove|take off|lose|drop|delete)\\s+(?:the\\s+)?" + FX + "\\s+(?:from|on|under|behind|around|of)\\s+(.+)$"))) { const k = { "drop shadow": "shadow", "drop-shadow": "shadow", dropshadow: "shadow", "inner shadow": "inner_shadow", "inner glow": "inner_glow" }[low(m[2])] || low(m[2]); return each(any(m[3]).filter((l) => !l.back), { [k]: null }); }
  if ((m = R("^(?:make|set|turn|do)\\s+" + AM + "(.+?)\\s+(?:in(?:to)?\\s+)?(?:shiny\\s+|real\\s+|solid\\s+)?(chrome|neon|emboss(?:ed)?|glass|retro|fire|ice|letterpress|3[- ]?d pop|gold foil|gold(?:en)? letters|(?:shiny|metallic|real|foil) gold|gold effect|flaming|frozen)(?:\\s+(?:letters|effect|text|style))?$"))) { const p = PC.presetOf(low(m[2]).replace("flaming", "fire").replace(/shiny|real|foil|letters|effect/g, " ").replace(/-/g, "")); return p ? each(any(m[1]).filter((l) => l.type === "text" || l.type === "shape"), { preset: p }) : null; }
  if ((m = R("^make\\s+" + AM + "(.+?)\\s+3[- ]?d$"))) return each(T(m[1]), { extrude: { depth: 0.012 } });
  if ((m = R("^(?:rotate|tilt|turn|angle)\\s+" + AM + "(.+?)\\s+(?:by\\s+)?(-?\\d{1,3})\\s*(?:°|degrees?|deg)(?:\\s+(left|right|anti-?clockwise|counter-?clockwise|clockwise))?$"))) { const L = any(m[1]).filter((l) => !l.back), d = +m[2] * (/left|anti|counter/i.test(m[3] || "") ? -1 : 1); return L.length && L.length <= 3 ? L.map((l) => ({ layer: l.n, rotate: ((l.craft && +l.craft.rotate) || 0) + d })) : null; }
  if ((m = R("^(?:set|change|switch|blend|put)\\s+" + AM + "(.+?)(?:'s)?\\s+(?:blend(?:ing)? mode\\s+)?(?:to|on|with|in|using)\\s+([a-z]+(?:[ -](?:dodge|burn|light))?)(?:\\s+(?:blend(?:ing)?\\s*)?(?:mode)?)?$")) && PC.blendOf(m[2]) && /blend|mode|multiply|screen|overlay|dodge|burn|light|difference/i.test(s)) return each(any(m[1].replace(/\s*blend(?:ing)? mode.*$/i, "")).filter((l) => !l.back), { blend: PC.blendOf(m[2]) });
  if (/^(?:remove|take off|lose|turn off|delete)\s+(?:the\s+)?(?:lighting|lights?|spot ?lights?|sun ?light)$/i.test(s)) return view.layers.some((l) => l.type === "light") ? [{ lighting: null }] : null;
  if (/^(?:add|put|turn on|give (?:it|me))\s+(?:an?\s+|some\s+|two\s+|the\s+)?(?:\w+\s+)?(?:lighting|lights?|spot ?lights?|sun ?light)(?:\s+(?:from|on|to|across|over)\s+.+)?$/i.test(s)) { const a = asked("with lighting " + s); return a.light ? [{ lighting: a.light }] : null; }
  if ((m = new RegExp("^(?:make|turn|change)\\s+(?:the\\s+)?(.+?)\\s+(?:into\\s+|to\\s+)?an?\\s+(starburst|sunburst|" + FRAME_SHAPE.slice(1, -1) + "|ribbon|tag|ring|arrow)(?:\\s+shape)?$", "i").exec(s))) return each(any(m[1]).filter((l) => l.type === "shape"), { shape: { circle: "ellipse", oval: "ellipse", hexagon: "polygon" }[low(m[2])] || PC.shapeName(m[2]) || low(m[2]) }, 1);
  if ((m = R("^(?:put|place|insert|show|clip)\\s+" + AM + "(.+?)\\s+(?:in|inside|into|to)\\s+" + AM + "(?:letters of\\s+(?:the\\s+)?)?(.+?)(?:'s)?(?:\\s+letters)?$"))) {
    const P = picOf(m[1]).filter((l) => !l.back); if (P.length !== 1) return null; const to = seek(m[2]).filter((l) => l.n !== P[0].n && !l.back)[0]; if (to && to.type === "text") return [{ layer: P[0].n, clip: to.name }]; if (to && to.type === "shape") return [{ layer: P[0].n, frame: to.name }];
    const f = new RegExp("^an?\\s+" + FRAME_SHAPE + "(?:\\s+(?:frame|shape))?$", "i").exec(m[2]) || new RegExp("\\b(?:an?)\\s+" + FRAME_SHAPE + "\\b", "i").exec(s); if (!f) return null;
    const g = low(f[1]), l = P[0], name = g[0].toUpperCase() + g.slice(1) + " frame"; return [{ add: { type: "shape", name, shape: { circle: "ellipse", oval: "ellipse", hexagon: "polygon" }[g] || g, x: l.x, y: l.y, w: l.w, h: l.h, fill: "#ffffff" }, page: l.page }, { layer: l.n, frame: name }];
  }
  return null;
}
module.exports = { logoOf, logoAsk, logoColour, colourOf, freeBox, LOGO, block, editBlock, asked, ensure, used, has, simple, fxNames, SAY, KEYS: PC.KEYS, ALIAS: PC.ALIAS, PC };
