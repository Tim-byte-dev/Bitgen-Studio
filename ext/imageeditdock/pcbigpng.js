/* pcbigpng.js — A BIG LAYER AS A PNG, STRIP BY STRIP (3.603.0), window.PCBigPng.
 *
 * Tim (2 Jan 2027, verbatim): "this should prove that the image editor can work with large files?" - an A1 page at 300 dpi (7016 x 9933 px,
 * 280 MB a layer) opened and drew here, but Save Project closed the page: the browser makes a PNG from a whole copy of the layer, and the
 * copies of ten layers stayed in memory. Here the picture is read 128 rows at a time and packed as it goes (the browser's own deflate):
 * a few MB at any moment. An ordinary PNG, 8 bits with transparency - any program opens it, older bitGen versions too.
 *   encode(canvas) -> Promise<Uint8Array>     wants(canvas): big enough to be worth it (24 million pixels)
 * A row that is the same as the one above costs next to nothing (filter Up), the others are kept as differences to the left (filter Sub).
 * Pure (Node: scripts/test-bigpng603.js): crc32, packRows, encode with any canvas that has getImageData. */
(function (root) {
  "use strict";
  const BIG = 24e6, ROWS = 128;
  const TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8, from) { let c = (from == null ? 0 : from) ^ -1; for (let i = 0; i < u8.length; i++) c = TAB[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
  /** rows of RGBA -> PNG rows (one filter byte each); prev = the row above the first one (null at the top) */
  function packRows(data, w, h, prev) {
    const L = w * 4, out = new Uint8Array((L + 1) * h), px = new Uint32Array(data.buffer, data.byteOffset, w * h); let up = prev;
    for (let y = 0; y < h; y++) {
      const o = y * (L + 1), s = y * L, row = px.subarray(y * w, (y + 1) * w);
      let same = true; if (up) { for (let x = 0; x < w; x++) if (row[x] !== up[x]) { same = false; break; } } else for (let x = 0; x < w; x++) if (row[x]) { same = false; break; }
      if (same) out[o] = 2;                                   // the differences to the row above are all 0
      else {
        out[o] = 1;
        for (let i = 0; i < 4; i++) out[o + 1 + i] = data[s + i];
        for (let i = 4; i < L; i++) out[o + 1 + i] = data[s + i] - data[s + i - 4];
      }
      up = row;
    }
    return out;
  }
  const be = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  function chunk(type, data) { const o = new Uint8Array(data.length + 12), n = data.length; o.set(be(n), 0); for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i); o.set(data, 8); o.set(be(crc32(o.subarray(4, 8 + n))), 8 + n); return o; }
  const wants = (c) => !!(c && c.width * c.height > BIG && typeof root.CompressionStream === "function");
  async function encode(c) {
    const w = c.width, h = c.height, g = c.getContext("2d"), parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", Uint8Array.from([...be(w), ...be(h), 8, 6, 0, 0, 0]))];
    const cs = new root.CompressionStream("deflate"), wr = cs.writable.getWriter(), rd = cs.readable.getReader();
    const reading = (async () => { for (;;) { const { done, value } = await rd.read(); if (done) return; parts.push(chunk("IDAT", value)); } })();
    try {
      let prev = null;
      for (let y = 0; y < h; y += ROWS) {
        const n = Math.min(ROWS, h - y), d = g.getImageData(0, y, w, n).data;
        await wr.write(packRows(d, w, n, prev)); prev = new Uint32Array(d.buffer, d.byteOffset + (n - 1) * w * 4, w).slice();
      }
      await wr.close();
    } catch (e) { reading.catch(() => {}); throw e; }
    await reading; parts.push(chunk("IEND", new Uint8Array(0)));
    const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
  }
  const api = { crc32, packRows, encode, wants, BIG };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PCBigPng = api;
})(typeof window !== "undefined" ? window : globalThis);
