// bitGen Studio — scripts/test-colour-34100.js (3.41.0): 🎨 colour management - static/colourmgmt.js held to OpenColorIO
// 2.6's ACES 2.0 studio config (scripts/fixtures/colour-ref-34100.json, made by scripts/make_colour_ref.py), the look table
// with a camera input (static/clipfx.js), the compile's side (lib/colourMgmt.js, lib/clipFx.js) and the wiring.
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "static", "colourmgmt.js"));
const FX = require(path.join(ROOT, "static", "clipfx.js"));
const CMG = require(path.join(ROOT, "lib", "colourMgmt.js"));
const REF = require(path.join(ROOT, "scripts", "fixtures", "colour-ref-34100.json"));
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); }
};

/* ---------------- the maths against OpenColorIO */
{
  const bad = [];
  for (const k of Object.keys(REF.inputs)) {
    let worst = 0;
    REF.codes.forEach((c, i) => {
      const v = C.toAces(k, c[0], c[1], c[2]), r = REF.inputs[k][i];
      for (let j = 0; j < 3; j++) worst = Math.max(worst, Math.abs(v[j] - r[j]) / Math.max(1, Math.abs(r[j])));
    });
    if (worst > 2e-4) bad.push([k, worst]);
  }
  check("every camera input = OpenColorIO's (" + Object.keys(REF.inputs).length + " inputs × " + REF.codes.length + " code values, within 2e-4)", !bad.length, bad);
  const ours = C.INPUTS.map((e) => e.id).filter((id) => id !== "display");
  check("every input bitGen offers has a reference (and display is first)", C.INPUTS[0].id === "display" && ours.every((id) => REF.inputs[id]) && ours.length === Object.keys(REF.inputs).length, ours);
  let wc = 0;
  REF.cct.lin.forEach((l, i) => { for (let j = 0; j < 3; j++) wc = Math.max(wc, Math.abs(C.apToCct(l[j]) - REF.cct.out[i][j])); });
  check("ACEScct = OpenColorIO's (within 1e-5)", wc < 1e-5, wc);
  let rt = 0; for (let y = -0.05; y <= 1.0; y += 0.01) rt = Math.max(rt, Math.abs(C.apToCct(C.cctToAp1(y)) - y));
  check("ACEScct round trip", rt < 1e-9, rt);
  for (const out of ["rec709", "srgb"]) {
    let worst = 0, at = null;
    REF.output.ap0.forEach((a, i) => {
      const o = C.aces2(a).map((v) => C.encode(out, v)), r = REF.output[out][i];
      for (let j = 0; j < 3; j++) { const e = Math.abs(o[j] - r[j]); if (e > worst) { worst = e; at = { a, o, r }; } }
    });
    check("ACES 2.0 SDR 100 nits, " + out + " = OpenColorIO's (" + REF.output.ap0.length + " colours: greys over 14 stops, the cube's corners and edges, scattered; within 1e-4 of 1)", worst < 1e-4, { worst, at });
  }
  const g = C.aces2([0.18, 0.18, 0.18]);
  check("18% grey -> about 10 nits (ACES 2.0's mid grey)", Math.abs(g[1] - 0.1) < 0.01 && Math.abs(g[0] - g[2]) < 1e-6, g);
}

/* ---------------- the look table with a camera input */
{
  const n = FX.normalize({ cin: "slog3c" });
  check("normalize keeps a camera input; graded + needs the compile's render; lookKey carries input + output", n && n.cin === "slog3c" && FX.graded(n) && FX.needsRender(n)
    && FX.lookKey(n) === JSON.stringify([null, null, null, "slog3c", "rec709"]), { n, k: FX.lookKey(n) });
  check("display / an unknown input = no transform (dropped); cout only with an input", FX.normalize({ cin: "display" }) === null && JSON.stringify(FX.normalize({ cin: "nope", grade: { exposure: 1 } })) === '{"grade":{"exposure":1}}'
    && FX.normalize({ cout: "srgb" }) === null && JSON.stringify(FX.normalize({ cin: "vlog", cout: "srgb" })) === '{"cin":"vlog","cout":"srgb"}');
  const g0 = { grade: { exposure: 0.4, contrast: 25 } };
  check("a clip without an input keeps its old lookKey shape (its cached tables stay valid)", FX.lookKey(FX.normalize(g0)) === JSON.stringify([g0.grade, null, null]));
  const N = FX.LUT_SIZE, L = FX.buildLut(n), at = (x, y, z) => { const i = ((z * N + y) * N + x) * 3; return [L[i], L[i + 1], L[i + 2]]; };
  let worst = 0;
  for (const q of [4, 10, 16, 22, 28]) {
    const v = at(q, q, q), c = q / (N - 1), w = C.toCct("slog3c", c, c, c), e = C.fromCct("rec709", w[0], w[1], w[2]);
    worst = Math.max(worst, Math.abs(v[0] - e[0]), Math.abs(v[1] - e[1]), Math.abs(v[2] - e[2]));
  }
  check("the table at its points = input -> ACEScct -> ACES 2.0 output", worst < 1e-6, worst);
  // the grey card: S-Log3's 18% grey code value through the table vs the exact transform
  const S = { size: N, min: [0, 0, 0], max: [1, 1, 1], data: L }, gc = 420 / 1023, tv = FX.sampleCube(S, gc, gc, gc);
  const ex = C.outputFromAp1("rec709", ...C.ap0ToAp1(C.toAces("slog3c", gc, gc, gc)));
  check("S-Log3's 18% grey card through the 33³ table -> ACES 2.0's grey (±1/255)", Math.abs(tv[1] - ex[1]) < 1 / 255 && Math.abs(ex[1] - 0.3831) < 0.002, { tv, ex });
  // grading in ACEScct
  const gr = C.GREY_CCT, k = FX.gradeRgb(gr, gr, gr, { contrast: 60 }, true);
  check("contrast pivots on 18% grey in ACEScct", Math.abs(k[0] - gr) < 1e-9 && Math.abs(k[2] - gr) < 1e-9, k);
  const e1 = FX.gradeRgb(gr, gr, gr, { exposure: 1 }, true);
  check("exposure +1 = twice the light (ACEScct of 0.36)", Math.abs(C.cctToAp1(e1[1]) - 0.36) < 1e-9, e1);
  const sat0 = FX.gradeRgb(0.5, 0.42, 0.3, { saturation: 0 }, true), Yap1 = C.AP1_Y[0] * 0.5 + C.AP1_Y[1] * 0.42 + C.AP1_Y[2] * 0.3;
  check("saturation 0 -> AP1's luminance on all three", Math.abs(sat0[0] - Yap1) < 1e-9 && Math.abs(sat0[1] - Yap1) < 1e-9, sat0);
  const plain = FX.gradeRgb(0.5, 0.42, 0.3, { contrast: 30, saturation: 120 });
  check("the display-space grade is unchanged (no cct flag)", Math.abs(plain[0] - ((0.5 - 0.5) * 1.3 + 0.5 + (0.5 - (0.2126 * 0.5 + 0.7152 * 0.42 + 0.0722 * 0.3)) * 0.2)) < 0.02, plain);
  // the table's own accuracy for footage-like code values (a 33³ table cannot follow ACES 2.0's gamut edge exactly)
  let seed = 341, errs = [];
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    const m = 0.15 + rnd() * 0.55, s = rnd() * 0.12, c3 = [m + (rnd() - 0.5) * s * 2, m + (rnd() - 0.5) * s * 2, m + (rnd() - 0.5) * s * 2];
    const a = FX.sampleCube(S, ...c3), b = C.outputFromAp1("rec709", ...C.ap0ToAp1(C.toAces("slog3c", ...c3)));
    errs.push(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) * 255);
  }
  errs.sort((a, b) => a - b);
  const mean = errs.reduce((a, b) => a + b, 0) / errs.length, p99 = errs[Math.floor(errs.length * 0.99)];
  check("the 33³ table vs the exact transform on S-Log3 footage: mean < 1.5/255, 99% within 8/255 (mean " + mean.toFixed(2) + ", p99 " + p99.toFixed(2) + ")", mean < 1.5 && p99 < 8, { mean, p99 });
  const t0 = Date.now(); FX.buildLut(FX.normalize({ cin: "logc4", grade: { exposure: 0.25, saturation: 110 } })); const ms = Date.now() - t0;
  check("a managed table is rebuilt fast enough to drag a wheel (" + ms + " ms, < 250)", ms < 250, ms);
  const ws = C.withOut(n, "srgb"), wr = C.withOut(ws, "rec709");
  check("withOut puts the output on a managed fx only (rec709 = no key)", ws.cout === "srgb" && !("cout" in wr) && C.withOut({ grade: {} }, "srgb").cout === undefined && C.pageOut() === "rec709", { ws, wr });
}

/* ---------------- the compile's side */
{
  const t = { colour: { out: "srgb" }, video: [{ name: "a.mp4", fx: { cin: "slog3", grade: { exposure: 1 } }, ak: { grade: [{ at: 0, fx: { cin: "slog3", grade: { exposure: 0 } } }, { at: 1, fx: { cin: "slog3", grade: { exposure: 1 } } }] } },
    { name: "b.mp4", fx: { grade: { contrast: 10 } } }, { name: "c.mp4" }],
    video_layers: [{ clips: [{ name: "d.mp4", fx: { cin: "logc3" } }, { name: "e.mp4", fx: { cin: "display" } }] }] };
  CMG.resolve(t);
  check("resolve: the timeline's output on every managed clip (V1, layers, colour keys), the rest untouched",
    t.video[0].fx.cout === "srgb" && t.video[0].ak.grade.every((k) => k.fx.cout === "srgb") && !("cout" in t.video[1].fx) && !t.video[2].fx
    && t.video_layers[0].clips[0].fx.cout === "srgb" && !("cout" in t.video_layers[0].clips[1].fx), t);
  const t2 = { video: [{ name: "a.mp4", fx: { cin: "vlog", cout: "srgb" } }] };
  CMG.resolve(t2);
  check("resolve: no colour (= Rec.709) takes a stale cout away", !("cout" in t2.video[0].fx), t2);
  check("out(): rec709 unless srgb", CMG.out(null) === "rec709" && CMG.out({ out: "srgb" }) === "srgb" && CMG.out({ out: "x" }) === "rec709");
  const clipFx = require(path.join(ROOT, "lib", "clipFx.js"));
  const made = [];
  try {
    const k1 = clipFx.clipKeys({ name: "zz_cm.mp4", in: 0, out: 2, dur: 2, fx: { cin: "slog3c" } });
    const k2 = clipFx.clipKeys({ name: "zz_cm.mp4", in: 0, out: 2, dur: 2, fx: { cin: "slog3c", cout: "srgb" } });
    made.push(k1.fx && k1.fx.lut_file, k2.fx && k2.fx.lut_file);
    const cube = k1.fx && k1.fx.lut_file && fs.existsSync(k1.fx.lut_file) ? fs.readFileSync(k1.fx.lut_file, "utf8") : "";
    const P = FX.parseCube(cube || "LUT_3D_SIZE 2\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 0 0"), mine = FX.buildLut(FX.normalize({ cin: "slog3c" }));
    let d = 0; for (let i = 0; i < mine.length; i += 997) d = Math.max(d, Math.abs(P.data[i] - mine[i]));
    check("the compile bakes a managed clip into a .cube = the preview's table (and Rec.709 / sRGB are two different files)", P.size === FX.LUT_SIZE && d < 2e-6 && k1.fx.lut_file !== k2.fx.lut_file, { d, f1: k1.fx && k1.fx.lut_file, f2: k2.fx && k2.fx.lut_file });
  } catch (e) { check("the compile bakes a managed clip (" + e.message + ")", false); }
  for (const f of made) { try { if (f) fs.unlinkSync(f); } catch { /* gone */ } }
}

/* ---------------- the wiring */
{
  const IX = read("static", "index.html"), RT = read("routes", "index.js"), TD = read("ext", "timelinedock", "timelinedock.js"), EJ = JSON.parse(read("ext", "timelinedock", "ext.json"));
  const GG = read("static", "gradegl.js"), GC = read("static", "glcomp.js"), CP = read("ext", "timelinedock", "colourpanel.js"), CS = read("ext", "timelinedock", "tlcolourspace.js");
  check("index.html loads colourmgmt.js before clipfx.js", IX.indexOf("/static/colourmgmt.js") > 0 && IX.indexOf("/static/colourmgmt.js") < IX.indexOf("/static/clipfx.js"));
  check("the canvas's two grade paths (gradegl, glcomp) put the timeline's output on a managed fx", /H3Colour\.withOut\(fx\)/.test(GG) && (GC.match(/cmOut\(X && X\.normalize\(fx\)\)/g) || []).length === 2);
  const ri = RT.indexOf("colourMgmt.resolve(t)"), mp = RT.indexOf("...clipFx.clipKeys(c)");
  check("/api/export resolves the colour before it maps the clips; the page sends tl.colour", ri > 0 && ri < mp && /require\("\.\.\/lib\/colourMgmt"\)/.test(RT) && /colour: X\.colour && X\.colour\.out/.test(TD));
  check("tlcolourspace.js is a timeline script before colourpanel.js, and the panel paints it", EJ.scripts.indexOf("tlcolourspace.js") >= 0 && EJ.scripts.indexOf("tlcolourspace.js") < EJ.scripts.indexOf("colourpanel.js")
    && /TlColourSpace\.paint\(\$\("tcpSpace"\), clip, commit\)/.test(CP) && /window\.TlColourSpace = /.test(CS));
  check("server.js untouched by colour management", !/colourMgmt|colourmgmt/.test(read("misc", "server.js")));
}

console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
