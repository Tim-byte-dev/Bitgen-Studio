/* bitGen Studio — ext/pushpulldock/ppinspect.js (3.202.0): 🔍 INSPECT A SOLID in the 📏 Sketcher (window.PPInspect / require()).
 * FUSION-GAP item 5 + an idea from forma (claude/PROPOSAL-FORMA-IDEAS.md 3 - its idea only). A solid's panel: 🔍 Inspect opens a
 * box with its size, volume, surface area, centre of mass, mass for a material (PLA … steel - the choice is remembered), the
 * THINNEST WALL (rays inward from points on its surface to the other side: the smallest + a typical one), and - with another
 * solid picked in its list - whether they OVERLAP, TOUCH or how big the GAP is (the nearest points).
 * Everything comes from the solid's last OpenCascade mesh, in the world (mm).
 *
 * Pure (Node: scripts/test-pp320200.js): stats, wall, nearest, inside, relation, MATS.
 */
(function (root) {
  "use strict";
  const MATS = [["pla", "PLA", 1.24], ["petg", "PETG", 1.27], ["abs", "ABS", 1.04], ["resin", "Resin", 1.15], ["alu", "Aluminium", 2.70], ["steel", "Steel", 7.85], ["brass", "Brass", 8.5], ["oak", "Oak", 0.75], ["pine", "Pine", 0.5], ["concrete", "Concrete", 2.4], ["water", "Water", 1.0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]);
  const P = (m, i) => [m.V[3 * i], m.V[3 * i + 1], m.V[3 * i + 2]];
  const tri = (m, k) => [P(m, m.T[3 * k]), P(m, m.T[3 * k + 1]), P(m, m.T[3 * k + 2])];
  const nTris = (m) => Math.floor(m.T.length / 3);
  /** a closed mesh {V flat xyz, T flat indices} -> {volume, area, centre (of mass), min, max, size} */
  function stats(m) {
    let vol = 0, area = 0; const c = [0, 0, 0], mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], m.V[i + k]); mx[k] = Math.max(mx[k], m.V[i + k]); }
    for (let k = 0; k < nTris(m); k++) {
      const [a, b, d] = tri(m, k), v = dot(a, cross(b, d)) / 6; vol += v; area += len(cross(sub(b, a), sub(d, a))) / 2;
      for (let j = 0; j < 3; j++) c[j] += v * (a[j] + b[j] + d[j]) / 4;
    }
    const s = vol < 0 ? -1 : 1;
    return { volume: Math.abs(vol), area, centre: Math.abs(vol) > 1e-12 ? c.map((x) => x / vol) : [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2), min: mn, max: mx, size: mx.map((x, k) => x - mn[k]), outward: s > 0 };
  }
  /** a ray (o, d) against triangle k -> t | null (Möller-Trumbore) */
  function hit(m, k, o, d) {
    const [a, b, c] = tri(m, k), e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = dot(e1, p); if (Math.abs(det) < 1e-14) return null;
    const iv = 1 / det, s = sub(o, a), u = dot(s, p) * iv; if (u < -1e-9 || u > 1 + 1e-9) return null;
    const q = cross(s, e1), v = dot(d, q) * iv; if (v < -1e-9 || u + v > 1 + 1e-9) return null;
    const t = dot(e2, q) * iv; return t > 0 ? t : null;
  }
  /** the wall thickness: from up to n points (triangle middles, spread over the mesh) straight inward to the far side ->
      {min, typical (the median), samples} | null */
  function wall(m, n = 300) {
    const N = nTris(m); if (!N) return null; const st = stats(m), sgn = st.outward ? 1 : -1, out = [], step = Math.max(1, Math.floor(N / n));
    for (let k = 0; k < N; k += step) {
      const [a, b, c] = tri(m, k), nr = cross(sub(b, a), sub(c, a)), L = len(nr); if (L < 1e-12) continue;
      const d = nr.map((x) => -sgn * x / L), o = [0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3 + d[j] * 1e-6);
      let best = Infinity; for (let j = 0; j < N; j++) { if (j === k) continue; const t = hit(m, j, o, d); if (t != null && t > 1e-6 && t < best) best = t; }
      if (Number.isFinite(best)) out.push(best + 1e-6);                 // the start was 1 µm inside
    }
    if (!out.length) return null; out.sort((x, y) => x - y);
    return { min: out[0], typical: out[Math.floor(out.length / 2)], samples: out.length };
  }
  /** the nearest point of triangle (a, b, c) to p -> squared distance (Ericson's closest-point test) */
  function d2tri(p, a, b, c) {
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return dot(ap, ap);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return dot(bp, bp);
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3), q = sub(p, [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]); return dot(q, q); }
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return dot(cp, cp);
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6), q = sub(p, [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]); return dot(q, q); }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)), bc = sub(c, b), q = sub(p, [b[0] + bc[0] * w, b[1] + bc[1] * w, b[2] + bc[2] * w]); return dot(q, q); }
    const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn, q = sub(p, [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]); return dot(q, q);
  }
  /** the nearest distance between two meshes (each one's corners + edge middles to the other's triangles; boxes prune) */
  function nearest(A, B) {
    const pts = (m) => { const o = []; for (let i = 0; i < m.V.length; i += 3) o.push([m.V[i], m.V[i + 1], m.V[i + 2]]); for (let k = 0; k < nTris(m); k++) { const [a, b, c] = tri(m, k); o.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2], [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2, (c[2] + a[2]) / 2]); } return o; };
    const boxes = (m) => { const o = []; for (let k = 0; k < nTris(m); k++) { const t = tri(m, k); o.push({ t, mn: [0, 1, 2].map((j) => Math.min(t[0][j], t[1][j], t[2][j])), mx: [0, 1, 2].map((j) => Math.max(t[0][j], t[1][j], t[2][j])) }); } return o; };
    let best = Infinity;
    const one = (from, to) => { const bx = boxes(to); for (const p of pts(from)) for (const x of bx) {
      const gx = Math.max(0, x.mn[0] - p[0], p[0] - x.mx[0]), gy = Math.max(0, x.mn[1] - p[1], p[1] - x.mx[1]), gz = Math.max(0, x.mn[2] - p[2], p[2] - x.mx[2]);
      if (gx * gx + gy * gy + gz * gz >= best) continue; const d = d2tri(p, x.t[0], x.t[1], x.t[2]); if (d < best) best = d; } };
    one(A, B); one(B, A);
    return Math.sqrt(best);
  }
  /** is p inside the closed mesh (a slanted ray, the crossings counted) */
  function inside(p, m) {
    const d = [0.5773, 0.5774, 0.5775], l = len(d), dd = d.map((x) => x / l); let n = 0;
    for (let k = 0; k < nTris(m); k++) if (hit(m, k, p, dd) != null) n++;
    return n % 2 === 1;
  }
  /** two solids -> {kind: "overlap" | "touch" | "gap", gap (mm)} - touching = nearer than tol, overlapping = a corner or an edge
      middle of one is inside the other */
  function relation(A, B, tol = 0.01) {
    const d = nearest(A, B);
    const onSurf = (q, Y) => { for (let k = 0; k < nTris(Y); k++) { const [a, b, c] = tri(Y, k); if (d2tri(q, a, b, c) <= tol * tol) return true; } return false; };   // a point ON the other's surface is not inside it
    const someInside = (X, Y) => { for (let k = 0; k < nTris(X); k++) { const [a, b, c] = tri(X, k); for (const q of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]]) if (inside(q, Y) && !onSurf(q, Y)) return true; } return false; };
    if (d <= tol && (someInside(A, B) || someInside(B, A))) return { kind: "overlap", gap: 0 };
    if (d <= tol) return { kind: "touch", gap: 0 };
    if (someInside(A, B) || someInside(B, A)) return { kind: "overlap", gap: 0 };   // one wholly inside the other
    return { kind: "gap", gap: d };
  }
  /** 3.203.0 🖨 overhangs for printing with `down` as the build direction's opposite (unit, default -Z): the area of faces that
      face down more than `deg` from straight up, leaving out the faces lying on the bed (the lowest level) -> {area, pct, total} */
  function overhang(m, down = [0, 0, -1], deg = 45) {
    const up = down.map((x) => -x), st = stats(m), sgn = st.outward ? 1 : -1, lim = Math.cos((90 + deg) * Math.PI / 180);   // facing more downward than (90 + deg)° from up
    let lo = Infinity; for (let i = 0; i < m.V.length; i += 3) lo = Math.min(lo, m.V[i] * up[0] + m.V[i + 1] * up[1] + m.V[i + 2] * up[2]);
    const tolZ = Math.max(1e-6, len(st.size) * 1e-6); let area = 0, total = 0;
    for (let k = 0; k < nTris(m); k++) {
      const [a, b, c] = tri(m, k), nr = cross(sub(b, a), sub(c, a)), L = len(nr); if (L < 1e-12) continue;
      const A = L / 2, cz = dot(nr, up) * sgn / L; total += A;
      const onBed = [a, b, c].every((q) => Math.abs(dot(q, up) - lo) <= tolZ);
      if (cz < lim - 1e-9 && !onBed) area += A;
    }
    return { area, pct: total ? area / total * 100 : 0, total };
  }
  const SIDES = [["-Z", [0, 0, -1]], ["+Z", [0, 0, 1]], ["-X", [-1, 0, 0]], ["+X", [1, 0, 0]], ["-Y", [0, -1, 0]], ["+Y", [0, 1, 0]]];
  /** the side to lay it on: of the six, the least overhang (then the biggest footprint on the bed) -> {side, down, area, all} */
  function bestDown(m, deg = 45) {
    const all = SIDES.map(([side, down]) => {
      const o = overhang(m, down, deg), up = down.map((x) => -x); let lo = Infinity; for (let i = 0; i < m.V.length; i += 3) lo = Math.min(lo, m.V[i] * up[0] + m.V[i + 1] * up[1] + m.V[i + 2] * up[2]);
      let foot = 0; for (let k = 0; k < nTris(m); k++) { const t = tri(m, k); if (t.every((q) => Math.abs(dot(q, up) - lo) <= 1e-6)) foot += len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2; }
      return { side, down, area: o.area, foot };
    });
    const best = all.slice().sort((x, y) => (x.area - y.area) || (y.foot - x.foot))[0];
    return Object.assign({ all }, best);
  }
  const pure = { stats, wall, nearest, inside, relation, MATS, d2tri, overhang, bestDown, SIDES };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const ST = () => (root.H3PushPull ? root.H3PushPull.state : null), SO = () => root.PPSolid, KEY = "h3.ppinspect.mat", KEYW = "h3.ppinspect.minwall";
  const minWallNow = () => { try { const v = parseFloat(root.localStorage.getItem(KEYW)); return [0.4, 0.8, 1.2, 2].includes(v) ? v : 0.8; } catch (e) { return 0.8; } };
  const U = { open: new Set(), memo: new Map(), with: {} };
  const matNow = () => { try { const k = root.localStorage.getItem(KEY); return MATS.find((m) => m[0] === k) || MATS[0]; } catch (e) { return MATS[0]; } };
  /** a solid's mesh in the world, mm -> {V, T} | null (not read yet) */
  function worldMesh(so) {
    const m = SO() && SO().meshCached(so); if (!m || !m.vertices || !m.triangles) return null;
    const V = new Float64Array(m.vertices.length); for (let i = 0; i < m.vertices.length; i += 3) { const w = SO().toWorld(so.fr, [m.vertices[i], m.vertices[i + 1], m.vertices[i + 2]]); V[i] = w[0] * 1000; V[i + 1] = w[1] * 1000; V[i + 2] = w[2] * 1000; }
    return { V, T: m.triangles };
  }
  /** the facts (kept until the solid changes) */
  function factsOf(so) {
    const key = so.id + ":" + JSON.stringify(so.body) + ":" + JSON.stringify(so.fr), got = U.memo.get(so.id); if (got && got.key === key) return got.f;
    const m = worldMesh(so); if (!m) return null;
    const f = Object.assign(stats(m), { wall: wall(m) }); U.memo.set(so.id, { key, f, m }); return f;
  }
  const fmtL = (mm) => (Math.abs(mm) >= 1000 ? (+(mm / 1000).toFixed(3)) + " m" : Math.abs(mm) >= 10 ? (+(mm / 10).toFixed(2)) + " cm" : (+mm.toFixed(2)) + " mm");
  const fmtV = (mm3) => (mm3 >= 1e8 ? (+(mm3 / 1e9).toFixed(4)) + " m³" : (+(mm3 / 1000).toFixed(2)) + " cm³");
  const fmtM = (g) => (g >= 1000 ? (+(g / 1000).toFixed(3)) + " kg" : (+g.toFixed(1)) + " g");
  /** the panel row: 🔍 Inspect, and the box when open */
  function panel(b, so) {
    const doc = root.document, row = doc.createElement("div"); row.className = "sb";
    const bt = doc.createElement("button"); bt.type = "button"; bt.className = "ghost" + (U.open.has(so.id) ? " on" : ""); bt.dataset.inspect = "1"; bt.textContent = "🔍 Inspect";
    bt.title = "Its size, volume, mass, centre of mass, thinnest wall - and how near another solid is";
    bt.onclick = () => { if (U.open.has(so.id)) U.open.delete(so.id); else U.open.add(so.id); if (SO()) SO().paint(); };
    row.appendChild(bt); b.appendChild(row);
    if (!U.open.has(so.id)) return;
    const box = doc.createElement("div"); box.id = "ppInspect"; box.style.cssText = "font-size:12px;line-height:1.55;padding:4px 6px;border:1px solid var(--line,#444);border-radius:4px;margin:2px 0 4px";
    const f = factsOf(so); if (!f && SO() && SO().heavy && SO().heavy(so)) { box.textContent = "◇ Read its faces and edges first (above) - " + SO().long(so); b.appendChild(box); return; } if (!f) { box.textContent = "⏳ reading the solid…"; b.appendChild(box); if (SO() && SO().buildMesh) Promise.resolve(SO().buildMesh(so)).then(() => SO().paint()).catch(() => {}); return; }
    const own = root.PPMaterials && root.PPMaterials.get(so.pm);   // 3.321.0: the solid's ◈ material first; the list below = "what if it were …"
    if (own) { const d0 = doc.createElement("div"); d0.textContent = "Mass: " + fmtM(f.volume / 1000 * own.density) + " - its material, " + own.name + " (" + own.density + " g/cm³)"; d0.className = "ppownmass"; box.appendChild(d0); }
    const mat = matNow(), mass = f.volume / 1000 * mat[2], line = (t) => { const d = doc.createElement("div"); d.textContent = t; box.appendChild(d); return d; };
    line("Size: " + f.size.map(fmtL).join(" × "));
    line("Volume: " + fmtV(f.volume) + " · surface " + (+(f.area / 100).toFixed(2)) + " cm²");
    const ml = line((own ? "…if it were " : "Mass: ") + fmtM(mass) + " in ");
    const sel = doc.createElement("select"); sel.dataset.ownkeys = "1"; MATS.forEach(([k, t, d]) => { const o = doc.createElement("option"); o.value = k; o.textContent = t + " (" + d + " g/cm³)"; o.selected = k === mat[0]; sel.appendChild(o); });
    sel.onchange = () => { try { root.localStorage.setItem(KEY, sel.value); } catch (e) { /* fine */ } if (SO()) SO().paint(); }; ml.appendChild(sel);
    line("Centre of mass: " + f.centre.map((x) => (+x.toFixed(1))).join(", ") + " mm");
    line(f.wall ? "Thinnest wall: " + fmtL(f.wall.min) + " (typical " + fmtL(f.wall.typical) + ")" : "Thinnest wall: -");
    // 3.203.0 🖨 print checks (as it stands: -Z down)
    const mw = minWallNow(), U0 = U.memo.get(so.id), oh = U0 ? (U0.oh || (U0.oh = overhang(U0.m))) : null, bd = U0 ? (U0.bd || (U0.bd = bestDown(U0.m))) : null;
    const pl = line("🖨 Print: "); pl.dataset.print = "1";
    const thin = f.wall && f.wall.min < mw - 1e-9;
    const pw = doc.createElement("span"); pw.textContent = (thin ? "⚠ a wall " + fmtL(f.wall.min) + " - under " : "✓ walls ≥ ") ; pl.appendChild(pw);
    const ms = doc.createElement("select"); ms.dataset.ownkeys = "1"; ms.dataset.minWall = "1"; [0.4, 0.8, 1.2, 2].forEach((v) => { const o = doc.createElement("option"); o.value = String(v); o.textContent = v + " mm"; o.selected = v === mw; ms.appendChild(o); });
    ms.onchange = () => { try { root.localStorage.setItem(KEYW, ms.value); } catch (e) { /* fine */ } if (SO()) SO().paint(); }; pl.appendChild(ms);
    if (oh) { const ol = line(oh.area > 1e-6 ? "⚠ overhang over 45°: " + (+(oh.area / 100).toFixed(2)) + " cm² (" + (+oh.pct.toFixed(1)) + "% of it) - needs supports as it stands" : "✓ no overhang over 45° as it stands"); ol.dataset.overhang = String(+oh.area.toFixed(3)); }
    if (bd) { const bl = line("Best side down: " + bd.side + (bd.side === "-Z" ? " (as it stands)" : "") + (bd.area > 1e-6 ? " - still " + (+(bd.area / 100).toFixed(2)) + " cm² over 45°" : " - no overhang")); bl.dataset.bestDown = bd.side; }
    const others = (ST().M.solids || []).filter((x) => x !== so);
    if (others.length) {
      const wl = line("Near: "), ws = doc.createElement("select"); ws.dataset.ownkeys = "1"; ws.dataset.inspectWith = "1";
      [["", "- another solid -"]].concat(others.map((x) => [String(x.id), x.name])).forEach(([v, t]) => { const o = doc.createElement("option"); o.value = v; o.textContent = t; o.selected = String(U.with[so.id] || "") === v; ws.appendChild(o); });
      ws.onchange = () => { U.with[so.id] = ws.value; if (SO()) SO().paint(); }; wl.appendChild(ws);
      const other = others.find((x) => String(x.id) === String(U.with[so.id] || ""));
      if (other) {
        const fo = factsOf(other), A = U.memo.get(so.id), B = U.memo.get(other.id);
        const r = fo && A && B ? relation(A.m, B.m) : null;
        const rl = line(r ? (r.kind === "overlap" ? "⚠ " + other.name + " OVERLAPS it" : r.kind === "touch" ? "▣ " + other.name + " touches it" : "↔ gap to " + other.name + ": " + fmtL(r.gap)) : "⏳ reading " + other.name + "…");
        rl.dataset.relation = r ? r.kind : "";
      }
    }
    b.appendChild(box);
  }
  root.PPInspect = Object.assign({}, pure, { state: U, panel, factsOf, worldMesh });
})(typeof window !== "undefined" ? window : globalThis);
