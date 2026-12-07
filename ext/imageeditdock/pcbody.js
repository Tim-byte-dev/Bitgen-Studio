/* pcbody.js — PARAMETRIC 3D BODIES in the image editor (2.471.0), window.PCBody.
 *
 * Tim (verbatim): "can we add fusion 360 style extrude, revolve, fillet, split to create new bodies 3d layers and make it
 * parametric like fusion 360?" (the engine: Settings ▸ 3D - OpenCascade in the page or Blender, static/body3d.js).
 *
 *   A BODY LAYER is a smart object whose picture is the body drawn from its features: L.smart.body = {params, features,
 *   view, look, k, anchor, snap} (static/body3d.js) - so moving, scaling, rotating, filters and masks all work, and the
 *   body is drawn again (from the cached mesh) when its view / look changes, or built again when a feature, a parameter
 *   or a sketch it uses changes. Each edit = one undo step; a sketch edited later rebuilds its bodies by itself.
 *   The CAD toolbar's SOLID tab (and Layer ▸ 3D Body):
 *     CREATE   Extrude (a sketch's closed profiles: distance, one side / symmetric / two sides, New Body / Join / Cut /
 *              Intersect into a body), Revolve (round the sketch's X / Y axis or one of its lines, an angle)
 *     MODIFY   Fillet, Chamfer (edges: all / top / bottom / vertical / horizontal), Shell (open at the top / bottom),
 *              Split Body (a plane: one side stays, the other side becomes a NEW BODY LAYER), Change Parameters (ƒx)
 *     VIEW     Home (iso) / Front / Top / Right / Left / Back, 🖐 Orbit (drag the body round)
 *     EXPORT   STL, glTF (.glb), STEP (OpenCascade), → Timeline (a 3D layer there)
 *   The 🧊 Body tab (Properties): the FEATURES in order - ☑ on / off (suppress), double-click / ✎ = edit, ✕ delete,
 *   ↑ ↓ reorder; errors in red; the parameters; the view (turn / tilt / roll) and the look (colour, metal, rough, edges).
 *   2.494.0 (Tim: "add orbit and pan viewport like fusion 360 does / select shape to extrude, revolve like fusion 360 does"):
 *     the VIEWPORT - Shift + middle-drag = orbit the picked body, middle-drag = pan, the wheel = zoom (as before); the
 *     VIEW CUBE (top right while a body is picked): click a face = that view, a corner = the view from that corner, drag
 *     it = orbit; under it Home · Orbit · Pan · Fit. PICK THE PROFILE: Extrude / Revolve on a sketch with more than one
 *     closed region -> click the regions on the canvas (they light up; again = off), Enter / ✓ = the settings; regions
 *     already picked with Sketch Select (their lines) are taken as they are.
 *   3.130.0 (Tim: "the 3d layer will be a group of bodies" - in the image editor, not the CAD Solid tab): a 3D LAYER =
 *     L.smart.scene3d = {view, k, anchor, active, bodies: [{id, name, params, features, look, pos: [x, y, z], hidden}]} -
 *     ONE three.js scene (one camera, one view; the bodies hide each other; the background see-through, layers under it
 *     show). A click on a body picks it (its outline dashed orange); the 🧊 3D Bodies tab: Bodies (show / hide, rename,
 *     ⇱ out to a 3D layer of its own, ✕), Place X / Y / Z + ✥ Move (drag it flat to the screen), the picked body's
 *     features and look, the layer's view; STL / glTF of the body or the whole layer; → Timeline sends the whole layer.
 *     Layer ▸ 🧊 Group into a 3D Layer: picked body layers / 3D layers -> one (each body stays where it was). Shape bodies
 *     (pcbodyshape.js) go into a new 3D layer or one there is. Older one-body layers (L.smart.body) work as before.
 *   3.131.0: a body TURNS on its own (rot [x, y, z] round piv = its middle, set once): Turn X / Y / Z, ⟳ Turn (drag);
 *     ⊕ Combine (Fusion's): the target takes other bodies of the layer - Join / Cut / Intersect, Keep the tools - as
 *     "combine" features (body3d: the tool's own job + the steps into the target's space, built by OpenCascade).
 * Pure (Node: scripts/test-pcbody.js, test-ie313000.js, test-ie313100.js): itemXf, eulerOf, turnOnScreen, combineSteps, applySteps; rotM(view), projBox(mesh, view, k, pad), projBoxItems(items, …),
 *   reanchor(quad, w0, h0, a0, w1, h1, a1), VIEWS, featureLabel(f), CUBE_FACES, cubeFaces(view, size), cornerView(sx, sy, sz),
 *   toScreen / toModel (screen <-> model), quadFwd / quadInv (picture <-> canvas), pickAt (the body under a point),
 *   sceneOf / membersOf / activeOf.
 */
(function (root) {
  "use strict";
  const VIEWS = { home: { yaw: -35, pitch: 25, roll: 0 }, front: { yaw: 0, pitch: 0, roll: 0 }, back: { yaw: 180, pitch: 0, roll: 0 }, top: { yaw: 0, pitch: 90, roll: 0 },
    bottom: { yaw: 0, pitch: -90, roll: 0 }, right: { yaw: -90, pitch: 0, roll: 0 }, left: { yaw: 90, pitch: 0, roll: 0 } };
  /** three.js Euler "XYZ" (pitch about X, yaw about Y, roll about Z) as a 3 x 3 matrix (rows) */
  function rotM(v) {
    const r = (d) => ((d || 0) * Math.PI) / 180, a = r(v.pitch), b = r(v.yaw), c = r(v.roll);
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    return [[cb * cc, -cb * sc, sb], [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb], [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb]];
  }
  /** 3.131.0: a body's place in its 3D layer: turned by rot ([x, y, z] degrees, the view's XYZ order) round piv, moved by pos
   *  3.245.0: + scl (a uniform scale round piv, before the turn) - the image editor's 3D gizmo / top bar */
  const sclOf = (it) => { const s = +(it && it.scl); return s > 0 && isFinite(s) ? s : 1; };
  function itemXf(it) {
    const P = (it && it.pos) || [0, 0, 0], C = (it && it.piv) || [0, 0, 0], r = it && it.rot, px = +P[0] || 0, py = +P[1] || 0, pz = +P[2] || 0, k = sclOf(it);
    const cx = +C[0] || 0, cy = +C[1] || 0, cz = +C[2] || 0;
    if (!(r && (+r[0] || +r[1] || +r[2]))) return k === 1 ? (a, b, c) => [a + px, b + py, c + pz] : (a, b, c) => [(a - cx) * k + cx + px, (b - cy) * k + cy + py, (c - cz) * k + cz + pz];
    const M = rotM({ pitch: r[0], yaw: r[1], roll: r[2] });
    return (a, b, c) => { const x = (a - cx) * k, y = (b - cy) * k, z = (c - cz) * k; return [M[0][0] * x + M[0][1] * y + M[0][2] * z + cx + px, M[1][0] * x + M[1][1] * y + M[1][2] * z + cy + py, M[2][0] * x + M[2][1] * y + M[2][2] * z + cz + pz]; };
  }
  const mmul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const mT = (A) => [0, 1, 2].map((i) => [A[0][i], A[1][i], A[2][i]]);
  /** a rotation matrix -> [x, y, z] degrees (rotM's order: M = Rx Ry Rz) */
  function eulerOf(M) {
    const r = (v) => Math.round((v * 180) / Math.PI * 1000) / 1000, sb = Math.max(-1, Math.min(1, M[0][2]));
    if (Math.abs(sb) < 0.999999) return [r(Math.atan2(-M[1][2], M[2][2])), r(Math.asin(sb)), r(Math.atan2(-M[0][1], M[0][0]))];
    return [r(Math.atan2(M[2][1], M[1][1])), r(Math.asin(sb)), 0];                     // gimbal lock: all the turn on X
  }
  /** turn a body by (ax, ay) degrees round the SCREEN's right / up axes (a drag on the canvas) -> its new rot */
  function turnOnScreen(view, rot, ax, ay) {
    const V = rotM(view), d = (v) => (v * Math.PI) / 180, a = d(ax), b = d(ay);
    const Rx = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], Ry = [[Math.cos(b), 0, Math.sin(b)], [0, 1, 0], [-Math.sin(b), 0, Math.cos(b)]];
    const M0 = rotM({ pitch: (rot || [])[0], yaw: (rot || [])[1], roll: (rot || [])[2] });
    return eulerOf(mmul(mT(V), mmul(mmul(Ry, Rx), mmul(V, M0))));
  }
  /** 3.131.0: Combine - the steps that move body S (pos / rot / piv) into body T's own model space (body3d "combine" steps) */
  function combineSteps(T, S) {
    const z = [0, 0, 0], v = (a) => (a || z).map((x) => +x || 0), pT = v(T.pos), rT = v(T.rot), cT = v(T.piv), pS = v(S.pos), rS = v(S.rot), cS = v(S.piv), out = [];
    out.push(["t", cS.map((x) => -x)]);
    const kS = sclOf(S), kT = sclOf(T);                                          // 3.245.0: the scales (round each pivot)
    if (kS !== 1) out.push(["s", kS]);
    if (rS[2]) out.push(["r", "z", rS[2]]); if (rS[1]) out.push(["r", "y", rS[1]]); if (rS[0]) out.push(["r", "x", rS[0]]);
    out.push(["t", [0, 1, 2].map((i) => pS[i] + cS[i] - pT[i] - cT[i])]);
    if (rT[0]) out.push(["r", "x", -rT[0]]); if (rT[1]) out.push(["r", "y", -rT[1]]); if (rT[2]) out.push(["r", "z", -rT[2]]);
    if (kT !== 1) out.push(["s", 1 / kT]);
    out.push(["t", cT]);
    return out.filter((st) => st[0] !== "t" || st[1].some((x) => Math.abs(x) > 1e-12));
  }
  /** apply combine steps to a point (for tests / previews) */
  function applySteps(steps, p) {
    let q = p.slice();
    for (const st of steps) {
      if (st[0] === "t") q = [q[0] + st[1][0], q[1] + st[1][1], q[2] + st[1][2]];
      else if (st[0] === "s") q = q.map((v) => v * (+st[1] || 1));      // 3.141.0: a scale (a shape put on a face)
      else { const M = rotM(st[1] === "x" ? { pitch: st[2] } : st[1] === "y" ? { yaw: st[2] } : { roll: st[2] }); q = [0, 1, 2].map((i) => M[i][0] * q[0] + M[i][1] * q[1] + M[i][2] * q[2]); }
    }
    return q;
  }
  /** the body's picture box when drawn with `view` at k px per unit: {w, h, ox, oy} (ox / oy = the model origin) */
  function projBox(m, view, k, pad) { return projBoxItems([{ mesh: m }], view, k, pad); }
  /** 3.130.0: the same for a 3D LAYER - several bodies, each at its place: items = [{mesh, pos: [x, y, z]}] */
  function projBoxItems(items, view, k, pad) {
    const R = rotM(view); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const it of items) {
      if (!it || !it.mesh) continue; const V = it.mesh.vertices, xf = itemXf(it);
      for (let i = 0; i < V.length; i += 3) {
        const [a, b, c] = xf(V[i], V[i + 1], V[i + 2]);
        const x = R[0][0] * a + R[0][1] * b + R[0][2] * c, y = R[1][0] * a + R[1][1] * b + R[1][2] * c;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (!Number.isFinite(x0)) { x0 = y0 = -1; x1 = y1 = 1; }
    const p = pad == null ? 6 : pad;
    return { w: Math.max(2, Math.ceil((x1 - x0) * k + 2 * p)), h: Math.max(2, Math.ceil((y1 - y0) * k + 2 * p)), ox: -x0 * k + p, oy: y1 * k + p };
  }
  /** the smart object's quad after its picture changed size: the model origin stays where it is on the canvas, the
   *  same scale and turn (a parallelogram); a perspective quad is kept as it is */
  function reanchor(q, w0, h0, a0, w1, h1, a1) {
    const isPar = Math.abs((q[1][0] - q[0][0]) - (q[2][0] - q[3][0])) < 0.01 && Math.abs((q[1][1] - q[0][1]) - (q[2][1] - q[3][1])) < 0.01;
    if (!isPar) return q;
    const u = [(q[1][0] - q[0][0]) / w0, (q[1][1] - q[0][1]) / w0], v = [(q[3][0] - q[0][0]) / h0, (q[3][1] - q[0][1]) / h0];
    const O = [q[0][0] + u[0] * a0[0] + v[0] * a0[1], q[0][1] + u[1] * a0[0] + v[1] * a0[1]];
    const T = [O[0] - u[0] * a1[0] - v[0] * a1[1], O[1] - u[1] * a1[0] - v[1] * a1[1]];
    return [T, [T[0] + u[0] * w1, T[1] + u[1] * w1], [T[0] + u[0] * w1 + v[0] * h1, T[1] + u[1] * w1 + v[1] * h1], [T[0] + v[0] * h1, T[1] + v[1] * h1]];
  }
  const ICON = { extrude: "⬆", revolve: "↻", fillet: "◜", chamfer: "◺", split: "⫽", shell: "▢" };
  function featureLabel(f) {
    const m = f.mode && f.mode !== "join" ? " · " + { new: "New Body", cut: "Cut", intersect: "Intersect" }[f.mode] : "";
    if (f.type === "extrude") return `${ICON.extrude} ${f.name} - ${f.dist}${f.dir === "sym" ? " ⇕" : f.dir === "two" ? " / " + f.dist2 : ""}${m}`;
    if (f.type === "revolve") return `${ICON.revolve} ${f.name} - ${f.angle}° round ${f.axis === "x" || f.axis === "y" ? f.axis.toUpperCase() : "a line"}${m}`;
    if (f.type === "fillet") return `${ICON.fillet} ${f.name} - r ${f.radius} (${f.edges})`;
    if (f.type === "chamfer") return `${ICON.chamfer} ${f.name} - ${f.dist} (${f.edges})`;
    if (f.type === "split") return `${ICON.split} ${f.name} - ${f.plane} at ${f.offset} (${f.keep === "neg" ? "the − side" : "the + side"})`;
    if (f.type === "shell") return `${ICON.shell} ${f.name} - ${f.thick} (open ${f.face})`;
    if (f.type === "loft") return `◇ ${f.name} - ${(f.sketches || []).length} profiles${f.ruled ? " (ruled)" : ""}${m}`;
    if (f.type === "sweep") return `〰 ${f.name} - along a path${m}`;
    if (f.type === "combine") return `⊕ ${f.name} - ${{ join: "Join", cut: "Cut", intersect: "Intersect" }[f.mode] || "Join"} ${(f.tool && f.tool.name) || "a body"}`;
    // 3.139.0: a picked face / edge / vertex extruded (pcbodyshape.js's 3D bar)
    const DW = { out: "out", x: "+X", y: "+Y", z: "+Z", "-x": "−X", "-y": "−Y", "-z": "−Z" };
    if (f.type === "pushface") return `⬆ ${f.name} - the face ${String(f.dist).trim().startsWith("-") ? "pushed in" : "pulled out"} ${String(f.dist).replace(/^-/, "")}`;
    if (f.type === "edgeface") return `▱ ${f.name} - a new face from an edge, ${f.dist} ${DW[f.dir] || "out"}`;
    if (f.type === "vertline") return `╱ ${f.name} - a new edge from a vertex, ${f.dist} ${DW[f.dir] || "out"}`;
    return f.name;
  }
  /** 2.494.0: the view cube's faces (the VIEWS names) - outward normal + the face's two edge directions */
  const CUBE_FACES = [["front", [0, 0, 1], [1, 0, 0], [0, 1, 0]], ["back", [0, 0, -1], [-1, 0, 0], [0, 1, 0]], ["right", [1, 0, 0], [0, 0, -1], [0, 1, 0]],
    ["left", [-1, 0, 0], [0, 0, 1], [0, 1, 0]], ["top", [0, 1, 0], [1, 0, 0], [0, 0, -1]], ["bottom", [0, -1, 0], [1, 0, 0], [0, 0, 1]]];
  /** the faces turned toward the viewer, back to front: [{name, pts: [[x, y] x 4], z}] (y down, centre at size / 2) */
  function cubeFaces(view, size) {
    const R = rotM(view), h = size / 2, sc = size * 0.27;
    const tr = (p) => [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]];
    const out = [];
    for (const [name, n, u, v] of CUBE_FACES) {
      const nz = tr(n)[2]; if (nz <= 1e-6) continue;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = tr([n[0] + a * u[0] + b * v[0], n[1] + a * u[1] + b * v[1], n[2] + a * u[2] + b * v[2]]); return [h + q[0] * sc, h - q[1] * sc]; });
      out.push({ name, pts, z: nz });
    }
    return out.sort((a, b) => a.z - b.z);
  }
  /** the view looking at the cube from a corner (sx, sy, sz = +-1: right / top / front) -> {yaw, pitch, roll} */
  function cornerView(sx, sy, sz) {
    const yaw = Math.round(Math.atan2(-sx, sz) * 180 / Math.PI), pitch = Math.round(Math.atan2(sy, Math.SQRT2) * 180 / Math.PI);
    return { yaw: sz < 0 && sx === 0 ? 180 : yaw, pitch, roll: 0 };
  }
  /* 3.130.0: A 3D LAYER = a group of bodies (L.smart.scene3d = {view, k, anchor, active, bodies: [{id, name, params, features,
   * look, pos: [x, y, z], hidden, snap, built}]}) drawn as ONE scene. Screen units: x right, y up (the picture's y is down). */
  /** a model point -> the screen: [x, y, z] (z toward the viewer) */
  function toScreen(view, p) { const R = rotM(view); return [0, 1, 2].map((r) => R[r][0] * p[0] + R[r][1] * p[1] + R[r][2] * p[2]); }
  /** a move on the screen (units, x right, y up) -> the model move that makes it, flat to the screen (R is a rotation: R^-1 = R^T) */
  function toModel(view, dx, dy) { const R = rotM(view); return [0, 1, 2].map((c) => R[0][c] * dx + R[1][c] * dy); }
  /** the picture point under a canvas point (a parallelogram quad of a w x h picture), and back */
  function quadInv(q, w, h, pt) {
    const u = [(q[1][0] - q[0][0]) / w, (q[1][1] - q[0][1]) / w], v = [(q[3][0] - q[0][0]) / h, (q[3][1] - q[0][1]) / h];
    const det = u[0] * v[1] - u[1] * v[0]; if (Math.abs(det) < 1e-12) return [0, 0];
    const dx = pt[0] - q[0][0], dy = pt[1] - q[0][1];
    return [(dx * v[1] - dy * v[0]) / det, (u[0] * dy - u[1] * dx) / det];
  }
  function quadFwd(q, w, h, p) {
    const u = [(q[1][0] - q[0][0]) / w, (q[1][1] - q[0][1]) / w], v = [(q[3][0] - q[0][0]) / h, (q[3][1] - q[0][1]) / h];
    return [q[0][0] + u[0] * p[0] + v[0] * p[1], q[0][1] + u[1] * p[0] + v[1] * p[1]];
  }
  /** which body is under picture point (x, y): items = [{mesh, pos, hidden}] drawn with view / k / anchor -> its index, -1 = none
   *  (each triangle projected; the nearest one under the point wins - the bodies hide each other as on the screen) */
  function pickAt(items, view, k, anchor, x, y) {
    const R = rotM(view), sx = (x - anchor[0]) / k, sy = (anchor[1] - y) / k; let best = -1, bz = -Infinity;
    items.forEach((it, idx) => {
      if (!it || !it.mesh || it.hidden) return; const V = it.mesh.vertices, T = it.mesh.triangles, xf = itemXf(it);
      const pr = (i) => { const [a, b, c] = xf(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); return [R[0][0] * a + R[0][1] * b + R[0][2] * c, R[1][0] * a + R[1][1] * b + R[1][2] * c, R[2][0] * a + R[2][1] * b + R[2][2] * c]; };
      for (let t = 0; t < T.length; t += 3) {
        const A = pr(T[t]), B = pr(T[t + 1]), C = pr(T[t + 2]);
        const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(d) < 1e-12) continue;
        const l1 = ((B[1] - C[1]) * (sx - C[0]) + (C[0] - B[0]) * (sy - C[1])) / d, l2 = ((C[1] - A[1]) * (sx - C[0]) + (A[0] - C[0]) * (sy - C[1])) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const z = l1 * A[2] + l2 * B[2] + l3 * C[2]; if (z > bz) { bz = z; best = idx; }
      }
    });
    return best;
  }
  /** the scene settings (view, k, anchor) and its bodies: a 3D layer, or an older one-body layer (the body is both) */
  const sceneOf = (sm) => (sm && (sm.scene3d || sm.body)) || null;
  const membersOf = (X) => (X ? (X.bodies ? X.bodies : [X]) : []);
  const activeOf = (X) => (X && X.bodies ? X.bodies.find((b) => b.id === X.active) || X.bodies[0] || null : X || null);
  const pure = { VIEWS, rotM, projBox, projBoxItems, reanchor, featureLabel, ICON, CUBE_FACES, cubeFaces, cornerView, toScreen, toModel, quadInv, quadFwd, pickAt, sceneOf, membersOf, activeOf, itemXf, sclOf, eulerOf, turnOnScreen, combineSteps, applySteps };

  function install(E) {
    const { S, doc, say, store, kx } = E, SM = root.PCSmart, XM = root.PCMesh, BD = () => root.Body3D, K = () => root.PCSketch;
    if (!SM || !XM || !E.stage) return;
    const $ = (id) => doc.getElementById(id);
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const isBody = (L) => !!(L && L.type === "smart" && L.smart && (L.smart.body || L.smart.scene3d));
    const isScene = (L) => !!(L && L.type === "smart" && L.smart && L.smart.scene3d);   // 3.130.0: a 3D layer (a group of bodies)
    const fieldOf = (L) => (L.smart.scene3d ? "scene3d" : "body");
    const scOf = (L) => L.smart[fieldOf(L)];                     // the view / k / anchor holder
    const act = (L) => activeOf(scOf(L));                        // the picked body (an older layer: its one body)
    const curBody = () => { const L = S.w ? E.layer() : null; return isBody(L) ? L : null; };
    const sketches = () => S.layers.filter((L) => L.type === "sketch" && L.sketch);
    const bodies = () => S.layers.filter(isBody);
    const scenes = () => S.layers.filter(isScene);
    const byId = (id) => S.layers.find((L) => String(L.id) === String(id)) || null;
    const meshes = new Map();                 // layer id + "/" + body id -> {key, mesh, errors, warnings}
    const mk = (L, b) => L.id + "/" + ((b && b.id) || "");
    let pending = 0;                                  // new bodies being built
    const busy = new Set(), failed = new Map();     // layer id -> the key that would not build (not tried again until it changes)
    let lastErr = "";
    const clone = (o) => JSON.parse(JSON.stringify(o));
    let bseq = 0;
    const bid = () => "b" + Date.now().toString(36) + (++bseq).toString(36);
    /** a sketch for a feature: the live sketch layer, else the copy kept when the body was last built */
    const sketchFor = (body) => (id) => { const L = byId(id); if (L && L.type === "sketch" && L.sketch) return L.sketch;
      if (L && ((L.type === "shape" && L.shape) || (L.type === "text" && L.text)) && E.bodyShape) { const s = E.bodyShape.sketchOf(L); if (s) return s; }   // 3.147.0: + a text layer (editable 3D text)   // 3.129.0: a vector shape as the profile (pcbodyshape.js)
      return body.snap && body.snap[id] ? body.snap[id] : null; };
    /** 3.132.0: every sketch / shape layer a feature uses (a loft's profiles, a sweep's path) */
    const idsOf = (f) => [f.sketch].concat(f.sketches || [], f.path != null ? [f.path] : []).filter((x) => x != null);
    const sketchKey = (body) => JSON.stringify((body.features || []).filter((f) => idsOf(f).length || (f.type === "combine" && f.tool)).map((f) => { if (f.type === "combine") return sketchKey(f.tool);   // 3.131.0: a combined body follows its shapes too
      return idsOf(f).map((id) => { const s = sketchFor(body)(id); return s ? (s.shapeProfiles ? [s.shapeProfiles, s.shapeAxes, s.shapePath || null, s.box ? [s.box.x, s.box.y, s.box.w, s.box.h] : null] : [s.pts, s.ents, s.origin]) : null; }); }));
    const keyOf = (body) => JSON.stringify([body.params, body.features]) + sketchKey(body);
    let TT = null;                                                     // three.js once loaded (3.145.0: the AI's clean picture is drawn at once)
    async function three() { if (!root.H3M3D || !root.H3M3D.load) throw new Error("the 3D renderer (static/m3d.js) is not loaded"); TT = await root.H3M3D.load(); return TT; }
    /** the scene with body b2 put in (by its id; a new id = added); an older one-body layer: b2 is the scene */
    function withMember(L, b2) {
      if (!isScene(L)) return b2;
      const X = clone(L.smart.scene3d), i = X.bodies.findIndex((x) => x.id === b2.id);
      if (i < 0) X.bodies.push(b2); else X.bodies[i] = b2;
      return X;
    }

    /** plan + build (the engine chosen in Settings ▸ 3D) -> {mesh, errors, warnings} */
    async function buildBody(body) {
      const B = BD(); if (!B) throw new Error("static/body3d.js is not loaded");
      const pl = B.plan(body, sketchFor(body), K());
      if (!pl.job.ops.length) { const e = new Error(pl.errors.length ? pl.errors.map((x) => x.msg).join("; ") : "no features"); e.errors = pl.errors; throw e; }
      const mesh = await B.build(pl.job);
      return { mesh, errors: pl.errors, warnings: mesh.warnings || [] };
    }
    /** every body of scene X built (from the cache when its key is the same) -> Map(body -> {key, mesh, errors, warnings}) */
    async function buildAll(L, X, force) {
      const out = new Map();
      for (const b of membersOf(X)) {
        const key = keyOf(b), c = meshes.get(mk(L, b));
        if (c && c.key === key && !force) { out.set(b, c); continue; }
        const r = await buildBody(b); out.set(b, { key, mesh: r.mesh, errors: r.errors, warnings: r.warnings });
      }
      return out;
    }
    const itemsOf = (X, built) => membersOf(X).map((b) => { const r = built.get(b), lk = b.look || {}; return { body: b, mesh: r ? r.mesh : null, pos: b.pos || [0, 0, 0], rot: b.rot, piv: b.piv, scl: b.scl, hidden: !!b.hidden,
      color: lk.color, metal: lk.metal, rough: lk.rough, edges: lk.edges !== false, edgeColor: lk.edgeColor, edgeLines: r && r.mesh ? r.mesh.edgeLines : null }; });
    /** the scene's picture (all its shown bodies in one three.js scene) -> {canvas, w, h, anchor} */
    async function pictureOf(X, built) {
      const T = await three(), B = BD(), k = X.k || 2, items = itemsOf(X, built).filter((it) => it.mesh && !it.hidden);
      const box = projBoxItems(items.length ? items : [], X.view, k, 6);
      const cv = B.render(T, null, { w: box.w, h: box.h, view: X.view, place: { x: box.ox, y: box.oy, scale: k }, items });
      const c = doc.createElement("canvas"); c.width = box.w; c.height = box.h; c.getContext("2d").drawImage(cv, 0, 0);
      return { canvas: c, w: box.w, h: box.h, anchor: [box.ox, box.oy] };
    }
    /* 3.145.0 (Tim: "when editing a 3d layer with prompt, it shows the black outlines and doesn't look realistic"): what the
       AI sees of a 3D layer (✨ Edit / compose / a ControlNet's picture - imageedit.js flatten(true) / layerPicture) = the
       bodies drawn again with NO outlines, filmic tone mapping and a softer studio light (Body3D.render o.real), put
       through the layer's own transform; the screen keeps its edges. Cached per layer version. null = the layer as it is. */
    const aiCache = new WeakMap();
    function cleanCanvas(L) {
      if (!isBody(L) || !TT || !SM.drawSource || !L.canvas) return null;
      const X = scOf(L), sm = L.smart; if (!X || !sm || !sm.t) return null;
      const key = [L.ver || 0, JSON.stringify(sm.t), sm.w, sm.h, L.canvas.width, L.canvas.height].join("|"), c0 = aiCache.get(L); if (c0 && c0.key === key) return c0.canvas;
      const built = new Map(); for (const b of membersOf(X)) { const m = meshes.get(mk(L, b)); if (!m || m.key !== keyOf(b) || !m.mesh) return null; built.set(b, m); }
      const items = itemsOf(X, built).filter((it) => it.mesh && !it.hidden); if (!items.length) return null;
      const k = X.k || 2, box = projBoxItems(items, X.view, k, 6);
      const cv = BD().render(TT, null, { w: box.w, h: box.h, view: X.view, place: { x: box.ox, y: box.oy, scale: k }, items, real: true });
      const pic = doc.createElement("canvas"); pic.width = box.w; pic.height = box.h; pic.getContext("2d").drawImage(cv, 0, 0);
      const quad = sm.t.warp ? sm.t.quad : reanchor(sm.t.quad, sm.w, sm.h, X.anchor || [sm.w / 2, sm.h / 2], box.w, box.h, [box.ox, box.oy]);
      const out = doc.createElement("canvas"); out.width = L.canvas.width; out.height = L.canvas.height;
      SM.drawSource(out.getContext("2d"), pic, Object.assign({}, sm.t, { quad }));
      aiCache.set(L, { key, canvas: out }); return out;
    }
    E.aiSrcFor = (L) => { try { return cleanCanvas(L); } catch (e) { return null; } };
    /** the body's picture (from its mesh) -> {canvas, w, h, anchor} (one body on its own) */
    async function picture(body, mesh) { const m = new Map([[body, { mesh }]]); return pictureOf(body, m); }
    function keepSnaps(body) { const old = body.snap || {}; body.snap = {}; for (const f of body.features || []) for (const id of idsOf(f)) { const s = sketchFor(Object.assign({}, body, { snap: old }))(id); if (s) body.snap[id] = clone(s); } }
    /** put a new picture on the layer (inside a struct op or not); X = the new scene (an older layer: the body) */
    function applyPic(L, X, pic) {
      const sm = L.smart, X0 = sceneOf(sm), a0 = (X0 && X0.anchor) || [sm.w / 2, sm.h / 2];
      const id = SM.addSource(pic.canvas, null);
      if (sm.t && sm.t.quad && !sm.t.warp) sm.t.quad = reanchor(sm.t.quad, sm.w, sm.h, a0, pic.w, pic.h, pic.anchor);
      sm.src = id; sm.w = pic.w; sm.h = pic.h;
      X.anchor = pic.anchor; sm[fieldOf(L)] = X;
      SM.render(L); L.ver = (L.ver || 0) + 1;
    }
    const engineOf = (built) => { for (const r of built.values()) if (r.mesh) return r.mesh.engine === "blender" ? "Blender" : "OpenCascade"; return "OpenCascade"; };
    const msOf = (built) => { let t = 0; for (const r of built.values()) t += (r.mesh && r.mesh.ms) || 0; return t; };
    const msgsOf = (built) => { const a = []; for (const r of built.values()) a.push(...(r.errors || []), ...(r.warnings || [])); return a.map((x) => x.msg).join("; "); };
    /** change a 3D layer / a body: the new scene built (only the bodies that changed), then one undo step */
    async function commitScene(L, X, label) {
      if (busy.has(L.id)) return say("3D: still building - one moment");
      busy.add(L.id); paintTab("building…");
      try {
        const built = await buildAll(L, X), pic = await pictureOf(X, built);
        for (const b of membersOf(X)) { keepSnaps(b); b.built = keyOf(b); meshes.set(mk(L, b), Object.assign({}, built.get(b), { key: keyOf(b) })); }
        E.structOp(label, () => applyPic(L, X, pic));
        E.refresh(); E.renderLayersPanel(); pushSoon(L);
        lastErr = msgsOf(built);
        say(`${label}: ${engineOf(built)} - ${Math.round(msOf(built))} ms${lastErr ? " · " + lastErr : ""}`);
        return true;
      } catch (e) { lastErr = e.message; say("3D body: " + e.message); return false; }
      finally { busy.delete(L.id); paintTab(); }
    }
    /** change a body (b2 = the changed copy of one of the layer's bodies) */
    function commit(L, b2, label) { liveEnd(L, true); return commitScene(L, withMember(L, b2), label); }
    /* 3.144.0 (Tim: "drag faces and edges with the arrow in realtime to show exactly where it is"): a LIVE preview while a
       handle is dragged - the 3D layer shows body b2 built (OpenCascade, no undo step; one build at a time, the newest b2
       next), its picture through ONE reused source; liveEnd(L) puts the layer back as it was (quiet = no redraw - a commit
       follows at once and draws it). Its mesh stays cached, so the commit after the drag does not build it again. */
    const live = new Map();                                            // L.id -> {orig, next, run, src, mesh0}
    function livePreview(L, b2) {
      if (!isScene(L)) return Promise.resolve(false);
      let st = live.get(L.id);
      if (!st) { const sm = L.smart; st = { orig: { src: sm.src, w: sm.w, h: sm.h, quad: clone(sm.t.quad), X: sm.scene3d }, next: null, run: null, src: null, mesh0: new Map() }; live.set(L.id, st); }
      st.next = clone(b2); if (st.run) return st.run;
      st.run = (async () => {
        try {
          while (st.next && live.get(L.id) === st) {
            const b = st.next; st.next = null;
            const X = clone(st.orig.X), i = X.bodies.findIndex((x) => x.id === b.id); if (i < 0) return false; X.bodies[i] = b;
            const built = await buildAll(L, X); if (live.get(L.id) !== st) return false;
            const pic = await pictureOf(X, built); if (live.get(L.id) !== st) return false;
            const k = mk(L, b); if (!st.mesh0.has(k)) st.mesh0.set(k, meshes.get(k)); meshes.set(k, Object.assign({}, built.get(b), { key: keyOf(b) }));
            const sm = L.smart, a0 = (st.orig.X && st.orig.X.anchor) || [st.orig.w / 2, st.orig.h / 2];
            if (!st.src || !SM.setSource || !SM.setSource(st.src, pic.canvas)) st.src = SM.addSource(pic.canvas, null);
            if (!(sm.t && sm.t.warp)) sm.t.quad = reanchor(st.orig.quad, st.orig.w, st.orig.h, a0, pic.w, pic.h, pic.anchor);
            sm.src = st.src; sm.w = pic.w; sm.h = pic.h; X.anchor = pic.anchor; sm.scene3d = X;
            SM.render(L); L.ver = (L.ver || 0) + 1; E.refresh();
          }
          return true;
        } catch (e) { lastErr = e.message; say("3D: " + e.message); return false; }
        finally { st.run = null; }
      })();
      return st.run;
    }
    function liveEnd(L, quiet) {
      const st = L && live.get(L.id); if (!st) return false;
      live.delete(L.id);
      const sm = L.smart; Object.assign(sm, { src: st.orig.src, w: st.orig.w, h: st.orig.h }); sm.t.quad = st.orig.quad; sm.scene3d = st.orig.X;
      if (!quiet) for (const [k, m] of st.mesh0) { if (m) meshes.set(k, m); else meshes.delete(k); }   // given up: the body as it was, no rebuild
      SM.render(L); L.ver = (L.ver || 0) + 1; if (!quiet) E.refresh();
      return true;
    }
    /** a new body layer (above `after`) built from `body`; opts.scene = a 3D LAYER holding it (3.130.0) */
    async function newBodyLayer(body, name, at, after, opts) {
      if (!S.w) return say("open or make a picture first");
      const o = opts || {};
      pending++; paintTab("building…");
      try {
        let X = body;
        if (o.scene) {
          const b = Object.assign({}, body, { id: body.id || bid(), name: o.bodyName || body.name || "Body1", pos: body.pos || [0, 0, 0] });
          X = { v: 1, view: clone(body.view || VIEWS.home), k: body.k || 2, active: b.id, bodies: [b] };
          delete b.view; delete b.k; delete b.anchor;
        }
        const built = await buildAll({ id: "new" }, X, true), pic = await pictureOf(X, built);
        for (const b of membersOf(X)) { keepSnaps(b); b.built = keyOf(b); }
        X.anchor = pic.anchor;
        let L = null;
        const id = SM.addSource(pic.canvas, null), k = X.k || 2;
        E.structOp(o.scene ? "new 3D layer" : "new body", () => {
          L = E.makeLayer(name, S.w, S.h, "smart");
          const x = at[0] - pic.anchor[0] / k, y = at[1] - pic.anchor[1] / k;
          L.smart = { src: id, w: pic.w, h: pic.h, t: { quad: XM.rectQuad(x, y, pic.w / k, pic.h / k), warp: null }, filters: [] };
          L.smart[o.scene ? "scene3d" : "body"] = X;
          const i = after ? S.layers.indexOf(after) + 1 : S.layers.length; S.layers.splice(i, 0, L); S.active = S.layers.indexOf(L);
          SM.render(L);
        });
        for (const b of membersOf(X)) meshes.set(mk(L, b), Object.assign({}, built.get(b), { key: keyOf(b) }));
        E.refresh(); E.renderLayersPanel();
        lastErr = msgsOf(built);
        say(`${name}: ${o.scene ? "a 3D layer" : "a 3D body"} (${engineOf(built)}, ${Math.round(msOf(built))} ms)${lastErr ? " · " + lastErr : ""} - the 🧊 3D bar has its tools`);   // 3.244.0: no 🧊 3D Bodies tab
        if (S.tool !== "move" && E.setTool) E.setTool("move");             // the work moves on from the sketch (the body picked)
        return L;
      } catch (e) { lastErr = e.message; say("3D body: " + e.message); return null; }
      finally { pending--; }
    }
    /** 3.130.0: a new body INTO a 3D layer, its model origin at canvas point `at` (flat to the screen, at the scene's middle depth) */
    async function addBody(L, body, at, label) {
      if (!isScene(L)) return null;
      const X = clone(L.smart.scene3d), sm = L.smart, k = X.k || 2;
      const p = quadInv(sm.t.quad, sm.w, sm.h, at), a = X.anchor || [sm.w / 2, sm.h / 2];
      const pos = toModel(X.view, (p[0] - a[0]) / k, (a[1] - p[1]) / k).map((v) => Math.round(v * 100) / 100);
      const b = Object.assign({}, body, { id: bid(), pos }); if (!b.name) b.name = uniqueBodyName(X);
      delete b.view; delete b.k; delete b.anchor;
      X.bodies.push(b); X.active = b.id;
      const ok = await commitScene(L, X, label || "add a body to the 3D layer");
      if (ok) { const i = S.layers.indexOf(L); if (i >= 0 && i !== S.active) E.setActive(i); if (S.tool !== "move" && E.setTool) E.setTool("move"); }   /* 3.244.0: no 🧊 3D Bodies tab to show */   // the 3D layer picked, its new body too
      return ok ? b.id : null;
    }
    const uniqueBodyName = (X) => { let n = 1; while (X.bodies.some((b) => b.name === "Body" + n)) n++; return "Body" + n; };
    /** drawn again (the view / the look / the places), no rebuild unless a body changed; X = the new scene */
    async function redraw(L, X, label, quiet) {
      const ok = membersOf(X).every((b) => { const m = meshes.get(mk(L, b)); return m && m.key === keyOf(b); });
      if (!ok) return commitScene(L, X, label);
      const built = new Map(membersOf(X).map((b) => [b, meshes.get(mk(L, b))]));
      const pic = await pictureOf(X, built);
      if (quiet) { applyPic(L, X, pic); E.refresh(); return true; }
      E.structOp(label, () => applyPic(L, X, pic)); E.refresh(); pushSoon(L); return true;
    }
    /** a sketch changed (or an undo brought back another body): built again, quietly (no undo step - it follows) */
    let checkT = 0;
    function scheduleCheck() { root.clearTimeout(checkT); checkT = root.setTimeout(checkAll, 350); }
    async function checkAll() {
      for (const L of bodies()) {
        const X = scOf(L), need = membersOf(X).filter((b) => {
          const m = meshes.get(mk(L, b)), key = keyOf(b);
          if (m && m.key === key) return false;
          if (!m && b.built === key && !isScene(L)) return false;            // opened from a file: its picture is right
          return failed.get(mk(L, b)) !== key;
        });
        // a 3D layer opened from a file: its picture is right, but its bodies are built for picking / exports later
        if (!need.length) continue;
        if (isScene(L) && need.every((b) => !meshes.get(mk(L, b)) && b.built === keyOf(b))) {
          if (busy.has(L.id)) continue; busy.add(L.id);
          try { for (const b of need) { const r = await buildBody(b); meshes.set(mk(L, b), { key: keyOf(b), mesh: r.mesh, errors: r.errors, warnings: r.warnings }); } }
          catch (e) { for (const b of need) failed.set(mk(L, b), keyOf(b)); }
          finally { busy.delete(L.id); }
          continue;
        }
        if (busy.has(L.id)) continue;
        busy.add(L.id);
        try {
          const X2 = clone(X), built = new Map();
          for (const b of membersOf(X2)) {
            const key = keyOf(b), c = meshes.get(mk(L, b));
            if (c && c.key === key) { built.set(b, c); continue; }
            try { const r = await buildBody(b); built.set(b, { key, mesh: r.mesh, errors: r.errors, warnings: r.warnings }); }
            catch (e) { lastErr = e.message; failed.set(mk(L, b), key); if (c) built.set(b, c); }
          }
          if (![...built.values()].some((r) => r.mesh)) continue;
          for (const b of membersOf(X2)) { const r = built.get(b); if (!r || r.key !== keyOf(b)) continue; keepSnaps(b); b.built = r.key; meshes.set(mk(L, b), r); }
          const pic = await pictureOf(X2, built);
          if (S.layers.includes(L)) { applyPic(L, X2, pic); E.refresh(); pushSoon(L); }
        } catch (e) { lastErr = e.message; }
        finally { busy.delete(L.id); }
      }
      paintTab();
    }
    if (E.onPush) { const prev = E.onPush; E.onPush = function (e) { try { if (prev) prev.apply(this, arguments); } finally { scheduleCheck(); } }; } else E.onPush = () => scheduleCheck();
    E.overlayHooks.push(() => { if (bodies().length) scheduleCheck(); });

    /* ================================ the dialogs ================================ */
    const B0 = () => BD();
    const opt = (v, cur, label) => `<option value="${esc(v)}"${String(v) === String(cur) ? " selected" : ""}>${esc(label)}</option>`;
    function profilesHtml(sk, cur) {
      if (!sk) return '<span class="hint">-</span>';
      const all = K().profiles(sk, { withPaths: false }), sel = cur === "all" || cur == null ? null : [].concat(cur).map(Number);
      const holes = new Set(); for (const q of all) for (const h of q.holes || []) holes.add(h);
      return `<label><input type="radio" name="bdPr" value="all"${sel ? "" : " checked"}> All closed profiles (${all.filter((q) => !holes.has(q)).length}${holes.size ? ", holes cut out" : ""})</label>`
        + `<label><input type="radio" name="bdPr" value="some"${sel ? " checked" : ""}> These: </label>` + all.map((p, i) => `<label class="bdpc"><input type="checkbox" data-pi="${i}"${sel && sel.includes(i) ? " checked" : ""}> ${i + 1} <span class="hint">(${Math.round(p.area)} px²)</span></label>`).join("");
    }
    const readProfiles = (d) => (d.querySelector('input[name="bdPr"][value="some"]') && d.querySelector('input[name="bdPr"][value="some"]').checked ? [...d.querySelectorAll("[data-pi]")].filter((x) => x.checked).map((x) => +x.dataset.pi) : "all");
    function axisOpts(sk, cur) {
      let h = opt("x", cur, "the sketch's X axis (across)") + opt("y", cur, "the sketch's Y axis (up)");
      if (sk) for (const e of sk.ents) if (e.t === "line" && !e.axis) h += opt(e.id, cur, `line ${e.id}${e.cons ? " (construction)" : ""}`);
      return h;
    }
    const exprRow = (id, label, v, hint) => `<div class="rw"><span>${label}</span><input type="text" id="${id}" value="${esc(v)}" spellcheck="false" style="width:120px"><span class="hint" id="${id}V"></span>${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
    function liveValues(d, body) {
      const vals = B0().resolveParams(body.params).values;
      d.querySelectorAll('input[type="text"]').forEach((inp) => {
        const out = d.querySelector("#" + inp.id + "V"); if (!out) return;
        const upd = () => { try { out.textContent = "= " + (Math.round(B0().expr(inp.value, vals) * 1000) / 1000); out.style.color = ""; } catch (e) { out.textContent = e.message; out.style.color = "#e5534b"; } };
        inp.addEventListener("input", upd); upd();
      });
    }
    const paramHint = (body) => (body.params.length ? "parameters: " + body.params.map((p) => p.name).join(", ") : "numbers or sums (2 * 10 + 5, 1 in, 30 deg); ƒx Parameters makes names");
    /** Extrude / Revolve: f = the feature (edit) or null (new); L = the body layer (edit / join) or null */
    function sketchDialog(type, L0, f0, pre) {
      const sks = sketches(); if (!sks.length) return say(`${type === "extrude" ? "Extrude" : "Revolve"}: draw a sketch first (SKETCH ▸ Create Sketch) - a closed shape`);
      const A = E.layer(), Lb = L0 || (isBody(A) ? A : null), body = Lb ? act(Lb) : B0().newBody();
      const f = f0 ? clone(f0) : B0().normFeature(Object.assign({ type, sketch: (pre && pre.sketch != null ? byId(pre.sketch) || A : A && A.type === "sketch" ? A : sks[sks.length - 1]).id, mode: Lb ? "join" : "new" }, pre && pre.profiles != null ? { profiles: pre.profiles } : {}));
      const bl = bodies(), isFirst = Lb && body.features.findIndex((x) => x.id === f.id) === 0;
      const html = `<div class="rw"><span>Sketch</span><select id="bdSk">${sks.map((s) => opt(s.id, f.sketch, s.name)).join("")}</select></div>`
        + `<div class="rw" style="flex-wrap:wrap" id="bdPrs"></div>`
        + (type === "extrude"
          ? exprRow("bdD", "Distance", f.dist, "") + `<div class="rw"><span>Direction</span><select id="bdDir">${opt("one", f.dir, "One side")}${opt("sym", f.dir, "Symmetric")}${opt("two", f.dir, "Two sides")}</select></div>` + exprRow("bdD2", "Other side", f.dist2, "(two sides)")
          : `<div class="rw"><span>Axis</span><select id="bdAx"></select></div>` + exprRow("bdA", "Angle (°)", f.angle, ""))
        + exprRow("bdZ", "Start offset (Z)", f.z, "")
        + (f0 ? (isFirst ? "" : `<div class="rw"><span>Operation</span><select id="bdOp">${opt("join", f.mode, "Join")}${opt("cut", f.mode, "Cut")}${opt("intersect", f.mode, "Intersect")}</select></div>`)
          : `<div class="rw"><span>Operation</span><select id="bdOp">${opt("new", Lb ? "join" : "new", "New Body (a new layer)")}${bl.length ? opt("join", Lb ? "join" : "", "Join") + opt("cut", "", "Cut") + opt("intersect", "", "Intersect") : ""}</select>`
            + (bl.length ? `<select id="bdTgt" title="Into which body">${bl.map((b) => opt(b.id, (Lb || bl[bl.length - 1]).id, b.name)).join("")}</select>` : "") + "</div>")
        + `<div class="hint" style="padding:2px 10px">${esc(paramHint(body))}</div>`;
      E.ui.dialog(f0 ? `Edit ${f.name}` : type === "extrude" ? "Extrude" : "Revolve", html, (d) => {
        const q = (id) => d.querySelector("#" + id);
        f.sketch = +q("bdSk").value || q("bdSk").value; f.profiles = readProfiles(d); f.z = q("bdZ").value;
        if (type === "extrude") { f.dist = q("bdD").value; f.dir = q("bdDir").value; f.dist2 = q("bdD2").value; }
        else { f.axis = q("bdAx").value; f.angle = q("bdA").value; }
        const op = q("bdOp") ? q("bdOp").value : f.mode;
        if (f0) { const b2 = clone(act(Lb)); const i = b2.features.findIndex((x) => x.id === f.id); f.mode = op; b2.features[i] = f; commit(Lb, b2, "edit " + f.name.toLowerCase()); return; }
        if (op === "new" || !bl.length) {
          const b2 = B0().newBody(); f.mode = "new"; f.name = type === "extrude" ? "Extrude1" : "Revolve1"; b2.features.push(f);
          const skL = byId(f.sketch), o = skL && K().pt(skL.sketch, skL.sketch.origin.pt);
          newBodyLayer(b2, nextName(), o ? [o.x, o.y] : [S.w / 2, S.h / 2], skL || null).then((L) => { if (L && skL && store.get("body.hideSketch", true) !== false) { skL.visible = false; E.refresh(); E.renderLayersPanel(); } });
          return;
        }
        const T = byId(q("bdTgt") ? q("bdTgt").value : (Lb || bl[bl.length - 1]).id) || bl[bl.length - 1], b2 = clone(act(T));
        f.mode = op; f.name = uniqueName(b2, type === "extrude" ? "Extrude" : "Revolve"); b2.features.push(f);
        commit(T, b2, type + " " + op);
      }, { okLabel: "OK", init: (d) => {
        const q = (id) => d.querySelector("#" + id);
        const fill = () => { const s = byId(q("bdSk").value); q("bdPrs").innerHTML = profilesHtml(s && s.sketch, f.profiles); if (q("bdAx")) q("bdAx").innerHTML = axisOpts(s && s.sketch, f.axis); };
        q("bdSk").onchange = fill; fill(); liveValues(d, body);
      } });
    }
    const uniqueName = (body, base) => { let n = 1; while (body.features.some((x) => x.name === base + n)) n++; return base + n; };
    const nextName = () => { let n = 1; while (S.layers.some((L) => L.name === "Body" + n)) n++; return "Body" + n; };
    const needBody = (what) => { const L = curBody(); if (!L) say(`${what}: pick a body layer first (Extrude or Revolve a sketch to make one)`); return L; };
    function edgeDialog(type, L0, f0) {
      const L = L0 || needBody(type === "fillet" ? "Fillet" : "Chamfer"); if (!L) return;
      const body = act(L), f = f0 ? clone(f0) : B0().normFeature({ type });
      const k = type === "fillet" ? "radius" : "dist";
      E.ui.dialog(f0 ? `Edit ${f.name}` : type === "fillet" ? "Fillet" : "Chamfer",
        exprRow("bdR", type === "fillet" ? "Radius" : "Distance", f[k], "")
        + `<div class="rw"><span>Edges</span><select id="bdE">${opt("all", f.edges, "All sharp edges")}${opt("top", f.edges, "Top (the far end, Z max)")}${opt("bottom", f.edges, "Bottom (Z min)")}${opt("vertical", f.edges, "Vertical (along Z)")}${opt("horizontal", f.edges, "Round the faces (not along Z)")}</select></div>`
        + `<div class="hint" style="padding:2px 10px">${esc(paramHint(body))}</div>`, (d) => {
        f[k] = d.querySelector("#bdR").value; f.edges = d.querySelector("#bdE").value;
        const b2 = clone(body); if (f0) b2.features[b2.features.findIndex((x) => x.id === f.id)] = f; else { f.name = uniqueName(b2, type === "fillet" ? "Fillet" : "Chamfer"); b2.features.push(f); }
        commit(L, b2, (f0 ? "edit " : "") + type);
      }, { init: (d) => liveValues(d, body) });
    }
    function shellDialog(L0, f0) {
      const L = L0 || needBody("Shell"); if (!L) return;
      const body = act(L), f = f0 ? clone(f0) : B0().normFeature({ type: "shell" });
      E.ui.dialog(f0 ? `Edit ${f.name}` : "Shell", exprRow("bdT", "Thickness", f.thick, "") + `<div class="rw"><span>Open face</span><select id="bdF">${opt("top", f.face, "Top (Z max)")}${opt("bottom", f.face, "Bottom (Z min)")}</select></div>`, (d) => {
        f.thick = d.querySelector("#bdT").value; f.face = d.querySelector("#bdF").value;
        const b2 = clone(body); if (f0) b2.features[b2.features.findIndex((x) => x.id === f.id)] = f; else { f.name = uniqueName(b2, "Shell"); b2.features.push(f); }
        commit(L, b2, (f0 ? "edit " : "") + "shell");
      }, { init: (d) => liveValues(d, body) });
    }
    /** Split Body: this layer keeps one side; the other side = a new body layer (both stay parametric) */
    function splitDialog(L0, f0) {
      const L = L0 || needBody("Split Body"); if (!L) return;
      const body = act(L), f = f0 ? clone(f0) : B0().normFeature({ type: "split" });
      E.ui.dialog(f0 ? `Edit ${f.name}` : "Split Body", `<div class="rw"><span>Plane</span><select id="bdP">${opt("XY", f.plane, "XY (across Z)")}${opt("XZ", f.plane, "XZ (across Y)")}${opt("YZ", f.plane, "YZ (across X)")}</select></div>`
        + exprRow("bdO", "At", f.offset, "") + `<div class="rw"><span>This layer keeps</span><select id="bdK">${opt("pos", f.keep, "the + side")}${opt("neg", f.keep, "the − side")}</select></div>`
        + (f0 ? "" : '<label class="rw"><input type="checkbox" id="bdNew" checked> the other side becomes a new body layer</label>'), (d) => {
        f.plane = d.querySelector("#bdP").value; f.offset = d.querySelector("#bdO").value; f.keep = d.querySelector("#bdK").value;
        const b2 = clone(body); if (f0) { b2.features[b2.features.findIndex((x) => x.id === f.id)] = f; commit(L, b2, "edit split"); return; }
        f.name = uniqueName(b2, "Split"); b2.features.push(f);
        const other = d.querySelector("#bdNew") && d.querySelector("#bdNew").checked;
        commit(L, b2, "split body").then((ok) => {
          if (!ok || !other) return;
          const b3 = clone(body), g = Object.assign({}, f, { id: undefined, keep: f.keep === "pos" ? "neg" : "pos" }); b3.features.push(B0().normFeature(g));
          if (isScene(L)) {                                        // 3.130.0: in a 3D layer the other side = a new body beside it
            const X2 = clone(L.smart.scene3d); b3.id = bid(); b3.name = (body.name || "Body") + " (2)"; X2.bodies.push(b3); X2.active = b3.id;
            commitScene(L, X2, "split body: the other side"); return;
          }
          const q = L.smart.t.quad, u = [(q[1][0] - q[0][0]) / L.smart.w, (q[1][1] - q[0][1]) / L.smart.w], v = [(q[3][0] - q[0][0]) / L.smart.h, (q[3][1] - q[0][1]) / L.smart.h], a = scOf(L).anchor;
          const O = [q[0][0] + u[0] * a[0] + v[0] * a[1], q[0][1] + u[1] * a[0] + v[1] * a[1]];
          b3.k = scOf(L).k; b3.view = clone(scOf(L).view); b3.look = clone(act(L).look);
          newBodyLayer(b3, L.name + " (2)", O, L);
        });
      }, { init: (d) => liveValues(d, body) });
    }
    /** ƒx Change Parameters: name = expression (each may use the others) */
    function paramsDialog(L0) {
      const L = L0 || needBody("Parameters"); if (!L) return;
      const body = act(L); let rows = clone(body.params);
      const draw = (d) => {
        const r = B0().resolveParams(rows), host = d.querySelector("#bdPar");
        host.innerHTML = rows.map((p, i) => `<div class="rw"><input type="text" data-n="${i}" value="${esc(p.name)}" style="width:90px" spellcheck="false"> = <input type="text" data-e="${i}" value="${esc(p.expr)}" style="width:130px" spellcheck="false">`
          + `<span class="hint" style="min-width:70px;${r.errors[p.name] ? "color:#e5534b" : ""}">${r.errors[p.name] ? esc(r.errors[p.name]) : "= " + (Math.round(r.values[p.name] * 1000) / 1000)}</span><button class="ghost" data-x="${i}" title="Remove">✕</button></div>`).join("")
          + '<button class="ghost" id="bdParAdd">＋ Parameter</button>';
        host.querySelectorAll("[data-n]").forEach((x) => { x.onchange = () => { rows[+x.dataset.n].name = x.value.trim(); draw(d); }; });
        host.querySelectorAll("[data-e]").forEach((x) => { x.onchange = () => { rows[+x.dataset.e].expr = x.value; draw(d); }; });
        host.querySelectorAll("[data-x]").forEach((x) => { x.onclick = () => { rows.splice(+x.dataset.x, 1); draw(d); }; });
        host.querySelector("#bdParAdd").onclick = () => { let n = 1; while (rows.some((p) => p.name === "d" + n)) n++; rows.push({ name: "d" + n, expr: "10" }); draw(d); };
      };
      E.ui.dialog("Change Parameters - " + L.name, '<div class="hint" style="padding:2px 0 6px">Use the names in any feature\'s numbers (Distance = <b>depth</b>, Radius = <b>depth / 10</b>…); change one here and the body follows.</div><div id="bdPar"></div>', () => {
        rows.forEach((x) => { x.name = String(x.name || "").trim(); x.expr = String(x.expr == null ? "" : x.expr); });
        const r = B0().resolveParams(rows); if (Object.keys(r.errors).length) { say("Parameters: " + Object.entries(r.errors).map(([n, m]) => n + ": " + m).join("; ")); return false; }
        const b2 = clone(body); b2.params = rows.filter((x) => x.name); commit(L, b2, "change parameters");
      }, { wide: true, init: draw });
    }
    function editFeature(L, f) {
      if ((f.type === "extrude" || f.type === "revolve") && f.fromShape && E.bodyShape) return E.bodyShape.dialog(f.type, L, f);   // 3.129.0
      if (f.type === "extrude" || f.type === "revolve") return sketchDialog(f.type, L, f);
      if ((f.type === "loft" || f.type === "sweep") && E.bodyShape && E.bodyShape.formDialog) return E.bodyShape.formDialog(f.type, L, f);   // 3.132.0
      if (f.type === "fillet" || f.type === "chamfer") return edgeDialog(f.type, L, f);
      if (f.type === "split") return splitDialog(L, f);
      if (f.type === "shell") return shellDialog(L, f);
      if (f.type === "combine") {                                     // 3.131.0: change the operation; ⇱ gives the tool body back
        E.ui.dialog("⊕ " + f.name, `<div class="rw"><span>Operation</span><select id="cbEM">${opt("join", f.mode, "Join")}${opt("cut", f.mode, "Cut")}${opt("intersect", f.mode, "Intersect")}</select></div>`
          + (isScene(L) ? '<div class="rw"><span></span><label><input type="checkbox" id="cbEX"> Take it out again (the tool back as a body of its own)</label></div>' : ""),
          (d) => {
            const X2 = isScene(L) ? clone(L.smart.scene3d) : null, b2 = clone(act(L)), i = b2.features.findIndex((x) => x.id === f.id); if (i < 0) return;
            if (d.querySelector("#cbEX") && d.querySelector("#cbEX").checked) {
              const g = b2.features.splice(i, 1)[0], tb = Object.assign({ id: bid(), look: clone(b2.look) }, clone(g.tool));
              // back exactly where it sat: world(u) = target's place (steps(u)) = A u + c -> rot = A, pos = c, pivot at its origin
              const wf = (u) => itemXf(b2)(...applySteps(g.steps || [], u)), c = wf([0, 0, 0]), cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => wf(e).map((v, j) => v - c[j]));
              const ks = Math.hypot(...cols[0]) || 1; tb.rot = eulerOf([0, 1, 2].map((r) => [cols[0][r] / ks, cols[1][r] / ks, cols[2][r] / ks])); tb.pos = c.map((v) => Math.round(v * 1000) / 1000); tb.piv = [0, 0, 0]; if (Math.abs(ks - 1) > 1e-9) tb.scl = ks; else delete tb.scl;   // 3.245.0: a scaled target
              const k = X2.bodies.findIndex((x) => x.id === b2.id); X2.bodies[k] = b2; X2.bodies.push(tb);
              return commitScene(L, X2, "take the tool out");
            }
            b2.features[i].mode = d.querySelector("#cbEM").value; commit(L, b2, "edit combine");
          }, { okLabel: "OK" });
      }
    }
    /* ---- view / look */
    function setView(v, L0) { const L = L0 || needBody("View"); if (!L) return; const X2 = clone(scOf(L)); X2.view = Object.assign({}, v); return redraw(L, X2, isScene(L) ? "3D layer view" : "body view"); }
    function setLook(o, L0) { const L = L0 || curBody(); if (!L) return; const b2 = clone(act(L)); b2.look = Object.assign({}, b2.look, o); return redraw(L, withMember(L, b2), "body look"); }
    /* ---- 🖐 orbit: drag on the body turns it (Shift = roll) */
    let orbitOn = false, orb = null, moveOn = false, turnOn = false, mv = null, clk = null;
    E.stage.addEventListener("pointerdown", (e) => {
      const mid = e.button === 1 && e.shiftKey;                // 2.494.0: Shift + middle-drag = orbit (any tool)
      clk = !mid && e.button === 0 && S.tool === "move" && !orbitOn && !moveOn && !turnOn ? { x: e.clientX, y: e.clientY } : null;   // 3.130.0: a click picks a body
      if (!mid && e.button === 0 && (moveOn || turnOn) && S.tool === "move") { const L = curBody(); if (L && isScene(L)) { e.stopImmediatePropagation(); e.preventDefault(); startMove(L, e, turnOn ? "turn" : "move"); return; } }
      if (!mid && (!orbitOn || e.button !== 0 || S.tool !== "move")) return;
      const L = curBody(); if (!L) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const sm = L.smart;
      startOrbit(L, e, mid, E.stage);
    }, true);
    function startOrbit(L, e, mid, el) {
      const sm = L.smart;
      orb = { L, x: e.clientX, y: e.clientY, v0: Object.assign({}, scOf(L).view), body0: clone(scOf(L)), sm0: { src: sm.src, w: sm.w, h: sm.h, quad: clone(sm.t.quad) }, t: 0, mid };
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    }
    function orbitMove(e) {
      if (!orb) return false;
      const dx = e.clientX - orb.x, dy = e.clientY - orb.y, v = scOf(orb.L).view;
      if (e.shiftKey && !orb.mid) v.roll = Math.round(orb.v0.roll + dx * 0.5); else { v.yaw = Math.round(orb.v0.yaw + dx * 0.5); v.pitch = Math.max(-90, Math.min(90, Math.round(orb.v0.pitch + dy * 0.5))); }
      if (!orb.t) orb.t = root.setTimeout(() => { if (!orb) return; orb.t = 0; const L = orb.L; redraw(L, scOf(L), "", true); paintCube(); }, 30);
      paintCube();
      return true;
    }
    function orbitEnd() {
      if (!orb) return; const o = orb; orb = null; root.clearTimeout(o.t);
      const fld = fieldOf(o.L), after = clone(o.L.smart[fld]), sm = o.L.smart;
      if (JSON.stringify(after.view) === JSON.stringify(o.body0.view)) { sm[fld] = o.body0; return; }
      sm[fld] = o.body0; sm.src = o.sm0.src; sm.w = o.sm0.w; sm.h = o.sm0.h; sm.t.quad = o.sm0.quad;   // as it was: the drag = one undo step
      redraw(o.L, after, isScene(o.L) ? "3D layer view" : "body view");
    }
    E.stage.addEventListener("pointermove", (e) => { orbitMove(e); moveMove(e); });
    E.stage.addEventListener("pointerup", (e) => { orbitEnd(); moveEnd(); clickPick(e); });

    /* ---- 3.130.0: THE 3D LAYER - a group of bodies in one scene: pick a body (a click on it, or the 🧊 3D Bodies tab's Bodies),
     * ✥ move it (flat to the screen), take it out to a 3D layer of its own, delete it; Group into a 3D Layer */
    function pickBody(L, id, quiet) {
      if (!isScene(L)) return false; const X = L.smart.scene3d, b = X.bodies.find((x) => x.id === id); if (!b) return false;
      X.active = id; const host = $("kbodyBody"); if (host) host.dataset.k = ""; paintTab(); E.drawOverlay();
      if (!quiet) say(`🧊 ${b.name || "body"} picked (a click on another body picks that one)`);
      return true;
    }
    /** the body under a canvas point of a 3D layer (from the built meshes) -> its id | null */
    function bodyAt(L, pt) {
      if (!isScene(L)) return null; const sm = L.smart, X = sm.scene3d, p = quadInv(sm.t.quad, sm.w, sm.h, pt);
      const items = X.bodies.map((b) => ({ mesh: meshOf(L, b), pos: b.pos, rot: b.rot, piv: b.piv, scl: b.scl, hidden: b.hidden }));
      const i = pickAt(items, X.view, X.k || 2, X.anchor || [sm.w / 2, sm.h / 2], p[0], p[1]);
      return i >= 0 ? X.bodies[i].id : null;
    }
    function clickPick(e) {
      const c = clk; clk = null; if (!c || Math.hypot(e.clientX - c.x, e.clientY - c.y) > 4) return;
      const L = curBody(); if (!L || !isScene(L) || L.smart.scene3d.bodies.length < 2) return;
      const id = bodyAt(L, E.pos(e)); if (id && id !== L.smart.scene3d.active) pickBody(L, id);
    }
    /** the body's middle (its mesh's box) - what it turns round */
    function middleOf(L, b) { const m = meshOf(L, b); if (!m) return [0, 0, 0]; const bb = BD().meshInfo(m).bbox; return [0, 1, 2].map((i) => Math.round(((bb[0][i] + bb[1][i]) / 2) * 100) / 100); }
    function startMove(L, e, kind) {
      const sm = L.smart, X = sm.scene3d, b = activeOf(X), X0 = clone(X);
      if (kind === "turn" && !b.piv) b.piv = middleOf(L, b);                     // 3.131.0: the pivot set once, at the body's middle
      mv = { L, id: b.id, kind: kind || "move", x: e.clientX, y: e.clientY, p0: (b.pos || [0, 0, 0]).slice(), r0: (b.rot || [0, 0, 0]).slice(), X0, sm0: { src: sm.src, w: sm.w, h: sm.h, quad: clone(sm.t.quad) }, t: 0 };
      try { E.stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    }
    /** a drag of (dx, dy) screen px -> the body's new place (the move flat to the screen) */
    function dragPos(o, dx, dy) {
      const q = o.sm0.quad, w = o.sm0.w, h = o.sm0.h, z = S.zoom || 1, X = o.L.smart.scene3d, k = X.k || 2;
      const d0 = quadInv(q, w, h, q[0]), d1 = quadInv(q, w, h, [q[0][0] + dx / z, q[0][1] + dy / z]);
      const d = toModel(X.view, (d1[0] - d0[0]) / k, -(d1[1] - d0[1]) / k);
      return o.p0.map((v, i) => Math.round(((+v || 0) + d[i]) * 100) / 100);
    }
    function moveMove(e) {
      if (!mv) return false;
      const X = mv.L.smart.scene3d, b = X.bodies.find((x) => x.id === mv.id); if (!b) return false;
      if (mv.kind === "turn") b.rot = turnOnScreen(X.view, mv.r0, (e.clientY - mv.y) * 0.5, (e.clientX - mv.x) * 0.5).map((v) => Math.round(v * 10) / 10);
      else b.pos = dragPos(mv, e.clientX - mv.x, e.clientY - mv.y);
      if (!mv.t) mv.t = root.setTimeout(() => { if (!mv) return; mv.t = 0; redraw(mv.L, mv.L.smart.scene3d, "", true); }, 30);
      return true;
    }
    function moveEnd() {
      if (!mv) return; const o = mv; mv = null; root.clearTimeout(o.t);
      const sm = o.L.smart, after = clone(sm.scene3d);
      sm.scene3d = o.X0; sm.src = o.sm0.src; sm.w = o.sm0.w; sm.h = o.sm0.h; sm.t.quad = o.sm0.quad;   // as it was: the drag = one undo step
      if (JSON.stringify(after.bodies.map((b) => [b.pos, b.rot])) === JSON.stringify(o.X0.bodies.map((b) => [b.pos, b.rot]))) return;
      redraw(o.L, after, o.kind === "turn" ? "turn body" : "move body");
    }
    /** a body's model origin on the canvas */
    function originOnCanvas(L, b) { return pointOnCanvas(L, b ? itemXf(b)(0, 0, 0) : [0, 0, 0]); }
    /** a scene point on the canvas; placeOnCanvas = where the body's pos is (what is kept when it moves to another 3D layer) */
    function pointOnCanvas(L, p) {
      const sm = L.smart, X = scOf(L), k = X.k || 2, a = X.anchor || [sm.w / 2, sm.h / 2], s3 = toScreen(X.view, p);
      return quadFwd(sm.t.quad, sm.w, sm.h, [a[0] + s3[0] * k, a[1] - s3[1] * k]);
    }
    const placeOnCanvas = (L, b) => pointOnCanvas(L, (b && b.pos) || [0, 0, 0]);
    function removeBody(L, id) {
      if (!isScene(L)) return false; const X = L.smart.scene3d;
      if (X.bodies.length < 2) { say("the last body of a 3D layer - delete the layer instead"); return false; }
      const X2 = clone(X); X2.bodies = X2.bodies.filter((b) => b.id !== id); if (X2.active === id) X2.active = X2.bodies[0].id;
      if (X2.bodies.every((b) => b.hidden)) X2.bodies[0].hidden = false;
      return redraw(L, X2, "delete body");
    }
    /** a body out of its 3D layer into a 3D layer of its own, where it was on the canvas */
    async function bodyOut(L, id) {
      if (!isScene(L)) return null; const X = L.smart.scene3d, b = X.bodies.find((x) => x.id === id); if (!b) return null;
      if (X.bodies.length < 2) { say("it is the only body of this 3D layer already"); return null; }
      const at = placeOnCanvas(L, b), b2 = clone(b), X2 = clone(X);
      X2.bodies = X2.bodies.filter((x) => x.id !== id); if (X2.active === id) X2.active = X2.bodies[0].id;
      if (X2.bodies.every((x) => x.hidden)) X2.bodies[0].hidden = false;
      const mesh = meshOf(L, b);
      await redraw(L, X2, "body out of the 3D layer");
      b2.pos = [0, 0, 0]; b2.hidden = false; b2.view = clone(X.view); b2.k = X.k;
      const NL = await newBodyLayer(b2, "🧊 " + (b.name || "Body"), at, L, { scene: true, bodyName: b.name });
      if (NL && mesh) meshes.set(mk(NL, NL.smart.scene3d.bodies[0]), { key: keyOf(NL.smart.scene3d.bodies[0]), mesh });
      return NL;
    }
    /** 🧊 Group into a 3D Layer: the picked body layers / 3D layers (2 or more) become ONE 3D layer - each body where it was */
    async function groupLayers(list0) {
      const list = (list0 || (E.multi ? E.multi.list() : [])).filter(isBody);
      if (list.length < 2) { say("🧊 Group into a 3D Layer: pick two or more 3D layers / bodies (Ctrl / Shift + click in the Layers panel)"); return null; }
      const T = list[0], X0 = scOf(T), sm = T.smart, k = X0.k || 2, a = X0.anchor || [sm.w / 2, sm.h / 2];
      const X = isScene(T) ? clone(T.smart.scene3d) : { v: 1, view: clone(X0.view), k, anchor: a, active: null, bodies: [] };
      const carry = [];
      if (!isScene(T)) { const b = clone(T.smart.body); delete b.view; delete b.k; delete b.anchor; b.id = bid(); b.pos = [0, 0, 0]; b.name = T.name.replace(/^🧊\s*/, ""); if (b.tl) { X.tl = b.tl; delete b.tl; } X.bodies.push(b); carry.push([b, meshOf(T, T.smart.body)]); X.active = b.id; }
      else for (const b of X.bodies) carry.push([b, meshOf(T, T.smart.scene3d.bodies.find((x) => x.id === b.id))]);
      for (const Ls of list.slice(1)) for (const b0 of membersOf(scOf(Ls))) {
        const at = placeOnCanvas(Ls, isScene(Ls) ? b0 : null), p = quadInv(sm.t.quad, sm.w, sm.h, at);
        const pos = toModel(X.view, (p[0] - a[0]) / k, (a[1] - p[1]) / k).map((v) => Math.round(v * 100) / 100);
        const b = clone(b0); delete b.view; delete b.k; delete b.anchor; delete b.tl; b.id = bid(); b.pos = pos;
        if (!b.name) b.name = Ls.name.replace(/^🧊\s*/, "");
        X.bodies.push(b); carry.push([b, meshOf(Ls, b0)]);
      }
      for (const [b, m] of carry) if (m) meshes.set(mk(T, b), { key: keyOf(b), mesh: m });
      busy.add(T.id); paintTab("building…");
      try {
        const built = await buildAll(T, X), pic = await pictureOf(X, built);
        for (const b of X.bodies) { keepSnaps(b); b.built = keyOf(b); meshes.set(mk(T, b), Object.assign({}, built.get(b), { key: keyOf(b) })); }
        E.structOp("group into a 3D layer", () => {
          const wasBody = !isScene(T);
          sm.scene3d = Object.assign(X, { anchor: a }); delete sm.body;
          if (wasBody) T.name = nextLayerName();
          applyPic(T, X, pic);
          for (const Lx of list.slice(1)) { const i = S.layers.indexOf(Lx); if (i >= 0) S.layers.splice(i, 1); } S.active = S.layers.indexOf(T);
        });
        if (E.multi && E.multi.clear) E.multi.clear();
        E.refresh(); E.renderLayersPanel(); pushSoon(T);
        say(`🧊 ${T.name}: one 3D layer of ${X.bodies.length} bodies - one view for all, click a body to pick it`);
        return T;
      } catch (e) { lastErr = e.message; say("🧊 Group into a 3D Layer: " + e.message); return null; }
      finally { busy.delete(T.id); paintTab(); }
    }
    /** 3.131.0: ⊕ COMBINE (Fusion's) - the target body takes the tool bodies (Join / Cut / Intersect); the tools go (or stay) */
    function combineBodies(L, targetId, toolIds, mode, keep) {
      if (!isScene(L)) return Promise.resolve(false);
      const X2 = clone(L.smart.scene3d), T = X2.bodies.find((b) => b.id === targetId), tools = X2.bodies.filter((b) => toolIds.includes(b.id) && b.id !== targetId);
      if (!T || !tools.length) { say("⊕ Combine: pick a target body and one other body at least"); return Promise.resolve(false); }
      for (const Sb of tools) {
        const n = T.features.filter((f) => f.type === "combine").length + 1;
        T.features.push(BD().normFeature({ type: "combine", name: "Combine" + n, mode, tool: { name: Sb.name, params: Sb.params, features: Sb.features, snap: Sb.snap || {} }, steps: combineSteps(T, Sb) }));
      }
      if (!keep) X2.bodies = X2.bodies.filter((b) => !tools.includes(b));
      X2.active = T.id;
      return commitScene(L, X2, "combine bodies (" + mode + ")");
    }
    function combineDialog(L0) {
      const L = L0 || curBody(); if (!L || !isScene(L) || L.smart.scene3d.bodies.length < 2) return say("⊕ Combine: pick a 3D layer with two bodies or more");
      const X = L.smart.scene3d, act0 = activeOf(X), others = X.bodies.filter((b) => b.id !== act0.id);
      E.ui.dialog("⊕ Combine bodies", `<div class="rw"><span>Target</span><select id="cbT">${X.bodies.map((b) => opt(b.id, act0.id, b.name || "body")).join("")}</select></div>`
        + `<div class="rw"><span>Tools</span><div id="cbS">${X.bodies.map((b) => `<label class="bdpc"><input type="checkbox" value="${esc(b.id)}"${b.id === (others[0] || {}).id ? " checked" : ""}> ${esc(b.name || "body")}</label>`).join("")}</div></div>`
        + `<div class="rw"><span>Operation</span><select id="cbM">${opt("join", "join", "Join")}${opt("cut", "join", "Cut")}${opt("intersect", "join", "Intersect")}</select></div>`
        + `<div class="rw"><span></span><label><input type="checkbox" id="cbK"> Keep the tools</label></div>`
        + '<div class="hint">The target keeps its features and look; each tool is added as a ⊕ Combine feature (edit it out like any other).</div>',
        (d) => { const ids = [...d.querySelectorAll("#cbS input:checked")].map((x) => x.value); combineBodies(L, d.querySelector("#cbT").value, ids, d.querySelector("#cbM").value, d.querySelector("#cbK").checked); },
        { okLabel: "⊕ Combine" });
    }
    const nextLayerName = () => { let n = 1; while (S.layers.some((L) => L.name === "🧊 3D Layer " + n)) n++; return "🧊 3D Layer " + n; };
    // the picked body's outline on the canvas (a 3D layer with more than one body)
    const bboxes = new WeakMap();
    E.overlayHooks.push((g, px) => {
      const L = curBody(); if (!L || !isScene(L) || L.smart.scene3d.bodies.length < 2 || !g) return;
      const sm = L.smart, X = sm.scene3d, b = activeOf(X), m = meshOf(L, b); if (!m || b.hidden) return;
      let bb = bboxes.get(m); if (!bb) { bb = BD().meshInfo(m).bbox; bboxes.set(m, bb); }
      const k = X.k || 2, a = X.anchor || [sm.w / 2, sm.h / 2], xfB = itemXf(b); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const cx of [0, 1]) for (const cy of [0, 1]) for (const cz of [0, 1]) {
        const s3 = toScreen(X.view, xfB(bb[cx][0], bb[cy][1], bb[cz][2])), x = a[0] + s3[0] * k, y = a[1] - s3[1] * k;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => quadFwd(sm.t.quad, sm.w, sm.h, p));
      g.save(); g.strokeStyle = "#f59e2c"; g.lineWidth = 1.3 * (px || 1); g.setLineDash([5 * (px || 1), 3 * (px || 1)]);
      g.beginPath(); c.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke(); g.restore();
    });

    E.stage.addEventListener("auxclick", (e) => { if (e.button === 1 && e.shiftKey && curBody()) e.preventDefault(); });

    /* ---- 2.494.0: the VIEW CUBE + the navigation buttons (top right of the canvas while a body is picked) */
    const CUBE = 96, cube = doc.createElement("div"); cube.id = "bdCube"; cube.style.display = "none";
    cube.innerHTML = `<canvas width="${CUBE * 2}" height="${CUBE * 2}" style="width:${CUBE}px;height:${CUBE}px;cursor:pointer;display:block" title="Click a face = that view · a corner = the view from it · drag = orbit"></canvas>`
      + '<div class="bdnav"><button type="button" class="ghost" data-nav="home" title="Home (the corner view)">⌂</button><button type="button" class="ghost" data-nav="orbit" title="Orbit: drag the body (or Shift + middle-drag, any time)">⟳</button>'
      + '<button type="button" class="ghost" data-nav="pan" title="Pan: the Hand tool (or middle-drag, any time)">✋</button><button type="button" class="ghost" data-nav="fit" title="Fit the picture on the screen (the wheel zooms)">⤢</button></div>';
    const cubeCss = doc.createElement("style");
    cubeCss.textContent = "#bdCube{position:absolute;z-index:7;user-select:none;pointer-events:auto}#bdCube .bdnav{display:flex;gap:2px;justify-content:center;margin-top:2px}#bdCube .bdnav button{min-width:0;width:22px;height:20px;padding:0;font-size:12px;background:rgba(30,28,25,.75)}"
      + "#bdCube .bdnav button.on{border-color:var(--pc-accent,#f59e2c);color:var(--pc-accent,#f59e2c)}";
    doc.head.appendChild(cubeCss);
    kx.appendChild(cube);
    const cv = cube.querySelector("canvas");
    let cubeHover = null;
    function paintCube() {
      const L = curBody(), on = !!(L && S.w);
      cube.style.display = on ? "" : "none"; if (!on) return;
      const r = E.stage.getBoundingClientRect(), kr = kx.getBoundingClientRect();
      // 3.139.0 (Tim: "move view cube to top right to keep it consistent"): top RIGHT again (3.137.0 had it top left);
      // pushed under the floating 🧊 3D bar (pcbodyshape.js) when the bar reaches it
      const bar = doc.getElementById("pc3dRow"), br = bar && bar.classList.contains("on") ? bar.getBoundingClientRect() : null;
      const cl = r.right - kr.left - CUBE - 14, under = br && br.right - kr.left > cl - 8 ? br.bottom - r.top + 6 : 0;
      cube.style.left = Math.round(cl) + "px"; cube.style.top = Math.round(r.top - kr.top + Math.max(22, under)) + "px";
      const g = cv.getContext("2d"), view = scOf(L).view; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, CUBE, CUBE);
      for (const f of cubeFaces(view, CUBE)) {
        g.beginPath(); f.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
        const lit = 0.55 + 0.4 * f.z; g.fillStyle = cubeHover === f.name ? "rgba(38,128,235,0.85)" : `rgba(${Math.round(200 * lit)},${Math.round(205 * lit)},${Math.round(215 * lit)},0.92)`; g.fill();
        g.strokeStyle = "rgba(20,20,20,0.8)"; g.lineWidth = 1; g.stroke();
        if (f.z > 0.25) { const c = f.pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); g.fillStyle = cubeHover === f.name ? "#fff" : "#222"; g.font = `600 ${Math.round(9 + 3 * f.z)}px system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(f.name.toUpperCase(), c[0], c[1]); }
      }
      cube.querySelector('[data-nav="orbit"]').classList.toggle("on", orbitOn);
      cube.querySelector('[data-nav="pan"]').classList.toggle("on", S.tool === "hand");
    }
    const inPoly = (p, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
    /** what is under (x, y) on the cube: {face} | {corner: [sx, sy, sz]} | null */
    function cubeAt(x, y) {
      const L = curBody(); if (!L) return null;
      const R = rotM(scOf(L).view), h = CUBE / 2, sc = CUBE * 0.27;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const p = [sx, sy, sz], z = R[2][0] * sx + R[2][1] * sy + R[2][2] * sz; if (z < 0.2) continue;
        const X = h + (R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2]) * sc, Y = h - (R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2]) * sc;
        if (Math.hypot(X - x, Y - y) < 7) return { corner: [sx, sy, sz] };
      }
      const fs = cubeFaces(scOf(L).view, CUBE).reverse(); for (const f of fs) if (inPoly([x, y], f.pts)) return { face: f.name };
      return null;
    }
    let cubeDown = null;
    cv.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); const L = curBody(); if (!L) return; const r = cv.getBoundingClientRect(); cubeDown = { x: e.clientX, y: e.clientY, at: cubeAt(e.clientX - r.left, e.clientY - r.top), moved: false }; startOrbit(L, e, true, cv); });
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect();
      if (cubeDown) { e.stopPropagation(); if (Math.hypot(e.clientX - cubeDown.x, e.clientY - cubeDown.y) > 3) cubeDown.moved = true; if (cubeDown.moved) orbitMove(e); return; }
      const a = cubeAt(e.clientX - r.left, e.clientY - r.top), hv = a && a.face ? a.face : null; if (hv !== cubeHover) { cubeHover = hv; paintCube(); }
    });
    cv.addEventListener("pointerup", (e) => {
      e.stopPropagation(); const d = cubeDown; cubeDown = null; if (!d) return;
      if (d.moved) { orbitEnd(); return; }
      if (orb) { const o = orb; orb = null; root.clearTimeout(o.t); o.L.smart[fieldOf(o.L)] = o.body0; }
      if (d.at && d.at.face) setView(VIEWS[d.at.face]); else if (d.at && d.at.corner) setView(cornerView(...d.at.corner));
    });
    cv.addEventListener("pointerleave", () => { if (cubeHover) { cubeHover = null; paintCube(); } });
    cube.addEventListener("wheel", (e) => e.stopPropagation());
    cube.querySelectorAll("[data-nav]").forEach((b) => {
      b.addEventListener("pointerdown", (e) => e.stopPropagation());
      b.onclick = () => {
        const k = b.dataset.nav;
        if (k === "home") setView(VIEWS.home);
        else if (k === "orbit") { orbitOn = !orbitOn; if (orbitOn && S.tool !== "move") E.setTool("move"); say(orbitOn ? "⟳ Orbit: drag the body to turn it (Shift = roll) - Shift + middle-drag orbits any time" : "Orbit off"); paintTab(); }
        else if (k === "pan") { E.setTool(S.tool === "hand" ? "move" : "hand"); say("✋ Pan: drag the canvas (middle-drag pans any time; the wheel zooms)"); }
        else if (k === "fit" && E.ui.run) E.ui.run("view.fit");
        paintCube();
      };
    });
    E.overlayHooks.push(() => paintCube());
    root.addEventListener("resize", () => paintCube());

    /* ---- 2.494.0: PICK THE PROFILES on the canvas (Extrude / Revolve) */
    let pickP = null;                       // {type, L, list, picked: Set, hover, prev}
    function pickProfiles(type) {
      const A = S.w ? E.layer() : null, sks = sketches();
      if (A && A.type === "shape" && A.shape && E.bodyShape) return E.bodyShape.dialog(type);   // 3.129.0: the picked vector shape
      if (!sks.length || curBody()) return sketchDialog(type);
      const skL = A && A.type === "sketch" && A.sketch ? A : sks[sks.length - 1];
      const list = K().profiles(skL.sketch, { withPaths: false });
      if (!list.length) return say(`${type === "extrude" ? "Extrude" : "Revolve"}: ${skL.name} has no closed profile - lines / arcs that meet at their points, or circles`);
      const picked = E.sketch && E.sketch.sel ? E.sketch.sel().filter((q) => q.k === "ent").map((q) => q.id) : [];
      const pre = picked.length && skL === A ? K().profilesOfEnts(skL.sketch, picked, list) : [];
      if (pre.length) return sketchDialog(type, null, null, { sketch: skL.id, profiles: pre });
      if (list.length === 1) return sketchDialog(type, null, null, { sketch: skL.id, profiles: "all" });
      pickP = { type, L: skL, list, picked: new Set(), hover: -1, prev: S.tool };
      if (!skL.visible) { skL.visible = true; E.refresh(); E.renderLayersPanel(); }
      E.setTool("bd_profile");
      say(`${type === "extrude" ? "Extrude" : "Revolve"}: click the closed regions to use (again = off) - Enter / ✓ = the settings, Esc = stop`);
      return true;
    }
    function pickDone(ok) {
      const P = pickP; if (!P) return; pickP = null;
      E.setTool(P.prev && !/^sk_/.test(P.prev) && P.prev !== "bd_profile" ? P.prev : "move");
      if (!ok) { say("Pick profiles: stopped"); E.drawOverlay(); return; }
      const pr = [...P.picked].sort((a, b) => a - b);
      sketchDialog(P.type, null, null, { sketch: P.L.id, profiles: pr.length ? pr : "all" });
    }
    const pickInfo = () => (pickP ? `${pickP.picked.size} of ${pickP.list.length} region(s) picked` : "");
    E.tools.bd_profile = {
      id: "bd_profile", name: "Pick Profiles", cursor: "pointer",
      options: () => `<span class="hint">click the closed regions to ${pickP && pickP.type === "revolve" ? "revolve" : "extrude"} (again = off) · Enter / ✓ = the settings · Esc</span><span class="sep"></span><b id="bdPkN">${esc(pickInfo())}</b>`
        + '<button type="button" class="ghost" id="bdPkAll" title="Every closed region">All</button><button type="button" id="bdPkOk" title="On to the settings (Enter)">✓ OK</button><button type="button" class="ghost" id="bdPkNo" title="Stop (Esc)">✕</button>',
      bindOptions(o) {
        const a = o.querySelector("#bdPkAll"); if (a) a.onclick = () => { if (!pickP) return; pickP.picked = new Set(pickP.list.map((_, i) => i).filter((i) => !pickP.list.some((q) => (q.holes || []).includes(pickP.list[i])))); upd(); };
        const k = o.querySelector("#bdPkOk"); if (k) k.onclick = () => pickDone(true);
        const n = o.querySelector("#bdPkNo"); if (n) n.onclick = () => pickDone(false);
      },
      down(e, fx, fy) {
        if (!pickP) { E.setTool("move"); return false; }
        const i = K().profileAt(pickP.L.sketch, fx, fy, pickP.list);
        if (i < 0) { say("Pick profiles: click inside a closed region (Enter / ✓ when done)"); return false; }
        if (pickP.picked.has(i)) pickP.picked.delete(i); else pickP.picked.add(i);
        upd(); return false;
      },
      hover(e, fx, fy) { if (!pickP) return; const i = K().profileAt(pickP.L.sketch, fx, fy, pickP.list); if (i !== pickP.hover) { pickP.hover = i; E.drawOverlay(); } },
      dblclick() { if (pickP && pickP.picked.size) pickDone(true); },
      key(e) { const k = (e.key || "").toLowerCase(); if (k === "enter") { pickDone(true); return true; } if (k === "escape") { pickDone(false); return true; } return false; },
      leave() { if (pickP) { pickP = null; E.drawOverlay(); } },
    };
    function upd() { const n = doc.getElementById("bdPkN"); if (n) n.textContent = pickInfo(); E.drawOverlay(); }
    E.overlayHooks.push((g, px) => {
      if (!pickP || S.tool !== "bd_profile") return;
      const draw = (p, fill) => { g.beginPath(); for (const poly of [p.poly].concat((p.holes || []).map((h) => h.poly))) poly.forEach((q, j) => (j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.fillStyle = fill; g.fill("evenodd"); };
      g.save();
      pickP.list.forEach((p, i) => { if (pickP.picked.has(i)) draw(p, "rgba(38,128,235,0.45)"); });
      if (pickP.hover >= 0 && !pickP.picked.has(pickP.hover)) draw(pickP.list[pickP.hover], "rgba(38,128,235,0.2)");
      g.strokeStyle = "#2680eb"; g.lineWidth = 1.2 * px; g.setLineDash([4 * px, 3 * px]);
      for (const p of pickP.list) { g.beginPath(); p.poly.forEach((q, j) => (j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.stroke(); }
      g.restore();
    });
    /* ---- export */
    function meshOf(L, b0) { const b = b0 || act(L), m = meshes.get(mk(L, b)); return m && m.key === keyOf(b) ? m.mesh : null; }
    async function ensureMesh(L, b0) { const b = b0 || act(L); let m = meshOf(L, b); if (m) return m; const r = await buildBody(b); meshes.set(mk(L, b), { key: keyOf(b), mesh: r.mesh, errors: r.errors, warnings: r.warnings }); return r.mesh; }
    /** 3.130.0: every shown body of the layer with its mesh: [{body, mesh, pos, color, metal, rough, name}] */
    async function partsOf(L) {
      const out = [];
      for (const b of membersOf(scOf(L))) { if (b.hidden) continue; const m = await ensureMesh(L, b), lk = b.look || {}; out.push({ body: b, mesh: m, pos: b.pos || [0, 0, 0], rot: b.rot, piv: b.piv, scl: b.scl, color: lk.color, metal: lk.metal, rough: lk.rough, name: b.name || L.name }); }
      return out;
    }
    /** a .glb of the layer: an older one-body layer = its body; a 3D layer = all its shown bodies, each at its place */
    async function glbOf(L) {
      if (!isScene(L)) { const b = act(L), m = await ensureMesh(L); return BD().toGLB(m, { color: b.look.color, metal: b.look.metal, rough: b.look.rough, name: L.name }); }
      return BD().toGLBParts(await partsOf(L), { name: L.name });
    }
    /** kind = stl / glb / step; whole = the whole 3D layer (else the picked body) */
    async function exportAs(kind, L0, whole) {
      const L = L0 || needBody("Export"); if (!L) return;
      try {
        const b = act(L), all = whole && isScene(L);
        let blob, name = (all || !isScene(L) ? L.name : L.name + "_" + (b.name || "body")).replace(/[^\w.-]+/g, "_");
        if (kind === "step") { if (!root.Body3DOCC) throw new Error("STEP needs the OpenCascade engine"); if (all) throw new Error("STEP saves one body at a time - click the body first"); blob = await root.Body3DOCC.step(BD().plan(b, sketchFor(b), K()).job); name += ".step"; }
        else if (all) { const parts = await partsOf(L); blob = new root.Blob([kind === "stl" ? BD().toSTL(BD().mergeMeshes(parts), L.name) : BD().toGLBParts(parts, { name: L.name })], { type: kind === "stl" ? "model/stl" : "model/gltf-binary" }); name += kind === "stl" ? ".stl" : ".glb"; }
        else { const m = await ensureMesh(L); blob = new root.Blob([kind === "stl" ? BD().toSTL(m, L.name) : BD().toGLB(m, { color: b.look.color, metal: b.look.metal, rough: b.look.rough, name: b.name || L.name })], { type: kind === "stl" ? "model/stl" : "model/gltf-binary" }); name += kind === "stl" ? ".stl" : ".glb"; }
        const a = doc.createElement("a"); a.href = root.URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click(); a.remove();
        say(`${name} saved (your downloads)`);
        return { name, size: blob.size };
      } catch (e) { say("Export: " + e.message); return null; }
    }
    /** → Timeline: a .glb into the project's 3D models, a 3D layer at the playhead (ext/timelinedock/m3d.js); a 3D layer goes whole */
    async function toTimeline(L0) {
      const L = L0 || needBody("→ Timeline"); if (!L) return;
      try {
        const glb = await glbOf(L);
        const name = "body_" + L.name.replace(/[^\w-]+/g, "_") + ".glb";
        const r = await fetch("/api/tlcanvas/model?name=" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: glb });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
        if (root.TlM3D && root.TlM3D.add) root.TlM3D.add("model", j.name || name, { x: 0, y: 0 });
        scOf(L).tl = j.name || name;
        say(`${L.name} → the timeline: a 3D layer of ${j.name || name}`);
        return j.name || name;
      } catch (e) { say("→ Timeline: " + e.message); return null; }
    }
    /** the live link: a body sent to the timeline is sent again (same file) and its 3D layers re-baked */
    async function pushTimeline(L) {
      const name = scOf(L).tl; if (!name) return 0;
      const glb = await glbOf(L);
      const r = await fetch("/api/tlcanvas/model?name=" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: glb });
      if (!r.ok) return 0;
      return root.TlBody && root.TlBody.reload ? root.TlBody.reload(name) : 0;
    }
    const tlTimers = new Map();
    function pushSoon(L) { if (!isBody(L) || !scOf(L).tl) return; root.clearTimeout(tlTimers.get(L.id)); tlTimers.set(L.id, root.setTimeout(() => { pushTimeline(L).catch(() => {}); }, 600)); }
    /* ================================ the 🧊 Body tab ================================ */
    const ctl = kx.querySelector('.pcgrp .pctabs [data-tab="kxCtl"]');
    if (ctl) {
      const tabs = ctl.parentElement, holder = tabs.parentElement;
      const b = doc.createElement("button"); b.type = "button"; b.dataset.tab = "kbody"; b.dataset.grp = "props"; b.textContent = "🧊 3D Bodies"; b.title = "The picked 3D layer of bodies (or body layer): its bodies, features, view and look";
      b.hidden = true; b.style.display = "none";                         // 3.244.0 (Tim: "remove ... the 3d bodies tab"): not shown (the panel stays for code)
      b.onclick = () => E.ui.showTab("kbody");
      (tabs.querySelector('[data-tab="ksk"]') || ctl).after(b);
      const body = doc.createElement("div"); body.className = "pcbody kxsec"; body.dataset.body = "kbody"; body.id = "kbodyBody"; holder.appendChild(body);
      const css = doc.createElement("style");
      css.textContent = "#kbodyBody{padding:6px 8px;font-size:11px}#kbodyBody .r{display:flex;gap:4px;align-items:center;margin:3px 0;flex-wrap:wrap}#kbodyBody h5{margin:8px 0 2px;font-size:11px}"
        + "#kbodyBody .ft{display:flex;align-items:center;gap:4px;padding:2px 3px;border-radius:3px;cursor:default}#kbodyBody .ft:hover{background:var(--pc-bg)}#kbodyBody .ft.off .nm{opacity:.45;text-decoration:line-through}"
        + "#kbodyBody .ft .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#kbodyBody .ft.err .nm{color:#e5534b}#kbodyBody .ft button{min-width:0;padding:0 4px}#kbodyBody .msg{color:var(--pc-dim);margin-top:4px;min-height:14px}"
        + "#kbodyBody input[type=range]{flex:1;min-width:70px}#kbodyBody .bdv button{min-width:0;padding:1px 5px}.kxdlg .bdpc{margin-right:6px}"
        + "#kbodyBody .bdb{cursor:pointer}#kbodyBody .bdb.on{background:rgba(245,158,44,.18);outline:1px solid var(--pc-accent,#f59e2c)}#kbodyBody .sw{width:10px;height:10px;border-radius:2px;flex:none;border:1px solid rgba(0,0,0,.4)}#kbodyBody button.on{border-color:var(--pc-accent,#f59e2c);color:var(--pc-accent,#f59e2c)}";
      doc.head.appendChild(css);
      const prev = E.ui.showTab;
      E.ui.showTab = function (id) { const r = prev.apply(this, arguments); if (id === "kbody") paintTab(); return r; };
    }
    function paintTab(msg) {
      const host = $("kbodyBody"); if (!host || !host.classList.contains("on")) return;
      const L = curBody();
      if (!L) { host.innerHTML = '<div class="msg">Pick a 3D layer - or pick a closed vector shape and Layer ▸ 🧊 Extrude Shape… / 🧊 Revolve Shape… (a sketch: the CAD toolbar\'s SOLID ▸ Extrude / Revolve).</div>'; return; }
      const X = scOf(L), body = act(L), sc = isScene(L), m = meshes.get(mk(L, body)), pl = BD().plan(body, sketchFor(body), K()), bad = new Map(pl.errors.concat((m && m.warnings) || []).map((x) => [x.id, x.msg]));
      const info = m && m.mesh ? BD().meshInfo(m.mesh) : null, P = body.pos || [0, 0, 0];
      host.innerHTML = `<div class="r"><b>${esc(L.name)}</b><span class="hint">${sc ? `a 3D layer · ${X.bodies.length} bod${X.bodies.length === 1 ? "y" : "ies"}` : ""}</span></div>`
        + (sc ? "<h5>Bodies</h5>" + X.bodies.map((b, i) => `<div class="ft bdb${b.id === body.id ? " on" : ""}${b.hidden ? " off" : ""}" data-b="${i}" title="Click = pick it · double-click = rename"><input type="checkbox" data-bv="${i}"${b.hidden ? "" : " checked"} title="Shown / hidden"><span class="sw" style="background:${esc((b.look || {}).color || "#b8c4d0")}"></span><span class="nm">${esc(b.name || "Body" + (i + 1))}</span>`
            + `<button class="ghost" data-bo="${i}" title="Out to a 3D layer of its own">⇱</button><button class="ghost" data-bx="${i}" title="Delete this body">✕</button></div>`).join("")
          + `<div class="r"><span>Place</span>${["X", "Y", "Z"].map((a, i) => `<span class="hint">${a}</span><input type="number" step="1" data-bp="${i}" value="${Math.round((+P[i] || 0) * 100) / 100}" style="width:58px">`).join("")}<button class="ghost${moveOn ? " on" : ""}" id="bdMvB" title="Drag the picked body on the canvas (flat to the screen)">✥ Move</button></div>`
          + `<div class="r"><span>Turn</span>${["X", "Y", "Z"].map((a, i) => `<span class="hint">${a}</span><input type="number" step="15" data-br="${i}" value="${Math.round((+(body.rot || [])[i] || 0) * 100) / 100}" style="width:58px">`).join("")}<button class="ghost${turnOn ? " on" : ""}" id="bdTuB" title="Drag on the canvas to turn the picked body round its middle (right / left = round the screen's up axis, up / down = round its side axis)">⟳ Turn</button></div>`
          + `<div class="r"><button class="ghost" id="bdCmb" title="Join / Cut / Intersect bodies of this 3D layer (Fusion's Combine)"${X.bodies.length < 2 ? " disabled" : ""}>⊕ Combine…</button></div>` : "")
        + `<div class="r"><span class="hint">${info ? `${esc(sc ? (body.name || "") + ": " : "")}${info.tris} triangles · volume ${Math.round(m.mesh.volume > 0 ? m.mesh.volume : info.volume)} · ${m.mesh.engine === "blender" ? "Blender" : "OpenCascade"} ${Math.round(m.mesh.ms || 0)} ms` : ""}</span></div>`
        + "<h5>Features</h5>" + body.features.map((f, i) => `<div class="ft${f.off ? " off" : ""}${bad.has(f.id) ? " err" : ""}" data-i="${i}" title="${esc(bad.get(f.id) || "double-click to edit")}"><input type="checkbox" data-on="${i}"${f.off ? "" : " checked"} title="On / off (suppress)"><span class="nm">${esc(featureLabel(f))}</span>`
          + `<button class="ghost" data-up="${i}" title="Earlier">↑</button><button class="ghost" data-dn="${i}" title="Later">↓</button><button class="ghost" data-ed="${i}" title="Edit">✎</button><button class="ghost" data-del="${i}" title="Delete">✕</button></div>`).join("")
        + `<div class="r"><button class="ghost" id="bdTabPar">ƒx Parameters${body.params.length ? " (" + body.params.length + ")" : ""}</button>${body.params.map((p) => `<span class="hint">${esc(p.name)} = ${esc(p.expr)}</span>`).join(" ")}</div>`
        + `<h5>View${sc ? " (the whole 3D layer)" : ""}</h5>` + `<div class="r bdv">${Object.keys(VIEWS).map((k) => `<button class="ghost" data-v="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("")}<button class="ghost${orbitOn ? " on" : ""}" id="bdOrb" title="Drag on the canvas to turn it round (Shift = roll)">🖐 Orbit</button></div>`
        + ["yaw", "pitch", "roll"].map((k) => `<div class="r"><span style="min-width:34px">${{ yaw: "Turn", pitch: "Tilt", roll: "Roll" }[k]}</span><input type="range" min="${k === "pitch" ? -90 : -180}" max="${k === "pitch" ? 90 : 180}" value="${X.view[k] || 0}" data-vw="${k}"><span class="hint">${X.view[k] || 0}°</span></div>`).join("")
        + `<h5>Look${sc ? " (the picked body)" : ""}</h5>` + `<div class="r"><input type="color" id="bdCol" value="${esc(body.look.color)}"><span>Metal</span><input type="range" min="0" max="1" step="0.05" id="bdMet" value="${body.look.metal}"><span>Rough</span><input type="range" min="0" max="1" step="0.05" id="bdRou" value="${body.look.rough}"><label><input type="checkbox" id="bdEdg"${body.look.edges !== false ? " checked" : ""}> edges</label></div>`
        + `<div class="r"><span>Detail</span><select id="bdK">${[1, 2, 3, 4].map((k) => opt(k, X.k || 2, k + " px / unit")).join("")}</select></div>`
        + "<h5>Export</h5>" + `<div class="r">${sc ? '<span class="hint">this body</span>' : ""}<button class="ghost" data-x="stl">STL</button><button class="ghost" data-x="glb">glTF (.glb)</button><button class="ghost" data-x="step">STEP</button>${sc ? "" : '<button class="ghost" id="bdTl">→ Timeline</button>'}</div>`
        + (sc ? '<div class="r"><span class="hint">the whole layer</span><button class="ghost" data-xa="stl">STL</button><button class="ghost" data-xa="glb">glTF (.glb)</button><button class="ghost" id="bdTl">→ Timeline</button></div>' : "")
        + `<div class="msg" id="bdMsg">${esc(msg || lastErr || "")}</div>`;
      const q = (s) => host.querySelector(s);
      const change = (fn, label) => { const b2 = clone(body); fn(b2); commit(L, b2, label); };
      host.querySelectorAll("[data-on]").forEach((x) => { x.onchange = () => change((b2) => { b2.features[+x.dataset.on].off = !x.checked; }, x.checked ? "unsuppress feature" : "suppress feature"); });
      host.querySelectorAll("[data-up]").forEach((x) => { x.onclick = () => { const i = +x.dataset.up; if (i > 0) change((b2) => { const t = b2.features[i]; b2.features[i] = b2.features[i - 1]; b2.features[i - 1] = t; }, "reorder features"); }; });
      host.querySelectorAll("[data-dn]").forEach((x) => { x.onclick = () => { const i = +x.dataset.dn; if (i < body.features.length - 1) change((b2) => { const t = b2.features[i]; b2.features[i] = b2.features[i + 1]; b2.features[i + 1] = t; }, "reorder features"); }; });
      host.querySelectorAll("[data-ed]").forEach((x) => { x.onclick = () => editFeature(L, body.features[+x.dataset.ed]); });
      host.querySelectorAll(".ft[data-i]").forEach((x) => { x.ondblclick = () => editFeature(L, body.features[+x.dataset.i]); });
      host.querySelectorAll("[data-del]").forEach((x) => { x.onclick = () => { if (body.features.length === 1) return say(sc ? "a body needs one feature at least - delete the body instead (✕ in Bodies)" : "a body needs one feature at least - delete the layer instead"); change((b2) => { b2.features.splice(+x.dataset.del, 1); }, "delete feature"); }; });
      if (sc) {
        host.querySelectorAll(".bdb").forEach((x) => {
          x.onclick = (e) => { if (e.target.closest("button,input")) return; pickBody(L, X.bodies[+x.dataset.b].id); };
          x.ondblclick = (e) => { if (e.target.closest("button,input")) return; const b = X.bodies[+x.dataset.b]; E.ui.dialog("Rename the body", `<div class="rw"><span>Name</span><input type="text" id="bdRn" value="${esc(b.name || "")}" spellcheck="false"></div>`, (d) => { const v = d.querySelector("#bdRn").value.trim(); if (!v) return; const b2 = clone(b); b2.name = v; redraw(L, withMember(L, b2), "rename body"); }); };
        });
        host.querySelectorAll("[data-bv]").forEach((x) => { x.onchange = () => { const b2 = clone(X.bodies[+x.dataset.bv]); b2.hidden = !x.checked; if (membersOf(withMember(L, b2)).every((b) => b.hidden)) { x.checked = true; return say("a 3D layer shows one body at least - hide the layer instead"); } redraw(L, withMember(L, b2), x.checked ? "show body" : "hide body"); }; });
        host.querySelectorAll("[data-bx]").forEach((x) => { x.onclick = () => removeBody(L, X.bodies[+x.dataset.bx].id); });
        host.querySelectorAll("[data-bo]").forEach((x) => { x.onclick = () => bodyOut(L, X.bodies[+x.dataset.bo].id); });
        host.querySelectorAll("[data-bp]").forEach((x) => { x.onchange = () => { const b2 = clone(act(L)); b2.pos = [0, 1, 2].map((i) => +host.querySelector(`[data-bp="${i}"]`).value || 0); redraw(L, withMember(L, b2), "place body"); }; });   // all three read together
        q("#bdMvB").onclick = () => { moveOn = !moveOn; if (moveOn) { orbitOn = false; turnOn = false; if (S.tool !== "move") E.setTool("move"); } say(moveOn ? "✥ Move body: drag the picked body on the canvas (flat to the screen) - again to stop" : "Move body off"); paintTab(); };
        q("#bdTuB").onclick = () => { turnOn = !turnOn; if (turnOn) { orbitOn = false; moveOn = false; if (S.tool !== "move") E.setTool("move"); } say(turnOn ? "⟳ Turn body: drag on the canvas to turn the picked body round its middle - again to stop" : "Turn body off"); paintTab(); };
        host.querySelectorAll("[data-br]").forEach((x) => { x.onchange = () => { const b2 = clone(act(L)); b2.rot = [0, 1, 2].map((i) => +host.querySelector(`[data-br="${i}"]`).value || 0); if (!b2.piv) b2.piv = middleOf(L, act(L)); redraw(L, withMember(L, b2), "turn body"); }; });
        q("#bdCmb").onclick = () => combineDialog(L);
        host.querySelectorAll("[data-xa]").forEach((x) => { x.onclick = () => exportAs(x.dataset.xa, L, true); });
      }
      q("#bdTabPar").onclick = () => paramsDialog(L);
      host.querySelectorAll("[data-v]").forEach((x) => { x.onclick = () => setView(VIEWS[x.dataset.v], L); });
      q("#bdOrb").onclick = () => { orbitOn = !orbitOn; if (orbitOn) { moveOn = false; turnOn = false; } paintTab(); say(orbitOn ? "🖐 Orbit: drag on the canvas to turn it (Shift = roll) - again to stop" : "Orbit off"); };
      host.querySelectorAll("[data-vw]").forEach((x) => { x.oninput = () => { x.nextElementSibling.textContent = x.value + "°"; }; x.onchange = () => { const v = Object.assign({}, X.view); v[x.dataset.vw] = +x.value; setView(v, L); }; });
      q("#bdCol").onchange = () => setLook({ color: q("#bdCol").value }, L);
      q("#bdMet").onchange = () => setLook({ metal: +q("#bdMet").value }, L);
      q("#bdRou").onchange = () => setLook({ rough: +q("#bdRou").value }, L);
      q("#bdEdg").onchange = () => setLook({ edges: q("#bdEdg").checked }, L);
      q("#bdK").onchange = () => { const X2 = clone(X); X2.k = +q("#bdK").value; redraw(L, X2, "body detail"); };
      host.querySelectorAll("[data-x]").forEach((x) => { x.onclick = () => exportAs(x.dataset.x, L); });
      q("#bdTl").onclick = () => toTimeline(L);
    }
    E.overlayHooks.push(() => { const host = $("kbodyBody"); const L = curBody(); const k = L ? L.id + ":" + (L.ver || 0) + ":" + (isScene(L) ? L.smart.scene3d.active : "") : "-"; if (host && host.dataset.k !== k) { host.dataset.k = k; paintTab(); } });

    /* ================================ commands + the SOLID tab ================================ */
    const C = E.ui.addCmd, has = () => !!curBody();
    if (C) {
      C("solid.extrude", "Extrude…", "", () => pickProfiles("extrude"), {}, ["Layer", "sketch.profiles", true]);
      C("solid.revolve", "Revolve…", "", () => pickProfiles("revolve"), {}, ["Layer", "solid.extrude"]);
      C("solid.fillet", "Fillet…", "", () => edgeDialog("fillet"), { enabled: has }, ["Layer", "solid.revolve"]);
      C("solid.chamfer", "Chamfer…", "", () => edgeDialog("chamfer"), { enabled: has }, ["Layer", "solid.fillet"]);
      C("solid.shell", "Shell…", "", () => shellDialog(), { enabled: has }, ["Layer", "solid.chamfer"]);
      C("solid.split", "Split Body…", "", () => splitDialog(), { enabled: has }, ["Layer", "solid.shell"]);
      C("solid.params", "Change Parameters…", "", () => paramsDialog(), { enabled: has }, ["Layer", "solid.split"]);
      C("solid.totimeline", "3D Body → Timeline", "", () => toTimeline(), { enabled: has }, ["Layer", "solid.params"]);
      C("solid.combine", "⊕ Combine Bodies…", "", () => combineDialog(), { enabled: () => { const L = curBody(); return !!(L && isScene(L) && L.smart.scene3d.bodies.length > 1); } }, ["Layer", "solid.totimeline"]);
      C("solid.group3d", "🧊 Group into a 3D Layer", "", () => groupLayers(), { enabled: () => !!E.multi && E.multi.list().filter(isBody).length > 1 }, ["Layer", "solid.totimeline"]);
      E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["solid.group3d"]);
    }
    const addTab = () => {
      if (!E.cadBar || !E.cadBar.addTab) return false;
      const I = (root.PCCadBar && root.PCCadBar.ICONS) || {}, sv = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
      const icons = { extrude: sv('<path d="M5 15l7 4 7-4M5 15V9l7-4 7 4v6M12 19v-6M5 9l7 4 7-4"/><path d="M12 2v3"/>'), revolve: sv('<ellipse cx="12" cy="6" rx="7" ry="2.5"/><ellipse cx="12" cy="18" rx="7" ry="2.5"/><path d="M5 6v12M19 6v12"/>'),
        shell: sv('<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M7 9.5l5-2.5 5 2.5v5l-5 2.5-5-2.5z"/>'), split: sv('<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M3 13l18-4" stroke-dasharray="3 2"/>'),
        params: sv('<path d="M9 19c2 0 2-14 5-14M8 11h7"/><path d="M15 15l4 4M19 15l-4 4"/>'), timeline: sv('<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 9h18M8 5v4M13 5v4"/>') };
      E.cadBar.addTab({ id: "solid", label: "Solid", groups: [
        { label: "Create", show: 2, items: [{ id: "b_extrude", label: "Extrude", icon: icons.extrude, key: "E", run: () => pickProfiles("extrude") }, { id: "b_revolve", label: "Revolve", icon: icons.revolve, run: () => pickProfiles("revolve") }] },
        { label: "Modify", show: 4, items: [{ id: "b_fillet", label: "Fillet", icon: I.fillet || "◜", run: () => edgeDialog("fillet"), enabled: has }, { id: "b_chamfer", label: "Chamfer", icon: I.chamfer || "◺", run: () => edgeDialog("chamfer"), enabled: has },
          { id: "b_shell", label: "Shell", icon: icons.shell, run: () => shellDialog(), enabled: has }, { id: "b_split", label: "Split Body", icon: icons.split, run: () => splitDialog(), enabled: has },
          { sep: true }, { id: "b_params", label: "Change Parameters", icon: icons.params, run: () => paramsDialog(), enabled: has }] },
        { label: "View", inline: true, items: Object.keys(VIEWS).map((k) => ({ id: "bv_" + k, label: "View: " + k, icon: { home: "⌂", front: "F", back: "Bk", top: "T", bottom: "Bt", right: "R", left: "L" }[k], run: () => setView(VIEWS[k]), enabled: has }))
          .concat([{ id: "bv_orbit", label: "Orbit (drag the body)", icon: "🖐", run: () => { orbitOn = !orbitOn; say(orbitOn ? "🖐 Orbit: drag the body to turn it (Shift = roll)" : "Orbit off"); paintTab(); }, enabled: has, active: () => orbitOn }]) },
        { label: "Export", show: 1, items: [{ id: "b_tl", label: "→ Timeline", icon: icons.timeline, run: () => toTimeline(), enabled: has }, { id: "b_stl", label: "Export STL", icon: I.dxfout || "⇩", run: () => exportAs("stl"), enabled: has },
          { id: "b_glb", label: "Export glTF (.glb)", icon: I.dxfout || "⇩", run: () => exportAs("glb"), enabled: has }, { id: "b_step", label: "Export STEP", icon: I.dxfout || "⇩", run: () => exportAs("step"), enabled: has },
          { sep: true }, { id: "b_engine", label: "3D engine (Settings ▸ 3D)…", icon: "⚙", run: () => { if (root.Settings3D) root.Settings3D.open(); } }] },
      ] });
      return true;
    };
    if (!addTab()) root.setTimeout(addTab, 300);
    // the tab follows the work: a body picked -> SOLID
    let seenBody = null, lastScene = null;
    E.overlayHooks.push(() => { const L = curBody(), id = L ? L.id : null; if (id !== seenBody) { seenBody = id; if (L && isScene(L)) lastScene = L.id; const sh = L && (isScene(L) || (L.smart.body.features || []).some((f) => f.fromShape)); if (id && !sh && E.cadBar && E.cadBar.ui && E.cadBar.ui.tab() !== "solid") E.cadBar.ui.setTab("solid"); } });   // 3.129.0: a 3D layer made from a vector shape stays out of the CAD bar

    E.body = { isBody, isScene, scenes, sceneOf: (L) => (isBody(L) ? scOf(L) : null), active: (L) => (isBody(L) ? act(L) : null), withMember, commitScene, addBody, pickBody, bodyAt, removeBody, bodyOut, groupLayers, originOnCanvas, pointOnCanvas, placeOnCanvas, middleOf, combineBodies, combineDialog, turnMode: (v) => { if (v != null) { turnOn = !!v; if (turnOn) { orbitOn = false; moveOn = false; } } return turnOn; }, partsOf, glbOf, dragPos,
      lastScene: () => { const L = byId(lastScene); return L && isScene(L) ? L : scenes().slice(-1)[0] || null; }, moveMode: (v) => { if (v != null) { moveOn = !!v; if (moveOn) { orbitOn = false; turnOn = false; } } return moveOn; }, bodies, sketchDialog, pickProfiles, pickDone, picking: () => (pickP ? { type: pickP.type, sketch: pickP.L.id, picked: [...pickP.picked], n: pickP.list.length } : null), cubeAt, paintCube, edgeDialog, shellDialog, splitDialog, paramsDialog, editFeature, commit, newBodyLayer, buildBody, picture, redraw, setView, setLook, exportAs, toTimeline, pushTimeline, meshOf, ensureMesh, checkAll,
      orbit: (v) => { if (v != null) orbitOn = !!v; return orbitOn; }, paintTab, busy: () => busy.size > 0 || pending > 0 || [...live.values()].some((s) => !!s.run), lastError: () => lastErr,
      livePreview, liveEnd, live: (L) => !!(L && live.has(L.id)), cleanCanvas, setLook };
  }
  const PCBody = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCBody;
  else root.PCBody = PCBody;
})(typeof window !== "undefined" ? window : globalThis);
