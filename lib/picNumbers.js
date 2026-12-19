// bitGen Studio — lib/picNumbers.js (3.464.3): name each reference picture in the prompt by its NUMBER.
// Tim (19 Dec, verbatim): "it should match the picture id... make the dress image(n) , (next available number), assets = image n too, the
// character image1, so describe the scene like the girl from picture 1 wearing dress in image(n) sitting on lounge in image(x) in the lounge
// room in image(x)".
// The server writes a placeholder ⟦k⟧ = the k-th of ITS references (lib/characterSelfie.js refsFor - the character first); the page swaps it
// for the real number when Generate sends them (static/index.html - your own reference pictures go first, so the character's are not always
// picture 1): "the woman from picture ⟦1⟧ wearing the red dress from picture ⟦2⟧ … the lounge from picture ⟦3⟧".
//   number(prompt, refs, o) -> the prompt with "from picture ⟦k⟧" after the character and after each thing / outfit / place (pure)
//   resolve(prompt, map)    -> ⟦k⟧ -> the real picture number (map: k -> n); one not sent: its "from picture ⟦k⟧" taken out (pure)
"use strict";
const esc = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tok = (k) => `from picture \u27e6${k}\u27e7`;
const PERSON = /\b(?:a|an|the)\s+((?:\d+[- ]year[- ]old\s+)?(?:young\s+|older\s+|middle-aged\s+)?(?:woman|man|girl|boy|lady|guy|person|teenager))\b/i;
/** the words to find a reference by: its thing's name ("Fridge", "Kevins house - Kitchen" -> "kitchen"), what it has on ("Red dress") */
function namesOf(r, o) {
  const why = String((r && r.why) || "");
  if (r && r.role === "clothing") { const t = String((o && o.outfit) || why.replace(/^what it has on - /i, "")).split(/\s+-\s+/)[0]; return [t]; }
  const head = why.split(",")[0].trim(), parts = head.split(/\s+-\s+/);
  return [...new Set([parts[parts.length - 1], head, parts[0]].map((x) => x.trim()).filter((x) => x.length > 1))];
}
/** "from picture ⟦k⟧" right after the first mention (before a "(…)" description that follows it) - else "" (pure) */
function after(P, name, k) {
  const n = String(name || "").trim(); if (!n) return "";
  const re = new RegExp("\\b(" + esc(n) + "s?)\\b(?!\\s+from picture)", "i"), m = re.exec(P); if (!m) {
    const last = n.split(/\s+/).pop(); if (last === n || last.length < 3) return "";
    const m2 = new RegExp("\\b(" + esc(last) + "s?)\\b(?!\\s+from picture)", "i").exec(P); if (!m2) return "";
    return P.slice(0, m2.index + m2[1].length) + " " + tok(k) + P.slice(m2.index + m2[1].length);
  }
  return P.slice(0, m.index + m[1].length) + " " + tok(k) + P.slice(m.index + m[1].length);
}
/** the prompt with each reference named by its number - the character (a person reference) at the first "a woman / a man …", the outfit
 *  at its name, each thing / place at its name; one the words never name gets a short line at the end ("The fridge is picture ⟦3⟧.") (pure) */
function number(prompt, refs, o) {
  let P = String(prompt || ""); const R = Array.isArray(refs) ? refs : [];
  if (!P || !R.length || /\u27e6\d+\u27e7/.test(P)) return P;
  const tail = [];
  R.forEach((r, i) => {
    const k = i + 1;
    if (r.role === "person" && !(r.subject > 1)) {
      const m = PERSON.exec(P);
      if (m) { P = P.slice(0, m.index) + "the " + m[1] + " " + tok(k) + P.slice(m.index + m[0].length); return; }
      tail.unshift(`The person is the one ${tok(k)}.`); return;
    }
    for (const n of namesOf(r, o)) { const q = after(P, n, k); if (q) { P = q; return; } }
    const nm = namesOf(r, o)[0]; if (nm) tail.push(`The ${nm.toLowerCase()} is the one ${tok(k)}.`);
  });
  return tail.length ? P.replace(/[.\s]*$/, ".") + " " + tail.join(" ") : P;
}
/** ⟦k⟧ -> picture n (map[k] = n); a reference that was not sent: its words stay, the "from picture ⟦k⟧" goes (pure) */
function resolve(prompt, map) {
  const M = map || {};
  return String(prompt || "")
    .replace(/\s*The (?:person|[^.]{1,60}) is the one from picture \u27e6(\d+)\u27e7\./g, (s, k) => (M[k] ? s : ""))
    .replace(/from picture \u27e6(\d+)\u27e7/g, (s, k) => (M[k] ? "from picture " + M[k] : "\u0000"))
    .replace(/\s*\u0000/g, "").replace(/\s{2,}/g, " ").trim();
}
/** no pictures at all (a video made from its photo): every placeholder out (pure) */
function strip(prompt) { return resolve(prompt, {}); }

module.exports = { number, resolve, strip, namesOf };
