// bitGen Studio — lib/characterOwn.js (3.417.0): 🎒 A CHARACTER HAS ONLY WHAT IT HAS - its 🎒 assets and 👗 wardrobe are all it owns
// and wears; something new it mentions owning is ADDED to them (so it stays true next time).
// Tim (16 Dec, verbatim): "the character can't mention things they don't have, if they do then add it to their assets, but limit what
// they have to the assets,wardrobe etc."
//   block(lists)   the rule for its system prompt: what it owns (assets.info), what it wears (wardrobe.info + clothing pictures), "nothing
//                  else"; a new thing it truly gets in the talk (bought, given) or must name -> an OWN: / WEAR: line at the very end
//   parse(reply)   -> {text (the lines taken out), own [{text, detail}], wear [{text, detail}]}
//   mentioned(reply, have)  the safety net: "my <red> car / dog / guitar …" it named that is in none of its lists -> [{text}]
//   added(dir, …)  appended to assets.info / wardrobe.info (dated, the original bitGen's "text | detail | date"), once each
// Pure (scripts/test-own417.js): OWNABLE, WEARABLE, block, parse, mentioned, has.
"use strict";
const fs = require("fs");
const path = require("path");

// what a person can own / wear that a talk names as "my …" (a mood, a day, a friend never counts)
const OWNABLE = ["car", "cars", "ute", "van", "truck", "bike", "bicycle", "motorbike", "motorcycle", "scooter", "boat", "yacht", "caravan", "jeep", "sedan",
  "house", "apartment", "flat", "unit", "cottage", "cabin", "studio", "garage", "garden", "pool",
  "dog", "puppy", "cat", "kitten", "horse", "bird", "parrot", "rabbit", "fish", "pet",
  "guitar", "piano", "keyboard", "violin", "drums", "ukulele", "synth",
  "laptop", "computer", "pc", "phone", "tablet", "ipad", "camera", "drone", "console", "tv", "television", "headphones", "watch", "printer",
  "surfboard", "skateboard", "kayak", "tent", "telescope", "easel", "sewing machine", "espresso machine", "coffee machine"];
const WEARABLE = ["dress", "sundress", "skirt", "jeans", "shorts", "trousers", "pants", "shirt", "t-shirt", "tee", "blouse", "top", "hoodie", "jumper", "sweater",
  "cardigan", "jacket", "coat", "raincoat", "blazer", "suit", "uniform", "bikini", "swimsuit", "boardshorts", "trunks", "wetsuit", "leggings", "pyjamas",
  "boots", "sneakers", "trainers", "sandals", "heels", "shoes", "hat", "cap", "beanie", "scarf", "gloves", "sunglasses", "glasses", "necklace", "earrings",
  "ring", "bracelet", "belt", "bag", "handbag", "backpack"];
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const words = (s) => String(s || "").toLowerCase().match(/[a-z][a-z-]+/g) || [];

/** the rule for the system prompt (its lists as it has them) */
function block(L) {
  const a = (L && L.assets) || [], w = (L && L.wardrobe) || [];
  return "WHAT YOU HAVE - only this, nothing else:\n"
    + `- You own: ${a.length ? a.slice(0, 30).join("; ") : "(nothing listed yet)"}\n`
    + `- You wear: ${w.length ? w.slice(0, 30).join("; ") : "(nothing listed yet)"}\n`
    + "Never mention owning, driving, riding, wearing or using a thing of your own that is not in these lists - say what you do have instead. "
    + "Only when you truly get something new in this conversation (you buy it, someone gives it to you) or must name one you own that is missing, "
    + "end your answer with a line for each: OWN: <the thing> | <a short detail>  (clothes: WEAR: <the item> | <a short detail>). Things that get used up (food, drinks, cash) are your inventory instead (GOT: / ATE: / USED: / SPENT:).";
}
/** -> {text, own, wear} (the lines taken out of what is shown) */
function parse(reply) {
  const own = [], wear = [], keep = [];
  for (const l of String(reply || "").split(/\r?\n/)) {
    const m = /^\s*[*_`>•-]*\s*\**\s*(OWN|WEAR)\s*\**\s*:\s*(.+)$/i.exec(l);
    if (!m) { keep.push(l); continue; }
    const c = m[2].replace(/[*_`]+/g, "").split("|").map((x) => x.trim()), it = { text: (c[0] || "").slice(0, 80), detail: c.slice(1).join(" - ").slice(0, 120) };
    if (it.text) (m[1].toUpperCase() === "WEAR" ? wear : own).push(it);
  }
  return { text: keep.join("\n").trim(), own, wear };
}
/** does a list already have it? (its main word - the last word of the thing - in one of the lines) */
function has(list, thing) {
  const ws = words(thing); if (!ws.length) return true;
  const key = ws[ws.length - 1].replace(/s$/, "");
  return (list || []).some((l) => words(l).some((w) => w === key || w.replace(/s$/, "") === key));
}
/** the safety net: "my (red|old|new …) car" in the reply that none of its lists have -> [{text, kind: own|wear}] */
function mentioned(reply, have) {
  const out = [], t = String(reply || "");
  const re = new RegExp("\\bmy\\s+((?:[a-z-]+\\s+){0,2}?)(" + OWNABLE.concat(WEARABLE).map(esc).sort((a, b) => b.length - a.length).join("|") + ")\\b", "gi");
  let m;
  while ((m = re.exec(t))) {
    const adj = m[1].trim().toLowerCase().split(/\s+/).filter((x) => x && !/^(own|favourite|favorite|little|other|first|only|very|lovely|beloved|trusty|poor|dear)$/.test(x)).join(" ");
    const noun = m[2].toLowerCase(), thing = (adj ? adj + " " : "") + noun, kind = WEARABLE.includes(noun) ? "wear" : "own";
    const list = kind === "wear" ? (have && have.wardrobe) : (have && have.assets);
    if (has(list, noun) || out.some((o) => has([o.text], noun))) continue;
    out.push({ text: thing, kind });
  }
  return out;
}

/* ---- the files (characters/<id>/bitgen/assets.info, wardrobe.info) */
function linesOf(dir, file) {
  try { return require("./characterNotes").parseInfo(fs.readFileSync(path.join(dir, file), "utf8")).lines; } catch (e) { return []; }
}
const asText = (l) => [l.text, l.detail].filter(Boolean).join(" - ");
/** its lists (the clothing pictures count as wardrobe) */
function lists(dir, p) {
  const LK = require("./characterLook");
  return { assets: linesOf(dir, "assets.info").map(asText).filter(Boolean),
    wardrobe: LK.wardrobeItems(linesOf(dir, "wardrobe.info"), "", p && p.clothing).concat(String((p && p.wardrobe) || "").trim() ? [String(p.wardrobe).trim().slice(0, 200)] : []) };
}
/** new things appended (once each, dated) -> [{file, text, detail}] */
function add(dir, items, now) {
  const N = require("./characterNotes"), out = [], day = new Date(+now || Date.now()).toISOString().slice(0, 10);
  for (const [file, kind] of [["assets.info", "own"], ["wardrobe.info", "wear"]]) {
    const mine = items.filter((i) => i.kind === kind); if (!mine.length) continue;
    let head = ["# " + (kind === "own" ? "what I own" : "what I wear")], lines = [];
    try { const pi = N.parseInfo(fs.readFileSync(path.join(dir, file), "utf8")); head = pi.head.length ? pi.head : head; lines = pi.lines; } catch (e) { /* a new file */ }
    for (const i of mine) {
      if (has(lines.map(asText), i.text)) continue;
      const l = { text: i.text, detail: i.detail || (i.said ? "said in a talk" : ""), date: day }; lines.push(l); out.push(Object.assign({ file }, l));
    }
    if (out.some((o) => o.file === file)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), N.infoText(head, lines)); }
  }
  return out;
}
/** a reply checked: OWN / WEAR lines + the safety net -> {text, added} (added to its files) */
function settle(dir, p, reply, now) {
  const L = lists(dir, p), pr = parse(reply);
  const items = pr.own.map((i) => Object.assign({ kind: "own" }, i)).concat(pr.wear.map((i) => Object.assign({ kind: "wear" }, i)))
    .concat(mentioned(pr.text, L).map((i) => Object.assign({ said: true }, i)));
  let added = []; try { added = items.length ? add(dir, items, now) : []; } catch (e) { added = []; }
  return { text: pr.text, added };
}
module.exports = { OWNABLE, WEARABLE, block, parse, has, mentioned, lists, add, settle };
