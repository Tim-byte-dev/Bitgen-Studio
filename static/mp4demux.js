/* bitGen Studio — static/mp4demux.js (3.39.0, EDITOR-GAP Round 3 item 2): the MP4 / MOV INDEX READER for the frame-exact
 * decoder (ext/timelinedock/tlcodec.js -> WebCodecs VideoDecoder).
 * Reads ONLY the file's index (the moov box) - found by reading the 8 / 16-byte box headers at the top level, so a 4K source
 * of an hour is never loaded: the decoder fetches each picture's bytes itself (HTTP byte ranges) from the sample table here.
 * Pure: no DOM, no fetch - the reader is handed in. Works in the browser (window.H3Mp4) and in Node (module.exports - the unit
 * test scripts/test-codec-33900.js parses the repo's own MP4s and hand-built ones).
 *   H3Mp4.open(read, size)  -> Promise<info>   read(offset, length) -> Promise<Uint8Array>; size = the file's length
 *   H3Mp4.parseMoov(u8)     -> info            the moov box's bytes (header included)
 *   info = { timescale, duration (s), video: track | null, tracks: [{id, kind, ...}] }
 *   track = { id, kind: "video", timescale, width, height, codec ("avc1.640028" ...), entry ("avc1"), description (Uint8Array
 *     | null - avcC / hvcC / av1C / vpcC payload for VideoDecoder.configure), count, offset[], size[], dts[], cts[] (track
 *     timescale units, decode order), sync (Uint8Array 1 = key), shift (edit-list start, timescale units), delay (s) }
 *   H3Mp4.times(track)      -> Float64Array of each sample's presentation time in seconds (decode order) - the time the
 *     browser's own <video> gives that picture: (cts - shift) / timescale + delay
 * Fragmented MP4 (moof), encrypted samples (encv) and other unsupported layouts throw - the caller then plays the file with the
 * browser's <video> as before. Codec strings per ISO/IEC 14496-15 Annex E (avc / hevc), the AV1-ISOBMFF and VP-codec-ISOBMFF
 * bindings. */
(function (root) {
  "use strict";
  function u32(b, o) { return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]; }
  function i32(b, o) { return (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]; }
  function u64(b, o) { return u32(b, o) * 4294967296 + u32(b, o + 4); }
  function i64(b, o) { return i32(b, o) * 4294967296 + u32(b, o + 4); }
  function u16(b, o) { return (b[o] << 8) | b[o + 1]; }
  function str(b, o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); }
  function hex2(n) { return (n < 16 ? "0" : "") + n.toString(16).toUpperCase(); }
  function fail(m) { var e = new Error(m); e.mp4 = true; throw e; }

  /** the boxes between s and e: [{type, at (header), data (payload start), end}] */
  function boxes(b, s, e) {
    var out = [], o = s;
    while (o + 8 <= e) {
      var len = u32(b, o), t = str(b, o + 4), h = 8;
      if (len === 1) { if (o + 16 > e) break; len = u64(b, o + 8); h = 16; }
      else if (len === 0) len = e - o;
      if (len < h || o + len > e) fail("mp4: a broken box '" + t + "'");
      out.push({ type: t, at: o, data: o + h, end: o + len });
      o += len;
    }
    return out;
  }
  function child(b, box, type) { var l = boxes(b, box.data, box.end); for (var i = 0; i < l.length; i++) if (l[i].type === type) return l[i]; return null; }
  function path(b, box, types) { for (var i = 0; box && i < types.length; i++) box = child(b, box, types[i]); return box; }

  /* ------------------------------------------------------------------ codec strings */
  function avcCodec(entry, c) { return entry + "." + hex2(c[1]) + hex2(c[2]) + hex2(c[3]); }
  function hevcCodec(entry, c) {
    var space = c[1] >> 6, tier = (c[1] >> 5) & 1, prof = c[1] & 31;
    var compat = u32(c, 2), rev = 0;                       // the 32 compatibility flags, bit-reversed, in hex
    for (var i = 0; i < 32; i++) if (compat & (1 << i)) rev |= (1 << (31 - i)) >>> 0;
    rev >>>= 0;
    var cons = [], last = -1;
    for (var j = 0; j < 6; j++) { cons.push(c[6 + j]); if (c[6 + j]) last = j; }
    var s = entry + "." + (space ? String.fromCharCode(64 + space) : "") + prof + "." + rev.toString(16).toUpperCase() + "." + (tier ? "H" : "L") + c[12];
    for (var k = 0; k <= last; k++) s += "." + cons[k].toString(16).toUpperCase();
    return s;
  }
  function av1Codec(c) {
    var prof = c[1] >> 5, lvl = c[1] & 31, tier = c[2] >> 7, hi = (c[2] >> 6) & 1, twelve = (c[2] >> 5) & 1;
    var depth = hi ? (prof === 2 && twelve ? 12 : 10) : 8;
    return "av01." + prof + "." + (lvl < 10 ? "0" : "") + lvl + (tier ? "H" : "M") + "." + (depth < 10 ? "0" : "") + depth;
  }
  function vp9Codec(c) {                                   // vpcC is a FullBox: version + flags first
    var two = function (n) { return (n < 10 ? "0" : "") + n; };
    return "vp09." + two(c[4]) + "." + two(c[5]) + "." + two(c[6] >> 4);
  }

  /* ------------------------------------------------------------------ one trak */
  function trak(b, tk, movieScale) {
    var tkhd = child(b, tk, "tkhd"), mdia = child(b, tk, "mdia");
    if (!mdia) return null;
    var hdlr = child(b, mdia, "hdlr"), mdhd = child(b, mdia, "mdhd");
    var kind = hdlr ? { vide: "video", soun: "audio" }[str(b, hdlr.data + 8)] || str(b, hdlr.data + 8) : "?";
    var id = tkhd ? (b[tkhd.data] === 1 ? u32(b, tkhd.data + 20) : u32(b, tkhd.data + 12)) : 0;
    var t = { id: id, kind: kind };
    if (kind !== "video") return t;
    var v1 = b[mdhd.data] === 1;
    t.timescale = v1 ? u32(b, mdhd.data + 20) : u32(b, mdhd.data + 12);
    t.mdur = v1 ? u64(b, mdhd.data + 24) : u32(b, mdhd.data + 16);
    var stbl = path(b, mdia, ["minf", "stbl"]);
    if (!stbl) fail("mp4: no sample table");
    // the sample description: the codec and its decoder configuration
    var stsd = child(b, stbl, "stsd"), ent = boxes(b, stsd.data + 8, stsd.end)[0];
    if (!ent) fail("mp4: no sample description");
    t.entry = ent.type;
    t.width = u16(b, ent.data + 24); t.height = u16(b, ent.data + 26);
    var kids = boxes(b, ent.data + 78, ent.end), cfg = null, k;
    var want = { avc1: "avcC", avc3: "avcC", hvc1: "hvcC", hev1: "hvcC", av01: "av1C", vp09: "vpcC", vp08: "vpcC" }[ent.type];
    if (!want) fail("mp4: the codec '" + ent.type + "' is not decoded here");
    for (k = 0; k < kids.length; k++) if (kids[k].type === want) cfg = kids[k];
    if (!cfg && ent.type !== "avc3" && ent.type !== "hev1") fail("mp4: no " + want + " in '" + ent.type + "'");
    var c = cfg ? b.subarray(cfg.data, cfg.end) : null;
    if (want === "avcC") t.codec = c ? avcCodec(ent.type, c) : ent.type;
    else if (want === "hvcC") t.codec = c ? hevcCodec(ent.type, c) : ent.type;
    else if (want === "av1C") t.codec = av1Codec(c);
    else t.codec = ent.type === "vp08" ? "vp8" : vp9Codec(c);
    // VideoDecoder wants the avcC / hvcC payload (and accepts av1C's); VP9 needs none
    t.description = c && want !== "vpcC" ? new Uint8Array(c) : null;
    // the sample table
    var stsz = child(b, stbl, "stsz");
    if (!stsz) fail(child(b, stbl, "stz2") ? "mp4: compact sample sizes (stz2) are not read here" : "mp4: no sample sizes");
    var fixed = u32(b, stsz.data + 4), n = u32(b, stsz.data + 8), i;
    if (!n) fail("mp4: no samples in the index (a fragmented MP4?)");
    var size = new Uint32Array(n);
    for (i = 0; i < n; i++) size[i] = fixed || u32(b, stsz.data + 12 + i * 4);
    var dts = new Float64Array(n), stts = child(b, stbl, "stts"), o, m, d = 0, s = 0;
    m = u32(b, stts.data + 4); o = stts.data + 8;
    for (var e = 0; e < m; e++, o += 8) { var cnt = u32(b, o), dl = u32(b, o + 4); for (var x = 0; x < cnt && s < n; x++) { dts[s++] = d; d += dl; } }
    while (s < n) dts[s++] = d;
    var cts = new Float64Array(n), ctts = child(b, stbl, "ctts");
    if (ctts) {
      var cv1 = b[ctts.data] === 1; m = u32(b, ctts.data + 4); o = ctts.data + 8; s = 0;
      for (e = 0; e < m; e++, o += 8) { var cn = u32(b, o), off = cv1 ? i32(b, o + 4) : u32(b, o + 4); for (x = 0; x < cn && s < n; x++, s++) cts[s] = dts[s] + off; }
      for (; s < n; s++) cts[s] = dts[s];
    } else for (i = 0; i < n; i++) cts[i] = dts[i];
    var sync = new Uint8Array(n), stss = child(b, stbl, "stss");
    if (stss) { m = u32(b, stss.data + 4); for (e = 0; e < m; e++) { var sn = u32(b, stss.data + 8 + e * 4) - 1; if (sn >= 0 && sn < n) sync[sn] = 1; } }
    else sync.fill(1);
    sync[0] = 1;                                           // decoding always starts at the first picture
    // where each sample lives: chunks (stco / co64) x samples per chunk (stsc)
    var stco = child(b, stbl, "stco"), co64 = child(b, stbl, "co64"), co = stco || co64;
    if (!co) fail("mp4: no chunk offsets");
    var nc = u32(b, co.data + 4), chunk = new Float64Array(nc);
    for (i = 0; i < nc; i++) chunk[i] = co64 ? u64(b, co.data + 8 + i * 8) : u32(b, co.data + 8 + i * 4);
    var stsc = child(b, stbl, "stsc"), ns = u32(b, stsc.data + 4), offset = new Float64Array(n);
    s = 0;
    for (e = 0; e < ns && s < n; e++) {
      var p = stsc.data + 8 + e * 12, first = u32(b, p) - 1, per = u32(b, p + 4);
      var lastC = e + 1 < ns ? u32(b, stsc.data + 8 + (e + 1) * 12) - 1 : nc;
      for (var ch = first; ch < lastC && s < n; ch++) { var at = chunk[ch]; for (x = 0; x < per && s < n; x++, s++) { offset[s] = at; at += size[s]; } }
    }
    if (s < n) fail("mp4: the chunk table does not cover every sample");
    // the edit list: an empty edit delays the track; the first media edit says where its time 0 is
    t.shift = 0; t.delay = 0;
    var elst = path(b, tk, ["edts", "elst"]);
    if (elst) {
      var ev1 = b[elst.data] === 1, en = u32(b, elst.data + 4), q = elst.data + 8;
      for (e = 0; e < en; e++) {
        var segd = ev1 ? u64(b, q) : u32(b, q), mt = ev1 ? i64(b, q + 8) : i32(b, q + 4);
        q += ev1 ? 20 : 12;
        if (mt === -1) { t.delay += segd / (movieScale || 1); continue; }
        t.shift = mt; break;
      }
    }
    t.count = n; t.offset = offset; t.size = size; t.dts = dts; t.cts = cts; t.sync = sync;
    return t;
  }

  function parseMoov(b) {
    var top = boxes(b, 0, b.length), moov = null;
    for (var i = 0; i < top.length; i++) if (top[i].type === "moov") moov = top[i];
    if (!moov) fail("mp4: no moov box");
    var l = boxes(b, moov.data, moov.end), mvhd = null, tracks = [];
    for (i = 0; i < l.length; i++) if (l[i].type === "mvhd") mvhd = l[i];
    var mv1 = mvhd && b[mvhd.data] === 1;
    var scale = mvhd ? (mv1 ? u32(b, mvhd.data + 20) : u32(b, mvhd.data + 12)) : 1000;
    var mdur = mvhd ? (mv1 ? u64(b, mvhd.data + 24) : u32(b, mvhd.data + 16)) : 0;
    for (i = 0; i < l.length; i++) if (l[i].type === "trak") { var t = trak(b, l[i], scale); if (t) tracks.push(t); }
    var video = null;
    for (i = 0; i < tracks.length; i++) if (tracks[i].kind === "video") { video = tracks[i]; break; }
    return { timescale: scale, duration: scale ? mdur / scale : 0, tracks: tracks, video: video };
  }

  /** each sample's presentation time in seconds (decode order) - the time a <video> shows it at */
  function times(t) {
    var n = t.count, out = new Float64Array(n);
    for (var i = 0; i < n; i++) out[i] = (t.cts[i] - t.shift) / t.timescale + t.delay;
    return out;
  }

  var TOP = /^(ftyp|moov|mdat|free|skip|wide|pdin|uuid|styp|sidx|meta|moof|mfra|junk|pnot)$/;
  /** find and parse the moov box by reading only box headers (moov may sit after a huge mdat) */
  function open(read, size) {
    var off = 0;
    function step() {
      if (off + 8 > size) return Promise.reject(Object.assign(new Error("mp4: no moov box"), { mp4: true }));
      return read(off, Math.min(16, size - off)).then(function (h) {
        var len = u32(h, 0), t = str(h, 4), hl = 8;
        if (!/^[\x20-\x7e]{4}$/.test(t) || (off === 0 && !TOP.test(t))) fail("mp4: not an MP4 / MOV file");
        if (len === 1) { len = u64(h, 8); hl = 16; } else if (len === 0) len = size - off;
        if (len < hl) fail("mp4: a broken box '" + t + "'");
        if (t === "moov") return read(off, len).then(function (m) { return parseMoov(m); });
        off += len;
        return step();
      });
    }
    return step();
  }

  var api = { open: open, parseMoov: parseMoov, times: times, boxes: boxes, _codec: { avc: avcCodec, hevc: hevcCodec, av1: av1Codec, vp9: vp9Codec } };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.H3Mp4 = api;
})(typeof window !== "undefined" ? window : null);
