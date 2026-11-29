#!/usr/bin/env node
// bitGen Studio 3.39.0 - EDITOR-GAP Round 3 item 2: 🎞 FRAME-EXACT PLAYBACK. The MP4 index reader (static/mp4demux.js) on the
// repo's own H.264 files (B-frames, an edit list) and on hand-built ones (64-bit offsets, signed composition offsets, an empty
// edit, no sync table, HEVC / AV1 / VP9 codec strings, the index after a big mdat, not-an-MP4, a fragmented file); the
// decoder's pure planning (ext/timelinedock/tlcodec.js: plan / frameAt / batch); the wiring in the canvas and the harness.
// The decoding itself runs in the browser: scripts/test-codec-ui.js.
"use strict";
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const M = require(path.join(ROOT, "static", "mp4demux.js"));
const C = require(path.join(ROOT, "ext", "timelinedock", "tlcodec.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 600))); } };
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const reader = (buf, log) => (o, l) => { if (log) log.push([o, l]); return Promise.resolve(new Uint8Array(buf.buffer, buf.byteOffset + o, l)); };

/* ---- a tiny MP4 writer: just enough boxes for the parser */
const be = (n, w) => { const b = Buffer.alloc(w); if (w === 8) { b.writeUInt32BE(Math.floor(n / 4294967296) >>> 0, 0); b.writeUInt32BE(n >>> 0, 4); } else if (w === 4) b.writeUInt32BE(n >>> 0); else if (w === 2) b.writeUInt16BE(n); else b.writeUInt8(n); return b; };
const s32 = (n) => { const b = Buffer.alloc(4); b.writeInt32BE(n); return b; };
const box = (t, ...p) => { const body = Buffer.concat(p); return Buffer.concat([be(8 + body.length, 4), Buffer.from(t), body]); };
const full = (t, v, ...p) => box(t, Buffer.from([v, 0, 0, 0]), ...p);
function movie(o) {
  const n = o.sizes.length;
  const entry = box(o.entry || "avc1", Buffer.alloc(6), be(1, 2), Buffer.alloc(16), be(o.w || 640, 2), be(o.h || 360, 2), Buffer.alloc(50), o.cfg || box("avcC", Buffer.from([1, 0x64, 0, 0x28, 0xff, 0xe1])));
  const stbl = box("stbl",
    full("stsd", 0, be(1, 4), entry),
    full("stts", 0, be(1, 4), be(n, 4), be(o.delta || 512, 4)),
    o.ctts ? full("ctts", o.ctts.v, be(n, 4), ...o.ctts.off.map((x) => Buffer.concat([be(1, 4), o.ctts.v ? s32(x) : be(x, 4)]))) : Buffer.alloc(0),
    o.sync ? full("stss", 0, be(o.sync.length, 4), ...o.sync.map((x) => be(x + 1, 4))) : Buffer.alloc(0),
    full("stsz", 0, be(0, 4), be(n, 4), ...o.sizes.map((x) => be(x, 4))),
    full("stsc", 0, be(1, 4), be(1, 4), be(o.per || 2, 4), be(1, 4)),
    o.co64 ? full("co64", 0, be(o.chunks.length, 4), ...o.chunks.map((x) => be(x, 8))) : full("stco", 0, be(o.chunks.length, 4), ...o.chunks.map((x) => be(x, 4))));
  const mdia = box("mdia", full("mdhd", 0, be(0, 4), be(0, 4), be(o.scale || 12800, 4), be(n * (o.delta || 512), 4), be(0, 4)),
    full("hdlr", 0, be(0, 4), Buffer.from("vide"), Buffer.alloc(13)), box("minf", stbl));
  const elst = o.elst ? box("edts", full("elst", 0, be(o.elst.length, 4), ...o.elst.map((e) => Buffer.concat([be(e[0], 4), s32(e[1]), be(0x10000, 4)])))) : Buffer.alloc(0);
  const trak = box("trak", full("tkhd", 0, be(0, 4), be(0, 4), be(7, 4)), elst, mdia);
  return box("moov", full("mvhd", 0, be(0, 4), be(0, 4), be(1000, 4), be(0, 4)), trak);
}

(async () => {
  // 1. the repo's own MP4s (made by ffmpeg / x264: B-frames, ctts, an edit list) - figures from ffprobe
  const want = { "bitgen-neural.mp4": [360, "avc1.64001F", 1280, 720, 5203, 47613, [0, 10.4167]], "bitgen-studio-intro.mp4": [300, "avc1.640028", 1920, 1080, 4451, 1124, [0, 8.3333]],
                 "bitgen-studio-splash.mp4": [450, "avc1.640028", 1920, 1080, 6259, 1124, [0, 8.3333]] };
  for (const [f, w] of Object.entries(want)) {
    const buf = fs.readFileSync(path.join(ROOT, "docs", "images", f)), log = [];
    const info = await M.open(reader(buf, log), buf.length), v = info.video, T = M.times(v);
    const pres = Array.from(T).sort((a, b) => a - b), keys = []; v.sync.forEach((s, i) => { if (s) keys.push(+T[i].toFixed(4)); });
    const fps = pres.length / (pres[pres.length - 1] + (pres[1] - pres[0]));
    check(`${f}: ${w[0]} pictures, ${w[1]} ${w[2]}x${w[3]}, the first at byte ${w[4]} (${w[5]} B), keyframes at ${w[6].join(" / ")} s - as ffprobe reads it`,
      v.count === w[0] && v.codec === w[1] && v.width === w[2] && v.height === w[3] && v.offset[0] === w[4] && v.size[0] === w[5] && JSON.stringify(keys.slice(0, 2)) === JSON.stringify(w[6]) && v.description && v.description[0] === 1,
      { n: v.count, codec: v.codec, off: v.offset[0], size: v.size[0], keys });
    check(`${f}: presentation times start at 0 (the edit list's shift), evenly spaced, decode order differs (B-frames)`,
      pres[0] === 0 && v.shift > 0 && pres.every((x, i) => i === 0 || Math.abs(x - pres[i - 1] - 1 / Math.round(fps)) < 1e-6) && Array.from(T).some((x, i) => i > 0 && x < T[i - 1]));
    check(`${f}: only the box headers and the index are read (${log.length} reads, not the ${Math.round(buf.length / 1e6)} MB file)`,
      log.reduce((s, x) => s + x[1], 0) < 80000, log);
    const p = C.plan(v);
    check(`${f}: frameAt - the picture shown at t is the last one starting at or before t; the keyframe of every picture`,
      [0, 0.02, 1 / 24, 0.5, 5, 9.999].every((t) => p.presUs[C.frameAt(p, t)] <= t * 1e6 + 1000 && (C.frameAt(p, t) === p.n - 1 || p.presUs[C.frameAt(p, t) + 1] > t * 1e6 + 1000))
      && C.frameAt(p, -1) === 0 && C.frameAt(p, 1e6) === p.n - 1 && Array.from(p.key).every((k, i) => v.sync[k] && k <= i));
    const bt = C.batch(v, p, 40, 64 << 20);
    check(`${f}: one byte range carries a keyframe's whole stretch`, bt.from === p.key[40] && bt.to === p.nextKey[40] && bt.off <= v.offset[40] && bt.end >= v.offset[40] + v.size[40]
      && Array.from({ length: bt.to - bt.from }, (_, k) => bt.from + k).every((i) => v.offset[i] >= bt.off && v.offset[i] + v.size[i] <= bt.end), bt);
    const small = C.batch(v, p, 40, 2000);
    check(`${f}: ... cut short past the picture asked for when it is too big`, small.to > 40 && small.to <= bt.to && small.from === bt.from, small);
  }

  // 2. hand-built: 64-bit chunk offsets, signed (v1) composition offsets, an empty edit (a delay), the moov after a big mdat
  const m1 = movie({ sizes: [100, 50, 60, 70], chunks: [5e9, 5e9 + 400], co64: true, ctts: { v: 1, off: [512, -512, 0, 512] }, sync: [0, 2], elst: [[500, -1], [0, 0]] });
  const mdat = Buffer.concat([be(1, 4), Buffer.from("mdat"), be(16 + 3e6, 8)]);
  const file = Buffer.concat([box("ftyp", Buffer.from("isom"), be(0, 4)), mdat, Buffer.alloc(3e6), m1]), log = [];
  const i1 = await M.open(reader(file, log), file.length), v1 = i1.video;
  check("64-bit chunk offsets, samples laid out by the chunk table (2 a chunk)", v1.offset[0] === 5e9 && v1.offset[1] === 5e9 + 100 && v1.offset[2] === 5e9 + 400 && v1.offset[3] === 5e9 + 460, Array.from(v1.offset));
  check("signed composition offsets (ctts v1), the keyframe table, an empty edit = a delay of 0.5 s", JSON.stringify(Array.from(M.times(v1)).map((x) => +x.toFixed(3))) === JSON.stringify([0.54, 0.5, 0.58, 0.66])
    && JSON.stringify(Array.from(v1.sync)) === "[1,0,1,0]" && v1.delay === 0.5, [Array.from(M.times(v1)), Array.from(v1.sync)]);
  check("the index after a 3 MB mdat (64-bit box size) is found by its header: 3 MB never read", log.length === 4 && log.reduce((s, x) => s + x[1], 0) < 2000, log);
  const m2 = movie({ sizes: [10, 10], chunks: [100], per: 2 });
  check("no sync table = every picture a keyframe; no ctts = shown in decode order", (() => { const v = M.parseMoov(m2).video; return v.sync.every((x) => x === 1) && M.times(v)[1] > M.times(v)[0]; })());
  // codec strings (ISO 14496-15 Annex E, AV1-ISOBMFF, VP-codec-ISOBMFF)
  const hv = box("hvcC", Buffer.from([1, 0x01, 0x60, 0, 0, 0, 0x90, 0, 0, 0, 0, 0, 120, 0xf0]));
  const av = box("av1C", Buffer.from([0x81, 0x08, 0x0c, 0]));
  const vp = box("vpcC", Buffer.from([1, 0, 0, 0, 0, 31, 0x80, 0]));
  const codec = (entry, cfg) => M.parseMoov(movie({ sizes: [1], chunks: [100], entry, cfg })).video;
  check("HEVC 'hvc1.1.6.L120.90' (Main, level 4), AV1 'av01.0.08M.08', VP9 'vp09.00.31.08' (no description for VP9)",
    codec("hvc1", hv).codec === "hvc1.1.6.L120.90" && codec("av01", av).codec === "av01.0.08M.08" && codec("vp09", vp).codec === "vp09.00.31.08" && codec("vp09", vp).description === null && codec("hvc1", hv).description.length === 14,
    [codec("hvc1", hv).codec, codec("av01", av).codec, codec("vp09", vp).codec]);
  const rej = async (buf) => { try { await M.open(reader(buf), buf.length); return ""; } catch (e) { return e.message; } };
  check("refused - the caller plays it with <video>: a WebM (EBML), an MP4 with no index (fragmented), an encrypted track",
    /not an MP4/.test(await rej(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])))
    && /no samples/.test(await rej(Buffer.concat([box("ftyp", Buffer.from("iso6")), movie({ sizes: [], chunks: [] })])))
    && /not decoded here/.test(await rej(Buffer.concat([box("ftyp", Buffer.from("iso6")), movie({ sizes: [1], chunks: [9], entry: "encv" })]))));

  // 3. the wiring
  const cv = read("ext", "timelinedock", "canvas.js"), tc = read("ext", "timelinedock", "tlcodec.js"), ext = JSON.parse(read("ext", "timelinedock", "ext.json"));
  const html = read("static", "index.html"), hn = read("scripts", "perf-harness.js");
  check("the extension loads tlcodec.js before canvas.js; the page loads static/mp4demux.js", ext.scripts.indexOf("tlcodec.js") >= 0 && ext.scripts.indexOf("tlcodec.js") < ext.scripts.indexOf("canvas.js")
    && /<script src="\/static\/mp4demux\.js"><\/script>/.test(html));
  check("the canvas: the decoder's picture in drawLayer, compGL and drawClip0 (box keeps the <video> for geometry); sound from an audio-only element",
    (cv.match(/codecPic\(c, t\) : undefined/g) || []).length === 2 && /var cf0 = codecPic\(c, t\)/.test(cv) && /function vsound\(c\)/.test(cv) && /if \(codecOk\(c\)\) \{/.test(cv) && /TlCodec\.prime\(/.test(cv) && /TlCodec\.setReady\(mark\)/.test(cv)
    && /kind === "v1"\) \{\n      var v = video\(c\)/.test(cv));
  check("a <video> element still gets its source (the line the 3.39.0 build first broke with a comment)",
    /^\s+v\.muted = true; v\.playsInline = true; v\.crossOrigin = "anonymous"; v\._url = url; v\.src = url;$/m.test(cv));
  check("playing stays on the <video> unless 🎞▶; the decoder never plays backwards, a ramped / reversed clip, faster than 2x; the <video> parked for ▶, the decoder's picture while it catches up", /S\.playing && \(!TlCodec\.playing\(\) \|\| seekDriven\(c\) \|\| \(S\.rate \|\| 1\) <= 0 \|\| playRate\(c\) \* \(S\.rate \|\| 1\) > 2\)\) return false/.test(cv)
    && /function park\(v, want\)/.test(cv) && (cv.match(/TlCodec\.held\(c, vidUrl\(c\)\)/g) || []).length === 2);
  check("no optimizeForLatency (a software decoder 4x slower on 4K); 🎞 on the transport; localStorage h3.codec", !/optimizeForLatency: true/.test(tc) && /id = "tlCCodec"/.test(tc) && /"h3\.codec"/.test(tc) && /m === "play" \? "play"/.test(tc));
  check("the harness: --decoder off, the exact-frame wait for seeks, new pictures a second, the decoder line",
    /--decoder off \| on \| play/.test(hn) && /play: "play"/.test(hn) && /inf && inf\.exact/.test(hn) && /play_pics/.test(hn) && /seeks on the exact frame/.test(hn) && JSON.parse(read("scripts", "perf-budgets.json")).scale.play_pics === 0.75);
  // 3.39.1: the scroll fix - work for clips the playhead left, and a parked <video>, no longer repaint the preview
  check("3.39.1: a decoder repaints only for a clip in the latest paint, a still picture once (its exact frame); one off the screen drops its target",
    /var PAINT = 0;/.test(tc) && /if \(r\.paint >= PAINT - 1 && \(ts === r\.want \|\| \(r\.goal && r\.goal\.play && /.test(tc) && /if \(r\.goal && r\.paint < PAINT - 2\) r\.goal = null;/.test(tc)
    && /r\.used = Date\.now\(\); r\.paint = PAINT;/.test(tc) && /if \(window\.TlCodec && TlCodec\.paint\) TlCodec\.paint\(\);/.test(cv));
  check("3.39.1: a parked <video>'s seek is quiet (no repaint); its other pictures still repaint",
    /v\.addEventListener\("loadeddata", vmark\); v\.addEventListener\("seeked", vmark\);/.test(cv) && /function vmark\(\) \{ if \(this\._quiet && !S\.playing\)/.test(cv) && /vv\._quiet = true; vv\.currentTime = w;/.test(cv));
  check("3.39.1: the harness lets the preview settle, measures the screen's frame, judges scroll in frames late; --trace",
    /for \(let i = 0; i < 120 && TlCanvas\.state\.dirty; i\+\+\) await raf\(\);/.test(hn) && /out\.frame_ms = /.test(hn) && /out\.scroll_late = /.test(hn) && /--trace/.test(hn) && /long-animation-frame/.test(hn)
    && /Math\.round\(2 \* R\.frame_ms\)/.test(hn) && JSON.parse(read("scripts", "perf-budgets.json")).absolute.scroll_late === 1);
  check("nothing in server.js", !/tlcodec|mp4demux/.test(read("misc", "server.js")));
  console.log(`\nRESULT: ${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
