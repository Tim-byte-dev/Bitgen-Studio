// bitGen Studio — lib/picNumbers.js (3.464.3): name each reference picture in the prompt by its NUMBER.
// Tim (19 Dec, verbatim): "it should match the picture id... make the dress image(n) , (next available number), assets = image n too, the
// character image1, so describe the scene like the girl from picture 1 wearing dress in image(n) sitting on lounge in image(x) in the lounge
// room in image(x)".
// The server writes a placeholder ⟦k⟧ = the k-th of ITS references (lib/characterSelfie.js refsFor - the character first); the page swaps it
// for the real number when Generate sends them (static/index.html - your own reference pictures go first, so the character's are not always
// picture 1): "the woman from picture ⟦1⟧ wearing the red dress from picture ⟦2⟧ … the lounge from picture ⟦3⟧".
//   number(prompt, refs, o) -> the prompt with "from picture ⟦k⟧" after the character and after each thing / outfit / place (pure)
//   resolve(prompt, map)    -> ⟦k⟧ -> the real picture number (map: k -> n); one not sent: its "in image ⟦k⟧" taken out (pure)
// 3.468.0 (Tim, 20 Dec: "put the first 2 pics of the character in the reference docker. Then find her clothes in the wardrobe by id and put
// that in the reference docker. then the prompt should read girl in image1 wearing clothes in image3"): the words are "in image n" now, the
// character's pictures go FIRST in the dock (her two = image 1 and 2, what she has on = image 3), a second picture of her is said once
// ("(image 2 is the same woman)"), and YOUR reference pictures - after hers now - are ⟦y1⟧, ⟦y2⟧ … (yours()).
"use strict";
const esc = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tok = (k) => `in image \u27e6${k}\u27e7`;
const PERSON = /\b(?:a|an|the)\s+((?:\d+[- ]year[- ]old\s+)?(?:young\s+|older\s+|middle-aged\s+)?(woman|man|girl|boy|lady|guy|person|teenager))\b/i;
/** the words to find a reference by: its thing's name ("Fridge", "Kevins house - Kitchen" -> "kitchen"), what it has on ("Red dress") */
function namesOf(r, o) {
  const why = String((r && r.why) || "");
  // 3.469.0: each piece by its own name ("what it has on - Red shirt - cotton" -> "Red shirt"); o.outfit only for an older reference
  if (r && r.role === "clothing") { const t = String(/^what it has on - /i.test(why) ? why.replace(/^what it has on - /i, "") : (o && o.outfit) || why).split(/\s+-\s+/)[0]; return [t]; }
  const head = why.split(",")[0].trim(), parts = head.split(/\s+-\s+/);
  return [...new Set([parts[parts.length - 1], head, parts[0]].map((x) => x.trim()).filter((x) => x.length > 1))];
}
/** "in image ⟦k⟧" right after the first mention (before a "(…)" description that follows it) - else "" (pure) */
function after(P, name, k) {
  const n = String(name || "").trim(); if (!n) return "";
  const re = new RegExp("\\b(" + esc(n) + "s?)\\b(?!\\s+in image)", "i"), m = re.exec(P); if (!m) {
    const last = n.split(/\s+/).pop(); if (last === n || last.length < 3) return "";
    const m2 = new RegExp("\\b(" + esc(last) + "s?)\\b(?!\\s+in image)", "i").exec(P); if (!m2) return "";
    return P.slice(0, m2.index + m2[1].length) + " " + tok(k) + P.slice(m2.index + m2[1].length);
  }
  return P.slice(0, m.index + m[1].length) + " " + tok(k) + P.slice(m.index + m[1].length);
}
/** the prompt with each reference named by its number - the character (a person reference) at the first "a woman / a man …" (a second
 *  picture of it: "(image ⟦2⟧ is the same woman)" right after), the outfit at its name, each thing / place at its name; one the words never
 *  name gets a short line at the end ("The fridge is the one in image ⟦4⟧.") (pure) */
function number(prompt, refs, o) {
  let P = String(prompt || ""); const R = Array.isArray(refs) ? refs : [];
  if (!P || !R.length || /\u27e6\d+\u27e7/.test(P)) return P;
  const tail = []; let first = 0, noun = "", lastCl = 0;
  // 3.517.0 (Tim: "the character wasn't dressed for the selfie shot"): their 👤 LoRA is who they are, so no picture of them goes - the clothes were
  // then named only in the look line at the end. Said at the person ("the woman wearing the red dress in image 1"), and that the picture is the
  // clothes alone (an edit model given a dress on a mannequin made the mannequin)
  const alone = !R.some((r) => r && r.role === "person" && !(r.subject > 1)) && R.some((r) => r && r.role === "clothing");
  R.forEach((r, i) => {
    const k = i + 1;
    if (r.role === "person" && !(r.subject > 1)) {
      // 3.473.0 (Tim: "image1 will be the face, image2 will be the body, try to keep both the same"): her first picture is her face, her
      // second her body - said at her and again at the end
      if (r.part === "body" && first) { const at = P.indexOf(tok(first)); if (at >= 0) { const e = at + tok(first).length; P = P.slice(0, e).replace(new RegExp(esc(tok(first)) + "$"), `(face ${tok(first)}, body ${tok(k)})`) + P.slice(e); } tail.push(`The face exactly as ${tok(first)}.`, `The body exactly as ${tok(k)} - keep both the same.`); return; }
      if (first) { const at = P.indexOf(tok(first)); if (at >= 0) { const e = at + tok(first).length; P = P.slice(0, e) + ` (image \u27e6${k}\u27e7 is the same ${noun})` + P.slice(e); } return; }
      const m = PERSON.exec(P);
      if (m) { P = P.slice(0, m.index) + "the " + m[1] + " " + tok(k) + P.slice(m.index + m[0].length); first = k; noun = m[2].toLowerCase(); return; }
      if (!tail.some((t) => /^The person/.test(t))) tail.unshift(`The person is the one ${tok(k)}.`); else tail[0] = tail[0].replace(/\.$/, ` and image \u27e6${k}\u27e7.`);
      return;
    }
    // 3.468.0 ("girl in image1 wearing clothes in image3"): what it has on, said right after it - when the words name it only later (the
    // "Right now:" line) or not at all
    if (r.role === "clothing" && first) {
      const nm0 = namesOf(r, o)[0], m = new RegExp("\\(face " + esc(tok(first)) + ", body in image \u27e6\\d+\u27e7\\)|" + esc(tok(first)) + "(?:\\s*\\(image \u27e6\\d+\u27e7 is the same [^)]*\\))?").exec(P);
      if (nm0 && m) { const end = m.index + m[0].length, stop = P.indexOf(".", end), at = P.toLowerCase().indexOf(nm0.toLowerCase(), end);
        if (at < 0 || (stop >= 0 && at > stop)) {
          // 3.469.0: a second piece goes on after the first ("wearing the blue jeans in image 3 and the red shirt in image 4")
          const prev = lastCl ? P.indexOf(tok(lastCl)) : -1;
          if (prev >= 0) { const e2 = prev + tok(lastCl).length; P = P.slice(0, e2) + ` and the ${nm0.toLowerCase()} ${tok(k)}` + P.slice(e2); }
          else P = P.slice(0, end) + ` wearing the ${nm0.toLowerCase()} ${tok(k)}` + P.slice(end);
          lastCl = k; return;
        } }
    }
    if (r.role === "clothing" && alone) {
      const nm0 = namesOf(r, o)[0], prev = lastCl ? P.indexOf(tok(lastCl)) : -1, m = lastCl ? null : PERSON.exec(P);
      if (nm0 && prev >= 0) { const e2 = prev + tok(lastCl).length; P = P.slice(0, e2) + ` and the ${nm0.toLowerCase()} ${tok(k)}` + P.slice(e2); lastCl = k; return; }
      if (nm0 && m) {
        const end = m.index + m[0].length, stop = P.indexOf(".", end), at = P.toLowerCase().indexOf(nm0.toLowerCase(), end);
        noun = m[2].toLowerCase();
        if (at >= 0 && (stop < 0 || at < stop)) P = P.slice(0, at + nm0.length) + " " + tok(k) + P.slice(at + nm0.length);   // her own sentence names it already
        else P = P.slice(0, end) + ` wearing the ${nm0.toLowerCase()} ${tok(k)}` + P.slice(end);
        tail.push(`The ${noun} is really wearing the clothes ${tok(k)} - only the clothes come from that picture, not a mannequin, a hanger, another person or its background.`);
        lastCl = k; return;
      }
    }
    // 3.475.0 (Tim, 20 Dec: "the location should come from environment, but location is not working to generate"; 3.471.0: "the location
    // is in <picture(2)>"): the place is said as the place - its own sentence at the end, the picture's words with it - not "With Ocean
    // Grill - Entrance in image 3" alone, which an edit model took for one more thing
    if (r.role === "environment") {
      for (const n of namesOf(r, o)) { const q = after(P, n, k); if (q) { P = q; break; } }   // where the words name it, too ("the kitchen in image 3")
      let nm = String((r.why || "").replace(/^the location - /i, "").split(",")[0] || "the place").replace(/[.\u27e6\u27e7]/g, "").trim().slice(0, 80);
      if (/^[A-Z][a-z]+(?: [a-z]+)*$/.test(nm)) nm = "the " + nm.toLowerCase();   // "Kitchen" -> "the kitchen"; "Ocean Grill - Entrance" stays
      const lk = String(r.looks || "").replace(/[.\u27e6\u27e7()]/g, "").replace(/\s+/g, " ").trim().slice(0, 140);
      tail.push(`The location is ${nm}${lk ? " (" + lk + ")" : ""} ${tok(k)} - the ${noun || "person"} is there: the same place, background and light as ${tok(k)}.`);
      return;
    }
    for (const n of namesOf(r, o)) { const q = after(P, n, k); if (q) { P = q; if (r.role === "clothing") lastCl = k; return; } }
    if (r.role === "pose") { tail.push(`The pose is the one ${tok(k)}.`); return; }   // 3.469.0: the action's picture
    const nm = namesOf(r, o)[0];
    if (nm && r.role === "person") { tail.push(`${nm} is the one ${tok(k)}.`); return; }   // 3.486.0: another person by name (an NPC) - "Sarah Bloom is the one in image 3."
    if (nm) tail.push(`The ${nm.toLowerCase()} is the one ${tok(k)}.`);
  });
  return tail.length ? P.replace(/[.\s]*$/, ".") + " " + tail.join(" ") : P;
}
/** 3.468.0: YOUR reference pictures as its LLM named them ("<Picture 1>", "in picture 2", "image 1" - n of them) -> "in image ⟦y1⟧" … - the
 *  page numbers them after the character's (pure) */
function yours(prompt, n) {
  const c = Math.max(0, n | 0); if (!c) return String(prompt || "");
  return String(prompt || "").replace(/(?:\b(?:in|from|of)\s+)?(?:the\s+)?<?\b(?:picture|image|photo)\s*#?(\d)\b>?/gi, (s, d) => (+d >= 1 && +d <= c ? (/^(?:in|from|of)\s/i.test(s) ? "" : "the one ") + `in image \u27e6y${d}\u27e7` : s));
}
/** 3.517.0: a reference picture of yours that is something to wear - its Type, else what you wrote under it (pure) */
function isClothes(y) {
  const role = String((y && y.role) || "").toLowerCase(), desc = String((y && y.desc) || "");
  if (/cloth|outfit|wardrobe|garment/.test(role)) return true;
  return !!desc && !/^(person|subject|environment|location|place|pose)$/.test(role) && !/\b(?:woman|man|girl|boy|person|people)\b/i.test(desc) && require("./characterLook").GARMENT_RE.test(desc);
}
/** 3.475.0: each of YOUR pictures the words do not name yet gets a line - "The blue mug is the one in image ⟦y1⟧." (its words for it: what
 *  you wrote under it, else its Type, else its file name; a person of yours = "the other person") (pure) */
function yoursSaid(prompt, list) {
  let P = String(prompt || ""); const L = Array.isArray(list) ? list : [], add = [];
  L.forEach((y, i) => {
    if (P.includes(`\u27e6y${i + 1}\u27e7`)) return;
    const nice = String((y && y.name) || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_\-]+/g, " ").replace(/\b\d{3,}\b/g, "").replace(/\s+/g, " ").trim();
    const role = String((y && y.role) || "").trim().toLowerCase();
    let w = String((y && y.desc) || "").replace(/[.\u27e6\u27e7]/g, "").replace(/\s+/g, " ").trim() || (/^(person|subject)$/.test(role) ? "other person" : role && role !== "other" ? role : nice) || "thing";
    w = w.replace(/^(?:a|an|the)\s+/i, "").slice(0, 60);
    // 3.517.0: clothes of yours are ON them, not one more thing in the picture
    if (isClothes(y)) { add.push(`The ${((PERSON.exec(P) || /\b(the) (woman|man|girl|boy|lady|guy|person)\b/i.exec(P) || [])[2] || "person").toLowerCase()} is wearing the ${w} in image \u27e6y${i + 1}\u27e7.`); return; }
    add.push(`The ${w} is the one in image \u27e6y${i + 1}\u27e7.`);
  });
  return add.length ? P.replace(/[.\s]*$/, ".") + " " + add.join(" ") : P;
}
/** ⟦k⟧ -> image n (map[k] = n, map["y1"] = n for yours); a reference that was not sent: its words stay, the "in image ⟦k⟧" goes (pure) */
function resolve(prompt, map) {
  const M = map || {};
  return String(prompt || "")
    .replace(/\s*The location is [^.\u27e6]{0,240}? in image \u27e6(\d+)\u27e7 - the ([^.:]{1,30}) is there: the same place, background and light as in image \u27e6\1\u27e7\./g, (s, k) => (M[k] ? s.split("\u27e6" + k + "\u27e7").join(String(M[k])) : ""))
    .replace(/\s*The (person|[^.]{1,60}) is the one in image \u27e6(y?\d+)\u27e7(?: and image \u27e6(\d+)\u27e7)?\./g, (s, w, k, k2) => (M[k] ? s : k2 && M[k2] ? ` The ${w} is the one in image \u27e6${k2}\u27e7.` : ""))
    .replace(/\s*The [a-z]+ is really wearing the clothes in image \u27e6(\d+)\u27e7 - [^.]*\./g, (s, k) => (M[k] ? s : ""))
    .replace(/ and image \u27e6(\d+)\u27e7/g, (s, k) => (M[k] ? " and image " + M[k] : ""))
    .replace(/\s*The (face|body) exactly as in image \u27e6(\d+)\u27e7( - keep both the same)?\./g, (x, w, k, kb) => (M[k] ? ` The ${w} exactly as in image ${M[k]}${kb || ""}.` : ""))
    .replace(/\(face in image \u27e6(\d+)\u27e7, body in image \u27e6(\d+)\u27e7\)/g, (x, a, b) => (M[a] && M[b] ? `(face in image ${M[a]}, body in image ${M[b]})` : M[a] ? `in image ${M[a]}` : M[b] ? `in image ${M[b]}` : "\u0000"))
    .replace(/\s*\(image \u27e6(y?\d+)\u27e7 is the same ([^)]{1,30})\)/g, (s, k, w) => (M[k] ? ` (image ${M[k]} is the same ${w})` : ""))
    .replace(/in image \u27e6(y?\d+)\u27e7/g, (s, k) => (M[k] ? "in image " + M[k] : "\u0000"))
    .replace(/(?:\s*the one)?\s*\u0000/g, "").replace(/\s{2,}/g, " ").trim();
}
/** no pictures at all (a video made from its photo): every placeholder out (pure) */
function strip(prompt) { return resolve(prompt, {}); }

module.exports = { number, resolve, strip, namesOf, yours, yoursSaid, isClothes };
