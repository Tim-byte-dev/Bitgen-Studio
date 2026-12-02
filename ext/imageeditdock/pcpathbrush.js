/* bitGen Studio — 3.128.0: SCATTER and PATTERN BRUSHES along a path (Illustrator gap Round G item 2), window.PCPathBrush.
 *
 * Two more types in 🔁 Pattern (pcrepeat.js - pick the shape, then the path, Layer ▸ 🔁 Pattern (Repeat the Shape)…):
 *   Scatter brush   copies strewn along the path: Spacing (% of a copy's width), Size (random between two %), Scatter (how
 *                   far off the path, random, % of a copy's height), Rotation (random ± °), ☑ turned with the path, a Seed
 *                   (the same seed = the same strewing)
 *   Pattern brush   the TILE bent along the path - the picked shape, or a tile of the Pattern Library (Edit ▸ ▦ Make Pattern
 *                   makes them, 3.127): Size %, Fit = Stretch to fit (a whole number of tiles, stretched a little) or Add space
 *                   (tiles at their size, the rest as gaps between them); each sub-path on its own
 *   Live            ☑ (on for these two): the layer is drawn again by itself when its path or its shape changes - edit the
 *                   path's nodes, recolour the shape, and the brush follows (no undo step of its own: it follows the others)
 * Pure (Node: scripts/test-ie312800.js): rng(seed), scatterPlaces(polys, o, w, h), tileSlices(polys, tw, th, o). */
(function (root) {
  "use strict";
  const R = () => root.PCRepeat || (typeof require === "function" ? require("./pcrepeat.js") : null);
  /** a small seeded random number generator (mulberry32): 0 <= x < 1 */
  function rng(seed) {
    let a = (Math.round(+seed || 1) >>> 0) || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const tabsOf = (polys) => (polys || []).filter((p) => p && p.pts && p.pts.length >= 2).map((p) => Object.assign(R().polyLen(p.pts), { closed: !!p.closed }));
  /** the scatter brush's copies: [{x, y, rot, s}] - w x h = the copy's size */
  function scatterPlaces(polys, o, w, h) {
    const tabs = tabsOf(polys), T = tabs.reduce((s, t) => s + t.total, 0); if (!(T > 0) || !(w > 0)) return [];
    const r = rng(o.seed), a0 = (Math.min(o.start, o.end) / 100) * T, b0 = (Math.max(o.start, o.end) / 100) * T, out = [];
    let s = a0;
    while (s <= b0 + 1e-9 && out.length < 5000) {
      const size = (o.sizeLo + (o.sizeHi - o.sizeLo) * r()) / 100, off = (r() * 2 - 1) * (o.scatter / 100) * h * size, spin = (r() * 2 - 1) * o.rotRand;
      let k = 0, q = s; while (k < tabs.length - 1 && q > tabs[k].total) { q -= tabs[k].total; k++; }
      const p = R().pointOn(tabs[k], q), n = p.a + Math.PI / 2;
      out.push({ x: p.x + Math.cos(n) * off, y: p.y + Math.sin(n) * off, rot: (o.turned ? p.a : 0) + (o.turn + spin) * Math.PI / 180, s: size });
      s += Math.max(1, w * size * o.spacing / 100);
    }
    return out;
  }
  /** the pattern brush: the tile (tw x th) cut into thin columns, each put where it falls along the path, turned with it.
   *  -> [{sx, sw, x, y, a, dw, dh}] (sx / sw = the column in the tile; dw x dh = its size on the picture) */
  function tileSlices(polys, tw, th, o) {
    const out = [], k = (o.scale0 || 100) / 100, w = tw * k, h = th * k;
    if (!(tw > 0) || !(th > 0) || !(w > 0)) return out;
    for (const tab of tabsOf(polys)) {
      const a0 = (Math.min(o.start, o.end) / 100) * tab.total, T = (Math.max(o.start, o.end) / 100) * tab.total - a0; if (!(T > 0.5)) continue;
      const stretch = o.fit !== "space", n = stretch ? Math.max(1, Math.round(T / w)) : Math.max(1, Math.floor(T / w));
      const len = stretch ? T / n : Math.min(w, T), gap = stretch ? 0 : Math.max(0, (T - n * len) / n);
      const cols = Math.max(1, Math.min(tw, Math.ceil(len / 2))), sw = tw / cols;   // about 2 px of picture a column
      for (let i = 0; i < n; i++) {
        const start = a0 + gap / 2 + i * (len + gap);
        for (let j = 0; j < cols; j++) {
          const p = R().pointOn(tab, start + (j + 0.5) / cols * len);
          out.push({ sx: j * sw, sw, x: p.x, y: p.y, a: p.a, dw: len / cols + 0.6, dh: h });   // + 0.6 px: no hairline between columns
        }
        if (out.length > 200000) return out;
      }
    }
    return out;
  }
  const pure = { rng, scatterPlaces, tileSlices };

  /** the live part: a 🔁 brush layer drawn again when its path / shape / tile changes (screen renders) */
  function install(E) {
    const S = E.S, D = E.D;
    if (!D || !D.render || !E.repeat) return;
    const seen = new WeakMap();
    const byId = (id) => S.layers.find((l) => l.id === id) || null;
    function sigOf(L) {
      const rp = L.repeat, src = byId(rp.src), ref = rp.path;
      let ps = "";
      if (ref && ref.k === "shape") { const P = byId(ref.id); ps = P ? JSON.stringify(P.shape) : "-"; }
      else if (ref) { const p = E.repeat.pathOf(ref); ps = p ? JSON.stringify(p) : "-"; }
      return (src ? src.id + ":" + (src.ver || 0) : "-") + "|" + ps + "|" + JSON.stringify(rp.o) + "|" + S.w + "x" + S.h;
    }
    let busy = false;
    const prev = D.render;
    D.render = function (d, env) {
      if (!busy && env && env.screen && d && d.layers === S.layers) {
        busy = true;
        try {
          for (const L of S.layers) {
            if (!L.repeat || !L.repeat.o || !L.repeat.o.live || !L.canvas) continue;
            const sig = sigOf(L), was = seen.get(L);
            if (was === sig) continue;
            seen.set(L, sig);
            if (was === undefined) continue;                       // first sight: as it was made
            const src = byId(L.repeat.src); if (!src) continue;
            const r = E.repeat.render(src, L.repeat.path, L.repeat.o); if (r.error || !r.canvas) continue;
            const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(r.canvas, 0, 0); L.ver = (L.ver || 0) + 1;
          }
        } finally { busy = false; }
      }
      return prev.apply(this, arguments);
    };
    E.pathBrush = { sigOf };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCPathBrush = api;
})(typeof window !== "undefined" ? window : globalThis);
