/* bitGen Studio — static/colourmgmt.js (3.41.0): 🎨 COLOUR MANAGEMENT - camera log inputs, the ACEScct working space and
 * the ACES 2.0 output transform, as plain maths (window.H3Colour in the page, require() in Node - one file for both).
 *
 * Tim: "go next" (docs/EDITOR-GAP.md R3.3: "Colour management: OCIO / ACES working space, log camera input transforms").
 *
 * The whole look of a clip is ONE table (static/clipfx.js buildLut - the canvas samples it in WebGL, the compile hands it
 * to ffmpeg's lut3d), so colour management lives inside that table and the preview and the movie cannot disagree:
 *     the clip's code values -> its INPUT transform (log curve + gamut -> ACES2065-1 linear) -> AP1 -> ACEScct
 *     -> the grade (in ACEScct) -> AP1 linear -> the ACES 2.0 OUTPUT transform (SDR 100 nits, Rec.709 limited)
 *     -> the display encoding (Rec.709 BT.1886 2.4, or sRGB)
 * An input of "display" (the default) is no transform at all: the clip is graded as it always was.
 *
 * The camera curves and matrices are the makers' published ones (as in the ACES 2.0 / OpenColorIO 2.5 studio config);
 * the output transform follows the ACES 2.0 Output Transform (the Academy's aces-output: a CAM16-based JMh model, the
 * Daniele tone scale, chroma compression and gamut compression), written here from its published algorithm. Nothing is
 * imported: scripts/make_colour_ref.py asks OpenColorIO 2.6 (in a test sandbox only) for reference values and
 * scripts/test-colour-34100.js holds this file to them.
 *
 *   H3Colour.INPUTS            [{id, name, group}] - the input choices ("display" first)
 *   H3Colour.OUTPUTS           [{id, name}] - "rec709" (BT.1886 2.4) | "srgb"
 *   H3Colour.input(id)         the input's entry or null
 *   H3Colour.toAces(id, r, g, b)        code values -> ACES2065-1 linear [r, g, b] (null for "display")
 *   H3Colour.apToCct / cctToAp1         AP1 linear <-> ACEScct, per channel
 *   H3Colour.ap0ToAp1 / ap1ToAp0        [r, g, b] -> [r, g, b]
 *   H3Colour.outputFromAp1(out, r, g, b) AP1 linear -> display code values (ACES 2.0 + encoding), clamped 0..1
 *   H3Colour.aces2(ap0)        the bare ACES 2.0 forward transform -> Rec.709-limited linear (for the tests)
 *   H3Colour.managed(fx)       true when the clip's input is not "display"
 *   H3Colour.toCct(id, r, g, b)          code values -> ACEScct (the working space)
 *   H3Colour.fromCct(out, r, g, b)       ACEScct -> display code values through the cached 49³ output table
 *   H3Colour.withOut(fx [, out])         a managed fx with the timeline's output on it (fx.cout); pageOut() = tl.colour.out
 *   H3Colour.GREY_CCT, AP1_Y             18% grey in ACEScct; AP1's luminance weights (the grade's pivot and saturation)
 * Not here yet: a user's own .ocio config, HDR inputs / outputs (Chrome tone-maps HDR video before the canvas sees it),
 * the camera found from the file's metadata, compositing in linear light. Levels: the curves take the decoded values
 * as the code values (as OpenColorIO does on a decoded frame); a video-range file is not re-scaled first.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.H3Colour = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------------------------------------------------------------- 3x3 maths (row-major, M * v) */
  function mv(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  function mm(a, b) {
    var o = new Array(9);
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    return o;
  }
  function inv(m) {
    var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
  }
  function diag(s) { return [s[0], 0, 0, 0, s[1], 0, 0, 0, s[2]]; }
  /** the normalized primary matrix (RGB -> XYZ, white Y = 1) of primaries [[xr,yr],[xg,yg],[xb,yb],[xw,yw]] */
  function npm(P) {
    function xyz(p) { return [p[0] / p[1], 1, (1 - p[0] - p[1]) / p[1]]; }
    var R = xyz(P[0]), G = xyz(P[1]), B = xyz(P[2]), W = xyz(P[3]);
    var M = [R[0], G[0], B[0], R[1], G[1], B[1], R[2], G[2], B[2]], S = mv(inv(M), W);
    return mm(M, diag(S));
  }
  var AP0 = [[0.7347, 0.2653], [0, 1], [0.0001, -0.077], [0.32168, 0.33767]];
  var AP1 = [[0.713, 0.293], [0.165, 0.830], [0.128, 0.044], [0.32168, 0.33767]];
  var REC709 = [[0.64, 0.33], [0.30, 0.60], [0.15, 0.06], [0.3127, 0.3290]];
  var CAM16P = [[0.8336, 0.1735], [2.3854, -1.4659], [0.087, -0.125], [0.333, 0.333]];
  var AP1_TO_AP0 = mm(inv(npm(AP0)), npm(AP1)), AP0_TO_AP1 = inv(AP1_TO_AP0);
  function ap0ToAp1(v) { return mv(AP0_TO_AP1, v); }
  function ap1ToAp0(v) { return mv(AP1_TO_AP0, v); }

  /* ---------------------------------------------------------------- transfer curves (code value -> linear) */
  /** a camera log curve as OpenColorIO's LogCameraTransform writes it: y = s_log * log_base(s_lin * x + o_lin) + o_log
      above the break, a straight line below it (its slope given, or the curve's own at the break) */
  function logCamera(p) {
    var base = p.base || 2, ls = p.ls, lo = p.lo, ns = p.ns == null ? 1 : p.ns, no = p.no || 0, brk = p.brk;
    var lnb = Math.log(base), logAt = function (x) { return ls * Math.log(ns * x + no) / lnb + lo; };
    var slope = null, off = 0, yb = 0;
    if (brk != null) {
      slope = p.lin != null ? p.lin : ls * ns / ((ns * brk + no) * lnb);
      yb = logAt(brk); off = yb - slope * brk;
    }
    return function (y) {
      if (slope != null && y < yb) return (y - off) / slope;
      return (Math.pow(base, (y - lo) / ls) - no) / ns;
    };
  }
  function appleLog(y) {                      // Apple Log (the white paper's): a square root toe and a log
    var R0 = -0.05641088, Rt = 0.01, c = 47.28711236, beta = 0.00964052, gamma = 0.08550479, delta = 0.69336945;
    var Pt = c * (Rt - R0) * (Rt - R0);
    if (y >= Pt) return Math.pow(2, (y - delta) / gamma) - beta;
    if (y >= 0) return Math.sqrt(y / c) + R0;
    return R0;
  }
  function canonLog2(y) {
    var o = y < 0.092864125 ? -(Math.pow(10, (0.092864125 - y) / 0.24136077) - 1) / 87.099375 : (Math.pow(10, (y - 0.092864125) / 0.24136077) - 1) / 87.099375;
    return o * 0.9;
  }
  function canonLog3(y) {
    var o;
    if (y < 0.097465473) o = -(Math.pow(10, (0.12783901 - y) / 0.36726845) - 1) / 14.98325;
    else if (y <= 0.15277891) o = (y - 0.12512219) / 1.9754798;
    else o = (Math.pow(10, (y - 0.12240537) / 0.36726845) - 1) / 14.98325;
    return o * 0.9;
  }
  function rec709Oetf(y) { return y < 0.081 ? y / 4.5 : Math.pow((y + 0.099) / 1.099, 1 / 0.45); }
  function srgbEotf(y) { return y <= 0.04045 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); }
  function srgbEnc(x) { return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; }
  var CCT = { ls: 1 / 17.52, lo: 9.72 / 17.52, brk: 0.0078125 };
  var cctToLin = logCamera(Object.assign({ base: 2 }, CCT));
  var CCT_A = 10.5402377416545, CCT_B = 0.0729055341958355;
  function linToCct(x) { return x <= 0.0078125 ? CCT_A * x + CCT_B : (Math.log(x) / Math.LN2 + 9.72) / 17.52; }

  /* ---------------------------------------------------------------- the inputs: curve + matrix to ACES2065-1 (AP0) */
  // the matrices: each camera gamut -> AP0 with its maker's white adaptation, as the ACES 2.0 studio config states them
  var M = {
    rec709: [0.439632981919, 0.382988698152, 0.177378319929, 0.089776442959, 0.813439428749, 0.096784128292, 0.017541170383, 0.111546553302, 0.870912276314],
    rec2020: [0.679085634707, 0.157700914643, 0.16321345065, 0.04600200308, 0.859054673003, 0.094943323917, -0.000573943188, 0.028467768408, 0.97210617478],
    awg3: [0.680205505106, 0.236136601606, 0.083657893287, 0.085414979742, 1.017470878607, -0.102885858349, 0.002056521669, -0.062562500385, 1.060505978715],
    awg4: [0.750957362825, 0.14442278671, 0.104619850466, 0.000821837079, 1.007397584885, -0.008219421964, -0.000499952144, -0.000854177231, 1.001354129375],
    bmdwg5: [0.647091325581, 0.242595385134, 0.110313289285, 0.065191599733, 1.025047567605, -0.090239167338, -0.027557072919, -0.080588709718, 1.108145782637],
    dwg: [0.748270290273, 0.167694659554, 0.084035050173, 0.020842123469, 1.111904742689, -0.132746866158, -0.091512257423, -0.127746712807, 1.21925897023],
    cgamut: [0.763064454776, 0.149021161137, 0.087914384087, 0.003657456705, 1.106960380376, -0.110617837081, -0.009407794046, -0.21838330499, 1.227791099036],
    dgamut: [0.691279245586, 0.214382527746, 0.094338226668, 0.066222403767, 1.011616080188, -0.077838483954, -0.017298541034, -0.077378850101, 1.094677391135],
    vgamut: [0.724616704132, 0.166915288194, 0.108468007675, 0.021390245413, 0.984908155703, -0.006298401116, -0.009235562871, -0.001056905639, 1.01029246851],
    rwg: [0.785058804068, 0.083858756544, 0.131082439388, 0.023173834845, 1.087897549192, -0.111071384038, -0.073760435368, -0.31459007229, 1.388350507658],
    sg3: [0.7529825954, 0.143370216236, 0.103647188365, 0.021707697441, 1.015318835505, -0.037026532947, -0.00941605275, 0.003370417859, 1.006045634891],
    sg3c: [0.638788667186, 0.272351433711, 0.088859899103, -0.003915906025, 1.088073230897, -0.084157324872, -0.029907202124, -0.02643257991, 1.056339782034],
    vsg3: [0.793329741146, 0.089078625621, 0.117591633233, 0.015581058525, 1.03271230693, -0.048293365455, -0.018864747799, 0.012769412097, 1.006095335702],
    vsg3c: [0.674257092127, 0.220571735923, 0.10517117195, -0.009313606079, 1.105958861425, -0.096645255346, -0.0382090673, -0.0179383766, 1.0561474439],
    awgApple: [0.694961049318, 0.241405268785, 0.063633681897, 0.047362746415, 1.004295925054, -0.051658671469, -0.02198978936, -0.028989104971, 1.050978894331]
  };
  var SLOG3 = logCamera({ base: 10, ls: 261.5 / 1023, lo: 420 / 1023, ns: 1 / 0.19, no: 0.01 / 0.19, brk: 0.01125, lin: ((171.2102946929 - 95) / 0.01125) / 1023 });
  var IN = [
    // id, name, group, curve, matrix
    ["display", "Display - no transform (as now)", "", null, null],
    ["rec709", "Camera Rec.709", "Standard", rec709Oetf, M.rec709],
    ["srgb", "sRGB", "Standard", srgbEotf, M.rec709],
    ["applelog", "Apple Log", "Apple", appleLog, M.rec2020],
    ["applelog2", "Apple Log 2", "Apple", appleLog, M.awgApple],
    ["logc3", "ARRI LogC3 (EI800)", "ARRI", logCamera({ base: 10, ls: 0.247189638318671, lo: 0.385536998692443, ns: 5.55555555555556, no: 0.0522722750251688, brk: 0.0105909904954696 }), M.awg3],
    ["logc4", "ARRI LogC4", "ARRI", logCamera({ base: 2, ls: 0.0647954196341293, lo: -0.295908392682586, ns: 2231.82630906769, no: 64, brk: -0.0180569961199113 }), M.awg4],
    ["bmdfilm5", "Blackmagic Film Gen 5", "Blackmagic", logCamera({ base: Math.E, ls: 0.0869287606549122, lo: 0.530013339229194, no: 0.00549407243225781, brk: 0.005 }), M.bmdwg5],
    ["davinci", "DaVinci Intermediate", "Blackmagic", logCamera({ base: 2, ls: 0.07329248, lo: 0.51304736, no: 0.0075, brk: 0.00262409, lin: 10.44426855 }), M.dwg],
    ["clog2", "Canon Log 2", "Canon", canonLog2, M.cgamut],
    ["clog3", "Canon Log 3", "Canon", canonLog3, M.cgamut],
    ["dlog", "DJI D-Log", "DJI", logCamera({ base: 10, ls: 0.256662970719888, lo: 0.58455504907396, ns: 0.9892, no: 0.0108, brk: 0.00758078675 }), M.dgamut],
    ["vlog", "Panasonic V-Log", "Panasonic", logCamera({ base: 10, ls: 0.241514, lo: 0.598206, no: 0.00873, brk: 0.01 }), M.vgamut],
    ["log3g10", "RED Log3G10", "RED", logCamera({ base: 10, ls: 0.224282, lo: 0, ns: 155.975327, no: 0.01 * 155.975327 + 1, brk: -0.01 }), M.rwg],
    ["slog3", "Sony S-Log3 / S-Gamut3", "Sony", SLOG3, M.sg3],
    ["slog3c", "Sony S-Log3 / S-Gamut3.Cine", "Sony", SLOG3, M.sg3c],
    ["slog3v", "Sony S-Log3 / Venice S-Gamut3", "Sony", SLOG3, M.vsg3],
    ["slog3vc", "Sony S-Log3 / Venice S-Gamut3.Cine", "Sony", SLOG3, M.vsg3c]
  ];
  var BY = {}, INPUTS = IN.map(function (e) { BY[e[0]] = { id: e[0], name: e[1], group: e[2], curve: e[3], m: e[4] }; return { id: e[0], name: e[1], group: e[2] }; });
  var OUTPUTS = [{ id: "rec709", name: "Rec.709 (BT.1886, gamma 2.4)" }, { id: "srgb", name: "sRGB" }];
  function input(id) { return BY[id] || null; }
  function toAces(id, r, g, b) {
    var e = BY[id];
    if (!e || !e.curve) return null;
    return mv(e.m, [e.curve(r), e.curve(g), e.curve(b)]);
  }
  function managed(fx) { var e = fx && BY[fx.cin]; return !!(e && e.curve); }

  /* ---------------------------------------------------------------- ACES 2.0 output transform */
  var PI = Math.PI, NOM = 360;
  var L_A = 100, Y_B = 20, SURR = [0.9, 0.59, 0.9], J_SCALE = 100, NL_OFF = 0.2713 * 100, NL_SCALE = 4 * 100, REF_LUM = 100;
  var CC = { compress: 2.4, compressFact: 3.3, expand: 1.3, expandFact: 0.69, expandThr: 0.5 };
  var SMOOTH_CUSPS = 0.12, SMOOTH_M = 0.27, CUSP_MID_BLEND = 1.3, FOCUS_GAIN_BLEND = 0.3, FOCUS_DIST = 1.35, FOCUS_DIST_SCALING = 1.75, COMPRESSION_THRESHOLD = 0.75;
  function lerp(a, b, t) { return a + t * (b - a); }
  function wrapHue(h) { var y = h % 360; return y < 0 ? y + 360 : y; }
  function sign(v, x) { return x < 0 ? -Math.abs(v) : Math.abs(v); }
  function pacrcF(Rc) { var F = Math.pow(Rc, 0.42); return F / (NL_OFF + F); }
  function pacrcI(Ra) { var R = Math.min(Ra, 0.99), F = NL_OFF * R / (1 - R); return Math.pow(F, 1 / 0.42); }
  function pacrcFs(v) { return sign(pacrcF(Math.abs(v)), v); }
  function pacrcIs(v) { return sign(pacrcI(Math.abs(v)), v); }
  function modelGamma() { return SURR[1] * (1.48 + Math.sqrt(Y_B / REF_LUM)); }
  function jmhParams(prims) {
    var base = [2, 1, 1 / 20, 1, -12 / 11, 1 / 11, 1 / 9, 1 / 9, -2 / 9];
    var M16 = inv(npm(CAM16P)), RX = npm(prims), XYZw = mv(RX, [REF_LUM, REF_LUM, REF_LUM]), Yw = XYZw[1], RGBw = mv(M16, XYZw);
    var K = 1 / (5 * L_A + 1), K4 = K * K * K * K;
    var FL = 0.2 * K4 * (5 * L_A) + 0.1 * Math.pow(1 - K4, 2) * Math.pow(5 * L_A, 1 / 3);
    var FLn = FL / REF_LUM, cz = modelGamma();
    var D = [FLn * Yw / RGBw[0], FLn * Yw / RGBw[1], FLn * Yw / RGBw[2]];
    var AW = [pacrcFs(D[0] * RGBw[0]), pacrcFs(D[1] * RGBw[1]), pacrcFs(D[2] * RGBw[2])];
    var cra = mm(diag([NL_SCALE, NL_SCALE, NL_SCALE]), base);
    var Aw = cra[0] * AW[0] + cra[1] * AW[1] + cra[2] * AW[2], AwJ = pacrcF(FL);
    var toCam = mm(mm(M16, RX), diag([REF_LUM, REF_LUM, REF_LUM])), toCamC = mm(diag(D), toCam);
    var k = 43 * SURR[2], toAab = [cra[0] / Aw, cra[1] / Aw, cra[2] / Aw, cra[3] * k, cra[4] * k, cra[5] * k, cra[6] * k, cra[7] * k, cra[8] * k];
    return { toCam: toCamC, fromCam: inv(toCamC), toAab: toAab, fromAab: inv(toAab), FLn: FLn, cz: cz, icz: 1 / cz, AwJ: AwJ, iAwJ: 1 / AwJ };
  }
  function A2J(A, p) { return J_SCALE * Math.pow(A, p.cz); }
  function J2A(J, p) { return Math.pow(J / J_SCALE, p.icz); }
  function A2Y(A, p) { return pacrcI(p.AwJ * A) / p.FLn; }
  function Y2Jabs(Y, p) { return A2J(pacrcF(Y * p.FLn) * p.iAwJ, p); }
  function Y2J(Y, p) { return sign(Y2Jabs(Math.abs(Y), p), Y); }
  function rgbToAab(rgb, p) { var m = mv(p.toCam, rgb); return mv(p.toAab, [pacrcFs(m[0]), pacrcFs(m[1]), pacrcFs(m[2])]); }
  function aabToJMh(A, p) {
    if (A[0] <= 0) return [0, 0, 0];
    var h = Math.atan2(A[2], A[1]) * 180 / PI; if (h < 0) h += 360;
    return [A2J(A[0], p), Math.sqrt(A[1] * A[1] + A[2] * A[2]), h];
  }
  function rgbToJMh(rgb, p) { return aabToJMh(rgbToAab(rgb, p), p); }
  function jmhToRgbCS(J, M, c, s, p) { var a = mv(p.fromAab, [J2A(J, p), M * c, M * s]); return mv(p.fromCam, [pacrcIs(a[0]), pacrcIs(a[1]), pacrcIs(a[2])]); }
  function jmhToRgb(jmh, p) { var hr = jmh[2] * PI / 180; return jmhToRgbCS(jmh[0], jmh[1], Math.cos(hr), Math.sin(hr), p); }

  function toneParams(n) {
    var nr = 100, g = 1.15, c = 0.18, cd = 10.013, wg = 0.14, t1 = 0.04, rmin = 128, rmax = 896;
    var rhit = rmin + (rmax - rmin) * (Math.log(n / nr) / Math.log(10000 / 100));
    var m0 = n / nr, m1 = 0.5 * (m0 + Math.sqrt(m0 * (m0 + 4 * t1)));
    var u = Math.pow((rhit / m1) / ((rhit / m1) + 1), g), m = m1 / u;
    var wi = Math.log(n / 100) / Math.log(2), ct = cd / nr * (1 + wi * wg);
    var gip = 0.5 * (ct + Math.sqrt(ct * (ct + 4 * t1)));
    var gipp2 = -(m1 * Math.pow(gip / m, 1 / g)) / (Math.pow(gip / m, 1 / g) - 1);
    var w2 = c / gipp2, s2 = w2 * m1 * REF_LUM, u2 = Math.pow((rhit / m1) / ((rhit / m1) + w2), g), m2 = m1 / u2;
    return { n: n, nr: nr, g: g, t1: t1, ct: ct, s2: s2, u2: u2, m2: m2, fwdLimit: 8 * rhit, invLimit: n / (u2 * nr), logPeak: Math.log10(n / nr) };
  }
  function tonescale(Y, t) { var f = t.m2 * Math.pow(Y / (Y + t.s2), t.g); return Math.max(0, f * f / (f + t.t1)) * t.nr; }
  function toneAtoJ(A, p, t) { return sign(Y2Jabs(tonescale(A2Y(A, p), t), p), A); }
  function ccNorm(c1, s1, scale) {
    var c2 = 2 * c1 * c1 - 1, s2 = 2 * c1 * s1, c3 = 4 * c1 * c1 * c1 - 3 * c1, s3 = 3 * s1 - 4 * s1 * s1 * s1;
    return (11.34072 * c1 + 16.46899 * c2 + 7.88380 * c3 + 14.66441 * s1 - 6.37224 * s2 + 9.19364 * s3 + 77.12896) * scale;
  }
  function toeF(x, limit, k1i, k2i) {
    if (x > limit) return x;
    var k2 = Math.max(k2i, 0.001), k1 = Math.sqrt(k1i * k1i + k2 * k2), k3 = (limit + k1) / (limit + k2);
    var mb = k3 * x - k1, mac = k2 * k3 * x;
    return 0.5 * (mb + Math.sqrt(mb * mb + 4 * mac));
  }
  function chromaCompress(J, M, Jts, Mnorm, limJ, gInv, reachM, pc) {
    if (M === 0) return M;
    var nJ = Jts / limJ, snJ = Math.max(0, 1 - nJ), limit = Math.pow(nJ, gInv) * reachM / Mnorm;
    var m = M * Math.pow(Jts / J, gInv) / Mnorm;
    m = limit - toeF(limit - m, limit - 0.001, snJ * pc.sat, Math.sqrt(nJ * nJ + pc.satThr));
    m = toeF(m, limit, nJ * pc.compr, snJ);
    return m * Mnorm;
  }

  /* hue tables: index 0 = the lower wrap, 1..360 the nominal entries, 361 / 362 the upper wraps */
  function corner(i) { return [((i + 1) % 6) < 3 ? 1 : 0, ((i + 5) % 6) < 3 ? 1 : 0, ((i + 3) % 6) < 3 ? 1 : 0]; }
  function cycle(tmp, minI) {
    var out = new Array(8);
    for (var i = 0; i < 6; i++) out[i + 1] = tmp[(i + minI) % 6].slice();
    out[0] = out[6].slice(); out[7] = out[1].slice();
    return out;
  }
  function limitCorners(p, peak) {
    var rgb = [], jmh = [], minI = 0;
    for (var i = 0; i < 6; i++) {
      var c = corner(i); rgb[i] = [c[0] * peak / 100, c[1] * peak / 100, c[2] * peak / 100]; jmh[i] = rgbToJMh(rgb[i], p);
      if (jmh[i][2] < jmh[minI][2]) minI = i;
    }
    var R = cycle(rgb, minI), Jc = cycle(jmh, minI);
    Jc[0][2] -= 360; Jc[7][2] += 360;
    return { rgb: R, jmh: Jc };
  }
  function reachCorners(p, limJ, maxSrc) {
    var jmh = [], minI = 0, limA = J2A(limJ, p);
    for (var i = 0; i < 6; i++) {
      var v = corner(i), lo = 0, hi = maxSrc;
      while (hi - lo > 1e-3) {
        var t = (lo + hi) / 2, A = rgbToAab([t * v[0], t * v[1], t * v[2]], p)[0];
        if (A < limA) lo = t; else hi = t;
        if (A === limA) break;
      }
      jmh[i] = rgbToJMh([hi * v[0], hi * v[1], hi * v[2]], p);
      if (jmh[i][2] < jmh[minI][2]) minI = i;
    }
    var Jc = cycle(jmh, minI);
    Jc[0][2] -= 360; Jc[7][2] += 360;
    return Jc;
  }
  function sortedHues(reach, disp) {
    var out = [], ri = 1, di = 1;
    while (ri < 7 || di < 7) {
      var rh = reach[ri][2], dh = disp[di][2];
      if (rh === dh) { out.push(rh); ri++; di++; }
      else if (rh < dh) { out.push(rh); ri++; }
      else { out.push(dh); di++; }
    }
    return out;
  }
  function hueTable(sorted) {
    var T = new Float64Array(NOM + 3), n = sorted.length, sc = new Array(n + 2).fill(0), last = -1, minI = sorted[0] === 0 ? 0 : 1;
    for (var k = 0; k < n; k++) {
      var nom = Math.min(Math.max(Math.round(sorted[k]), minI), NOM - 1);
      if (last === nom) {
        if (k > 1 && sc[k - 2] !== sc[k - 1] - 1) sc[k - 1] = sc[k - 1] - 1;
        else nom = nom + 1;
      }
      sc[k] = Math.min(nom, NOM - 1);
      last = minI = nom;
    }
    function fill(samples, lower, upper, b) { var d = (upper - lower) / samples; for (var j = 0; j < samples; j++) T[b + j] = lower + j * d; }
    var total = 0, i = 0;
    fill(sc[0], 0, sorted[0], total + 1); total += sc[0];
    for (i = 1; i < n; i++) { var s = sc[i] - sc[i - 1]; fill(s, sorted[i - 1], sorted[i], total + 1); total += s; }
    fill(NOM - total, sorted[i - 1], 360, total + 1);
    T[0] = T[NOM] - 360; T[NOM + 1] = T[1] + 360; T[NOM + 2] = T[2] + 360;
    return T;
  }
  function displayCusp(hue, C, p, prev) {
    var up = 1;
    for (var i = 1; i < 8; i++) if (C.jmh[i][2] > hue) { up = i; break; }
    var lo = up - 1;
    if (C.jmh[lo][2] === hue) return [C.jmh[lo][0], C.jmh[lo][1]];
    var a = C.rgb[lo], b = C.rgb[up], lt = up === prev[0] ? prev[1] : 0, ut = 1, st, J;
    function at(t) { return rgbToJMh([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], p); }
    while (ut - lt > 1e-7) {
      st = (lt + ut) / 2; J = at(st);
      if (J[2] < C.jmh[lo][2]) ut = st;
      else if (J[2] >= C.jmh[up][2]) lt = st;
      else if (J[2] > hue) ut = st;
      else lt = st;
    }
    st = (lt + ut) / 2; J = at(st);
    prev[0] = up; prev[1] = st;
    return [J[0], J[1]];
  }
  function cuspTable(H, C, p) {
    var T = [], prev = [0, 0];
    for (var i = 1; i <= NOM; i++) { var JM = displayCusp(H[i], C, p, prev); T[i] = [JM[0], JM[1] * (1 + SMOOTH_M * SMOOTH_CUSPS), H[i]]; }
    T[0] = [T[NOM][0], T[NOM][1], H[0]]; T[NOM + 1] = [T[1][0], T[1][1], H[NOM + 1]]; T[NOM + 2] = [T[2][0], T[2][1], H[NOM + 2]];
    return T;
  }
  function reachTable(p, limJ) {
    var T = new Float64Array(NOM + 3);
    for (var i = 0; i < NOM; i++) {
      var hue = i, lo = 0, hi = 50, outside = false;
      while (!outside && hi < 1300) { var rgb = jmhToRgb([limJ, hi, hue], p); outside = rgb[0] < 0 || rgb[1] < 0 || rgb[2] < 0; if (!outside) { lo = hi; hi += 50; } }
      while (hi - lo > 1e-2) { var m = (hi + lo) / 2, r2 = jmhToRgb([limJ, m, hue], p); if (r2[0] < 0 || r2[1] < 0 || r2[2] < 0) hi = m; else lo = m; }
      T[i + 1] = hi;
    }
    T[0] = T[NOM]; T[NOM + 1] = T[1]; T[NOM + 2] = T[2];
    return T;
  }
  function reachAt(h, T) { var b = Math.floor(h), t = h - b; return lerp(T[b + 1], T[b + 2], t); }
  function focusGain(J, thr, limJ, dist) {
    var g = limJ * dist;
    if (J > thr) { var a = Math.log10((limJ - thr) / Math.max(0.0001, limJ - J)); g = g * (a * a + 1); }
    return g;
  }
  function solveJ(J, M, fJ, maxJ, sg) {
    var Ms = M / sg, a = Ms / fJ;
    if (J < fJ) { var b = 1 - Ms, c = -J; return -2 * c / (b + Math.sqrt(b * b - 4 * a * c)); }
    var b2 = -(1 + Ms + maxJ * a), c2 = maxJ * Ms + J;
    return -2 * c2 / (b2 - Math.sqrt(b2 * b2 - 4 * a * c2));
  }
  function sminScaled(a, b, ref) { var s = SMOOTH_CUSPS * ref, h = Math.max(s - Math.abs(a - b), 0) / s; return Math.min(a, b) - h * h * h * s / 6; }
  function vecSlope(iJ, fJ, limJ, sg) { var d = iJ < fJ ? iJ : limJ - iJ; return d * (iJ - fJ) / (fJ * sg); }
  function lineHullM(Jx, slope, ig, Jmax, Mmax, Jref) { var sh = Jref * Math.pow(Jx / Jref, ig); return sh * Mmax / (Jmax - slope * Mmax); }
  function boundaryM(JMc, Jmax, gTop, gBot, Jsrc, slope, Jcusp) {
    var lower = lineHullM(Jsrc, slope, gBot, JMc[0], JMc[1], Jcusp);
    var upper = lineHullM(Jmax - Jsrc, -slope, gTop, Jmax - JMc[0], JMc[1], Jmax - Jcusp);
    return sminScaled(lower, upper, JMc[1]);
  }
  function remapM(M, gB, rB) {
    var ratio = gB / rB, prop = Math.max(ratio, COMPRESSION_THRESHOLD), thr = prop * gB;
    if (M <= thr || prop >= 1) return M;
    var mo = M - thr, go = gB - thr, ro = rB - thr, scale = ro / ((ro / go) - 1), nd = mo / scale;
    return thr + scale * nd / (1 + nd);
  }
  function focusJ(cJ, midJ, limJ) { return lerp(cJ, midJ, Math.min(1, CUSP_MID_BLEND - cJ / limJ)); }
  function gammaTestData(JMc, limJ, midJ, dist) {
    var pos = [0.01, 0.1, 0.5, 0.8, 0.99], thr = lerp(JMc[0], limJ, FOCUS_GAIN_BLEND), fJ = focusJ(JMc[0], midJ, limJ);
    return pos.map(function (q) {
      var tJ = lerp(JMc[0], limJ, q), sg = focusGain(tJ, thr, limJ, dist), src = solveJ(tJ, JMc[1], fJ, limJ, sg);
      return { src: src, slope: vecSlope(src, fJ, limJ, sg), cusp: solveJ(JMc[0], JMc[1], fJ, limJ, sg) };
    });
  }
  function upperHullGamma(H, T, peak, limJ, midJ, dist, gBot, p) {
    var lum = peak / REF_LUM;
    for (var i = 1; i <= NOM; i++) {
      var hue = H[i], JMc = [T[i][0], T[i][1]], data = gammaTestData(JMc, limJ, midJ, dist);
      var fits = function (gamma) {
        var gTop = 1 / gamma;
        for (var k = 0; k < data.length; k++) {
          var d = data[k], aM = boundaryM(JMc, limJ, gTop, gBot, d.src, d.slope, d.cusp), aJ = d.src + d.slope * aM;
          var rgb = jmhToRgb([aJ, aM, hue], p);
          if (!(rgb[0] > lum || rgb[1] > lum || rgb[2] > lum)) return false;
        }
        return true;
      };
      var lo = 0, hi = 0.4, out = false;
      while (!out && hi < 5) { if (!fits(hi)) { lo = hi; hi += 0.4; } else out = true; }
      while (hi - lo > 1e-5) { var tg = (hi + lo) / 2; if (fits(tg)) hi = tg; else lo = tg; }
      T[i][2] = 1 / hi;
    }
    T[0][2] = T[NOM][2]; T[NOM + 1][2] = T[1][2]; T[NOM + 2][2] = T[2][2];
  }
  function searchRange(T) {
    var r = [0, 1];
    for (var i = 1; i <= NOM; i++) { var pos = 1 + Math.floor(T[i][2]), d = i - pos; r[0] = Math.min(r[0], d); r[1] = Math.max(r[1], d + 1); }
    return r;
  }
  function hueInterval(h, H, rng) {
    var i = 1 + Math.floor(h), lo = Math.max(0, i + rng[0]), hi = Math.min(NOM + 1, i + rng[1]);
    while (lo + 1 < hi) { if (h > H[i]) lo = i; else hi = i; i = (lo + hi) >> 1; }
    return Math.max(1, hi);
  }

  var OT = {};
  /** the ACES 2.0 output transform's state for a peak luminance and limiting primaries (built once, ~60 ms) */
  function ot(peak, lim) {
    var key = peak + ":" + JSON.stringify(lim);
    if (OT[key]) return OT[key];
    var pIn = jmhParams(AP0), pOut = jmhParams(lim), pReach = jmhParams(AP1), t = toneParams(peak);
    var limJ = Y2J(peak, pIn), gInv = 1 / modelGamma(), reach = reachTable(pReach, limJ);
    var pc = { compr: CC.compress + CC.compress * CC.compressFact * t.logPeak, sat: Math.max(0.2, CC.expand - CC.expand * CC.expandFact * t.logPeak), satThr: CC.expandThr / t.n, scale: Math.pow(0.03379 * peak, 0.30596) - 0.45135 };
    var midJ = Y2J(t.ct * REF_LUM, pIn), dist = FOCUS_DIST + FOCUS_DIST * FOCUS_DIST_SCALING * t.logPeak, gBot = 1 / (1.14 + 0.07 * t.logPeak);
    var rc = reachCorners(pReach, limJ, t.fwdLimit), lc = limitCorners(pOut, peak);
    var H = hueTable(sortedHues(rc, lc.jmh)), T = cuspTable(H, lc, pOut), rng = searchRange(T);
    upperHullGamma(H, T, peak, limJ, midJ, dist, gBot, pOut);
    OT[key] = { pIn: pIn, pOut: pOut, t: t, limJ: limJ, gInv: gInv, reach: reach, pc: pc, midJ: midJ, dist: dist, gBot: gBot, H: H, T: T, rng: rng, peak: peak };
    return OT[key];
  }
  function gamutCompress(J, M, h, reachM, S) {
    if (J <= 0) return [0, 0];
    if (M <= 0 || J > S.limJ) return [J, 0];
    var i = hueInterval(h, S.H, S.rng), t = (h - S.H[i - 1]) / (S.H[i] - S.H[i - 1]), a = S.T[i - 1], b = S.T[i];
    var cJ = lerp(a[0], b[0], t), cM = lerp(a[1], b[1], t), gTop = lerp(a[2], b[2], t);
    var fJ = focusJ(cJ, S.midJ, S.limJ), thr = lerp(cJ, S.limJ, FOCUS_GAIN_BLEND);
    var sg = focusGain(J, thr, S.limJ, S.dist), src = solveJ(J, M, fJ, S.limJ, sg), slope = vecSlope(src, fJ, S.limJ, sg);
    var Jc = solveJ(cJ, cM, fJ, S.limJ, sg), gB = boundaryM([cJ, cM], S.limJ, gTop, S.gBot, src, slope, Jc);
    if (gB <= 0) return [J, 0];
    var rB = lineHullM(src, slope, S.gInv, S.limJ, reachM, S.limJ), rm = remapM(M, gB, rB);
    return [src + rm * slope, rm];
  }
  /** ACES2065-1 linear -> the limiting primaries' linear light (1 = 100 nits), ACES 2.0 forward (no clamps) */
  function otFwd(rgb, S) {
    var Aab = rgbToAab(rgb, S.pIn), jmh = aabToJMh(Aab, S.pIn);
    if (Aab[0] <= 0) return [0, 0, 0];
    var h = jmh[2], hr = h * PI / 180, c1 = Math.cos(hr), s1 = Math.sin(hr), reachM = reachAt(h, S.reach);
    var Mn = ccNorm(c1, s1, S.pc.scale), Jts = toneAtoJ(Aab[0], S.pIn, S.t);
    var Mc = chromaCompress(jmh[0], jmh[1], Jts, Mn, S.limJ, S.gInv, reachM, S.pc);
    var g = gamutCompress(Jts, Mc, h, reachM, S);
    return jmhToRgbCS(g[0], g[1], c1, s1, S.pOut);
  }
  /** the whole ACES 2.0 SDR output (as OpenColorIO's builtin): clamp in AP1, the transform, clamp 0..1 */
  function aces2(ap0) {
    var S = ot(100, REC709), a1 = ap0ToAp1(ap0), up = 8 * (128 + 768 * (Math.log(S.peak / 100) / Math.log(100)));
    for (var k = 0; k < 3; k++) a1[k] = Math.min(up, Math.max(0, a1[k]));
    var o = otFwd(ap1ToAp0(a1), S);
    return [Math.min(1, Math.max(0, o[0])), Math.min(1, Math.max(0, o[1])), Math.min(1, Math.max(0, o[2]))];
  }
  function encode(out, v) { return out === "srgb" ? srgbEnc(v) : Math.pow(v, 1 / 2.4); }
  /** AP1 linear -> display code values 0..1 */
  function outputFromAp1(out, r, g, b) {
    var o = aces2(ap1ToAp0([r, g, b]));
    return [encode(out, o[0]), encode(out, o[1]), encode(out, o[2])];
  }
  function apToCct(x) { return linToCct(x); }
  function cctToAp1(y) { return cctToLin(y); }

  /* The grade's result (ACEScct 0..1) -> display: a 49³ table of the output per display, made once (~0.3 s) and then
     sampled - a clip's look table (33³) is rebuilt on every wheel drag and the full transform per point would take ~0.1 s
     each time. The two-table path adds little to the 33³ table's own error (scripts/test-colour-34100.js measures it). */
  var OUT_N = 49, OUTT = {};
  function outTable(out) {
    var key = out === "srgb" ? "srgb" : "rec709";
    if (OUTT[key]) return OUTT[key];
    var N = OUT_N, d = new Float32Array(N * N * N * 3), lin = [], i = 0;
    for (var k = 0; k < N; k++) lin[k] = cctToLin(k / (N - 1));
    for (var z = 0; z < N; z++) for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var o = outputFromAp1(key, lin[x], lin[y], lin[z]);
      d[i++] = o[0]; d[i++] = o[1]; d[i++] = o[2];
    }
    return (OUTT[key] = d);
  }
  /** ACEScct (the working space, 0..1) -> display code values through the output table (trilinear) */
  function fromCct(out, r, g, b) {
    var d = outTable(out), N = OUT_N, s = N - 1;
    var x = (r < 0 ? 0 : r > 1 ? 1 : r) * s, y = (g < 0 ? 0 : g > 1 ? 1 : g) * s, z = (b < 0 ? 0 : b > 1 ? 1 : b) * s;
    var x0 = Math.min(s - 1, Math.floor(x)), y0 = Math.min(s - 1, Math.floor(y)), z0 = Math.min(s - 1, Math.floor(z));
    var fx = x - x0, fy = y - y0, fz = z - z0, o = [0, 0, 0];
    var i000 = ((z0 * N + y0) * N + x0) * 3, dx = 3, dy = N * 3, dz = N * N * 3;
    for (var c = 0; c < 3; c++) {
      var p = i000 + c;
      var c00 = d[p] + (d[p + dx] - d[p]) * fx, c10 = d[p + dy] + (d[p + dy + dx] - d[p + dy]) * fx;
      var c01 = d[p + dz] + (d[p + dz + dx] - d[p + dz]) * fx, c11 = d[p + dz + dy] + (d[p + dz + dy + dx] - d[p + dz + dy]) * fx;
      var c0 = c00 + (c10 - c00) * fy, c1 = c01 + (c11 - c01) * fy;
      o[c] = c0 + (c1 - c0) * fz;
    }
    return o;
  }
  /** code values -> ACEScct (the working space) for a managed input */
  function toCct(id, r, g, b) {
    var a = toAces(id, r, g, b);
    if (!a) return null;
    var p = ap0ToAp1(a);
    return [linToCct(p[0]), linToCct(p[1]), linToCct(p[2])];
  }
  var GREY_CCT = linToCct(0.18), AP1_Y = [0.2722287168, 0.6740817658, 0.0536895174];
  function out(id) { return id === "srgb" ? "srgb" : "rec709"; }
  /** the page's timeline output (tl.colour.out - the page's global `tl`; "rec709" in Node or with no timeline) */
  function pageOut() { try { return typeof tl !== "undefined" && tl && tl.colour && tl.colour.out === "srgb" ? "srgb" : "rec709"; } catch (e) { return "rec709"; } }
  /** a normalized fx with the timeline's output on it (fx.cout) when its input is managed - lib/colourMgmt.js does the
      same for the compile */
  function withOut(fx, o) {
    if (!fx || !fx.cin) return fx;
    o = out(o || pageOut());
    if ((fx.cout || "rec709") === o) return fx;
    var c = {}; for (var k in fx) if (Object.prototype.hasOwnProperty.call(fx, k)) c[k] = fx[k];
    if (o === "srgb") c.cout = "srgb"; else delete c.cout;
    return c;
  }

  return { INPUTS: INPUTS, OUTPUTS: OUTPUTS, input: input, toAces: toAces, managed: managed, ap0ToAp1: ap0ToAp1, ap1ToAp0: ap1ToAp0,
           apToCct: apToCct, cctToAp1: cctToAp1, outputFromAp1: outputFromAp1, aces2: aces2, encode: encode,
           toCct: toCct, fromCct: fromCct, outTable: outTable, out: out, GREY_CCT: GREY_CCT, AP1_Y: AP1_Y, pageOut: pageOut, withOut: withOut,
           _: { npm: npm, inv: inv, mv: mv, mm: mm, logCamera: logCamera, ot: ot, otFwd: otFwd, REC709: REC709, AP0: AP0, AP1: AP1, srgbEotf: srgbEotf, rec709Oetf: rec709Oetf } };
});
