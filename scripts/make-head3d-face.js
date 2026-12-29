#!/usr/bin/env node
/* bitGen Studio 3.574.0: makes static/head3d/face.json - how the 468 points of the face finder (static/vendor/face) lie on the 3D head.
 *   node scripts/make-head3d-face.js [heads = 300]        needs playwright and its Chromium
 * Draws that many different heads whose shape is known, finds the face in each picture, and compares:
 *   i / w      for each of the 468: the point of the head it falls on (the middle of all drawings) and how far it can be trusted
 *   k / off    for each point of H3Head.KEYS: which of the 468 is nearest, and how far beside it that one lies on average (mm)
 *   kw         how much a key point counts before a person has placed it: the edge of the face and the jaw move with the turn, so little */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { execSync } = require("child_process");
const { chromium } = require(path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright")), R = path.join(__dirname, ".."), N = parseInt(process.argv[2], 10) || 300;
const TYPE = { ".js": "text/javascript", ".json": "application/json" };
(async () => {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") { r.setHeader("content-type", "text/html"); return r.end(["m3d", "head3d", "head3dview", "head3dface"].map((f) => `<script src="/static/${f}.js"></script>`).join("")); }
    const f = path.join(R, path.normalize(u)); if (!f.startsWith(path.join(R, "static")) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", TYPE[path.extname(f)] || "application/octet-stream"); r.end(fs.readFileSync(f)); });
  await new Promise((ok) => s.listen(0, "127.0.0.1", ok)); const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/`);
  const out = await p.evaluate(async (N) => {
    const H = H3Head, D = await H3HeadView.data(), hu = await H3HeadFace.load(), K = H.keyPoints(D), acc = Array.from({ length: 468 }, () => []), key = []; let r0 = 5; const rnd = () => (r0 = (r0 * 1664525 + 1013904223) % 4294967296) / 4294967296, pick = (a) => a[Math.floor(rnd() * a.length)];
    for (let n = 0; n < N; n++) {
      const S = H.fresh(); S.vary = 1; S.seed = 7000 + n; S.g = n % 2; S.from = { me: 0, as: 0, eu: 0, af: 0 }; S.from[H.FROM[n % 4]] = 1; S.look.skin = pick(["#c98f72", "#e0b090", "#e3b79c", "#6b4430", "#8d5a3f", "#f0cdb6"]); S.look.brows = pick(["#3b2a20", "#120c08", "#7a5a3a"]); for (const f of H.FITFACES) if (rnd() < 0.25) S.e[f] = rnd() * 0.5;
      const c = await H3HeadView.picture(S, { view: { yaw: (rnd() - 0.5) * 30, pitch: (rnd() - 0.5) * 16 }, w: 640, h: 640, dist: 0.8 + rnd() * 0.6, bg: pick(["#8f8f8f", "#333333", "#dddddd"]) }), f = (await hu.detect(c)).face[0]; if (!f || !f.mesh || f.mesh.length < 468) continue;
      const T = c.X.T, cam = c.cam, v = new T.Vector3(), B = c.B, at = (i) => { v.set(B.v[3 * i], B.v[3 * i + 1], B.v[3 * i + 2]); const z = v.distanceTo(cam.position); v.project(cam); return [(v.x + 1) * 320, (1 - v.y) * 320, z]; }, seen = [];
      for (let i = 0; i < D.N; i++) { if (D.part[i] > 2) continue; const x = cam.position.x - B.v[3 * i], y = cam.position.y - B.v[3 * i + 1], z = cam.position.z - B.v[3 * i + 2]; if ((B.n[3 * i] * x + B.n[3 * i + 1] * y + B.n[3 * i + 2] * z) / Math.hypot(x, y, z) > 0.08) seen.push([...at(i), i]); }
      const zf = Math.min(...seen.map((q) => q[2])); for (let j = 0; j < 468; j++) { const m = f.mesh[j]; let best = null, bd = 1e9; for (const q of seen) { const d = (q[0] - m[0]) ** 2 + (q[1] - m[1]) ** 2 + ((q[2] - zf) * 100) ** 2; if (d < bd) { bd = d; best = q; } } acc[j].push(best[3]); }
      const mm = 320 / Math.tan(cam.fov * Math.PI / 360) / (zf + 0.03) / 1000; key.push(K.map((k) => { const q = at(k); return f.mesh.slice(0, 468).map((m) => [(m[0] - q[0]) / mm, (m[1] - q[1]) / mm]); }));
    }
    const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], P = (i) => [D.v[3 * i], D.v[3 * i + 1], D.v[3 * i + 2]], i_ = [], w = [], k = [], off = [], sd = [];
    acc.forEach((a) => { const m = [0, 1, 2].map((c) => med(a.map((i) => P(i)[c]))), s = Math.sqrt(a.reduce((t, i) => t + P(i).reduce((u, x, c) => u + (x - m[c]) ** 2, 0), 0) / a.length) * 1000; let b = 0, bd = 9; for (let i = 0; i < D.N; i++) { if (D.part[i] > 2) continue; const d = Math.hypot(...P(i).map((x, c) => x - m[c])); if (d < bd) { bd = d; b = i; } } i_.push(b); w.push(Math.round(Math.min(1, (2.6 / Math.max(s, 1.8)) ** 2) * 1000) / 1000); });
    K.forEach((_, q) => { let best = 0, bs = 1e9, bo = null, bd = 0; for (let j = 0; j < 468; j++) { const x = key.map((a) => a[q][j][0]), y = key.map((a) => a[q][j][1]), mx = med(x), my = med(y), s = Math.sqrt(key.reduce((t, a) => t + (a[q][j][0] - mx) ** 2 + (a[q][j][1] - my) ** 2, 0) / key.length), t = 0.6 * Math.hypot(mx, my) + s; if (t < bs) { bs = t; best = j; bo = [mx, my]; bd = s; } } const edge = [2, 4, 6, 10, 12, 14].includes(H.KEYS[q][0]); k.push(best); off.push(edge ? [0, 0] : bo.map((x) => Math.round(-x * 100) / 100)); sd.push(Math.round(bd * 10) / 10); });
    return { heads: key.length, i: i_, w, k, off, sd };
  }, N);
  await b.close(); s.close(); const E = { 2: 0.12, 14: 0.12, 4: 0.2, 12: 0.2, 6: 0.35, 10: 0.35 }, KEYS = require("../static/head3d.js").KEYS; out.kw = KEYS.map((q) => E[q[0]] || 0.6);
  KEYS.forEach((q, j) => console.log(String(q[0]).padStart(2), q[1].padEnd(52), "point", out.k[j], "beside it by", out.off[j].join(", "), "mm, scatter", out.sd[j])); console.log(out.heads, "heads"); delete out.heads;
  fs.writeFileSync(path.join(R, "static", "head3d", "face.json"), JSON.stringify(out) + "\n");
})();
