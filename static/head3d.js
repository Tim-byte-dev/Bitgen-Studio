/* bitGen Studio - static/head3d.js (3.574.0): THE 3D HEAD of the Character creator, the arithmetic (window.H3Head, no page needed).
 *
 * Tim: "https://github.com/1038lab/ComfyUI-GNM, can we add something like to to our character creator?" - own code, on the open head model
 * itself: Google's GNM Head 3.0 (Apache License 2.0 - static/head3d/NOTICE.txt), made small by scripts/make-head3d.py.
 *
 *   unpack(bytes, info) -> D      static/head3d/head.bin.gz (unzipped) + head.json
 *   fresh() / clean(S, D)         a head: {v, g (0 man - 1 woman), from: {me, as, eu, af}, seed, vary, m: {measure: spreads},
 *                                 e: {face: 0-1}, pose: {neck, head: [nod, turn, tilt] degrees, eyes: [up, side]}, look, own: [numbers]}
 *   build(D, S) -> {v, n, j}      points (m), normals, joints as they stand; rest(D, S) = looking straight ahead, no expression
 *   colours(D, look) · landmarks(D, v) · glb(D, S, o) · random(S, how) · fit(D, points, o) from a picture's face points */
(function (root) {
  "use strict";
  var FROM = ["me", "as", "eu", "af"], TYPES = { float32: Float32Array, int8: Int8Array, int16: Int16Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array, float16: Uint16Array };
  var LOOK = { skin: "#c98f72", lips: "#a8584f", brows: "#3b2a20", eyes: "#5b7a86", hair: true, clay: false };
  function half(h) { var s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return s * (e === 0 ? f * 5.960464477539063e-8 : e === 31 ? (f ? NaN : Infinity) : Math.pow(2, e - 15) * (1 + f / 1024)); }
  function unpack(bytes, info) {
    var u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), D = { N: info.N, ids: info.ids, info: info, faces: info.faces, measures: info.measures, parents: info.parents, sc: {} }, k, p;
    if (u.byteOffset % 4) u = new Uint8Array(u);
    for (k in info.parts) { p = info.parts[k]; D[k] = new TYPES[p.t](u.buffer, u.byteOffset + p.at, p.n); if (p.s) D.sc[k] = p.s; if (p.t === "float16") D[k] = Float32Array.from(D[k], half); }
    var q = D.quad, n = q.length / 4, t = new Uint32Array(n * 6); for (k = 0; k < n; k++) { var a = q[4 * k], b = q[4 * k + 1], c = q[4 * k + 2], d = q[4 * k + 3]; t.set([a, b, c, a, c, d], 6 * k); }
    D.tri = t; D.nd = info.measures.length; D.mi = {}; info.measures.forEach(function (m, i) { D.mi[m[0]] = i; }); D.fi = {}; info.faces.forEach(function (f, i) { D.fi[f] = i; });
    return D;
  }
  function fresh() { return { v: 1, g: 0.5, from: { me: 0.25, as: 0.25, eu: 0.25, af: 0.25 }, seed: 0, vary: 0, m: {}, e: {}, pose: { neck: [0, 0, 0], head: [0, 0, 0], eyes: [0, 0] }, look: Object.assign({}, LOOK), own: null }; }
  var num = function (x, d, lo, hi) { x = Number(x); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  function clean(S, D) {
    S = S && typeof S === "object" ? S : {}; var o = fresh(), k, a = function (x, n, m) { var r = []; for (var i = 0; i < n; i++) r.push(num(x && x[i], 0, -m, m)); return r; };
    o.g = num(S.g, 0.5, 0, 1); FROM.forEach(function (f) { o.from[f] = num(S.from && S.from[f], S.from ? 0 : 0.25, 0, 1); });
    o.seed = Math.floor(num(S.seed, 0, 0, 4294967295)); o.vary = num(S.vary, 0, 0, 1.5);
    for (k in S.m || {}) if (!D || k in D.mi) { var v = num(S.m[k], 0, -4, 4); if (Math.abs(v) > 1e-4) o.m[k] = v; }
    for (k in S.e || {}) if (!D || k in D.fi) { v = num(S.e[k], 0, -1, 1.5); if (Math.abs(v) > 1e-4) o.e[k] = v; }
    var P = S.pose || {}; o.pose = { neck: a(P.neck, 3, 60), head: a(P.head, 3, 60), eyes: a(P.eyes, 2, 45) };
    for (k in LOOK) if (S.look && typeof S.look[k] === typeof LOOK[k] && (typeof LOOK[k] !== "string" || /^#[0-9a-f]{6}$/i.test(S.look[k]))) o.look[k] = S.look[k];
    if (Array.isArray(S.own) && S.own.length && S.own.length <= 400) o.own = S.own.map(function (x) { return Math.round(num(x, 0, -8, 8) * 1000) / 1000; });
    return o;
  }
  function rng(seed) { var a = (seed >>> 0) + 0x6D2B79F5; var u = function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { u: u, g: function () { var x = 0, y = 0; while (!x) x = u(); while (!y) y = u(); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * y); } }; }
  // the model's own network: 64 numbers of chance + man / woman + where from -> the numbers of a head
  function decode(D, z, g, from) {
    var L = D.info.latent, x = new Float64Array(L + 6), i, t = 0; for (i = 0; i < L; i++) x[i] = z ? z[i] : 0;
    x[L] = g; x[L + 1] = 1 - g; FROM.forEach(function (f) { t += from[f] || 0; }); FROM.forEach(function (f, j) { x[L + 2 + j] = t > 0 ? (from[f] || 0) / t : 0.25; });
    for (var l = 0; l < D.info.layers; l++) {
      var K = D["k" + l], B = D["b" + l], w = B.length, y = new Float64Array(w), last = l === D.info.layers - 1;
      for (i = 0; i < x.length; i++) { var s = x[i]; if (s) for (var j = 0, o = i * w; j < w; j++) y[j] += s * K[o + j]; }
      for (j = 0; j < w; j++) { y[j] += B[j]; if (!last && y[j] < 0) y[j] = 0; }
      x = y;
    }
    return x;
  }
  function ids(D, S) {
    var c = new Float64Array(D.ids), i, k, b;
    if (S.own) for (i = 0; i < c.length && i < S.own.length; i++) c[i] = S.own[i];
    else {
      var z = null; if (S.vary > 0) { var r = rng(S.seed); z = []; for (i = 0; i < D.info.latent; i++) z.push(r.g() * S.vary); }
      b = decode(D, z, S.g, S.from); for (i = 0; i < c.length; i++) c[i] = b[i] + (z && i < 173 ? 0.55 * S.vary * r.g() : 0);   // the network keeps near the middle: faces are more different than that
    }
    for (k in S.m) { i = D.mi[k]; if (i == null) continue; for (var j = 0; j < 173; j++) c[j] += S.m[k] * D.dir[i * 173 + j]; }
    return c;
  }
  function add(D, name, row, s, out) { var N = D.N, B = D[name], q = D.sc[name][row] * s, o = row * 3 * N; for (var i = 0, a = 0; i < N; i++, a += 3) { out[a] += q * B[o + i]; out[a + 1] += q * B[o + N + i]; out[a + 2] += q * B[o + 2 * N + i]; } }
  function shape(D, c) { var o = Float64Array.from(D.v); for (var k = 0; k < c.length; k++) if (Math.abs(c[k]) > 1e-6) add(D, "id", k, c[k], o); return o; }
  function jointsOf(D, v) { var o = []; for (var j = 0; j < 4; j++) { var x = 0, y = 0, z = 0; for (var i = 0; i < D.N; i++) { var w = D.jr[j * D.N + i]; if (w) { x += w * v[3 * i]; y += w * v[3 * i + 1]; z += w * v[3 * i + 2]; } } o.push([x, y, z]); } return o; }
  // nod (down +), turn (to its own left +), tilt - degrees, one after the other
  function rot(a) { var r = Math.PI / 180, x = a[0] * r, y = a[1] * r, z = (a[2] || 0) * r, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx]; }
  function mul(a, b) { var o = [], i, j; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) o.push(a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]); return o; }
  var app = function (m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; };
  function rots(P) { return [rot(P.neck), rot(P.head), rot([-P.eyes[0], P.eyes[1]]), rot([-P.eyes[0], P.eyes[1]])]; }
  function posed(D, v, J, R) {
    var N = D.N, i, j, k, o = Float64Array.from(v), I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    for (j = 0; j < 4; j++) for (k = 0; k < 9; k++) { var s = R[j][k] - I[k]; if (Math.abs(s) > 1e-6) add(D, "pc", j * 9 + k, s, o); }
    var W = [], T = [], w = [];
    for (j = 0; j < 4; j++) { var p = D.parents[j]; if (p < 0) { W[j] = R[j]; T[j] = J[j].slice(); } else { W[j] = mul(W[p], R[j]); var d = app(W[p], [J[j][0] - J[p][0], J[j][1] - J[p][1], J[j][2] - J[p][2]]); T[j] = [T[p][0] + d[0], T[p][1] + d[1], T[p][2] + d[2]]; }
      var b = app(W[j], J[j]); w[j] = [T[j][0] - b[0], T[j][1] - b[1], T[j][2] - b[2]]; }
    for (i = 0; i < N; i++) { var x = o[3 * i], y = o[3 * i + 1], z = o[3 * i + 2], X = 0, Y = 0, Z = 0, t = 0;
      for (j = 0; j < 4; j++) { var g = D.sw[4 * i + j]; if (!g) continue; var m = W[j], q = w[j]; t += g; X += g * (m[0] * x + m[1] * y + m[2] * z + q[0]); Y += g * (m[3] * x + m[4] * y + m[5] * z + q[1]); Z += g * (m[6] * x + m[7] * y + m[8] * z + q[2]); }
      if (t) { o[3 * i] = X / t; o[3 * i + 1] = Y / t; o[3 * i + 2] = Z / t; } }
    return { v: o, j: T, w: W };
  }
  function normals(D, v) {
    var n = new Float32Array(v.length), t = D.tri, i, k;
    for (i = 0; i < t.length; i += 3) { var a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2], ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2],
      x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (k = 0; k < 3; k++) { var p = k === 0 ? a : k === 1 ? b : c; n[p] += x; n[p + 1] += y; n[p + 2] += z; } }
    for (i = 0; i < n.length; i += 3) { var l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return n;
  }
  function rest(D, S) { var key = JSON.stringify([S.g, S.from, S.seed, S.vary, S.m, S.own]); if (D._k === key) return D._r; var c = ids(D, S), v = shape(D, c); D._k = key; return (D._r = { v: v, j: jointsOf(D, v), c: c }); }
  function build(D, S) {
    var r = rest(D, S), v = Float64Array.from(r.v), k; for (k in S.e) if (k in D.fi) add(D, "ex", D.fi[k], S.e[k], v);
    var p = posed(D, v, r.j, rots(S.pose)), f = Float32Array.from(p.v); return { v: f, n: normals(D, f), j: p.j, w: p.w };
  }
  function landmarks(D, v) { var o = []; for (var i = 0; i < 68; i++) { var x = 0, y = 0, z = 0; for (var k = 0; k < 3; k++) { var a = D.lmi[3 * i + k], w = D.lmw[3 * i + k]; x += w * v[3 * a]; y += w * v[3 * a + 1]; z += w * v[3 * a + 2]; } o.push([x, y, z]); } return o; }

  // ---- colours: 3 numbers a point, as the eye sees them (sRGB, 0 - 1)
  var hex = function (h) { var n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  var mixc = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  function colours(D, look) {
    look = Object.assign({}, LOOK, look || {}); var o = new Float32Array(3 * D.N), clay = [0.74, 0.72, 0.7], sk = hex(look.skin), li = hex(look.lips), br = hex(look.brows), ey = hex(look.eyes);
    var warm = [Math.min(1, sk[0] * 1.02), sk[1] * 0.86, sk[2] * 0.84], c;
    for (var i = 0; i < D.N; i++) { var p = D.part[i];
      if (look.clay) c = p === 9 ? [0.12, 0.12, 0.12] : p === 8 ? [0.45, 0.45, 0.45] : clay;
      else if (p === 7) c = [0.93, 0.91, 0.89]; else if (p === 8) c = ey; else if (p === 9) c = [0.02, 0.02, 0.02];
      else if (p === 6) c = [0.9, 0.87, 0.8]; else if (p === 5) c = [0.72, 0.4, 0.4]; else if (p === 4) c = [0.75, 0.42, 0.42]; else if (p === 3) c = [0.45, 0.2, 0.19];
      else { c = mixc(sk, warm, 0.4 * D.m_red[i] / 255); c = mixc(c, li, 0.8 * D.m_lips[i] / 255); if (look.hair) c = mixc(c, br, 0.85 * D.m_hair[i] / 255); c = mixc(c, br, 0.8 * D.m_brow[i] / 255); c = mixc(c, [0.09, 0.06, 0.05], 0.75 * D.m_lash[i] / 255); }
      o[3 * i] = c[0]; o[3 * i + 1] = c[1]; o[3 * i + 2] = c[2]; }
    return o;
  }

  // ---- how far each measure is from the usual one, in spreads: what the sliders show, and the head in words
  function measures(D, S) { var c = rest(D, S).c, o = {}; for (var k in D.mi) { var i = D.mi[k], s = 0; for (var j = 0; j < 173; j++) s += D.jac[i * 173 + j] * c[j]; o[k] = s; } return o; }
  var SAY = { head_w: ["a narrow head", "a broad head"], face_l: ["a short face", "a long face"], fore_h: ["a sloping forehead", "a full, upright forehead"], neck_w: ["a slim neck", "a thick neck"], cheek_w: ["narrow cheekbones", "wide cheekbones"], cheek_f: ["hollow cheeks", "full cheeks"],
    jaw_w: ["a slim jaw", "a wide, strong jaw"], chin_l: ["a short chin", "a long chin"], chin_w: ["a narrow, pointed chin", "a broad chin"], chin_z: ["a receding chin", "a prominent chin"], chin_u: ["a clean jawline", "a soft double chin"],
    brow_y: ["low brows", "high brows"], brow_a: ["straight brows", "arched brows"], brow_z: ["a smooth brow", "a heavy brow ridge"], eye_gap: ["close-set eyes", "wide-set eyes"], eye_w: ["small eyes", "long eyes"], eye_o: ["narrow eyes", "big, open eyes"], eye_t: ["eyes that slope down at the outer corners", "eyes that slope up at the outer corners"], eye_z: ["shallow-set eyes", "deep-set eyes"],
    nose_w: ["a narrow nose", "a wide nose"], nose_l: ["a short nose", "a long nose"], nose_b: ["a low nose bridge", "a high nose bridge"], nose_z: ["a flat nose tip", "a projecting nose tip"], nose_u: ["a drooping nose tip", "an upturned nose tip"],
    lip_w: ["a small mouth", "a wide mouth"], lip_u: ["a thin upper lip", "a full upper lip"], lip_l: ["a thin lower lip", "a full lower lip"], ear_h: ["small ears", "large ears"], ear_x: ["ears close to the head", "ears that stick out"] };
  var FACE = { surprise: "surprised, eyes wide", disgust: "disgusted", happy: "a happy smile", squint: "squinting", blow: "cheeks blown up", funnel: "lips in an O", smile_wide: "a wide smile", corners_down: "the corners of the mouth down", pucker: "puckered lips", wink_left: "winking with the left eye", wink_right: "winking with the right eye",
    mouth_left: "the mouth pulled to the left", mouth_right: "the mouth pulled to the right", lips_in: "lips pressed in", snarl: "a snarl", tongue: "the tongue out", jaw_open: "the mouth open", smile: "a slight smile", frown: "frowning", compress: "the whole face screwed up", stretch: "the face stretched, mouth wide open", brow_in: "the inner brows raised" };
  function words(D, S) {
    var m = measures(D, S), w = Object.keys(SAY).filter(function (k) { return Math.abs(m[k]) > 0.8; }).sort(function (a, b) { return Math.abs(m[b]) - Math.abs(m[a]); }).slice(0, 7).map(function (k) { return SAY[k][m[k] > 0 ? 1 : 0]; });
    var f = Object.keys(S.e).filter(function (k) { return FACE[k] && S.e[k] > 0.3; }).sort(function (a, b) { return S.e[b] - S.e[a]; }).slice(0, 3).map(function (k) { return FACE[k]; }), both = (S.e.blink_l || 0) > 0.8 && (S.e.blink_r || 0) > 0.8; if (both) f.push("eyes closed");
    return { shape: w, face: f.length ? f : ["a calm, neutral expression"] };
  }
  /** the prompt for a real picture of this head. o = {who, extra, pictures: 1 (the head) | 2 (their face too) | 0 (words only)} */
  function prompt(D, S, o) {
    var w = words(D, S), who = String(o.who || "a person").trim().replace(/[.,; ]+$/, ""), t = "A photo of " + who + (w.shape.length ? ", with " + w.shape.join(", ") : "") + ". Expression: " + w.face.join(", ") + ". ";
    if (o.pictures === 2) t += "It is the same person as in image 1: the same face, skin, eyes and hair. Image 2 is a 3D model of their head: take the angle of the head, the expression, the look of the eyes and the framing from it. ";
    else if (o.pictures) t += "Image 1 is a 3D model of this person's head: keep its proportions exactly - the shape of head, jaw, chin, cheeks, nose, lips, eyes, brows and ears -, the angle of the head, the expression, the look of the eyes and the framing. ";
    return t + (o.extra ? String(o.extra).trim().replace(/[.,; ]+$/, "") + ". " : "") + "A real human being: natural skin with pores and fine lines, real eyes with lashes, real eyebrows, a full head of real hair unless said otherwise, plain clothes at the neck. Soft daylight, a plain light grey background, sharp focus.";
  }

  // ---- 🎲
  function random(S, how) {
    var o = JSON.parse(JSON.stringify(S)), r = Math.random; o.own = null;
    if (how === "little") { for (var i = 0; i < 6; i++) { var a = how2(r); o.m[a] = num((o.m[a] || 0) + (r() - 0.5) * 1.6, 0, -3, 3); } if (S.own) o.own = S.own; return o; }
    o.seed = Math.floor(r() * 4294967295); o.vary = 1; o.m = {}; return o;
  }
  var ALL = []; function how2(r) { return ALL[Math.floor(r() * ALL.length)]; }

  // ---- a .glb: one mesh with its expressions as targets, a neck, a head and two eyes that turn
  function glb(D, S, o) {
    o = o || {}; var r = rest(D, S), N = D.N, baked = !!o.baked, B = baked ? build(D, S) : null, base = baked ? B.v : r.v, nn = baked ? B.n : normals(D, r.v), col = colours(D, S.look), q = D.quad, map = {}, V = [], U = [], PG = [0, 1, 1, 6, 6, 6, 5, 2, 3, 4, 0], idx = baked ? [[], [], [], [], [], [], []] : [[], [], []], i, k, a, y0 = 0;
    for (i = 0; i < q.length / 4; i++) { var c = []; for (k = 0; k < 4; k++) { a = q[4 * i + k]; var key = a + "_" + D.quv[4 * i + k]; if (!(key in map)) { map[key] = V.length; V.push(a); U.push(D.quv[4 * i + k]); } c.push(map[key]); }
      a = q[4 * i]; var g = baked ? (D.cornea[a] ? -1 : PG[D.part[a]]) : D.cornea[a] ? 2 : D.part[a] >= 7 && D.part[a] <= 9 ? 1 : 0; if (g < 0) continue; idx[g].push(c[0], c[1], c[2], c[0], c[2], c[3]); }
    var M = V.length, pos = new Float32Array(3 * M), nor = new Float32Array(3 * M), uv = new Float32Array(2 * M), cl = new Uint8Array(4 * M), jo = new Uint8Array(4 * M), we = new Uint8Array(4 * M), lin = function (x) { return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    for (i = 0; i < N; i++) if (base[3 * i + 1] < y0 || !i) y0 = base[3 * i + 1];
    for (i = 0; i < M; i++) { a = V[i]; for (k = 0; k < 3; k++) { pos[3 * i + k] = base[3 * a + k] - (k === 1 ? y0 : 0); nor[3 * i + k] = nn[3 * a + k]; cl[4 * i + k] = Math.round(255 * lin(col[3 * a + k])); } cl[4 * i + 3] = 255;
      uv[2 * i] = D.uv[2 * U[i]] / 65535; uv[2 * i + 1] = 1 - D.uv[2 * U[i] + 1] / 65535; var t = 0; for (k = 0; k < 4; k++) { jo[4 * i + k] = k; we[4 * i + k] = D.sw[4 * a + k]; t += we[4 * i + k]; } if (t !== 255) { var top = 0; for (k = 1; k < 4; k++) if (we[4 * i + k] > we[4 * i + top]) top = k; we[4 * i + top] += 255 - t; } }
    var chunks = [], at = 0, views = [], acc = [], put = function (arr, type, ctype, tgt, more) { var b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); views.push(Object.assign({ buffer: 0, byteOffset: at, byteLength: b.length }, tgt ? { target: tgt } : {})); chunks.push(b); at += b.length; var pad = (-at) & 3; if (pad) { chunks.push(new Uint8Array(pad)); at += pad; }
      acc.push(Object.assign({ bufferView: views.length - 1, componentType: ctype, count: arr.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], type: type }, more || {})); return acc.length - 1; };
    var mm = function (p) { var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (var i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); } return { min: lo, max: hi }; };
    var at0 = { POSITION: put(pos, "VEC3", 5126, 34962, mm(pos)), NORMAL: put(nor, "VEC3", 5126, 34962), TEXCOORD_0: put(uv, "VEC2", 5126, 34962) }; if (!baked) at0.COLOR_0 = put(cl, "VEC4", 5121, 34962, { normalized: true });
    if (!baked) { at0.JOINTS_0 = put(jo, "VEC4", 5121, 34962); at0.WEIGHTS_0 = put(we, "VEC4", 5121, 34962, { normalized: true }); }
    var targets = [], names = [], weights = [];
    if (!baked) D.faces.forEach(function (f, n) { var d = new Float64Array(3 * N), p = new Float32Array(3 * M); add(D, "ex", n, 1, d); for (var i = 0; i < M; i++) for (var k = 0; k < 3; k++) p[3 * i + k] = d[3 * V[i] + k]; targets.push({ POSITION: put(p, "VEC3", 5126, 34962, mm(p)) }); names.push(f); weights.push(Math.round((S.e[f] || 0) * 1000) / 1000); });
    var prims = idx.map(function (ix, m) { return Object.assign({ attributes: at0, indices: put(M > 65535 ? Uint32Array.from(ix) : Uint16Array.from(ix), "SCALAR", M > 65535 ? 5125 : 5123, 34963), material: m }, targets.length ? { targets: targets } : {}); });
    var qt = function (m) { var w = Math.sqrt(Math.max(0, 1 + m[0] + m[4] + m[8])) / 2, x = Math.sqrt(Math.max(0, 1 + m[0] - m[4] - m[8])) / 2, y = Math.sqrt(Math.max(0, 1 - m[0] + m[4] - m[8])) / 2, z = Math.sqrt(Math.max(0, 1 - m[0] - m[4] + m[8])) / 2; return [m[7] < m[5] ? -x : x, m[2] < m[6] ? -y : y, m[3] < m[1] ? -z : z, w]; };
    var name = String(o.name || "Head"), J = { asset: { version: "2.0", generator: "bitGen Studio" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: name, mesh: 0 }],
      meshes: [Object.assign({ name: name, primitives: prims }, targets.length ? { weights: weights, extras: { targetNames: names } } : {})],
      materials: [{ name: "Skin", pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.55 } }, { name: "Eyes", pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.25 } }, { name: "Cornea", alphaMode: "BLEND", pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 0.12], metallicFactor: 0, roughnessFactor: 0.02 } }] };
    if (baked) { var lk = Object.assign({}, LOOK, S.look), sv = function (h, r, n) { return { name: n, pbrMetallicRoughness: { baseColorFactor: hex(h).map(lin).concat([1]), metallicFactor: 0, roughnessFactor: r } }; }, gy = lk.clay ? "#bdb8b3" : null;
      J.materials = [sv(gy || lk.skin, 0.55, "Skin"), sv(gy || lk.lips, 0.45, "Lips"), sv("#efeae5", 0.25, "Eyes"), sv(gy ? "#777777" : lk.eyes, 0.2, "Iris"), sv("#0a0a0a", 0.2, "Pupils"), sv(gy || "#e6decc", 0.3, "Teeth"), sv(gy || "#b36666", 0.4, "Mouth")]; J.meshes[0].primitives = prims.filter(function (p, i) { return idx[i].length; }); }
    if (!baked) {
      var R = rots(S.pose), jn = ["Neck", "Head", "Left eye", "Right eye"], ib = new Float32Array(64), jj = r.j.map(function (p) { return [p[0], p[1] - y0, p[2]]; });
      for (i = 0; i < 4; i++) { ib.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -jj[i][0], -jj[i][1], -jj[i][2], 1], 16 * i); var pa = D.parents[i], l = pa < 0 ? jj[i] : [jj[i][0] - jj[pa][0], jj[i][1] - jj[pa][1], jj[i][2] - jj[pa][2]], nd = { name: jn[i], translation: l, rotation: qt(R[i]) }; if (i === 0) nd.children = [2]; if (i === 1) nd.children = [3, 4]; J.nodes.push(nd); }
      J.nodes[0].skin = 0; J.scenes[0].nodes = [0, 1]; J.skins = [{ joints: [1, 2, 3, 4], inverseBindMatrices: put(ib, "MAT4", 5126), skeleton: 1 }];
    }
    J.bufferViews = views; J.accessors = acc; J.buffers = [{ byteLength: at }];
    var js = new TextEncoder().encode(JSON.stringify(J)), jp = (-js.length) & 3, tot = 12 + 8 + js.length + jp + 8 + at, out = new Uint8Array(tot), dv = new DataView(out.buffer), w = 0;
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, tot, true); dv.setUint32(12, js.length + jp, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20); out.fill(32, 20 + js.length, 20 + js.length + jp); w = 20 + js.length + jp;
    dv.setUint32(w, at, true); dv.setUint32(w + 4, 0x004E4942, true); w += 8; chunks.forEach(function (b) { out.set(b, w); w += b.length; });
    return out;
  }

  // ---- from a picture: points [x, y] of the picture (y down) that belong to points of the head -> the head that fits them
  // P = [{i: point of the head, x, y, w}] · one look from `far` metres away; the shape stays a likely one (every number has a spread of 1)
  function solve(A, b, n) { // A symmetric, positive: Cholesky
    var L = new Float64Array(n * n), i, j, k, s; for (i = 0; i < n; i++) for (j = 0; j <= i; j++) { s = A[i * n + j]; for (k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-14)) : s / L[j * n + j]; }
    var y = new Float64Array(n); for (i = 0; i < n; i++) { s = b[i]; for (k = 0; k < i; k++) s -= L[i * n + k] * y[k]; y[i] = s / L[i * n + i]; }
    for (i = n - 1; i >= 0; i--) { s = y[i]; for (k = i + 1; k < n; k++) s -= L[k * n + i] * y[k]; y[i] = s / L[i * n + i]; } return y;
  }
  // the points a person can place by eye: [landmark, what it is]. "Their" sides, as they stand in front of you
  var KEYS = [[2, "Edge of the face in front of their right ear lobe"], [4, "Corner of the jaw, their right"], [6, "Between jaw corner and chin, their right"], [8, "Lowest point of the chin"], [10, "Between jaw corner and chin, their left"], [12, "Corner of the jaw, their left"], [14, "Edge of the face in front of their left ear lobe"],
    [17, "Outer end of their right brow"], [19, "Middle of their right brow"], [21, "Inner end of their right brow"], [22, "Inner end of their left brow"], [24, "Middle of their left brow"], [26, "Outer end of their left brow"], [27, "Root of the nose, between the eyes"], [30, "Tip of the nose"], [31, "Outside of their right nostril"], [33, "Under the nose, in the middle"], [35, "Outside of their left nostril"],
    [36, "Outer corner of their right eye"], [37, "Upper lid of their right eye, the outer third"], [39, "Inner corner of their right eye"], [41, "Lower lid of their right eye, the outer third"], [42, "Inner corner of their left eye"], [44, "Upper lid of their left eye, the outer third"], [45, "Outer corner of their left eye"], [46, "Lower lid of their left eye, the outer third"],
    [48, "Right corner of their mouth"], [51, "Top of the upper lip, in the middle"], [54, "Left corner of their mouth"], [57, "Bottom of the lower lip, in the middle"], [62, "Where the lips meet: the upper lip's edge"], [66, "Where the lips meet: the lower lip's edge"]];
  /** the points of the head that belong to KEYS */
  function keyPoints(D) {
    if (D._kp) return D._kp; var l = landmarks(D, D.v); return (D._kp = KEYS.map(function (q) { var p = l[q[0]], b = 0, bd = 9; for (var i = 0; i < D.N; i++) { if (D.part[i] > 2) continue; var d = Math.hypot(D.v[3 * i] - p[0], D.v[3 * i + 1] - p[1], D.v[3 * i + 2] - p[2]); if (d < bd) { bd = d; b = i; } } return b; }));
  }
  /** where to start them: where a finder saw them [[x, y]], or a plain face laid into a box [x, y, w, h] */
  function startKeys(D, keys, box) {
    var K = keyPoints(D), s = box[3] / 0.135; return K.map(function (v, j) { return keys ? { i: v, x: keys[j][0], y: keys[j][1], w: keys[j][2] || 0.6 } : { i: v, x: box[0] + box[2] / 2 + D.v[3 * v] * s, y: box[1] + box[3] * 0.45 - (D.v[3 * v + 1] - 0.265) * s, w: 0.6 }; });
  }
  var FITFACES = ["jaw_open", "smile", "mouth_w", "lips_out", "blink_l", "blink_r", "brow_in", "brow_out_l", "brow_out_r", "frown"];
  function fit(D, P, o) {
    o = o || {}; var far = o.far || 1, nc = Math.min(o.numbers || 120, 170), mmErr = (o.err || 2) / 1000, N = D.N, F = FITFACES.filter(function (f) { return f in D.fi; }), nf = F.length, n = 6 + nc + nf, x = new Float64Array(n), c0 = ids(D, Object.assign(fresh(), { g: o.g == null ? 0.5 : o.g, from: o.from || fresh().from })), i, k, m = P.length;
    var base = shape(D, c0), at = function (B, row, v, a, s) { return D[B][row * 3 * N + a * N + v] * D.sc[B][row] * (s || 1); }, st = P.map(function (p) { return [base[3 * p.i], base[3 * p.i + 1], base[3 * p.i + 2]]; });
    var cen = [0, 0, 0], u0 = 0, v0 = 0, W = 0; P.forEach(function (p, j) { for (k = 0; k < 3; k++) cen[k] += st[j][k] * p.w; u0 += p.x * p.w; v0 += p.y * p.w; W += p.w; }); cen = cen.map(function (q) { return q / W; }); u0 /= W; v0 /= W;
    var sa = 0, sb = 0; P.forEach(function (p, j) { sa += p.w * Math.hypot(p.x - u0, p.y - v0); sb += p.w * Math.hypot(st[j][0] - cen[0], st[j][1] - cen[1]); });
    var R = [1, 0, 0, 0, 1, 0, 0, 0, 1], s = sa / sb, tx = u0, ty = v0, it, err = 0;   // 6 = three turns, size, place
    var pre = []; for (i = 0; i < m; i++) { var row = []; for (k = 0; k < nc; k++) row.push([at("id", k, P[i].i, 0), at("id", k, P[i].i, 1), at("id", k, P[i].i, 2)]); F.forEach(function (f) { row.push([at("ex", D.fi[f], P[i].i, 0), at("ex", D.fi[f], P[i].i, 1), at("ex", D.fi[f], P[i].i, 2)]); }); pre.push(row); }
    for (it = 0; it < (o.rounds || 14); it++) {
      var A = new Float64Array(n * n), g = new Float64Array(n), sig = s * mmErr; err = 0; var tw = 0, free = it > 2;
      for (i = 0; i < m; i++) {
        var q = [st[i][0] - cen[0], st[i][1] - cen[1], st[i][2] - cen[2]]; for (k = 0; k < nc + nf; k++) if (x[6 + k]) { q[0] += x[6 + k] * pre[i][k][0]; q[1] += x[6 + k] * pre[i][k][1]; q[2] += x[6 + k] * pre[i][k][2]; }
        var r = app(R, q), dz = 1 / (1 - r[2] / far), px = s * r[0] * dz + tx, py = -s * r[1] * dz + ty, rx = P[i].x - px, ry = P[i].y - py, e = Math.hypot(rx, ry) / sig, w = P[i].w / (1 + Math.pow(e / 3, 2)) / (sig * sig); err += P[i].w * Math.pow(Math.hypot(rx, ry) / s * 1000, 2); tw += P[i].w;
        var kx = s * dz, kz = s * dz * dz / far, jx = new Float64Array(n), jy = new Float64Array(n), dp = function (a, d) { jx[a] = kx * d[0] + kz * r[0] * d[2]; jy[a] = -kx * d[1] - kz * r[1] * d[2]; };
        dp(0, [0, -r[2], r[1]]); dp(1, [r[2], 0, -r[0]]); dp(2, [-r[1], r[0], 0]); jx[3] = r[0] * dz * s; jy[3] = -r[1] * dz * s; jx[4] = s; jy[5] = s; if (free) for (k = 0; k < nc + nf; k++) dp(6 + k, app(R, pre[i][k]));
        var top = free ? n : 6; for (var a = 0; a < top; a++) { if (!jx[a] && !jy[a]) continue; g[a] += w * (jx[a] * rx + jy[a] * ry); for (var b = 0; b <= a; b++) A[a * n + b] += w * (jx[a] * jx[b] + jy[a] * jy[b]); }
      }
      for (a = 0; a < n; a++) { if (a < 6) A[a * n + a] += 1e-6; else { var pr = a < 6 + nc ? 1 : 1 / 0.09, z = a < 6 + nc ? x[a] : x[a]; A[a * n + a] += pr * m / (o.trust || 60); g[a] -= pr * m / (o.trust || 60) * z; } for (b = 0; b < a; b++) A[b * n + a] = A[a * n + b]; }
      var ny = Math.asin(Math.max(-1, Math.min(1, -R[5]))), yy = Math.atan2(R[2], R[8]), up = 1 / Math.pow(o.nod || 0.07, 2) * m / (o.trust || 60); A[0] += up; g[0] -= up * ny; A[n + 1] += up / 9; g[1] -= up / 9 * yy;      // most often a head is held upright (the nod is what a picture tells least)
      var d = solve(A, g, n), th = Math.hypot(d[0], d[1], d[2]); if (th > 0.5) for (k = 0; k < 3; k++) d[k] *= 0.5 / th; th = Math.hypot(d[0], d[1], d[2]);
      if (th > 1e-9) { var ax = [d[0] / th, d[1] / th, d[2] / th], cs = Math.cos(th), sn = Math.sin(th), t = 1 - cs; R = mul([t * ax[0] * ax[0] + cs, t * ax[0] * ax[1] - sn * ax[2], t * ax[0] * ax[2] + sn * ax[1], t * ax[0] * ax[1] + sn * ax[2], t * ax[1] * ax[1] + cs, t * ax[1] * ax[2] - sn * ax[0], t * ax[0] * ax[2] - sn * ax[1], t * ax[1] * ax[2] + sn * ax[0], t * ax[2] * ax[2] + cs], R); }
      s *= Math.exp(Math.max(-0.4, Math.min(0.4, d[3]))); tx += d[4] * s; ty += d[5] * s; if (free) for (k = 6; k < n; k++) x[k] += d[k];
      err = Math.sqrt(err / tw);
    }
    var own = Array.from(c0); for (k = 0; k < nc; k++) own[k] += x[6 + k];
    var E = {}; F.forEach(function (f, k) { var v = Math.max(-0.4, Math.min(1.2, x[6 + nc + k])); if (Math.abs(v) > 0.04) E[f] = Math.round(v * 100) / 100; });
    // nod, turn, tilt out of the turn that was found (R = turn * nod * tilt, as rot() makes it)
    var deg = 180 / Math.PI, nod = Math.asin(Math.max(-1, Math.min(1, -R[5]))) * deg, turn = Math.atan2(R[2], R[8]) * deg, tilt = Math.atan2(R[3], R[4]) * deg;
    return { own: own.map(function (q) { return Math.round(q * 1000) / 1000; }), e: E, turn: [nod, turn, tilt], size: s, at: [tx, ty], centre: cen, far: far, mm: Math.round(err * 100) / 100 };
  }
  root.H3Head = { unpack: function (b, i) { var D = unpack(b, i); ALL = i.measures.map(function (m) { return m[0]; }); return D; }, fresh: fresh, clean: clean, ids: ids, rest: rest, build: build, normals: normals, colours: colours, landmarks: landmarks, random: random, measures: measures, words: words, prompt: prompt, SAY: SAY, FACE: FACE, glb: glb, fit: fit, decode: decode, LOOK: LOOK, FROM: FROM, rot: rot, FITFACES: FITFACES, KEYS: KEYS, keyPoints: keyPoints, startKeys: startKeys };
  if (typeof module !== "undefined" && module.exports) module.exports = root.H3Head;
})(typeof window !== "undefined" ? window : globalThis);
