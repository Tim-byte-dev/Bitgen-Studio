/* pcblend.js — BLEND AND CONTOUR (3.97.0), window.PCBlend.
 *
 * Tim (verbatim): "next please" - docs/CORELDRAW-GAP.md Round B item 1 (vector effects: Blend + Contour).
 *
 *   BLEND TOOL (the Gradient group, G): press on one vector shape and drag to another - the shapes in between appear:
 *     outline and colours morph from the first to the second in Steps (the bar), Acceleration bunches them toward one
 *     end. The blend is a layer of its own (between the two) and it FOLLOWS them: move, reshape or recolour either end
 *     and it is drawn again. The bar: Steps, Acceleration, ⤓ Separate (each step a shape layer of its own), ✕ Remove.
 *     L.vblend = {a, b (the end layers' ids), steps, accel, A, B (their outlines + colours, kept up to date)}.
 *   CONTOUR TOOL (the Gradient group): press in a shape / text / picture and drag out of it = rings round it OUTSIDE,
 *     drag in = rings INSIDE; the bar: Outside / Inside / To centre, Steps, Offset (px between the rings), the End
 *     colour (the rings go from the object's colour to it), ✕ Remove. styles.contour {on, dir, steps, offset, color} -
 *     pcdoc.styled draws it (from a distance field of the layer's own shape - exact rings, any shape).
 * 3.109.0 (Tim: "finish up the corel gap please") BLEND ALONG A PATH: the bar's Path picks a line / curve / shape - the
 *   steps are spread along it (by length; Acceleration still bunches them), ⟳ Rotate turns each with the path, ⤒ Ends
 *   puts the two ends on the path's start and end. The blend follows the path too. vblend.path = its id, .rot, .P (its
 *   outline, kept up to date).
 * 3.225.0 (Tim: "are u able to fix the blend in image-editor tools, allow the blend layers to be picked , moved or rotated,allow
 *   user to drag contour center in contour tool"):
 *   - a BLEND is one object: a click on its steps picks it (the Move tool's frame / handles round the steps AND the two ends -
 *     boxOf), a drag moves it, the handles turn / scale / skew it - the two ends (and its path) are what moves
 *     (E.linkedLayers -> the core's withLinked, pcdockers' xformLayer, pchandles' preview) and the steps are drawn again
 *     from them (one undo step). A click on an end still picks that end alone (it can be edited as before).
 *   - the CONTOUR's centre: with the Contour tool on a layer with a contour, a ⌖ handle sits on its centre (the middle of the
 *     content; the inner ring with Inside / To centre, the outer ring with Outside); dragging it slides the rings toward it -
 *     ring k by k/n of the way, so the last ring is centred on the handle (a tunnel / an extruded look); live, one undo step;
 *     the bar's ⌖ Re-centre puts it back. styles.contour.dx / dy (px; 0 = as before).
 * Pure (Node: scripts/test-ie39700.js): resample, align, lerpPoly, lerpHex, accelT, polyOf, edt, contourPixels;
 *   (scripts/test-ie310900.js) pointAt, along; (scripts/test-ie322500.js) stepsBox, linkedIds, contourPixels' dx / dy.
 */
(function (root) {
  "use strict";
  const Q = (typeof module !== "undefined" && module.exports) ? require("./pcpath.js") : root.PCPath;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = (v) => Math.round(v * 100) / 100;

  /* ================================ blend - pure ================================ */
  /** a polygon resampled to n points evenly along its length (closed: round the loop) */
  function resample(pts, n, closed) {
    const P = closed ? pts.concat([pts[0]]) : pts.slice(), cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1] || 1, out = [], N = closed ? n : n - 1;
    let j = 1;
    for (let k = 0; k < n; k++) {
      const s = (k / N) * L; while (j < P.length - 1 && cum[j] < s) j++;
      const a = P[j - 1], b = P[j], u = (s - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    return out;
  }
  const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  /** b turned to a's direction and start (closed: the rotation with the least travel) */
  function align(a, b, closed) {
    if (!closed) return Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) + Math.hypot(a[a.length - 1][0] - b[b.length - 1][0], a[a.length - 1][1] - b[b.length - 1][1]) > Math.hypot(a[0][0] - b[b.length - 1][0], a[0][1] - b[b.length - 1][1]) + Math.hypot(a[a.length - 1][0] - b[0][0], a[a.length - 1][1] - b[0][1]) ? b.slice().reverse() : b;
    let B = Math.sign(area(a)) !== Math.sign(area(b)) ? b.slice().reverse() : b.slice();
    const ca = a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), cb = B.reduce((s, p) => [s[0] + p[0] / B.length, s[1] + p[1] / B.length], [0, 0]);
    let best = 0, bd = Infinity; const n = a.length;
    for (let k = 0; k < n; k++) { let d = 0; for (let i = 0; i < n; i += 4) { const p = a[i], q = B[(i + k) % n]; d += Math.hypot((p[0] - ca[0]) - (q[0] - cb[0]), (p[1] - ca[1]) - (q[1] - cb[1])); } if (d < bd) { bd = d; best = k; } }
    return B.slice(best).concat(B.slice(0, best));
  }
  const lerpPoly = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
  function lerpHex(a, b, t) { const pa = parseInt(String(a || "#000000").slice(1), 16) || 0, pb = parseInt(String(b || "#000000").slice(1), 16) || 0; const ch = (n, s) => (n >> s) & 255; return "#" + [16, 8, 0].map((s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t).toString(16).padStart(2, "0")).join(""); }
  /** acceleration -100..100 bunches the steps toward the start (+) or the end (-) */
  function accelT(t, accel) { const a = clamp(+accel || 0, -100, 100) / 100; return a >= 0 ? Math.pow(t, 1 + a * 2) : 1 - Math.pow(1 - t, 1 - a * 2); }
  /** a vector shape's outline for blending: {pts (resampled), closed, fill, fillOn, stroke, strokeW, strokeOn} */
  function polyOf(s, n) {
    if (!s || !Q) return null;
    const p = s.kind === "path" ? s.path : Q.fromShape(s); if (!p || !p.subs) return null;
    let best = null, ba = -1;
    for (const q of p.subs) { if (!q.pts || q.pts.length < 2) continue; const f = Q.flatten(q, 0.5); const a = Math.abs(area(f)) + (q.closed ? 1e6 : 0); if (a > ba) { ba = a; best = { f, closed: !!q.closed }; } }
    if (!best || best.f.length < 2) return null;
    return { pts: resample(best.f, n || 160, best.closed).map(([x, y]) => [r2(x), r2(y)]), closed: best.closed, fill: s.fill || "#000000", fillOn: s.fillOn !== false && best.closed, stroke: s.stroke || "#000000", strokeW: s.strokeOn ? +s.strokeW || 0 : 0 };
  }
  /** the steps: [{pts, fill, stroke, strokeW, fillOn}] between A and B */
  function steps(A, B, n, accel) {
    if (!A || !B) return [];
    const b = align(A.pts, B.pts, A.closed && B.closed), out = [], N = Math.max(1, Math.min(500, Math.round(n)));
    for (let k = 1; k <= N; k++) {
      const t = accelT(k / (N + 1), accel);
      out.push({ t, pts: lerpPoly(A.pts, b, t), closed: A.closed && B.closed, fill: lerpHex(A.fill, B.fill, t), fillOn: A.fillOn || B.fillOn, stroke: lerpHex(A.stroke, B.stroke, t), strokeW: A.strokeW + (B.strokeW - A.strokeW) * t });
    }
    return out;
  }
  /** a point on a polyline at fraction t of its length -> {x, y, a (the tangent's angle)} */
  function pointAt(P, t) {
    const pts = P.closed ? P.pts.concat([P.pts[0]]) : P.pts, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1] || 1, s = clamp(t, 0, 1) * L; let i = 1; while (i < pts.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i], seg = (cum[i] - cum[i - 1]) || 1, u = clamp((s - cum[i - 1]) / seg, 0, 1);
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  const centroid = (pts) => { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; };
  /** the steps moved onto a path: each step's middle at its t along the path; rot = turned with the path (from its start) */
  function along(list, P, rot) {
    if (!P || !P.pts || P.pts.length < 2) return list;
    const a0 = pointAt(P, 0).a;
    return list.map((s) => {
      const q = pointAt(P, s.t), [cx, cy] = centroid(s.pts), da = rot ? q.a - a0 : 0, c = Math.cos(da), sn = Math.sin(da);
      return Object.assign({}, s, { pts: s.pts.map(([x, y]) => { const dx = x - cx, dy = y - cy; return [r2(q.x + dx * c - dy * sn), r2(q.y + dx * sn + dy * c)]; }) });
    });
  }
  /** the blend's steps as drawn (along its path when it has one) */
  const laid = (v) => { const l = steps(v.A, v.B, v.steps, v.accel); return v.path && v.P ? along(l, v.P, v.rot) : l; };
  /** 3.225.0: the box round the drawn steps (stroke included) -> {x, y, w, h} | null */
  function stepsBox(v) {
    if (!v || !v.A || !v.B) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of laid(v)) { const h = (s.strokeW || 0) / 2; for (const [x, y] of s.pts) { if (x - h < x0) x0 = x - h; if (y - h < y0) y0 = y - h; if (x + h > x1) x1 = x + h; if (y + h > y1) y1 = y + h; } }
    return x1 >= x0 ? { x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0) } : null;
  }
  /** 3.225.0: the ids that move with a blend layer - its two ends and its path (when it has one) */
  const linkedIds = (L) => (L && L.vblend ? [L.vblend.a, L.vblend.b, L.vblend.path].filter((x) => x != null && x !== "") : []);
  function draw(g, L) {
    const v = L && L.vblend; if (!v || !v.A || !v.B) return;
    for (const s of laid(v)) {
      g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (s.closed) g.closePath();
      if (s.fillOn && s.closed) { g.fillStyle = s.fill; g.fill(); }
      if (s.strokeW > 0.05 || !s.closed) { g.lineWidth = Math.max(0.5, s.strokeW); g.strokeStyle = s.strokeW > 0.05 ? s.stroke : s.fill; g.lineJoin = "round"; g.stroke(); }
    }
  }

  /* ================================ contour - pure ================================ */
  /** exact Euclidean distance transform (Felzenszwalb): f = 0 where inside, Infinity elsewhere -> distances (W x H) */
  function edt(f, W, H) {
    const INF = 1e20, d = new Float64Array(W * H), row = new Float64Array(Math.max(W, H)), out = new Float64Array(Math.max(W, H)), v = new Int32Array(Math.max(W, H)), z = new Float64Array(Math.max(W, H) + 1);
    const one = (n) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = ((row[q] + q * q) - (row[p] + p * p)) / (2 * q - 2 * p); if (s <= z[k]) k--; else break; } while (k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out[q] = (q - v[k]) * (q - v[k]) + row[v[k]]; } };
    for (let i = 0; i < W * H; i++) d[i] = f[i] ? 0 : INF;
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) row[y] = d[y * W + x]; one(H); for (let y = 0; y < H; y++) d[y * W + x] = out[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) row[x] = d[y * W + x]; one(W); for (let x = 0; x < W; x++) d[y * W + x] = Math.sqrt(out[x]); }
    return d;
  }
  const hexRgb = (h) => { const n = parseInt(String(h || "#000000").slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** the contour's pixels (RGBA, W x H) from the shape's alpha (Uint8 W x H, > 127 = inside): outside rings / inside rings */
  function contourPixels(alpha, W, H, c) {
    const dir = c.dir === "inside" || c.dir === "center" ? "in" : "out", off = Math.max(0.5, +c.offset || 6), out = new Uint8ClampedArray(W * H * 4);
    const inside = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) inside[i] = alpha[i] > 127 ? 1 : 0;
    const d = edt(dir === "out" ? inside : inside.map((x) => 1 - x), W, H);
    let n = Math.max(1, Math.round(+c.steps || 5));
    if (c.dir === "center") { let m = 0; for (let i = 0; i < W * H; i++) if (inside[i] && d[i] > m) m = d[i]; n = Math.max(1, Math.ceil(m / off)); }
    const A = hexRgb(c.from || "#000000"), B = hexRgb(c.color || "#ffffff");
    const sx = +c.dx || 0, sy = +c.dy || 0;
    if (sx || sy) {
      // 3.225.0: the centre dragged - ring k is the offset outline moved k/n of (dx, dy): painted outermost first, each over the
      // last (inside: clipped to the shape; outside: the shape's own pixels left to the content above it)
      const at = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X < 0 || Y < 0 || X >= W || Y >= H ? -1 : d[Y * W + X]; };
      const order = []; for (let k = 1; k <= n; k++) order.push(k); if (dir === "out") order.reverse();
      for (const k of order) {
        const t = k / n, ox = sx * t, oy = sy * t, r = A[0] + (B[0] - A[0]) * t, gg = A[1] + (B[1] - A[1]) * t, bb = A[2] + (B[2] - A[2]) * t;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (dir === "out" ? inside[i] : !inside[i]) continue;
          const ds = at(x - ox, y - oy);
          if (dir === "out" ? !(ds >= 0 && ds <= k * off + 0.5) : !(ds >= k * off - 0.5)) continue;
          const o = i * 4; out[o] = r; out[o + 1] = gg; out[o + 2] = bb; out[o + 3] = 255;
        }
      }
      return { data: out, rings: n };
    }
    for (let i = 0; i < W * H; i++) {
      const di = d[i];
      if (dir === "out") { if (inside[i] || di > n * off + 0.5) continue; }
      else if (!inside[i] || di < off - 0.5) continue;
      const k = dir === "out" ? Math.min(n, Math.max(1, Math.ceil(di / off - 1e-9))) : Math.min(n, Math.floor(di / off + 1e-9));
      const t = n > 0 ? k / n : 1, o = i * 4;
      out[o] = A[0] + (B[0] - A[0]) * t; out[o + 1] = A[1] + (B[1] - A[1]) * t; out[o + 2] = A[2] + (B[2] - A[2]) * t;
      out[o + 3] = dir === "out" && di > n * off - 0.5 ? Math.round(255 * clamp(n * off + 0.5 - di, 0, 1)) : 255;
    }
    return { data: out, rings: n };
  }
  /** pcdoc.styled: the contour drawn round (behind) or inside (over) the layer's content */
  function contourCanvas(env, content, c, W, H) {
    const g0 = content.getContext("2d"), src = g0.getImageData(0, 0, W, H).data;
    // the work area: the content's box + the rings' reach (outside)
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (src[(y * W + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const reach = c.dir === "outside" || !c.dir ? Math.ceil((+c.steps || 5) * (+c.offset || 6) + Math.hypot(+c.dx || 0, +c.dy || 0)) + 3 : 2;   // 3.225.0: + the centre's shift
    const bx = Math.max(0, x0 - reach), by = Math.max(0, y0 - reach), bw = Math.min(W, x1 + 2 + reach) - bx, bh = Math.min(H, y1 + 2 + reach) - by;
    const a = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) a[y * bw + x] = src[((y + by) * W + x + bx) * 4 + 3];
    const r = contourPixels(a, bw, bh, c), cv = env.newCanvas(W, H), cg = cv.getContext("2d"), id = cg.createImageData(bw, bh);
    id.data.set(r.data); cg.putImageData(id, bx, by);
    return cv;
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, T = E.tools;
    if (!T || !D || !Q) return;
    const isVec = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend);
    const byId = (id) => S.layers.find((x) => x.id === id);
    /** the blend's ends kept up to date (their outlines / colours) - a changed end redraws the blend */
    function refresh(L, force) {
      const v = L.vblend, A = byId(v.a), B = byId(v.b); if (!A || !B) return false;
      if (force) v.key = "";                                           // 3.225.0: its ends were moved / turned in place
      const Pa = v.path ? byId(v.path) : null;   // 3.109.0: the path it runs along (gone = straight again)
      const key = (A.ver || 0) + ":" + (B.ver || 0) + ":" + (Pa ? Pa.ver || 0 : "-") + ":" + JSON.stringify([A.shape && [A.shape.x, A.shape.y, A.shape.w, A.shape.h], B.shape && [B.shape.x, B.shape.y, B.shape.w, B.shape.h], Pa && Pa.shape && [Pa.shape.x, Pa.shape.y, Pa.shape.w, Pa.shape.h]]);
      if (v.key === key && v.A && v.B) return false;
      v.A = polyOf(A.shape); v.B = polyOf(B.shape); v.P = Pa && Pa.shape ? polyOf(Pa.shape, 400) : null; v.key = key; D.rasterize(L);
      L.ver = (L.ver || 0) + 1;                                        // 3.225.0: the frames / handles' caches see it moved
      return true;
    }
    /* 3.225.0: a blend is ONE object - its ends (and path) move / turn with it (the core's withLinked, pcdockers, pchandles) */
    E.linkedLayers = (L) => linkedIds(L).map(byId).filter(Boolean);
    function boxOf(L, boxFn) {
      const bs = [stepsBox(L.vblend)].concat(E.linkedLayers(L).filter((x) => x.visible !== false).map((x) => (boxFn ? boxFn(x) : null))).filter((b) => b && b.w >= 0 && b.h >= 0);
      if (!bs.length) return null;
      const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y)), x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    let busy = false;
    const rf = E.refresh;
    E.refresh = function () { if (!busy) { busy = true; try { for (const L of S.layers) if (L.vblend) refresh(L); } catch (e) { /* fine */ } busy = false; } return rf.apply(this, arguments); };

    /* ---- the Blend tool */
    let bd = null;
    const blendOf = () => { const L = E.layer(); return L && L.vblend ? L : null; };
    T.blend = {
      id: "blend", name: "Blend", cursor: "crosshair",
      options() {
        const L = blendOf();
        if (!L) return `<span style="color:var(--pc-dim)">Press on one vector shape and drag to another - the shapes in between appear</span>`;
        const v = L.vblend;
        return `<label title="How many shapes in between">Steps <input type="number" id="blN" min="1" max="500" value="${v.steps}" style="width:52px"></label>`
          + `<label title="Bunch the steps toward the start (+) or the end (-)">Acceleration <input type="range" id="blAc" min="-100" max="100" value="${v.accel || 0}" style="width:90px"> <span id="blAcV">${v.accel || 0}</span></label>`
          + `<span class="sep"></span><label title="Spread the steps along a line, curve or shape (3.109.0)">Path <select id="blPath" style="max-width:130px"><option value="">(straight)</option>${S.layers.filter((x) => x !== L && x.id !== v.a && x.id !== v.b && isVec(x)).map((x) => `<option value="${x.id}"${x.id === v.path ? " selected" : ""}>${String(x.name).replace(/[<>&"]/g, "")}</option>`).join("")}</select></label>`
          + (v.path ? `<button type="button" class="ghost${v.rot ? " on" : ""}" id="blRot" title="Each step turns with the path">⟳ Rotate</button><button type="button" class="ghost" id="blEnds" title="The two ends moved onto the path's start and end">⤒ Ends</button>` : "")
          + `<span class="sep"></span><button type="button" class="ghost" id="blSep" title="Each step a vector shape layer of its own (the blend goes)">⤓ Separate</button><button type="button" class="ghost" id="blOff" title="Remove the blend (the two ends stay)">✕ Remove</button>`;
      },
      bindOptions(o) {
        const L = blendOf(); if (!L) return;
        const q = (id) => o.querySelector("#" + id);
        q("blN").addEventListener("keydown", (e) => e.stopPropagation());
        q("blN").onchange = () => { E.setLayer(L, "blend steps", (x) => { x.vblend = Object.assign({}, x.vblend, { steps: clamp(Math.round(+q("blN").value || 1), 1, 500) }); }); };
        q("blAc").oninput = () => { q("blAcV").textContent = q("blAc").value; };
        q("blAc").onchange = () => { E.setLayer(L, "blend acceleration", (x) => { x.vblend = Object.assign({}, x.vblend, { accel: +q("blAc").value }); }); };
        q("blOff").onclick = () => { E.structOp("remove blend", () => { S.layers.splice(S.layers.indexOf(L), 1); }); E.renderOptions(); };
        q("blSep").onclick = () => separate(L);
        q("blPath").onchange = () => setPath(L, q("blPath").value);
        if (q("blRot")) q("blRot").onclick = () => { E.setLayer(L, "blend rotate", (x) => { x.vblend = Object.assign({}, x.vblend, { rot: !x.vblend.rot }); D.rasterize(x); }); E.renderOptions(); };
        if (q("blEnds")) q("blEnds").onclick = () => endsOnPath(L);
      },
      down(e, fx, fy) {
        const i = E.layerAt(Math.round(fx), Math.round(fy)), A = i >= 0 ? S.layers[i] : null;
        if (!isVec(A)) { say("Blend: press on a vector shape (a shape, a curve, a rectangle …) and drag to another"); return false; }
        bd = { A, x0: fx, y0: fy, x1: fx, y1: fy };
      },
      move(e, fx, fy) { if (!bd) return; bd.x1 = fx; bd.y1 = fy; E.drawOverlay(); },
      up(e, fx, fy) {
        const d = bd; bd = null; E.drawOverlay(); if (!d) return;
        const j = E.layerAt(Math.round(d.x1), Math.round(d.y1)), B = j >= 0 ? S.layers[j] : null;
        if (!isVec(B) || B === d.A) return say("Blend: let go on another vector shape");
        create(d.A, B);
      },
      leave() { bd = null; },
    };
    function create(A, B, n) {
      const pa = polyOf(A.shape), pb = polyOf(B.shape); if (!pa || !pb) return say("Blend: those shapes have no outline to blend");
      let L;
      E.structOp("blend", () => {
        L = E.makeLayer(`Blend ${A.name} → ${B.name}`, S.w, S.h, "shape");
        L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [] }, fillOn: false, strokeOn: false });
        L.vblend = { a: A.id, b: B.id, steps: n || 10, accel: 0, A: pa, B: pb };
        D.rasterize(L);
        const ia = S.layers.indexOf(A), ib = S.layers.indexOf(B);
        S.layers.splice(Math.min(ia, ib) + 1, 0, L); S.active = S.layers.indexOf(L);
      });
      E.renderOptions(); E.renderLayersPanel();
      say(`blend: ${A.name} → ${B.name}, 10 steps - Steps / Acceleration on the bar; move or change either end and it follows`);
      return L;
    }
    /** 3.109.0: along a path (id; "" = straight again) */
    function setPath(L, id) {
      const Pa = id ? S.layers.find((x) => String(x.id) === String(id)) : null;   // a <select> value is a string, layer ids may be numbers
      E.setLayer(L, id ? "blend along a path" : "blend straight", (x) => { x.vblend = Object.assign({}, x.vblend, { path: Pa ? Pa.id : null, P: Pa ? polyOf(Pa.shape, 400) : null, key: "" }); D.rasterize(x); });
      E.renderOptions(); say(Pa ? `blend along “${Pa.name}” - ⟳ Rotate turns the steps with it, ⤒ Ends puts the two ends on it` : "blend: straight again");
    }
    /** the two ends' middles moved onto the path's start and end (one undo step) */
    function endsOnPath(L) {
      const v = L.vblend, A = byId(v.a), B = byId(v.b), X = E.dockers; if (!v.P || !A || !B || !X || !X.xformLayer) return;
      const s = pointAt(v.P, 0), e = pointAt(v.P, 1);
      E.structOp("blend ends onto the path", () => {
        for (const [Ly, q] of [[A, s], [B, e]]) { const p = polyOf(Ly.shape); if (!p) continue; const [cx, cy] = centroid(p.pts); X.xformLayer(Ly, [1, 0, 0, 1, q.x - cx, q.y - cy], []); D.rasterize(Ly); }
        L.vblend = Object.assign({}, L.vblend, { key: "" }); refresh(L);
      });
      E.renderOptions(); say("blend: the ends are on the path's start and end");
    }
    function separate(L) {
      const v = L.vblend; if (!v) return;
      const list = laid(v);
      E.structOp("separate blend", () => {
        const at = S.layers.indexOf(L), made = list.map((s, k) => {
          const X = E.makeLayer(`${L.name} ${k + 1}`, S.w, S.h, "shape");
          X.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [Q.fromPolygon(s.pts, s.closed, 0.4, 35)] }, fill: s.fill, fillOn: s.fillOn, stroke: s.stroke, strokeW: r2(s.strokeW), strokeOn: s.strokeW > 0.05 });
          Q.syncShape(X.shape); D.rasterize(X); return X;
        });
        S.layers.splice(at, 1, ...made); S.active = at + made.length - 1;
      });
      E.renderOptions(); say(`blend separated: ${list.length} shape layers`);
    }

    /* ---- the Contour tool */
    let cd = null;
    const copt = Object.assign({ dir: "outside", steps: 5, offset: 8, color: "#ffffff" }, E.store.get("contour", {}));
    const keepC = () => E.store.set("contour", copt);
    const cOf = (L) => (L && L.styles && L.styles.contour && L.styles.contour.on ? L.styles.contour : null);
    const fromOf = (L) => (L.type === "shape" && L.shape ? (L.shape.fillOn !== false ? L.shape.fill : L.shape.stroke) : L.type === "text" && L.text ? L.text.color : "#000000") || "#000000";
    function setC(L, patch, label) { E.setLayer(L, label, (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = Object.assign({ on: true, dir: copt.dir, steps: copt.steps, offset: copt.offset, color: copt.color, from: fromOf(x) }, x.styles.contour || {}, patch, { from: fromOf(x) }); }); }
    T.contour = {
      id: "contour", name: "Contour", cursor: "crosshair",
      options() {
        const c = cOf(E.layer()) || copt;
        return (cOf(E.layer()) ? "" : `<span style="color:var(--pc-dim)">Press in a layer, drag out = rings outside, drag in = inside</span><span class="sep"></span>`)
          + [["outside", "◎ Outside"], ["inside", "◉ Inside"], ["center", "⦿ To centre"]].map(([k, n]) => `<button type="button" class="ghost${c.dir === k ? " on" : ""}" data-ctd="${k}" title="${n}">${n}</button>`).join("")
          + `<label title="How many rings">Steps <input type="number" id="ctN" min="1" max="100" value="${c.steps}" style="width:48px"${c.dir === "center" ? " disabled" : ""}></label>`
          + `<label title="The space between the rings (px)">Offset <input type="number" id="ctO" min="0.5" max="200" step="0.5" value="${c.offset}" style="width:52px"></label>`
          + `<label title="The last ring's colour (they go from the object's colour to it)">End <input type="color" id="ctC" value="${c.color}"></label>`
          + (cOf(E.layer()) && (+c.dx || +c.dy) ? `<button type="button" class="ghost" id="ctMid" title="The rings' centre back in the middle (3.225.0)">⌖ Re-centre</button>` : "")
          + (cOf(E.layer()) ? `<button type="button" class="ghost" id="ctOff" title="Take the contour off">✕ Remove</button>` : "");
      },
      bindOptions(o) {
        const L = E.layer(), on = !!cOf(L), q = (id) => o.querySelector("#" + id);
        o.querySelectorAll("input[type=number]").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
        const set = (k, v, label) => { copt[k] = v; keepC(); if (on) setC(L, { [k]: v }, label); E.renderOptions(); };
        o.querySelectorAll("[data-ctd]").forEach((b) => { b.onclick = () => set("dir", b.dataset.ctd, "contour direction"); });
        q("ctN").onchange = () => set("steps", clamp(Math.round(+q("ctN").value || 1), 1, 100), "contour steps");
        q("ctO").onchange = () => set("offset", clamp(+q("ctO").value || 1, 0.5, 200), "contour offset");
        q("ctC").onchange = () => set("color", q("ctC").value, "contour colour");
        if (q("ctMid")) q("ctMid").onclick = () => { E.setLayer(L, "contour centre", (x) => { x.styles = Object.assign({}, x.styles); x.styles.contour = Object.assign({}, x.styles.contour); delete x.styles.contour.dx; delete x.styles.contour.dy; }); E.renderOptions(); };
        if (q("ctOff")) q("ctOff").onclick = () => { E.setLayer(L, "remove contour", (x) => { x.styles = Object.assign({}, x.styles); delete x.styles.contour; }); E.renderOptions(); };
      },
      down(e, fx, fy) {
        const h = centreOf(E.layer());                                  // 3.225.0: the ⌖ handle on the contour's centre
        if (h && Math.hypot(fx - h.x, fy - h.y) <= 9 / (S.zoom || 1)) { cd = { L: E.layer(), centre: true, x0: fx, y0: fy, dx0: h.dx, dy0: h.dy, moved: false }; return; }
        const i = E.layerAt(Math.round(fx), Math.round(fy)), L = i >= 0 ? S.layers[i] : null;
        if (!L || L.type === "adjust" || L.type === "group" || L.locked) { say("Contour: press in a shape, a text or a picture and drag out (or in)"); return false; }
        if (S.active !== i) E.setActive(i);
        cd = { L, x0: fx, y0: fy, moved: false };
      },
      move(e, fx, fy) {
        if (!cd) return; const d = cd, dist = Math.hypot(fx - d.x0, fy - d.y0); if (!d.moved && dist < 3) return;
        d.moved = true;
        if (d.centre) {                                                 // 3.225.0: the centre dragged - live, one step on letting go
          let dx = r2(d.dx0 + fx - d.x0), dy = r2(d.dy0 + fy - d.y0); if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
          E.liveSet(d.L, (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = Object.assign({}, x.styles.contour, { dx, dy }); });
          d.dx = dx; d.dy = dy; E.drawOverlay(); return;
        }
        const inside = E.layerAt(Math.round(fx), Math.round(fy)) === S.layers.indexOf(d.L), dir = copt.dir === "center" && inside ? "center" : inside ? "inside" : "outside";
        const n = copt.steps, off = clamp(r2(dist / Math.max(1, n)), 0.5, 200);
        E.liveSet(d.L, (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = { on: true, dir, steps: n, offset: off, color: copt.color, from: fromOf(x) }; });
        d.dir = dir; d.off = off; d.x1 = fx; d.y1 = fy; E.drawOverlay();
      },
      up() {
        const d = cd; cd = null; if (!d || !d.moved) return;
        if (d.centre) { E.commitLive("contour centre"); E.renderOptions(); E.drawOverlay(); return say(`contour centre moved ${Math.round(Math.hypot(d.dx, d.dy))} px - the rings lean toward it; ⌖ Re-centre on the bar puts it back`); }
        E.commitLive("contour"); copt.dir = d.dir; copt.offset = d.off; keepC(); E.renderOptions();
        say(`contour ${d.dir}: ${copt.steps} rings, ${d.off} px apart - Steps, Offset and the End colour on the bar`);
      },
      key(ev) { if (ev.key === "Escape" && cd) { if (cd.moved) E.cancelLive(); cd = null; return true; } return false; },
      leave() { if (cd) { if (cd.moved) E.cancelLive(); cd = null; } },
    };
    /** 3.225.0: where the contour's ⌖ handle is - the content's middle + the shift (dx, dy) -> {x, y, dx, dy} | null */
    let cbox = null;
    function centreOf(L) {
      const c = cOf(L); if (!c || !L.canvas) return null;
      const k = L.id + ":" + (L.ver || 0) + ":" + JSON.stringify(L.shape ? [L.shape.x, L.shape.y, L.shape.w, L.shape.h] : L.text ? [L.text.x, L.text.y] : 0);
      if (!cbox || cbox.k !== k) { let b = null; try { b = E.dockers && E.dockers.boxOf && L.type !== "pixel" ? E.dockers.boxOf(L) : null; if (!b && E.alphaBox) b = E.alphaBox(L.canvas); } catch (e) { b = null; } cbox = { k, b }; }
      const b = cbox.b; if (!b || !(b.w > 0) || !(b.h > 0)) return null;
      const dx = +c.dx || 0, dy = +c.dy || 0;
      return { x: b.x + b.w / 2 + dx, y: b.y + b.h / 2 + dy, dx, dy };
    }
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool === "contour" && !(cd && !cd.centre)) {
        const h = centreOf(E.layer());
        if (h) {
          const r = 7 * px; g.save(); g.lineWidth = 2 * px; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(h.x, h.y, r, 0, Math.PI * 2); g.stroke();
          g.lineWidth = px; g.strokeStyle = "#2680eb"; g.beginPath(); g.arc(h.x, h.y, r, 0, Math.PI * 2); g.moveTo(h.x - r * 1.6, h.y); g.lineTo(h.x + r * 1.6, h.y); g.moveTo(h.x, h.y - r * 1.6); g.lineTo(h.x, h.y + r * 1.6); g.stroke(); g.restore();
        }
      }
      if (S.tool === "blend" && bd) { g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.5 * px; g.setLineDash([5 * px, 4 * px]); g.beginPath(); g.moveTo(bd.x0, bd.y0); g.lineTo(bd.x1, bd.y1); g.stroke(); g.restore(); }
      if (S.tool === "contour" && cd && cd.moved && !cd.centre) { g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = px; g.setLineDash([4 * px, 3 * px]); g.beginPath(); g.moveTo(cd.x0, cd.y0); g.lineTo(cd.x1, cd.y1); g.stroke(); g.restore(); }
    });
    E.blend = { create, separate, refresh, steps, boxOf, centreOf };
  }

  const api = { resample, align, lerpPoly, lerpHex, accelT, polyOf, steps, pointAt, along, stepsBox, linkedIds, draw, edt, contourPixels, contourCanvas, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCBlend = api;
})(typeof window !== "undefined" ? window : globalThis);
