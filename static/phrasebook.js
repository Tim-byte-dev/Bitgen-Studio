/* bitGen Studio — static/phrasebook.js (3.448.0): 📖 PHRASES - SAY IT YOUR WAY (window.H3Phrases; the same file in Node - lib/phraseBook.js).
 * Tim (17 Dec, verbatim): "add a dictionary with simalar phrases that i can add so the llm can translate. eg, "create a song" can be create
 * song, make song build song, write song etc. the app doesn't recognize phrases that are not hardcoded at the moment so it will be good to
 * have so people can use more natural language instead of remembering phrases".
 *   An entry: {means: "create a song", also: ["make song", "build song", "write song", …]}. Before bitGen decides what a message asks for
 *   (a song, a screenplay, a selfie, the album, a design, a web search …), the words are put into the phrase it knows: "build me a song about
 *   rain" -> "create a song about rain". Only the matching is changed - the character / the LLM still reads what you wrote.
 *   A phrase matches whole words, any case, with small words allowed between its words ("make song" also matches "make me a song",
 *   "make a new song"); the longest phrase wins where several fit; a sentence that already says the known phrase is left alone.
 *   compile(entries) -> rules    canon(text, entries|rules) -> {text, hits: [{said, means}]}    normal(entries) -> tidy entries (pure)
 */
(function (root) {
  "use strict";
  const FILLER = "(?:(?:a|an|the|me|us|my|our|some|new|little|quick|short|nice|another|one|up)\\s+){0,3}";
  const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  /** tidy entries: means + also (lower case, no empty, no duplicates, a phrase that IS its means left out) (pure) */
  function normal(entries) {
    const out = [], seen = new Map();
    for (const e of entries || []) {
      const means = norm(e && e.means); if (!means) continue;
      const also = [...new Set((Array.isArray(e.also) ? e.also : String((e && e.also) || "").split(/[\n,;]+/)).map(norm).filter((x) => x && x !== means && x.length <= 80))];
      if (seen.has(means)) { const o = seen.get(means); o.also = [...new Set(o.also.concat(also))]; continue; }
      const x = { means, also, mine: !!(e && e.mine) }; seen.set(means, x); out.push(x);
    }
    return out;
  }
  /** each phrase as a whole-word pattern with small words allowed between its words - longest first (pure) */
  function compile(entries) {
    const rules = [];
    for (const e of normal(entries)) for (const a of e.also) {
      const words = a.split(" ").map(esc);
      rules.push({ said: a, means: e.means, n: a.length, re: new RegExp("(^|[^\\p{L}\\p{N}'])(" + words.join("\\s+" + FILLER) + ")(?=$|[^\\p{L}\\p{N}'])", "iu") });
    }
    return rules.sort((x, y) => y.n - x.n);
  }
  /** the words with your phrases put into the ones bitGen knows (pure) -> {text, hits} */
  function canon(text, book) {
    let t = String(text == null ? "" : text); const hits = [];
    const rules = Array.isArray(book) && book.length && book[0].re ? book : compile(book || []);
    for (const r of rules) {
      if (new RegExp("(^|[^\\p{L}\\p{N}'])" + esc(r.means).replace(/ /g, "\\s+") + "(?=$|[^\\p{L}\\p{N}'])", "iu").test(t)) continue;   // it already says it
      const m = r.re.exec(t); if (!m) continue;
      t = t.slice(0, m.index + m[1].length) + r.means + t.slice(m.index + m[0].length);
      hits.push({ said: m[2], means: r.means });
    }
    return { text: t, hits };
  }
  const pure = { normal, compile, canon, FILLER };
  if (typeof module !== "undefined" && module.exports && !(root && root.document)) { module.exports = pure; return; }
  // the page: the whole book (yours + bitGen's) loaded once, again when you save
  let rules = [];
  async function load() { try { const j = await (await root.fetch("/api/phrases")).json(); rules = compile(j.all || []); } catch (e) { rules = []; } return rules.length; }
  load();
  root.H3Phrases = Object.assign({ load, canonNow: (t) => canon(t, rules), count: () => rules.length }, pure);
})(typeof window !== "undefined" ? window : globalThis);
