// bitGen Studio — scripts/test-capanim-32100.js (3.21.0): ANIMATED captions - word by word - and the caption presets.
//   static/capanim.js (the page + lib/captions.js) and scripts/captions_ass.py (the burned-in captions) must time the
//   words the same way; cut() keeps each cue's words; every preset is a valid style; each animation writes the ASS
//   events it should.
"use strict";
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const CA = require(path.join(ROOT, "static", "capanim.js"));
const CAP = require(path.join(ROOT, "lib", "captions.js"));
const py = (code) => execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0, " + JSON.stringify(path.join(ROOT, "scripts")) + ")\n" + code], { encoding: "utf8" });

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log("PASS: " + name); } else { fail++; console.log("FAIL: " + name + (info !== undefined ? " " + JSON.stringify(info).slice(0, 400) : "")); }
}
const near = (a, b) => Math.abs(a - b) < 1e-6;

/* ---- cut() keeps each cue's words */
const words = [{ start: 1, end: 1.4, word: "Hello" }, { start: 1.5, end: 2, word: "there." }, { start: 2.2, end: 2.6, word: "New" }, { start: 2.7, end: 3, word: "one" }];
const cues = CAP.cut(words, {});
check("cut: two cues, each with its words", cues.length === 2 && cues[0].words.length === 2 && cues[0].words[1].w === "there." && cues[1].words[0].s === 2.2, cues);
check("cleanCues keeps the words", CAP.cleanCues(cues)[0].words.length === 2 && CAP.normalize({ cues, burn: true }).cues[1].words.length === 2);
check("cleanCues drops broken words", !CAP.cleanCues([{ start: 0, end: 1, text: "a", words: [{ s: "x", e: 1, w: "a" }] }])[0].words);

/* ---- words(): the real times when they match, shared out when not */
const q = { start: 1, end: 3, text: "Hello big world", words: [{ s: 1.2, e: 1.6, w: "Hello" }, { s: 1.7, e: 2.1, w: "big" }, { s: 2.2, e: 2.8, w: "world" }] };
const w1 = CA.words(q);
check("words: the speech's own times", w1.length === 3 && w1[1].s === 1.7 && w1[2].e === 2.8);
const typed = Object.assign({}, q, { text: "Hi large world" });
const w2 = CA.words(typed);
check("words: typed over -> shared out by length over the cue", near(w2[0].s, 1) && near(w2[2].e, 3) && w2[1].e - w2[1].s > w2[0].e - w2[0].s, w2);
const w3 = CA.words({ start: 0, end: 2, text: "ab cd\nef" });
check("words: the line break is kept", w3[2].br === true && w3[1].br === false);
check("wordAt: -1 before the first word, then each in turn", CA.wordAt(w1, 1.1) === -1 && CA.wordAt(w1, 1.75) === 1 && CA.wordAt(w1, 2.9) === 2);
check("fillOf: half way through a word, the last word fills to the cue's end", near(CA.fillOf(w1, 0, 1.45, 3), 0.5) && near(CA.fillOf(w1, 2, 2.6, 3), 0.5));

/* ---- the same timing in python */
const both = [q, typed, { start: 0, end: 2, text: "ab cd\nef" }, { start: 5, end: 6, text: "x", words: [{ s: 4, e: 7, w: "x" }] }];
const pw = JSON.parse(py("import captions_ass as C\nprint(json.dumps([C._words(c) for c in json.loads(sys.argv[1] if len(sys.argv)>1 else " + JSON.stringify(JSON.stringify(both)) + ")]))"));
const jw = both.map(CA.words);
check("python _words = static/capanim.js words()", pw.length === jw.length && pw.every((ws, i) => ws.length === jw[i].length
  && ws.every((x, k) => near(x.s, jw[i][k].s) && near(x.e, jw[i][k].e) && x.w === jw[i][k].w && x.br === jw[i][k].br)), { pw, jw });

/* ---- the presets */
check("a dozen presets", CA.PRESETS.length >= 12 && new Set(CA.PRESETS.map((p) => p.id)).size === CA.PRESETS.length);
const bad = CA.PRESETS.filter((p) => { const s = CAP.style(p.style); return Object.keys(p.style).some((k) => String(s[k]) !== String(p.style[k])); });
check("every preset survives style() unchanged (no clamped or unknown values)", !bad.length, bad.map((p) => p.id));
check("every animation is used by some preset", CA.ANIM_IDS.every((a) => CA.PRESETS.some((p) => p.style.anim === a)));
check("style(): an unknown animation -> none, uppercase kept", CAP.style({ anim: "wobble" }).anim === "none" && CAP.style({ uppercase: 1 }).uppercase === true);

/* ---- the ASS each animation writes */
const assOf = (st) => py("import captions_ass as C\nprint(C.ass(json.loads(" + JSON.stringify(JSON.stringify({ cues: [q], style: st })) + "), 1920, 1080))")
  .split("\n").filter((l) => l.startsWith("Dialogue"));
const none = assOf({});
check("none: one line, as before", none.length === 1 && /,Cap,,0,0,0,,Hello big world$/.test(none[0]), none);
const hl = assOf({ anim: "highlight", hi_color: "#ff0000" });
check("highlight: the plain line, then one event per word with it coloured", hl.length === 4 && hl[2].includes("Hello {\\c&H0000FF&}big{\\r} world") && hl[1].includes("0:00:01.20,0:00:01.70"), hl);
const kar = assOf({ anim: "karaoke" });
check("karaoke: one event, \\kf per word to the next word's start", kar.length === 1 && kar[0].includes(",CapK,") && kar[0].endsWith("{\\k20}{\\kf50}Hello {\\kf50}big {\\kf80}world"), kar);
const ksty = py("import captions_ass as C\nprint(C.ass({'cues':[], 'style':{'color':'#ffffff','hi_color':'#00ff00'}}, 1920, 1080))").split("\n").find((l) => l.startsWith("Style: CapK"));
check("karaoke style: fills to hi_color from the text colour", ksty && ksty.includes(",&H0000FF00,&H00FFFFFF,"), ksty);
const pop = assOf({ anim: "pop", uppercase: true });
check("pop: the word bigger, the line in capitals", pop.length === 4 && pop[3].includes("\\fscx115\\fscy115}WORLD{\\r}") && pop[0].endsWith("HELLO BIG WORLD"), pop);
const rev = assOf({ anim: "reveal" });
check("reveal: the words to come are there but invisible", rev.length === 3 && rev[0].includes("Hello {\\alpha&HFF&}big") && rev[2].endsWith(",Hello big world"), rev);
const one = assOf({ anim: "single" });
check("single: one word per event", one.length === 3 && one.map((l) => l.split(",,0,0,0,,")[1]).join("|") === "Hello|big|world", one);
const srt = py("import captions_ass as C\nprint(C.srt(json.loads(" + JSON.stringify(JSON.stringify({ cues: [q], style: { anim: "pop", uppercase: true } })) + ")))");
check("the .srt keeps the words as typed", srt.includes("Hello big world") && !srt.includes("HELLO"));
check("Pop size agrees", Math.round(CA.POP * 100) === +py("import captions_ass as C\nprint(C.POP)").trim());

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
