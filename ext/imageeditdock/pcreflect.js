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
 * fadeAt, waveDx, waveLum, alphaBox, mirrorPixels, sheen. */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const KINDS = { gloss: "✨ Gloss", mirror: "🪞 Mirror", water: "🌊 Water" };
  const DEF = { on: true, kind: "mirror", opacity: 0.45, length: 70, gap: 2, blur: 1, size: 45, angle: 90, waves: 40, tint: "#2c5a78", lean: 0 };   // 3.304.0: + lean
  /** a reflection with sane values */
  function norm(r) {
    const o = Object.assign({}, DEF, r || {});
    if (!KINDS[o.kind]) o.kind = "mirror";
    o.opacity = clamp(+o.opacity, 0, 1); if (!Number.isFinite(o.opacity)) o.opacity = DEF.opacity;
    for (const [k, a, b] of [["length", 5, 300], ["gap", 0, 500], ["blur", 0, 50], ["size", 5, 100], ["angle", -360, 360], ["waves", 0, 100], ["lean", -300, 300]]) { const v = +o[k]; o[k] = Number.isFinite(v) ? clamp(v, a, b) : DEF[k]; }
    if (!/^#[0-9a-f]{6}$/i.test(String(o.tint))) o.tint = DEF.tint;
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
  const hexRGB = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** 🪞 / 🌊: the layer mirrored under itself, faded (+ rippled, tinted), at full strength - drawn BEHIND the layer */
  function mirrorCanvas(env, content, r0, W, H) {
    const r = norm(r0), b = boxOfCanvas(content, W, H); if (!b) return null;
    const hh = Math.max(1, b.y1 - b.y0), len = Math.max(1, Math.round(hh * r.length / 100)), top = b.y1 + r.gap;
    const t = env.newCanvas(W, H), g = t.getContext("2d");
    // 3.304.0: LEAN - the far end shifted sideways by lean % of the layer's height (a floor seen from the side): a shear below its top
    const shx = r.lean ? (r.lean / 100) * hh / len : 0;
    g.save(); if (shx) g.setTransform(1, 0, shx, 1, -shx * top, 0); g.translate(0, 2 * b.y1 + r.gap); g.scale(1, -1); g.drawImage(content, 0, 0); g.restore();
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
    g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
    if (!(r.blur > 0)) return t;
    const u = env.newCanvas(W, H), ug = u.getContext("2d"); ug.filter = `blur(${(r.blur / 2).toFixed(1)}px)`; ug.drawImage(t, 0, 0); return u;
  }
  /** ✨: the sheen + the specular spot, clipped to the layer - drawn OVER it */
  function glossCanvas(env, content, r0, W, H) {
    const r = norm(r0), b = boxOfCanvas(content, W, H); if (!b) return null;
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
  const api = { KINDS, DEF, norm, fadeAt, waveDx, waveLum, alphaBox, mirrorPixels, sheen, mirrorCanvas, glossCanvas };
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
    function boxOf(L) { return L && L.canvas ? boxOfCanvas(L.canvas, L.canvas.width, L.canvas.height) : null; }
    /** the handle at the end of the reflection's dashed line (Mirror / Water: its far end, leaned sideways by lean; Gloss: the sheen's
        lower edge, turned by the light's angle) + 3.304.0 the OPACITY diamond on the line (as the drop shadow tool's: at the far end =
        solid, at the start = none) */
    function handleOf(L) {
      const r = refOf(L), b = r ? boxOf(L) : null; if (!b) return null; const q = norm(r), cx = (b.x0 + b.x1) / 2, hh = b.y1 - b.y0;
      let h;
      if (q.kind === "gloss") { const d = hh * q.size / 100, rot = (q.angle - 90) * Math.PI / 180; h = { ax: cx, ay: b.y0, x: cx - d * Math.sin(rot), y: b.y0 + d * Math.cos(rot), b, kind: q.kind }; }
      else h = { ax: cx, ay: b.y1 + q.gap, x: cx + hh * q.lean / 100, y: b.y1 + q.gap + hh * q.length / 100, b, kind: q.kind };
      h.op = q.opacity; h.sx = h.ax + (h.x - h.ax) * q.opacity; h.sy = h.ay + (h.y - h.ay) * q.opacity;
      return h;
    }
    /** how far along the line a point lies (0..1) = the opacity the diamond gives */
    function along(h, x, y) { const dx = h.x - h.ax, dy = h.y - h.ay, L2 = dx * dx + dy * dy || 1; return clamp(((x - h.ax) * dx + (y - h.ay) * dy) / L2, 0, 1); }
    /** a pointer at (fx, fy) -> the reflection's numbers: Mirror / Water {length, lean} (% of the layer's height, from the line's
        start); Gloss {size, angle} (the sheen's reach and the light's side) - the handle goes where the pointer is */
    function fromPoint(b, kind, fx, fy) {
      const hh = Math.max(1, b.y1 - b.y0), cx = (b.x0 + b.x1) / 2;
      if (kind === "gloss") { const dx = fx - cx, dy = Math.max(1, fy - b.y0), d = Math.hypot(dx, dy); return { size: Math.round(clamp(d / hh * 100, 5, 100)), angle: Math.round(clamp(90 + Math.atan2(-dx, dy) * 180 / Math.PI, 10, 170)) }; }
      return { length: Math.round(clamp((fy - b.y1 - opt.gap) / hh * 100, 5, 300)), lean: Math.round(clamp((fx - cx) / hh * 100, -300, 300)) };
    }
    function put(L, patch, live, label) {
      const f = (x) => { x.styles = Object.assign({}, x.styles); x.styles.reflection = norm(Object.assign({}, opt, refOf(x) || {}, { kind: opt.kind }, patch || {}, { on: true })); };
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
        if (h && Math.hypot(fx - h.sx, fy - h.sy) <= 9 / (S.zoom || 1) && Math.hypot(fx - h.sx, fy - h.sy) < Math.hypot(fx - h.x, fy - h.y)) { drag = { L: cur, b: h.b, kind: h.kind, slider: true, h }; return true; }
        if (near(fx, fy, h)) { drag = { L: cur, b: h.b, kind: h.kind, handle: true }; return true; }
        const i = E.layerAt(Math.round(fx), Math.round(fy)), L = i >= 0 ? S.layers[i] : null;
        if (!okLayer(L)) { say("🪞 click a layer - a shape, a text, a picture - to give it a reflection (Gloss on it, Mirror / Water under it)"); return false; }
        if (S.active !== i) E.setActive(i);
        drag = { L, b: boxOf(L), kind: opt.kind, x0: fx, y0: fy };
        return true;
      },
      move(e, fx, fy) {
        if (!drag || !drag.b) return;
        if (!drag.moved && !drag.handle && Math.hypot(fx - drag.x0, fy - drag.y0) < 4) return;
        drag.moved = true;
        if (drag.slider) { const op = Math.round(along(drag.h, fx, fy) * 100) / 100; opt.opacity = op; put(drag.L, { opacity: op }, true); E.drawOverlay(); return; }
        const p = fromPoint(drag.b, drag.kind, fx, fy); Object.assign(opt, p);
        put(drag.L, p, true); E.drawOverlay();
      },
      up() {
        const d = drag; drag = null; if (!d) return;
        store.set("opt", opt);
        if (d.moved && d.slider) { E.commitLive && E.commitLive("🪞 reflection opacity"); E.renderOptions(); E.drawOverlay(); say("🪞 reflection opacity " + Math.round(opt.opacity * 100) + " % - the diamond on the line, Ctrl+Z takes it back"); return; }
        if (d.moved) E.commitLive && E.commitLive(d.kind === "gloss" ? "🪞 gloss size / light" : "🪞 reflection length / lean");
        else put(d.L, {}, false, "🪞 " + KINDS[opt.kind].replace(/^\S+ /, "").toLowerCase() + " reflection");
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
      g.fillStyle = "#78c8ff"; g.fillRect(h.x - 5 * px, h.y - 5 * px, 10 * px, 10 * px); g.strokeStyle = "#000"; g.lineWidth = 1 * px; g.strokeRect(h.x - 5 * px, h.y - 5 * px, 10 * px, 10 * px);
      // 3.304.0: the opacity diamond (as the drop shadow tool's) + its % while dragged
      const r = 5 * px; g.beginPath(); g.moveTo(h.sx, h.sy - r); g.lineTo(h.sx + r, h.sy); g.lineTo(h.sx, h.sy + r); g.lineTo(h.sx - r, h.sy); g.closePath(); g.fillStyle = "#ffd166"; g.fill(); g.strokeStyle = "#1a1a1a"; g.lineWidth = 1 * px; g.stroke();
      if (drag && drag.slider) { g.font = `${11 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "#fff"; g.fillStyle = "#000"; const t = Math.round(h.op * 100) + "%"; g.strokeText(t, h.sx + 8 * px, h.sy - 6 * px); g.fillText(t, h.sx + 8 * px, h.sy - 6 * px); }
      g.restore();
    });
    E.reflect = { put: (L, r) => put(L, r || {}, false), of: refOf, handleOf };
  }
  api.install = install;
  root.PCReflect = api;
})(typeof window !== "undefined" ? window : globalThis);
