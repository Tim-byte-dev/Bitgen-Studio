/* pcreflect.js — 🪞 THE REFLECTION TOOL (3.286.0), window.PCReflect.
 *
 * Tim (9 Dec): "can you add a reflection tool to the paint bucket group, to reflect on a shape to show it's glossiness or water etc?"
 * A live layer style - styles.reflection = {on, kind, opacity, length, gap, blur, size, angle, waves, tint} - drawn by pcdoc.styled
 * through this file, so the layer stays what it is (text you can type into, a shape you can restyle) and the reflection follows it:
 *   ✨ GLOSS   a glossy sheen ON the shape: a soft white band over its top part with a curved lower edge (a lacquered / glass look)
 *             and a small specular spot - size = how far down the sheen reaches (% of its height), angle = where the light comes
 *             from (90 = above), opacity.
 *   🪞 MIRROR  the layer mirrored UNDER its bottom edge, fading away - a glossy floor / table: length = how far the reflection
 *             reaches (% of the layer's height), gap (px between it and the layer), blur, opacity.
 *   🌊 WATER   the same over water: rippled sideways (more further down), tinted toward the water's colour - waves, tint.
 * The tool (G group, right after the Paint Bucket - Shift+G cycles): click a layer = it gets the reflection on the bar; press in a
 * layer and drag down = its length (Mirror / Water) or the sheen's size (Gloss); the handle at the end of the dashed line drags it
 * again; the bar's values change the active layer's reflection at once; ✕ Remove takes it off. One undo step each.
 * The 🪧 sign backlight's reflection (pclights.js) uses mirrorPixels. Pure (Node: scripts/test-ie328600.js): KINDS, DEF, norm,
 * fadeAt, waveDx, waveLum, alphaBox, mirrorPixels, sheen.
 * 3.308.0 (Tim: "clicking on a text, shape, object or layer will make that object the one to apply the tool to. the starting point
 * will be where the user clicks first - for alignment calculations don't use the handles or bounding box measurements, use the
 * actual shapes, text, object or layer measurements"):
 *   PICKING (pickAt): the object under the click, top first - a text by its letters' box, a shape by its own outline (inside an
 *     unfilled one counts, its edge within a few px), anything else by its pixels within a few px - a gap between letters or the
 *     hole of an outline no longer falls through to the picture under it.
 *   THE START: the first click is where the reflection's line starts (styles.reflection.at = [dx, dy] from the object's left edge /
 *     floor, so it moves with it); a drag from there = Length / Lean (Gloss: Size / Light°) measured from that point, the handle where
 *     the pointer is.
 *   THE OBJECT'S OWN MEASUREMENTS (exactBox, floorOf): the pixels' exact extent (every pixel, not every 2nd) - and a TEXT is mirrored
 *     at its BASELINE (where most of its letters stand), not under its descenders; the part above the floor is mirrored, what hangs
 *     below it stays out of the reflection. */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const KINDS = { gloss: "✨ Gloss", mirror: "🪞 Mirror", water: "🌊 Water" };
  const DEF = { on: true, kind: "mirror", opacity: 0.45, length: 70, gap: 2, blur: 1, size: 45, angle: 90, waves: 40, tint: "#2c5a78", lean: 0, at: null };   // 3.304.0: + lean   // 3.308.0: + at (the first click)
  /** a reflection with sane values */
  function norm(r) {
    const o = Object.assign({}, DEF, r || {});
    if (!KINDS[o.kind]) o.kind = "mirror";
    o.opacity = clamp(+o.opacity, 0, 1); if (!Number.isFinite(o.opacity)) o.opacity = DEF.opacity;
    for (const [k, a, b] of [["length", 5, 300], ["gap", 0, 500], ["blur", 0, 50], ["size", 5, 100], ["angle", -360, 360], ["waves", 0, 100], ["lean", -300, 300]]) { const v = +o[k]; o[k] = Number.isFinite(v) ? clamp(v, a, b) : DEF[k]; }
    if (!/^#[0-9a-f]{6}$/i.test(String(o.tint))) o.tint = DEF.tint;
    o.at = Array.isArray(o.at) && o.at.length === 2 && o.at.every((v) => Number.isFinite(+v)) ? o.at.map((v) => Math.round(clamp(+v, -1e5, 1e5) * 10) / 10) : null;
    return o;
  }
  /** how strong the reflection is t (0..1) of the way down it: a fade that starts gently */
  const fadeAt = (t) => (t >= 1 ? 0 : t <= 0 ? 1 : Math.pow(1 - t, 1.6));
  /** water: how far a row d px down the reflection (t of the way) is shifted sideways (px) - more and longer ripples further down */
  const waveDx = (d, t, waves, h) => (waves > 0 ? Math.round((waves / 100) * Math.max(1, h * 0.07) * (0.35 + 1.65 * t) * Math.sin(d / Math.max(1.5, h * 0.018 * (1 + 1.5 * t)))) : 0);
  /** water: a row's light / dark ripple band (a multiplier round 1) */
  const waveLum = (d, t, waves, h) => (waves > 0 ? 1 + (waves / 100) * 0.32 * Math.sin(d / Math.max(1.2, h * 0.011 * (1 + 2 * t)) + 1.3) : 1);
  /** what an rgba (or alpha-only: step 1) draws -> {x0, y0, x1, y1} px or null (empty); every `every` px */
  function alphaBox(d, W, H, step, every) {
    const st = step || 4, ev = every || 1; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y += ev) for (let x = 0; x < W; x += ev) if (d[(y * W + x) * st + (st === 4 ? 3 : 0)] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1: Math.min(W, x1 + ev), y1: Math.min(H, y1 + ev) };
  }
  /** 3.308.0: the EXACT extent of what an rgba draws (every pixel; alpha > 8) -> {x0, y0, x1, y1} (x1 / y1 past the last) | null -
      rows scanned from the top and the bottom, columns only between them */
  function exactBox(d, W, H) {
    const on = (x, y) => d[(y * W + x) * 4 + 3] > 8, row = (y) => { for (let x = 0; x < W; x++) if (on(x, y)) return true; return false; };
    let y0 = 0; while (y0 < H && !row(y0)) y0++; if (y0 >= H) return null;
    let y1 = H - 1; while (y1 > y0 && !row(y1)) y1--;
    let x0 = W, x1 = -1;
    for (let y = y0; y <= y1; y++) { for (let x = 0; x < x0; x++) if (on(x, y)) { x0 = x; break; } for (let x = W - 1; x > x1; x--) if (on(x, y)) { x1 = x; break; } }
    return { x0, y0, x1: x1 + 1, y1: y1 + 1 };
  }
  /** 3.308.0: where the object stands - the floor its reflection starts at (a y, like y1: the row past its foot). A TEXT stands on its
      BASELINE: the bottom most of its columns end at (in its lower half - the descenders of g / p / y hang below it), when at least a
      quarter of its inked columns agree (±1 px); anything else = its exact foot (b.y1) */
  function floorOf(d, W, H, b, isText) {
    if (!b || !isText) return b ? b.y1 : 0;
    const lim = b.y0 + (b.y1 - b.y0) * 0.4, n = new Map(); let cols = 0;
    for (let x = b.x0; x < b.x1; x++) {
      for (let y = b.y1 - 1; y >= b.y0; y--) if (d[(y * W + x) * 4 + 3] > 8) { cols++; if (y + 1 >= lim) n.set(y + 1, (n.get(y + 1) || 0) + 1); break; }
    }
    let best = b.y1, bc = 0;
    for (const [y] of n) { const c = (n.get(y - 1) || 0) + n.get(y) + (n.get(y + 1) || 0); if (c > bc || (c === bc && y > best)) { bc = c; best = y; } }
    if (!cols || bc < cols * 0.25) return b.y1;
    // the row the most columns end on, among the three counted together
    let top = best, tc = n.get(best) || 0; for (const y of [best - 1, best + 1]) if ((n.get(y) || 0) > tc) { tc = n.get(y); top = y; }
    return Math.max(b.y0 + 1, Math.min(b.y1, Math.max(top, best)));
  }
  /** 3.308.0: the object's own measurements from its pixels: {b (exact box), floor, hh (its height above the floor)} | null */
  function measure(d, W, H, isText) { const b = exactBox(d, W, H); if (!b) return null; const floor = floorOf(d, W, H, b, isText); return { b, floor, hh: Math.max(1, floor - b.y0) }; }
  /** 3.308.0: where the reflection's line starts: the first click (r.at, from the object's left edge / floor) - else Mirror / Water:
      the middle of its floor (+ the gap), Gloss: the middle of its top */
  function anchorOf(r, m) {
    if (r.at) return { x: m.b.x0 + r.at[0], y: m.floor + r.at[1] };
    const cx = (m.b.x0 + m.b.x1) / 2;
    return r.kind === "gloss" ? { x: cx, y: m.b.y0 } : { x: cx, y: m.floor + r.gap };
  }
  /** 3.324.0 (Tim: "allow user to move the start point of the reflection tool"): the start dragged to (fx, fy) -> the patch: at (from the
      object's left edge / floor, as the first click's) and, Mirror / Water, the gap = how far below the floor it is (the reflection
      begins where the start is; inside the object = no gap). The end keeps its Length / Lean from the start, so it moves with it. */
  function startPatch(kind, m, fx, fy) {
    const at = [Math.round((fx - m.b.x0) * 10) / 10, Math.round((fy - m.floor) * 10) / 10];
    return kind === "gloss" ? { at } : { at, gap: Math.round(clamp(at[1], 0, 500)) };
  }
  /** px (rgba W x H, changed in place): the band [y0, y1) of box b mirrored under y1 (+ gap), fading over length % of its height;
   *  o = {opacity 0..1, length %, gap px, waves (water, 0 = a mirror)}; weight(x, ys) 0..1 = how much of the source pixel counts (null =
   *  all - a sign passes its letters + their glow). Target rows are all below y1, the source rows above - no copy needed. -> pixels
   *  changed */
  function mirrorPixels(px, W, H, b, o, weight) {
    const k = clamp(+o.opacity || 0, 0, 1), y1 = Math.round(b.y1), y0 = Math.max(0, Math.round(b.y0)), hh = Math.max(1, y1 - y0);
    const len = Math.max(1, Math.round(hh * (o.length == null ? 60 : +o.length) / 100)), gap = Math.max(0, Math.round(+o.gap || 0)), xa = clamp(Math.floor(b.x0), 0, W), xb = clamp(Math.ceil(b.x1), 0, W);
    if (!k || y1 >= H || xb <= xa) return 0;
    let n = 0;
    for (let y = y1 + gap; y < Math.min(H, y1 + gap + len); y++) {
      const d = y - y1 - gap, ys = y1 - 1 - d; if (ys < 0) break;
      const t = d / len, f = k * fadeAt(t); if (f < 0.004) continue;
      const dx = waveDx(d, t, +o.waves || 0, hh);
      for (let x = xa; x < xb; x++) {
        const sx = clamp(x + dx, 0, W - 1), w = weight ? weight(sx, ys) : 1, a = f * clamp(w, 0, 1); if (a < 0.004) continue;
        const so = (ys * W + sx) * 4, to = (y * W + x) * 4;
        px[to] = px[to] * (1 - a) + px[so] * a; px[to + 1] = px[to + 1] * (1 - a) + px[so + 1] * a; px[to + 2] = px[to + 2] * (1 - a) + px[so + 2] * a; n++;
      }
    }
    return n;
  }
  /** the gloss sheen's shape for a box: {cx, cy, rx, ry (the ellipse whose lower arc is the gloss line), sx, sy, sr (the specular
   *  spot), rot (radians about the box's middle: the light's side)} */
  function sheen(b, size, angle) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, s = clamp(+size || 45, 5, 100) / 100;
    return { cx: (b.x0 + b.x1) / 2, cy: b.y0 + h * s * 0.5 - h * 0.12, rx: w * 0.72, ry: h * s * 0.62, sx: b.x0 + w * 0.26, sy: b.y0 + h * Math.min(0.2, s * 0.4), sr: Math.max(1, Math.min(w, h) * 0.11), mx: (b.x0 + b.x1) / 2, my: (b.y0 + b.y1) / 2, rot: ((+angle || 90) - 90) * Math.PI / 180, edge: b.y0 + h * s };
  }
  /* ---- the canvases pcdoc.styled draws ---- */
  function boxOfCanvas(c, W, H) { try { return alphaBox(c.getContext("2d").getImageData(0, 0, W, H).data, W, H, 4, 2); } catch (e) { return null; } }
  /** 3.308.0: a canvas's own measurements (exact box, floor - a text's baseline) */
  function measureCanvas(c, W, H, isText) { try { return measure(c.getContext("2d").getImageData(0, 0, W, H).data, W, H, isText); } catch (e) { return null; } }
  const isTextL = (L) => !!(L && L.type === "text");
  const hexRGB = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** 🪞 / 🌊: the layer mirrored under itself, faded (+ rippled, tinted), at full strength - drawn BEHIND the layer */
  function mirrorCanvas(env, content, r0, W, H, L) {
    // 3.308.0: the object's own measurements - its exact foot, a text's baseline (L = the layer, from pcdoc.styled)
    const r = norm(r0), m = measureCanvas(content, W, H, isTextL(L)); if (!m) return null;
    const hh = m.hh, len = Math.max(1, Math.round(hh * r.length / 100)), top = m.floor + r.gap;
    const t = env.newCanvas(W, H), g = t.getContext("2d");
    // 3.304.0: LEAN - the far end shifted sideways by lean % of the layer's height (a floor seen from the side): a shear below its top
    const shx = r.lean ? (r.lean / 100) * hh / len : 0;
    g.save(); if (shx) g.setTransform(1, 0, shx, 1, -shx * top, 0); g.translate(0, 2 * m.floor + r.gap); g.scale(1, -1); g.drawImage(content, 0, 0); g.restore();
    if (r.kind === "water" && top < H) {   // ripples (each row shifted) + the water's colour
      const y0 = Math.max(0, top), hgt = Math.min(H, top + len) - y0;
      if (hgt > 0) {
        const id = g.getImageData(0, y0, W, hgt), d = id.data, src = new Uint8ClampedArray(d), tc = hexRGB(r.tint);
        for (let y = 0; y < hgt; y++) {
          const dd = y0 + y - top, dx = waveDx(dd, dd / len, r.waves, hh), lm = waveLum(dd, dd / len, r.waves, hh);
          for (let x = 0; x < W; x++) { const sx = clamp(x - dx, 0, W - 1), so = (y * W + sx) * 4, to = (y * W + x) * 4; d[to] = (src[so] * 0.55 + tc[0] * 0.45) * lm; d[to + 1] = (src[so + 1] * 0.55 + tc[1] * 0.45) * lm; d[to + 2] = (src[so + 2] * 0.55 + tc[2] * 0.45) * lm; d[to + 3] = src[so + 3]; }
        }
        g.putImageData(id, 0, y0);
      }
    }
    const G = g.createLinearGradient(0, top, 0, top + len);
    for (let i = 0; i <= 8; i++) G.addColorStop(i / 8, `rgba(0,0,0,${(r.opacity * fadeAt(i / 8)).toFixed(4)})`);
    // 3.308.0: only from the floor down (what hangs below a text's baseline, mirrored, would land above it)
    g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, Math.max(0, top), W, Math.max(0, H - Math.max(0, top))); g.globalCompositeOperation = "source-over";
    if (!(r.blur > 0)) return t;
    const u = env.newCanvas(W, H), ug = u.getContext("2d"); ug.filter = `blur(${(r.blur / 2).toFixed(1)}px)`; ug.drawImage(t, 0, 0); return u;
  }
  /** ✨: the sheen + the specular spot, clipped to the layer - drawn OVER it */
  function glossCanvas(env, content, r0, W, H) {
    const r = norm(r0), m = measureCanvas(content, W, H, false), b = m && m.b; if (!b) return null;   // 3.308.0: its exact extent
    const s = sheen(b, r.size, r.angle), t = env.newCanvas(W, H), g = t.getContext("2d");
    g.save(); g.translate(s.mx, s.my); g.rotate(s.rot); g.translate(-s.mx, -s.my);
    const G = g.createLinearGradient(0, b.y0, 0, s.edge);
    G.addColorStop(0, `rgba(255,255,255,${(r.opacity * 0.85).toFixed(3)})`); G.addColorStop(0.75, `rgba(255,255,255,${(r.opacity * 0.35).toFixed(3)})`); G.addColorStop(1, `rgba(255,255,255,${(r.opacity * 0.12).toFixed(3)})`);
    g.beginPath(); g.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2); g.fillStyle = G; g.fill();
    const sp = g.createRadialGradient(s.sx, s.sy, 0, s.sx, s.sy, s.sr); sp.addColorStop(0, `rgba(255,255,255,${Math.min(1, r.opacity * 1.4).toFixed(3)})`); sp.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = sp; g.fillRect(s.sx - s.sr, s.sy - s.sr, 2 * s.sr, 2 * s.sr);
    g.restore();
    g.globalCompositeOperation = "destination-in"; g.drawImage(content, 0, 0); g.globalCompositeOperation = "source-over";
    return t;
  }
  const api = { KINDS, DEF, norm, fadeAt, waveDx, waveLum, alphaBox, mirrorPixels, sheen, mirrorCanvas, glossCanvas, exactBox, floorOf, measure, anchorOf, startPatch };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* ---------------- the page: the 🪞 Reflection tool ---------------- */
  function install(E) {
    const S = E.S, D = root.PCDoc, doc = root.document; if (!E.tools || !D) return;
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("pc.rf." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("pc.rf." + k, JSON.stringify(v)); } catch (e) { /* fine */ } } };
    let opt = norm(store.get("opt", {})), drag = null;
    const say = (t) => (E.say ? E.say(t) : null);
    const Lnow = () => E.layer();
    const refOf = (L) => { const r = L && L.styles && L.styles.reflection; return r && r.on ? r : null; };
    const okLayer = (L) => !!(L && L.type !== "group" && L.type !== "adjust" && !L.control && !L.locked && L.canvas);
    /** 3.308.0: the layer's own measurements (exact pixels, a text's baseline) - not its handles' box */
    function measOf(L) { return L && L.canvas ? measureCanvas(L.canvas, L.canvas.width, L.canvas.height, isTextL(L)) : null; }
    const scratch = doc.createElement("canvas").getContext("2d");
    /** 3.308.0: the object under a click, top first: a text by its letters' box, a shape by its own outline (inside it - filled or not -
        or within tol of its edge), anything else by its pixels within tol px (a gap between letters / an outline's hole no longer finds
        the picture under it) -> its index | -1 */
    function pickAt(fx, fy) {
      const tol = Math.max(2, 5 / (S.zoom || 1)), X = Math.round(fx), Y = Math.round(fy);
      for (let i = S.layers.length - 1; i >= 0; i--) {
        const L = S.layers[i];
        if (!L || L.type === "group" || L.type === "adjust" || L.control || !D.shown(S.layers, L)) continue;
        if (E.hitLayer) { const h = E.hitLayer(L, X, Y); if (h === false) continue; if (h === true) return i; if (h && typeof h === "object") { const j = S.layers.indexOf(h); if (j >= 0) return j; } }
        if (L.type === "text" && L.text && L.canvas) {
          const g = L.canvas.getContext("2d");
          if (root.PCText && root.PCText.wants && root.PCText.wants(L.text)) { if (root.PCText.hit(L.text, fx, fy, g)) return i; }
          else { const b = D.textBox(L.text, g); if (b && fx >= b.x - tol && fx <= b.x + b.w + tol && fy >= b.y - tol && fy <= b.y + b.h + tol) return i; }
        }
        if (L.type === "shape" && L.shape && D.shapePath) {
          try {
            const s = L.shape; scratch.save(); D.shapePath(scratch, s);
            const sw = s.kind === "line" ? Math.max(1, s.strokeW || 4) : (s.strokeOn ? s.strokeW || 0 : 0);
            scratch.lineWidth = sw + 2 * tol; const hit = (s.kind !== "line" && scratch.isPointInPath(fx, fy)) || scratch.isPointInStroke(fx, fy); scratch.restore();
            if (hit) return i;
          } catch (e) { try { scratch.restore(); } catch (x) { /* fine */ } }
        }
        if (!L.canvas) continue;
        try {
          const g = L.canvas.getContext("2d"), r = Math.ceil(tol), x0 = Math.max(0, X - r), y0 = Math.max(0, Y - r), w = Math.min(L.canvas.width, X + r + 1) - x0, h = Math.min(L.canvas.height, Y + r + 1) - y0;
          if (w > 0 && h > 0) { const d = g.getImageData(x0, y0, w, h).data; for (let k = 0; k < w * h; k++) { const px = x0 + (k % w), py = y0 + Math.floor(k / w); if (d[k * 4 + 3] > 8 && Math.hypot(px - fx, py - fy) <= tol + 0.5) return i; } }
        } catch (e) { /* not readable */ }
      }
      return -1;
    }
    /** the handle at the end of the reflection's dashed line (Mirror / Water: its far end, leaned sideways by lean; Gloss: the sheen's
        lower edge, turned by the light's angle) + 3.304.0 the OPACITY diamond on the line (as the drop shadow tool's: at the far end =
        solid, at the start = none) */
    function handleOf(L) {
      // 3.308.0: the line starts where the first click was (q.at), measured with the object's own size (its height above its floor)
      const r = refOf(L), m = r ? measOf(L) : null; if (!m) return null; const q = norm(r), b = m.b, hh = m.hh, a = anchorOf(q, m);
      let h;
      if (q.kind === "gloss") { const d = hh * q.size / 100, rot = (q.angle - 90) * Math.PI / 180; h = { ax: a.x, ay: a.y, x: a.x - d * Math.sin(rot), y: a.y + d * Math.cos(rot), b, m, kind: q.kind }; }
      else h = { ax: a.x, ay: a.y, x: a.x + hh * q.lean / 100, y: a.y + hh * q.length / 100, b, m, kind: q.kind };
      h.op = q.opacity; h.sx = h.ax + (h.x - h.ax) * q.opacity; h.sy = h.ay + (h.y - h.ay) * q.opacity;
      return h;
    }
    /** how far along the line a point lies (0..1) = the opacity the diamond gives */
    function along(h, x, y) { const dx = h.x - h.ax, dy = h.y - h.ay, L2 = dx * dx + dy * dy || 1; return clamp(((x - h.ax) * dx + (y - h.ay) * dy) / L2, 0, 1); }
    /** a pointer at (fx, fy) -> the reflection's numbers: Mirror / Water {length, lean} (% of the layer's height, from the line's
        start); Gloss {size, angle} (the sheen's reach and the light's side) - the handle goes where the pointer is */
    function fromPoint(m, a, kind, fx, fy) {   // 3.308.0: from the line's start (a - the first click), in the object's own height (m.hh)
      const hh = m.hh;
      if (kind === "gloss") { const dx = fx - a.x, dy = Math.max(1, fy - a.y), d = Math.hypot(dx, dy); return { size: Math.round(clamp(d / hh * 100, 5, 100)), angle: Math.round(clamp(90 + Math.atan2(-dx, dy) * 180 / Math.PI, 10, 170)) }; }
      return { length: Math.round(clamp((fy - a.y) / hh * 100, 5, 300)), lean: Math.round(clamp((fx - a.x) / hh * 100, -300, 300)) };
    }
    function put(L, patch, live, label) {
      const base = Object.assign({}, opt); delete base.at;                // 3.308.0: where a reflection starts is its own layer's (never another's)
      const f = (x) => { x.styles = Object.assign({}, x.styles); x.styles.reflection = norm(Object.assign({}, base, refOf(x) || {}, { kind: opt.kind }, patch || {}, { on: true })); };
      if (live) E.liveSet(L, f); else E.setLayer(L, label || "🪞 reflection", f);
    }
    const near = (fx, fy, h) => h && Math.hypot(fx - h.x, fy - h.y) <= 9 / (S.zoom || 1);
    const rng = (k, label, v, min, max, title, unit) => `<label title="${title}">${label} <input type="range" data-rf="${k}" min="${min}" max="${max}" value="${v}" style="width:76px"> <span data-rfv="${k}">${v}${unit || ""}</span></label>`;
    E.tools.reflect = {
      id: "reflect", name: "Reflection", cursor: "crosshair",
      options() {
        const r = refOf(Lnow()); if (r) opt = norm(Object.assign({}, opt, r));
        const k = opt.kind;
        let h = Object.entries(KINDS).map(([id, lab]) => `<button class="ghost kxsm${k === id ? " on" : ""}" type="button" data-rfk="${id}" title="${{ gloss: "A glossy sheen on the shape (lacquer, glass, a wet look)", mirror: "The layer mirrored under it, fading - a glossy floor or table", water: "Mirrored in water: rippled, tinted" }[id]}">${lab}</button>`).join("") + `<span class="sep"></span>`;
        h += rng("opacity", "Opacity", Math.round(opt.opacity * 100), 0, 100, "How strong the reflection is", "%");
        if (k === "gloss") h += rng("size", "Size", opt.size, 5, 100, "How far down the shape the sheen reaches (% of its height) - or drag down in the layer", "%") + rng("angle", "Light°", opt.angle, 0, 360, "Where the light comes from (90 = above)", "°");
        else h += rng("length", "Length", opt.length, 5, 300, "How far the reflection reaches (% of the layer's height) - or drag down from the layer", "%") + rng("gap", "Gap", opt.gap, 0, 200, "The space between the layer and its reflection (px)", "px") + rng("blur", "Blur", opt.blur, 0, 30, "How soft the reflection is (px)", "px") + rng("lean", "Lean", opt.lean, -150, 150, "Leans the reflection sideways - a floor seen from the side (% of the layer's height at its far end); or drag the handle left / right", "%");
        if (k === "water") h += rng("waves", "Waves", opt.waves, 0, 100, "How rippled the water is") + `<label title="The water's colour">Water <input type="color" data-rf="tint" value="${opt.tint}"></label>`;
        h += r ? `<button class="ghost" type="button" data-rf="off" title="Take the reflection off this layer">✕ Remove</button>` : `<span style="color:var(--pc-dim)"> click a layer (a shape, text, a picture) - or press in it and drag down</span>`;
        return h;
      },
      bindOptions(o) {
        o.querySelectorAll("[data-rfk]").forEach((b) => { b.onclick = () => { opt.kind = b.dataset.rfk; store.set("opt", opt); const L = Lnow(); if (refOf(L)) put(L, { kind: opt.kind }, false, "🪞 " + opt.kind); E.renderOptions(); E.drawOverlay(); }; });
        o.querySelectorAll("[data-rf]").forEach((el) => {
          const k = el.dataset.rf;
          if (k === "off") { el.onclick = () => { const L = Lnow(); if (!refOf(L)) return; E.setLayer(L, "🪞 remove the reflection", (x) => { x.styles = Object.assign({}, x.styles); x.styles.reflection = Object.assign({}, x.styles.reflection, { on: false }); }); E.renderOptions(); E.drawOverlay(); }; return; }
          el.onkeydown = (ev) => ev.stopPropagation();
          const val = () => (k === "tint" ? el.value : k === "opacity" ? +el.value / 100 : +el.value);
          el.oninput = () => { opt[k] = val(); const s = o.querySelector(`[data-rfv="${k}"]`); if (s) s.textContent = el.value + ({ opacity: "%", size: "%", length: "%", gap: "px", blur: "px", angle: "°", lean: "%" }[k] || ""); const L = Lnow(); if (refOf(L)) { put(L, { [k]: opt[k] }, true); E.drawOverlay(); } };
          el.onchange = () => { opt[k] = val(); store.set("opt", opt); const L = Lnow(); if (refOf(L)) { E.commitLive && E.commitLive("🪞 reflection " + k); E.drawOverlay(); } };
        });
      },
      down(e, fx, fy) {
        const cur = Lnow(), h = handleOf(cur);
        // 3.304.0: the opacity diamond (when it is nearer than the end handle), else the end handle - both move freely
        if (h && Math.hypot(fx - h.sx, fy - h.sy) <= 9 / (S.zoom || 1) && Math.hypot(fx - h.sx, fy - h.sy) < Math.hypot(fx - h.x, fy - h.y)) { drag = { L: cur, m: h.m, kind: h.kind, slider: true, h }; return true; }
        if (near(fx, fy, h)) { drag = { L: cur, m: h.m, a: { x: h.ax, y: h.ay }, kind: h.kind, handle: true }; return true; }
        // 3.324.0: the START square - drag it to move where the reflection begins (the end follows; Mirror / Water: below the object = a gap)
        if (h && Math.hypot(fx - h.ax, fy - h.ay) <= 8 / (S.zoom || 1)) { drag = { L: cur, m: h.m, kind: h.kind, start: true, x0: fx, y0: fy }; return true; }
        // 3.308.0: the object under the click (its letters / outline / pixels - not the picture under a gap) becomes the one it works on,
        // and the click is where its line starts
        const i = pickAt(fx, fy), L = i >= 0 ? S.layers[i] : null;
        if (!okLayer(L)) { say("🪞 click a layer - a shape, a text, a picture - to give it a reflection (Gloss on it, Mirror / Water under it)"); return false; }
        if (S.active !== i) E.setActive(i);
        const m = measOf(L); if (!m) { say("🪞 \"" + L.name + "\" is empty - nothing to reflect"); return false; }
        drag = { L, m, a: { x: fx, y: fy }, at: [Math.round((fx - m.b.x0) * 10) / 10, Math.round((fy - m.floor) * 10) / 10], kind: opt.kind, x0: fx, y0: fy };
        return true;
      },
      move(e, fx, fy) {
        if (!drag || !drag.m) return;
        if (!drag.moved && !drag.handle && Math.hypot(fx - drag.x0, fy - drag.y0) < 4) return;
        drag.moved = true;
        if (drag.start) { put(drag.L, startPatch(drag.kind, drag.m, fx, fy), true); E.drawOverlay(); return; }   // 3.324.0
        if (drag.slider) { const op = Math.round(along(drag.h, fx, fy) * 100) / 100; opt.opacity = op; put(drag.L, { opacity: op }, true); E.drawOverlay(); return; }
        const p = fromPoint(drag.m, drag.a, drag.kind, fx, fy); Object.assign(opt, p);
        put(drag.L, drag.at ? Object.assign({ at: drag.at }, p) : p, true); E.drawOverlay();
      },
      up() {
        const d = drag; drag = null; if (!d) return;
        store.set("opt", opt);
        if (d.moved && d.start) { E.commitLive && E.commitLive("🪞 reflection start"); E.renderOptions(); E.drawOverlay(); const r0 = norm(refOf(d.L)); say("🪞 the reflection starts there now" + (r0.kind === "gloss" ? "" : " (gap " + r0.gap + " px)") + " - drag the white square again, Ctrl+Z takes it back"); return; }   // 3.324.0
        if (!d.moved && d.start) { E.drawOverlay(); return; }
        if (d.moved && d.slider) { E.commitLive && E.commitLive("🪞 reflection opacity"); E.renderOptions(); E.drawOverlay(); say("🪞 reflection opacity " + Math.round(opt.opacity * 100) + " % - the diamond on the line, Ctrl+Z takes it back"); return; }
        if (d.moved) E.commitLive && E.commitLive(d.kind === "gloss" ? "🪞 gloss size / light" : "🪞 reflection length / lean");
        else put(d.L, d.at ? { at: d.at } : {}, false, "🪞 " + KINDS[opt.kind].replace(/^\S+ /, "").toLowerCase() + " reflection");   // 3.308.0: + where it was clicked
        const r = norm(refOf(d.L));
        say(r.kind === "gloss" ? `✨ gloss on "${d.L.name}" - the sheen reaches ${r.size} % down; drag the handle, or Size / Light° on the bar` : `${KINDS[r.kind]} reflection under "${d.L.name}" - ${r.length} % of its height; drag the handle down / up, Gap / Blur${r.kind === "water" ? " / Waves" : ""} on the bar`);
        E.renderOptions(); E.drawOverlay();
      },
      key(e) { if (e.key === "Escape" && drag) { drag = null; return true; } return false; },
    };
    E.overlayHooks.push((g, px) => {
      if (S.tool !== "reflect") return;
      const h = handleOf(Lnow()); if (!h) return;
      g.save(); g.setLineDash([5 * px, 4 * px]); g.lineWidth = 1.5 * px; g.strokeStyle = "rgba(120,200,255,0.95)";
      g.beginPath(); g.moveTo(h.ax, h.ay); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#ffffff"; g.fillRect(h.ax - 4 * px, h.ay - 4 * px, 8 * px, 8 * px); g.strokeStyle = "#000"; g.lineWidth = 1 * px; g.strokeRect(h.ax - 4 * px, h.ay - 4 * px, 8 * px, 8 * px);   // 3.324.0: the start - drag it
      g.fillStyle = "#78c8ff"; g.fillRect(h.x - 5 * px, h.y - 5 * px, 10 * px, 10 * px); g.strokeStyle = "#000"; g.lineWidth = 1 * px; g.strokeRect(h.x - 5 * px, h.y - 5 * px, 10 * px, 10 * px);
      // 3.304.0: the opacity diamond (as the drop shadow tool's) + its % while dragged
      const r = 5 * px; g.beginPath(); g.moveTo(h.sx, h.sy - r); g.lineTo(h.sx + r, h.sy); g.lineTo(h.sx, h.sy + r); g.lineTo(h.sx - r, h.sy); g.closePath(); g.fillStyle = "#ffd166"; g.fill(); g.strokeStyle = "#1a1a1a"; g.lineWidth = 1 * px; g.stroke();
      if (drag && drag.slider) { g.font = `${11 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "#fff"; g.fillStyle = "#000"; const t = Math.round(h.op * 100) + "%"; g.strokeText(t, h.sx + 8 * px, h.sy - 6 * px); g.fillText(t, h.sx + 8 * px, h.sy - 6 * px); }
      g.restore();
    });
    E.reflect = { put: (L, r) => put(L, r || {}, false), of: refOf, handleOf, pickAt, measOf };   // 3.308.0: + pickAt, measOf
  }
  api.install = install;
  root.PCReflect = api;
})(typeof window !== "undefined" ? window : globalThis);
