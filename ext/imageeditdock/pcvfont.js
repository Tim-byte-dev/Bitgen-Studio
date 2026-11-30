/* pcvfont.js — VARIABLE FONTS in the image editor's type (3.66.0), window.PCVFont.
 *
 * Tim: "great, please continue" - IMAGE-EDITOR-GAP Round 3 item 13: variable fonts (the weight / width axes in
 * Character, like Photoshop's Variable Fonts panel).
 *
 * A variable font carries its weights / widths / other designs as AXES (its fvar table - lib/fontFiles.js readFvar,
 * GET /api/fonts/axes). A canvas draws a text with a CSS font string, and that cannot name an axis value: numeric
 * weights work for a variable font, widths only as nine keywords. So a text whose family is variable is drawn with its
 * own FONT FACE: the family's variable file (GET /api/fonts/file?variable=1) loaded as a FontFace under an alias
 * ("bgvf-<hash>") whose descriptors PIN the axes - weight = the wght value, stretch = the wdth value (%), and
 * variationSettings for every axis (opsz, slnt, ital, GRAD, the font's own). Checked in the browser (Chromium 158):
 * a pinned weight / stretch descriptor sets wght / wdth exactly (any value, not just the keywords), and the
 * variationSettings descriptor sets the others; probe() checks the latter on this computer's browser once (vsOK) -
 * where it does not apply, only weight and width can be set (the panel says so).
 *
 * A text keeps: t.weight (1 - 1000, the wght axis - the same field the Bold button sets) and t.axes {tag: value} (the
 * other axes it has set; an axis not set stays the font's default - opsz then follows the size, as CSS does).
 *
 *   KNOWN_GENERIC                 families never asked about (serif, sans-serif ...)
 *   coordsOf(t, axes, fileItalic) pure: the axis values for t {tag: v} (clamped to each axis's range)
 *   descriptors(t, info, vsOK)    pure: the FontFace descriptors {weight, stretch, style, variationSettings}
 *   aliasOf(key)                  pure: "bgvf-" + an FNV-1a hash
 *   setAxis(t, tag, v, axes)      pure: t changed for one axis (wght -> t.weight; the default -> removed)
 *   applyInstance(t, inst, axes)  pure: t set to a named instance's coordinates
 * The page: info(fam, italic) (cached; null while it loads), alias(t) (the loaded alias for t or null - asking starts
 * the load; "h3fontload" {family} on window when a face is in, so the texts using it are drawn again), instance(font,
 * t) (fontkit's getVariation for the OpenType engine, pcotype.js), probe(), state(t), varied(t) (away from the file's
 * default - the PDF / SVG exports then write it as a picture: an embedded file draws only its default).
 */
(function (root) {
  "use strict";
  const KNOWN_GENERIC = new Set(["", "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui"]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v) => (v != null && v !== "" && isFinite(+v) ? +v : null);
  const r2 = (v) => Math.round(v * 100) / 100;
  /** t's value on every axis of the font (axes: [{tag, min, def, max}]) */
  function coordsOf(t, axes, fileItalic) {
    const out = {}, ax = (t && t.axes && typeof t.axes === "object") ? t.axes : {};
    for (const a of axes || []) {
      let v = num(ax[a.tag]);
      if (a.tag === "wght") v = num(t && t.weight) != null ? +t.weight : v;
      if (a.tag === "ital" && v == null && t && t.italic && !fileItalic) v = a.max;           // italic asked, the file is upright: the ital axis
      out[a.tag] = r2(clamp(v == null ? a.def : v, Math.min(a.min, a.max), Math.max(a.min, a.max)));
    }
    return out;
  }
  /** the alias face's descriptors: weight / stretch pin wght / wdth; variationSettings carries every axis t set */
  function descriptors(t, info, vsOK) {
    const axes = (info && info.axes) || [], c = coordsOf(t, axes, info && info.italic), d = { style: info && info.italic ? "italic" : "normal" };
    if ("wght" in c) d.weight = String(clamp(Math.round(c.wght), 1, 1000));
    if ("wdth" in c) d.stretch = clamp(c.wdth, 1, 1000) + "%";
    if (vsOK !== false) {
      const ax = (t && t.axes) || {}, parts = [];
      for (const a of axes) {
        const set = a.tag === "wght" || a.tag === "wdth" || num(ax[a.tag]) != null || (a.tag === "ital" && c.ital !== a.def);
        if (set) parts.push(`"${a.tag}" ${c[a.tag]}`);
      }
      if (parts.length) d.variationSettings = parts.join(", ");
    }
    return d;
  }
  function aliasOf(key) {
    let h = 0x811c9dc5; const s = String(key);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return "bgvf-" + h.toString(16).padStart(8, "0");
  }
  /** t with one axis set (in place): wght is t.weight; another axis at its default is removed from t.axes */
  function setAxis(t, tag, v, axes) {
    const a = (axes || []).find((x) => x.tag === tag); if (!a || !t) return t;
    const val = r2(clamp(+v, Math.min(a.min, a.max), Math.max(a.min, a.max)));
    if (tag === "wght") { t.weight = Math.round(val); return t; }
    t.axes = Object.assign({}, t.axes || {});
    if (Math.abs(val - a.def) < 1e-6) delete t.axes[tag]; else t.axes[tag] = val;
    if (!Object.keys(t.axes).length) delete t.axes;
    return t;
  }
  function applyInstance(t, inst, axes) {
    if (!t || !inst || !inst.coords) return t;
    delete t.axes;
    for (const a of axes || []) if (a.tag in inst.coords) setAxis(t, a.tag, inst.coords[a.tag], axes);
    return t;
  }
  /** the named instance t is on, or "" */
  function instanceOf(t, info) {
    const axes = (info && info.axes) || [], c = coordsOf(t, axes, info && info.italic);
    const hit = ((info && info.instances) || []).find((i) => axes.every((a) => Math.abs((i.coords[a.tag] == null ? a.def : i.coords[a.tag]) - c[a.tag]) < 0.5));
    return hit ? hit.name : "";
  }
  const api = { KNOWN_GENERIC, coordsOf, descriptors, aliasOf, setAxis, applyInstance, instanceOf };
  if (typeof module !== "undefined" && module.exports && typeof document === "undefined") { module.exports = api; return; }

  /* ================================ the page ================================ */
  const doc = root.document;
  const infos = new Map();          // fam|italic -> {info | null, p}
  const files = new Map();          // fam|italic -> Promise<ArrayBuffer | null>
  const faces = new Map();          // alias -> {face, ready, failed, used, fam}
  const MAX_FACES = 160;
  let vsOK = null, probing = null;
  const famOf = (t) => String((t && t.font) || "").trim();
  const ikey = (fam, it) => fam.toLowerCase() + "|" + (it ? 1 : 0);
  const known = (fam) => { const F = root.H3Fonts; return F && F.isVariable ? F.isVariable(fam) : null; };
  const fire = (fam) => { try { root.dispatchEvent(new root.CustomEvent("h3fontload", { detail: { family: fam } })); } catch (e) { /* old */ } };
  /** the family's variation (null while it loads / when it is not variable) - asking starts the fetch */
  function info(fam, italic) {
    fam = String(fam || "").trim();
    if (KNOWN_GENERIC.has(fam.toLowerCase()) || known(fam) === false) return null;
    const k = ikey(fam, italic);
    if (!infos.has(k)) {
      const rec = { info: null, done: false, p: null };
      rec.p = root.fetch(`/api/fonts/axes?family=${encodeURIComponent(fam)}&italic=${italic ? 1 : 0}`)
        .then((r) => (r.ok ? r.json() : null)).catch(() => null)
        .then((j) => { rec.done = true; rec.info = j && j.variable && Array.isArray(j.axes) && j.axes.length ? j : null; if (rec.info) fire(fam); return rec.info; });
      infos.set(k, rec);
    }
    return infos.get(k).info;
  }
  const whenInfo = (fam, italic) => { info(fam, italic); const r = infos.get(ikey(String(fam || "").trim(), italic)); return r ? r.p : Promise.resolve(null); };
  function fileOf(fam, italic) {
    const k = ikey(fam, italic);
    if (!files.has(k)) files.set(k, root.fetch(`/api/fonts/file?family=${encodeURIComponent(fam)}&italic=${italic ? 1 : 0}&variable=1`)
      .then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    return files.get(k);
  }
  function trim() {
    if (faces.size <= MAX_FACES) return;
    const old = [...faces.entries()].filter(([, f]) => f.ready || f.failed).sort((a, b) => a[1].used - b[1].used).slice(0, faces.size - MAX_FACES);
    for (const [k, f] of old) { try { if (f.face && doc.fonts) doc.fonts.delete(f.face); } catch (e) { /* fine */ } faces.delete(k); }
  }
  /** the alias family t is drawn with (loaded), or null - the plain font string draws it meanwhile */
  function alias(t) {
    const fam = famOf(t); if (!fam || typeof root.FontFace !== "function" || !doc || !doc.fonts) return null;
    const it = !!(t && t.italic), inf = info(fam, it); if (!inf) return null;
    const d = descriptors(t, inf, vsOK), a = aliasOf(inf.file + "|" + JSON.stringify(d));
    let f = faces.get(a);
    if (!f) {
      f = { face: null, ready: false, failed: false, used: Date.now(), fam };
      faces.set(a, f);
      fileOf(fam, it).then((buf) => {
        if (!buf) { f.failed = true; return; }
        const face = new root.FontFace(a, buf, d);
        return face.load().then((ok) => { doc.fonts.add(ok); f.face = ok; f.ready = true; trim(); if (vsOK == null) probe(buf, inf); fire(fam); });
      }).catch(() => { f.failed = true; });
    }
    f.used = Date.now();
    return f.ready ? a : null;
  }
  /** load and wait: t drawn with its alias -> Promise<alias | null> */
  async function ready(t) {
    const fam = famOf(t), it = !!(t && t.italic), inf = await whenInfo(fam, it); if (!inf) return null;
    for (let i = 0; i < 200; i++) { const a = alias(t); if (a) return a; const f = faces.get(aliasOf(inf.file + "|" + JSON.stringify(descriptors(t, inf, vsOK)))); if (f && f.failed) return null; await new Promise((r) => setTimeout(r, 25)); }
    return null;
  }
  /** does the variationSettings descriptor apply in this browser? (ink of an axis at its far end vs its default) */
  function probe(buf, inf) {
    if (probing || vsOK != null) return probing;
    const ax = (inf.axes || []).find((a) => a.tag === "wght" && a.max > a.min) || (inf.axes || []).find((a) => a.max > a.min);
    if (!ax) return null;
    const far = Math.abs(ax.max - ax.def) >= Math.abs(ax.min - ax.def) ? ax.max : ax.min;
    probing = (async () => {
      try {
        const A = new root.FontFace("bgvf-probe-a", buf, { variationSettings: `"${ax.tag}" ${far}` }), B = new root.FontFace("bgvf-probe-b", buf, {});
        await Promise.all([A.load(), B.load()]); doc.fonts.add(A); doc.fonts.add(B);
        const ink = (fam) => {
          const c = doc.createElement("canvas"); c.width = 400; c.height = 80; const g = c.getContext("2d");
          g.font = `48px "${fam}"`; g.textBaseline = "top"; g.fillText("HOMBRE wiv", 4, 8);
          const d = g.getImageData(0, 0, 400, 80).data; let s = 0, h = 0; for (let i = 3; i < d.length; i += 4) { s += d[i]; h = (h * 31 + d[i]) >>> 0; } return { s, h };
        };
        const a = ink("bgvf-probe-a"), b = ink("bgvf-probe-b");
        doc.fonts.delete(A); doc.fonts.delete(B);
        vsOK = a.h !== b.h && Math.abs(a.s - b.s) > 0.002 * Math.max(a.s, b.s);
      } catch (e) { vsOK = false; }
      fire("");
      return vsOK;
    })();
    return probing;
  }
  /** fontkit (the OpenType engine): the font at t's axis values */
  const varCache = new WeakMap();
  function instance(font, t) {
    if (!font || !font.variationAxes || !Object.keys(font.variationAxes).length || typeof font.getVariation !== "function") return font;
    const axes = Object.entries(font.variationAxes).map(([tag, a]) => ({ tag, min: a.min, def: a.default, max: a.max }));
    const c = coordsOf(t, axes, !!(font.italicAngle)), k = JSON.stringify(c);
    if (axes.every((a) => c[a.tag] === r2(a.def))) return font;
    let m = varCache.get(font); if (!m) { m = new Map(); varCache.set(font, m); }
    if (!m.has(k)) { let v = font; try { v = font.getVariation(c) || font; } catch (e) { v = font; } if (m.size > 64) m.clear(); m.set(k, v); }
    return m.get(k);
  }
  /** is t a variable font away from its file's default instance? (a PDF / SVG export embeds the file, which draws only
   *  the default - such a text goes out as a picture: pcpdf.js, pcdtpout.js) */
  function varied(t) {
    const inf = info(famOf(t), !!(t && t.italic)); if (!inf) return false;
    const c = coordsOf(t, inf.axes, inf.italic);
    return inf.axes.some((a) => Math.abs(c[a.tag] - a.def) > 0.01);
  }
  /** "ready" | "loading" | "plain" (not a variable font / no file) - for the panel */
  function state(t) {
    const fam = famOf(t); if (!fam) return "plain";
    const r = infos.get(ikey(fam, !!(t && t.italic))); if (!r) { info(fam, !!(t && t.italic)); return "loading"; }
    if (!r.done) return "loading"; if (!r.info) return "plain";
    return alias(t) ? "ready" : "loading";
  }
  Object.assign(api, { info, whenInfo, alias, ready, probe, instance, state, varied, vsOK: () => vsOK, _faces: faces, _infos: infos,
    install(E) { E.vfont = api; } });
  root.PCVFont = api;
})(typeof window !== "undefined" ? window : globalThis);
