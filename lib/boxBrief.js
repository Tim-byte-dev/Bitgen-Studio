// bitGen Studio — lib/boxBrief.js (3.360.0): 📦 THE BOX DESIGNER - a brief in plain words ("a box for 6 handmade soaps, eco brand Fern &
// Stone, greens and kraft") -> a BOX SPEC: the box style and its inside size (the 📐 box generator, ext/pushpulldock/ppboxgen.js), the
// outside / inside colours and every panel's copy and layout (Front, Back, Left, Right, Top, Bottom - the names the folded box gives
// them, 3.359.0) that the image editor builds panel by panel, each in its own upright frame (ext/imageeditdock/pcboxdesign.js).
// Step 4 of claude/PROPOSAL-PACKAGING.md - "goal mode designs the box"; the designer workflow of 3.349 (lib/designBrief.js) on a dieline.
// ONE focused LLM call as a senior packaging designer. The user's own words, names and claims are used as given; nothing is made up that
// a box must not carry falsely (a barcode number, a certification, a weight) - a [placeholder] instead.
// Used by the 🎯 goal's editor_box tool (lib/editorAgentTools.js) and the image editor's File ▸ 📦 Design a Box from a Brief…
// (routes/design.js POST /api/design/box).
//   isBox(text) (pure)          a brief that asks for a box / carton / packaging
//   messages(brief) (pure)      the designer's system + the brief
//   parseSpec(text) (pure)      the JSON spec in a reply -> spec | null (needs a box and panels)
//   design(core, {brief, llm_file, complete}) -> {ok, spec} | {ok:false, error} - the spec normalized (pcboxdesign.js normBox); one retry
"use strict";
const path = require("path");
let PB = null;
try { PB = require(path.join(__dirname, "..", "ext", "imageeditdock", "pcboxdesign.js")); } catch (e) { PB = null; }   // the image editor extension

const BOX_RE = /\b(boxe?s?|cartons?|packag(e|es|ing)|tuck[\s-]*end|gift[\s-]*box|soap[\s-]*box|product[\s-]*box|mailer|dieline|die[\s-]*line)\b/i;
const NOT_BOX = /\b(text|check|tick|light|sand|in|out|bounding|dialog|combo|list|message|search|select)[\s-]*box/i;
/** a brief that asks for a box (pure) */
function isBox(text) { const s = String(text || ""); return BOX_RE.test(s.replace(NOT_BOX, "")); }

const FONTS = ["Arial", "Helvetica", "Georgia", "Times New Roman", "Verdana", "Impact", "Trebuchet MS", "Segoe UI", "Courier New"];
const SCHEMA = `{
 "title": "Fern & Stone soap box",
 "box": {"style": "rte", "L": 186, "W": 64, "H": 52, "stock": "card50"},
 "palette": ["#2f5d3a", "#c9b38a", "#f6f1e6", "#1d2a20"],
 "background": {"color": "#c9b38a"},
 "inside": {"color": "#f6f1e6"},
 "panels": {
  "Front": {"background": {"gradient": {"angle": 180, "stops": ["#2f5d3a", "#1d2a20"]}}, "layers": [
   {"type": "image", "name": "Hero", "prompt": "<a picture for the panel: subject, light, mood, style - NO text, letters or logos>", "x": 0.52, "y": 0.08, "w": 0.46, "h": 0.84, "shape": "rect", "radius": 0.08},
   {"type": "text", "name": "Brand", "text": "FERN & STONE", "x": 0, "y": 0.12, "w": 0.5, "size": 7, "font": "Georgia", "weight": 700, "color": "#f6f1e6", "tracking": 120},
   {"type": "shape", "name": "Rule", "shape": "line", "x": 0, "y": 0.42, "w": 0.3, "h": 0, "stroke": {"color": "#c9b38a", "width": 0.6}},
   {"type": "text", "name": "Product", "text": "Handmade Soap", "x": 0, "y": 0.5, "w": 0.5, "size": 5, "font": "Georgia", "italic": true, "color": "#f6f1e6"},
   {"type": "text", "name": "Contents", "text": "6 bars · cold process", "x": 0, "y": 0.78, "w": 0.5, "size": 2.8, "font": "Segoe UI", "color": "#c9b38a"}]},
  "Back": {"layers": [
   {"type": "text", "name": "About", "text": "<the user's own story / description>", "x": 0, "y": 0, "w": 0.62, "size": 2.6, "font": "Segoe UI", "color": "#1d2a20", "leading": 1.35},
   {"type": "shape", "name": "Barcode area", "shape": "rect", "x": 0.68, "y": 0.45, "w": 0.32, "h": 0.55, "fill": "#ffffff"},
   {"type": "text", "name": "Barcode", "text": "[Barcode]", "x": 0.68, "y": 0.66, "w": 0.32, "size": 2.2, "font": "Courier New", "color": "#1d2a20", "align": "center"}]},
  "Left": {"layers": [{"type": "text", "name": "Brand", "text": "FERN & STONE", "x": 0, "y": 0.35, "w": 1, "size": 4, "font": "Georgia", "weight": 700, "color": "#2f5d3a", "align": "center"}]},
  "Right": {"layers": [{"type": "text", "name": "Ingredients", "text": "Ingredients: [Ingredients]", "x": 0, "y": 0.1, "w": 1, "size": 2, "font": "Segoe UI", "color": "#1d2a20"}]},
  "Top": {"background": {"color": "#2f5d3a"}, "layers": [{"type": "text", "name": "Brand", "text": "FERN & STONE", "x": 0, "y": 0.3, "w": 1, "size": 6, "font": "Georgia", "weight": 700, "color": "#f6f1e6", "align": "center"}]},
  "Bottom": {"layers": [{"type": "text", "name": "Small print", "text": "Made by [Maker] · [Address] · Please recycle", "x": 0, "y": 0.4, "w": 1, "size": 1.8, "font": "Segoe UI", "color": "#1d2a20", "align": "center"}]}
 }
}`;
/** the designer's messages (pure) */
function messages(brief) {
  return [
    { role: "system", content: "You are a senior packaging designer working in bitGen Studio. You do not draw - you write the BOX SPEC: the studio's box "
      + "generator makes the dieline from it, then the image editor builds every panel exactly, layer by layer (text, vector shapes, gradient fills, "
      + "shadows, AI pictures), each panel in its own upright frame so it reads the right way up when the box is folded.\n\nTHE BOX\n"
      + "- style: \"rte\" reverse tuck end (the classic retail carton - most products), \"ste\" straight tuck end (a display front), \"tray\" a four-wall "
      + "tray (gift sets, chocolates, fruit - \"lid\": true adds a lid), \"sleeve\" a four-panel tube open at both ends (over a tray or a bar of soap).\n"
      + "- L, W, H = the INSIDE size in mm that holds the product with 1-3 mm of room: think how the items sit (e.g. 6 soap bars 60 × 90 × 25 mm lying "
      + "in a row of 3, 2 high = L 3 × 60 + 6, W 90 + 4, H 2 × 25 + 2). If the user gives no sizes, use real typical sizes of the product.\n"
      + "  L is the front's width, W front to back, H the height (for a tray, H is the wall height).\n"
      + "- stock: card35 | card50 (default) | card80 (rigid feel) | eflute | bflute (corrugated - shipping, heavy).\n\nTHE PANELS (the names the folded box gives them)\n"
      + "- rte / ste: Front and Back (L wide × H tall), Left and Right (W × H), Top and Bottom (L × W). tray: Bottom (L × W, seen from below), Front, Back "
      + "(L × H), Left, Right (W × H). sleeve: Front, Back (L × H), Left, Right (W × H).\n"
      + "- Each panel: {\"background\": {\"color\" | \"gradient\" | \"prompt\"} (optional - it covers the whole panel), \"layers\": [bottom first]}. "
      + "Layer x, y, w, h are SHARES of the panel's SAFE area as it reads upright (0, 0 = its top-left; it is already inside the 3 mm band that a cut or "
      + "fold may wander into - so 0 and 1 are fine). A text's \"size\" is its letter height in MILLIMETRES - think of the real box: a brand 6-20 mm on the "
      + "front (smaller on a small panel), a product name 4-10, body 2.5-3.5, small print 1.8 at the least. A text wraps inside w and gets smaller when it "
      + "does not fit its panel. Shape stroke widths are mm too; shadow / glow distance and size are shares of the panel height (0.005-0.02).\n"
      + "- Text layers: text, font (at most TWO from: " + FONTS.join(", ") + "), weight 100-900, italic, color, align left | center | right, leading, "
      + "tracking (0-400), uppercase, shadow {color, opacity, distance, size}, outline {color, size}, glow, gradient. Shapes: rect (radius = a share of its "
      + "smaller side), ellipse, line (x, y to x + w, y + h, stroke {color, width}), triangle, polygon (sides); fill \"#hex\" or gradient {angle (CSS: 180 = "
      + "top to bottom), stops}; opacity. Image layers {\"type\": \"image\", \"name\", \"prompt\", x, y, w, h, \"shape\": \"rect\" | \"ellipse\"} = an AI picture "
      + "(the product, an illustration, a texture) - give the FRONT one hero picture when it suits the brand; their prompts NEVER ask for text, letters, "
      + "words, logos or signs.\n"
      + "- A real designer's box: the FRONT sells (brand, product name, a hero picture or a strong graphic, what is inside - count / weight as the user "
      + "said it); the BACK tells (the user's description or story, how to use, a white barcode area with \"[Barcode]\"); the sides repeat the brand and "
      + "carry ingredients / features; the TOP shows the brand (it is seen on a shelf from above); the BOTTOM carries small print (maker, address, "
      + "recycling). One palette of 3-5 colours over the whole box (\"background\".color = the outside colour that shows where no panel covers it - its "
      + "flaps and edges), the same fonts on every panel, readable contrast (a band or a gradient behind text over a picture). \"inside\".color = the "
      + "stock's inside (usually plain: white, kraft #c8a878 or a brand colour).\n"
      + "- Use the user's own words, names, claims and details exactly. Never invent a barcode number, a weight, a certification, an address, a "
      + "website or ingredients - write a clear placeholder like [Barcode], [Net weight], [Ingredients], [Website].\n\n"
      + "Reply with ONLY the JSON spec, like this example (a different box - design your own):\n" + SCHEMA },
    { role: "user", content: "BRIEF: " + String(brief || "").slice(0, 4000) },
  ];
}
/** the spec in a reply (pure) */
function parseSpec(text) {
  const s = String(text || ""), f = /```(?:json)?\s*([\s\S]*?)```/i.exec(s), raw = f ? f[1] : s;
  for (const cand of [raw, (/\{[\s\S]*\}/.exec(raw) || [""])[0]]) {
    if (!cand) continue;
    try { const v = JSON.parse(cand); if (v && typeof v === "object" && v.box && typeof v.box === "object" && v.panels && typeof v.panels === "object") return v; } catch (e) { /* not JSON */ }
  }
  return null;
}
let completeFn = null; function setComplete(f) { completeFn = f; }   // tests
async function design(core, o) {
  const x = o || {}, brief = String(x.brief || "").trim();
  if (!brief) return { ok: false, error: "say what box to design (what goes in it, the brand, its look)" };
  if (!PB) return { ok: false, error: "the image editor extension (its box designer, pcboxdesign.js) is not installed" };
  const LC = require("./llmChat"), complete = x.complete || completeFn || ((y) => LC.complete(core, y));
  const msgs = messages(brief);
  for (let tryN = 0; tryN < 2; tryN++) {
    const r = await complete({ messages: msgs, temperature: 0.7, max_tokens: 3600, llm_file: x.llm_file || undefined });
    if (!r || !r.ok) return { ok: false, error: (r && r.error) || "the LLM did not answer" };
    const spec = parseSpec(LC.stripThinking ? LC.stripThinking(String(r.text || "")) : r.text);
    if (spec) {
      try { const n = PB.normBox(spec); if (Object.keys(n.panels).length) return { ok: true, spec: n, sizes: PB.sizesOf(n.box) }; }
      catch (e) { msgs.push({ role: "assistant", content: String(r.text || "").slice(0, 8000) }, { role: "user", content: "That box cannot be made (" + e.message + "). Fix it and reply with ONLY the JSON spec." }); continue; }
    }
    msgs.push({ role: "assistant", content: String(r.text || "").slice(0, 8000) }, { role: "user", content: "That was not valid JSON with a \"box\" and \"panels\" (Front, Back …). Reply with ONLY the JSON spec." });
  }
  return { ok: false, error: "the LLM did not write a box spec (its reply was not the JSON asked for)" };
}
module.exports = { isBox, messages, parseSpec, design, setComplete, FONTS };
