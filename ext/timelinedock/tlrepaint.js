/* bitGen Studio — ext/timelinedock/tlrepaint.js (3.190.0): 🎨 REPAINT THROUGH THE SHOT. window.TlRepaint.
 *
 * Tim (verbatim): "please add these * Paint or relight carried through a clip: the swap dialog's LTX Ripple engine
 * already does this for one segment. A timeline button for it would be the next step. * The fluid-effects LoRA add-on."
 *
 *   🎨 Repaint through the shot (a video clip's Properties - V1 or a video layer; the timeline's right-click menu)
 *     ✎ Paint frame 1  the clip's FIRST frame (its in point) into the image editor - paint it, relight it, recolour a
 *                      car, an AI edit - Ctrl+S puts it into the project's Images; then pick it as Frame 1
 *     Where            the whole frame · 🧍 only the cut-out (tlcutout.js - the change stays on the object; grow /
 *                      feather the soft join)
 *     What changed     a few words (optional) after LTX Ripple's own sentence; size (short side 544 / 704 / 768), seed
 *                      (-1 random), strength (the Ripple LoRA, 1.35)
 *     ▶ Carry through  LTX Ripple (Tim's workflow, scripts/plate_carry.py) through ComfyUI, 5 s at a time, each chunk
 *                      starting on the last repainted frame -> <clip>_paint<hash>.mp4 beside the clip (the whole clip,
 *                      its sound) - the clip plays it; ↺ Original puts it back. The LoRA: Settings ▸ Add-ons ▸
 *                      🎨 Repaint LoRA (LTX Ripple).
 * Pure (Node: scripts/test-3190.js): DEF, clean, request.
 */
(function (root) {
  "use strict";
  var SHORTS = [544, 704, 768];
  var DEF = { frame1: "", where: "frame", prompt: "", short: 544, seed: -1, strength: 1.35, grow: 4, feather: 6 };
  function clean(f) {
    f = f || {};
    var n = function (v, d, lo, hi) { var x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    return { frame1: String(f.frame1 || "").slice(0, 200), where: f.where === "cut" ? "cut" : "frame", prompt: String(f.prompt == null ? "" : f.prompt).slice(0, 400),
      short: SHORTS.indexOf(+f.short) >= 0 ? +f.short : 544, seed: Number.isFinite(+f.seed) && +f.seed >= 0 ? Math.floor(+f.seed) : -1,
      strength: n(f.strength, 1.35, 0.5, 2), grow: n(f.grow, 4, 0, 200), feather: n(f.feather, 6, 0, 100) };
  }
  /** the clip's own file (not a repaint of it, not 🩹 Remove's result shown in its place) */
  function origOf(c) { return c.repaint && c.repaint.of && c.name === c.repaint.file ? c.repaint.of : c.name; }
  /** the POST body for /api/scene/repaint - {body} or {why} */
  function request(c, f, rng) {
    if (!f.frame1) return { why: "✎ paint frame 1 first (the clip's first frame), save it, pick it" };
    var hole = null;
    if (f.where === "cut") {
      if (!c.cut || !c.cut.file) return { why: "🧍 cut out the object first (or pick the whole frame)" };
      hole = { name: c.cut.file, kind: "alpha", t0: +c.cut.from || 0 };
    }
    return { body: { name: origOf(c), src: c.src, from: rng[0], to: rng[1], frame1: f.frame1, where: f.where, hole: hole, grow: f.grow, feather: f.feather,
      ltx: { prompt: f.prompt, short: f.short, seed: f.seed, strength: f.strength } } };
  }
  var pure = { DEF: DEF, SHORTS: SHORTS, clean: clean, request: request, origOf: origOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ---------------- the page ---------------- */
  root.TlRepaint = Object.assign({ ready: false }, pure);
  function ready() { try { return !!(window.TlCanvas && TlCanvas.onProps && TlCanvas.srcAt && window.TlScene && typeof tl === "object" && tl); } catch (e) { return false; } }
  function boot() { if (ready()) install(); else setTimeout(boot, 300); }
  boot();
  function install() {
    if (root.TlRepaint.ready) return;
    var C = window.TlCanvas, S = window.TlScene;
    function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (x) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]; }); }
    function say(t) { try { C.say(t); } catch (e) { /* fine */ } }
    var isVid = function (s) { return !!(s && s.c && !s.c.adjust && (s.Ly.kind === "v1" || (s.Ly.kind === "vl" && !s.c.m3d && !s.c.gen && !s.c.shape && !s.c.nul))); };
    function save(c, repaint) { delete c.bakeSig; delete c.vbakeSig; if (typeof tlSave === "function") tlSave(); C.mark(); if (repaint) C.paintProps(); }
    var IMGS = null, IMGAT = 0;
    function images(force) {
      if (IMGS && !force && Date.now() - IMGAT < 15000) return Promise.resolve(IMGS);
      return fetch("/api/passets").then(function (r) { return r.json(); }).then(function (j) { IMGS = (j.images || []).map(function (x) { return x.name; }).filter(function (n) { return /\.(png|jpe?g|webp)$/i.test(n); }); IMGAT = Date.now(); return IMGS; }).catch(function () { return []; });
    }
    function go(s) {
      var c = s.c, f = clean(c.repaintSet), rng = S.range(c), q = request(c, f, rng);
      if (!q.body) { say("🎨 " + q.why); return Promise.resolve(null); }
      say("🎨 carrying frame 1 through " + (s.Ly.L.name || c.name) + "…");
      return S.run(c, "paint", "/api/scene/repaint", q.body, function () { C.paintProps(); })
        .then(function (res) {
          c.repaint = { of: q.body.name, file: res.file, info: { chunks: res.chunks, seed: res.seed, cached: !!res.cached } };
          c.name = res.file;
          save(c, true);
          say("🎨 repainted" + (res.cached ? " (made before)" : ": " + res.chunks + " chunk(s) at " + res.size + ", seed " + res.seed) + " - ↺ Original puts it back");
          return res;
        }).catch(function (e) { C.paintProps(); say("🎨 " + e.message); return null; });
    }
    /** ✎ the clip's first frame (its in point) into the image editor */
    function paintFirst(s) {
      var c = s.c, ed = window.imageEditorInstance && window.imageEditorInstance.E;
      if (!ed || !ed.openImage) { say("🎨 open the image editor (its docker) first"); return; }
      var t = S.range(c)[0], file = origOf(c);
      var o = document.createElement("video"); o.muted = true; o.crossOrigin = "anonymous"; o.preload = "auto";
      o.src = c.src === "video" ? "/passets/video/" + encodeURIComponent(file) : "/outputs/" + encodeURIComponent(file) + (c.src === "final" ? "?where=final" : "");
      var name = "paint1_" + String(file).replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_").slice(0, 30) + "_" + t.toFixed(2) + ".png";
      o.addEventListener("loadeddata", function () { o.currentTime = t; }, { once: true });
      o.addEventListener("seeked", function () {
        var cv = document.createElement("canvas"); cv.width = o.videoWidth; cv.height = o.videoHeight; cv.getContext("2d").drawImage(o, 0, 0);
        var im = new Image();
        im.onload = function () {
          ed.openImage(im, name);
          var set = clean(c.repaintSet); set.frame1 = name; c.repaintSet = set; save(c, true);
          say("🎨 the clip's first frame is in the image editor - paint it, relight it, recolour it; Ctrl+S saves " + name + " (picked as frame 1)");
        };
        im.src = cv.toDataURL("image/png");
      }, { once: true });
      o.addEventListener("error", function () { say("🎨 the clip's video could not be read"); }, { once: true });
    }

    C.onProps(function (Pn, c, s) {
      if (!Pn || !isVid(s)) return;
      var f = clean(c.repaintSet), run = S.busy(c, "paint"), d = document.createElement("div"); d.className = "tlp-repaint"; d.id = "tlpRepaint";
      var rng = S.range(c), q = request(c, f, rng);
      var h = '<div class="tlp-t">🎨 Repaint through the shot (LTX Ripple)</div><div class="tlp-row" style="flex-wrap:wrap">'
        + '<button class="ghost" id="tlpRpPaint" title="The clip\'s first frame into the image editor - paint or relight it, Ctrl+S">✎ Paint frame 1</button>'
        + '<label title="The painted / relit first frame (the project\'s Images)">frame 1 <select id="tlpRpF1"><option value="">none</option>' + (f.frame1 ? '<option value="' + esc(f.frame1) + '" selected>' + esc(f.frame1) + "</option>" : "") + "</select></label>"
        + '<select id="tlpRpWhere" title="Where the change goes"><option value="frame">the whole frame</option><option value="cut">🧍 only the cut-out</option></select></div>'
        + '<div class="tlp-row" style="flex-wrap:wrap"><input id="tlpRpPrompt" placeholder="what changed (optional): warm sunset light, a red car" value="' + esc(f.prompt) + '" style="flex:1;min-width:160px">'
        + '<label title="The render\'s short side">size <select id="tlpRpShort">' + SHORTS.map(function (v) { return '<option value="' + v + '"' + (v === f.short ? " selected" : "") + ">" + v + "</option>"; }).join("") + "</select></label>"
        + '<label title="-1 = a new one every time">seed <input type="number" id="tlpRpSeed" min="-1" step="1" value="' + f.seed + '" style="width:70px"></label>'
        + '<label title="How strongly the Ripple LoRA carries the edit (1.35 = its own)">strength <input type="number" id="tlpRpStr" min="0.5" max="2" step="0.05" value="' + f.strength + '" style="width:54px"></label>'
        + (f.where === "cut" ? '<label>grow <input type="number" id="tlpRpGrow" min="0" max="200" value="' + f.grow + '" style="width:44px"></label><label>feather <input type="number" id="tlpRpFe" min="0" max="100" value="' + f.feather + '" style="width:44px"></label>' : "")
        + '</div><div class="tlp-row" style="flex-wrap:wrap">' + (run ? '<span class="tlp-none">⏳ ' + esc(run.stage || "") + " " + S.pct(run.p) + '</span><button class="ghost" id="tlpRpStop">■ Stop</button>'
          : '<button class="ghost" id="tlpRpGo"' + (q.body ? "" : ' title="' + esc(q.why) + '"') + ">▶ Carry through</button>" + (q.body ? "" : '<span class="tlp-none">' + esc(q.why) + "</span>"));
      if (c.repaint && c.repaint.of && c.repaint.file && c.name === c.repaint.file) h += '<span class="tlp-none">✓ repainted</span><button class="ghost" id="tlpRpOrig" title="The clip back on ' + esc(c.repaint.of) + '">↺ Original</button>';
      h += "</div>";
      d.innerHTML = h; Pn.appendChild(d);
      var g = function (id) { return d.querySelector("#" + id); };
      d.querySelectorAll("input").forEach(function (el) { el.addEventListener("keydown", function (e) { e.stopPropagation(); }); });
      g("tlpRpWhere").value = f.where;
      images().then(function (ls) { var sel = g("tlpRpF1"); if (!sel) return; ls.forEach(function (n) { if (n === f.frame1) return; var o = document.createElement("option"); o.value = n; o.textContent = n; sel.appendChild(o); }); });
      var keep = function () {
        c.repaintSet = clean({ frame1: g("tlpRpF1").value, where: g("tlpRpWhere").value, prompt: g("tlpRpPrompt").value, short: +g("tlpRpShort").value,
          seed: +g("tlpRpSeed").value, strength: +g("tlpRpStr").value, grow: g("tlpRpGrow") ? +g("tlpRpGrow").value : f.grow, feather: g("tlpRpFe") ? +g("tlpRpFe").value : f.feather });
        save(c, false);
      };
      ["tlpRpF1", "tlpRpWhere", "tlpRpPrompt", "tlpRpShort", "tlpRpSeed", "tlpRpStr", "tlpRpGrow", "tlpRpFe"].forEach(function (id) { if (g(id)) g(id).addEventListener("change", function () { keep(); if (id === "tlpRpWhere" || id === "tlpRpF1") C.paintProps(); }); });
      g("tlpRpF1").addEventListener("focus", function () { images(true); });
      if (g("tlpRpPaint")) g("tlpRpPaint").addEventListener("click", function () { paintFirst(s); });
      if (g("tlpRpGo")) g("tlpRpGo").addEventListener("click", function () { go(s); });
      if (g("tlpRpStop")) g("tlpRpStop").addEventListener("click", function () { S.stop(c, "paint"); });
      if (g("tlpRpOrig")) g("tlpRpOrig").addEventListener("click", function () { c.name = c.repaint.of; delete c.repaint; save(c, true); say("🎨 the clip plays its own file again (the repainted one stays in the project)"); });
    });
    /** the right-click menu's item: the clip's Properties scrolled to the panel */
    function focus() { var el = document.getElementById("tlpRepaint"); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); else say("🎨 select a video clip: its Properties has 🎨 Repaint through the shot"); }
    Object.assign(root.TlRepaint, { ready: true, go: go, paintFirst: paintFirst, focus: focus });
  }
})(typeof window !== "undefined" ? window : globalThis);
