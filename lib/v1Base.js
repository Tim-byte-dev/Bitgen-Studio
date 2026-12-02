"use strict";
/**
 * v1Base.js — 3.126.0: ⚙ Compile with an EMPTY V1 (Tim: "compile won't compile without v1. if v1 is empty but other
 * layers exist compile").
 *
 * The worker builds the movie on V1 (the base track: its length, its frame, the layers above laid over it). When V1 has
 * no clip but a video layer, a picture / text layer or a sound has, V1 gets a BLACK base clip as long as the whole
 * timeline (lib/timelineSpan.js sceneEnd), the size of the timeline's frame - or, with no frame set, of the first video
 * clip on the layers (ffprobe), else 1920 x 1080. The file is lib/autoEdit.js base()'s (made once per size + length,
 * silent, in the project's video folder), and V1's sound is off.
 *
 *   needsBase(t)          true = V1 empty and something else to compile (t = the /api/export body)
 *   fill(t, o) -> Promise  puts the base clip on t.video when needed; {added, name, dur, w, h} or {added: false}
 *                          o.make / o.probe stand in for autoEdit.base / the ffprobe (tests)
 */
const path = require("path");
const tlspan = require("./timelineSpan");

const clipsOf = (L) => (Array.isArray(L) ? L : (L && Array.isArray(L.clips) ? L.clips : [])).filter((c) => c && typeof c === "object" && c.name);

function needsBase(t) {
  if (!t || typeof t !== "object") return false;
  if (Array.isArray(t.video) && t.video.length) return false;
  const any = (list) => (Array.isArray(list) ? list : []).some((L) => clipsOf(L).length > 0);
  return any(t.video_layers) || any(t.images) || any(t.audio);
}

/** the first video clip on the layers, as a file path in the project (or null) */
function firstLayerVideo(t) {
  const core = require("./core");
  for (const L of t.video_layers || []) for (const c of clipsOf(L)) return path.join(core.pDir(c.src === "video" ? "video" : "output"), path.basename(String(c.name)));
  return null;
}
function probeSize(file) {
  return new Promise((ok) => {
    if (!file) return ok(null);
    require("child_process").execFile("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", file], { timeout: 15000 }, (err, out) => {
      if (err) return ok(null);
      try { const s = (JSON.parse(out).streams || [])[0]; ok(s && s.width > 0 && s.height > 0 ? { w: s.width, h: s.height } : null); } catch (e) { ok(null); }
    });
  });
}
const even = (v) => Math.max(16, Math.round(v) & ~1);

async function fill(t, o) {
  o = o || {};
  if (!needsBase(t)) return { added: false };
  const span = tlspan.sceneEnd({ video: [], video_layers: t.video_layers || [], audio: t.audio || [], images: t.images || [] });
  if (!(span > 0)) return { added: false };
  let size = t.frame && +t.frame.w >= 16 && +t.frame.h >= 16 ? { w: +t.frame.w, h: +t.frame.h } : null;
  if (!size) size = await (o.probe || probeSize)(firstLayerVideo(t));
  if (!size) size = { w: 1920, h: 1080 };
  const W = even(size.w), H = even(size.h);
  const made = await (o.make || require("./autoEdit").base)({ W, H, dur: span });
  const dur = +made.dur || Math.ceil(span), out = Math.min(dur, Math.round(span * 1000) / 1000);
  // trimmed to the span (the file is whole seconds - no black tail past the last layer)
  t.video = [{ name: made.name, src: "video", in: 0, out, dur, start: 0, opacity: 1 }];
  t.video_muted = true;                                  // the black base has no sound; V1's fader can't add any
  return { added: true, name: made.name, dur, out, w: W, h: H, span };
}

module.exports = { needsBase, fill, probeSize };
