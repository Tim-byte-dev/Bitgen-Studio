// bitGen Studio — scripts/test-captr-32200.js (3.22.0): captions TRANSLATED by the app's language model, bilingual
// captions and an .srt per language - lib/capTranslate.js (a fake LLM here), lib/captions.js, static/capanim.js display()
// and scripts/captions_ass.py (cues / events / srt / langs).
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const CT = require(path.join(ROOT, "lib", "capTranslate.js"));
const CAP = require(path.join(ROOT, "lib", "captions.js"));
const CA = require(path.join(ROOT, "static", "capanim.js"));
const py = (code) => execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0, " + JSON.stringify(path.join(ROOT, "scripts")) + ")\n" + code], { encoding: "utf8" });

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log("PASS: " + name); } else { fail++; console.log("FAIL: " + name + (info !== undefined ? " " + JSON.stringify(info).slice(0, 500) : "")); }
}

(async () => {
  /* ---- languages */
  check("codes: pt-BR / zh_TW kept, junk refused", CT.cleanCode("pt-BR") === "pt-BR" && CT.cleanCode("zh_TW") === "zh-TW" && CT.cleanCode("../x") === "" && CT.cleanCode("english!") === "");
  check("names: a code -> its name, a typed name kept", CT.nameOf("th") === "Thai" && CT.nameOf("Klingon") === "Klingon");
  check("parse: 1. / 2) / 3: / **4.** / 5 | - numbered lines back", JSON.stringify(CT.parse("1. Hola\n2) Mundo\n3: Tres\n**4.** Cuatro\n5 | Cinco\nnote")) === JSON.stringify({ 1: "Hola", 2: "Mundo", 3: "Tres", 4: "Cuatro", 5: "Cinco" }));

  /* ---- translate() with a fake model */
  const calls = [];
  CT.setComplete(async (o) => {
    calls.push(o);
    const lines = o.messages[1].content.split("\n").map((l) => l.replace(/^\d+\.\s*/, ""));
    // the first call drops line 2 (it has to be asked again on its own); "keep" is never translated
    const out = lines.map((t, i) => (calls.length === 1 && i === 1) || /keep/.test(t) ? null : (i + 1) + ". ES:" + t).filter(Boolean);
    return { ok: true, text: "<think>hmm</think>" + out.join("\n") };
  });
  const r = await CT.translate(["Hello", "big world", "two\nlines", "keep me"], { to: "es" });
  check("every line back in order; a dropped one asked again on its own", r.texts[0] === "ES:Hello" && r.texts[1] === "ES:big world" && calls.length >= 2 && calls[1].messages[1].content === "1. big world", r);
  check("a caption's line break goes as ' / ' and comes back as a break", r.texts[2] === "ES:two\nlines", r.texts[2]);
  check("one the model never translates keeps the words as said (counted)", r.texts[3] === "keep me" && r.missing === 1, r);
  check("the prompt names the language", /into Spanish/.test(calls[0].messages[0].content));
  CT.setComplete(async () => ({ ok: false, status: 503, error: "no model loaded" }));
  let err = null; try { await CT.translate(["x"], { to: "fr" }); } catch (e) { err = e; }
  check("no model -> a clear error (503), not a crash", err && err.status === 503 && /language model/.test(err.message), err && err.message);
  err = null; try { await CT.translate(["x"], {}); } catch (e) { err = e; }
  check("no language -> 400", err && err.status === 400);

  /* ---- the captions model keeps the translations and what shows */
  const cue = { start: 1, end: 3, text: "Hello big world", tr: { es: "Hola gran mundo", "x y": "bad" },
    words: [{ s: 1.2, e: 1.6, w: "Hello" }, { s: 1.7, e: 2.1, w: "big" }, { s: 2.2, e: 2.8, w: "world" }] };
  const n = CAP.normalize({ cues: [cue], burn: true, srt: true, show: "both:es" });
  check("normalize: tr kept (bad code out), show + langs", n.cues[0].tr.es === "Hola gran mundo" && !n.cues[0].tr["x y"] && n.show === "both:es" && n.langs.join() === "es", n);
  check("show: junk -> the words as said", CAP.cleanShow("../../x") === "" && CAP.cleanShow("es") === "es" && CAP.cleanShow("both:zh-CN") === "both:zh-CN");
  check(".srt per language", /Hola gran mundo/.test(CAP.toSrt([cue], "es")) && /Hello big world/.test(CAP.toSrt([cue])));

  /* ---- display(): the canvas and the compile pick the same words */
  const d1 = CA.display(cue, "es"), d2 = CA.display(cue, "both:es"), d3 = CA.display(cue, "fr"), d0 = CA.display(cue, "");
  check("display: a translation (its time shared out), both (the words + a still line), none yet -> as said",
    d1.cue.text === "Hola gran mundo" && !d1.cue.words && d2.cue === cue && d2.extra === "Hola gran mundo" && d3.cue === cue && !d3.extra && d0.cue === cue);
  const pc = JSON.parse(py("import captions_ass as C\ncap=json.loads(" + JSON.stringify(JSON.stringify({ cues: [cue] })) + ")\n"
    + "out=[]\nfor s in ['', 'es', 'both:es', 'fr']:\n cap['show']=s; q=C.cues(cap)[0]; out.append([q['text'], q.get('extra') or '', bool(q.get('words'))])\nprint(json.dumps(out))"));
  const jc = ["", "es", "both:es", "fr"].map((s) => { const d = CA.display(cue, s); return [d.cue.text, d.extra || "", !!d.cue.words]; });
  check("python cues() shows what display() shows", JSON.stringify(pc) === JSON.stringify(jc), { pc, jc });

  /* ---- the burned-in captions */
  const dl = (show, anim) => py("import captions_ass as C\nprint(C.ass(json.loads(" + JSON.stringify(JSON.stringify({ cues: [cue], show, style: { anim } })) + "), 1920, 1080))")
    .split("\n").filter((l) => l.startsWith("Dialogue")).map((l) => l.split(",,0,0,0,,")[1]);
  const es = dl("es", "none");
  check("show a translation: the translation burned in", es.length === 1 && es[0] === "Hola gran mundo", es);
  const bn = dl("both:es", "none");
  check("both: the words, the translation on the line under", bn.length === 1 && bn[0] === "Hello big world\\NHola gran mundo", bn);
  const bh = dl("both:es", "highlight");
  check("both + highlight: every word event carries the still translation line", bh.length === 4 && bh.every((t) => t.endsWith("\\NHola gran mundo")) && bh[2].includes("{\\c&H00E6FF&}big{\\r}"), bh);
  const bk = dl("both:es", "karaoke");
  check("both + karaoke: the translation after a 0-long syllable in the text colour (it never fills)", bk.length === 1 && bk[0].endsWith("world\\N{\\k0\\1c&HFFFFFF&}Hola gran mundo"), bk);
  const br = dl("both:es", "reveal");
  check("both + reveal: the translation is up from the start, the words to come hidden", br.length === 4 && br[0].startsWith("{\\alpha&HFF&}Hello big world{\\alpha&H00&}\\N"), br);
  const files = JSON.parse(py("import captions_ass as C\ncap=json.loads(" + JSON.stringify(JSON.stringify({ cues: [cue, { start: 4, end: 5, text: "Bye", tr: { fr: "Salut" } }], show: "es" })) + ")\n"
    + "print(json.dumps({'langs': C.langs(cap), 'main': C.srt(cap), 'es': C.srt(cap, 'es'), 'fr': C.srt(cap, 'fr')}))"));
  check("the compile's .srt files: the words as said, then one per language (missing lines as said)", files.langs.join() === "es,fr" && /Hello big world/.test(files.main) && /Hola gran mundo/.test(files.es) && /\nBye\n/.test(files.es) && /Salut/.test(files.fr), files);

  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
