/* pcicc.js — 3.56.0: COLOUR MANAGEMENT (IMAGE-EDITOR-GAP Round 3 item 10), window.PCIcc.
 *
 * Tim (verbatim): "great are u able to complete round 3 ?"
 *
 * Every document has a COLOUR PROFILE - the colour space its numbers mean (sRGB unless you say otherwise):
 *   Edit ▸ Color Settings…     the WORKING SPACE (sRGB, Display P3, ClayRGB - the 1998 wide-gamut space, ProPhoto RGB, Rec. 2020) and what
 *                              happens when a picture you open carries a profile of its own: ◉ Convert it to the working
 *                              space / ○ Keep its profile / ○ Ask each time; ☐ Embed the profile when exporting
 *   Edit ▸ Assign Profile…     the numbers stay, their MEANING changes (the picture looks different) - one undo step
 *   Edit ▸ Convert to Profile… the numbers change so the picture LOOKS the same in the new space (pixel layers, text and
 *                              shape colours) - one undo step; colours the new space cannot hold are clipped
 *   On open (File ▸ Open, Place): the profile inside a PNG (iCCP), JPEG (APP2 ICC_PROFILE) or WebP (ICCP) is read - an RGB
 *   matrix / curve profile (the cameras' and screens' kind); its pixels are taken as they are in the file and converted /
 *   kept by the setting. A picture without one is sRGB. (Look-up-table and CMYK profiles are left to the browser's own
 *   conversion to sRGB - Image ▸ Mode ▸ CMYK is the press model, pcmode.js.)
 *   On screen: a document not in sRGB is shown converted to sRGB (its numbers untouched). The ✨ AI sees sRGB (converted on
 *   the way out, its result converted back in). On export: PNG and JPEG carry the document's profile (a profile made here
 *   from the space's published primaries and curve - no profile file is copied), when ☐ Embed is on.
 * The status line / Info shows the profile; a .bgi project keeps it.
 * Pure (Node: scripts/test-ie35600.js): SPACES, spaceOf(id), xyToXYZ, matFromPrimaries, bradford, mul3, inv3, curveFns,
 * transform(src, dst) -> fn(rgba in place), convertHex, parseICC, extractICC(bytes, inflate), writeICC(profile),
 * pngWithICC(png, icc, deflate), jpegWithICC(jpg, icc), isSRGB(profile), sameProfile(a, b).
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  /* ---------------- matrices ---------------- */
  const mul3 = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
  const mulv = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  function inv3(m) {
    const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
  }
  const xyToXYZ = (x, y) => [x / y, 1, (1 - x - y) / y];
  const D50 = [0.9642, 1, 0.8249];
  const BRAD = [0.8951, 0.2664, -0.1614, -0.7502, 1.7135, 0.0367, 0.0389, -0.0685, 1.0296];
  /** the Bradford adaptation from white `src` to white `dst` (XYZ) */
  function bradford(src, dst) {
    const s = mulv(BRAD, src), d = mulv(BRAD, dst);
    return mul3(inv3(BRAD), mul3([d[0] / s[0], 0, 0, 0, d[1] / s[1], 0, 0, 0, d[2] / s[2]], BRAD));
  }
  /** RGB -> XYZ (adapted to D50, the ICC connection space) from the primaries' and the white's xy */
  function matFromPrimaries(r, g, b, w) {
    const R = xyToXYZ(r[0], r[1]), G = xyToXYZ(g[0], g[1]), B = xyToXYZ(b[0], b[1]), W = xyToXYZ(w[0], w[1]);
    const P = [R[0], G[0], B[0], R[1], G[1], B[1], R[2], G[2], B[2]], S = mulv(inv3(P), W);
    const M = [P[0] * S[0], P[1] * S[1], P[2] * S[2], P[3] * S[0], P[4] * S[1], P[5] * S[2], P[6] * S[0], P[7] * S[1], P[8] * S[2]];
    return mul3(bradford(W, D50), M);
  }
  /* ---------------- curves ---------------- */
  /** a curve -> {toLin(v), fromLin(v)} (v 0..1). {g} a gamma; {srgb}; {para: [type, g, a, b, c, d, e, f]} ICC
   *  parametric; {table: [0..65535 …]}; {rec2020}; {prophoto} */
  function curveFns(c) {
    c = c || { srgb: true };
    if (c.srgb) return { toLin: (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)), fromLin: (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) };
    if (c.rec2020) { const A = 1.09929682680944, Bt = 0.018053968510807; return { toLin: (v) => (v < 4.5 * Bt ? v / 4.5 : Math.pow((v + A - 1) / A, 1 / 0.45)), fromLin: (v) => (v < Bt ? 4.5 * v : A * Math.pow(v, 0.45) - (A - 1)) }; }
    if (c.prophoto) return { toLin: (v) => (v < 16 / 512 ? v / 16 : Math.pow(v, 1.8)), fromLin: (v) => (v < 1 / 512 ? v * 16 : Math.pow(v, 1 / 1.8)) };
    if (c.g != null) { const g = +c.g || 1; return { toLin: (v) => Math.pow(Math.max(0, v), g), fromLin: (v) => Math.pow(Math.max(0, v), 1 / g) }; }
    if (c.para) {
      const [t, g, a = 1, b = 0, cc = 0, d = 0, e = 0, f = 0] = c.para;
      const toLin = (x) => {
        if (t === 0) return Math.pow(x, g);
        if (t === 1) return x >= -b / a ? Math.pow(a * x + b, g) : 0;
        if (t === 2) return x >= -b / a ? Math.pow(a * x + b, g) + cc : cc;
        if (t === 3) return x >= d ? Math.pow(a * x + b, g) : cc * x;
        return x >= d ? Math.pow(a * x + b, g) + e : cc * x + f;
      };
      return { toLin: (v) => Math.max(0, toLin(v)), fromLin: invertNumeric(toLin) };
    }
    if (c.table && c.table.length > 1) {
      const T = c.table, n = T.length - 1;
      const toLin = (v) => { const p = Math.max(0, Math.min(1, v)) * n, i = Math.min(n - 1, Math.floor(p)), f = p - i; return (T[i] + (T[i + 1] - T[i]) * f) / 65535; };
      return { toLin, fromLin: invertNumeric(toLin) };
    }
    return { toLin: (v) => v, fromLin: (v) => v };
  }
  /** a rising curve's inverse by a 4096-step table + interpolation */
  function invertNumeric(f) {
    const N = 4096, X = new Float64Array(N + 1); for (let i = 0; i <= N; i++) X[i] = f(i / N);
    return (y) => {
      if (y <= X[0]) return 0; if (y >= X[N]) return 1;
      let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= y) lo = m; else hi = m; }
      const d = X[hi] - X[lo]; return (lo + (d > 0 ? (y - X[lo]) / d : 0)) / N;
    };
  }
  /* ---------------- the working spaces (their published primaries, white and curve) ---------------- */
  const D65xy = [0.3127, 0.3290], D50xy = [0.3457, 0.3585];
  const SPACES = [
    ["srgb", "sRGB IEC61966-2.1", [0.64, 0.33], [0.30, 0.60], [0.15, 0.06], D65xy, { srgb: true }],
    ["p3", "Display P3", [0.680, 0.320], [0.265, 0.690], [0.150, 0.060], D65xy, { srgb: true }],
    ["clay", "ClayRGB (1998 wide gamut)", [0.64, 0.33], [0.21, 0.71], [0.15, 0.06], D65xy, { g: 563 / 256 }],
    ["prophoto", "ProPhoto RGB", [0.7347, 0.2653], [0.1596, 0.8404], [0.0366, 0.0001], D50xy, { prophoto: true }],
    ["rec2020", "Rec. 2020", [0.708, 0.292], [0.170, 0.797], [0.131, 0.046], D65xy, { rec2020: true }],
  ];
  /** a working space as a profile {id, name, M (RGB -> XYZ D50), trc: [c, c, c]} */
  function spaceOf(id) {
    const s = SPACES.find((x) => x[0] === id) || SPACES[0];
    return { id: s[0], name: s[1], M: matFromPrimaries(s[2], s[3], s[4], s[5]), trc: [s[6], s[6], s[6]] };
  }
  const SRGB = spaceOf("srgb");
  const isSRGB = (p) => !p || p.id === "srgb" || sameProfile(p, SRGB);
  /** the same colour space (matrix within 0.002, curves alike at five points) */
  function sameProfile(a, b) {
    if (!a || !b) return !a && !b;
    for (let i = 0; i < 9; i++) if (Math.abs(a.M[i] - b.M[i]) > 0.002) return false;
    for (let k = 0; k < 3; k++) { const fa = curveFns(a.trc[k]).toLin, fb = curveFns(b.trc[k]).toLin; for (const v of [0.1, 0.25, 0.5, 0.75, 0.95]) if (Math.abs(fa(v) - fb(v)) > 0.004) return false; }
    return true;
  }
  /** src -> dst on 8-bit RGBA (in place): each channel to light (a 256 table), one 3 x 3 matrix, back through dst's curve
   *  (a 4096 table); out-of-gamut colours clipped (relative colorimetric). Returns fn(data) */
  function transform(src, dst) {
    src = src || SRGB; dst = dst || SRGB;
    if (sameProfile(src, dst)) return (d) => d;
    const M = mul3(inv3(dst.M), src.M);
    const IN = [0, 1, 2].map((k) => { const f = curveFns(src.trc[k]).toLin, t = new Float32Array(256); for (let i = 0; i < 256; i++) t[i] = f(i / 255); return t; });
    const OUT = [0, 1, 2].map((k) => { const f = curveFns(dst.trc[k]).fromLin, t = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) t[i] = Math.round(f(i / 4096) * 255); return t; });
    const q = (v) => (v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096));
    return (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const r = IN[0][d[i]], g = IN[1][d[i + 1]], b = IN[2][d[i + 2]];
        d[i] = OUT[0][q(M[0] * r + M[1] * g + M[2] * b)]; d[i + 1] = OUT[1][q(M[3] * r + M[4] * g + M[5] * b)]; d[i + 2] = OUT[2][q(M[6] * r + M[7] * g + M[8] * b)];
      }
      return d;
    };
  }
  /** a "#rrggbb" colour from one profile to another */
  function convertHex(hex, src, dst) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "")); if (!m) return hex;
    const n = parseInt(m[1], 16), d = Uint8ClampedArray.from([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]);
    transform(src, dst)(d);
    return "#" + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  /* ---------------- ICC: read ---------------- */
  const s15 = (dv, o) => dv.getInt32(o) / 65536;
  const sig = (u, o) => String.fromCharCode(u[o], u[o + 1], u[o + 2], u[o + 3]);
  /** an ICC profile -> {id: "icc", name, cs, M, trc} for an RGB matrix / curve profile; {name, cs, unsupported: why} else; null = not a profile */
  function parseICC(bytes) {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u.length < 132 || sig(u, 36) !== "acsp") return null;
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength), cs = sig(u, 16).trim(), n = dv.getUint32(128), tags = {};
    for (let i = 0; i < n && 132 + i * 12 + 12 <= u.length; i++) { const o = 132 + i * 12; tags[sig(u, o)] = { off: dv.getUint32(o + 4), len: dv.getUint32(o + 8) }; }
    const at = (t) => (tags[t] && tags[t].off + tags[t].len <= u.length ? tags[t] : null);
    let name = "";
    const dsc = at("desc");
    if (dsc) {
      const o = dsc.off, ty = sig(u, o);
      if (ty === "desc") { const len = dv.getUint32(o + 8); name = String.fromCharCode(...u.subarray(o + 12, o + 12 + Math.max(0, len - 1))); }
      else if (ty === "mluc") { const cnt = dv.getUint32(o + 8); if (cnt) { const l = dv.getUint32(o + 20), off = dv.getUint32(o + 24); let s = ""; for (let k = 0; k + 1 < l; k += 2) s += String.fromCharCode(dv.getUint16(o + off + k)); name = s; } }
    }
    name = name.replace(/\0+$/, "").trim() || "Embedded profile";
    if (cs !== "RGB") return { name, cs, unsupported: cs === "CMYK" ? "a CMYK profile" : cs === "GRAY" ? "a grey profile" : "not an RGB profile" };
    const xyz = (t) => { const g = at(t); if (!g || sig(u, g.off) !== "XYZ ") return null; return [s15(dv, g.off + 8), s15(dv, g.off + 12), s15(dv, g.off + 16)]; };
    const R = xyz("rXYZ"), G = xyz("gXYZ"), B = xyz("bXYZ");
    if (!R || !G || !B) return { name, cs, unsupported: "a look-up-table profile (no matrix)" };
    const curve = (t) => {
      const g = at(t); if (!g) return null; const o = g.off, ty = sig(u, o);
      if (ty === "curv") { const cnt = dv.getUint32(o + 8); if (cnt === 0) return { g: 1 }; if (cnt === 1) return { g: dv.getUint16(o + 12) / 256 }; const T = new Array(cnt); for (let k = 0; k < cnt; k++) T[k] = dv.getUint16(o + 12 + k * 2); return { table: T }; }
      if (ty === "para") { const t2 = dv.getUint16(o + 8), np = [1, 3, 4, 5, 7][t2] || 1, p = [t2]; for (let k = 0; k < np; k++) p.push(s15(dv, o + 12 + k * 4)); return { para: p }; }
      return null;
    };
    const trc = [curve("rTRC"), curve("gTRC"), curve("bTRC")];
    if (trc.some((c) => !c)) return { name, cs, unsupported: "its tone curves are not of a kind read here" };
    return { id: "icc", name, cs, M: [R[0], G[0], B[0], R[1], G[1], B[1], R[2], G[2], B[2]], trc };
  }
  /** the ICC profile inside a PNG / JPEG / WebP file -> Uint8Array | null. inflate(bytes) -> bytes (PNG's iCCP is zlib) */
  async function extractICC(bytes, inflate) {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) {
      const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
      for (let o = 8; o + 8 <= u.length;) {
        const len = dv.getUint32(o), ty = sig(u, o + 4);
        if (ty === "iCCP") { const d = u.subarray(o + 8, o + 8 + len), z = d.indexOf(0); if (z < 0 || !inflate) return null; return new Uint8Array(await inflate(d.subarray(z + 2))); }
        if (ty === "IDAT" || ty === "IEND") return null;
        o += 12 + len;
      }
      return null;
    }
    if (u[0] === 0xff && u[1] === 0xd8) {
      const parts = []; let total = 0;
      for (let o = 2; o + 4 <= u.length;) {
        if (u[o] !== 0xff) break;
        const m = u[o + 1]; if (m === 0xda || m === 0xd9) break;
        const len = (u[o + 2] << 8) | u[o + 3];
        if (m === 0xe2 && len > 16 && sig(u, o + 4) === "ICC_" && String.fromCharCode(...u.subarray(o + 4, o + 15)) === "ICC_PROFILE") { parts.push({ seq: u[o + 16], d: u.subarray(o + 18, o + 2 + len) }); total += len - 16; }
        o += 2 + len;
      }
      if (!parts.length) return null;
      parts.sort((a, b) => a.seq - b.seq); const out = new Uint8Array(total); let p = 0; for (const x of parts) { out.set(x.d, p); p += x.d.length; }
      return out.subarray(0, p);
    }
    if (sig(u, 0) === "RIFF" && sig(u, 8) === "WEBP") {
      const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
      for (let o = 12; o + 8 <= u.length;) { const ty = sig(u, o), len = dv.getUint32(o + 4, true); if (ty === "ICCP") return u.slice(o + 8, o + 8 + len); o += 8 + len + (len & 1); }
    }
    return null;
  }
  /* ---------------- ICC: write (a v2 RGB matrix / curve display profile) ---------------- */
  function writeICC(p) {
    const parts = [], name = String(p.name || "bitGen profile").slice(0, 60);
    const be32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
    const f15 = (v) => be32(Math.round(v * 65536) | 0);
    const str = (s) => Array.from(s).map((c) => c.charCodeAt(0) & 255);
    const desc = [...str("desc"), 0, 0, 0, 0, ...be32(name.length + 1), ...str(name), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...new Array(67).fill(0)];
    const text = (s) => [...str("text"), 0, 0, 0, 0, ...str(s), 0];
    const xyzT = (v) => [...str("XYZ "), 0, 0, 0, 0, ...f15(v[0]), ...f15(v[1]), ...f15(v[2])];
    const curvT = (c) => {
      if (c && c.g != null && !c.srgb) { const g = Math.round(c.g * 256); return [...str("curv"), 0, 0, 0, 0, 0, 0, 0, 1, (g >> 8) & 255, g & 255]; }
      const f = curveFns(c).toLin, n = 1024, T = [];
      for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(65535, Math.round(f(i / (n - 1)) * 65535))); T.push((v >> 8) & 255, v & 255); }
      return [...str("curv"), 0, 0, 0, 0, ...be32(n), ...T];
    };
    const M = p.M, col = (k) => [M[k], M[3 + k], M[6 + k]];
    const tags = [["desc", desc], ["cprt", text("No copyright, use freely")], ["wtpt", xyzT(D50)], ["rXYZ", xyzT(col(0))], ["gXYZ", xyzT(col(1))], ["bXYZ", xyzT(col(2))],
      ["rTRC", curvT(p.trc[0])], ["gTRC", curvT(p.trc[1])], ["bTRC", curvT(p.trc[2])]];
    let off = 128 + 4 + tags.length * 12; const table = [], body = [];
    for (const [s, d] of tags) { while (off % 4) { body.push(0); off++; } table.push(...str(s), ...be32(off), ...be32(d.length)); body.push(...d); off += d.length; }
    const size = 128 + 4 + table.length + body.length, h = new Array(128).fill(0);
    h.splice(0, 4, ...be32(size)); h.splice(8, 4, 2, 0x10, 0, 0); h.splice(12, 4, ...str("mntr")); h.splice(16, 4, ...str("RGB ")); h.splice(20, 4, ...str("XYZ "));
    h.splice(24, 12, 0x07, 0xea, 0, 11, 0, 30, 0, 0, 0, 0, 0, 0); h.splice(36, 4, ...str("acsp")); h.splice(68, 12, ...f15(D50[0]), ...f15(D50[1]), ...f15(D50[2]));
    parts.push(...h, ...be32(tags.length), ...table, ...body);
    return Uint8Array.from(parts);
  }
  /* ---------------- embedding ---------------- */
  let CRC = null;
  const crc32 = (b) => { if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  /** a PNG with the profile as its iCCP chunk (after IHDR; any sRGB / gAMA / cHRM / old iCCP chunk taken out). deflate(bytes) -> zlib bytes */
  async function pngWithICC(png, icc, name, deflate) {
    const u = png instanceof Uint8Array ? png : new Uint8Array(png), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    const z = new Uint8Array(await deflate(icc)), nm = Array.from(String(name || "ICC profile").replace(/[^\x20-\x7e]/g, "").slice(0, 79)).map((c) => c.charCodeAt(0));
    const data = new Uint8Array(nm.length + 2 + z.length); data.set(nm); data[nm.length] = 0; data[nm.length + 1] = 0; data.set(z, nm.length + 2);
    const chunk = new Uint8Array(12 + data.length), cdv = new DataView(chunk.buffer);
    cdv.setUint32(0, data.length); chunk.set([0x69, 0x43, 0x43, 0x50], 4); chunk.set(data, 8); cdv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
    const out = [u.subarray(0, 8)];
    for (let o = 8; o + 8 <= u.length;) {
      const len = dv.getUint32(o), ty = sig(u, o + 4), whole = u.subarray(o, o + 12 + len);
      if (!["sRGB", "gAMA", "cHRM", "iCCP"].includes(ty)) out.push(whole);
      if (ty === "IHDR") out.push(chunk);
      o += 12 + len;
    }
    const n = out.reduce((a, b) => a + b.length, 0), r = new Uint8Array(n); let p = 0; for (const b of out) { r.set(b, p); p += b.length; } return r;
  }
  /** a JPEG with the profile in APP2 ICC_PROFILE segments (right after SOI / APP0); any old ones taken out */
  function jpegWithICC(jpg, icc) {
    const u = jpg instanceof Uint8Array ? jpg : new Uint8Array(jpg), MAX = 65519, n = Math.max(1, Math.ceil(icc.length / MAX)), segs = [];
    for (let k = 0; k < n; k++) {
      const d = icc.subarray(k * MAX, (k + 1) * MAX), len = d.length + 16, s = new Uint8Array(2 + len);
      s.set([0xff, 0xe2, len >> 8, len & 255]); s.set(Array.from("ICC_PROFILE").map((c) => c.charCodeAt(0)), 4); s[15] = 0; s[16] = k + 1; s[17] = n; s.set(d, 18); segs.push(s);
    }
    const out = [u.subarray(0, 2)]; let o = 2, placed = false;
    while (o + 4 <= u.length && u[o] === 0xff) {
      const m = u[o + 1]; if (m === 0xda) break;
      const len = (u[o + 2] << 8) | u[o + 3], seg = u.subarray(o, o + 2 + len);
      if (!placed && m !== 0xe0) { out.push(...segs); placed = true; }
      if (!(m === 0xe2 && sig(u, o + 4) === "ICC_")) out.push(seg);
      o += 2 + len;
    }
    if (!placed) out.push(...segs);
    out.push(u.subarray(o));
    const N = out.reduce((a, b) => a + b.length, 0), r = new Uint8Array(N); let p = 0; for (const b of out) { r.set(b, p); p += b.length; } return r;
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (t) => String(t == null ? "" : t).replace(/[<&"]/g, (c) => ({ "<": "&lt;", "&": "&amp;", '"': "&quot;" }[c]));
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.color." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.color." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    const settings = () => Object.assign({ working: "srgb", onOpen: "convert", embed: true }, store.get("settings", {}));
    const prof = () => S.profile || null;                          // null = sRGB
    const nameOf = (p) => (p ? p.name : "sRGB IEC61966-2.1");
    const zlib = (kind) => async (bytes) => { const cs = new win[kind === "in" ? "DecompressionStream" : "CompressionStream"]("deflate"); const st = new win.Blob([bytes]).stream().pipeThrough(cs); return new Uint8Array(await new win.Response(st).arrayBuffer()); };
    const inflate = zlib("in"), deflate = zlib("out");
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    // undo / documents / .bgi keep it
    (E.docExtras = E.docExtras || []).push({ snap: () => ({ profile: S.profile ? JSON.parse(JSON.stringify(S.profile)) : null }), put: (v) => { S.profile = v && v.profile ? v.profile : null; info(); } });
    const tcache = new Map();
    const tf = (a, b) => { const k = JSON.stringify([a && a.M, a && a.trc, b && b.M, b && b.trc]); if (!tcache.has(k)) { if (tcache.size > 12) tcache.clear(); tcache.set(k, transform(a || SRGB, b || SRGB)); } return tcache.get(k); };
    /* ---- on screen: the document's numbers shown as sRGB */
    const prevFinish = E.viewFinish;
    E.viewFinish = function (c, screen) {
      const out = prevFinish ? prevFinish.call(this, c, screen) : c;
      if (screen) info();                                           // the badge follows the document in front
      if (!screen || isSRGB(prof()) || !c || !c.width) return out;
      const g = ctx(c), id = g.getImageData(0, 0, c.width, c.height); tf(prof(), SRGB)(id.data); g.putImageData(id, 0, 0);
      return out;
    };
    /* ---- the ✨ AI sees sRGB */
    function canvasIn(c, a, b) { const t = doc.createElement("canvas"); t.width = c.width || c.naturalWidth; t.height = c.height || c.naturalHeight; const g = ctx(t); g.drawImage(c, 0, 0); const id = g.getImageData(0, 0, t.width, t.height); tf(a, b)(id.data); g.putImageData(id, 0, 0); return t; }
    E.aiIn = (c) => (isSRGB(prof()) ? c : canvasIn(c, prof(), SRGB));
    E.aiOut = (im) => (isSRGB(prof()) ? im : canvasIn(im, SRGB, prof()));
    /* ---- the status line */
    function info() { const el = doc.getElementById("pcProfile"); if (el) { el.textContent = isSRGB(prof()) ? "" : "🎨 " + nameOf(prof()); el.title = "The document's colour profile (Edit ▸ Assign / Convert to Profile)"; } }
    const bar = doc.getElementById("kxZoom");
    if (bar && !doc.getElementById("pcProfile")) { const s = doc.createElement("span"); s.id = "pcProfile"; s.style.cssText = "margin-left:8px;color:var(--pc-dim,#999)"; bar.insertAdjacentElement("afterend", s); }
    /* ---- convert / assign */
    function setProfile(p) { S.profile = isSRGB(p) ? null : p; info(); }
    function assign(p, label) {
      if (!S.w) return say("open a picture first"), false;
      E.docOp(label || "assign profile", () => { setProfile(p); });
      if (E.renderLayers) E.renderLayers(); say(`🎨 assigned ${nameOf(p)} - the numbers are the same, they now mean ${nameOf(p)}`);
      return true;
    }
    function convert(p) {
      if (!S.w) return say("open a picture first"), false;
      const from = prof(), fn = tf(from, p);
      E.docOp("convert to profile", () => {
        E.remapLayers(S.w, S.h, (src, g, L) => {
          g.drawImage(src, 0, 0);
          if (L.type === "adjust" || L.type === "group") return;
          const id = g.getImageData(0, 0, S.w, S.h); fn(id.data); g.putImageData(id, 0, 0);
        }, (L) => {
          const t = L.text, s = L.shape;
          if (t && t.color) t.color = convertHex(t.color, from, p);
          if (s) { if (s.fill) s.fill = convertHex(s.fill, from, p); if (s.stroke) s.stroke = convertHex(s.stroke, from, p); }
        });
        setProfile(p);
      });
      if (E.renderLayers) E.renderLayers();
      say(`🎨 converted to ${nameOf(p)} - it looks the same, the numbers are ${nameOf(p)}'s now`);
      return true;
    }
    const options = (cur) => SPACES.map(([id, n]) => `<option value="${id}"${cur === id ? " selected" : ""}>${esc(n)}</option>`).join("")
      + (prof() && prof().id === "icc" ? `<option value="doc"${cur === "doc" ? " selected" : ""}>${esc(prof().name)} (this document's)</option>` : "");
    const pick = (v) => (v === "doc" ? prof() : spaceOf(v));
    const curId = () => (isSRGB(prof()) ? "srgb" : prof().id === "icc" ? "doc" : prof().id);
    function dlgAssign() {
      return E.ui.dialog("Assign Profile", `<div class="kxrow"><span>Profile</span><select id="icA">${options(curId())}</select></div>
        <div class="kxrow" style="color:var(--pc-dim)">Now: ${esc(nameOf(prof()))}. The numbers stay as they are - the picture will LOOK different (use Convert to keep its look).</div>`,
        (d) => { assign(pick(d.querySelector("#icA").value)); }, { okLabel: "Assign" });
    }
    function dlgConvert() {
      return E.ui.dialog("Convert to Profile", `<div class="kxrow"><span>Source</span><b>${esc(nameOf(prof()))}</b></div>
        <div class="kxrow"><span>Destination</span><select id="icC">${options(settings().working === curId() ? "srgb" : settings().working)}</select></div>
        <div class="kxrow" style="color:var(--pc-dim)">The picture keeps its look; colours the destination cannot hold are clipped (relative colorimetric).</div>`,
        (d) => { convert(pick(d.querySelector("#icC").value)); }, { okLabel: "Convert" });
    }
    function dlgSettings() {
      const s = settings();
      return E.ui.dialog("Color Settings", `<div class="kxrow"><span>Working space</span><select id="icW">${SPACES.map(([id, n]) => `<option value="${id}"${s.working === id ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
        <div class="kxrow"><span>A picture with its own profile</span><select id="icO"><option value="convert"${s.onOpen === "convert" ? " selected" : ""}>Convert it to the working space</option><option value="keep"${s.onOpen === "keep" ? " selected" : ""}>Keep its profile</option><option value="ask"${s.onOpen === "ask" ? " selected" : ""}>Ask each time</option></select></div>
        <div class="kxrow"><label><input type="checkbox" id="icE"${s.embed ? " checked" : ""}> Embed the profile when exporting (PNG, JPEG)</label></div>
        <div class="kxrow" style="color:var(--pc-dim)">A picture without a profile is taken as sRGB. Documents not in sRGB are shown converted to sRGB on screen; the ✨ AI always sees sRGB.</div>`,
        (d) => { store.set("settings", { working: d.querySelector("#icW").value, onOpen: d.querySelector("#icO").value, embed: d.querySelector("#icE").checked }); say("🎨 colour settings saved"); });
    }
    /* ---- opening: the file's own profile */
    function askOpen(name, p) {
      return new Promise((ok) => {
        const d = E.ui.dialog("Embedded Profile", `<div class="kxrow">“${esc(name)}” has the profile <b>${esc(p.name)}</b>; the working space is ${esc(spaceOf(settings().working).name)}.</div>
          <div class="kxrow"><label><input type="radio" name="icOp" value="keep" checked> Keep its profile</label></div>
          <div class="kxrow"><label><input type="radio" name="icOp" value="convert"> Convert it to the working space</label></div>`,
          (dd) => { ok((dd.querySelector('input[name="icOp"]:checked') || {}).value || "keep"); }, { okLabel: "Open", cancel: () => ok("keep") });
        void d;
      });
    }
    async function openFile(f, asLayer) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      let icc = null; try { icc = await extractICC(bytes, inflate); } catch (e) { icc = null; }
      const parsed = icc ? parseICC(icc) : null, s = settings(), work = spaceOf(s.working);
      const src = parsed && !parsed.unsupported ? parsed : null;
      if (parsed && parsed.unsupported) say(`🎨 ${f.name}: ${parsed.name} is ${parsed.unsupported} - the browser's conversion to sRGB is used`);
      // nothing to do here: an sRGB (or untagged) picture into an sRGB document / working space
      const target = asLayer ? (prof() || SRGB) : null;
      if ((!src || isSRGB(src)) && (asLayer ? isSRGB(target) : isSRGB(work) || (s.onOpen === "keep" && !src))) return false;
      const from = src || SRGB;
      let to;
      if (asLayer) to = target;
      else { let how = s.onOpen; if (how === "ask" && src && !sameProfile(src, work)) how = await askOpen(f.name, src); else if (how === "ask") how = "convert"; to = how === "keep" ? from : work; }
      const bmp = await win.createImageBitmap(f, { colorSpaceConversion: src ? "none" : "default" });
      const c = doc.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; const g = ctx(c); g.drawImage(bmp, 0, 0);
      if (!sameProfile(from, to)) { const id = g.getImageData(0, 0, c.width, c.height); tf(from, to)(id.data); g.putImageData(id, 0, 0); }
      if (asLayer) { E.addImageLayer(c, f.name.replace(/\.[a-z0-9]+$/i, "")); say(`🎨 placed (${nameOf(from)} → ${nameOf(to)})`); return true; }
      E.openImage(c, f.name); setProfile(to);
      if (E.renderLayers) E.renderLayers();
      say(`🎨 ${f.name}: ${nameOf(from)}${sameProfile(from, to) ? " kept" : " → " + nameOf(to)}`);
      return true;
    }
    const ief = doc.getElementById("ieFile");
    if (ief) ief.addEventListener("change", (e) => {
      const f = ief.files && ief.files[0];
      if (!f || !/\.(png|jpe?g|webp)$/i.test(f.name) || !win.createImageBitmap) return;
      e.stopImmediatePropagation();
      const asLayer = !!ief.dataset.layer; ief.value = "";
      openFile(f, asLayer).then((done) => { if (!done) E.load(URL.createObjectURL(f), f.name, asLayer); }, (err) => { say("🎨 " + err.message + " - opened as sRGB"); E.load(URL.createObjectURL(f), f.name, asLayer); });
    }, true);
    /* ---- export: the profile embedded */
    const prevInfo = E.fileInfoBlob;
    E.fileInfoBlob = async function (blob, type) {
      let b = prevInfo ? await prevInfo.call(this, blob, type) : blob;
      if (!b || isSRGB(prof()) || !settings().embed) return b;
      const t = type || b.type, icc = writeICC(prof()), u = new Uint8Array(await b.arrayBuffer());
      if (/png/.test(t)) b = new win.Blob([await pngWithICC(u, icc, prof().name, deflate)], { type: "image/png" });
      else if (/jpe?g/.test(t)) b = new win.Blob([jpegWithICC(u, icc)], { type: "image/jpeg" });
      return b;
    };
    E.icc = { settings, assign, convert, setProfile, profile: prof, openFile, spaceOf, dlgAssign, dlgConvert, dlgSettings, info, inflate, deflate };
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("edit.colorsettings", "Color Settings…", "Shift+Ctrl+K", () => dlgSettings(), {}, ["Edit", "edit.histsrc", true]);
      E.ui.addCmd("edit.assignprofile", "Assign Profile…", "", () => dlgAssign(), { enabled: () => !!S.w }, ["Edit", "edit.colorsettings"]);
      E.ui.addCmd("edit.convertprofile", "Convert to Profile…", "", () => dlgConvert(), { enabled: () => !!S.w }, ["Edit", "edit.assignprofile"]);
    }
    info();
  }

  const api = { SPACES, D50, spaceOf, xyToXYZ, matFromPrimaries, bradford, mul3, mulv, inv3, curveFns, transform, convertHex, parseICC, extractICC, writeICC,
    pngWithICC, jpegWithICC, isSRGB, sameProfile, crc32, install };
  if (isNode) module.exports = api;
  else root.PCIcc = api;
})(typeof window !== "undefined" ? window : globalThis);
