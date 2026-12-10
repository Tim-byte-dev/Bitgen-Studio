#!/usr/bin/env node
/* bitGen Studio 3.316.0 (Tim: "can you fix these and continue next"): the drawing's three fixes -
 *   1. the A-A cutting-plane line: a thin chain across the view only, thick ends + arrows + letters OUTSIDE the view's dimensions
 *      (V.band) - it ran over the hole positions and the overall height (clipLine; ppdrawing.js);
 *   2. a ⌀ label never lands on another hole / label / dimension (placeLabel);
 *   3. the .pdf shows Chinese / Japanese (a solid named 盒子 一号): the glyphs used embedded from a CJK font (ppdrawout.js cjkFor:
 *      TrueType -> FontFile2 / CIDFontType2, CFF -> FontFile3 CIDFontType0C with fontkit's bad header byte mended; ToUnicode;
 *      a UTF-16 title), the font found by lib/cjkFont.js (GET /api/fonts/cjk).
 * Built on the vendored OpenCascade + fontkit and this computer's IPA Gothic (TrueType) and Noto Sans CJK (CFF). The real run:
 * scripts/test-pp331600-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js")), X = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawout.js"));
const CJ = require(path.join(ROOT, "lib", "cjkFont.js")), FK = require(path.join(ROOT, "static", "vendor", "fontkit.umd.min.js"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const hitB = (u, v) => u[0] < v[2] && v[0] < u[2] && u[1] < v[3] && v[1] < u[3];
const inR = (p, R, e) => p[0] >= R[0] - e && p[0] <= R[2] + e && p[1] >= R[1] - e && p[1] <= R[3] + e;
const pdfOk = (ps) => { const xr = +(/startxref\n(\d+)/.exec(ps) || [])[1], xt = ps.slice(xr).split("\n"), n = +xt[1].split(" ")[1]; return ps.startsWith("xref", xr) && xt.slice(3, 3 + n - 1).every((l, i) => ps.startsWith((i + 1) + " 0 obj", +l.slice(0, 10))); };
(async () => {
  // 2. the label placer alone: a hole where the first choice's text would go -> another way round, clear of it
  const me = { c: [50, 50], r: 5 }, other = { c: [65, 38], r: 6 }, free = D.placeLabel(me.c, me.r, 14, { circles: [me] }, [1, -1]), L = D.placeLabel(me.c, me.r, 14, { circles: [me, other] }, [1, -1]);
  const hitC = (bx, q) => Math.hypot(Math.max(bx[0] - q.c[0], 0, q.c[0] - bx[2]), Math.max(bx[1] - q.c[1], 0, q.c[1] - bx[3])) < q.r;
  check("placeLabel: nothing in the way = the first choice (up-right, the shortest); a hole there = another way, its text clear of both holes",
    free.sx === 1 && free.sy === -1 && free.cost === 8 && hitC(free.box, other) && !hitC(L.box, other) && !hitC(L.box, me) && L.cost < 100, { free, L });
  check("placeLabel: a taken box (a dimension) is kept out of too", !hitB(D.placeLabel(me.c, me.r, 14, { circles: [me], boxes: [free.box] }, [1, -1]).box, free.box));
  const cl = D.clipLine([0, 5], [1, 0], [2, 0, 8, 10]);
  check("clipLine: the part of a line inside a box (and none when it misses)", cl && Math.abs(cl[0] - 2) < 1e-9 && Math.abs(cl[1] - 8) < 1e-9 && D.clipLine([0, 15], [1, 0], [2, 0, 8, 10]) === null);

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  // the 3.315.0 plate whose sheet showed both problems: ⌀ 10 holes at (−30, −15) / (30, 15), a ⌀ 20 at (10, 0), cut through it
  let plate = R.makeBox([-50, -30, 0], [50, 30, 20]);
  [[-30, -15], [30, 15]].forEach(([x, y]) => { plate = plate.cut(R.makeCylinder(5, 60, [x, y, -20])); });
  plate = plate.cut(R.makeCylinder(10, 60, [10, 0, -20]));
  const m0 = plate.mesh({ tolerance: 0.02, angularTolerance: 0.05 }), mesh = { vertices: Array.from(m0.vertices), triangles: Array.from(m0.triangles) };
  const r = D.sheet(mesh, { name: "盒子 一号", section: { n: [0, 1, 0], k: 0 } }), T = r.views.top, C = r.cutline;
  // the holes on the sheet (centre + radius) from the svg's centre marks
  const marks = [...r.svg.slice(r.svg.indexOf('<g id="v-top">'), r.svg.indexOf('<g id="v-right">')).matchAll(/<g class="cl"><line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)"/g)].map((m) => ({ c: [(+m[1] + +m[3]) / 2, +m[2]], r: (+m[3] - +m[1]) / 2 - 1.5 }));
  check("the top view's ⌀ labels: none on a hole, none on another label, none on its dimensions (zones)",
    marks.length === 3 && T.labels.length === 2 && T.labels.every((l) => !marks.some((q) => hitC(l.box, q)) && !T.zones.some((z) => hitB(l.box, z))) && !hitB(T.labels[0].box, T.labels[1].box), { labels: T.labels, marks });
  check("the A-A line: on the top view, its chain from edge to edge of the view only", C && C.view === "top" && C.chain.every((p) => inR(p, T.rect, 1e-6)) && Math.abs(Math.abs(C.chain[1][0] - C.chain[0][0]) - (T.rect[2] - T.rect[0])) < 1e-6, C);
  check("…its thick ends (and their arrows) all OUTSIDE the view's dimensions (the hole positions left, the height right)", C && C.ends.length === 2 && C.ends.every(([p, q, tip]) => !inR(p, T.band, -1e-6) && !inR(q, T.band, -1e-6) && !inR(tip, T.band, -1e-6)), C && { ends: C.ends, band: T.band });
  check("…the arrows look the way the section is seen (along +green = up the top view), A at each", C && Math.abs(C.look[0]) < 1e-9 && Math.abs(C.look[1] + 1) < 1e-9 && C.ends.every(([, q, tip]) => tip[1] < q[1])
    && /<g class="cutline"><line class="cpc"[^>]+\/>(<line class="cpe"[^>]+\/><line class="cpa"[^>]+\/><path class="cah" d="M[^"]+Z"\/><text[^>]*>A<\/text>){2}<\/g>/.test(r.svg));
  const P = X.prims(r.svg), cpe = P.items.filter((i) => i.t === "line" && i.st.layer === "CUTLINE" && i.st.lw === 0.7), dx = X.dxf(r.svg);
  check(".pdf / .dxf: the thick ends solid 0.7 (no dash) - the .dxf gives them their own line type (6 CONTINUOUS) on the dash-dot layer",
    cpe.length === 2 && cpe.every((i) => !i.st.dash) && (dx.match(/\n0\nLINE\n8\nCUTLINE\n6\nCONTINUOUS\n/g) || []).length === 4 && /\n0\nSOLID\n8\nCUTLINE\n6\nCONTINUOUS\n/.test(dx));

  // 3. Chinese / Japanese in the .pdf
  check("lib/cjkFont rank: the language's fonts first (ja: Yu Gothic before YaHei; zh-TW: JhengHei first), unknown names left out",
    CJ.rank(["MSYH.TTC", "YuGothR.ttc", "simhei.ttf", "arial.ttf"], "ja").join() === "YuGothR.ttc,MSYH.TTC,simhei.ttf" && CJ.rank(["msyh.ttc", "msjh.ttc"], "zh-TW")[0] === "msjh.ttc" && CJ.rank(["msyh.ttc", "msjh.ttc"], "zh")[0] === "msyh.ttc");
  check("cjkNeeded: a sheet named 盒子 一号 needs a CJK font, the plain one does not", X.cjkNeeded(r.svg) && !X.cjkNeeded(D.sheet(mesh, { name: "Plate" }).svg));
  const ja = CJ.list("ja"), zh = CJ.list("zh"), tt = ja.find((f) => /ipag/i.test(f.name)), noto = zh.find((f) => /NotoSansCJK-Regular/i.test(f.name));
  check("lib/cjkFont list: this computer's CJK fonts found (IPA Gothic - TrueType, Noto Sans CJK - CFF)", !!tt && !!noto, { ja: ja.map((f) => f.name), zh: zh.map((f) => f.name) });
  if (tt && noto) {
    const fTT = FK.create(fs.readFileSync(tt.file)), fCF = FK.create(fs.readFileSync(noto.file)).fonts.find((f) => /CJKsc/.test(f.postscriptName));
    const rj = D.sheet(mesh, { name: "部品テスト 1" }), cTT = await X.cjkFor(rj.svg, fTT), cCF = await X.cjkFor(r.svg, fCF);
    const pT = Buffer.from(X.pdf(rj.svg, { title: "部品テスト 1", cjk: cTT })).toString("latin1"), pC = Buffer.from(X.pdf(r.svg, { title: "盒子 一号", cjk: cCF })).toString("latin1");
    const g = cCF.runs["盒子 一号"], gT = cTT.runs["部品テスト 1"];
    check("cjkFor: only the glyphs used (TrueType subset a few KB; CFF with its header's offSize mended to 1-4)", !cTT.cff && cTT.bytes.length < 20000 && cCF.cff && cCF.bytes[0] === 1 && cCF.bytes[3] >= 1 && cCF.bytes[3] <= 4 && g && g.gids.length === 5 && gT && gT.gids.length === 7, { tt: cTT.bytes.length, cff: [...cCF.bytes.slice(0, 4)] });
    check(".pdf (TrueType): /F3 Type0 Identity-H -> CIDFontType2 (CIDToGIDMap Identity) -> FontFile2 with Length1, a valid xref",
      /\/F3 7 0 R/.test(pT) && /\/Subtype \/Type0 \/BaseFont \/BGDRAW\+[\w-]+ \/Encoding \/Identity-H \/DescendantFonts \[8 0 R\] \/ToUnicode 11 0 R/.test(pT) && /\/Subtype \/CIDFontType2 \/BaseFont[^\n]*\/CIDToGIDMap \/Identity >>/.test(pT) && /\/FontFile2 10 0 R/.test(pT) && /\/Length1 \d+ \/Length \d+/.test(pT) && pdfOk(pT));
    check(".pdf (CFF): CIDFontType0 -> FontFile3 /Subtype /CIDFontType0C, a valid xref", /\/Subtype \/CIDFontType0 /.test(pC) && /\/FontFile3 10 0 R/.test(pC) && /<< \/Subtype \/CIDFontType0C \/Length \d+ >>/.test(pC) && pdfOk(pC));
    check(".pdf: the name set in /F3 by its glyph ids, ToUnicode maps them back (盒 = 76D2, 号 = 53F7: copy / search work), the title in UTF-16",
      new RegExp("/F3 5 Tf [^\\n]* Tm <" + g.gids.map((v) => v.toString(16).padStart(4, "0")).join("") + "> Tj").test(pC) && /<\w{4}> <76D2>/.test(pC) && /<\w{4}> <53F7>/.test(pC) && /\/Title <FEFF76D25B5000204E0053F7>/.test(pC));
    check(".pdf: the Western texts stay Helvetica (TOP, the sizes)", /\/F2 3\.5 Tf [^\n]* Tm \(TOP\) Tj/.test(pC) && /\/F1 3\.5 Tf [^\n]* Tm \(100\) Tj/.test(pC));
  }
  // the wiring
  const DR = read("ext/pushpulldock/ppdrawing.js"), RF = read("routes/fonts.js");
  check("the page: a .pdf that needs it loads fontkit + GET /api/fonts/cjk(/list) and embeds the first face with every character, the busy pill while it works; the file keeps the name's letters",
    /if \(f === "pdf" && X\.cjkNeeded && X\.cjkNeeded\(r\.svg\)\)/.test(DR) && /X\.cjkFor\(r\.svg, font\)/.test(DR) && /B\.task\("📐 Embedding a Chinese \/ Japanese font in the \.pdf", work\)/.test(DR) && /"\/static\/vendor\/fontkit\.umd\.min\.js"/.test(DR)
    && /fetch\("\/api\/fonts\/cjk\/list\?lang=" \+ lang\)/.test(DR) && /cps\.every\(\(cp\) => ft\.hasGlyphForCodePoint\(cp\)\)/.test(DR) && /replace\(\/\[\^\\p\{L\}\\p\{N\} \._-\]\+\/gu, "_"\)/.test(DR));
  check("routes/fonts.js: GET /api/fonts/cjk/list + /api/fonts/cjk (lib/cjkFont.js); nothing in misc/server.js",
    /app\.get\("\/api\/fonts\/cjk\/list"/.test(RF) && /app\.get\("\/api\/fonts\/cjk",/.test(RF) && /require\("\.\.\/lib\/cjkFont"\)/.test(RF) && !/cjkFont|ppdrawout/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
