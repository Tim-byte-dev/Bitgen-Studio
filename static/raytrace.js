/* bitGen Studio — static/raytrace.js (3.562.0): ✨ THE RAY TRACER (window.H3RayTrace) - real light for a finished picture, on this computer.
 *
 * Tim (28 Dec, verbatim): "build the ray traced render first, then the experiment. can we add raytracing idea to lighting in image editor too?"
 *
 * Light is followed the way it travels: from the sky, the sun and the lamps, off one surface onto the next, through glass, into the picture - soft
 * shadows, light that bounces, true reflections. The follower itself is three-gpu-pathtracer (MIT) on the graphics card through WebGL 2
 * (static/vendor/three-rt.min.js, scripts/vendor/build-rt.sh), in a small renderer of its own: whoever asks keeps his view as it is, and ⏹ stops at once.
 *
 *   load()                              the two vendor files, the first time -> T (three.js)
 *   take(T, scene, o) -> {group, tris, r}      the meshes of a three.js scene as the tracer wants them: every instance, posed figures, our see-through
 *                                       looks as real glass, 📽 paint lifted off its solid, section planes cut; o.skip(mesh) = not this one
 *   trace(o) -> {data, w, h, samples, ms}      o = {scene, camera, w, h, samples, bounces, clear (see-through round it), onProgress(p, words), stopped()}
 *                                       data = linear light, RGBA floats, the first row at the top; stopped early = what there is
 *   picture(o) -> {canvas, …}           the whole of it: the model in a light (LIGHTS) on a ground, over "sky" | "studio" | "clear" | a picture (canvas)
 * Pure (Node: scripts/test-raytrace562.js): LIGHTS, skyAt, skyMap, dirOf / uvOf, evenLight, tone, toBytes, cutTris, closed, weave, tilesFor, passes.
 */
(function (root) {
  "use strict";
  const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------------- the lights (pure). Colours are linear light; `sun` = its share of the light on level ground, `soft` = how wide it is, in degrees */
  const LIGHTS = [
    { k: "sun", t: "☀ Sunny day", zenith: [0.26, 0.42, 0.78], horizon: [0.80, 0.87, 0.97], ground: [0.30, 0.28, 0.25], sun: 0.74, soft: 2.4, tint: [1, 0.96, 0.88] },
    { k: "studio", t: "💡 Studio (soft boxes)", zenith: [0.62, 0.62, 0.64], horizon: [0.42, 0.43, 0.45], ground: [0.42, 0.42, 0.42], sun: 0, soft: 0, tint: [1, 1, 1],
      boxes: [{ az: -48, el: 42, w: 44, h: 34, k: 9 }, { az: 62, el: 30, w: 26, h: 46, k: 4.2 }, { az: 178, el: 38, w: 70, h: 12, k: 6 }] },
    { k: "cloud", t: "☁ Overcast (even, soft)", zenith: [0.95, 0.98, 1.04], horizon: [0.62, 0.65, 0.69], ground: [0.26, 0.26, 0.26], sun: 0, soft: 0, tint: [1, 1, 1] },
    { k: "evening", t: "🌇 Evening sun", zenith: [0.20, 0.27, 0.50], horizon: [1.0, 0.66, 0.44], ground: [0.22, 0.17, 0.14], sun: 0.62, soft: 3, tint: [1, 0.66, 0.36], low: 11 },
    { k: "night", t: "🌙 Night (the model's own lamps)", zenith: [0.10, 0.16, 0.34], horizon: [0.26, 0.32, 0.48], ground: [0.10, 0.11, 0.14], sun: 0, soft: 0, tint: [1, 1, 1], level: 0.05 },
  ];
  const lightOf = (k) => LIGHTS.find((x) => x.k === k) || LIGHTS[0];
  /** the picture of all directions the tracer reads: u, v (v = 0 at the bottom) <-> a direction in the world, its poles along y. Our up is z, so the sky's
   *  top lies in the middle of that picture, not along its edge */
  function dirOf(u, v) { const th = (u - 0.5) * 2 * PI, ph = (1 - v) * PI, s = Math.sin(ph); return [s * Math.cos(th), Math.cos(ph), s * Math.sin(th)]; }
  function uvOf(d) { const q = unit(d); return [Math.atan2(q[2], q[0]) / (2 * PI) + 0.5, 1 - Math.acos(clamp(q[1], -1, 1)) / PI]; }
  /** the sun's direction for a light: the view's own sun, or low where that sun is, for the evening */
  function sunDir(L, sun) { const s = unit(sun || [8, -6, 14]); if (L.low == null) return s[2] < 0.12 ? unit([s[0], s[1], 0.2]) : s; const h = Math.hypot(s[0], s[1]) || 1, e = L.low * PI / 180; return [s[0] / h * Math.cos(e), s[1] / h * Math.cos(e), Math.sin(e)]; }
  /** the light that comes from direction d (without the sun's disc) - `turn` = where "in front of the camera" is, degrees, for the soft boxes */
  function skyAt(L, d, turn) {
    const z = d[2], a = L.zenith, b = L.horizon, g = L.ground; let c;
    if (z >= 0) { const t = Math.pow(clamp(z, 0, 1), 0.55); c = [mix(b[0], a[0], t), mix(b[1], a[1], t), mix(b[2], a[2], t)]; } else { const t = smooth(0, 0.06, -z); c = [mix(b[0], g[0], t), mix(b[1], g[1], t), mix(b[2], g[2], t)]; }
    if (L.boxes) { const el = Math.asin(clamp(z, -1, 1)) * 180 / PI, az = Math.atan2(d[1], d[0]) * 180 / PI; for (const q of L.boxes) { let da = az - ((turn || 0) + q.az); da = ((da + 540) % 360) - 180; const e = 3, x = smooth(q.w / 2 + e, q.w / 2 - e, Math.abs(da) * Math.cos(el * PI / 180)), y = smooth(q.h / 2 + e, q.h / 2 - e, Math.abs(el - q.el)), k = q.k * x * y; c = [c[0] + k, c[1] + k, c[2] + k]; } }
    return c;
  }
  /** the whole sky as floats, w × h, RGBA, the bottom row first. The light on level ground is worked out and everything scaled so that it is 1
   *  (a white sheet lying in it shows as white): -> {data, w, h, level (before), sun} */
  function skyMap(L, o) {
    o = o || {}; const w = o.w || 1024, h = o.h || w / 2, D = new Float32Array(w * h * 4), sd = sunDir(L, o.sun); let E = 0;
    for (let y = 0; y < h; y++) { const v = (y + 0.5) / h, sa = 2 * PI / w * PI / h * Math.sin((1 - v) * PI); for (let x = 0; x < w; x++) { const d = dirOf((x + 0.5) / w, v), c = skyAt(L, d, o.turn), i = (y * w + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 1; if (d[2] > 0) E += (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) * d[2] * sa; } }
    // the sun is a lamp of its own, far away and as wide as the light says: as a bright dot in this picture a quarter of its light got lost between the pixels
    const f = PI * (1 - L.sun) * (L.level || 1) / (E || 1); for (let i = 0; i < D.length; i++) if (i % 4 !== 3) D[i] = Math.min(60000, D[i] * f);
    let sun = null; if (L.sun > 0) { const an = Math.max(0.5, L.soft / 2) * PI / 180, lum = 0.2126 * L.tint[0] + 0.7152 * L.tint[1] + 0.0722 * L.tint[2], k = L.sun * PI / (2 * PI * (1 - Math.cos(an)) * sd[2]) / lum; sun = { dir: sd, half: an, light: L.tint.map((x) => x * k), level: L.tint.map((x) => x * L.sun / lum) }; }
    // what is under the horizon is the ground going on for ever (o.floor = its colour): it is as bright as the ground at one's feet
    if (o.floor) { const e = evenLight({ data: D, w, h, sun }); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const z = dirOf((x + 0.5) / w, (y + 0.5) / h)[2]; if (z >= 0) continue; const t = smooth(0, 0.035, -z), i = (y * w + x) * 4; for (let k = 0; k < 3; k++) D[i + k] = mix(L.horizon[k] * f, o.floor[k] * e[k], t); } }
    return { data: D, w, h, sun };
  }
  /** the light on a level sheet under a sky map, by colour (1 = white) */
  function evenLight(M) { const e = M.sun ? M.sun.level.slice() : [0, 0, 0], { w, h, data: D } = M; for (let y = 0; y < h; y++) { const v = (y + 0.5) / h, sa = 2 * PI / w * PI / h * Math.sin((1 - v) * PI); for (let x = 0; x < w; x++) { const cz = dirOf((x + 0.5) / w, v)[2]; if (cz <= 0) continue; const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) e[k] += D[i + k] * cz * sa / PI; } } return e; }

  /* ---------------- light -> a picture (pure) */
  /** very bright light bends towards white instead of being cut off; up to 0.76 every colour stays what it is */
  function tone(r, g, b) { const S = 0.76, m = Math.max(r, g, b); if (m <= S) return [r, g, b]; const d = 1 - S, n = 1 - d * d / (m + d - S), k = n / m, q = 1 - 1 / (0.15 * (m - n) + 1); return [mix(r * k, n, q), mix(g * k, n, q), mix(b * k, n, q)]; }
  const SR = (() => { const t = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const c = i / 4096; t[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); } return t; })(), sr = (c) => SR[c <= 0 ? 0 : c >= 1 ? 4096 : (c * 4096 + 0.5) | 0];
  /** RGBA floats (alpha: the colour already multiplied by it) -> the picture's bytes */
  function toBytes(D, n, o) { const out = new Uint8ClampedArray(n * 4), k = (o && o.exposure) || 1, flat = !!(o && o.plain); for (let i = 0; i < n * 4; i += 4) { const a = o && o.solid ? 1 : clamp(D[i + 3], 0, 1), q = a > 1e-4 ? k / a : 0, c = flat ? [D[i] * q, D[i + 1] * q, D[i + 2] * q] : tone(D[i] * q, D[i + 1] * q, D[i + 2] * q); out[i] = sr(c[0]); out[i + 1] = sr(c[1]); out[i + 2] = sr(c[2]); out[i + 3] = Math.round(a * 255); } return out; }
  const lin = (() => { const t = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; t[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); } return t; })();

  /** the model laid over a background with the shadow it throws on the ground. A = the model alone (see-through round it), F = the ground with the model
   *  standing on it (the model a hole), E = the ground with nothing on it (or one light for all of it, [r, g, b]); bg = bytes | null (null = see-through: the shadow is a
   *  dark veil). No edge shows: what the model covers of a pixel is missing from F by just as much */
  function weave(A, F, E, bg, n, o) {
    const out = new Uint8ClampedArray(n * 4), k = (o && o.exposure) || 1, one = E.length === 3, deep = o && o.shade != null ? o.shade : 1;
    for (let i = 0; i < n * 4; i += 4) {
      const a = clamp(A[i + 3], 0, 1), rest = clamp(1 - a, 0, 1), fa = clamp(F[i + 3], 0, 1), c = a > 1e-4 ? tone(A[i] / a * k, A[i + 1] / a * k, A[i + 2] / a * k) : [0, 0, 0]; const s = [1, 1, 1];
      if (fa > 1e-3) for (let j = 0; j < 3; j++) { const b = one ? E[j] : E[i + j] / Math.max(1e-3, E[i + 3]), q = Math.min(1, F[i + j] / fa / Math.max(1e-4, b) * 1.012); const d = 1 - q; s[j] = 1 - d * d / (d + 0.02) * 1.02 * deep; }          // no ground there (above the horizon): no shadow
      if (bg) { for (let j = 0; j < 3; j++) out[i + j] = sr(c[j] * a + lin[bg[i + j]] * s[j] * rest); out[i + 3] = 255; } else { const sh = 1 - (0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]), al = a + rest * sh; for (let j = 0; j < 3; j++) out[i + j] = al > 1e-4 ? sr(c[j] * a / al) : 0; out[i + 3] = Math.round(al * 255); }
    }
    return out;
  }

  /* ---------------- the model (pure) */
  /** a triangle soup cut by planes {n, c}: what lies on n · p + c >= 0 stays; extra = numbers a corner carries besides its place */
  function cutTris(P, planes, extra) {
    const st = 3 + (extra || 0); let S = P;
    for (const pl of planes || []) { const out = [], n = pl.n, c = pl.c; for (let i = 0; i + st * 3 <= S.length; i += st * 3) { const v = [0, 1, 2].map((k) => Array.prototype.slice.call(S, i + k * st, i + k * st + st)), d = v.map((q) => dot(q, n) + c); if (d.every((x) => x >= 0)) { for (const q of v) for (const x of q) out.push(x); continue; } if (d.every((x) => x < 0)) continue; const poly = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], da = d[k], db = d[(k + 1) % 3]; if (da >= 0) poly.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); poly.push(a.map((x, j) => x + (b[j] - x) * t)); } } for (let k = 1; k + 1 < poly.length; k++) for (const q of [poly[0], poly[k], poly[k + 1]]) for (const x of q) out.push(x); } S = out; }
    return S;
  }
  /** is this triangle soup a closed body (every edge met from the other side as often)? A pane that is only a surface is not */
  function closed(P) { const m = new Map(), n = P.length / 9; if (!n || n > 150000) return false; let r = 1e-9; for (let i = 0; i < P.length; i++) r = Math.max(r, Math.abs(P[i])); const q = 1e5 / r, id = (i) => Math.round(P[i] * q) + "," + Math.round(P[i + 1] * q) + "," + Math.round(P[i + 2] * q); for (let t = 0; t < n; t++) { const k = [id(t * 9), id(t * 9 + 3), id(t * 9 + 6)]; for (let j = 0; j < 3; j++) { const a = k[j], b = k[(j + 1) % 3]; if (a === b) continue; const f = a < b ? a + "|" + b : b + "|" + a; m.set(f, (m.get(f) || 0) + (a < b ? 1 : -1)); } } for (const v of m.values()) if (v !== 0) return false; return true; }
  /** how a picture is cut into tiles so that no single draw keeps the card busy too long (Windows restarts a driver after 2 s): ms = the last
   *  tile's time at `now` tiles a side -> the next number a side */
  function tilesFor(ms, now, w, h) { const aim = 60, k = Math.sqrt(Math.max(1, ms) / aim), n = Math.round(clamp(now * clamp(k, 0.5, 2), 1, Math.max(1, Math.ceil(Math.max(w, h) / 48)))); return n; }
  const firstTiles = (w, h) => clamp(Math.ceil(Math.sqrt(w * h / 160000)), 1, 24);

  const pure = { LIGHTS, lightOf, dirOf, uvOf, sunDir, skyAt, skyMap, evenLight, tone, toBytes, weave, cutTris, closed, tilesFor, firstTiles };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  /* ================ the page */
  const doc = root.document; let loading = null;
  const script = (src) => new Promise((ok, no) => { const s = doc.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src.split("/").pop() + " did not load")); }; doc.head.appendChild(s); });
  /** the ray tracer's files -> three.js */
  function load() { return loading || (loading = (async () => { if (!root.H3THREE) await script("/static/vendor/three-m3d.min.js"); if (!root.H3THREERT) { const w = console.warn; await script("/static/vendor/three-rt.min.js"); console.warn = w; } return root.H3THREE; })().catch((e) => { loading = null; throw e; })); }
  const nap = (ms) => new Promise((ok) => root.setTimeout(ok, ms || 0));

  /** our looks as the tracer reads them. glass = see-through, smooth and not a metal */
  function matOf(T, m, solid, size) {
    const q = new T.MeshPhysicalMaterial({ side: T.DoubleSide }); if (m.color) q.color.copy(m.color); q.vertexColors = !!m.vertexColors;
    if (m.isMeshBasicMaterial) { q.emissive.copy(m.color || new T.Color(1, 1, 1)); q.emissiveIntensity = 1; q.emissiveMap = m.map || null; q.color.set(0); q.specularIntensity = 0; q.roughness = 1; } else {
      ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "alphaMap", "bumpMap"].forEach((k) => { if (m[k]) q[k] = m[k]; }); q.bumpMap = null; if (m.normalScale) q.normalScale.copy(m.normalScale);
      q.roughness = m.roughness != null ? m.roughness : m.shininess != null ? clamp(1 - Math.sqrt(m.shininess / 200), 0.05, 1) : 0.85; q.metalness = m.metalness || 0; if (m.emissive) { q.emissive.copy(m.emissive); q.emissiveIntensity = m.emissiveIntensity == null ? 1 : m.emissiveIntensity; }
      ["clearcoat", "clearcoatRoughness", "sheen", "sheenRoughness", "transmission", "ior", "specularIntensity"].forEach((k) => { if (m[k] != null) q[k] = m[k]; });
    }
    const op = m.opacity == null ? 1 : m.opacity;
    if (m.transparent && op < 0.95 && !m.map && !(q.metalness > 0.3) && q.roughness < 0.35) { q.transmission = 1; q.ior = 1.5; q.metalness = 0; const c = q.color.clone(), w = new T.Color(1, 1, 1); if (solid) { q.thickness = 1; q.attenuationColor.copy(c.lerp(w, 0.25)); q.attenuationDistance = Math.max(1e-4, size * 0.7); q.color.set(0xffffff); } else { q.thickness = 0; q.color.copy(w.lerp(c, clamp(op * 1.2, 0.08, 0.9))); } q.userData.glass = solid ? "solid" : "pane"; } else { q.transparent = !!m.transparent; q.opacity = op; q.alphaTest = m.alphaTest || 0; }
    return q;
  }
  /** the triangles of a mesh in the world (posed, if it is a figure) -> {pos, nor, uv, col, n} */
  function soup(T, mesh, mat4) {
    const g = mesh.geometry, P = g.getAttribute("position"), N = g.getAttribute("normal"), U = g.getAttribute("uv"), C = g.getAttribute("color"), I = g.index, n = I ? I.count : P.count, from = I ? (i) => I.getX(i) : (i) => i, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(mat4), flip = mat4.determinant() < 0, live = mesh.isSkinnedMesh || (mesh.morphTargetInfluences && mesh.morphTargetInfluences.some((x) => x));
    const r0 = g.drawRange, a0 = Math.max(0, r0.start || 0), a1 = Math.min(n, a0 + (Number.isFinite(r0.count) ? r0.count : n)), k = Math.floor((a1 - a0) / 3) * 3, pos = new Float32Array(k * 3), nor = new Float32Array(k * 3), uv = U ? new Float32Array(k * 2) : null, col = C ? new Float32Array(k * 3) : null;
    for (let i = 0; i < k; i++) {
      const at = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i, j = from(a0 + at);
      if (live) mesh.getVertexPosition(j, v); else v.fromBufferAttribute(P, j); v.applyMatrix4(mat4); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      if (N && !live) { v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; }
      if (uv) { uv[i * 2] = U.getX(j); uv[i * 2 + 1] = U.getY(j); } if (col) { col[i * 3] = C.getX(j); col[i * 3 + 1] = C.getY(j); col[i * 3 + 2] = C.getZ(j); }
    }
    if (!N || live) for (let i = 0; i < k * 3; i += 9) { const a = [pos[i + 3] - pos[i], pos[i + 4] - pos[i + 1], pos[i + 5] - pos[i + 2]], b = [pos[i + 6] - pos[i], pos[i + 7] - pos[i + 1], pos[i + 8] - pos[i + 2]], q = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); for (let j = 0; j < 9; j++) nor[i + j] = q[j % 3]; }
    if (live && k > 0) level(pos, nor);
    return { pos, nor, uv, col, n: k };
  }
  /** corners at one place share their direction (a posed figure's smooth skin) */
  function level(P, N) { const m = new Map(), n = P.length / 3; for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 2e4) + "," + Math.round(P[i * 3 + 1] * 2e4) + "," + Math.round(P[i * 3 + 2] * 2e4), q = m.get(k) || [0, 0, 0, []]; q[0] += N[i * 3]; q[1] += N[i * 3 + 1]; q[2] += N[i * 3 + 2]; q[3].push(i); m.set(k, q); } m.forEach((q) => { const u = unit(q); q[3].forEach((i) => { if (N[i * 3] * u[0] + N[i * 3 + 1] * u[1] + N[i * 3 + 2] * u[2] > 0.5) { N[i * 3] = u[0]; N[i * 3 + 1] = u[1]; N[i * 3 + 2] = u[2]; } }); }); }

  function take(T, scene, o) {
    o = o || {}; const G = new T.Group(), B = new T.Box3(), by = new Map(), inst = new T.Matrix4(), M4 = new T.Matrix4(), list = []; let tris = 0; scene.updateMatrixWorld(true);
    const walk = (x) => { if (!x.visible || (o.skip && o.skip(x))) return; if (x.isMesh && x.geometry && x.geometry.getAttribute("position") && x.material) list.push(x); x.children.forEach(walk); }; walk(scene);
    const bb = new T.Box3(); list.forEach((x) => { bb.setFromObject(x); if (!bb.isEmpty() && Number.isFinite(bb.max.x)) B.union(bb); }); const r = Math.max(1e-6, B.getSize(new T.Vector3()).length() / 2);
    const add = (x, m0, s) => {
      if (!m0 || m0.isShaderMaterial || m0.isShadowMaterial || m0.isPointsMaterial || m0.visible === false || !s.n) return; let { pos, nor, uv, col } = s;
      if (o.planes && o.planes.length) { const e = 3 + (uv ? 2 : 0) + (col ? 3 : 0), a = new Float32Array(s.n * (3 + e)); for (let i = 0, q = 0; i < s.n; i++) { a[q++] = pos[i * 3]; a[q++] = pos[i * 3 + 1]; a[q++] = pos[i * 3 + 2]; a[q++] = nor[i * 3]; a[q++] = nor[i * 3 + 1]; a[q++] = nor[i * 3 + 2]; if (uv) { a[q++] = uv[i * 2]; a[q++] = uv[i * 2 + 1]; } if (col) { a[q++] = col[i * 3]; a[q++] = col[i * 3 + 1]; a[q++] = col[i * 3 + 2]; } } const c = cutTris(a, o.planes, e), n = c.length / (3 + e); if (!n) return; pos = new Float32Array(n * 3); nor = new Float32Array(n * 3); uv = uv ? new Float32Array(n * 2) : null; col = col ? new Float32Array(n * 3) : null; for (let i = 0, q = 0; i < n; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = c[q++]; for (let j = 0; j < 3; j++) nor[i * 3 + j] = c[q++]; if (uv) for (let j = 0; j < 2; j++) uv[i * 2 + j] = c[q++]; if (col) for (let j = 0; j < 3; j++) col[i * 3 + j] = c[q++]; } }
      // 📽 paint and decals lie ON their solid: a hair above it, the later one higher (a ray cannot tell two surfaces at one place apart)
      const lift = m0.polygonOffset && m0.polygonOffsetFactor < 0 ? r * 6e-5 * Math.min(12, -m0.polygonOffsetFactor) : 0; if (lift) for (let i = 0; i < pos.length; i++) pos[i] += nor[i] * lift;
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(uv || new Float32Array(pos.length / 3 * 2), 2)); if (col) g.setAttribute("color", new T.BufferAttribute(col, 3));
      const clear = m0.transparent && m0.opacity < 0.95 && !m0.map, solid = clear && closed(pos), key = m0.uuid + (solid ? "s" : "") + (lift ? "l" : ""); let m = by.get(key); if (!m) { g.computeBoundingSphere(); m = matOf(T, m0, solid, g.boundingSphere.radius); if (lift) m.castShadow = false; by.set(key, m); }
      const q = new T.Mesh(g, m); q.matrixAutoUpdate = false; G.add(q); tris += pos.length / 9;
    };
    const one = (x, M) => { if (!Array.isArray(x.material)) { add(x, x.material, soup(T, x, M)); return; } const g = x.geometry, keep = Object.assign({}, g.drawRange); (g.groups || []).forEach((q) => { g.setDrawRange(q.start, q.count); add(x, x.material[q.materialIndex], soup(T, x, M)); }); g.setDrawRange(keep.start, keep.count); };
    list.forEach((x) => { if (x.isInstancedMesh) for (let i = 0; i < x.count; i++) { x.getMatrixAt(i, inst); one(x, M4.multiplyMatrices(x.matrixWorld, inst)); } else one(x, x.matrixWorld); });
    G.updateMatrixWorld(true); return { group: G, tris, r, box: B.isEmpty() ? null : { min: B.min.toArray(), max: B.max.toArray() }, mats: [...by.values()] };
  }

  /** one renderer for a whole picture: several scenes one after the other share its warm shaders */
  function studio(T, w, h) {
    const c = doc.createElement("canvas"); c.width = c.height = 4; const R = new T.WebGLRenderer({ canvas: c, antialias: false, alpha: true, powerPreference: "high-performance" }), gl = R.getContext(); R.setPixelRatio(1);
    if (!gl.getExtension("EXT_color_buffer_float")) { R.dispose(); throw new Error("this graphics card cannot keep light as numbers (no float pictures in WebGL 2), which ray tracing needs"); }
    const lost = { on: false }; c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost.on = true; });
    const warn = console.warn; let PT; try { console.warn = () => {}; PT = new root.H3THREERT.WebGLPathTracer(R); } finally { console.warn = warn; }
    Object.assign(PT, { renderDelay: 0, minSamples: 0, fadeDuration: 0, rasterizeScene: false, renderToCanvas: false, synchronizeRenderSize: false, dynamicLowRes: false, filterGlossyFactor: 0.25 });
    const inner = PT._pathTracer; const px = new Uint8Array(4), W8 = new Float32Array(4);
    return { T, R, PT, gl, lost, size(a, b) { inner.setSize(a, b); PT._lowResPathTracer.setSize(1, 1); }, target: () => PT.target, wait() { R.readRenderTargetPixels(PT.target, 0, 0, 1, 1, W8); return px; },
      free() { try { PT.dispose(); } catch (e) { /* fine */ } R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); } };
  }
  /** the biggest side a list of materials' pictures needs, within 640 MB on the card */
  function texSize(mats, max) { const s = new Set(); mats.forEach((m) => Object.keys(m).forEach((k) => { if (m[k] && m[k].isTexture) s.add(m[k]); })); let b = 16; s.forEach((t) => { const i = t.image || {}; b = Math.max(b, i.width || i.videoWidth || 0, i.height || 0); }); b = Math.min(b, max || 4096, 4096); while (b > 256 && s.size * b * b * 4 > 640e6) b = Math.round(b / 2); return b; }

  /** a light of LIGHTS as three.js things for a model of radius r round c: {env, lamps} */
  function lamps(T, L, c, r, o) {
    const M = skyMap(L, o), env = new T.DataTexture(M.data, M.w, M.h, T.RGBAFormat, T.FloatType); env.mapping = T.EquirectangularReflectionMapping; env.minFilter = env.magFilter = T.LinearFilter; env.wrapS = T.RepeatWrapping; env.needsUpdate = true; const G = new T.Group();
    if (M.sun) { const D = r * 60, R = D * Math.tan(M.sun.half), q = new root.H3THREERT.ShapedAreaLight(0xffffff, 1, R * 2, R * 2), l = M.sun.light, k = Math.max(...l); q.isCircular = true; q.color.setRGB(l[0] / k, l[1] / k, l[2] / k, T.LinearSRGBColorSpace); q.intensity = k; q.position.set(c[0] + M.sun.dir[0] * D, c[1] + M.sun.dir[1] * D, c[2] + M.sun.dir[2] * D); q.lookAt(c[0], c[1], c[2]); G.add(q); }
    G.updateMatrixWorld(true); return { env, group: G, sky: M };
  }

  /** what the tracer has so far, the first row at the top */
  function read(S, w, h) { const F = new Float32Array(w * h * 4), row = new Float32Array(w * 4); S.R.readRenderTargetPixels(S.PT.target, 0, 0, w, h, F); for (let y = 0; y < h >> 1; y++) { const a = y * w * 4, b = (h - 1 - y) * w * 4; row.set(F.subarray(a, a + w * 4)); F.copyWithin(a, b, b + w * 4); F.set(row, b); } for (let i = 0; i < F.length; i += 4) { const q = F[i + 3]; if (q < 1) { F[i] *= q; F[i + 1] *= q; F[i + 2] *= q; } } return F; }   // the tracer hands an edge's colour over whole: from here on it is times how much of the point it covers

  /** follow the light. S = a studio (its own when left out) */
  async function trace(o) {
    const T = await load(), S = o.studio || studio(T), PT = S.PT, t0 = performance.now(), w = Math.round(o.w), h = Math.round(o.h), say = (p, t, i) => { if (o.onProgress) o.onProgress(p, t, i); }, stopped = () => !!(o.stopped && o.stopped()); let want = Math.max(1, Math.round(o.samples || 128)); if (want % 2 === 0) want++;   // the see-through way keeps its newest picture on the odd ones
    try {
      S.size(w, h); PT.bounces = o.bounces || 6; PT.transmissiveBounces = o.glass || 8; const ts = texSize(o.mats || [], S.R.capabilities.maxTextureSize); PT.textureSize.set(ts, ts);
      say(0, "Sorting the model for the light…"); await nap(20); const cam = o.camera; cam.updateMatrixWorld(true); if (o.updateCam !== false) cam.updateProjectionMatrix(); o.scene.background = o.background !== undefined ? o.background : o.scene.background;
      PT._generator.bvhOptions = o.tris > 400000 ? { strategy: 0 } : {}; PT.setScene(o.scene, cam); let n = o.tiles || firstTiles(w, h), done = 0, last = 0, t1 = performance.now(), told = 0, step = 0, seen = performance.now(), lookMs = 0; PT.tiles.set(n, n); PT.reset();
      while (done < want) {
        if (S.lost.on) throw new Error("the graphics card stopped the ray tracer - try a smaller picture or fewer rays"); if (stopped()) break;
        PT.renderSample(); if (PT.isCompiling) { say(0, "Getting the ray tracer ready - the first time this can take a minute…"); await nap(60); t1 = performance.now(); continue; }
        S.wait(); step++; const now = performance.now(), dt = now - t1; t1 = now; const s = PT.samples; last = Math.max(last, dt);
        if (Math.abs(s - Math.round(s)) < 1e-6 && Math.round(s) > done) { done = Math.round(s); if (done < want) { const k = o.tiles || tilesFor(last, n, w, h); if (k !== n) { n = k; PT.tiles.set(n, n); } } last = 0; }
        if (o.onLook && s >= 1 && now - seen > Math.max(900, lookMs * 14)) { seen = now; o.onLook(read(S, w, h), s); lookMs = performance.now() - now; t1 = performance.now(); }
        if (now - told > 120) { told = now; const left = s > 0.02 ? (now - t0) / s * (want - s) / 1000 : 0; say(s / want, null, { samples: Math.floor(s), want, left }); await nap(0); }
      }
      const F = done > 0 || PT.samples > 0 ? read(S, w, h) : new Float32Array(w * h * 4);
      return { data: F, w, h, samples: done, ms: performance.now() - t0, tiles: n };
    } finally { if (!o.studio) S.free(); }
  }

  /* ---------------- the last grain taken out: each point averaged with its neighbours on the same surface (same direction, depth and colour of the thing
   *  itself), the wider the more grain there is, never across an edge. Light only: the thing's own colour is divided out first, so pictures stay sharp */
  const QUAD = "void main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }";
  function guides(S, scene, cam, w, h) {
    const T = S.T, R = S.R, t = new T.WebGLRenderTarget(w, h, { count: 2, type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true }), was = [], made = new Map();
    scene.traverse((x) => { if (!x.isMesh) return; const m = x.material; if (!made.has(m)) made.set(m, new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, vertexColors: m.vertexColors, uniforms: { map: { value: m.map || null }, uvm: { value: m.map ? (m.map.updateMatrix(), m.map.matrix) : new T.Matrix3() }, on: { value: m.map ? 1 : 0 }, col: { value: m.color }, met: { value: m.transmission > 0 ? 1 : 0 } },
      vertexShader: "out vec3 n; out float z; out vec2 q; out vec3 vc; uniform mat3 uvm; void main(){ n = mat3(modelMatrix) * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); z = -p.z; q = (uvm * vec3(uv, 1.0)).xy;\n#ifdef USE_COLOR\nvc = color;\n#else\nvc = vec3(1.0);\n#endif\n gl_Position = projectionMatrix * p; }",
      fragmentShader: "layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; in vec3 n; in float z; in vec2 q; in vec3 vc; uniform sampler2D map; uniform float on; uniform float met; uniform vec3 col; void main(){ vec4 c = vec4(col * vc, 1.0); if (on > 0.5) c *= texture(map, q); if (c.a < 0.5) discard; a = vec4(normalize(n), z); b = vec4(mix(c.rgb, vec3(1.0), met), 1.0 + met); }   // 2 = glass: how much shows through it has grain too" })); was.push([x, m]); x.material = made.get(m); });
    const bg = scene.background, env = scene.environment, ac = R.autoClear; scene.background = null; scene.environment = null; R.setRenderTarget(t); R.setClearColor(0x000000, 0); R.autoClear = true; R.clear(); try { R.render(scene, cam); } finally { R.setRenderTarget(null); R.autoClear = ac; scene.background = bg; scene.environment = env; was.forEach(([x, m]) => { x.material = m; }); made.forEach((m) => m.dispose()); }
    return t;
  }
  function denoise(S, D, w, h, G, o) {
    const T = S.T, R = S.R, mk = () => new T.WebGLRenderTarget(w, h, { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), src = new T.DataTexture(D, w, h, T.RGBAFormat, T.FloatType); src.needsUpdate = true; let a = mk(), b = mk();
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3)); const sc = new T.Scene(), cam = new T.Camera(), mesh = new T.Mesh(geo); mesh.frustumCulled = false; sc.add(mesh);
    const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { t: { value: src }, g: { value: G.textures[0] }, al: { value: G.textures[1] }, st: { value: 1 }, mode: { value: 0 }, ex: { value: !!(o && o.light) }, k: { value: (o && o.k) || 1 }, zr: { value: (o && o.r) || 1 } }, vertexShader: QUAD, fragmentShader: `precision highp float; out vec4 o; uniform sampler2D t, g, al; uniform int st, mode; uniform bool ex; uniform float k, zr;
      float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      void main(){ ivec2 S = textureSize(t, 0), p = ivec2(gl_FragCoord.xy); ivec2 gp = p; vec4 c = texelFetch(t, mode == 0 ? ivec2(p.x, S.y - 1 - p.y) : p, 0); vec4 a = texelFetch(al, gp, 0); vec3 base = a.a > 0.5 ? (ex ? max(a.rgb, vec3(0.02)) : a.rgb * 0.97 + 0.03) : vec3(1.0);
        if (mode == 0) { o = vec4(c.a > 1e-3 ? c.rgb / c.a / base : vec3(0.0), c.a); return; }
        if (mode == 3) { o = c; return; }
        if (mode == 2) { o = vec4(c.rgb * base * c.a, c.a); return; }
        if (c.a < 1e-3 && a.a < 1.5) { o = c; return; }
        vec4 n = texelFetch(g, gp, 0); float l = lum(c.rgb), m1 = 0.0, m2 = 0.0, mw = 0.0;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { ivec2 q = clamp(p + ivec2(x, y), ivec2(0), S - 1); vec4 v = texelFetch(t, q, 0), qn = texelFetch(g, q, 0); if (v.a < 1e-3 || (n.w > 0.0) != (qn.w > 0.0) || (n.w > 0.0 && dot(n.xyz, qn.xyz) < 0.9)) continue; float L = min(lum(v.rgb), 4.0); m1 += L; m2 += L * L; mw += 1.0; }
        m1 /= max(mw, 1.0); float sd = sqrt(max(m2 / max(mw, 1.0) - m1 * m1, 0.0)); float sl = k * (sd * 2.2 + 0.004); if (l > m1 + sd * 3.0 && l > 0.0) { c.rgb *= (m1 + sd * 3.0) / l; l = m1 + sd * 3.0; }
        // how far away a flat surface would be at a neighbour: 1 / distance is a straight line across the picture - so ground seen edge-on is one surface, not a pile of rows
        float iz = 0.0; vec2 sl2 = vec2(0.0); if (n.w > 0.0) { iz = 1.0 / n.w; for (int i = 0; i < 2; i++) { ivec2 d = i == 0 ? ivec2(1, 0) : ivec2(0, 1); float f = texelFetch(g, min(p + d, S - 1), 0).w, r = texelFetch(g, max(p - d, ivec2(0)), 0).w; float df = f > 0.0 ? 1.0 / f - iz : 1e9, dr = r > 0.0 ? iz - 1.0 / r : 1e9; float dd = abs(df) < abs(dr) ? df : dr; sl2[i] = abs(dd) < 1e8 ? dd : 0.0; } }
        vec3 sum = c.rgb * 0.140625; float W = 0.140625, As = c.a * W, Aw = W; bool gl = a.a > 1.5; float K[3]; K[0] = 0.375; K[1] = 0.25; K[2] = 0.0625;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { if (x == 0 && y == 0) continue; ivec2 q = p + ivec2(x, y) * st; if (q.x < 0 || q.y < 0 || q.x >= S.x || q.y >= S.y) continue; vec4 v = texelFetch(t, q, 0); if (v.a < 1e-3 && !gl) continue; vec4 qn = texelFetch(g, q, 0), qa = texelFetch(al, q, 0); if ((n.w > 0.0) != (qn.w > 0.0)) continue;
          float w = K[abs(x)] * K[abs(y)]; if (n.w > 0.0) { w *= pow(max(dot(n.xyz, qn.xyz), 0.0), 64.0); float iq = iz + dot(sl2, vec2(q - p)); w *= iq > iz * 0.05 ? exp(-abs(1.0 / iq - qn.w) / (zr * 0.02 * float(st) + n.w * 0.004 * float(st) + 1e-9)) : 0.0; w *= exp(-dot(abs(a.rgb - qa.rgb), vec3(3.0))); } if (gl && qa.a > 1.5) { As += v.a * w; Aw += w; } if (v.a < 1e-3) continue; w *= exp(-abs(lum(v.rgb) - l) / (sl + 1e-6)); sum += v.rgb * w; W += w; }
        o = vec4(sum / W, gl ? As / Aw : c.a); }` });
    mesh.material = mat; const run = (tex, to, mode, st) => { mat.uniforms.t.value = tex; mat.uniforms.mode.value = mode; mat.uniforms.st.value = st; R.setRenderTarget(to); R.render(sc, cam); };
    const ac = R.autoClear; R.autoClear = false; run(src, a, 0, 1); for (const st of (o && o.steps) || [1, 2, 4, 8]) { run(a.texture, b, 1, st); [a, b] = [b, a]; } run(a.texture, b, o && o.light ? 3 : 2, 1);   // light: how bright it is there, whatever colour the thing has (the image editor's 💡 lights)
    const F = new Float32Array(w * h * 4), row = new Float32Array(w * 4); R.readRenderTargetPixels(b, 0, 0, w, h, F); R.setRenderTarget(null); R.autoClear = ac;
    for (let y = 0; y < h >> 1; y++) { const p = y * w * 4, q = (h - 1 - y) * w * 4; row.set(F.subarray(p, p + w * 4)); F.copyWithin(p, q, q + w * 4); F.set(row, q); } [a, b, src, mat, geo].forEach((x) => x.dispose()); return F;
  }

  /** few rays, taken clean, come out a little too dark - the ground with the model on it by another bit than the bare ground. Most of the ground has no shadow on it:
   *  there the two have to be the same, so F is brought up (or down) to E, by a fifth at most */
  function even(F, E, n) { if (E.length === 3) return 1; const q = []; for (let i = 0, st = Math.max(1, Math.floor(n / 60000)); i < n; i += st) { const j = i * 4; if (F[j + 3] < 0.99 || E[j + 3] < 0.99) continue; const b = 0.2126 * E[j] + 0.7152 * E[j + 1] + 0.0722 * E[j + 2]; if (b > 1e-5) q.push((0.2126 * F[j] + 0.7152 * F[j + 1] + 0.0722 * F[j + 2]) / b); } if (q.length < 200) return 1; q.sort((a, b) => a - b); const k = clamp(q[Math.floor(q.length * 0.8)], 0.8, 1.2); for (let j = 0; j < n * 4; j++) if (j % 4 !== 3) F[j] /= k; return k; }
  /** the ground: a disc that thins out into the horizon */
  function ground(T, c, z, r, col, o) {
    const n = 256, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = Math.hypot((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1), a = Math.round(255 * (1 - smooth(0.35, 0.98, q))), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a; } const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
    const m = new T.MeshPhysicalMaterial({ roughness: 1, specularIntensity: 0, map: o && o.fade ? t : null, transparent: !!(o && o.fade) }); m.color.setRGB(col[0], col[1], col[2], T.LinearSRGBColorSpace); const q = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), m); q.position.set(c[0], c[1], z); q.updateMatrixWorld(true); q.name = "rt-ground"; return q;
  }

  /** 🎥 the model in its light. o = {model (take's), camera, w, h, light, bg ("sky" | "studio" | "clear" | canvas), floor (its height; null = none), samples, sun, turn, extra (more lamps),
   *  clean (take the grain out, default), onProgress(p 0..1, words, info), onLook(canvas), stopped() (finish with the rays there are), dropped() (throw it away)} -> {canvas, w, h, samples, ms} */
  async function picture(o) {
    const T = await load(), K = o.model, L = lightOf(o.light), w = o.w, h = o.h, t0 = performance.now(), S = studio(T), n = w * h, night = !!L.level, N = Math.max(4, o.samples || 128); if (!K.box) { S.free(); throw new Error("there is nothing to picture"); }
    const c = [0, 1, 2].map((i) => (K.box.min[i] + K.box.max[i]) / 2), sky = (o.bg === "sky" || !o.bg) && !(o.around && o.around.texture), FC = sky ? [0.44, 0.435, 0.42] : [0.8, 0.8, 0.8], z = (o.floor == null ? K.box.min[2] : o.floor) - K.r * 1e-4, has = o.floor !== null;
    const stopped = () => !!(o.stopped && o.stopped()), can = (B) => { const q = doc.createElement("canvas"); q.width = w; q.height = h; q.getContext("2d").putImageData(new root.ImageData(B, w, h), 0, 0); return q; };
    const around = o.around && o.around.texture && o.around.texture.image ? o.around : null, Q = around ? { env: lightOfPicture(T, o.around.texture.image), group: new T.Group() } : lamps(T, L, c, K.r, { sun: o.sun, turn: o.turn, floor: sky || has ? FC : null }), sc = new T.Scene(); sc.environment = Q.env; sc.add(K.group, Q.group); if (o.extra) sc.add(o.extra); const all = { mats: K.mats, tris: K.tris, camera: o.camera, w, h, studio: S, stopped };
    const look = o.onLook ? (D) => o.onLook(can(toBytes(D, n, { solid: sky, exposure: night ? nightK(D, n) : 1 }))) : null;
    // the shares of the work: the model, then - over a background of its own - the shadow, and how bright the bare ground is
    const say = (a, b) => (p, t, i) => { if (o.onProgress) o.onProgress(a + (b - a) * p, t, i); }; let G = null;
    try {
      if (sky) {
        const g = has ? ground(T, c, z, K.r * 60, FC, { fade: true }) : null; if (g) sc.add(g); const r = await trace(Object.assign({}, all, { scene: sc, background: Q.env, samples: N, onProgress: say(0, 0.97), onLook: look })); let D = r.data; if (!r.samples) return null;
        const ex = night ? nightK(D, n) : 1; if (o.clean !== false) { if (o.onProgress) o.onProgress(0.98, "Taking the last grain out…"); await nap(20); if (g) g.position.z += 0; G = guides(S, sc, o.camera, w, h); D = denoise(S, D, w, h, G, { r: K.r, k: Math.min(1, 6 / Math.sqrt(r.samples) + 0.25) }); }
        return { canvas: can(toBytes(D, n, { solid: true, exposure: ex })), w, h, samples: r.samples, ms: performance.now() - t0 };
      }
      const g = has ? ground(T, c, z, K.r * 60, FC) : null; if (g) { g.material.matte = true; sc.add(g); }
      const A = await trace(Object.assign({}, all, { scene: sc, background: null, samples: N, onProgress: say(0, has ? 0.62 : 0.97), onLook: look })); if (!A.samples) return null; let DA = A.data, DF = new Float32Array(n * 4), e = [1, 1, 1];
      const D1 = o.clean === false ? null : (G = guides(S, sc, o.camera, w, h)); if (D1) DA = denoise(S, DA, w, h, G, { r: K.r, k: Math.min(1, 6 / Math.sqrt(A.samples) + 0.25) });
      const gone = () => !!(o.dropped && o.dropped()), then = Object.assign({}, all, { stopped: gone });   // ⏹ ends the model's rays; its shadow still gets its share, or the model would float
      if (has && !gone()) {
        g.material.matte = false; K.mats.forEach((m) => { m.matte = true; }); const F = await trace(Object.assign({}, then, { scene: sc, background: null, samples: Math.max(12, Math.round(A.samples * 0.6)), onProgress: say(0.62, 0.95) })); K.mats.forEach((m) => { m.matte = false; });
        if (F.samples) { DF = F.data; if (D1) DF = denoise(S, DF, w, h, G, { r: K.r, k: 1.4, steps: [1, 2, 4, 8, 16] }); const s2 = new T.Scene(); s2.environment = Q.env; if (around) s2.environmentRotation.copy(around.rot); s2.add(Q.group, g); if (o.extra) s2.add(o.extra); const E = await trace(Object.assign({}, then, { scene: s2, tris: 2, background: null, samples: Math.max(12, Math.round(A.samples * 0.3)), onProgress: say(0.95, 0.99) })); e = E.samples ? E.data : e; if (E.samples && D1) { const G2 = guides(S, s2, o.camera, w, h); e = denoise(S, e, w, h, G2, { r: K.r, k: 1.4, steps: [1, 2, 4, 8, 16] }); G2.dispose(); } }
      }
      even(DF, e, n); let bg = null; if (o.bg === "studio") { bg = new Uint8ClampedArray(n * 4).fill(255); } else if (around && o.bg !== "clear") bg = turnedView(S, around, o.camera, w, h); else if (o.bg && o.bg.getContext) bg = cover(o.bg, w, h);
      let ex = night && !around ? nightK(DA, n) : 1; if (around) { if (e.length > 3) { let q = 0, m = 0; for (let i = 0; i < e.length; i += 4) if (e[i + 3] > 0.5) { q += 0.2126 * e[i] + 0.7152 * e[i + 1] + 0.0722 * e[i + 2]; m++; } if (m > n * 0.02 && q > 0) ex = clamp(0.8 * m / q, 0.2, 5); } }
      return { canvas: can(weave(DA, DF, e, bg, n, { exposure: ex, shade: o.shade == null ? 0.92 : o.shade })), w, h, samples: A.samples, ms: performance.now() - t0 };
    } finally { if (G) G.dispose(); S.free(); }
  }
  /** a 360° picture as light: its bytes as linear light, what is burnt out in it (sun, lamps, windows) brighter than white */
  function lightOfPicture(T, img) { const W = Math.min(2048, img.width || 2048), H = Math.max(2, Math.round(W / 2)), q = doc.createElement("canvas"); q.width = W; q.height = H; const g = q.getContext("2d"); g.drawImage(img, 0, 0, W, H); const B = g.getImageData(0, 0, W, H).data, D = new Float32Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = ((H - 1 - y) * W + x) * 4, m = Math.max(B[i], B[i + 1], B[i + 2]) / 255, k = m > 0.9 ? 1 + 14 * Math.pow((m - 0.9) / 0.1, 3) : 1; D[j] = lin[B[i]] * k; D[j + 1] = lin[B[i + 1]] * k; D[j + 2] = lin[B[i + 2]] * k; D[j + 3] = 1; }
    const t = new T.DataTexture(D, W, H, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t; }
  /** … and what the camera sees of it, as bytes */
  function turnedView(S, a, cam, w, h) { const T = S.T, R = S.R, sc = new T.Scene(), t = new T.WebGLRenderTarget(w, h, { type: T.FloatType }), tex = new T.Texture(a.texture.image); tex.mapping = T.EquirectangularReflectionMapping; tex.colorSpace = T.SRGBColorSpace; tex.needsUpdate = true; sc.background = tex; sc.backgroundRotation.copy(a.rot); R.setRenderTarget(t); const ac = R.autoClear; R.autoClear = true; R.render(sc, cam); R.autoClear = ac; const F = new Float32Array(w * h * 4), O = new Uint8ClampedArray(w * h * 4); R.readRenderTargetPixels(t, 0, 0, w, h, F); R.setRenderTarget(null); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4; O[j] = sr(F[i]); O[j + 1] = sr(F[i + 1]); O[j + 2] = sr(F[i + 2]); O[j + 3] = 255; } t.dispose(); tex.dispose(); return O; }
  /** at night the eye opens: the brightest twentieth of the picture comes up to a middle grey, so it stays a night */
  function nightK(D, n) { const l = []; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 40000))) l.push(0.2126 * D[i * 4] + 0.7152 * D[i * 4 + 1] + 0.0722 * D[i * 4 + 2]); l.sort((a, b) => a - b); return clamp(0.26 / Math.max(1e-4, l[Math.floor(l.length * 0.95)]), 0.05, 8); }
  function cover(src, w, h) { const q = doc.createElement("canvas"); q.width = w; q.height = h; const g = q.getContext("2d"), k = Math.max(w / src.width, h / src.height); g.imageSmoothingQuality = "high"; g.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); return g.getImageData(0, 0, w, h).data; }

  root.H3RayTrace = Object.assign({}, pure, { load, take, matOf, studio, lamps, guides, denoise, ground, picture, trace, texSize, closed });
})(typeof window !== "undefined" ? window : globalThis);
