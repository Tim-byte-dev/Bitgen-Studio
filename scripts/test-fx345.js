#!/usr/bin/env node
/* bitGen Studio 3.345.0: no seams in the holes, 🕸 Cobweb, 💥 a real-glass break, the 🎬 FX features group (ext/imageeditdock/pcpuzzle.js,
 * docs/FEATURES.md + translations). Tim: "the puzzle pieces work now, but they leave thin red lines were the pieces are removed (grey when
 * is is saved) the shattered glass looks like cobwebs (keep them as cobwebs) ... add these 2 to features - fx in features on the website
 * and guide". The real run (pixels): scripts/test-fx345-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), IE = path.join(ROOT, "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
check("the FX dropdown: 💥 Shattered glass, 🕸 Cobweb, 🔫 Bullet holes", P.FXLOOKS.join() === "shatter,cobweb,bullets" && /Cobweb/.test(P.FX.cobweb) && P.norm({ look: "cobweb" }).look === "cobweb" && P.norm({ look: "cobweb" }).hole === "picture");
const box = [0, 0, 600, 400], web = P.generate({ look: "cobweb", rows: 6, cols: 12, holeSize: 10, box }), glass = P.generate({ look: "shatter", rows: 6, cols: 12, holeSize: 10, box });
check("🕸 and 💥 are different cuts (their own cache keys) with the same shape: a hole + rings x cracks", web.key !== glass.key && web.pieces.length === 73 && glass.pieces.length === 73);
const R = (g, k) => Math.hypot(g.pieces.find((p) => p.r === k && p.c === 0).cx - g.pieces[0].cx, g.pieces.find((p) => p.r === k && p.c === 0).cy - g.pieces[0].cy);
check("🕸 the cobweb's rings go evenly all the way out; 💥 the glass's rings crowd round the impact (its 5th ring much nearer)", R(glass, 5) < R(web, 5) * 0.75, [R(glass, 5), R(web, 5)]);
check("…every ring crack knows its ring (the glass draws its outer rings as broken arcs, the cobweb draws them all)",
  web.edges.filter((e) => e.ring != null).length === 7 * 12 && /if \(o\.look === "shatter"\) cracks = cracks\.filter\(\(e\) => e\.ring == null \|\| e\.ring <= 1 \|\| rngOf\(o\.seed, 25, e\.id\)\(\) < 0\.45/.test(SRC));
check("no seams: every piece taken out is ONE path, filled and stroked 1 px (cut-outs, hole fills, the relief over holes, 💥 holes)",
  /function holePath\(pieces\)/.test(SRC) && /function gapless\(g, P\) \{ g\.fill\(P\); g\.save\(\); g\.lineWidth = 1\.2;/.test(SRC) && (SRC.match(/gapless\((?:g|tg|mg), holePath\(/g) || []).length === 5 && !/for \(const id of o\.removed\) \{ const pc = gen\.pieces\[id\]; if \(pc\) (?:t?g)\.fill/.test(SRC));
const langs = ["docs/FEATURES.md", "docs/i18n/ja/FEATURES.md", "docs/i18n/zh-CN/FEATURES.md", "docs/i18n/zh-TW/FEATURES.md"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8").split("\n"));
const at = langs.map((L) => L.findIndex((l) => /^### 🎬 FX/.test(l)));
check("the features list (and so the website, which groups features by these headings) has a 🎬 FX group with 💥 and 🕸 - at the same line in all four languages",
  at[0] > 0 && at.every((i) => i === at[0]) && langs.every((L) => /^- \*\*💥/.test(L[at[0] + 2]) && /^- \*\*🕸/.test(L[at[0] + 3])), at);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
