/* pcfillnodes.js — THE INTERACTIVE FILL'S NODES ON THE CANVAS (3.91.0), window.PCFillNodes.
 *
 * Tim (verbatim): "yes, start with the on canvas gradient nodes" (docs/CORELDRAW-GAP.md Round A item 1 - CorelDRAW's
 * Interactive Fill).
 *
 * With the Gradient tool (G) and a vector shape or a text that has a gradient fill, the gradient's line (pctransp.js: its
 * ends + the fade diamond) now carries a NODE for every colour stop, a square in its colour:
 *   - click a node = it is picked (orange); drag it along the line = its place (between its neighbours); the end nodes still
 *     move the line's ends;
 *   - double-click the line = a new node there (the colour that was there); double-click a node / Delete = it goes (the
 *     two ends stay);
 *   - a palette colour clicked while a node is picked colours that node; a palette colour DRAGGED onto the line = a new
 *     node in it, onto a node = that node takes it;
 *   - the Gradient tool's bar: the fill's type (Linear, Elliptical, Conical, Rectangular), the picked node's colour,
 *     transparency and position, ✕ Delete node, Repeat (none / repeat / mirror), ⇄ Reverse.
 * Rectangular fills, diamond fills and repeated / mirrored ones are drawn from the stops pixel by pixel (patternStyle,
 * through pcdoc.gradStyle); the rest stay the canvas's own gradients. One undo step per change / drag.
 *
 * 3.92.0: the same nodes for the TRANSPARENCY tool's line (L.transp.stops, pctransp.js) - each node a grey (black = solid,
 *   white = see-through), its opacity on the bar, a palette grey clicked / dragged = its opacity (one engine: attach()).
 * Pure (Node: scripts/test-ie39100.js, test-ie39200.js): TYPES, REPEATS, parseColor, greyOf, opacityOfColour, stopsOf,
 * sampleAt, addStop, removeStop, moveStop, withStops, reverseStops, repeatT, tAt, lineT, needsPixels, lut, paint.
 */
(function (root) {
  "use strict";
  const TYPES = [["linear", "Linear", "▭"], ["radial", "Elliptical", "◎"], ["angle", "Conical", "◔"], ["rectangular", "Rectangular", "▣"]];
  const REPEATS = ["none", "repeat", "mirror"];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hex2 = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  /** "#rrggbb" | "rgba(r,g,b,a)" | "rgb()" -> [r, g, b, a 0..1] */
  function parseColor(c) {
    const s = String(c || "").trim(); let m = /^#([0-9a-f]{6})$/i.exec(s);
    if (m) { const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; }
    m = /^#([0-9a-f]{3})$/i.exec(s); if (m) return [...m[1]].map((h) => parseInt(h + h, 16)).concat(1);
    m = /rgba?\(([^)]+)\)/i.exec(s);
    if (m) { const v = m[1].split(",").map((x) => parseFloat(x)); return [v[0] || 0, v[1] || 0, v[2] || 0, v[3] == null || isNaN(v[3]) ? 1 : v[3]]; }
    return [0, 0, 0, 1];
  }
  const toHex = (rgb) => "#" + hex2(rgb[0]) + hex2(rgb[1]) + hex2(rgb[2]);
  /** a fill's stops [{t, c "#rrggbb", a}] sorted - from its stops, its css (the Gradient tool's drag) or c1 / c2 */
  function stopsOf(gr, fill) {
    const g = gr || {};
    let out;
    if (Array.isArray(g.stops) && g.stops.length > 1) out = g.stops.map((q) => ({ t: clamp(+(q.t != null ? q.t : q.at) || 0, 0, 1), c: /^#[0-9a-f]{6}$/i.test(String(q.c)) ? String(q.c).toLowerCase() : toHex(parseColor(q.c)), a: q.a == null ? 1 : clamp(+q.a, 0, 1) }));
    else if (Array.isArray(g.css) && g.css.length > 1) out = g.css.map(([t, c]) => { const p = parseColor(c); return { t: clamp(+t || 0, 0, 1), c: toHex(p), a: p[3] }; });
    else out = [{ t: 0, c: toHex(parseColor(g.c1 || fill || "#000000")), a: 1 }, { t: 1, c: toHex(parseColor(g.c2 || "#ffffff")), a: 1 }];
    return out.sort((a, b) => a.t - b.t);
  }
  /** the colour / transparency between the stops at t */
  function sampleAt(stops, t) {
    const s = stops, x = clamp(t, 0, 1);
    if (x <= s[0].t) return { c: s[0].c, a: s[0].a };
    for (let i = 1; i < s.length; i++) if (x <= s[i].t) {
      const A = s[i - 1], B = s[i], u = (x - A.t) / Math.max(1e-9, B.t - A.t), pa = parseColor(A.c), pb = parseColor(B.c);
      return { c: toHex(pa.map((v, k) => v + (pb[k] - v) * u)), a: A.a + (B.a - A.a) * u };
    }
    const L = s[s.length - 1]; return { c: L.c, a: L.a };
  }
  /** a node at t (its colour = what was there unless c / a given) -> {stops, index} */
  function addStop(stops, t, c, a) {
    const x = clamp(t, 0, 1), here = sampleAt(stops, x), n = { t: x, c: c || here.c, a: a == null ? here.a : clamp(a, 0, 1) };
    const out = stops.map((q) => Object.assign({}, q)).concat([n]).sort((p, q) => p.t - q.t);
    return { stops: out, index: out.indexOf(out.find((q) => q.t === n.t && q.c === n.c && q.a === n.a)) };
  }
  /** the node i goes - never an end node, never fewer than two */
  function removeStop(stops, i) { if (i <= 0 || i >= stops.length - 1 || stops.length <= 2) return stops.map((q) => Object.assign({}, q)); return stops.filter((_, k) => k !== i).map((q) => Object.assign({}, q)); }
  /** node i to t, kept between its neighbours (the ends stay at 0 and 1) */
  function moveStop(stops, i, t) {
    const out = stops.map((q) => Object.assign({}, q));
    if (i <= 0 || i >= out.length - 1) return out;
    out[i].t = clamp(t, out[i - 1].t + 0.001, out[i + 1].t - 0.001);
    return out;
  }
  /** the fill with these stops (c1 / c2 kept in step, the drag's css dropped - it would win) */
  function withStops(gr, stops) {
    const o = Object.assign({}, gr || {}, { stops: stops.map((q) => ({ t: +q.t.toFixed(4), c: q.c, a: +(+q.a).toFixed(4) })), c1: stops[0].c, c2: stops[stops.length - 1].c });
    delete o.css; return o;
  }
  function reverseStops(stops) { return stops.map((q) => Object.assign({}, q, { t: 1 - q.t })).reverse(); }
  /** t past the line: none = held at the ends, repeat = again from the start, mirror = back and forth */
  function repeatT(t, mode) {
    if (mode === "repeat") { const f = t - Math.floor(t); return t > 0 && f === 0 ? 1 : f; }
    if (mode === "mirror") { const f = Math.abs(t) % 2; return f > 1 ? 2 - f : f; }
    return clamp(t, 0, 1);
  }
  /** how far along the line {x0, y0, x1, y1} a point is (projected; may be < 0 or > 1) */
  function tAt(l, x, y) { const dx = l.x1 - l.x0, dy = l.y1 - l.y0, d2 = dx * dx + dy * dy || 1; return ((x - l.x0) * dx + (y - l.y0) * dy) / d2; }
  /** the fill's t at a point for each type (before repeat): linear projected, radial / diamond / rectangular from the start
   *  (rectangular = the larger of the two distances in the line's own frame), conical = the angle round the start */
  /** 3.109.0: the fill's second axis - perpendicular to the line, `aspect` times its length, turned by `skew` degrees
   *  (the free-scale / skew handle): {x0, y0, x1, y1, aspect, skew} -> [ex, ey] (from the start) */
  function axis2(l) {
    const dx = l.x1 - l.x0, dy = l.y1 - l.y0, a = l.aspect == null ? 1 : +l.aspect, s = (+l.skew || 0) * Math.PI / 180;
    const px = -dy * a, py = dx * a; return [px * Math.cos(s) - py * Math.sin(s), px * Math.sin(s) + py * Math.cos(s)];
  }
  /** squashed or slanted (needs the pixel painter) */
  const squashed = (l) => !!l && ((l.aspect != null && Math.abs(+l.aspect - 1) > 1e-3) || Math.abs(+l.skew || 0) > 1e-3);
  function lineT(type, l, x, y) {
    const dx = l.x1 - l.x0, dy = l.y1 - l.y0, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, px = x - l.x0, py = y - l.y0;
    let u = px * ux + py * uy, v = -px * uy + py * ux;
    if (squashed(l) && type !== "linear" && type !== "reflected") {   // 3.109.0: in the frame of the line and the second axis
      const [ex, ey] = axis2(l), det = dx * ey - dy * ex;
      if (Math.abs(det) > 1e-9) { const a = (px * ey - py * ex) / det, b = (dx * py - dy * px) / det; u = a * len; v = b * len; }
    }
    switch (type) {
      case "radial": return Math.hypot(u, v) / len;
      case "rectangular": return Math.max(Math.abs(u), Math.abs(v)) / len;
      case "diamond": return (Math.abs(u) + Math.abs(v)) / len;
      case "angle": { let a = Math.atan2(v, u) / (2 * Math.PI); if (a < 0) a += 1; return a; }
      case "reflected": return Math.abs(u) / len;
      default: return u / len;
    }
  }
  /** drawn pixel by pixel (the canvas has no such gradient) */
  function needsPixels(gr) { return !!gr && (gr.type === "rectangular" || gr.type === "diamond" || (gr.repeat === "repeat" || gr.repeat === "mirror") || (squashed(gr) && gr.type && gr.type !== "linear" && gr.type !== "reflected")); }
  /** [[t, css]] -> 256 RGBA (straight alpha) */
  function lut(cssStops) {
    const st = cssStops.map(([t, c]) => [clamp(+t || 0, 0, 1), parseColor(c)]).sort((a, b) => a[0] - b[0]), o = new Uint8ClampedArray(256 * 4);
    for (let k = 0; k < 256; k++) {
      const t = k / 255; let c = st[0][1];
      if (t >= st[st.length - 1][0]) c = st[st.length - 1][1];
      else for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const A = st[i - 1], B = st[i], u = (t - A[0]) / Math.max(1e-9, B[0] - A[0]); c = A[1].map((v, j) => v + (B[1][j] - v) * u); break; }
      o[k * 4] = c[0]; o[k * 4 + 1] = c[1]; o[k * 4 + 2] = c[2]; o[k * 4 + 3] = Math.round(c[3] * 255);
    }
    return o;
  }
  /** an RGBA buffer W x H whose pixel (i, j) is the picture point (ox + (i + .5) k, oy + (j + .5) k) */
  function paint(data, W, H, ox, oy, k, l, type, repeat, L) {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let t = lineT(type, l, ox + (i + 0.5) * k, oy + (j + 0.5) * k);
      if (type === "angle" && repeat !== "repeat" && repeat !== "mirror") t = clamp(t, 0, 1); else t = repeatT(t, repeat);
      const q = Math.round(t * 255) * 4, o = (j * W + i) * 4;
      data[o] = L[q]; data[o + 1] = L[q + 1]; data[o + 2] = L[q + 2]; data[o + 3] = L[q + 3];
    }
    return data;
  }
  /* ---- the page: a pattern for pcdoc.gradStyle (cached by what it is drawn from) */
  const cache = new Map();
  function patternStyle(g, box, l, cssStops, type, repeat) {
    const doc = root.document; if (!doc || !g.createPattern || !box || !(box.w > 0) || !(box.h > 0)) return null;
    const k = Math.max(1, Math.max(box.w, box.h) / 640), W = Math.max(1, Math.ceil(box.w / k)), H = Math.max(1, Math.ceil(box.h / k));
    const key = JSON.stringify([box.x, box.y, W, H, k, l.x0, l.y0, l.x1, l.y1, l.aspect, l.skew, cssStops, type, repeat]);
    let c = cache.get(key);
    if (!c) {
      c = doc.createElement("canvas"); c.width = W; c.height = H;
      const cg = c.getContext("2d"), id = cg.createImageData(W, H);
      paint(id.data, W, H, box.x, box.y, k, l, type, repeat, lut(cssStops)); cg.putImageData(id, 0, 0);
      cache.set(key, c); if (cache.size > 24) cache.delete(cache.keys().next().value);
    }
    const p = g.createPattern(c, "no-repeat");
    if (p.setTransform && root.DOMMatrix) p.setTransform(new root.DOMMatrix().translate(box.x, box.y).scale(k));
    return p;
  }

  /* ================================ the editor ================================ */
  /** 3.92.0: a grey for an opacity (CorelDRAW's transparency nodes: black = solid, white = see-through) and back */
  const greyOf = (a) => { const v = Math.round(255 * (1 - clamp(a, 0, 1))); return "#" + hex2(v) + hex2(v) + hex2(v); };
  const opacityOfColour = (hex) => { const c = parseColor(hex); return clamp(1 - (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255, 0, 1); };
  function install(E) {
    if (!E.transp) return;
    const G = E.tools && E.tools.gradient, TP = E.tools && E.tools.transparency;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    /* ---- the FILL's nodes (the Gradient tool): a shape's fillGrad or a text's Gradient Overlay */
    const fill = {
      tool: "gradient", T: G, word: "fill",
      target(Ly) {
        const A = Ly || E.layer(), l = A && E.transp.fillLine(A); if (!l) return null;
        if (l.kind === "shape") { const gr = A.shape.fillGrad; return { Ly: A, l, kind: "shape", gr, stops: stopsOf(gr, A.shape.fill), type: gr.type || "linear", repeat: gr.repeat || "none" }; }
        const go = A.styles.gradientOverlay;
        return { Ly: A, l, kind: "text", gr: go, stops: stopsOf(go).map((q) => Object.assign(q, { a: 1 })), type: go.style || "linear", repeat: "none" };
      },
      put(x, T, stops, more) {
        if (T.kind === "shape") x.shape.fillGrad = Object.assign(withStops(x.shape.fillGrad, stops), more || {});
        else { x.styles = Object.assign({}, x.styles); x.styles.gradientOverlay = Object.assign({}, x.styles.gradientOverlay, { stops: stops.map((q) => ({ c: q.c, at: +q.t.toFixed(4) })), c1: stops[0].c, c2: stops[stops.length - 1].c }, more || {}); }
      },
      css: (q) => { const c = parseColor(q.c); return `rgba(${c[0]},${c[1]},${c[2]},${q.a})`; },
      fromPalette: (hex) => ({ c: hex }),
      say: (q) => q.c,
    };
    /* ---- the TRANSPARENCY's nodes (the Transparency tool): L.transp.stops [{t, a = opacity}] */
    const transp = {
      tool: "transparency", T: TP, word: "transparency",
      target(Ly) {
        const A = Ly || E.layer(), r = A && E.transp.line(A); if (!r) return null;
        return { Ly: A, l: r.l, kind: "transp", stops: r.tp.stops.map((q) => ({ t: q.t, a: q.a, c: greyOf(q.a) })), type: r.tp.type, repeat: r.tp.repeat };
      },
      put(x, T, stops) { x.transp = E.transp.clean(Object.assign({}, x.transp, { stops: stops.map((q) => ({ t: +q.t.toFixed(4), a: +(+q.a).toFixed(4) })), on: true })); },
      css: (q) => greyOf(q.a),
      fromPalette: (hex) => { const a = opacityOfColour(hex); return { a, c: greyOf(a) }; },
      say: (q) => `${Math.round(q.a * 100)} % opaque`,
    };
    const specs = [fill, transp].filter((sp) => sp.T && !sp.T["_nodes_" + sp.tool]);
    for (const sp of specs) attach(E, sp, esc);
    const api = {};
    for (const sp of specs) api[sp.word] = sp.api;
    E.fillNodes = fill.api || null;
    E.transpNodes = transp.api || null;
    return api;
  }
  /** one tool's nodes: picks, drags, double-clicks, Delete, the palette, the overlay, the bar's node part */
  function attach(E, sp, esc) {
    const S = E.S, doc = E.doc || root.document, say = E.say, T0 = sp.T;
    T0["_nodes_" + sp.tool] = true;
    let sel = null, drag = null, lastDown = { t: 0, x: 0, y: 0 };
    const target = sp.target;
    const nodeXY = (l, t) => ({ x: l.x0 + (l.x1 - l.x0) * t, y: l.y0 + (l.y1 - l.y0) * t });
    const selOf = (T) => (sel && T && sel.Ly === T.Ly && sel.i < T.stops.length ? sel.i : -1);
    function hitNode(T, fx, fy) {
      const r = 8 / S.zoom; let best = -1, bd = r;
      T.stops.forEach((q, i) => { const p = nodeXY(T.l, q.t), d = Math.hypot(p.x - fx, p.y - fy); if (d <= bd) { bd = d; best = i; } });
      return best;
    }
    function nearLine(T, fx, fy) { const t = tAt(T.l, fx, fy); if (t < 0 || t > 1) return null; const p = nodeXY(T.l, t); return Math.hypot(p.x - fx, p.y - fy) <= 7 / S.zoom ? t : null; }
    function change(label, fn) { const T = target(); if (!T) return; E.setLayer(T.Ly, label, (x) => fn(x, T)); E.drawOverlay(); E.renderOptions(); }
    function addAt(T, t, c, a) {
      const r = addStop(T.stops, t, c, a);
      E.setLayer(T.Ly, `add ${sp.word} node`, (x) => sp.put(x, T, r.stops));
      sel = { Ly: T.Ly, i: r.index }; E.drawOverlay(); E.renderOptions();
      say(`${sp.word} node added at ${Math.round(t * 100)} % (${sp.say(r.stops[r.index])}) - drag it, set it from the palette, double-click or Delete takes it away`);
    }
    function removeSel() {
      const T = target(), i = selOf(T); if (!T || i <= 0 || i >= T.stops.length - 1) return false;
      E.setLayer(T.Ly, `delete ${sp.word} node`, (x) => sp.put(x, T, removeStop(T.stops, i)));
      sel = null; E.drawOverlay(); E.renderOptions(); say(`${sp.word} node deleted`); return true;
    }
    /** the picked node set from a palette colour (a transparency node: its grey = its opacity) or the bar */
    function setSel(patch, label) {
      const T = target(), i = selOf(T); if (i < 0) return false;
      const st = T.stops.map((q, k) => (k === i ? Object.assign({}, q, patch) : q));
      E.setLayer(T.Ly, label || `${sp.word} node`, (x) => sp.put(x, T, st)); E.drawOverlay(); E.renderOptions();
      say(`${sp.word} node ${i + 1}: ${sp.say(st[i])}`); return true;
    }
    const fromPal = (hex) => setSel(sp.fromPalette(hex));

    /* ---- the tool: presses on the nodes first, then the line's ends / diamond (pctransp), then a new drag */
    const d0 = T0.down, m0 = T0.move, u0 = T0.up, k0 = T0.key, l0 = T0.leave;
    /* 3.109.0: the free-scale / skew handle (◇ beside the start) on an elliptical, rectangular, diamond or conical fill */
    const skewOk = (T) => !!(T && sp.word === "fill" && T.kind === "shape" && T.type !== "linear" && T.type !== "reflected");
    const handleXY = (T) => { const l = Object.assign({}, T.l, { aspect: T.gr.aspect, skew: T.gr.skew }), [ex, ey] = axis2(l); return { x: T.l.x0 + ex, y: T.l.y0 + ey }; };
    let sk = null;
    T0.down = function (e, fx, fy) {
      const T = target(), now = Date.now(), dbl = now - lastDown.t < 380 && Math.hypot(fx - lastDown.x, fy - lastDown.y) < 6 / S.zoom;
      lastDown = { t: now, x: fx, y: fy };
      if (skewOk(T)) {
        const h = handleXY(T);
        if (Math.hypot(h.x - fx, h.y - fy) <= 8 / S.zoom) {
          if (dbl) { E.setLayer(T.Ly, "fill shape reset", (x) => { const g2 = Object.assign({}, x.shape.fillGrad); delete g2.aspect; delete g2.skew; x.shape.fillGrad = g2; }); E.drawOverlay(); say("fill: round / square again (no squash, no skew)"); return; }
          sk = { T }; return;
        }
      }
      if (T) {
        const i = hitNode(T, fx, fy), inner = i > 0 && i < T.stops.length - 1;
        if (dbl && inner) { sel = { Ly: T.Ly, i }; removeSel(); return; }
        if (inner) { sel = { Ly: T.Ly, i }; drag = { Ly: T.Ly, i, T }; E.drawOverlay(); E.renderOptions(); return; }
        if (i === 0 || i === T.stops.length - 1) { sel = { Ly: T.Ly, i }; E.renderOptions(); }   // an end: picked, and its end moves
        else if (dbl) { const t = nearLine(T, fx, fy); if (t != null) { addAt(T, t); return; } }
      }
      return d0.apply(this, arguments);
    };
    T0.move = function (e, fx, fy) {
      if (sk) {
        const l = sk.T.l, dx = l.x1 - l.x0, dy = l.y1 - l.y0, len = Math.hypot(dx, dy) || 1, hx = fx - l.x0, hy = fy - l.y0;
        let skew = (Math.atan2(hy, hx) - Math.atan2(dx, -dy)) * 180 / Math.PI; while (skew > 180) skew -= 360; while (skew < -180) skew += 360;
        if (e && e.shiftKey) skew = 0;   // Shift: squash only
        skew = Math.max(-80, Math.min(80, skew));
        const aspect = Math.max(0.05, Math.min(20, Math.hypot(hx, hy) / len));
        sk.moved = true; sk.v = { aspect: Math.round(aspect * 1000) / 1000, skew: Math.round(skew * 10) / 10 };
        E.liveSet(sk.T.Ly, (x) => { x.shape.fillGrad = Object.assign({}, x.shape.fillGrad, sk.v); }); E.drawOverlay(); return;
      }
      if (!drag) return m0.apply(this, arguments);
      const d = drag; d.moved = true;
      const st = moveStop(d.T.stops, d.i, tAt(d.T.l, fx, fy));
      E.liveSet(d.Ly, (x) => sp.put(x, d.T, st));
      d.t = st[d.i].t; E.drawOverlay();
    };
    T0.up = function () {
      if (sk) { const g2 = sk; sk = null; if (g2.moved) { E.commitLive("fill squash / skew"); say(`fill: ${Math.round(g2.v.aspect * 100)} % wide, skewed ${g2.v.skew}° - double-click the ◇ to put it back`); } E.drawOverlay(); return; }
      if (!drag) return u0.apply(this, arguments);
      const d = drag; drag = null;
      if (d.moved) { E.commitLive(`move ${sp.word} node`); say(`${sp.word} node ${d.i + 1} at ${Math.round(d.t * 100)} %`); E.renderOptions(); }
      E.drawOverlay();
    };
    T0.key = function (ev) {
      if ((ev.key === "Delete" || ev.key === "Backspace") && sel && target() && removeSel()) return true;
      if (ev.key === "Escape" && drag) { if (drag.moved) E.cancelLive(); drag = null; E.drawOverlay(); return true; }
      return k0 ? k0.apply(this, arguments) : false;
    };
    T0.leave = function () { if (drag) { if (drag.moved) E.cancelLive(); drag = null; } return l0 ? l0.apply(this, arguments) : undefined; };

    /* ---- the nodes drawn over the line */
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== sp.tool) return;
      const T = target(); if (!T) return;
      if (skewOk(T)) {   // 3.109.0: the ◇ free-scale / skew handle, on a dashed line from the start
        const h = handleXY(T); g.save(); g.setLineDash([3 * px, 3 * px]); g.strokeStyle = "rgba(38,128,235,.8)"; g.lineWidth = px; g.beginPath(); g.moveTo(T.l.x0, T.l.y0); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]);
        const r = 5 * px; g.fillStyle = "#fff"; g.strokeStyle = "#2680eb"; g.lineWidth = 1.5 * px; g.beginPath(); g.moveTo(h.x, h.y - r); g.lineTo(h.x + r, h.y); g.lineTo(h.x, h.y + r); g.lineTo(h.x - r, h.y); g.closePath(); g.fill(); g.stroke(); g.restore();
      }
      const si = selOf(T);
      g.save();
      T.stops.forEach((q, i) => {
        const p = nodeXY(T.l, q.t), r = (i === si ? 6 : 4.5) * px;
        if (sp.tool === "gradient" && q.a < 1) { g.fillStyle = "#fff"; g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r); g.fillStyle = "#bbb"; g.fillRect(p.x - r, p.y - r, r, r); g.fillRect(p.x, p.y, r, r); }
        g.fillStyle = sp.css(q); g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
        g.lineWidth = (i === si ? 2 : 1) * px; g.strokeStyle = i === si ? "#f59e2c" : "#2680eb"; g.strokeRect(p.x - r, p.y - r, 2 * r, 2 * r);
        if (i !== 0 && i !== T.stops.length - 1) { g.strokeStyle = "#fff"; g.lineWidth = px; g.strokeRect(p.x - r - px, p.y - r - px, 2 * r + 2 * px, 2 * r + 2 * px); }
      });
      if (drag && drag.moved) { const p = nodeXY(T.l, drag.t); g.font = `${11 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "#fff"; g.fillStyle = "#000"; const s = Math.round(drag.t * 100) + " %"; g.strokeText(s, p.x + 8 * px, p.y - 8 * px); g.fillText(s, p.x + 8 * px, p.y - 8 * px); }
      g.restore();
    });

    /* ---- the tool's bar */
    const o0 = T0.options, b0 = T0.bindOptions;
    T0.options = function () {
      const base = o0.apply(this, arguments), T = S.w ? target() : null; if (!T) return base;
      const i = selOf(T), q = i >= 0 ? T.stops[i] : null, end = i === 0 || i === T.stops.length - 1;
      let h = `<span class="sep"></span><span class="pcfn" id="${sp.tool === "gradient" ? "pcFillNodes" : "pcTranspNodes"}" style="display:inline-flex;align-items:center;gap:4px">`;
      if (sp.tool === "gradient") {
        const shape = T.kind === "shape", types = shape ? TYPES : TYPES.filter(([k]) => k === "linear" || k === "radial" || k === "angle");
        h += `<span class="tn" title="The picked ${shape ? "shape" : "text"}'s gradient fill">Fill</span>` + types.map(([k, n, gl]) => `<button type="button" class="ghost kxsm fnty${T.type === k ? " on" : ""}" data-fty="${k}" title="${n} fill">${gl}</button>`).join("") + `<span class="sep"></span>`;
        h += q ? `<label title="The picked node's colour">Node ${i + 1} <input type="color" id="fnC" value="${esc(q.c)}"></label>`
          + (shape ? `<label title="The picked node's transparency (%)">Transp. <input type="number" id="fnA" min="0" max="100" step="1" value="${Math.round((1 - q.a) * 100)}" style="width:48px"></label>` : "") : "";
      } else if (q) h += `<label title="The picked node's opacity (%) - 100 = solid, 0 = see-through; a palette grey sets it too (black = solid, white = see-through)">Node ${i + 1} <input type="number" id="tnA" min="0" max="100" step="1" value="${Math.round(q.a * 100)}" style="width:48px"> %</label>`;
      h += q ? `<label title="The node's place along the line (%) - the end nodes stay at 0 and 100">Pos. <input type="number" id="${sp.tool === "gradient" ? "fnP" : "tnP"}" min="0" max="100" step="1" value="${Math.round(q.t * 100)}" style="width:48px"${end ? " disabled" : ""}></label>`
          + `<button type="button" class="ghost" id="${sp.tool === "gradient" ? "fnDel" : "tnDel"}" title="Delete the node (Delete; or double-click it)"${end ? " disabled" : ""}>✕</button>`
        : `<span style="color:var(--pc-dim);font-size:11px" title="Click a node on the line to pick it; double-click the line to add one; drag a palette colour onto the line">${T.stops.length} nodes - click one</span>`;
      if (sp.tool === "gradient") h += (T.kind === "shape" ? `<label title="Past the line's ends: held, repeated or mirrored">Repeat <select id="fnR">${REPEATS.map((r) => `<option value="${r}"${T.repeat === r ? " selected" : ""}>${{ none: "None", repeat: "Repeat", mirror: "Mirror" }[r]}</option>`).join("")}</select></label>` : "")
        + `<button type="button" class="ghost" id="fnRev" title="Reverse the fill">⇄</button>`;
      return base + h + "</span>";
    };
    T0.bindOptions = function (o) {
      const r = b0.apply(this, arguments), T = target(); if (!T) return r;
      const q = (id) => o.querySelector("#" + id), i = selOf(T);
      if (sp.tool === "gradient") {
        // a vector fill is picked: the bar's pixel-only parts (Mode, Opacity, the drag's own types, Reverse) step aside so the
        // fill's own part fits - its type buttons set the next drag's type too
        const hide = (el) => { const lb = el && (el.closest("label") || el); if (lb) lb.style.display = "none"; };
        hide(q("ptGBlend")); hide(q("ptGOp")); hide(q("ptGRev")); o.querySelectorAll(".ptgt").forEach((x) => { x.style.display = "none"; });
        o.querySelectorAll("[data-fty]").forEach((b) => { b.onclick = () => { if (["linear", "radial", "angle"].includes(b.dataset.fty)) { S.gradType = b.dataset.fty; if (E.store) E.store.set("t.gtype", S.gradType); } change("fill type", (x, T2) => { if (T2.kind === "shape") x.shape.fillGrad = Object.assign({}, x.shape.fillGrad, { type: b.dataset.fty }); else { x.styles = Object.assign({}, x.styles); x.styles.gradientOverlay = Object.assign({}, x.styles.gradientOverlay, { style: b.dataset.fty }); } }); }; });
        if (q("fnC")) q("fnC").onchange = (e) => setSel({ c: e.target.value.toLowerCase() }, "fill node colour");
        if (q("fnA")) q("fnA").onchange = (e) => setSel({ a: clamp(1 - (+e.target.value || 0) / 100, 0, 1) }, "fill node transparency");
        if (q("fnP")) q("fnP").onchange = (e) => change("move fill node", (x, T2) => sp.put(x, T2, moveStop(T2.stops, i, (+e.target.value || 0) / 100)));
        if (q("fnDel")) q("fnDel").onclick = () => removeSel();
        if (q("fnR")) q("fnR").onchange = (e) => change("fill repeat", (x) => { x.shape.fillGrad = Object.assign({}, x.shape.fillGrad, { repeat: e.target.value }); });
        if (q("fnRev")) q("fnRev").onclick = () => { if (sel && sel.Ly === T.Ly) sel = { Ly: T.Ly, i: T.stops.length - 1 - sel.i }; change("reverse fill", (x, T2) => sp.put(x, T2, reverseStops(T2.stops))); };
      } else {
        if (q("tnA")) q("tnA").onchange = (e) => { const a = clamp((+e.target.value || 0) / 100, 0, 1); setSel({ a, c: greyOf(a) }, "transparency node"); };
        if (q("tnP")) q("tnP").onchange = (e) => change("move transparency node", (x, T2) => sp.put(x, T2, moveStop(T2.stops, i, (+e.target.value || 0) / 100)));
        if (q("tnDel")) q("tnDel").onclick = () => removeSel();
        const fl = q("ptpFlip"); if (fl) { const f0 = fl.onclick; fl.onclick = () => { if (sel && sel.Ly === T.Ly) sel = { Ly: T.Ly, i: T.stops.length - 1 - sel.i }; f0(); }; }
      }
      o.querySelectorAll(".pcfn input").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
      return r;
    };

    /* ---- the palette: a click sets the picked node; a colour dragged onto the line adds a node / sets one */
    const chips = doc.getElementById("pcPalChips");
    if (chips) {
      let pd = null, swallow = false;
      chips.addEventListener("click", (e) => {
        if (swallow) { swallow = false; e.stopImmediatePropagation(); e.preventDefault(); return; }
        if (S.tool !== sp.tool) return;
        const b = e.target.closest(".c"); if (!b || !/^#[0-9a-f]{6}$/i.test(b.dataset.c || "")) return;
        if (sel && selOf(target()) >= 0 && fromPal(b.dataset.c.toLowerCase())) { e.stopImmediatePropagation(); e.preventDefault(); }
      }, true);
      chips.addEventListener("pointerdown", (e) => {
        if (S.tool !== sp.tool || e.button !== 0) return;
        const b = e.target.closest(".c"); if (!b || !/^#[0-9a-f]{6}$/i.test(b.dataset.c || "") || !target()) return;
        pd = { c: b.dataset.c.toLowerCase(), x: e.clientX, y: e.clientY, on: false };
      });
      doc.addEventListener("pointermove", (e) => { if (pd && !pd.on && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 5) { pd.on = true; doc.body.style.cursor = "copy"; } });
      doc.addEventListener("pointerup", (e) => {
        const d = pd; pd = null; if (!d || !d.on) return;
        doc.body.style.cursor = ""; swallow = true; setTimeout(() => { swallow = false; }, 400);
        const st = E.stage, T = target(); if (!st || !T) return;
        const r = st.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
        const fx = (e.clientX - r.left - S.panX) / S.zoom, fy = (e.clientY - r.top - S.panY) / S.zoom, i = hitNode(T, fx, fy);
        if (i >= 0) { sel = { Ly: T.Ly, i }; fromPal(d.c); return; }
        const t = nearLine(T, fx, fy), v = sp.fromPalette(d.c);
        if (t != null) addAt(T, t, v.c, v.a);
        else say(`drop the colour on the ${sp.word} line (a new node) or on a node`);
      });
    }
    sp.api = { target, select: (i) => { const T = target(); sel = T ? { Ly: T.Ly, i } : null; E.drawOverlay(); E.renderOptions(); }, selected: () => selOf(target()),
      addAt: (t, c, a) => { const T = target(); if (T) addAt(T, t, c, a); }, remove: removeSel, colour: fromPal, set: setSel };
  }

  const api = { TYPES, REPEATS, parseColor, greyOf, opacityOfColour, stopsOf, sampleAt, addStop, removeStop, moveStop, withStops, reverseStops, repeatT, tAt, lineT, axis2, squashed, needsPixels, lut, paint, patternStyle, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCFillNodes = api;
})(typeof window !== "undefined" ? window : globalThis);
