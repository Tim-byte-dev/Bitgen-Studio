/* filters6.js — 3.45.0: LIGHT / CLARITY / DEHAZE / FILM GRAIN AS ADJUSTMENT LAYERS + ADJUST COLORS ON CANVAS
 * (IMAGE-EDITOR-GAP Round 1 item 2). window.IEFilters6.
 *
 * Tim (verbatim): "please do what u can for the ps catchup"
 *
 *   The Develop filter's maths (filters5.js develop()) as their own adjustments, so each one can be an ADJUSTMENT LAYER
 *   (non-destructive, maskable, with an opacity and a blend mode) as well as an Image ▸ Adjustments command:
 *     ☼ Light          exposure, contrast, highlights, shadows, whites, blacks
 *     ◇ Clarity        clarity (local contrast in the midtones) + texture (fine detail)
 *     ◌ Dehaze         lifts haze away (or adds it, below 0)
 *     ⁘ Film Grain     amount, size, roughness
 *     🎯 Adjust Colors  one colour range (picked on the picture): hue, saturation, lightness; range + feather
 *   Image ▸ 🎯 Adjust Colors on Canvas: click a colour on the picture - an Adjust Colors layer takes that colour (the active
 *     one if it is an Adjust Colors layer, otherwise a new one); drag left / right to change its saturation, Ctrl + drag
 *     for the hue, Shift + drag for the lightness. Esc or the command again ends it.
 * Pure (Node: scripts/test-ie34500.js): adjustColors(s, w, h, p), hueWeight(hDeg, targetDeg, range, feather), FILTERS6,
 * ADJ6, register(fx, D), dragValue(start, dx, min, max).
 */
(function (root) {
  "use strict";
  // 3.60.0 (16 bits, IMAGE-EDITOR-GAP Round 3 item 12 c): an output / copy of the same kind as the input - a Float32Array
  // (a 16-bit document's pixels, pc16.js) stays float and unrounded; 8 bits exactly as before
  const LIKE = (a) => (a instanceof Float32Array ? new Float32Array(a.length) : new Uint8ClampedArray(a.length));
  const COPY = (a) => (a instanceof Float32Array ? Float32Array.from(a) : Uint8ClampedArray.from(a));
  const isNode = typeof module !== "undefined" && module.exports;
  const FX = isNode ? require("./filters.js") : root.IEFilters;
  const F5 = isNode ? require("./filters5.js") : root.IEFilters5;
  const N = (id, label, min, max, step, def) => ({ id, label, type: "range", min, max, step, def });
  const COL = (id, label, def, more) => Object.assign({ id, label, type: "color", def }, more || {});
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1))); return t * t * (3 - 2 * t); };

  /** the Develop filter with only these settings (everything else at zero) */
  const dev = (pick) => (s, w, h, p, ctx) => {
    const d = Object.assign(F5.DEV_DEFAULT(), pick(p || {}));
    return F5.develop(s, w, h, d, ctx);
  };

  /** how much a hue (degrees) belongs to the range around `target`: 1 inside range/2, falling to 0 over `feather` */
  function hueWeight(h, target, range, feather) {
    let d = Math.abs(((h - target) % 360 + 360) % 360); d = Math.min(d, 360 - d);
    const half = Math.max(0, range) / 2;
    if (d <= half) return 1;
    if (!(feather > 0)) return 0;
    return Math.max(0, 1 - (d - half) / feather);
  }

  /** 🎯 Adjust Colors: one colour range shifted in hue / saturation / lightness (greys are left alone) */
  function adjustColors(s, w, h, p) {
    const out = COPY(s);
    const dh = +p.hue || 0, ds = (+p.saturation || 0) / 100, dl = (+p.lightness || 0) / 100;
    if (!dh && !ds && !dl) return out;
    const t = FX.hex3(p.color || "#ff0000"), th = FX.rgb2hsl(t[0], t[1], t[2])[0] * 360;
    const range = p.range == null ? 60 : +p.range, feather = p.feather == null ? 30 : +p.feather;
    for (let i = 0; i < out.length; i += 4) {
      let [H, S, L] = FX.rgb2hsl(s[i], s[i + 1], s[i + 2]);
      const k = hueWeight(H * 360, th, range, feather) * smooth(0.03, 0.15, S) * smooth(0.02, 0.1, Math.min(L, 1 - L));
      if (k <= 0) continue;
      H = H + dh / 360 * k;
      S = ds >= 0 ? S + (1 - S) * ds * k : S * (1 + ds * k);
      L = dl >= 0 ? L + (1 - L) * dl * k : L * (1 + dl * k);
      const c = FX.hsl2rgb(((H % 1) + 1) % 1, Math.max(0, Math.min(1, S)), Math.max(0, Math.min(1, L)));
      out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2];
    }
    return out;
  }

  const FILTERS6 = [
    { id: "light", group: "Adjustments", after: "exposure", name: "Light",
      params: [N("exposure", "Exposure", -5, 5, 0.05, 0), N("contrast", "Contrast", -100, 100, 1, 0), N("highlights", "Highlights", -100, 100, 1, 0),
        N("shadows", "Shadows", -100, 100, 1, 0), N("whites", "Whites", -100, 100, 1, 0), N("blacks", "Blacks", -100, 100, 1, 0)],
      apply: dev((p) => ({ exposure: +p.exposure || 0, contrast: +p.contrast || 0, highlights: +p.highlights || 0, shadows: +p.shadows || 0, whites: +p.whites || 0, blacks: +p.blacks || 0 })) },
    { id: "clarity", group: "Adjustments", after: "vibrance", name: "Clarity",
      params: [N("clarity", "Clarity", -100, 100, 1, 0), N("texture", "Texture", -100, 100, 1, 0)], pad: () => 40,
      apply: dev((p) => ({ clarity: +p.clarity || 0, texture: +p.texture || 0 })) },
    { id: "dehaze", group: "Adjustments", after: "clarity", name: "Dehaze",
      params: [N("dehaze", "Dehaze", -100, 100, 1, 0)], pad: () => 40,
      apply: dev((p) => ({ dehaze: +p.dehaze || 0 })) },
    { id: "adjustcolors", group: "Adjustments", after: "huesat", name: "Adjust Colors",
      params: [COL("color", "Colour (click the picture)", "#ff0000", { eyedrop: true }), N("range", "Range (°)", 5, 180, 1, 60), N("feather", "Feather (°)", 0, 90, 1, 30),
        N("hue", "Hue", -180, 180, 1, 0), N("saturation", "Saturation", -100, 100, 1, 0), N("lightness", "Lightness", -100, 100, 1, 0)],
      apply: adjustColors },
    { id: "filmgrain", group: "Adjustments", after: "threshold", name: "Film Grain",
      params: [N("grain", "Amount", 0, 100, 1, 25), N("grainSize", "Size", 0, 100, 1, 25), N("grainRough", "Roughness", 0, 100, 1, 50)],
      apply: dev((p) => ({ grain: +p.grain || 0, grainSize: p.grainSize == null ? 25 : +p.grainSize, grainRough: p.grainRough == null ? 50 : +p.grainRough })) },
  ];
  // the adjustment layer kinds: [id, name, icon, after]
  const ADJ6 = [["light", "Light", "☼", "exposure"], ["clarity", "Clarity", "◇", "vibrance"], ["dehaze", "Dehaze", "◌", "clarity"],
    ["adjustcolors", "Adjust Colors", "🎯", "huesat"], ["filmgrain", "Film Grain", "⁘", "threshold"]];

  /** put them into the editor's lists (once): Image ▸ Adjustments in order, the adjustment layer kinds */
  function register(fx, D) {
    if (!fx || !F5) return;
    if (!fx.__filters6) {
      fx.__filters6 = true;
      for (const f of FILTERS6) {
        if (fx.byId(f.id)) continue;
        const k = f.after ? fx.FILTERS.findIndex((x) => x.id === f.after) : -1;
        if (k >= 0) fx.FILTERS.splice(k + 1, 0, f); else fx.FILTERS.push(f);
      }
    }
    if (D && D.ADJ_KINDS) for (const [id, n, ic, after] of ADJ6) {
      if (D.ADJ_KINDS.some((x) => x[0] === id)) continue;
      const k = D.ADJ_KINDS.findIndex((x) => x[0] === after);
      if (k >= 0) D.ADJ_KINDS.splice(k + 1, 0, [id, n, ic]); else D.ADJ_KINDS.push([id, n, ic]);
    }
  }

  /** a drag of dx screen pixels from `start`: half a unit per pixel, inside min..max */
  function dragValue(start, dx, min, max) { return Math.max(min, Math.min(max, Math.round((+start || 0) + dx / 2))); }

  /* ---------------- the page: 🎯 Adjust Colors on Canvas ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    let armed = false, drag = null;
    const isAC = (L) => !!(L && L.type === "adjust" && L.adj && L.adj.kind === "adjustcolors");
    const activeLayer = () => S.layers[S.active] || null;
    function setCursor() { if (E.stage) E.stage.style.cursor = armed ? "crosshair" : ""; }
    function arm(on) {
      armed = on == null ? !armed : !!on;
      if (armed && !S.w) { armed = false; say("Open a picture first"); }
      setCursor();
      if (armed) say("Click a colour on the picture, then drag: left / right = saturation, Ctrl = hue, Shift = lightness (Esc ends)");
      return armed;
    }
    /** the picture's colour at (x, y) without the Adjust Colors layer itself */
    function sampleBelow(L, x, y) {
      const was = L ? L.visible : true;
      if (L) L.visible = false;
      let c; try { c = E.flatten(); } finally { if (L) L.visible = was; }
      const d = c.getContext("2d").getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      return "#" + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
    }
    function down(ev) {
      if (!armed || ev.button !== 0 || !E.stage || !E.stage.contains(ev.target)) return;
      const [x, y] = E.pos(ev); if (x < 0 || y < 0 || x >= S.w || y >= S.h) return;
      ev.stopPropagation(); ev.preventDefault();
      let L = activeLayer();
      const hex = sampleBelow(isAC(L) ? L : null, x, y);
      if (!isAC(L)) { L = E.newAdjust("adjustcolors"); if (!L) return; }
      E.liveSet(L, (q) => { q.adj.params.color = hex; });
      const p = L.adj.params;
      drag = { L, x0: ev.clientX, start: { hue: +p.hue || 0, saturation: +p.saturation || 0, lightness: +p.lightness || 0 } };
    }
    function move(ev) {
      if (!drag) return;
      ev.stopPropagation(); ev.preventDefault();
      const dx = ev.clientX - drag.x0, key = ev.ctrlKey || ev.metaKey ? "hue" : ev.shiftKey ? "lightness" : "saturation";
      const lim = key === "hue" ? 180 : 100;
      E.liveSet(drag.L, (q) => { q.adj.params[key] = dragValue(drag.start[key], dx, -lim, lim); });
    }
    function up(ev) {
      if (!drag) return;
      ev.stopPropagation(); drag = null;
      E.commitLive("Adjust Colors on canvas");
      if (E.ui && E.ui.showTab) E.ui.showTab("pcProps");
    }
    win.addEventListener("pointerdown", down, true);
    win.addEventListener("pointermove", move, true);
    win.addEventListener("pointerup", up, true);
    win.addEventListener("keydown", (ev) => { if (armed && ev.key === "Escape") { arm(false); say("Adjust Colors on canvas: off"); } }, true);
    E.adjustColors = { arm, armed: () => armed, sampleBelow };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("image.adjcolors", "🎯 Adjust Colors on Canvas", "", () => arm(), { checked: () => armed, enabled: () => !!S.w }, ["Image", "image.autocolor", true]);
  }

  const api = { FILTERS6, ADJ6, register, install, adjustColors, hueWeight, dragValue };
  if (isNode) module.exports = api;
  else { root.IEFilters6 = api; register(root.IEFilters, root.PCDoc); }
})(typeof window !== "undefined" ? window : globalThis);
