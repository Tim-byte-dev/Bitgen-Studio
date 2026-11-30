/* pcsky.js — 3.48.0: ☁ SKY REPLACEMENT (IMAGE-EDITOR-GAP Round 1 item 4), window.PCSky.
 *
 * Tim (verbatim): "Please continue with the photoshop catchup."
 *
 * Edit ▸ ☁ Sky Replacement…: the sky is found (Select Sky's own mask - pcselect.js skyMask; a selection you made wins),
 * a new sky goes in and the foreground takes a little of its colour - live on the canvas while you choose:
 *   Sky        built-in skies drawn here (clear blue, blue with clouds, sunset, golden hour, dusk, overcast, night) or
 *              ▸ From a file… (any picture)
 *   Shift edge (−60..60 px: + more sky, − less), Fade edge (0..80 px), Brightness, Temperature, Scale (100..300 %),
 *   Flip, Lighting (how much the foreground takes the sky's colour: a Photo Filter layer)
 *   Apply      two layers in one undo step: "Sky" (the picture, its LAYER MASK = the sky - paint it to fix the skyline)
 *              and "Sky Lighting" (Photo Filter in the sky's average colour, masked to the foreground)
 * Pure (Node: scripts/test-ie34800.js): SKIES, skyPixels(kind, w, h, seed), blurU8(m, w, h, r), softMask(m, w, h, shift,
 * fade), tone(rgba, brightness, temperature), avgColor(rgba, mask), coverRect(sw, sh, dw, dh, scale), skyline(m, w, h).
 */
(function (root) {
  "use strict";
  const SKIES = [["blue", "Clear blue"], ["clouds", "Blue with clouds"], ["sunset", "Sunset"], ["golden", "Golden hour"], ["dusk", "Dusk"], ["overcast", "Overcast"], ["night", "Night"]];
  // top colour, horizon colour, cloud colour, cloud amount (0..1)
  const LOOK = {
    blue: [[38, 104, 196], [160, 204, 240], [255, 255, 255], 0], clouds: [[44, 112, 200], [170, 210, 242], [250, 250, 252], 0.55],
    sunset: [[52, 46, 110], [250, 150, 70], [255, 196, 150], 0.45], golden: [[96, 140, 200], [252, 210, 140], [255, 236, 200], 0.35],
    dusk: [[16, 22, 64], [190, 110, 130], [120, 90, 130], 0.25], overcast: [[150, 156, 166], [205, 208, 212], [230, 231, 234], 0.8],
    night: [[4, 8, 24], [24, 36, 78], [40, 48, 80], 0.1],
  };
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  /** a smooth value noise (0..1) - fbm of 5 octaves */
  function noise2(seed) {
    const hash = (x, y) => { let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
    const sm = (t) => t * t * (3 - 2 * t);
    const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
    return (x, y) => { let s = 0, amp = 0.5, f = 1; for (let o = 0; o < 5; o++) { s += v(x * f, y * f) * amp; f *= 2; amp *= 0.5; } return s / 0.96875; };
  }
  /** a built-in sky w x h (RGBA): the gradient top -> horizon, clouds (wider than tall), stars at night */
  function skyPixels(kind, w, h, seed) {
    const L = LOOK[kind] || LOOK.blue, [top, hor, cl, amt] = L, out = new Uint8ClampedArray(w * h * 4), n = noise2(seed || 7);
    const sc = 6 / Math.max(w, h);
    for (let y = 0; y < h; y++) {
      const t = Math.pow(y / Math.max(1, h - 1), 0.8);
      const gr = [0, 1, 2].map((c) => top[c] + (hor[c] - top[c]) * t);
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4; let r = gr[0], g = gr[1], b = gr[2];
        if (amt > 0) {
          const v = n(x * sc, y * sc * 2.2), k = Math.max(0, Math.min(1, (v - (1 - amt) * 0.75 - 0.2) * 3.2)) * (1 - t * 0.35);
          r += (cl[0] - r) * k; g += (cl[1] - g) * k; b += (cl[2] - b) * k;
        }
        if (kind === "night") { const q = ((x * 73856093) ^ (y * 19349663)) >>> 0; if (q % 997 === 0) { r = g = b = 200 + (q % 55); } }
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
      }
    }
    return out;
  }
  /** box blur of a 0..255 mask, radius r (two passes each way) -> Uint8ClampedArray */
  function blurU8(m, w, h, r) {
    r = Math.round(r); if (r < 1) return Uint8ClampedArray.from(m);
    let a = Float32Array.from(m), b = new Float32Array(w * h);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
    }
    return Uint8ClampedArray.from(a);
  }
  /** the sky mask moved out (+) / in (−) by `shift` px, then faded over `fade` px */
  function softMask(m, w, h, shift, fade) {
    let out = Uint8ClampedArray.from(m);
    const s = Math.round(+shift || 0);
    if (s) { const bl = blurU8(m, w, h, Math.abs(s)), th = s > 0 ? 24 : 232; for (let i = 0; i < out.length; i++) out[i] = bl[i] > th ? 255 : 0; }
    const f = Math.round(+fade || 0);
    return f > 0 ? blurU8(out, w, h, f / 2) : out;
  }
  /** brightness (−100..100) and temperature (−100 cool .. 100 warm) in place */
  function tone(d, br, temp) {
    const k = 1 + (+br || 0) / 100, t = (+temp || 0) / 100 * 40;
    if (k === 1 && !t) return d;
    for (let i = 0; i < d.length; i += 4) { d[i] = clamp(d[i] * k + t); d[i + 1] = clamp(d[i + 1] * k + t * 0.2); d[i + 2] = clamp(d[i + 2] * k - t); }
    return d;
  }
  /** the average colour where the mask is over half -> [r, g, b] */
  function avgColor(d, mask) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) if (!mask || mask[j] > 127) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : [128, 128, 128];
  }
  /** a picture sw x sh covering dw x dh (scaled up by scale %), centred across, its bottom at the box's bottom */
  function coverRect(sw, sh, dw, dh, scale) {
    const k = Math.max(dw / sw, dh / sh) * Math.max(1, (+scale || 100) / 100), w = sw * k, h = sh * k;
    return { x: (dw - w) / 2, y: dh - h, w, h };
  }
  /** the lowest row with sky in it (+ 1) - the sky picture fills down to there */
  function skyline(m, w, h) { for (let y = h - 1; y >= 0; y--) { const o = y * w; for (let x = 0; x < w; x++) if (m[o + x] > 127) return y + 1; } return 0; }

  function install(E) {
    const S = E.S, doc = E.doc || root.document, D = root.PCDoc, PS = root.PCSelect;
    const say = (t) => (E.say ? E.say(t) : null);
    let st = null;          // the open dialog: {base, w, h, opts, img, preview}
    const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
    function source() {
      const o = st.opts, w = S.w, h = S.h, bottom = Math.max(Math.round(h * 0.25), skyline(st.base, w, h));
      const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
      let pic = st.img;
      if (!pic) { const pw = Math.min(w, 1600), ph = Math.max(8, Math.round(bottom * pw / w)), p = doc.createElement("canvas"); p.width = pw; p.height = ph; const id = p.getContext("2d").createImageData(pw, ph); id.data.set(skyPixels(o.sky, pw, ph, 7)); p.getContext("2d").putImageData(id, 0, 0); pic = p; }
      const r = coverRect(pic.naturalWidth || pic.width, pic.naturalHeight || pic.height, w, bottom, o.scale);
      g.save(); if (o.flip) { g.translate(w, 0); g.scale(-1, 1); } g.imageSmoothingQuality = "high"; g.drawImage(pic, r.x, r.y, r.w, r.h); g.restore();
      if (r.y + r.h < h) { g.drawImage(c, 0, Math.max(0, r.y + r.h - 1), w, 1, 0, r.y + r.h, w, h - (r.y + r.h)); }   // below the picture: its last row (hidden by the mask anyway)
      const d = g.getImageData(0, 0, w, h); tone(d.data, o.bright, o.temp); g.putImageData(d, 0, 0);
      return c;
    }
    function build() {
      const w = S.w, h = S.h, mask = softMask(st.base, w, h, st.opts.shift, st.opts.fade), sky = source();
      const pv = doc.createElement("canvas"); pv.width = w; pv.height = h; const g = pv.getContext("2d");
      g.drawImage(sky, 0, 0);
      const d = g.getImageData(0, 0, w, h); for (let i = 0; i < mask.length; i++) d.data[i * 4 + 3] = mask[i]; g.putImageData(d, 0, 0);
      const sd = sky.getContext("2d").getImageData(0, 0, w, h).data;
      st.built = { mask, sky, preview: pv, color: hex(avgColor(sd, mask)) };
      if (E.drawOverlay) E.drawOverlay();
    }
    if (E.overlayHooks) E.overlayHooks.push((g) => { if (st && st.built && st.built.preview) { g.save(); g.globalAlpha = 1; g.drawImage(st.built.preview, 0, 0); g.restore(); } });
    function maskCanvas(m, invert) {
      const c = E.newMask("#000"); const g = c.canvas.getContext("2d"), id = g.createImageData(S.w, S.h);
      for (let i = 0; i < m.length; i++) { const v = invert ? 255 - m[i] : m[i]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      g.putImageData(id, 0, 0); return c;
    }
    function apply() {
      if (!st || !st.built) return null;
      const b = st.built, o = st.opts;
      const sky = E.makeLayer("Sky", S.w, S.h); sky.canvas.getContext("2d").drawImage(b.sky, 0, 0); sky.mask = maskCanvas(b.mask, false);
      let lit = null;
      if (o.light > 0 && root.IEFilters && root.IEFilters.byId("photofilter")) {
        lit = E.makeLayer("Sky Lighting", S.w, S.h, "adjust");
        lit.adj = { kind: "photofilter", params: Object.assign(root.IEFilters.defaults(root.IEFilters.byId("photofilter")), { color: b.color, density: Math.max(1, Math.round(o.light * 0.6)), preserve: true }) };
        lit.mask = maskCanvas(b.mask, true);
      }
      const A = E.layer && E.layer();
      E.structOp("☁ sky replacement", () => {
        S.layers = D.insert(S.layers, sky, A ? A.id : null, false);
        if (lit) S.layers = D.insert(S.layers, lit, sky.id, false);
        S.active = S.layers.indexOf(sky);
      });
      close();
      if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      say("☁ new sky: the Sky layer's mask is the skyline (paint it to fix it); Sky Lighting tints the foreground");
      return { sky, lit };
    }
    function close() { st = null; const el = doc.getElementById("pcSkyDlg"); if (el) el.remove(); if (E.drawOverlay) E.drawOverlay(); }
    function open(opts) {
      if (!S.w) return say("open a picture first"), null;
      const flat = E.flatten(), w = S.w, h = S.h, rgba = flat.getContext("2d").getImageData(0, 0, w, h).data;
      let base = E.hasSel && E.hasSel() && S.sel ? Uint8ClampedArray.from(S.sel) : PS && PS.skyMask ? Uint8ClampedArray.from(PS.skyMask(rgba, w, h)) : null;
      if (!base || !base.some((v) => v > 127)) return say("no sky found - select the sky first (Select ▸ Sky, or any selection), then Sky Replacement"), null;
      st = { base, opts: Object.assign({ sky: "clouds", shift: 0, fade: 12, bright: 0, temp: 0, scale: 100, flip: false, light: 40 }, opts || {}), img: null };
      dialog(); build();
      return st;
    }
    function dialog() {
      const old = doc.getElementById("pcSkyDlg"); if (old) old.remove();
      const o = st.opts, el = doc.createElement("div"); el.id = "pcSkyDlg";
      el.style.cssText = "position:fixed;right:24px;top:110px;z-index:9000;width:300px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px";
      const R = (id, label, min, max, v) => `<label style="display:flex;justify-content:space-between;gap:6px;align-items:center">${label}<input type="range" id="${id}" min="${min}" max="${max}" value="${v}" style="width:140px"></label>`;
      el.innerHTML = `<b>☁ Sky Replacement</b>
        <div style="margin:8px 0;display:flex;flex-direction:column;gap:5px">
          <label style="display:flex;justify-content:space-between">Sky <select id="pcskK">${SKIES.map(([v, l]) => `<option value="${v}"${v === o.sky ? " selected" : ""}>${l}</option>`).join("")}<option value="file">From a file…</option></select></label>
          <input type="file" id="pcskF" accept="image/*" style="display:none">
          ${R("pcskShift", "Shift edge", -60, 60, o.shift)}${R("pcskFade", "Fade edge", 0, 80, o.fade)}${R("pcskBr", "Brightness", -100, 100, o.bright)}${R("pcskT", "Temperature", -100, 100, o.temp)}
          ${R("pcskSc", "Scale", 100, 300, o.scale)}<label><input type="checkbox" id="pcskFl"${o.flip ? " checked" : ""}> Flip</label>${R("pcskL", "Lighting", 0, 100, o.light)}</div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="pcskOk">Apply</button><button type="button" id="pcskX">Cancel</button></div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id);
      let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(() => { if (st) build(); }, S.w * S.h > 4e6 ? 220 : 60); };
      const bind = (id, k, num) => { q(id).oninput = () => { st.opts[k] = num ? +q(id).value : q(id).checked; later(); }; };
      bind("pcskShift", "shift", 1); bind("pcskFade", "fade", 1); bind("pcskBr", "bright", 1); bind("pcskT", "temp", 1); bind("pcskSc", "scale", 1); bind("pcskL", "light", 1);
      q("pcskFl").onchange = () => { st.opts.flip = q("pcskFl").checked; later(); };
      q("pcskK").onchange = () => { const v = q("pcskK").value; if (v === "file") { q("pcskF").click(); return; } st.opts.sky = v; st.img = null; later(); };
      q("pcskF").onchange = () => {
        const f = q("pcskF").files && q("pcskF").files[0]; if (!f) return;
        const img = new (doc.defaultView || root).Image(); img.onload = () => { if (st) { st.img = img; build(); } }; img.src = URL.createObjectURL(f);
      };
      q("pcskOk").onclick = () => apply(); q("pcskX").onclick = () => close();
    }
    E.sky = { open, apply, close, set: (o) => { if (st) { Object.assign(st.opts, o || {}); build(); } }, state: () => st };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("edit.sky", "☁ Sky Replacement…", "", () => open(), { enabled: () => !!S.w }, ["Edit", "edit.findtext"]);
  }

  const api = { SKIES, skyPixels, blurU8, softMask, tone, avgColor, coverRect, skyline, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCSky = api;
})(typeof window !== "undefined" ? window : globalThis);
