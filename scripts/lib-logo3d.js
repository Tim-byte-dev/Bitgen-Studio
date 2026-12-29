/* bitGen Studio — scripts/lib-logo3d.js (3.570.0): bitGen's butterfly (static/logo-mark.svg) as flat triangles, for the drawings that carry it.
 * logo(tol) -> {w, h, T: [[[x, y] x 3] …]}: 1 wide, its middle at 0, y up; tol = how far (in 1/1054 of its width) a corner may be left out. */
"use strict";
const fs = require("fs"), path = require("path"), PC = require(path.join(__dirname, "..", "static", "vendor", "polygon-clipping.umd.min.js"));
function rings(d) {
  const tk = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g), out = []; let i = 0, c = "", x = 0, y = 0, sx = 0, sy = 0, R = null; const num = () => +tk[i++], push = () => R.push([x, y]);
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) c = tk[i++]; const r = c === c.toLowerCase(), k = c.toLowerCase();
    if (k === "z") { x = sx; y = sy; continue; }
    if (k === "m") { const a = num(), b = num(); x = r ? x + a : a; y = r ? y + b : b; sx = x; sy = y; R = [[x, y]]; out.push(R); c = r ? "l" : "L"; } else if (k === "l") { const a = num(), b = num(); x = r ? x + a : a; y = r ? y + b : b; push(); } else if (k === "h") { const a = num(); x = r ? x + a : a; push(); } else if (k === "v") { const a = num(); y = r ? y + a : a; push(); } else if (k === "c") { const q = Array.from({ length: 6 }, num).map((v, j) => (r ? v + (j % 2 ? y : x) : v)), p0 = [x, y]; for (let s = 1; s <= 8; s++) { const t = s / 8, u = 1 - t; x = u * u * u * p0[0] + 3 * u * u * t * q[0] + 3 * u * t * t * q[2] + t * t * t * q[4]; y = u * u * u * p0[1] + 3 * u * u * t * q[1] + 3 * u * t * t * q[3] + t * t * t * q[5]; push(); } } else throw new Error("path command " + c);
  }
  return out;
}
const area = (R) => R.reduce((s, p, i) => { const q = R[(i + 1) % R.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
function thin(R, tol) {
  const far = (a, b) => { let m = 0, at = -1; const [x0, y0] = R[a], n = R.length, [x1, y1] = R[b % n], l = Math.hypot(x1 - x0, y1 - y0) || 1e-9; for (let i = a + 1; i < b; i++) { const p = R[i], d = l < 1e-6 ? Math.hypot(p[0] - x0, p[1] - y0) : Math.abs((x1 - x0) * (p[1] - y0) - (y1 - y0) * (p[0] - x0)) / l; if (d > m) { m = d; at = i; } } return m > tol ? far(a, at).concat(far(at, b)) : [R[a]]; };
  let h = 0, m = 0; R.forEach((p, i) => { const d = Math.hypot(p[0] - R[0][0], p[1] - R[0][1]); if (d > m) { m = d; h = i; } }); return far(0, h).concat(far(h, R.length));
}
/** a polygon with holes -> triangles, ear by ear */
function ears(poly) {
  const open = (R) => (R[0][0] === R[R.length - 1][0] && R[0][1] === R[R.length - 1][1] ? R.slice(0, -1) : R.slice()); let P = open(poly[0]); if (area(P) < 0) P.reverse();
  const H = poly.slice(1).map(open).map((h) => (area(h) > 0 ? h.reverse() : h)).sort((a, b) => Math.max(...b.map((p) => p[0])) - Math.max(...a.map((p) => p[0]))), cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), hit = (a, b, c, d) => cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0;
  H.forEach((h) => { let best = null; h.forEach((q, i) => P.forEach((p, j) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (best && l >= best.l) return; const cut = (R) => R.some((a, k) => hit(p, q, a, R[(k + 1) % R.length])); if (!cut(P) && !H.some(cut)) best = { l, i, j }; })); if (!best) return; P = P.slice(0, best.j + 1).concat(h.slice(best.i), h.slice(0, best.i + 1), P.slice(best.j)); });
  const T = [], inn = (p, a, b, c) => cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0, same = (a, b) => a[0] === b[0] && a[1] === b[1]; let guard = P.length * 3;
  while (P.length > 3 && guard-- > 0) { let done = false; for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length], A = cr(a, b, c); if (A <= 1e-9) { if (Math.abs(A) <= 1e-9) { P.splice(i, 1); done = true; break; } continue; } if (P.some((p) => !same(p, a) && !same(p, b) && !same(p, c) && inn(p, a, b, c))) continue; T.push([a, b, c]); P.splice(i, 1); done = true; break; } if (!done) break; }
  if (P.length === 3) T.push(P.slice()); return T;
}
function logo(tol) {
  const s = fs.readFileSync(path.join(__dirname, "..", "static", "logo-mark.svg"), "utf8"), T = []; let P = [];
  [...s.matchAll(/<path[^>]*?\sd="([^"]+)"/g)].forEach((m) => { const R = rings(m[1]).filter((r) => r.length > 2 && Math.abs(area(r)) > 12).map((r) => thin(r, tol || 3)).filter((r) => r.length > 2); if (R.length) P = P.concat(R.length > 1 ? PC.xor(...R.map((r) => [r.concat([r[0]])])) : PC.union([R[0].concat([R[0][0]])])); });
  P.forEach((q) => T.push(...ears(q))); const X = T.flat().map((p) => p[0]), Y = T.flat().map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), w = x1 - x0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { w: 1, h: (y1 - y0) / w, area: P.reduce((a, q) => a + q.reduce((s2, r, i) => s2 + (i ? -1 : 1) * Math.abs(area(r)), 0), 0) / w / w, T: T.map((t) => t.map((p) => [(p[0] - cx) / w, (cy - p[1]) / w])) };
}
module.exports = { logo, ears, thin, rings };
