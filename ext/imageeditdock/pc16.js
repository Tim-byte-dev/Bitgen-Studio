/* pc16.js — 3.58.0: 16 BITS PER CHANNEL (IMAGE-EDITOR-GAP Round 3 item 12, stage a), window.PC16, E.b16.
 *
 * Tim (verbatim): "we will do the work first, then i will test, please continue" (Round 3: 16-bit editing).
 *
 * Image ▸ Mode ▸ 16 Bits/Channel. The browser's canvas holds 8 bits, so a 16-bit document keeps, for each pixel layer, a
 * 16-bit copy BESIDE its canvas (65535 = white). The canvas stays what is shown and what every tool reads; the 16-bit
 * copy is what the 16-bit work reads and writes:
 *   - Image ▸ Adjustments in 16 bits: Levels, Curves, Exposure, Light, Brightness / Contrast, Hue / Saturation, Color
 *     Balance, Vibrance, Black & White, Sepia, Photo Filter, Invert, Posterize, Threshold (filters.js / filters5.js take a
 *     Float32Array 0..255 with fractions - ALLOW); and the filters Gaussian Blur, Motion Blur, Unsharp Mask, Add Noise,
 *     Pixelate, Emboss, Find Edges and Vignette (stage c, the first of them). Inside a selection too (its soft edge in float). Grade hard twice and
 *     there are no steps - the in-between values were kept.
 *   - Anything else (painting, the other filters, the AI …) works on the 8-bit canvas as always; the 16-bit copy then takes
 *     those changes pixel by pixel (reconcile: where the canvas no longer matches the copy's 8-bit value, the canvas wins) -
 *     never wrong, only those pixels lose their extra precision.
 *   - Undo / redo: each 16-bit step keeps the copy before and after, found again by the canvas's own fingerprint (sig) -
 *     an undone 16-bit step gets its exact 16-bit values back (HISTORY per layer, a memory budget).
 *   - File ▸ Export 16-bit PNG…: the picture composited in 16 bits (pixel layers, opacity, layer masks, the 16-bit
 *     adjustment layers) - the profile embedded. A layer it cannot composite yet (a group, a clipping mask, styles, a
 *     blend mode, text / shape …) = the whole PNG from the 8-bit picture, and it says which layer.
 *   - File ▸ Open a 16-bit PNG: read here (the browser would round it) into a 16-bit document; 📷 Camera Raw opens a RAW
 *     file in 16 bits (pcraw.js). The status line's badge says 16-bit.
 *   - 8 Bits/Channel drops the copies. Each open document has its own depth; undo takes the mode change back.
 * Not yet in 16 bits (later stages): the other filters, painting, .bgi / PSD / TIFF keep 8 bits.
 * Pure (Node: scripts/test-ie35800.js): ALLOW, to16, to8, reconcile, sig, region, putRegion, blendF, composite16,
 * encodePng16(rgba16, w, h, deflate), decodePng(bytes, inflate), isPng16(bytes).
 */
(function (root) {
  "use strict";
  const ALLOW = ["levels", "curves", "exposure", "light", "brightness", "huesat", "colorbalance", "vibrance", "bw", "sepia", "photofilter", "invert", "posterize", "threshold",
    // stage c (3.58.0 too): the filters made float-safe so far
    "gaussian", "motion", "unsharp", "noise", "pixelate", "emboss", "edges", "vignette"];
  const ADJ_ALLOW = ALLOW.slice(0, 14);                    // the adjustment-layer kinds composited in 16 bits
  const HISTORY = 6, BUDGET = 512 * 1024 * 1024;           // per layer · all layers' kept copies together (bytes)

  /** 8-bit RGBA -> 16-bit (x 257: 255 -> 65535) */
  function to16(d8) { const o = new Uint16Array(d8.length); for (let i = 0; i < d8.length; i++) o[i] = d8[i] * 257; return o; }
  /** 16-bit -> 8-bit (rounded) */
  function to8(d16) { const o = new Uint8ClampedArray(d16.length); for (let i = 0; i < d16.length; i++) o[i] = Math.round(d16[i] / 257); return o; }
  /** the canvas wins where it no longer matches the copy's 8-bit value -> how many values were taken (in place) */
  function reconcile(hi, d8) {
    let n = 0;
    for (let i = 0; i < d8.length; i++) if (Math.round(hi[i] / 257) !== d8[i]) { hi[i] = d8[i] * 257; n++; }
    return n;
  }
  /** a fingerprint of 8-bit pixels (FNV-1a over the bytes + the length) */
  function sig(d8) {
    let h = 0x811c9dc5;
    for (let i = 0; i < d8.length; i++) { h ^= d8[i]; h = Math.imul(h, 0x01000193); }
    return ((h ^ d8.length) >>> 0).toString(16) + ":" + d8.length;
  }
  /** a rectangle of a 16-bit picture W wide -> Float32Array 0..255 (with fractions) */
  function region(hi, W, R) {
    const f = new Float32Array(R.w * R.h * 4);
    for (let y = 0; y < R.h; y++) { const s = ((R.y + y) * W + R.x) * 4, d = y * R.w * 4; for (let k = 0; k < R.w * 4; k++) f[d + k] = hi[s + k] / 257; }
    return f;
  }
  /** float 0..255 back into the 16-bit picture's rectangle (clamped, rounded to 1/65535) */
  function putRegion(hi, W, R, f) {
    for (let y = 0; y < R.h; y++) {
      const s = ((R.y + y) * W + R.x) * 4, d = y * R.w * 4;
      for (let k = 0; k < R.w * 4; k++) { const v = f[d + k]; hi[s + k] = v <= 0 ? 0 : v >= 255 ? 65535 : Math.round(v * 257); }
    }
  }
  /** a filtered result into the original by a 0..255 mask (the selection's soft edge) - in float, in place on orig */
  function blendF(orig, out, mask) {
    if (!mask) { orig.set(out); return orig; }
    for (let i = 0; i < mask.length; i++) { const a = mask[i] / 255; if (!a) continue; const o = i * 4; for (let c = 0; c < 4; c++) orig[o + c] = orig[o + c] * (1 - a) + out[o + c] * a; }
    return orig;
  }
  /**
   * The picture in 16 bits from simple items, bottom first (straight alpha, float 0..255):
   *   {kind: "pixel", data: Float32Array RGBA, opacity 0..1, mask: Uint8Array 0..255 | null}
   *   {kind: "adjust", fn(Float32Array) -> Float32Array, opacity, mask}   (its colours mixed in by mask x opacity, alpha kept)
   * -> Float32Array RGBA 0..255
   */
  function composite16(items, W, H) {
    const n = W * H, acc = new Float32Array(n * 4);
    for (const it of items) {
      const op = it.opacity == null ? 1 : it.opacity, m = it.mask;
      if (it.kind === "adjust") {
        const out = it.fn(acc); if (!out) continue;
        for (let i = 0; i < n; i++) {
          const w = op * (m ? m[i] / 255 : 1); if (!w) continue;
          const o = i * 4; for (let c = 0; c < 3; c++) acc[o + c] += (out[o + c] - acc[o + c]) * w;
        }
        continue;
      }
      const d = it.data;
      for (let i = 0; i < n; i++) {
        const o = i * 4, as = d[o + 3] / 255 * op * (m ? m[i] / 255 : 1); if (as <= 0) continue;
        const ad = acc[o + 3] / 255, ao = as + ad * (1 - as);
        for (let c = 0; c < 3; c++) acc[o + c] = (d[o + c] * as + acc[o + c] * ad * (1 - as)) / ao;
        acc[o + 3] = ao * 255;
      }
    }
    return acc;
  }

  /* ---------------- PNG, 16 bits (and reading any PNG) ---------------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function chunk(type, data) {
    const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
    dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8); dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  }
  /** RGBA 16 bits -> a PNG (colour type 6, bit depth 16, each row Sub-filtered). deflate = async (bytes) -> zlib bytes */
  async function encodePng16(rgba16, w, h, deflate) {
    const row = w * 8, raw = new Uint8Array((row + 1) * h);
    for (let y = 0; y < h; y++) {
      const o = y * (row + 1), s = y * w * 4; raw[o] = 1;                                   // Sub
      let pr = [0, 0, 0, 0, 0, 0, 0, 0];
      for (let x = 0; x < w * 4; x++) {
        const v = rgba16[s + x], hb = v >> 8, lb = v & 255, k = (x & 3) * 2, at = o + 1 + x * 2;
        raw[at] = (hb - pr[k]) & 255; raw[at + 1] = (lb - pr[k + 1]) & 255; pr[k] = hb; pr[k + 1] = lb;
      }
    }
    const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer); dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 16; ihdr[9] = 6;
    const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array(0))];
    const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let p = 0; for (const q of parts) { out.set(q, p); p += q.length; }
    return out;
  }
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  /** is it a PNG of 16 bits per sample (IHDR straight after the signature) */
  function isPng16(b) { return b && b.length > 33 && SIG.every((v, i) => b[i] === v) && String.fromCharCode(b[12], b[13], b[14], b[15]) === "IHDR" && b[24] === 16; }
  /** a PNG (grey / RGB / grey+alpha / RGBA, 8 or 16 bits, not interlaced) -> {w, h, bits, rgba16 (Uint16Array, 65535 = white)}.
   *  inflate = async (zlib bytes) -> bytes */
  async function decodePng(b, inflate) {
    if (!SIG.every((v, i) => b[i] === v)) throw new Error("not a PNG");
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = 8, w = 0, h = 0, bits = 0, ct = 0, il = 0; const idat = [];
    while (p + 8 <= b.length) {
      const len = dv.getUint32(p), type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]), d = b.subarray(p + 8, p + 8 + len);
      if (type === "IHDR") { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); bits = b[p + 16]; ct = b[p + 17]; il = b[p + 20]; }
      else if (type === "IDAT") idat.push(d);
      else if (type === "IEND") break;
      p += 12 + len;
    }
    const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ct];
    if (!w || !h || !ch || (bits !== 8 && bits !== 16)) throw new Error("this PNG kind is not read here (palette or under 8 bits)");
    if (il) throw new Error("an interlaced PNG is not read here");
    const z = new Uint8Array(idat.reduce((a, q) => a + q.length, 0)); let q = 0; for (const c of idat) { z.set(c, q); q += c.length; }
    const raw = await inflate(z), bpp = ch * bits / 8, row = w * bpp, cur = new Uint8Array(row), prev = new Uint8Array(row);
    if (raw.length < (row + 1) * h) throw new Error("the PNG's data is cut short");
    const out = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (row + 1)], s = y * (row + 1) + 1;
      for (let x = 0; x < row; x++) {
        const a = x >= bpp ? cur[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0, v = raw[s + x];
        let r;
        if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + up; else if (f === 3) r = v + ((a + up) >> 1);
        else { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
        cur[x] = r & 255;
      }
      for (let x = 0; x < w; x++) {
        const smp = (k) => (bits === 16 ? (cur[(x * ch + k) * 2] << 8) | cur[(x * ch + k) * 2 + 1] : cur[x * ch + k] * 257);
        const o = (y * w + x) * 4;
        if (ch === 1 || ch === 2) { const g = smp(0); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = ch === 2 ? smp(1) : 65535; }
        else { out[o] = smp(0); out[o + 1] = smp(1); out[o + 2] = smp(2); out[o + 3] = ch === 4 ? smp(3) : 65535; }
      }
      prev.set(cur);
    }
    return { w, h, bits, rgba16: out };
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, FX = E.FX || root.IEFilters, D = E.D || root.PCDoc;
    const say = (t) => (E.say ? E.say(t) : null);
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    const zlib = (kind) => async (bytes) => { const cs = new win[kind === "in" ? "DecompressionStream" : "CompressionStream"]("deflate"); const st = new win.Blob([bytes]).stream().pipeThrough(cs); return new Uint8Array(await new win.Response(st).arrayBuffer()); };
    const inflate = zlib("in"), deflate = zlib("out");
    const recs = new WeakMap(), hist = new WeakMap(), kept = new Set();   // layer -> {hi, w, h} · layer -> [{sig, hi}] · the layers with history
    const on = () => S.bits === 16;
    const pix = (L) => ctx(L.canvas).getImageData(0, 0, S.w, S.h).data;
    // undo / documents keep the depth
    (E.docExtras = E.docExtras || []).push({ snap: () => ({ bits: S.bits || 8 }), put: (v) => { S.bits = v && v.bits === 16 ? 16 : 8; badge(); } });

    function budget() {
      let total = 0; const all = [];
      for (const L of kept) { const h = hist.get(L) || []; for (const e of h) { total += e.hi.byteLength; all.push([L, e]); } }
      while (total > BUDGET && all.length) { const [L, e] = all.shift(); const h = hist.get(L) || []; const i = h.indexOf(e); if (i >= 0) h.splice(i, 1); total -= e.hi.byteLength; }
    }
    function remember(L, s, hi) {
      const h = hist.get(L) || []; const i = h.findIndex((e) => e.sig === s); if (i >= 0) h.splice(i, 1);
      h.push({ sig: s, hi: hi.slice() }); while (h.length > HISTORY) h.shift();
      hist.set(L, h); kept.add(L); budget();
    }
    /** the layer's 16-bit copy, made to agree with its canvas now (d8 = the canvas's pixels when the caller has them) */
    function hiOf(L, d8) {
      const px = d8 || pix(L);
      let r = recs.get(L);
      if (r && (r.w !== S.w || r.h !== S.h || r.hi.length !== px.length)) r = null;   // the picture was resized / cropped
      const s = sig(px), h = hist.get(L) || [], e = h.find((x) => x.sig === s);
      if (e && !(r && r.sig === s)) r = { hi: e.hi.slice(), w: S.w, h: S.h };   // undo / redo: its exact 16-bit values back
      else if (r) reconcile(r.hi, px);                                         // painted / 8-bit filtered: those pixels taken
      else r = { hi: to16(px), w: S.w, h: S.h };
      r.sig = s; recs.set(L, r);
      return r.hi;
    }
    /** a layer's 16-bit pixels set (the canvas made from them) */
    function setHi(L, hi) {
      const d8 = to8(hi), g = ctx(L.canvas), id = g.createImageData(S.w, S.h); id.data.set(d8); g.putImageData(id, 0, 0);
      const s = sig(d8); recs.set(L, { hi, w: S.w, h: S.h, sig: s }); remember(L, s, hi);
      L.ver = (L.ver || 0) + 1;
    }
    function badge() {
      let el = doc.getElementById("pc16Badge");
      const anchor = doc.getElementById("pcProfile") || doc.getElementById("kxZoom");
      if (!el && anchor) { el = doc.createElement("span"); el.id = "pc16Badge"; el.style.cssText = "margin-left:8px;color:var(--pc-dim,#999)"; anchor.insertAdjacentElement("afterend", el); }
      if (el) { el.textContent = on() && S.w ? "16-bit" : ""; el.title = "16 bits per channel (Image ▸ Mode)"; }
    }
    /** Image ▸ Mode ▸ 8 / 16 Bits/Channel (one undo step) */
    function setBits(bits) {
      if (!S.w) return say("open a picture first"), false;
      const want = bits === 16 ? 16 : 8; if ((S.bits === 16 ? 16 : 8) === want) return true;
      E.docOp(want === 16 ? "16 bits/channel" : "8 bits/channel", () => { S.bits = want; });
      if (want === 8) for (const L of S.layers) { recs.delete(L); hist.delete(L); kept.delete(L); }
      badge();
      say(want === 16 ? "16 bits per channel - Levels, Curves, Exposure, Light and the other colour adjustments now keep the in-between values (Image ▸ Mode)"
        : "8 bits per channel - the 16-bit copies are gone");
      return true;
    }

    /** the hook after a filter / adjustment on a layer (imageedit.js fxCompute's three callers): an ALLOWed one is done
     *  again on the 16-bit copy and the canvas made from that; any other is taken in later by reconcile */
    E.after16 = function (L, which, f, params, R, copy) {
      try {
        if (!on() || which || !L || L.type !== "pixel" || !f || ALLOW.indexOf(f.id) < 0) return false;
        if ((L.locks && L.locks.alpha) || (S.chTarget && win.PCChannels && !win.PCChannels.all(S.chTarget))) return false;
        const before = ctx(copy).getImageData(0, 0, S.w, S.h).data, hi = hiOf(L, before);
        remember(L, sig(before), hi);
        const full = Object.assign(FX.defaults(f), params || {});
        const src = region(hi, S.w, R), out = FX.run(f.id, src, R.w, R.h, full, { x: R.x, y: R.y, W: S.w, H: S.h });
        if (!(out instanceof Float32Array) || out.length !== src.length) return false;
        for (let i = 0; i < out.length; i += 97) if (out[i] !== out[i]) return false;     // NaN = this one is not float-safe
        const m = E.hasSel && E.hasSel() && !S.qm ? E.P.cropMask(S.sel, S.w, R) : null;
        blendF(src, out, m); putRegion(hi, S.w, R, src);
        const d8 = to8(region16(hi, S.w, R)), g = ctx(L.canvas), id = g.createImageData(R.w, R.h); id.data.set(d8); g.putImageData(id, R.x, R.y);
        const s2 = sig(pix(L)), r = recs.get(L); if (r) r.sig = s2; remember(L, s2, hi);
        return true;
      } catch (e) { say("16 bits: " + e.message + " - done in 8 bits"); return false; }
    };
    function region16(hi, W, R) { const o = new Uint16Array(R.w * R.h * 4); for (let y = 0; y < R.h; y++) o.set(hi.subarray(((R.y + y) * W + R.x) * 4, ((R.y + y) * W + R.x + R.w) * 4), y * R.w * 4); return o; }

    /** the picture in 16 bits: pixel layers (opacity, layer mask) and the ALLOWed adjustment layers composited here in
     *  16 bits. A layer it cannot do yet (a group, a clipping mask, styles, a blend mode, text / shape / fill / smart
     *  layers …) = the whole picture is the 8-bit one (x 257) - never a mix of the two.
     *  -> {rgba16, exact (composited in 16 bits), why (the first layer it could not do)} */
    function composite() {
      const W = S.w, H = S.h, items = []; let why = "";
      const env = { newCanvas: (w, h) => E.newCanvas(w, h) };
      for (const L of S.layers) {
        if (L.visible === false || L.control) continue;
        const kindOk = L.type === "pixel" || (L.type === "adjust" && L.adj && ADJ_ALLOW.indexOf(L.adj.kind) >= 0);
        if (!kindOk || L.parent || L.clip || L.fmask || (D && D.hasStyles && D.hasStyles(L)) || (L.blend && L.blend !== "normal") || (L.fillOpacity != null && L.fillOpacity < 1)) { why = why || L.name; continue; }
        let mask = null;
        if (L.mask && L.mask.on !== false && D && D.maskAlpha) { const mc = D.maskAlpha(L, env, W, H); if (mc) { const md = ctx(mc).getImageData(0, 0, W, H).data; mask = new Uint8Array(W * H); for (let i = 0; i < mask.length; i++) mask[i] = md[i * 4 + 3]; } }
        const op = L.opacity == null ? 1 : L.opacity;
        if (L.type === "pixel") { const hi = on() ? hiOf(L) : to16(pix(L)); items.push({ kind: "pixel", data: region(hi, W, { x: 0, y: 0, w: W, h: H }), opacity: op, mask }); }
        else {
          const kind = L.adj.kind, prm = Object.assign(FX.defaults(FX.byId(kind)), L.adj.params || {});
          items.push({ kind: "adjust", fn: (acc) => { const o = FX.run(kind, acc, W, H, prm); if (!(o instanceof Float32Array)) why = why || L.name; return o instanceof Float32Array ? o : null; }, opacity: op, mask });
        }
      }
      const rgba16 = new Uint16Array(W * H * 4);
      if (!why) { const acc = composite16(items, W, H); for (let i = 0; i < acc.length; i++) { const v = acc[i]; rgba16[i] = v <= 0 ? 0 : v >= 255 ? 65535 : Math.round(v * 257); } }
      if (why || E.viewFinish) {                                     // a mode / proof that changes the picture (pcmode) - the 8-bit one says
        const flat = ctx(E.flatten()).getImageData(0, 0, W, H).data;
        if (why) { for (let i = 0; i < flat.length; i++) rgba16[i] = flat[i] * 257; }
        else if (S.imgMode && S.imgMode !== "rgb") { why = "Image ▸ Mode " + S.imgMode; for (let i = 0; i < flat.length; i++) rgba16[i] = flat[i] * 257; }
      }
      return { rgba16, exact: !why, why };
    }
    async function exportPng16(name, download) {
      if (!S.w) return say("open a picture first"), null;
      const c = await (win.H3Busy && win.H3Busy.heavy ? win.H3Busy.heavy("Exporting a 16-bit PNG", async () => composite()) : composite());
      let png = await encodePng16(c.rgba16, S.w, S.h, deflate);
      const P = root.PCIcc;
      if (P && S.profile && E.icc && E.icc.settings().embed) png = await P.pngWithICC(png, P.writeICC(S.profile), S.profile.name, deflate);
      const fname = String(name || (S.name || "picture").replace(/\.[a-z0-9]+$/i, "")) + ".png";
      if (download !== false) {
        const a = doc.createElement("a"); a.href = win.URL.createObjectURL(new win.Blob([png], { type: "image/png" })); a.download = fname;
        doc.body.appendChild(a); a.click(); setTimeout(() => { win.URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      }
      say(`16-bit PNG: ${fname} (${Math.round(png.length / 1024)} KB)` + (on() ? "" : " - the document is 8 bits, so its values are 8-bit ones") + (c.exact ? "" : ` · made from the 8-bit picture - “${c.why}” is not composited in 16 bits yet (merge it, or keep pixel layers, masks and colour adjustment layers)`));
      return { png, name: fname, exact: c.exact, why: c.why };
    }
    /** pixels of 16 bits (65535 = white) as a new document or a new layer; a document becomes 16 bits */
    function openHi(rgba16, w, h, name, asLayer) {
      const c = E.newCanvas(w, h), g = ctx(c), id = g.createImageData(w, h); id.data.set(to8(rgba16)); g.putImageData(id, 0, 0);
      if (asLayer && S.w) {
        E.addImageLayer(c, String(name).replace(/\.[a-z0-9]+$/i, ""));
        if (on() && w === S.w && h === S.h) { const L = E.layer(); if (L && L.type === "pixel") setHi(L, rgba16); }
        return true;
      }
      E.openImage(c, name);
      S.bits = 16;
      const L = S.layers.find((x) => x.type === "pixel");
      if (L && L.canvas.width === w && L.canvas.height === h) setHi(L, rgba16);
      badge(); if (E.renderLayers) E.renderLayers();
      return true;
    }
    // File ▸ Open / Place a 16-bit PNG: read here - BEFORE pcicc / the browser (they would round it to 8 bits)
    const ief = doc.getElementById("ieFile"), host = ief && ief.parentNode;
    if (host) host.addEventListener("change", (e) => {
      if (e.target !== ief) return;
      const f = ief.files && ief.files[0];
      if (!f || !/\.png$/i.test(f.name)) return;
      e.stopImmediatePropagation(); e.stopPropagation();
      const asLayer = !!ief.dataset.layer; ief.value = "";
      (async () => {
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (!isPng16(bytes)) {                                    // not 16 bits: as always (pcicc's own opening, else the browser)
          const again = E.icc && E.icc.openFile ? await E.icc.openFile(f, asLayer).catch(() => false) : false;
          if (!again) E.load(win.URL.createObjectURL(f), f.name, asLayer);
          return;
        }
        const d = await decodePng(bytes, inflate);
        openHi(d.rgba16, d.w, d.h, f.name, asLayer);
        const P = root.PCIcc;
        if (!asLayer && P && E.icc) { try { const icc = await P.extractICC(bytes, inflate), pr = icc ? P.parseICC(icc) : null; if (pr && !pr.unsupported && !P.isSRGB(pr)) { E.icc.setProfile(pr); if (E.renderLayers) E.renderLayers(); } } catch (er) { /* no profile */ } }
        say(`${f.name}: 16 bits per channel kept (${d.w} × ${d.h})`);
      })().catch((er) => { say(f.name + ": " + er.message + " - opened by the browser (8 bits)"); E.load(win.URL.createObjectURL(f), f.name, asLayer); });
    }, true);

    E.b16 = { on, set: setBits, hiOf, setHi, composite, exportPng16, openHi, decodePng: (b) => decodePng(b, inflate), encodePng16: (a, w, h) => encodePng16(a, w, h, deflate), badge, ALLOW };
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("mode.16bit", "16 Bits/Channel", "", () => setBits(16), { enabled: () => !!S.w, checked: () => on() });
      const IM = E.ui.MENUS.find(([n]) => n === "Image"), sub = IM && IM[1].find((x) => x && x.label === "Mode");
      if (sub && sub.items.indexOf("mode.16bit") < 0) { const k = sub.items.indexOf("mode.8bit"); sub.items.splice(k >= 0 ? k + 1 : sub.items.length, 0, "mode.16bit"); }
      E.ui.addCmd("file.exportpng16", "Export 16-bit PNG…", "", () => exportPng16(), { enabled: () => !!S.w }, ["File", "file.export"]);
    }
    badge();
  }

  const api = { ALLOW, ADJ_ALLOW, HISTORY, to16, to8, reconcile, sig, region, putRegion, blendF, composite16, crc32, encodePng16, decodePng, isPng16, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PC16 = api;
})(typeof window !== "undefined" ? window : globalThis);
