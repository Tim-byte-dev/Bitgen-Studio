/* bitGen Studio — ext/timelinedock/tlangle.js (3.409.0): 🎥 NEW ANGLE - a video clip re-shot from another camera position,
 * with a picture of where the camera goes. window.TlAngle.
 *
 * Tim (verbatim): "https://huggingface.co/Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1 is this lora worth adding?" ->
 * "great please add it and add a visual aid to show camera movements".
 *
 *   🎥 New angle… (the timeline picture's right-click menu on a video clip, and the clip's Properties)
 *     THE CAMERA MAP   two drawings of the shot - FROM ABOVE (azimuth + distance) and FROM THE SIDE (elevation): the
 *                      subject in the middle, the source camera (grey, where the clip was shot from), the new camera
 *                      (orange) - drag it on either drawing. The ground is shaded by what Cseti's LoRA card says about
 *                      each direction: green ±45° (checked), amber to ±90° (trained), red past 90° (the side the
 *                      source never saw is invented); below -20° elevation is hatched (the weak direction).
 *     Hold / Move      Hold = the whole range from the new camera; Move = the camera travels from START (hollow,
 *                      the source camera unless you move it) to END along the dotted path - ▶ Preview flies a
 *                      ghost camera along it with the easing picked (linear, ease in / out / in-out, smooth)
 *     Moves            ⟲ Orbit left · ⟳ Orbit right · ⤒ Crane up · ⤓ Low angle · ⇥ Push in · ⇤ Pull out ·
 *                      ↗ High corner · ↔ Sweep across (lib/crossView.js PRESETS)
 *     What is unseen   a few words for what the new camera sees that the clip never showed (optional) - the
 *                      trigger word "crossview" always rides first
 *     Quality / size   Fast (the DMD 8-step turbo) or Full (20 steps, no turbo); the render's short side; seed;
 *                      ⚙ lens (hfov 50 = a normal lens, 0 = MoGe's guess), subject distance (the orbit centre in
 *                      metres), LoRA strength (0.8)
 *     🎥 Make          the add-on asked for first (Download / Cancel - static/needinstall.js), then
 *                      POST /api/crossview -> the scene-tools job; the clip plays <clip>_angle<hash>.mp4 (the whole
 *                      clip, the range re-shot - 2.3 to 5.9 s of it, its own sound); ↺ Original puts it back. The
 *                      warp H3 was given (magenta = never seen) is loaded under the map - ▶ plays it (nothing plays by itself).
 *   3.410.0 (Tim: "check to see if any open items need doing first then build your 3 ideas"):
 *     ✨ Sharper      off / ×1.5 / ×2 - a second pass (16 GB mode's latent upscale + 2 refine steps, scripts/h3_16gb.py); its
 *                      files asked for first (Download / Cancel - Cancel = one pass)
 *     Result          ▣ in the clip (the clip plays <clip>_angle….mp4, ↺ Original) or ⧉ a cut-away: only the re-shot range
 *                      (<clip>_angle…_cut.mp4) on a NEW layer above the clip, at the range's time, the clip's transform -
 *                      the clip itself stays as it is (delete the layer to undo)
 * Pure (Node: scripts/test-angle409.js): PRESETS, clean, zone, frames, ease, poseAt, topXY, sideXY, fromTop, fromSide,
 * origOf, request.
 */
(function (root) {
  "use strict";
  var FPS = 24, MIN_FRAMES = 56, MAX_FRAMES = 141;
  var INTERPS = [["linear", "linear"], ["ease_in", "ease in"], ["ease_out", "ease out"], ["ease_in_out", "ease in-out"], ["smooth", "smooth"]];
  var SHORTS = [384, 448, 544, 640, 720];
  var SOURCE = { az: 0, el: 0, dist: 1 };
  var SHARPS = [[0, "off"], [1.5, "×1.5"], [2, "×2"]];
  var PRESETS = [
    { id: "orbitL", label: "⟲ Orbit left", end: { az: -45, el: 0, dist: 1 } },
    { id: "orbitR", label: "⟳ Orbit right", end: { az: 45, el: 0, dist: 1 } },
    { id: "craneUp", label: "⤒ Crane up", end: { az: 0, el: 35, dist: 1 } },
    { id: "craneDown", label: "⤓ Low angle", end: { az: 0, el: -15, dist: 1 } },
    { id: "pushIn", label: "⇥ Push in", end: { az: 0, el: 5, dist: 0.7 } },
    { id: "pullOut", label: "⇤ Pull out", end: { az: 0, el: 5, dist: 1.4 } },
    { id: "highCorner", label: "↗ High corner", end: { az: 35, el: 25, dist: 1 } },
    { id: "sweep", label: "↔ Sweep across", start: { az: -40, el: 10, dist: 1 }, end: { az: 40, el: 10, dist: 1 } }];
  function num(v, d, lo, hi) { var x = Number(v); return v !== "" && v !== null && v !== undefined && isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function pose(p, d) {
    var q = p && typeof p === "object" ? p : {}, D = d || { az: -30, el: 20, dist: 1 };
    return { az: r1(num(q.az, D.az, -180, 180)), el: r1(num(q.el, D.el, -90, 90)), dist: Math.round(num(q.dist, D.dist, 0.1, 3) * 100) / 100 };
  }
  /** the dialog's settings, clamped - the same rules as lib/crossView.js clean */
  function clean(f) {
    f = f || {};
    var seed = Number(f.seed);
    return { move: f.move === "move" ? "move" : "hold", pose: pose(f.pose), start: pose(f.start, SOURCE), end: pose(f.end, { az: 45, el: 10, dist: 1 }),
      edit: f.edit === "start" ? "start" : "end",
      interp: INTERPS.some(function (x) { return x[0] === f.interp; }) ? f.interp : "ease_in_out",
      prompt: String(f.prompt == null ? "" : f.prompt).replace(/\s+/g, " ").trim().slice(0, 600),
      quality: f.quality === "full" ? "full" : "fast", short: SHORTS.indexOf(+f.short) >= 0 ? +f.short : 544,
      seed: isFinite(seed) && seed >= 0 ? Math.floor(seed) : -1,
      hfov: +f.hfov === 0 && f.hfov !== "" && f.hfov != null ? 0 : r1(num(f.hfov, 50, 20, 120)),
      pivot_z: Math.round(num(f.pivot_z, 1.05, 0.05, 50) * 100) / 100, strength: Math.round(num(f.strength, 0.8, 0.3, 1.5) * 100) / 100,
      sharp: [0, 1.5, 2].indexOf(+f.sharp) >= 0 ? +f.sharp : 0, out: f.out === "range" ? "range" : "clip" };
  }
  /** the LoRA card's coverage */
  function zone(az, el) {
    var a = Math.abs(num(az, 0, -180, 180));
    return { az: a <= 45 ? "checked" : a <= 90 ? "trained" : "invented", el: num(el, 0, -90, 90) < -20 ? "weak" : "ok" };
  }
  function frames(sec) { var n = Math.min(MAX_FRAMES, Math.round(Math.max(0, +sec || 0) * FPS)); return n < MIN_FRAMES ? 0 : 5 + 17 * Math.floor((n - 5) / 17); }
  /** the easing the preview flies with (a picture of the node's interp_motion - close, not its exact curve) */
  function ease(name, t) {
    t = Math.max(0, Math.min(1, +t || 0));
    if (name === "ease_in") return t * t;
    if (name === "ease_out") return 1 - (1 - t) * (1 - t);
    if (name === "ease_in_out") return t * t * (3 - 2 * t);
    if (name === "smooth") return t * t * t * (t * (t * 6 - 15) + 10);
    return t;
  }
  function poseAt(a, b, t, interp) {
    var k = ease(interp, t);
    return { az: a.az + (b.az - a.az) * k, el: a.el + (b.el - a.el) * k, dist: a.dist + (b.dist - a.dist) * k };
  }
  var RAD = Math.PI / 180;
  /** FROM ABOVE: the subject at (0,0), the source camera straight below it; +azimuth = the camera goes to ITS right
   *  (screen right). R = the radius of distance 1 (drawn out to 1.6 at most). -> {x, y} (screen, y down) */
  function topXY(p, R) { var r = Math.min(p.dist, 1.6) * R * Math.cos(p.el * RAD); return { x: Math.sin(p.az * RAD) * r, y: Math.cos(p.az * RAD) * r }; }
  /** FROM THE SIDE: the subject at (0,0), the source camera to the left; +elevation = above */
  function sideXY(p, R) { var d = Math.min(p.dist, 1.6); return { x: -Math.cos(p.el * RAD) * d * R, y: -Math.sin(p.el * RAD) * d * R }; }
  /** a drag on the top drawing -> {az, dist} (the elevation kept) */
  function fromTop(x, y, R, el) {
    var c = Math.max(0.05, Math.cos((+el || 0) * RAD)), d = Math.sqrt(x * x + y * y) / R / c;
    return { az: r1(Math.atan2(x, y) / RAD), dist: Math.round(Math.max(0.1, Math.min(3, d)) * 100) / 100 };
  }
  /** a drag on the side drawing -> {el} (the camera stays in front: x is mirrored when the pointer crosses) */
  function fromSide(x, y) { return { el: r1(Math.max(-90, Math.min(90, Math.atan2(-y, Math.abs(x) || 0.001) / RAD))) }; }
  /** the clip's own file (not a new angle of it shown in its place) */
  function origOf(c) { return c.angle && c.angle.of && c.name === c.angle.file ? c.angle.of : c.name; }
  /** ⧉ a cut-away: the new clip for a layer above c - at the range's time on the timeline, c's transform; null = not one */
  function cutaway(c, res) {
    if (!c || !res || !res.file) return null;
    var dur = Math.max(0.04, (+res.to || 0) - (+res.from || 0)), at = (+c.start || 0) + Math.max(0, (+res.from || 0) - (+c.in || 0));
    return { name: res.file, src: c.src, start: Math.round(at * 1000) / 1000, dur: Math.round(dur * 1000) / 1000, in: 0, out: Math.round(dur * 1000) / 1000,
      opacity: 1, tf: JSON.parse(JSON.stringify(c.tf || { x: 0, y: 0, scale: 1, rot: 0 })), angleOf: origOf(c) };
  }
  /** the POST body for /api/crossview - {body, n} or {why} */
  function request(c, f, rng) {
    var n = frames(rng[1] - rng[0]);
    if (!n) return { why: "the clip's range is " + (rng[1] - rng[0]).toFixed(2) + " s - a new angle needs at least " + (MIN_FRAMES / FPS).toFixed(1) + " s (H3 reads a reference video of 2 s or more)" };
    var b = { name: origOf(c), src: c.src, from: rng[0], to: rng[1], move: f.move, interp: f.interp, prompt: f.prompt, quality: f.quality,
      short: f.short, seed: f.seed, hfov: f.hfov, pivot_z: f.pivot_z, strength: f.strength, sharp: f.sharp, out: f.out };
    if (f.move === "move") { b.start = f.start; b.end = f.end; } else b.pose = f.pose;
    return { body: b, n: n };
  }
  var pure = { FPS: FPS, MIN_FRAMES: MIN_FRAMES, MAX_FRAMES: MAX_FRAMES, PRESETS: PRESETS, INTERPS: INTERPS, SHORTS: SHORTS, SOURCE: SOURCE,
    clean: clean, zone: zone, frames: frames, ease: ease, poseAt: poseAt, topXY: topXY, sideXY: sideXY, fromTop: fromTop, fromSide: fromSide, origOf: origOf, request: request, cutaway: cutaway, SHARPS: SHARPS };
  if (typeof module !== "undefined" && module.exports && typeof document === "undefined") { module.exports = pure; return; }

  /* ---------------- the page ---------------- */
  var cur = null;                     // {c, Ly, f, anim, dragging}
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (x) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]; }); }
  function C() { return root.TlCanvas; }
  function S() { return root.TlScene; }
  function say(t) { try { C().say(t); } catch (e) { /* fine */ } var m = $("tlAgMsg"); if (m) m.textContent = t; }
  function save(c, repaint) { delete c.bakeSig; delete c.vbakeSig; if (typeof tlSave === "function") tlSave(); try { C().mark(); if (repaint) C().paintProps(); } catch (e) { /* fine */ } }
  function css() {
    if ($("tlAgCss")) return;
    var s = document.createElement("style"); s.id = "tlAgCss";
    s.textContent = "#tlAngleDlg{position:fixed;right:18px;top:70px;z-index:2147482000;width:560px;max-width:94vw;max-height:88vh;overflow:auto;padding:10px;background:var(--panel,#1c1a17);border:1px solid var(--line,#3a352d);border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.55);font-size:.78rem;color:var(--fg,#e8e2d6)}"
      + "#tlAngleDlg .ag-h{display:flex;align-items:center;gap:6px;font-weight:600;margin-bottom:6px}#tlAngleDlg .ag-h span{flex:1}"
      + "#tlAngleDlg .ag-maps{display:flex;gap:8px;flex-wrap:wrap}#tlAngleDlg .ag-maps>div{width:260px}#tlAngleDlg canvas{background:#12110f;border:1px solid var(--line,#3a352d);border-radius:6px;cursor:crosshair;touch-action:none}"
      + "#tlAngleDlg .ag-cap{font-size:.68rem;color:var(--dim,#9a917f);text-align:center}#tlAngleDlg .ag-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:5px 0}"
      + "#tlAngleDlg .ag-row label{display:flex;gap:4px;align-items:center}#tlAngleDlg input[type=range]{width:120px}#tlAngleDlg .ag-pre button{padding:2px 7px}"
      + "#tlAngleDlg .ag-z{padding:1px 6px;border-radius:9px;font-size:.7rem}#tlAngleDlg .z-checked{background:rgba(80,200,120,.25)}#tlAngleDlg .z-trained{background:rgba(245,180,60,.28)}#tlAngleDlg .z-invented{background:rgba(230,80,70,.32)}#tlAngleDlg .z-weak{background:rgba(160,120,230,.3)}"
      + "#tlAngleDlg .ag-bar{height:6px;background:#2a2620;border-radius:3px;overflow:hidden}#tlAngleDlg .ag-bar i{display:block;height:100%;background:var(--accent,#f59e2c);width:0}"
      + "#tlAngleDlg .ag-dim{color:var(--dim,#9a917f);font-size:.7rem}#tlAngleDlg video{width:100%;border-radius:6px;margin-top:4px}";
    document.head.appendChild(s);
  }
  function active(f) { return f.move === "move" ? f[f.edit] : f.pose; }
  function setActive(f, p) { var k = f.move === "move" ? f.edit : "pose"; f[k] = Object.assign({}, f[k], p); }

  /* ---- the camera map ---- */
  var TOPW = 260, TOPH = 260, SIDEW = 260, SIDEH = 170;
  function camIcon(g, x, y, tx, ty, fill, hollow, label) {
    var a = Math.atan2(ty - y, tx - x);
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(4, 0); g.lineTo(12, -6); g.lineTo(12, 6); g.closePath();
    g.rect(-9, -5, 13, 10);
    if (hollow) { g.strokeStyle = fill; g.lineWidth = 1.6; g.stroke(); } else { g.fillStyle = fill; g.fill(); }
    g.restore();
    if (label) { g.fillStyle = fill; g.font = "10px sans-serif"; g.textAlign = "center"; g.fillText(label, x, y + (y > ty ? 18 : -12)); }
  }
  function cone(g, x, y, tx, ty, col) {
    var a = Math.atan2(ty - y, tx - x), L = Math.hypot(tx - x, ty - y) * 0.9, w = 25 * RAD;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - w) * L, y + Math.sin(a - w) * L); g.lineTo(x + Math.cos(a + w) * L, y + Math.sin(a + w) * L); g.closePath();
    g.fillStyle = col; g.fill();
  }
  function drawTop(cv, f, ghost) {
    var g = cv.getContext("2d"), cx = TOPW / 2, cy = TOPH / 2 - 10, R = 78;
    g.clearRect(0, 0, TOPW, TOPH);
    // the coverage wedges (screen angle of az: atan2 -> the camera at az sits at (sin az, cos az))
    var wedge = function (a0, a1, col) {
      g.beginPath(); g.moveTo(cx, cy);
      for (var a = a0; a <= a1 + 0.01; a += 2) { var p = topXY({ az: a, el: 0, dist: 1.55 }, R); g.lineTo(cx + p.x, cy + p.y); }
      g.closePath(); g.fillStyle = col; g.fill();
    };
    wedge(-180, -90, "rgba(230,80,70,.16)"); wedge(90, 180, "rgba(230,80,70,.16)");
    wedge(-90, -45, "rgba(245,180,60,.18)"); wedge(45, 90, "rgba(245,180,60,.18)");
    wedge(-45, 45, "rgba(80,200,120,.18)");
    g.setLineDash([3, 4]); g.strokeStyle = "rgba(232,226,214,.25)"; g.lineWidth = 1;
    [0.5, 1, 1.5].forEach(function (d) { g.beginPath(); g.arc(cx, cy, R * d, 0, Math.PI * 2); g.stroke(); });
    g.setLineDash([]);
    g.fillStyle = "rgba(232,226,214,.45)"; g.font = "9px sans-serif"; g.textAlign = "left";
    g.fillText("½", cx + R * 0.5 + 2, cy - 2); g.fillText("1×", cx + R + 2, cy - 2); g.fillText("1½", cx + R * 1.5 + 2, cy - 2);
    // the subject: a head from above, its nose to the source camera
    g.fillStyle = "#d8cfbf"; g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(cx - 4, cy + 7); g.lineTo(cx, cy + 13); g.lineTo(cx + 4, cy + 7); g.fill();
    var P = function (p) { var q = topXY(p, R); return { x: cx + q.x, y: cy + q.y }; };
    var src = P(SOURCE);
    cone(g, src.x, src.y, cx, cy, "rgba(200,200,200,.08)");
    camIcon(g, src.x, src.y, cx, cy, "#9a917f", false, "source");
    if (f.move === "move") {
      g.setLineDash([2, 4]); g.strokeStyle = "rgba(245,158,44,.85)"; g.lineWidth = 1.6; g.beginPath();
      for (var i = 0; i <= 40; i++) { var q = P(poseAt(f.start, f.end, i / 40, f.interp)); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
      g.stroke(); g.setLineDash([]);
      var s0 = P(f.start), s1 = P(f.end);
      camIcon(g, s0.x, s0.y, cx, cy, f.edit === "start" ? "#ffd08a" : "#f59e2c", true, "start");
      cone(g, s1.x, s1.y, cx, cy, "rgba(245,158,44,.13)");
      camIcon(g, s1.x, s1.y, cx, cy, f.edit === "end" ? "#ffd08a" : "#f59e2c", false, "end");
    } else {
      var t = P(f.pose);
      cone(g, t.x, t.y, cx, cy, "rgba(245,158,44,.16)");
      camIcon(g, t.x, t.y, cx, cy, "#f59e2c", false, "new");
    }
    if (ghost) { var gh = P(ghost); camIcon(g, gh.x, gh.y, cx, cy, "#ffffff", false, ""); }
    g.fillStyle = "rgba(232,226,214,.55)"; g.font = "9px sans-serif"; g.textAlign = "center";
    g.fillText("← left", 22, TOPH - 6); g.fillText("right →", TOPW - 26, TOPH - 6); g.fillText("behind the subject", cx, 11);
  }
  function drawSide(cv, f, ghost) {
    var g = cv.getContext("2d"), cx = SIDEW / 2 + 20, cy = SIDEH / 2 + 18, R = 70;
    g.clearRect(0, 0, SIDEW, SIDEH);
    // the weak direction (below -20) hatched
    g.save(); g.beginPath(); g.moveTo(cx, cy);
    for (var a = -20; a >= -90; a -= 2) { var p = sideXY({ az: 0, el: a, dist: 1.6 }, R); g.lineTo(cx + p.x, cy + p.y); }
    g.closePath(); g.clip();
    g.strokeStyle = "rgba(160,120,230,.35)"; g.lineWidth = 1;
    for (var k = -SIDEW; k < SIDEW * 2; k += 7) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k - SIDEH, SIDEH); g.stroke(); }
    g.restore();
    g.strokeStyle = "rgba(232,226,214,.3)"; g.beginPath(); g.moveTo(6, cy + 1); g.lineTo(SIDEW - 6, cy + 1); g.stroke();
    g.setLineDash([3, 4]); g.beginPath(); g.arc(cx, cy, R, Math.PI / 2, Math.PI * 1.5); g.stroke(); g.setLineDash([]);
    // the subject standing
    g.fillStyle = "#d8cfbf"; g.beginPath(); g.arc(cx, cy - 30, 6, 0, Math.PI * 2); g.fill();
    g.fillRect(cx - 4, cy - 24, 8, 24);
    var P = function (p) { var q = sideXY(p, R); return { x: cx + q.x, y: cy - 15 + q.y }; }, aimY = cy - 15;
    var src = P(SOURCE);
    camIcon(g, src.x, src.y, cx, aimY, "#9a917f", false, "");
    if (f.move === "move") {
      g.setLineDash([2, 4]); g.strokeStyle = "rgba(245,158,44,.85)"; g.lineWidth = 1.6; g.beginPath();
      for (var i = 0; i <= 40; i++) { var q = P(poseAt(f.start, f.end, i / 40, f.interp)); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
      g.stroke(); g.setLineDash([]);
      var s0 = P(f.start), s1 = P(f.end);
      camIcon(g, s0.x, s0.y, cx, aimY, f.edit === "start" ? "#ffd08a" : "#f59e2c", true, "");
      camIcon(g, s1.x, s1.y, cx, aimY, f.edit === "end" ? "#ffd08a" : "#f59e2c", false, "");
    } else { var t = P(f.pose); camIcon(g, t.x, t.y, cx, aimY, "#f59e2c", false, ""); }
    if (ghost) { var gh = P(ghost); camIcon(g, gh.x, gh.y, cx, aimY, "#ffffff", false, ""); }
    g.fillStyle = "rgba(232,226,214,.55)"; g.font = "9px sans-serif"; g.textAlign = "left";
    g.fillText("above ↑", 6, 12); g.fillText("below ↓ (weak)", 6, SIDEH - 6);
  }
  function redraw(ghost) {
    if (!cur) return;
    var t = $("tlAgTop"), s = $("tlAgSide");
    if (t) drawTop(t, cur.f, ghost); if (s) drawSide(s, cur.f, ghost);
  }
  function badge(p) {
    var z = zone(p.az, p.el);
    var a = z.az === "checked" ? ["checked", "✓ ±45° - the range the LoRA was checked in"] : z.az === "trained" ? ["trained", "± 90° - trained, less sure"] : ["invented", "⚠ past 90° - the hidden side is invented"];
    return '<span class="ag-z z-' + a[0] + '">' + a[1] + "</span>" + (z.el === "weak" ? ' <span class="ag-z z-weak">⚠ below -20° - the weak direction</span>' : "")
      + (p.dist > 1.2 ? ' <span class="ag-z z-trained">pulling back shows more that was never filmed - and the LoRA follows distance loosely</span>' : "");
  }
  function sliders() {
    var f = cur.f, p = active(f);
    var row = function (id, label, min, max, step, v, unit, tip) {
      return '<label title="' + esc(tip) + '">' + label + ' <input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '">'
        + '<input type="number" id="' + id + 'N" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" style="width:58px">' + unit + "</label>";
    };
    return row("tlAgAz", "↔ azimuth", -180, 180, 1, p.az, "°", "Round the subject: - goes left, + goes right. ±45 checked, to ±90 trained, past 90 the far side is made up")
      + row("tlAgEl", "↕ elevation", -90, 90, 1, p.el, "°", "+ rises above the subject, - looks up from below (the weak direction below -20)")
      + row("tlAgDist", "⇕ distance", 0.1, 3, 0.05, p.dist, "×", "1 = as far as the source camera; below 1 closer, above 1 further back");
  }
  function paint() {
    var d = $("tlAngleDlg"); if (!d || !cur) return;
    var f = cur.f, c = cur.c, rng = S().range(c), q = request(c, f, rng), run = S().busy(c, "angle");
    var n = q.n || 0, span = n ? (n / FPS).toFixed(2) : "0";
    var h = '<div class="ag-h"><span>🎥 New angle - ' + esc((cur.Ly && cur.Ly.L && cur.Ly.L.name) || origOf(c)) + '</span><button class="ghost" id="tlAgX" aria-label="Close the new angle dialog">✕</button></div>'
      + '<div class="ag-dim">' + (q.body ? "Re-shoots " + rng[0].toFixed(2) + " s + " + span + " s of the clip (" + n + " frames" + (rng[1] - rng[0] > n / FPS + 0.05 ? "; H3 does up to " + (MAX_FRAMES / FPS).toFixed(1) + " s - the rest stays as it was" : "") + "). The clip's sound stays."
        : esc(q.why)) + "</div>"
      + '<div class="ag-maps"><div><canvas id="tlAgTop" width="' + TOPW + '" height="' + TOPH + '" aria-label="The camera map from above - drag the camera"></canvas><div class="ag-cap">from above - drag the camera round the subject</div></div>'
      + '<div><canvas id="tlAgSide" width="' + SIDEW + '" height="' + SIDEH + '" aria-label="The camera map from the side - drag the camera up or down"></canvas><div class="ag-cap">from the side - drag it up or down</div>'
      + '<div class="ag-dim" style="margin-top:6px;line-height:1.5"><span class="ag-z z-checked">green ±45°</span> checked · <span class="ag-z z-trained">amber ±90°</span> trained · <span class="ag-z z-invented">red</span> invented · <span class="ag-z z-weak">hatched</span> weak</div></div></div>'
      + '<div class="ag-row"><label><input type="radio" name="tlAgMode" value="hold"' + (f.move === "hold" ? " checked" : "") + '> Hold a new angle</label>'
      + '<label><input type="radio" name="tlAgMode" value="move"' + (f.move === "move" ? " checked" : "") + '> Move the camera</label>'
      + (f.move === "move" ? '<label title="Which camera the sliders and the map move">editing <select id="tlAgEdit"><option value="start">start</option><option value="end">end</option></select></label>'
        + '<label>easing <select id="tlAgInterp">' + INTERPS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === f.interp ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></label>"
        + '<button class="ghost" id="tlAgPlay" title="Fly a ghost camera along the path">▶ Preview</button>' : "") + "</div>"
      + '<div class="ag-row ag-pre">' + PRESETS.map(function (p) { return '<button class="ghost" data-pre="' + p.id + '">' + esc(p.label) + "</button>"; }).join("") + '<button class="ghost" id="tlAgReset" title="Back to the source camera">⌖ Source</button></div>'
      + '<div class="ag-row">' + sliders() + "</div>"
      + '<div class="ag-row" id="tlAgBadge">' + badge(active(f)) + "</div>"
      + '<div class="ag-row"><input id="tlAgPrompt" placeholder="what the new camera sees that the clip never showed (optional): her back, the street behind him" value="' + esc(f.prompt) + '" style="flex:1;min-width:220px"></div>'
      + '<div class="ag-row"><label title="Fast = the DMD 8-step turbo LoRA (the card\'s own setup); Full = 20 steps without it">quality <select id="tlAgQ"><option value="fast">Fast (8 steps)</option><option value="full">Full (20 steps)</option></select></label>'
      + '<label title="The render\'s short side - the card shows 0.5 MP">size <select id="tlAgShort">' + SHORTS.map(function (v) { return '<option value="' + v + '"' + (v === f.short ? " selected" : "") + ">" + v + "</option>"; }).join("") + "</select></label>"
      + '<label title="-1 = a new one every time">seed <input type="number" id="tlAgSeed" min="-1" step="1" value="' + f.seed + '" style="width:70px"></label>'
      + '<label title="✨ Sharper: a second pass - the take upscaled in latent space, then 2 refine steps (16 GB mode\'s pass 2: the DMD + 2K refiner LoRAs). Off = one pass">✨ sharper <select id="tlAgSharp">' + SHARPS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === f.sharp ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></label></div>"
      + '<div class="ag-row"><span class="ag-dim">result</span><label title="The clip plays the new file - the range re-shot, the rest and its sound as they were; ↺ Original puts it back"><input type="radio" name="tlAgOut" value="clip"' + (f.out === "clip" ? " checked" : "") + '> ▣ in the clip</label>'
      + '<label title="Only the re-shot range, on a NEW layer above the clip at its time - the clip stays as it is (delete the layer to undo)"><input type="radio" name="tlAgOut" value="range"' + (f.out === "range" ? " checked" : "") + '> ⧉ a cut-away on a new layer</label></div>'
      + '<details' + (cur.adv ? " open" : "") + ' id="tlAgAdv"><summary class="ag-dim">⚙ lens, orbit centre, strength</summary><div class="ag-row">'
      + '<label title="The lens: 50 = normal, lower = telephoto, higher = wide; 0 = MoGe\'s own guess (runs about 10% short)">lens ° <input type="number" id="tlAgFov" min="0" max="120" step="1" value="' + f.hfov + '" style="width:54px"></label>'
      + '<label title="How far the subject is from the source camera, in metres - the camera orbits round that point (1.05 = the nearest subject in the middle; raise it for a wide shot)">subject m <input type="number" id="tlAgPiv" min="0.05" max="50" step="0.05" value="' + f.pivot_z + '" style="width:58px"></label>'
      + '<label title="The CrossView-Warp LoRA\'s strength - the card says 0.8 to 1.0">strength <input type="number" id="tlAgStr" min="0.3" max="1.5" step="0.05" value="' + f.strength + '" style="width:54px"></label></div></details>'
      + '<div class="ag-row">' + (run ? '<span>⏳ ' + esc(run.stage || "") + " " + S().pct(run.p) + '</span><button class="ghost" id="tlAgStop">■ Stop</button>'
        : '<button class="ghost" id="tlAgGo"' + (q.body ? "" : " disabled") + ">🎥 Make the new angle</button>")
      + (c.angle && c.angle.file && c.name === c.angle.file ? '<span class="ag-dim">✓ the clip plays its new angle</span><button class="ghost" id="tlAgOrig" title="The clip back on ' + esc(c.angle.of) + '">↺ Original</button>' : "") + "</div>"
      + (run ? '<div class="ag-bar"><i style="width:' + S().pct(run.p) + '"></i></div>' : "")
      + '<div class="ag-dim" id="tlAgMsg" aria-live="polite"></div>'
      + (c.angle && c.angle.warp ? '<div class="ag-dim">What H3 was given - the clip moved into the new camera (magenta = what the source camera never saw) - ▶ plays it:</div><video id="tlAgWarp" muted loop controls playsinline preload="metadata" src="/api/crossview/warp/' + encodeURIComponent(c.angle.warp) + '"></video>' : "");
    d.innerHTML = h;
    wire(d);
    redraw();
  }
  function keep(repaint) { cur.c.angleSet = Object.assign({}, cur.f); save(cur.c, false); if (repaint) paint(); else { redraw(); var b = $("tlAgBadge"); if (b) b.innerHTML = badge(active(cur.f)); } }
  function syncSliders() {
    var p = active(cur.f);
    [["tlAgAz", p.az], ["tlAgEl", p.el], ["tlAgDist", p.dist]].forEach(function (x) { if ($(x[0])) $(x[0]).value = x[1]; if ($(x[0] + "N")) $(x[0] + "N").value = x[1]; });
  }
  function wire(d) {
    var g = function (id) { return d.querySelector("#" + id); }, f = cur.f;
    d.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("keydown", function (e) { e.stopPropagation(); }); });
    g("tlAgX").addEventListener("click", close);
    d.querySelectorAll('input[name="tlAgMode"]').forEach(function (r) { r.addEventListener("change", function () {
      if (r.value === "move" && f.move !== "move") { f.start = Object.assign({}, SOURCE); f.end = Object.assign({}, f.pose); f.edit = "end"; }
      if (r.value === "hold" && f.move === "move") f.pose = Object.assign({}, f.end);
      f.move = r.value; keep(true);
    }); });
    if (g("tlAgEdit")) { g("tlAgEdit").value = f.edit; g("tlAgEdit").addEventListener("change", function () { f.edit = g("tlAgEdit").value; keep(true); }); }
    if (g("tlAgInterp")) g("tlAgInterp").addEventListener("change", function () { f.interp = g("tlAgInterp").value; keep(false); });
    if (g("tlAgPlay")) g("tlAgPlay").addEventListener("click", function () { play(); });
    d.querySelectorAll("[data-pre]").forEach(function (b) { b.addEventListener("click", function () { preset(b.getAttribute("data-pre")); }); });
    g("tlAgReset").addEventListener("click", function () { setActive(f, SOURCE); syncSliders(); keep(false); });
    [["tlAgAz", "az"], ["tlAgEl", "el"], ["tlAgDist", "dist"]].forEach(function (x) {
      [g(x[0]), g(x[0] + "N")].forEach(function (el) { el.addEventListener("input", function () { var o = {}; o[x[1]] = +el.value; setActive(f, clean({ pose: Object.assign({}, active(f), o) }).pose); syncSliders(); keep(false); }); });
    });
    var take = function () {
      Object.assign(f, clean(Object.assign({}, f, { prompt: g("tlAgPrompt").value, quality: g("tlAgQ").value, short: +g("tlAgShort").value, seed: g("tlAgSeed").value,
        hfov: g("tlAgFov").value, pivot_z: g("tlAgPiv").value, strength: g("tlAgStr").value, sharp: g("tlAgSharp").value,
        out: (d.querySelector('input[name="tlAgOut"]:checked') || {}).value })));
      keep(false);
    };
    g("tlAgQ").value = f.quality;
    ["tlAgPrompt", "tlAgQ", "tlAgShort", "tlAgSeed", "tlAgFov", "tlAgPiv", "tlAgStr", "tlAgSharp"].forEach(function (id) { g(id).addEventListener("change", take); });
    d.querySelectorAll('input[name="tlAgOut"]').forEach(function (r) { r.addEventListener("change", take); });
    g("tlAgAdv").addEventListener("toggle", function () { cur.adv = g("tlAgAdv").open; });
    if (g("tlAgGo")) g("tlAgGo").addEventListener("click", function () { take(); make(); });
    if (g("tlAgStop")) g("tlAgStop").addEventListener("click", function () { S().stop(cur.c, "angle"); });
    if (g("tlAgOrig")) g("tlAgOrig").addEventListener("click", original);
    dragOn(g("tlAgTop"), function (x, y) { var R = 78, cx = TOPW / 2, cy = TOPH / 2 - 10; var r = fromTop(x - cx, y - cy, R, active(f).el); setActive(f, clean({ pose: Object.assign({}, active(f), r) }).pose); });
    dragOn(g("tlAgSide"), function (x, y) { var cx = SIDEW / 2 + 20, cy = SIDEH / 2 + 3; setActive(f, fromSide(x - cx, y - cy)); });
  }
  function dragOn(cv, fn) {
    if (!cv) return;
    var at = function (e) { var r = cv.getBoundingClientRect(); fn((e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height); syncSliders(); keep(false); };
    cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); cur.dragging = true; at(e); });
    cv.addEventListener("pointermove", function (e) { if (cur && cur.dragging) at(e); });
    cv.addEventListener("pointerup", function () { if (cur) cur.dragging = false; });
  }
  function preset(id) {
    var p = PRESETS.filter(function (x) { return x.id === id; })[0]; if (!p || !cur) return;
    var f = cur.f;
    if (p.start) { f.move = "move"; f.start = Object.assign({}, p.start); f.end = Object.assign({}, p.end); f.edit = "end"; }
    else if (f.move === "move") { f.end = Object.assign({}, p.end); f.edit = "end"; }
    else f.pose = Object.assign({}, p.end);
    keep(true);
    if (f.move === "move") play();
    say("🎥 " + p.label.replace(/^\S+\s/, "") + (f.move === "move" ? " - the camera travels from start to end over the range" : " - the whole range from there"));
  }
  /** ▶ Preview: a ghost camera along the path, 2.4 s */
  function play() {
    if (!cur || cur.f.move !== "move") return;
    if (cur.anim) cancelAnimationFrame(cur.anim);
    var t0 = performance.now(), D = 2400;
    var step = function (now) {
      if (!cur) return;
      var t = Math.min(1, (now - t0) / D);
      redraw(poseAt(cur.f.start, cur.f.end, t, cur.f.interp));
      if (typeof root.H3TestEvent === "function" && t >= 1) root.H3TestEvent("angle_preview", cur.f.interp);
      cur.anim = t < 1 ? requestAnimationFrame(step) : 0;
      if (t >= 1) setTimeout(function () { redraw(); }, 350);
    };
    cur.anim = requestAnimationFrame(step);
  }
  function make() {
    if (!cur) return Promise.resolve(null);
    var c = cur.c, rng = S().range(c), q = request(c, cur.f, rng);
    if (!q.body) { say("🎥 " + q.why); return Promise.resolve(null); }
    var need = root.H3NeedInstall && H3NeedInstall.ensure
      ? H3NeedInstall.ensure("crossview", "🎥 New angle re-shoots the clip from another camera with Cseti's CrossView-Warp LoRA for MiniMax H3.", { ready: function (j) { return !!j.installed; } })
      : Promise.resolve(true);
    return Promise.resolve(need).then(function (ok) {
      if (!ok) return false;
      // ✨ Sharper: 16 GB mode's files asked for too - Cancel = one pass
      if (!q.body.sharp || !root.H3NeedInstall || !H3NeedInstall.ensure) return true;
      return Promise.resolve(H3NeedInstall.ensure("vram16", "✨ Sharper is a second pass: a latent upscale and two refine steps.", { ready: function (j) { return !!j.installed; } }))
        .then(function (yes) { if (!yes) { q.body.sharp = 0; say("🎥 one pass - ✨ sharper needs 16 GB mode's files (Settings ▸ Add-ons ▸ 16 GB mode)"); } return true; });
    }).then(function (ok) {
      if (ok === null) return null;
      if (!ok) { say("🎥 the new angle needs its add-on - Settings ▸ Add-ons ▸ 🎥 New angle"); return null; }
      say("🎥 measuring the depth, moving the camera, painting the new view…");
      var repaint = function () { if (cur && cur.c === c) paint(); try { C().paintProps(); } catch (e) { /* fine */ } };
      return S().run(c, "angle", "/api/crossview", q.body, repaint).then(function (res) {
        if (res.out === "range") {                          // ⧉ a cut-away on a new layer above the clip
          var nc = cutaway(c, res), L = nc && C().newLayer ? C().newLayer("video", nc, "🎥 " + (res.move === "move" ? "Camera move" : "New angle")) : null;
          if (typeof tlSave === "function") tlSave(); try { C().mark(); C().paintProps(); } catch (e) { /* fine */ }
          if (cur && cur.c === c) paint();
          say("🎥 the new angle is a cut-away on a new layer at " + (nc ? nc.start.toFixed(2) : "?") + " s (" + (res.size || "") + (res.cached ? ", made before" : ", seed " + res.seed) + ") - the clip is as it was"
            + (res.notes && res.notes.length ? " · " + res.notes.filter(function (x) { return /DMD|invented|weak|sharper/.test(x); }).join(" · ") : ""));
          if (typeof root.H3TestEvent === "function") root.H3TestEvent("angle_done", res.file);
          return res;
        }
        c.angle = { of: q.body.name, file: res.file, warp: res.warp || "", info: { frames: res.frames, from: res.from, to: res.to, seed: res.seed, size: res.size, cached: !!res.cached } };
        c.name = res.file;
        save(c, true);
        if (cur && cur.c === c) paint();
        say("🎥 new angle" + (res.cached ? " (made before)" : ": " + (res.size || "") + ", seed " + res.seed) + " - the clip plays it; ↺ Original puts the old one back"
          + (res.notes && res.notes.length ? " · " + res.notes.filter(function (x) { return /DMD|invented|weak|sharper/.test(x); }).join(" · ") : ""));
        if (typeof root.H3TestEvent === "function") root.H3TestEvent("angle_done", res.file);
        return res;
      }).catch(function (e) { if (cur && cur.c === c) paint(); say("🎥 " + e.message); return null; });
    });
  }
  function original() {
    var c = cur && cur.c; if (!c || !c.angle) return;
    c.name = c.angle.of; delete c.angle; save(c, true); paint();
    say("🎥 the clip plays its own file again (the new angle stays in the project)");
  }
  function isVid(s) { return !!(s && s.c && s.Ly && !s.c.adjust && !s.c.text && (s.Ly.kind === "v1" || (s.Ly.kind === "vl" && !s.c.m3d && !s.c.gen && !s.c.shape && !s.c.nul))); }
  function open(c, Ly) {
    if (!c) { try { var sel = C().selected && C().selected(); if (sel) { c = sel.c; Ly = sel.Ly; } } catch (e) { /* fine */ } }
    if (!c) { say("🎥 pick a video clip first (right-click it on the timeline picture, or select it)"); return null; }
    css();
    var d = $("tlAngleDlg");
    if (!d) { d = document.createElement("div"); d.id = "tlAngleDlg"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "New angle"); document.body.appendChild(d); }
    cur = { c: c, Ly: Ly, f: clean(c.angleSet), anim: 0, dragging: false, adv: false };
    paint();
    if (typeof root.H3TestEvent === "function") root.H3TestEvent("angle_open", origOf(c));
    return d;
  }
  function close() { if (cur && cur.anim) cancelAnimationFrame(cur.anim); cur = null; var d = $("tlAngleDlg"); if (d) d.remove(); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && cur && !cur.dragging && $("tlAngleDlg") && $("tlAngleDlg").contains(document.activeElement)) close(); });
  function state() { return cur ? { f: Object.assign({}, cur.f), clip: origOf(cur.c) } : null; }
  root.TlAngle = Object.assign({ open: open, close: close, make: make, play: play, preset: preset, isVid: isVid, state: state, redraw: redraw }, pure);

  /* the clip's Properties: 🎥 New angle… + ↺ Original */
  function propsReady() { try { return !!(C() && C().onProps && S() && typeof tl === "object" && tl); } catch (e) { return false; } }
  (function boot() {
    if (!propsReady()) { setTimeout(boot, 300); return; }
    C().onProps(function (Pn, c, s) {
      if (!Pn || !isVid(s)) return;
      var d = document.createElement("div"); d.className = "tlp-angle"; d.id = "tlpAngle";
      var run = S().busy(c, "angle"), on = c.angle && c.angle.file && c.name === c.angle.file;
      d.innerHTML = '<div class="tlp-t">🎥 New angle (H3 CrossView-Warp)</div><div class="tlp-row" style="flex-wrap:wrap">'
        + '<button class="ghost" id="tlpAgOpen" title="Re-shoot this clip from another camera position - orbit, crane, push in, or a camera move">🎥 New angle…</button>'
        + (run ? '<span class="tlp-none">⏳ ' + esc(run.stage || "") + " " + S().pct(run.p) + "</span>" : "")
        + (on ? '<span class="tlp-none">✓ new angle</span><button class="ghost" id="tlpAgOrig" title="The clip back on ' + esc(c.angle.of) + '">↺ Original</button>' : "") + "</div>";
      Pn.appendChild(d);
      d.querySelector("#tlpAgOpen").addEventListener("click", function () { open(c, s.Ly); });
      var o = d.querySelector("#tlpAgOrig");
      if (o) o.addEventListener("click", function () { c.name = c.angle.of; delete c.angle; save(c, true); if (cur && cur.c === c) paint(); say("🎥 the clip plays its own file again (the new angle stays in the project)"); });
    });
  })();
})(typeof window !== "undefined" ? window : globalThis);
