/* bitGen Studio — ext/pushpulldock/ppproject.js (3.6.0): 📽 PROJECT A PICTURE ONTO ANY SKETCHER MODEL (window.PPProject / require()).
 * Tim chose "Picture onto any model" - "Both" (characters already paint photos into their own UVs; this is the Sketcher's
 * half). The CURRENT VIEW is the projector: a picture is thrown from where the view stands, like a slide projector, onto the
 * drawn shapes, the building (walls, floors, ceilings, roofs, doors, stairs ...) and the ground that the view sees.
 *
 *   M.arch.proj = [{id, name, src, cam {kind persp | ortho, pos, quat, fov, aspect, half, near}, parts [keys], on, view}]
 *     saved, undone and sent with the model (pparch.js clean -> clean() here). parts = what the view saw when it was thrown
 *     (a grid of rays from the projector) or only what was picked; keys: f:<face> wall:<room | x> room:<id>[:floor | :ceil]
 *     <ak>:<id> terrain. A part gets the picture on its triangles that face the projector (drawn faces: either side) and lie
 *     inside its frustum - CLIPPED exactly at the frustum's sides (no stretched edge pixels) and subdivided until the
 *     per-vertex UVs follow the perspective (glTF has no projective texturing). A later projection wins where two overlap.
 *   In the view: one overlay mesh per projection over the model (ppview.js calls paint(V) after every rebuild) - the model's
 *     own meshes, picking and materials are untouched. Out: forGlb(list) splits the exported triangles the same way, so the
 *     .glb (→ Blender / Unreal / the timeline / the project's 3D models) carries the pictures as real textures (ppglb.js).
 *     ✨ Photo shoots the view (the projection is in it) and its materials board gets a tile per projection (ppreal.js).
 * 3.561.0 (Tim, 27 Dec: "can you make the liveries for the a310 with bitgen studio and the butterfly logo … please use image editor to create the liveries"):
 *   🎨 PAINT THIS VIEW: the picked 🧊 solids go as a guide picture into the image editor, in a document of their own, seen straight on; what is painted under
 *   the guide comes back onto them with ⬇ - exactly where it was painted, again and again (the guide layer carries the projector: L.ppaint).
 *   A solid is a part of its own now, "s:<solid id>" (was: thousands of triangles, gone after the next rebuild, and both its walls got the picture): its
 *   triangles that face the projector and that its own body does not hide (skinOf); `at` = where it stood, so the paint goes along when it moves.
 * Pure (Node: scripts/test-3600.js, test-livery561.js): toCam, uvOf, fitCam, facing, clipTri, splitTri, triKey, partKey, selKeys, clean, split,
 *   tiles, urlOf, okSrc.
 */
(function (root) {
  "use strict";
  const MAX = 24, NEAR = 0.05, TOL = 0.002, MAXL = 5, BUDGET = 250000;
  const fin = (x) => typeof x === "number" && Number.isFinite(x);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /** v turned by the quaternion q = [x, y, z, w] (inv: by its conjugate) */
  function rot(q, v, inv) {
    const s = inv ? -1 : 1, x = q[0] * s, y = q[1] * s, z = q[2] * s, w = q[3];
    const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
    return [v[0] + w * t[0] + (y * t[2] - z * t[1]), v[1] + w * t[1] + (z * t[0] - x * t[2]), v[2] + w * t[2] + (x * t[1] - y * t[0])];
  }
  /** a world point in the projector's own space (three.js cameras: looking down -z, y up, x right) */
  const toCam = (cam, p) => rot(cam.quat, sub(p, cam.pos), true);
  function ext(cam) {
    if (cam.kind === "ortho") { const hy = cam.half, hx = cam.half * cam.aspect; return { hx, hy }; }
    const ty = Math.tan(cam.fov * Math.PI / 360); return { tx: ty * cam.aspect, ty };
  }
  /** the frustum's sides as functions of a camera-space point: >= 0 inside */
  function planes(cam) {
    const e = ext(cam);
    if (cam.kind === "ortho") return [(c) => e.hx - c[0], (c) => e.hx + c[0], (c) => e.hy - c[1], (c) => e.hy + c[1]];
    const n = cam.near || NEAR;
    return [(c) => -c[2] * e.tx - c[0], (c) => -c[2] * e.tx + c[0], (c) => -c[2] * e.ty - c[1], (c) => -c[2] * e.ty + c[1], (c) => -c[2] - n];
  }
  /** the picture's [u, v] at a world point (v up, as three.js reads a picture) - null behind a perspective projector */
  function uvOf(cam, p) {
    const c = toCam(cam, p), e = ext(cam);
    if (cam.kind === "ortho") return [(c[0] / e.hx + 1) / 2, (c[1] / e.hy + 1) / 2];
    const w = -c[2]; if (!(w > 1e-9)) return null;
    return [(c[0] / (w * e.tx) + 1) / 2, (c[1] / (w * e.ty) + 1) / 2];
  }
  const depth = (cam, p) => (cam.kind === "ortho" ? 1 : -toCam(cam, p)[2]);
  /** the view's lens fitted round a picture of aspect pa: the whole picture inside the view, never stretched */
  function fitCam(cam, pa) {
    const out = Object.assign({}, cam), av = cam.aspect;
    if (!(pa > 0)) return out;
    if (cam.kind === "ortho") { if (pa >= av) out.half = cam.half * av / pa; }
    else if (pa >= av) { const tx = Math.tan(cam.fov * Math.PI / 360) * av; out.fov = Math.atan(tx / pa) * 360 / Math.PI; }
    out.aspect = pa; return out;
  }
  /** does the triangle face the projector? (two: either side - a drawn face has no inside) */
  function facing(cam, t, two) {
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0])), L = len(n); if (L < 1e-14) return false;
    let d;
    if (cam.kind === "ortho") d = rot(cam.quat, [0, 0, 1]);
    else { const c = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3]; d = sub(cam.pos, c); }
    const s = dot(n, d) / (L * (len(d) || 1));
    return two ? Math.abs(s) > 0.1 : s > 0.1;
  }
  const area = (t) => len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
  function fan(P) { const out = []; for (let i = 1; i + 1 < P.length; i++) { const t = [P[0], P[i], P[i + 1]]; if (area(t) > 1e-12) out.push(t); } return out; }
  /** a convex polygon cut by f (world point -> signed): {in, out} (Sutherland-Hodgman, both halves, order kept) */
  function cut(P, f) {
    const IN = [], OUT = [], g = P.map(f);
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ga = g[i], gb = g[(i + 1) % P.length];
      (ga >= 0 ? IN : OUT).push(a);
      if ((ga >= 0) !== (gb >= 0)) { const m = lerp(a, b, ga / (ga - gb)); IN.push(m); OUT.push(m); }
    }
    return { in: IN.length >= 3 ? IN : [], out: OUT.length >= 3 ? OUT : [] };
  }
  /** a triangle clipped to the projector's frustum -> {inside: [tris], outside: [tris]} (areas add up to the triangle's) */
  function clipTri(cam, t) {
    let IN = t.slice(); const OUT = [];
    for (const pl of planes(cam)) {
      const r = cut(IN, (p) => pl(toCam(cam, p)));
      if (r.out.length) OUT.push(...fan(r.out));
      IN = r.in; if (!IN.length) break;
    }
    return { inside: IN.length ? fan(IN) : [], outside: OUT };
  }
  /** how far the straight (affine) UVs stray from the projector's (perspective) ones over a triangle */
  function err(cam, t, uv) {
    if (cam.kind === "ortho") return 0;
    const w = t.map((p) => depth(cam, p)); let e = 0;
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, du = Math.hypot(uv[i][0] - uv[j][0], uv[i][1] - uv[j][1]); e = Math.max(e, du * Math.abs(w[i] - w[j]) / (w[i] + w[j] || 1)); }
    return e;
  }
  /** t (inside the frustum) -> pieces {p, uv} small enough that their UVs follow the perspective */
  function subdiv(cam, t, out, lvl, bud) {
    const uv = t.map((p) => uvOf(cam, p)); if (uv.some((x) => !x)) return;
    if ((lvl || 0) < MAXL && bud.n < BUDGET && err(cam, t, uv) > TOL) {
      const ab = lerp(t[0], t[1], 0.5), bc = lerp(t[1], t[2], 0.5), ca = lerp(t[2], t[0], 0.5);
      [[t[0], ab, ca], [ab, t[1], bc], [ca, bc, t[2]], [ab, bc, ca]].forEach((q) => subdiv(cam, q, out, (lvl || 0) + 1, bud));
      return;
    }
    bud.n++; out.push({ p: t, uv });
  }
  /** a triangle shared out among the projectors that cover it (the last wins where they overlap) ->
   *  {hit: [[{p, uv}] per projector], rest: [tris]} - what no projector takes keeps the model's own material */
  function splitTri(t, cams, bud) {
    bud = bud || { n: 0 };
    const hit = cams.map(() => []); let rest = [t];
    for (let k = cams.length - 1; k >= 0 && rest.length; k--) {
      const next = [];
      rest.forEach((q) => { const r = clipTri(cams[k], q); r.inside.forEach((x) => subdiv(cams[k], x, hit[k], 0, bud)); next.push(...r.outside); });
      rest = next;
    }
    return { hit, rest };
  }
  /** the same triangle in the view (float32 buffers) and in an export (numbers) -> the same key, whatever its winding */
  const triKey = (a, b, c) => [a, b, c].map((p) => Math.fround(p[0]) + "," + Math.fround(p[1]) + "," + Math.fround(p[2])).sort().join("|");
  /** a built part of the building (pparch.js tags) -> its key */
  function partKey(tag) {
    if (!tag || typeof tag !== "object") return null;
    if (tag.ak === "terrain") return "terrain";
    if (tag.ak === "wall") return +tag.room > 0 ? "wall:" + (+tag.room) + (tag.edge != null && Number.isInteger(+tag.edge) ? ":" + (+tag.edge) : "") : "wall:x";
    if (tag.ak === "room") return +tag.id > 0 ? "room:" + (+tag.id) + (tag.part === "floor" || tag.part === "ceil" ? ":" + tag.part : "") : null;
    return /^[a-z]{2,10}$/.test(String(tag.ak)) && +tag.id > 0 ? tag.ak + ":" + (+tag.id) : null;
  }
  /** a wall's triangle -> ITS wall "wall:<room>:<edge>" (the building tags only a room's walls together, the outside walls
   *  all as one) - found the way a click finds it (pparchview.js resolve): a step into the wall from the face, the nearest edge */
  function wallKey(PA, Ar, tag, c, n) {
    if (!tag || tag.ak !== "wall") return partKey(tag);
    if (+tag.room > 0 && tag.edge != null && Number.isInteger(+tag.edge)) return "wall:" + (+tag.room) + ":" + (+tag.edge);
    if (!PA || !Ar) return partKey(tag);
    const h = Math.hypot(n[0], n[1]) || 1, at = [c[0] - n[0] / h * 0.05, c[1] - n[1] / h * 0.05];
    try {
      if (+tag.room > 0) {
        const R = PA.room(Ar, +tag.room); if (!R) return partKey(tag);
        let best = null, bd = Infinity; PA.edgesOf(R).forEach((e) => { if (PA.isGone && PA.isGone(R, e.i)) return; const d = PA.segDist(at, e.a, e.b).d; if (d < bd) { bd = d; best = e.i; } });
        return best == null ? partKey(tag) : "wall:" + R.id + ":" + best;
      }
      const w = PA.nearestWall(Ar, at, 0.6, c[2]); return w ? "wall:" + w.room + ":" + w.edge : "wall:x";
    } catch (e) { return partKey(tag); }
  }
  /** does a projection's part list take this key? (a room's "wall:<room>" takes each of its walls) */
  const takes = (set, key) => set.has(key) || (/^wall:\d+:\d+$/.test(key) && set.has(key.slice(0, key.lastIndexOf(":"))));
  /** a PICKED part (pparchview.js resolve: a room's wall is {ak room, part wall}) -> the keys it means */
  function selKeys(t) {
    if (!t || typeof t !== "object") return [];
    if (t.ak === "terrain") return ["terrain"];
    if (t.ak === "room" && +t.id > 0) {
      const id = +t.id;
      if (t.part === "wall") return ["wall:" + id + (t.edge != null && Number.isInteger(+t.edge) ? ":" + (+t.edge) : "")];
      if (t.part === "floor" || t.part === "ceil") return ["room:" + id + ":" + t.part];
      return ["wall:" + id, "room:" + id + ":floor", "room:" + id + ":ceil", "room:" + id];
    }
    const k = partKey(t); return k ? [k] : [];
  }
  const KEY = /^(f:\d+|s:\d+|terrain|wall:(x|\d+(:\d+)?)|room:\d+(:(floor|ceil))?|[a-z]{2,10}:\d+)$/;
  /** a picture the model may keep: the project's images or the gallery (no "..") or a small data: picture */
  const okSrc = (s) => typeof s === "string" && ((/^\/(passets\/images|outputs)\/[^?#]{1,240}$/.test(s) && !/(^|\/)\.\.(\/|$)/.test(s)) || (/^data:image\/(png|jpeg|webp);base64,/.test(s) && s.length < 4e6));
  /** a src as an address the page can load (the file name encoded) */
  const urlOf = (s) => (/^(data|blob):/.test(String(s)) ? String(s) : String(s).replace(/^\/(passets\/images|outputs)\/(.*)$/, (m, d, n) => "/" + d + "/" + encodeURIComponent(n)));
  const num = (x, lo, hi) => fin(+x) && +x >= lo && +x <= hi;
  function cleanCam(c) {
    if (!c || typeof c !== "object") return null;
    const kind = c.kind === "ortho" ? "ortho" : "persp";
    const pos = Array.isArray(c.pos) && c.pos.length === 3 && c.pos.every((x) => fin(+x)) ? c.pos.map(Number) : null;
    const q = Array.isArray(c.quat) && c.quat.length === 4 && c.quat.every((x) => fin(+x)) ? c.quat.map(Number) : null;
    if (!pos || !q) return null;
    const L = Math.hypot(q[0], q[1], q[2], q[3]); if (!(L > 0.5)) return null;
    if (!num(c.aspect, 0.05, 20)) return null;
    const out = { kind, pos, quat: q.map((x) => x / L), aspect: +c.aspect, near: num(c.near, 0.001, 10) ? +c.near : NEAR };
    if (kind === "ortho") { if (!num(c.half, 1e-4, 1e5)) return null; out.half = +c.half; }
    else { if (!num(c.fov, 0.5, 170)) return null; out.fov = +c.fov; }
    return out;
  }
  function cleanView(v) {
    if (!v || !Array.isArray(v.p) || v.p.length !== 3 || !v.p.every((x) => fin(+x))) return null;
    const t = Array.isArray(v.t) && v.t.length === 3 && v.t.every((x) => fin(+x)) ? v.t.map(Number) : [0, 0, 0];
    return { p: v.p.map(Number), t, ortho: !!v.ortho, k: num(v.k, 1e-4, 1e6) ? +v.k : 10, zoom: num(v.zoom, 1e-4, 1e4) ? +v.zoom : 1 };
  }
  /** the model's projections, checked (pparch.js clean) */
  function clean(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).map((p) => {
      if (!p || typeof p !== "object") return null;
      const id = String(p.id || ""); if (!/^[a-z0-9_]{1,24}$/.test(id) || seen.has(id) || !okSrc(p.src)) return null;
      const cam = cleanCam(p.cam); if (!cam) return null;
      seen.add(id);
      const parts = [...new Set((Array.isArray(p.parts) ? p.parts : []).filter((k) => typeof k === "string" && KEY.test(k)))].slice(0, 5000);
      const at = {}; if (p.at && typeof p.at === "object") parts.forEach((k) => { const a = k.startsWith("s:") && p.at[k.slice(2)]; if (a && Array.isArray(a.o) && a.o.length === 3 && a.o.every(fin) && Array.isArray(a.R) && a.R.length === 3 && a.R.every((r) => Array.isArray(r) && r.length === 3 && r.every(fin))) at[k.slice(2)] = { o: a.o.slice(), R: a.R.map((r) => r.slice()) }; });
      return Object.assign({ id, name: String(p.name || "Picture").slice(0, 80), src: p.src, cam, parts, on: p.on !== false, view: cleanView(p.view) }, Object.keys(at).length ? { at } : {});
    }).filter(Boolean).slice(-MAX);
  }
  const live = (A) => ((A && A.proj) || []).filter((p) => p && p.on !== false && p.cam && (p.parts || []).length);
  function freshId(list) { let n = 1; const ids = new Set((list || []).map((p) => p.id)); while (ids.has("p" + n)) n++; return "p" + n; }
  /** ✨ Photo's materials board (ppreal.js usedPictures): a tile per projection shown */
  const tiles = (A) => live(A).map((p) => ({ id: "proj_" + p.id, src: p.src, name: p.name, where: ["picture projected onto the model (" + p.name + ")"] }));
  /* ---- 3.561.0: solids */
  const mat3 = (q) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => rot(q, e));                 // the projector's right, up and back, in the world
  const quatOf = (X, Y, Z) => { const m = [[X[0], Y[0], Z[0]], [X[1], Y[1], Z[1]], [X[2], Y[2], Z[2]]], t = m[0][0] + m[1][1] + m[2][2]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
    else { const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2; q = [0, 0, 0, (m[k][j] - m[j][k]) / s]; q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s; }
    const L = Math.hypot(...q); return q.map((x) => x / L); };
  /** the projector gone along with a solid that stood at a {o, R} and stands at b now (R = its three axes, in rows) */
  function movedCam(cam, a, b) {
    if (!a || !b || !b.R) return cam; const same = a.o.every((x, i) => Math.abs(x - b.o[i]) < 1e-6) && a.R.every((r, i) => r.every((x, j) => Math.abs(x - b.R[i][j]) < 1e-6)); if (same) return cam;
    const go = (v) => { const l = a.R.map((r) => dot(r, v)); return [0, 1, 2].map((k) => l[0] * b.R[0][k] + l[1] * b.R[1][k] + l[2] * b.R[2][k]); };
    const B = mat3(cam.quat).map(go), p = go(sub(cam.pos, a.o)).map((x, k) => x + b.o[k]); return Object.assign({}, cam, { pos: p, quat: quatOf(B[0], B[1], B[2]) });
  }
  /** which of a solid's triangles (pos = 9 numbers each) take the picture: they face the projector, lie in its frustum (at least partly), and the body they
   *  belong to is not in front of them itself -> [{i, all}] (all = wholly inside, no clipping needed) */
  function skinOf(cam, pos) {
    const n = pos.length / 9, B = mat3(cam.quat), e = ext(cam), o = cam.pos, C = new Float64Array(n * 9), out = [], per = cam.kind !== "ortho", near = cam.near || NEAR;
    for (let i = 0; i < n * 3; i++) { const x = pos[i * 3] - o[0], y = pos[i * 3 + 1] - o[1], z = pos[i * 3 + 2] - o[2]; let u = x * B[0][0] + y * B[0][1] + z * B[0][2], v = x * B[1][0] + y * B[1][1] + z * B[1][2]; const w = x * B[2][0] + y * B[2][1] + z * B[2][2]; if (per) { const d = Math.max(near, -w); u /= d; v /= d; } C[i * 3] = u; C[i * 3 + 1] = v; C[i * 3 + 2] = w; }
    // its bodies: triangles that share a corner
    const id = new Map(), up = [], vi = new Int32Array(n * 3), find = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
    for (let i = 0; i < n * 3; i++) { const k = Math.round(pos[i * 3] * 1e5) + "," + Math.round(pos[i * 3 + 1] * 1e5) + "," + Math.round(pos[i * 3 + 2] * 1e5); let j = id.get(k); if (j == null) { j = up.length; up.push(j); id.set(k, j); } vi[i] = j; }
    for (let t = 0; t < n; t++) { const a = find(vi[t * 3]); up[find(vi[t * 3 + 1])] = a; up[find(vi[t * 3 + 2])] = a; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < n * 3; i++) { x0 = Math.min(x0, C[i * 3]); x1 = Math.max(x1, C[i * 3]); y0 = Math.min(y0, C[i * 3 + 1]); y1 = Math.max(y1, C[i * 3 + 1]); }
    const G = Math.max(8, Math.min(400, Math.round(Math.sqrt(n)))), cw = (x1 - x0) / G || 1, ch = (y1 - y0) / G || 1, cells = new Map(), cl = (x) => Math.max(0, Math.min(G - 1, Math.floor(x)));
    for (let t = 0; t < n; t++) { const q = t * 9, X = [C[q], C[q + 3], C[q + 6]], Y = [C[q + 1], C[q + 4], C[q + 7]]; for (let a = cl((Math.min(...X) - x0) / cw); a <= cl((Math.max(...X) - x0) / cw); a++) for (let b = cl((Math.min(...Y) - y0) / ch); b <= cl((Math.max(...Y) - y0) / ch); b++) { const k = a * G + b; (cells.get(k) || cells.set(k, []).get(k)).push(t); } }
    const hid = (t, px, py, pz) => { const L = cells.get(cl((px - x0) / cw) * G + cl((py - y0) / ch)) || [], me = find(vi[t * 3]);
      for (const s of L) { if (s === t || find(vi[s * 3]) !== me) continue; const q = s * 9, ax = C[q], ay = C[q + 1], bx = C[q + 3], by = C[q + 4], cx = C[q + 6], cy = C[q + 7], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-14) continue; const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d; if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;    if (u * C[q + 2] + v * C[q + 5] + (1 - u - v) * C[q + 8] > pz + 1e-3) return true; }
      return false; };
    const hx = per ? e.tx : e.hx, hy = per ? e.ty : e.hy;
    for (let t = 0; t < n; t++) {
      const q = t * 9, P = [0, 1, 2].map((k) => [pos[q + k * 3], pos[q + k * 3 + 1], pos[q + k * 3 + 2]]), N = cross(sub(P[1], P[0]), sub(P[2], P[0])), l = len(N); if (l < 1e-14) continue;
      const mid = [0, 1, 2].map((k) => (P[0][k] + P[1][k] + P[2][k]) / 3), to = per ? sub(o, mid) : B[2]; const fc = dot(N, to) / (l * (len(to) || 1)); if (fc < -0.02) continue;   // (a side that runs straight away from it takes the paint along its edge: a crest, a door sill)
      const U = [C[q], C[q + 3], C[q + 6]], V = [C[q + 1], C[q + 4], C[q + 7]]; if (Math.min(...U) > hx || Math.max(...U) < -hx || Math.min(...V) > hy || Math.max(...V) < -hy) continue;
      // seen edge-on it is a line in the picture, right at the rim of the triangles beside it: looked at from a hair outside
      let ox = 0, oy = 0; if (fc < 0.08) { ox = dot(N, B[0]); oy = dot(N, B[1]); const k = Math.max(x1 - x0, y1 - y0) * 5e-4 / (Math.hypot(ox, oy) || 1); ox *= k; oy *= k; }
      if (hid(t, (U[0] + U[1] + U[2]) / 3 + ox, (V[0] + V[1] + V[2]) / 3 + oy, (C[q + 2] + C[q + 5] + C[q + 8]) / 3)) continue;
      out.push({ i: t, all: !per && Math.max(...U) <= hx && Math.min(...U) >= -hx && Math.max(...V) <= hy && Math.min(...V) >= -hy });
    }
    return out;
  }
  /** a projector straight at these points from the way cam looks, their box in it with a little room (parallel views) */
  function fitTo(cam, pts, room) {
    const B = mat3(cam.quat), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; pts.forEach((p) => B.forEach((b, k) => { const v = dot(b, p); if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }));
    const m = (room == null ? 0.03 : room) * Math.max(hi[0] - lo[0], hi[1] - lo[1]), w = hi[0] - lo[0] + 2 * m, h = hi[1] - lo[1] + 2 * m, c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + Math.max(1, hi[2] - lo[2])];
    return { kind: "ortho", half: h / 2, aspect: Math.max(0.05, Math.min(20, w / h)), near: NEAR, pos: [0, 1, 2].map((k) => B[0][k] * c[0] + B[1][k] * c[1] + B[2][k] * c[2]), quat: cam.quat.slice() };
  }
  /** what side a projector looks at, in a word */
  function sideOf(cam) { const b = mat3(cam.quat)[2], k = [0, 1, 2].reduce((m, i) => (Math.abs(b[i]) > Math.abs(b[m]) ? i : m), 0); return Math.abs(b[k]) < 0.999 ? "view" : [["left", "right"], ["front", "back"], ["bottom", "top"]][k][b[k] > 0 ? 1 : 0]; }

  /** an export's meshes [{color, pos, nrm, idx, alpha}] -> the same with every covered triangle split: the projected pieces in a
   *  textured mesh per projection {uv (glTF's: v down), src}, the rest kept as it was. cover: Map(triKey -> [projection indices]) */
  function split(list, cover, projs) {
    if (!cover || !cover.size || !(projs || []).length) return list;
    const one = (p) => ({ color: "#ffffff", alpha: 1, pos: [], nrm: [], idx: [], uv: [], src: p.src, proj: p.id, name: "Projected " + p.name }), tex = projs.map(one), more = new Map(), out = [], bud = { n: 0 };
    const to = (c, g) => { if (typeof c === "number") return tex[c]; const k = c.j + "|" + g.color; if (!more.has(k)) more.set(k, Object.assign(one(projs[c.j]), { under: g.color, name: "Painted " + projs[c.j].name + (more.size ? " " + (more.size + 1) : "") })); return more.get(k); };   // 3.561.0: a solid keeps its own colour where the paint is clear
    const put = (g, t, n, uv) => { const b = g.pos.length / 3; t.forEach((p, k) => { g.pos.push(p[0], p[1], p[2]); g.nrm.push(n[0], n[1], n[2]); if (uv) g.uv.push(uv[k][0], 1 - uv[k][1]); }); g.idx.push(b, b + 1, b + 2); };
    (list || []).forEach((g) => {
      if (g.uv || g.src || (g.alpha != null && g.alpha < 1)) { out.push(g); return; }     // glass and textured meshes stay whole
      const ng = Object.assign({}, g, { pos: [], nrm: [], idx: [] });
      for (let i = 0; i + 2 < g.idx.length; i += 3) {
        const P = [0, 1, 2].map((k) => { const q = g.idx[i + k] * 3; return [g.pos[q], g.pos[q + 1], g.pos[q + 2]]; });
        const q0 = g.idx[i] * 3, N = [g.nrm[q0], g.nrm[q0 + 1], g.nrm[q0 + 2]];
        const cov = cover.get(triKey(P[0], P[1], P[2])) || null;
        if (!cov) { put(ng, P, N); continue; }
        const r = splitTri(P, cov.map((j) => (typeof j === "number" ? projs[j].cam : j.cam)), bud);
        r.rest.forEach((t) => put(ng, t, N));
        r.hit.forEach((arr, k) => arr.forEach((h) => put(to(cov[k], g), h.p, N, h.uv)));
      }
      if (ng.idx.length) out.push(ng);
    });
    return out.concat(tex.concat([...more.values()]).filter((t) => t.idx.length));
  }
  const pure = { MAX, KEY, rot, toCam, uvOf, fitCam, facing, clipTri, splitTri, triKey, partKey, wallKey, takes, selKeys, clean, cleanCam, okSrc, urlOf, split, tiles, live, freshId, area, mat3, movedCam, skinOf, fitTo, sideOf };
  if (!root || !root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; if (root) root.PPProject = pure; return; }

  /* ---------------- in the page */
  const doc = root.document, PJ = { cover: new Map(), list: [], tex: new Map(), mats: new Map(), group: null, box: null, geos: new Map(), over: [] };
  const solidBy = (V, gid) => ((V.M && V.M.solids) || []).find((s) => s.gid === gid) || null;
  /** what to throw pictures on: [{obj, tris, keys, two}] - the drawn faces, the building (each wall its own), the ground */
  function targets(V, faces) {   // faces: a solid's triangles one by one (pictures thrown before 3.561.0), false: no solids at all, else each solid as one part
    const T = V.T, out = [], A = V.archView, Ar = V.M && V.M.arch;
    const add = (obj, two, keyOf) => { const tris = trisOf(T, obj); out.push({ obj, tris, two, keys: tris.map((t, i) => keyOf(i, t)) }); };
    (V.faceMeshes ? V.faceMeshes() : []).forEach((m) => { if (!m.visible) return; const so = m.userData.gid != null ? solidBy(V, m.userData.gid) : null; if (so && faces === false) return; if (so && !faces) add(m, false, () => "s:" + so.id); else add(m, true, (i) => "f:" + m.userData.tri2f[i]); });
    if (A) {
      (A.meshes || []).forEach((m) => {
        if (!m.visible || (m.userData.alpha || 1) < 1) return;
        add(m, false, (i, t) => { const tag = A.tags[m.userData.t2[i]]; if (!tag || tag.ak !== "wall") return partKey(tag); const n = cross(sub(t[1], t[0]), sub(t[2], t[0])); return wallKey(root.PPArch, Ar, tag, [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3], n); });
      });
      const TV = A.terrainView; if (TV && TV.mesh && TV.mesh.visible) add(TV.mesh, false, () => "terrain");
    }
    return out;
  }
  function trisOf(T, o) {
    const g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count / 3 : P.count / 3, v = new T.Vector3(); o.updateMatrixWorld(true);
    const at = (k) => { v.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); return [v.x, v.y, v.z]; };
    const out = []; for (let i = 0; i < n; i++) out.push([at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]); return out;
  }
  function texOf(V, src) {
    const T = V.T; let e = PJ.tex.get(src);
    if (!e) { const t = new T.TextureLoader().load(urlOf(src), () => V.draw(), undefined, () => { if (V.diag) V.diag("📽 the picture " + src + " did not load"); }); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; e = { t }; PJ.tex.set(src, e); }
    return e.t;
  }
  function matOf(V, p, solid) {
    const T = V.T, k = p.id + "|" + p.src + (solid ? "|s" : ""); let m = PJ.mats.get(k);
    if (!m && solid) { const i = PJ.list.indexOf(p); m = new T.MeshStandardMaterial({ map: texOf(V, p.src), color: 0xffffff, roughness: 0.42, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - i, polygonOffsetUnits: -4 - i }); m.map.anisotropy = 8; PJ.mats.set(k, m); }
    if (!m) { m = new T.MeshStandardMaterial({ map: texOf(V, p.src), color: 0xffffff, roughness: 0.85, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); PJ.mats.set(k, m); }
    return m;
  }
  /** after every rebuild of the view (ppview.js): the projections as overlay meshes + the cover the export needs */
  function paint(V) {
    const T = V.T;
    if (!PJ.group) { PJ.group = new T.Group(); PJ.group.name = "pp-projections"; V.scene.add(PJ.group); }
    while (PJ.group.children.length) { const c = PJ.group.children[PJ.group.children.length - 1]; PJ.group.remove(c); if (c.geometry && !c.userData.kept) c.geometry.dispose(); }
    PJ.cover = new Map(); PJ.over = []; PJ.list = live(V.M && V.M.arch);
    const keep = new Set(PJ.list.flatMap((p) => [p.id + "|" + p.src, p.id + "|" + p.src + "|s"])); PJ.mats.forEach((m, k) => { if (!keep.has(k)) { m.dispose(); PJ.mats.delete(k); } });
    const srcs = new Set(PJ.list.map((p) => p.src)); PJ.tex.forEach((e, s) => { if (!srcs.has(s)) { e.t.dispose(); PJ.tex.delete(s); } });
    solids(V);
    if (!PJ.list.length) return;
    const old = PJ.list.some((p) => p.parts.some((k) => k.startsWith("f:"))); if (!PJ.list.some((p) => p.parts.some((k) => !k.startsWith("s:")))) return;
    const parts = PJ.list.map((p) => new Set(p.parts)), buf = PJ.list.map(() => ({ pos: [], uv: [] })), bud = { n: 0 };
    targets(V, old).forEach((tg) => {
      tg.tris.forEach((t, i) => {
        const key = tg.keys[i]; if (!key) return;
        const cov = []; PJ.list.forEach((p, j) => { if (takes(parts[j], key) && facing(p.cam, t, tg.two)) cov.push(j); });
        if (!cov.length) return;
        PJ.cover.set(triKey(t[0], t[1], t[2]), cov);
        splitTri(t, cov.map((j) => PJ.list[j].cam), bud).hit.forEach((arr, k) => { const b = buf[cov[k]]; arr.forEach((h) => { h.p.forEach((q, n) => { b.pos.push(q[0], q[1], q[2]); b.uv.push(h.uv[n][0], h.uv[n][1]); }); }); });
      });
    });
    const shown = V.styleName !== "wire" && V.styleName !== "xray" && V.styleName !== "mono";
    buf.forEach((b, j) => {
      if (!b.pos.length) return;
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(b.pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(b.uv, 2)); g.computeVertexNormals();
      const m = new T.Mesh(g, matOf(V, PJ.list[j])); m.raycast = () => {}; m.receiveShadow = true; m.renderOrder = 1; m.visible = shown; m.userData.proj = PJ.list[j].id;
      PJ.group.add(m);
    });
  }
  /** 3.561.0: the solids' paint: a skin over each, kept until the solid, its place or the projector changes */
  function solids(V) {
    const T = V.T, used = new Set(), shown = V.styleName !== "wire" && V.styleName !== "xray" && V.styleName !== "mono", by = new Map(); (V.faceMeshes ? V.faceMeshes() : []).forEach((m) => { const g = m.userData.gid; if (g != null) (by.get(g) || by.set(g, []).get(g)).push(m); });
    PJ.list.forEach((p, j) => p.parts.forEach((k) => {
      if (!k.startsWith("s:")) return; const id = k.slice(2), so = ((V.M && V.M.solids) || []).find((s) => String(s.id) === id), ms = so && by.get(so.gid); if (!ms || !ms.length) return;
      const cam = movedCam(p.cam, p.at && p.at[id], so.fr), key = p.id + "|" + id, sig = ms.map((m) => m.geometry.uuid).join() + JSON.stringify(cam); used.add(key); let e = PJ.geos.get(key);
      if (!e || e.sig !== sig) {
        if (e && e.geo) e.geo.dispose(); const pos = [], uv = [], nor = [], bud = { n: 0 }, tris = [];
        const bare = new Set(V.M.f.filter((F) => F.np).map((F) => F.id)), off = new Set(); if (bare.size) { let o = 0; ms.forEach((m) => { const f = m.userData.tri2f || [], n = m.geometry.getAttribute("position").count / 3; for (let i = 0; i < n; i++) if (bare.has(f[i])) off.add(o + i); o += n; }); }   // 3.569.0: a face that takes no picture (np): the cut edges of a window in a painted hull
        const all = []; ms.forEach((m) => { const a = m.geometry.getAttribute("position").array, n = m.geometry.getAttribute("normal").array; for (let i = 0; i < a.length; i++) all.push(a[i]); for (let i = 0; i < n.length; i++) nor.push(n[i]); });
        const N = []; skinOf(cam, all).forEach(({ i, all: whole }) => {
          if (off.has(i)) return;
          const t = [0, 1, 2].map((c) => [all[i * 9 + c * 3], all[i * 9 + c * 3 + 1], all[i * 9 + c * 3 + 2]]), nt = [0, 1, 2].map((c) => [nor[i * 9 + c * 3], nor[i * 9 + c * 3 + 1], nor[i * 9 + c * 3 + 2]]); tris.push(t);
          if (whole) { t.forEach((q, c) => { const w = uvOf(cam, q); pos.push(q[0], q[1], q[2]); uv.push(w[0], w[1]); N.push(nt[c][0], nt[c][1], nt[c][2]); }); return; }
          const D = sub(t[1], t[0]), E = sub(t[2], t[0]), dd = dot(D, D), de = dot(D, E), ee = dot(E, E), det = dd * ee - de * de || 1;   // a cut piece: the light goes on over it
          splitTri(t, [cam], bud).hit[0].forEach((h) => h.p.forEach((q, c) => { const f = sub(q, t[0]), fd = dot(f, D), fe = dot(f, E), b = (ee * fd - de * fe) / det, g = (dd * fe - de * fd) / det; pos.push(q[0], q[1], q[2]); uv.push(h.uv[c][0], h.uv[c][1]); [0, 1, 2].forEach((x) => N.push(nt[0][x] * (1 - b - g) + nt[1][x] * b + nt[2][x] * g)); }));
        });
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); e = { sig, geo: g, tris, cam }; PJ.geos.set(key, e);
      }
      PJ.over.push({ j, cam, tris: e.tris }); if (!e.geo.getAttribute("position").count) return;
      const m = new T.Mesh(e.geo, matOf(V, p, true)); m.raycast = () => {}; m.receiveShadow = true; m.renderOrder = 1 + j; m.visible = shown; m.userData.proj = p.id; m.userData.gid = so.gid; m.userData.kept = true; PJ.group.add(m);
      // 3.591.0: a component's ⧉ instances wear its pictures too
      const I = (V.instMeshes || []).find((q) => q.userData.gid0 === so.gid); if (I) { const c = new T.InstancedMesh(e.geo, matOf(V, p, true), I.count), q = new T.Matrix4(); for (let i = 0; i < I.count; i++) { I.getMatrixAt(i, q); c.setMatrixAt(i, q); } c.instanceMatrix.needsUpdate = true; c.raycast = () => {}; c.frustumCulled = false; c.receiveShadow = true; c.renderOrder = 1 + j; c.visible = shown; c.userData.proj = p.id; c.userData.kept = true; PJ.group.add(c); }
    }));
    PJ.geos.forEach((e, k) => { if (!used.has(k)) { e.geo.dispose(); PJ.geos.delete(k); } });
  }
  /** the export (ppdock.js): split + the pictures' bytes for the .glb */
  async function forGlb(list) {
    PJ.over.forEach((o) => o.tris.forEach((t) => { const k = triKey(t[0], t[1], t[2]); (PJ.cover.get(k) || PJ.cover.set(k, []).get(k)).push({ j: o.j, cam: o.cam }); })); PJ.over = [];
    const out = split(list, PJ.cover, PJ.list), cache = new Map();
    for (const g of out) {
      if (!g.src || g.img) continue;
      const ck = g.src + (g.under || ""); if (!cache.has(ck)) cache.set(ck, bytesOf(g.src, g.under).catch(() => null));
      const im = await cache.get(ck);
      if (im) g.img = Object.assign({ key: ck }, im); else { delete g.uv; g.color = "#999999"; }
    }
    return out;
  }
  /** a picture -> {mime png | jpeg, bytes} (glTF's own two; anything else drawn into a PNG) */
  async function bytesOf(src, under) {   // under: a colour beneath the clear parts of the picture
    const r = await fetch(urlOf(src)); if (!r.ok) throw new Error(String(r.status));
    const b = await r.blob();
    if (!under && /^image\/(png|jpeg)$/.test(b.type)) return { mime: b.type, bytes: new Uint8Array(await b.arrayBuffer()) };
    const bm = await createImageBitmap(b), c = doc.createElement("canvas"); c.width = bm.width; c.height = bm.height; const cx = c.getContext("2d"); if (under) { cx.fillStyle = under; cx.fillRect(0, 0, c.width, c.height); } cx.drawImage(bm, 0, 0);
    const pb = await new Promise((ok) => c.toBlob(ok, "image/png"));
    return { mime: "image/png", bytes: new Uint8Array(await pb.arrayBuffer()) };
  }
  /** the view's camera -> a projector fitted round a picture of aspect pa */
  function camOf(c, pa) {
    c.updateMatrixWorld();
    const base = c.isOrthographicCamera
      ? { kind: "ortho", half: (c.top - c.bottom) / 2 / (c.zoom || 1), aspect: (c.right - c.left) / (c.top - c.bottom) }
      : { kind: "persp", fov: c.fov, aspect: c.aspect, near: Math.max(0.01, Math.min(1, c.near || NEAR)) };
    return fitCam(Object.assign(base, { pos: c.position.toArray(), quat: c.quaternion.toArray() }), pa);
  }
  /** what the projector sees: a grid of rays through its picture, the first part each meets */
  function seen(V, cam, nx, ny) {
    const T = V.T, tg = targets(V), rc = new T.Raycaster(), seenK = new Set(), keysOf = new Map(tg.map((x) => [x.obj, x.keys]));
    const C = cam.kind === "ortho" ? new T.OrthographicCamera(-cam.half * cam.aspect, cam.half * cam.aspect, cam.half, -cam.half, -1000, 5000) : new T.PerspectiveCamera(cam.fov, cam.aspect, cam.near || NEAR, 5000);
    C.position.fromArray(cam.pos); C.quaternion.fromArray(cam.quat); C.updateMatrixWorld(); C.updateProjectionMatrix();
    nx = nx || 64; ny = ny || 40;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      rc.setFromCamera(new T.Vector2((i + 0.5) / nx * 2 - 1, (j + 0.5) / ny * 2 - 1), C);
      const hits = []; tg.forEach((x) => T.Mesh.prototype.raycast.call(x.obj, rc, hits));
      if (!hits.length) continue;
      hits.sort((a, b) => a.distance - b.distance);
      const k = keysOf.get(hits[0].object)[hits[0].faceIndex]; if (k) seenK.add(k);
    }
    return [...seenK];
  }
  /** what is picked now -> its keys */
  function pickedKeys(S) {
    const keys = new Set();
    const grp = new Map(), sol = new Map(((S.M && S.M.solids) || []).map((s) => [s.gid, s.id])); if (((S.sel && S.sel.f) || []).length) S.M.f.forEach((F) => grp.set(F.id, F.grp));
    ((S.sel && S.sel.f) || []).forEach((id) => { const s = sol.get(grp.get(id)); keys.add(s != null ? "s:" + s : "f:" + id); });
    if (S.A) [S.A.sel].concat(S.A.more || []).forEach((t) => selKeys(t).forEach((k) => keys.add(k)));
    return [...keys];
  }
  const imgSize = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => no(new Error("the picture did not load")); im.src = urlOf(src); });
  /** 📽 throw the picked picture from the view: P = window.H3PushPull */
  async function project(P, pick, onlyPicked) {
    const S = P.state, V = S.V; if (!S.M || !V) throw new Error("open a model first");
    if (!pick) throw new Error("pick a picture first");
    const saved = pick.src ? { src: pick.src, name: pick.name } : await (async () => { const r = await root.H3PicPick.toProject(pick); return { name: r.name, src: (r.where === "output" ? "/outputs/" : "/passets/images/") + r.name }; })();
    if (!okSrc(saved.src)) throw new Error("that picture can't be kept with the model");
    const sz = await imgSize(saved.src);
    if (S.P && S.P.on && S.P.on() && P.leavePlan) P.leavePlan();
    const cam = camOf(V.cam(), sz.w / sz.h);
    const parts = onlyPicked ? pickedKeys(S) : seen(V, cam);
    if (!parts.length) throw new Error(onlyPicked ? "nothing is picked" : "the view sees nothing of the model to throw it on");
    const b0 = P.snapshot(), A = root.PPArch.of(S.M);
    A.proj = clean((A.proj || []).concat([{ id: freshId(A.proj), name: saved.name || "Picture", src: saved.src, cam, parts, at: atOf(S.M, parts), on: true, view: V.state() }]));
    P.commit("project picture", b0);
    const n = PJ.group ? PJ.group.children.length : 0;
    return { parts: parts.length, shown: n, id: A.proj[A.proj.length - 1].id };
  }
  /** where the solids among these parts stand now */
  function atOf(M, parts) { const o = {}; parts.forEach((k) => { if (!k.startsWith("s:")) return; const so = (M.solids || []).find((s) => "s:" + s.id === k); if (so && so.fr && so.fr.R) o[so.id] = { o: so.fr.o.slice(), R: so.fr.R.map((r) => r.slice()) }; }); return o; }
  const editor = () => { const d = doc.getElementById("imageeditdock"); if (!d) throw new Error("the image editor is not installed (its extension)"); if (d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("imageeditdock"); if (typeof root.mountImageEditor === "function") try { root.mountImageEditor(); } catch (e) { /* fine */ } const E = root.imageEditorInstance && root.imageEditorInstance.E; if (!E) throw new Error("the image editor did not start"); return E; };
  /** 🎨 this view of the picked solids (else of all it sees) as a guide in the image editor, in a document of its own */
  async function paintView(P, long) {
    const S = P.state, V = S.V; if (!S.M || !V) throw new Error("open a model first"); if (S.P && S.P.on && S.P.on() && P.leavePlan) P.leavePlan();
    const picked = pickedKeys(S), c0 = camOf(V.cam(), V.canvas.clientWidth / V.canvas.clientHeight), parts = (picked.length ? picked : seen(V, c0)).filter((k) => k.startsWith("s:")); if (!parts.length) throw new Error("pick the solids to paint first (🗂 Outline, Ctrl+click several)");
    const gids = new Set(S.M.solids.filter((s) => parts.includes("s:" + s.id)).map((s) => s.gid)), vs = new Set(); S.M.f.forEach((F) => { if (gids.has(F.grp)) F.loops.forEach((l) => l.forEach((i) => vs.add(i))); });
    const cam = c0.kind === "ortho" ? fitTo(c0, [...vs].map((i) => S.M.v[i])) : c0, L = +long || 4096, w = cam.aspect >= 1 ? L : Math.round(L * cam.aspect), h = cam.aspect >= 1 ? Math.round(L / cam.aspect) : L, T = V.T;
    const C = cam.kind === "ortho" ? new T.OrthographicCamera(-cam.half * cam.aspect, cam.half * cam.aspect, cam.half, -cam.half, 0.01, 1e4) : new T.PerspectiveCamera(cam.fov, cam.aspect, cam.near, 5000); C.position.fromArray(cam.pos); C.quaternion.fromArray(cam.quat); C.updateMatrixWorld(); C.updateProjectionMatrix();
    const sel = S.sel, only = V.only, view = V.state(); let pic; V.setSel({ f: [], e: [], k: [] }); if (picked.length) { V.only = gids; V.rebuild(); } try { pic = V.shot(w, h, { clean: true, transparent: true, camera: C }); } finally { V.only = only; if (picked.length) V.rebuild(); V.setSel(sel); }
    const E = editor(), name = P.nameNow() + " · " + sideOf(cam); const F = root.H3PushPullFrame;
    if (F && F.maxed && F.maxed()) { back = true; F.toggleMaxed(false); } if (E.setFull) E.setFull(true);
    // a tab beside the other open documents, whatever the editor does with a second one: a small floating window is no place to paint in
    const X = E.docs, tabs = X && X.asTabs ? X.asTabs() : true; if (!tabs) X.setTabs(true); try { E.openImage(pic, name); } finally { if (!tabs) X.setTabs(false); } const D = E.S, G = D.layers[0]; G.name = "📏 Guide - not painted"; G.ppaint = { model: P.nameNow(), cam, parts, at: atOf(S.M, parts), view }; E.addLayer(E.makeLayer("Paint", D.w, D.h), "paint layer", false);
    // the guide lies over the paint and is multiplied into it: its shading, windows and lines stay to be seen while the paint goes on under it
    G.blend = "multiply"; G.opacity = 0.6; G.locks = { all: true, px: true, pos: true }; D.layers.push(D.layers.shift()); D.active = 0; D.undo = []; D.redo = []; if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
    if (E.fitView) { D.userView = false; E.fitView(); } wayBack(E);
    return { w, h, name, parts: parts.length };
  }
  /** the way back from there: File ▸ 📏 Put the paint on the model */
  let back = false;
  function wayBack(E) {
    if (!E.ui || !E.ui.addCmd || (E.ui.COM && E.ui.COM["file.pponmodel"]) || E.ppBack) return; E.ppBack = true;
    E.ui.addCmd("file.pponmodel", "📏 Put the Paint on the Model (Sketcher)", "", async () => {
      const P = root.H3PushPull; try { const r = await takePaint(P); if (E.setFull) E.setFull(false); const d = doc.getElementById("pushpulldock"); if (d && d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d && d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("pushpulldock"); const F = root.H3PushPullFrame; if (back && F && F.toggleMaxed && !F.maxed()) F.toggleMaxed(true, true); else if (d) d.scrollIntoView({ block: "start" });
        P.msg("🎨 " + r.name + (r.again ? " - the new paint is on" : " is on the model") + "; 📽 lists it, ⤓ Export .glb carries it"); test("pp_painted", r.again ? "again" : "1"); } catch (e) { if (E.say) E.say("📏 " + (e.message || e)); else P.msg("⚠ " + (e.message || e)); }
    }, { enabled: () => !!(E.S && (E.S.layers || []).some((l) => l && l.ppaint)) }, ["File", "file.place"]);
  }
  /** ⬇ what is painted there, without the guide, onto the model - the same projection again when it was there before */
  async function takePaint(P) {
    const S = P.state, E = root.imageEditorInstance && root.imageEditorInstance.E, D = E && E.S, G = D && (D.layers || []).find((l) => l && l.ppaint); if (!G) throw new Error("the picture open in the image editor has no guide from here - start with 🎨 Paint this view");
    const g = G.ppaint; if (g.model !== P.nameNow()) throw new Error("that painting belongs to " + g.model + " - open that model first");
    const was = G.visible; G.visible = false; let cv; try { cv = E.flatten(); } finally { G.visible = was; } const c = doc.createElement("canvas"); c.width = cv.width; c.height = cv.height; c.getContext("2d").drawImage(cv, 0, 0);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png")), nm = String(D.name || g.model).replace(/[^\p{L}\p{N} ._-]+/gu, "-").slice(0, 60), r = await root.H3PicPick.toProject({ name: nm + ".png", blob }), src = "/passets/images/" + r.name; await imgSize(src);
    const b0 = P.snapshot(), A = root.PPArch.of(S.M), old = (A.proj || []).find((p) => p.id === g.proj), parts = g.parts.filter((k) => S.M.solids.some((s) => "s:" + s.id === k)); if (!parts.length) throw new Error("the solids it was painted for are gone");
    if (old) { old.src = src; old.on = true; } else { const id = freshId(A.proj); A.proj = (A.proj || []).concat([{ id, name: D.name || nm, src, cam: g.cam, parts, at: g.at, on: true, view: g.view }]); g.proj = id; }
    A.proj = clean(A.proj); P.commit("paint", b0); return { id: g.proj, name: D.name || nm, again: !!old, parts: parts.length };
  }
  function edit(P, fn, label) { const S = P.state, b0 = P.snapshot(), A = root.PPArch.of(S.M); fn(A); A.proj = clean(A.proj); P.commit(label || "projection", b0); }
  /* the 📽 popup */
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const test = (k, v) => { try { if (root.H3TestEvent) root.H3TestEvent(k, v); } catch (e) { /* fine */ } };
  function close() { if (PJ.box) { PJ.box.remove(); PJ.box = null; } }
  function pop(anchor, P) {
    if (PJ.box) { close(); return; }
    const S = P.state; if (!S.M) { P.msg("📽 open a model first"); return; }
    const box = doc.createElement("div"); box.className = "ppmp"; box.id = "ppProjPop";
    box.style.cssText = "position:fixed;z-index:2147483100;width:380px;padding:8px;background:var(--panel,#1c1915);border:1px solid var(--line,#3a342a);border-radius:8px;box-shadow:0 8px 24px #0008;font-size:12px";
    box.innerHTML = '<b>📽 Project a picture</b><button type="button" class="ghost" id="ppjX" style="float:right" title="Close">✕</button>'
      + '<div style="opacity:.8;margin:4px 0">The view is the projector: the picture is thrown from where you are looking, onto what this view sees - like a slide projector. Turn the view first, then ▶.</div>'
      + '<div class="ppj-paint" style="border:1px solid var(--line,#3a342a);border-radius:6px;padding:6px;margin:6px 0"><b>🎨 Paint it in the image editor</b><div style="opacity:.8;margin:3px 0 5px">Pick the solids (🗂 Outline, Ctrl+click several), look at them straight on (View ▾, ⬛ Persp off), then:</div>'
      + '<button type="button" id="ppjPaint" title="The picked solids as a guide picture in the image editor, with an empty layer to paint on: the guide is multiplied over the paint and never becomes part of it">🎨 Paint this view</button> <select id="ppjSize" title="How many pixels along the longer side" aria-label="Picture size"><option value="2048">2048 px</option><option value="4096" selected>4096 px</option><option value="8192">8192 px</option></select> <button type="button" id="ppjTake" title="What is painted in the image editor now, without the guide, onto the model. Again after a change: the same paint is replaced">⬇ Put the paint on</button></div>'
      + '<div id="ppjPick"></div>'
      + '<div style="margin:6px 0"><label><input type="radio" name="ppjOn" value="seen" checked> onto what this view sees</label> &nbsp;<label><input type="radio" name="ppjOn" value="picked" id="ppjPicked"> only what is picked</label></div>'
      + '<button type="button" id="ppjGo">▶ Project from this view</button> <span id="ppjSay"></span>'
      + '<div id="ppjList" style="margin-top:8px;max-height:180px;overflow:auto"></div>';
    doc.body.appendChild(box); PJ.box = box;
    const r = anchor.getBoundingClientRect(); box.style.left = Math.max(8, Math.min(innerWidth - 400, r.left)) + "px"; box.style.top = Math.min(innerHeight - 200, r.bottom + 4) + "px";
    const say = (t) => { box.querySelector("#ppjSay").textContent = t || ""; };
    let picker = null, pick = null;
    if (root.H3PicPick) picker = root.H3PicPick.mount(box.querySelector("#ppjPick"), { title: "The picture to project", onPick: (it) => { pick = it; say("🖼 " + it.name); } });
    else box.querySelector("#ppjPick").textContent = "the picture picker did not load (pppicpick.js)";
    void picker;
    box.querySelector("#ppjX").onclick = close;
    const list = () => {
      const L = (root.PPArch.of(S.M).proj || []), el = box.querySelector("#ppjList");
      el.innerHTML = L.length ? "<b>On this model</b>" : '<span style="opacity:.7">no pictures projected yet</span>';
      L.forEach((p) => {
        const row = doc.createElement("div"); row.className = "ppj-row"; row.dataset.id = p.id; row.style.cssText = "display:flex;gap:4px;align-items:center;margin-top:3px";
        row.innerHTML = '<input type="checkbox" title="Shown (and exported)"' + (p.on !== false ? " checked" : "") + '><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(p.name) + " - " + p.parts.length + ' part(s)">' + esc(p.name) + '</span><button type="button" class="ghost" data-a="view" title="Look from where it was thrown">👁</button><button type="button" class="ghost" data-a="del" title="Take it off the model">🗑</button>';
        row.querySelector("input").onchange = (e) => edit(P, (A) => { const x = (A.proj || []).find((q) => q.id === p.id); if (x) x.on = e.target.checked; }, "projection shown");
        row.querySelector('[data-a="view"]').onclick = () => { if (p.view && S.V) { if (P.leavePlan) P.leavePlan(); S.V.restore(p.view); } };
        row.querySelector('[data-a="del"]').onclick = () => { edit(P, (A) => { A.proj = (A.proj || []).filter((q) => q.id !== p.id); }, "projection removed"); list(); };
        el.appendChild(row);
      });
    };
    list();
    const act = (id, busy, fn) => { const b = box.querySelector(id); b.onclick = async () => { b.disabled = true; say(busy); try { await new Promise((ok) => setTimeout(ok, 30)); await fn(); } catch (e) { say("⚠ " + (e.message || e)); } b.disabled = false; }; };
    act("#ppjPaint", "🎨 …", async () => { const r = await paintView(P, box.querySelector("#ppjSize").value); close(); P.msg("🎨 " + r.name + " is open in the image editor (" + r.w + " × " + r.h + "): paint on the layers under the guide, then File ▸ 📏 Put the Paint on the Model"); test("pp_paint", String(r.parts)); });
    act("#ppjTake", "⬇ …", async () => { const r = await takePaint(P); say("🎨 " + (r.again ? "put on again" : "on " + r.parts + " solid" + (r.parts > 1 ? "s" : ""))); P.msg("🎨 " + r.name + (r.again ? " - the new paint is on" : " is on the model") + "; ⤓ Export .glb carries it"); test("pp_painted", r.again ? "again" : "1"); list(); });
    box.querySelector("#ppjGo").onclick = async () => {
      const only = box.querySelector("#ppjPicked").checked;
      say("📽 …");
      try { const r = await project(P, pick, only); say("📽 on " + r.parts + " part(s)"); P.msg("📽 " + (pick && pick.name) + " projected onto " + r.parts + " part(s) - ⤓ Export .glb carries it"); list(); }
      catch (e) { say("⚠ " + (e.message || e)); }
    };
  }
  root.PPProject = Object.assign({}, pure, { paint, forGlb, bytesOf, camOf, seen, pickedKeys, project, paintView, takePaint, edit, pop, close, state: () => PJ });
  if (typeof module !== "undefined" && module.exports) module.exports = root.PPProject;
})(typeof window !== "undefined" ? window : globalThis);
