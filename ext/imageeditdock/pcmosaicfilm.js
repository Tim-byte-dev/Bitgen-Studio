/* pcmosaicfilm.js — 🎬 THE PHOTO MOSAIC BEING MADE, AS A FILM (3.575.0), window.PCMosaicFilm.
 *
 * Tim: "can you create a photomosaic in bitgen image editor, use nikola tesla for the finished image, save the timelapse video"
 *
 * The camera starts close, on a handful of pictures, and draws back while the others fly in from the middle outward - so nobody knows what it
 * will be until it is there. The end stands still for a moment. It is drawn from the mosaic itself (pcmosaic.js build: which picture went where,
 * their colours, the puzzle pieces), and becomes an .mp4 in the gallery (lib/pageFilm.js).
 *   plan(o) (pure)   {cols, rows, W, H, w, h, secs, fps, hold, focus} -> {frames, order, count(f), cam(f), start}
 *   make(R, o)       R = what build() gave back -> {name, seconds} */
(function (root) {
  "use strict";
  const SIZES = { wide: [1920, 1080], square: [1080, 1080], tall: [1080, 1920] }, FLY = 14;       // a picture flies in for 14 frames
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), rng = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  /** pure. W x H = the mosaic's size, w x h = the film's */
  function plan(o) {
    const { cols, rows, W, H, w, h } = o, fps = o.fps || 30, secs = Math.max(6, Math.min(120, o.secs || 20)), hold = Math.min(3, secs * 0.18), frames = Math.round(secs * fps), build = Math.round((secs - hold) * fps) - FLY;
    const cw = W / cols, ch = H / rows, fit = Math.min(w / W, h / H) * 0.96, near = Math.max(fit, Math.min(w, h) / (Math.max(cw, ch) * 4.5)), fx = W * (o.focus ? o.focus[0] : 0.5), fy = H * (o.focus ? o.focus[1] : 0.42), rnd = rng(11);
    // from the middle outward, a little out of turn; "outward" as the film's shape sees it, so the view is always full
    const n = cols * rows, far = new Float64Array(n), asp = w / h; let max = 0;
    for (let k = 0; k < n; k++) { const x = ((k % cols) + 0.5) * cw - fx, y = (Math.floor(k / cols) + 0.5) * ch - fy; far[k] = Math.max(Math.abs(x) / asp, Math.abs(y)); max = Math.max(max, far[k]); }
    const key = Array.from(far, (d) => d + (rnd() - 0.5) * (0.35 * d + 1.2 * Math.max(cw, ch))), order = Array.from({ length: n }, (_, k) => k).sort((a, b) => key[a] - key[b]);
    // the camera: the same factor every second (that is what looks even), slowing at the end; its middle goes from the focus to the picture's
    const zoom = (f) => { const t = ease(Math.min(1, f / (build + FLY))) * 0.35 + 0.65 * Math.min(1, f / (build + FLY)); return near * Math.pow(fit / near, t); };
    const cam = (f) => { const z = zoom(f), t = near > fit ? Math.log(near / z) / Math.log(near / fit) : 1, m = Math.pow(t, 2.2); return { z, x: fx + (W / 2 - fx) * m, y: fy + (H / 2 - fy) * m }; };
    // how many are on their way by frame f: all that the camera will see a second later
    const sorted = order.map((k) => key[k]), count = (f) => { if (f >= build) return n; const reach = (h / 2 / zoom(Math.min(build + FLY, f + fps * 0.35))) * 0.8, lead = Math.min(1, f / (fps * 0.9)); let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (sorted[m] < reach * lead) a = m + 1; else b = m; } return Math.min(n, Math.max(a, Math.ceil(n * Math.pow(f / build, 6)))); };
    const start = new Int32Array(n).fill(build); let c = 0; for (let f = 0; f <= build; f++) { const to = count(f); while (c < to) start[order[c++]] = f; }
    return { frames, fps, secs, order, start, cam, count, build, fit, near, max };
  }
  const post = async (u, b, type) => { const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": type || "application/json" }, body: b }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "refused (" + r.status + ")"); return j; };
  /** R = build()'s {canvas, cols, rows, cells, gen}; o = {name, secs, shape, say, stop()} */
  async function make(R, o) {
    const [w, h] = SIZES[o.shape] || SIZES.wide, M = R.canvas, W = M.width, H = M.height, P = plan({ cols: R.cols, rows: R.rows, W, H, w, h, secs: o.secs, focus: o.focus }), nc = (a, b) => { const c = root.document.createElement("canvas"); c.width = a; c.height = b; return c; };
    const board = nc(W, H), bg = board.getContext("2d"), cv = nc(w, h), g = cv.getContext("2d", { alpha: false }), cw = W / R.cols, ch = H / R.rows, PZ = root.PCPuzzle, shapes = {}; bg.fillStyle = "#1b1916"; bg.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high";
    if (R.gen) for (const pc of R.gen.pieces) shapes[pc.r * R.cols + pc.c] = { p: PZ.path2d(pc.segs), bb: pc.bb };
    const box = (k) => { const s = shapes[k]; if (s) return [Math.max(0, Math.floor(s.bb[0])), Math.max(0, Math.floor(s.bb[1])), Math.min(W, Math.ceil(s.bb[2])), Math.min(H, Math.ceil(s.bb[3]))]; const c = k % R.cols, r = (k - c) / R.cols; return [Math.round(c * cw), Math.round(r * ch), Math.round((c + 1) * cw), Math.round((r + 1) * ch)]; };
    const lay = (x, k, clip) => { const b = box(k), s = shapes[k]; if (s && clip) { x.save(); x.clip(s.p); } x.drawImage(M, b[0], b[1], b[2] - b[0], b[3] - b[1], b[0], b[1], b[2] - b[0], b[3] - b[1]); if (s && clip) x.restore(); };
    const by = Array.from({ length: P.frames + 1 }, () => []); P.order.forEach((k) => by[P.start[k]].push(k));
    const id = (await post("/api/pagefilm", JSON.stringify({ name: o.name, fps: P.fps }))).id; let flying = [];
    try {
      for (let f = 0; f < P.frames; f++) {
        if (o.stop && o.stop()) throw new Error("stopped");
        for (const k of by[f]) flying.push({ k, f }); const land = flying.filter((q) => f - q.f >= FLY); land.forEach((q) => lay(bg, q.k, true)); flying = flying.filter((q) => f - q.f < FLY);
        if (f === P.build + FLY) { bg.drawImage(M, 0, 0); flying = []; }                    // the finished mosaic itself
        const c = P.cam(f); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#121110"; g.fillRect(0, 0, w, h); g.setTransform(c.z, 0, 0, c.z, w / 2 - c.x * c.z, h / 2 - c.y * c.z);
        const vx = Math.max(0, c.x - w / 2 / c.z), vy = Math.max(0, c.y - h / 2 / c.z), vw = Math.min(W, c.x + w / 2 / c.z) - vx, vh = Math.min(H, c.y + h / 2 / c.z) - vy; g.drawImage(board, vx, vy, vw, vh, vx, vy, vw, vh);
        const small = cw * c.z < 14;                                                       // too small to see it fly: it only fades in
        for (const q of flying) { const b = box(q.k), mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2; if (mx < vx - cw || my < vy - ch || mx > vx + vw + cw || my > vy + vh + ch) continue; const t = (f - q.f + 1) / FLY, e = 1 - Math.pow(1 - t, 3); g.save(); g.globalAlpha = Math.min(1, t * 2.2);
          if (!small) { const a = ((q.k * 2654435761) >>> 0) / 4294967296 - 0.5; g.translate(mx + a * cw * 1.6 * (1 - e), my - ch * 1.4 * (1 - e)); g.rotate(a * 0.9 * (1 - e)); g.scale(1 + 0.9 * (1 - e), 1 + 0.9 * (1 - e)); g.translate(-mx, -my); if (t < 0.95) { g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = cw * c.z * 0.25 * (1 - e); g.shadowOffsetY = ch * c.z * 0.2 * (1 - e); if (!shapes[q.k]) { g.fillStyle = "#111"; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); } g.shadowColor = "transparent"; } }
          lay(g, q.k, true); g.restore(); }
        const blob = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.93)); await post("/api/pagefilm/" + id + "/frame", blob, "image/jpeg");
        if (o.say && f % 15 === 0) o.say(`🎬 the film… ${Math.round((100 * f) / P.frames)} %`);
      }
      if (o.say) o.say("🎬 the film… putting it together"); return await post("/api/pagefilm/" + id + "/finish", "{}");
    } catch (e) { root.fetch("/api/pagefilm/" + id, { method: "DELETE" }).catch(() => {}); throw e; }
  }
  const X = { plan, make, SIZES, FLY };
  if (typeof module !== "undefined" && module.exports) module.exports = X; else root.PCMosaicFilm = X;
})(typeof window !== "undefined" ? window : globalThis);
