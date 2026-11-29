/* bitGen Studio — ext/timelinedock/tlfocus.js (3.37.0, EDITOR-GAP Round 2 item 5): 🎯 AI FOCUS and 🙂 FACE RETOUCH on a clip
 * (window.TlFocus). Tim: "ok lets do next" -> "AI focus / depth of field and face retouch on video".
 *
 *   In a video clip's ✨ Effects (ext/timelinedock/clipfx.js):
 *     🎯 focus     the depth model (Depth Anything V2 Small) keeps what you point at sharp and blurs the rest by how far it
 *                  is: blur (how much), sharp depth (how deep the sharp part is), ⌖ Pick the point (click the picture),
 *                  ◆ Rack here (a focus key at the position marker - the focus moves from key to key: rack focus), ✕ keys
 *     🙂 face      the faces found (YuNet) - their skin smoothed (edges kept), brightened, warmed; eyes, hair and the
 *                  background as they are
 *   The look is made ONCE per clip file and settings (lib/lookFx.js -> scripts/look_fx.py, the whole source, same times and
 *   sound); the line under it says how far it is, the busy pill shows while it is made. Once made the canvas plays it (url
 *   - canvas.js vidUrl) and ⚙ Compile plays it too. A part that is not installed asks first (the Download / Cancel box -
 *   H3NeedInstall look_depth / look_face, only that part). Pure (Node): keyOf(name, s), pickPoint(box, p), addKey(f, t, x, y).
 */
(function (root) {
  "use strict";
  var M = {};                                   // key -> {state, url, progress, error, need}
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function keyOf(name, s) { return name + "|" + JSON.stringify(s); }
  /** a click on the picture (comp coordinates) -> the point in the clip's own picture (0..1), or null when outside it */
  function pickPoint(b, p) {
    if (!b || !p || !(b.w > 0) || !(b.h > 0)) return null;
    var a = -(b.rot || 0) * Math.PI / 180, dx = p.x - b.cx, dy = p.y - b.cy;
    var lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    var x = lx / b.w + 0.5, y = ly / b.h + 0.5;
    return x < 0 || x > 1 || y < 0 || y > 1 ? null : { x: r3(x), y: r3(y) };
  }
  /** a rack-focus key at source second t (one key per moment: a key within 0.05 s is replaced) */
  function addKey(f, t, x, y) {
    var ks = (f.keys || []).filter(function (k) { return Math.abs(k.t - t) > 0.05; });
    ks.push({ t: r3(Math.max(0, t)), x: r3(x), y: r3(y) });
    ks.sort(function (a, b) { return a.t - b.t; });
    f.keys = ks.slice(-32);
    return f;
  }
  var pure = { keyOf: keyOf, pickPoint: pickPoint, addKey: addKey };
  if (typeof document === "undefined") { if (typeof module !== "undefined") module.exports = pure; return; }

  function $(id) { return document.getElementById(id); }
  function FX() { return root.H3ClipFx || root.ClipFx || null; }
  function settings(c) {
    var v = c && c.fx && c.fx.vfx; if (!v || !c.name || c.text) return null;
    var F = FX(), f = F && F.normFocus ? F.normFocus(v.focus) : v.focus || null, r = F && F.normRetouch ? F.normRetouch(v.retouch) : v.retouch || null;
    if (!f && !r) return null;
    var o = {}; if (f) o.focus = f; if (r) o.retouch = r;
    return o;
  }
  var pill = { tok: 0 };
  function busy(on, words) {
    var B = root.H3Busy && H3Busy.begin ? H3Busy : null; if (!B) return;
    if (on && !pill.tok) pill.tok = B.begin(words, { now: true });
    else if (on) B.update(pill.tok, words);
    else if (pill.tok) { B.end(pill.tok, on === false ? true : null); pill.tok = 0; }
  }
  function ask(c, s, key, fromUser) {
    var r = M[key] = M[key] || { state: "working", url: "", progress: 0, error: "" };
    return fetch("/api/clipfx/look", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: c.name, focus: s.focus, retouch: s.retouch, retry: !!fromUser }) })
      .then(function (x) { return x.json(); }).then(function (j) {
        if (!j.ok) { r.state = "failed"; r.error = j.error || "failed"; paint(); return r; }
        var was = r.state;
        r.state = j.state; r.url = j.url; r.progress = j.progress || 0; r.error = j.error || ""; r.need = j.need || null;
        if (r.state === "missing" && fromUser && root.H3NeedInstall && r.need) {
          // THE RULE (3.32.0): only the part this clip needs, only when it is missing - then make the look
          var parts = r.need.items.map(function (i) { return "look_" + i; });
          return parts.reduce(function (p, part) { return p.then(function (ok) { return ok && H3NeedInstall.ensure(part, part === "look_depth"
            ? "🎯 Focus finds how far everything in the picture is with a depth model (Depth Anything V2 Small), so what you point at stays sharp."
            : "🙂 Face retouch finds the faces with OpenCV's face detector (YuNet), so only their skin is smoothed."); }); }, Promise.resolve(true))
            .then(function (ok) { if (ok) return ask(c, s, key, false); r.error = "not installed - the clip plays as shot"; paint(); return r; });
        }
        if (r.state === "working" || r.state === "queued") {
          busy(true, "Making the 🎯 focus / 🙂 retouch look" + (r.progress ? " " + Math.round(r.progress * 100) + " %" : ""));
          setTimeout(function () { ask(c, s, key, false); }, 1500);
        } else busy(r.state === "ready" ? false : null);
        if (r.state !== was || r.state === "working") { paint(); if (r.state === "ready" && root.TlCanvas) TlCanvas.mark(); }
        return r;
      }).catch(function (e) { r.state = "failed"; r.error = e.message || String(e); busy(null); paint(); return r; });
  }
  /** the look file's URL for this clip once it is made (else null - asked for once; the install box only from the panel) */
  function url(c) {
    var s = settings(c); if (!s) return null;
    var key = keyOf(c.name, s), r = M[key];
    if (!r) { ask(c, s, key, false); return null; }
    return r.state === "ready" ? r.url : null;
  }
  function state(c) { var s = settings(c); if (!s) return null; var r = M[keyOf(c.name, s)]; return r ? r : { state: "working", progress: 0 }; }
  var cur = null;
  function paint() {
    var el = $("tlkState"); if (!el || !cur) return;
    var s = state(cur);
    el.textContent = !s ? "" : s.state === "ready" ? "✓ made - the canvas and ⚙ Compile play it"
      : s.state === "missing" ? "⬇ not installed: its " + ((s.need && s.need.items) || []).join(" + ") + " part - change a setting to download it (the clip plays as shot)"
      : s.state === "failed" ? "✗ " + (s.error || "failed") + " - the clip plays as shot"
      : s.state === "queued" ? "⏳ waiting for another clip's look…" : "⏳ making it… " + Math.round((s.progress || 0) * 100) + " %";
    var k = $("tlkKeys"), f = cur.fx && cur.fx.vfx && cur.fx.vfx.focus;
    if (k) k.textContent = f && f.keys && f.keys.length ? f.keys.length + " key" + (f.keys.length > 1 ? "s" : "") + ": " + f.keys.map(function (x) { return x.t.toFixed(1) + "s"; }).join(" → ") : "";
  }
  /** a clip on V1 or a video layer (a picture / text clip has no look) */
  function isVideo(c) {
    if (typeof tl === "undefined" || !c) return false;
    return (tl.video || []).indexOf(c) >= 0 || (tl.vlayers || []).some(function (L) { return (L.clips || []).indexOf(c) >= 0; });
  }
  function html(c, v) {
    if (!isVideo(c)) return "";
    var f = (v && v.focus) || null, r = (v && v.retouch) || null;
    var rng = function (id, lo, hi, val, on, tip) { return '<input type="range" id="' + id + '" min="' + lo + '" max="' + hi + '" step="1" value="' + val + '" style="width:60px"' + (on ? "" : " disabled") + ' title="' + tip + '">'; };
    return '<div class="tlp-row"><label title="AI focus: a depth model keeps what you point at sharp and blurs the rest by how far it is (made once - the canvas and ⚙ Compile play it)"><input type="checkbox" id="tlkFocus"' + (f ? " checked" : "") + "> 🎯 focus</label>"
      + '<label>blur ' + rng("tlkAmt", 0, 100, f ? f.amount : 60, f, "How much the out-of-focus parts are blurred") + "</label>"
      + '<label>sharp depth ' + rng("tlkZone", 0, 100, f ? f.zone : 20, f, "How deep the sharp part is - more keeps more of the picture sharp") + "</label></div>"
      + '<div class="tlp-row"><button type="button" class="ghost" id="tlkPick"' + (f ? "" : " disabled") + ' title="Then click the picture where it should be sharp">⌖ Pick the point</button>'
      + '<button type="button" class="ghost" id="tlkKey"' + (f ? "" : " disabled") + ' title="Rack focus: a focus key here (the position marker) at the point - the focus moves from key to key">◆ Rack here</button>'
      + '<button type="button" class="ghost" id="tlkNoKeys"' + (f && f.keys ? "" : " disabled") + ' title="No rack focus keys">✕</button><span class="fx-dim" id="tlkKeys" style="font-size:.66rem"></span></div>'
      + '<div class="tlp-row"><label title="Faces found and their skin smoothed (edges kept), lifted and warmed - eyes, hair and background stay"><input type="checkbox" id="tlkFace"' + (r ? " checked" : "") + "> 🙂 face retouch</label>"
      + '<label>smooth ' + rng("tlkSmooth", 0, 100, r ? r.smooth : 50, r, "How much the skin is smoothed") + "</label>"
      + '<label>bright ' + rng("tlkBright", 0, 100, r ? r.bright : 0, r, "Lift the face's light") + "</label>"
      + '<label>warm ' + rng("tlkWarm", -50, 50, r ? r.warm : 0, r, "Warmer (right) or cooler (left) skin") + "</label></div>"
      + '<div class="tlp-row"><span class="fx-dim" id="tlkState" style="font-size:.66rem"></span></div>';
  }
  function srcTime(c) {
    var S = root.TlCanvas && TlCanvas.state, t = S ? S.t : 0;
    try { if (TlCanvas.srcAt) { var q = TlCanvas.srcAt(c, t); if (q != null && isFinite(q)) return q; } } catch (e) { /* the plain mapping */ }
    return Math.max(0, t - (+c.start || 0) + (+c.in || 0));
  }
  function kindOf(c) { return typeof tl !== "undefined" && (tl.video || []).indexOf(c) >= 0 ? "v1" : "vl"; }
  function wire(c, vx, commit) {
    if (!$("tlkFocus")) return;
    cur = c;
    var go = function (fromUser) { commit(false); paint(); var s = settings(c); if (s) ask(c, s, keyOf(c.name, s), fromUser); };
    var put = function () {
      var v = vx();
      if ($("tlkFocus").checked) { var f0 = v.focus || { x: 0.5, y: 0.5 }; v.focus = Object.assign({}, f0, { amount: +$("tlkAmt").value, zone: +$("tlkZone").value }); }
      else delete v.focus;
      if ($("tlkFace").checked) v.retouch = { smooth: +$("tlkSmooth").value, bright: +$("tlkBright").value, warm: +$("tlkWarm").value };
      else delete v.retouch;
      ["tlkAmt", "tlkZone", "tlkPick", "tlkKey"].forEach(function (id) { $(id).disabled = !$("tlkFocus").checked; });
      $("tlkNoKeys").disabled = !(v.focus && v.focus.keys && v.focus.keys.length);
      ["tlkSmooth", "tlkBright", "tlkWarm"].forEach(function (id) { $(id).disabled = !$("tlkFace").checked; });
    };
    ["tlkFocus", "tlkAmt", "tlkZone", "tlkFace", "tlkSmooth", "tlkBright", "tlkWarm"].forEach(function (id) { $(id).addEventListener("change", function () { put(); go(true); }); });
    $("tlkNoKeys").addEventListener("click", function () { var v = vx(); if (v.focus) delete v.focus.keys; put(); go(true); });
    $("tlkKey").addEventListener("click", function () { var v = vx(); if (!v.focus) return; addKey(v.focus, srcTime(c), v.focus.x, v.focus.y); put(); go(true); });
    $("tlkPick").addEventListener("click", function () {
      var el = root.TlCanvas && TlCanvas.el; if (!el) return;
      $("tlkState").textContent = "⌖ click the picture where it should be sharp (Esc: no)";
      // on the whole page, kept to the picture's rectangle: a hint or overlay drawn over the canvas never eats the click
      var done = function () { document.removeEventListener("pointerdown", on, true); window.removeEventListener("keydown", esc, true); el.style.cursor = ""; };
      var esc = function (e) { if (e.key === "Escape") { done(); paint(); } };
      var on = function (e) {
        var rc = el.getBoundingClientRect();
        if (e.clientX < rc.left || e.clientX > rc.right || e.clientY < rc.top || e.clientY > rc.bottom) return;   // elsewhere: not a pick
        e.preventDefault(); e.stopPropagation(); done();
        var b = null; try { b = TlCanvas.box(c, kindOf(c), TlCanvas.state.t); } catch (x) { b = null; }
        var p = pickPoint(b, TlCanvas.toComp(e));
        if (!p) { $("tlkState").textContent = "⌖ that is outside this clip - pick again"; return; }
        var v = vx(); if (!v.focus) return;
        v.focus.x = p.x; v.focus.y = p.y;
        if (v.focus.keys && v.focus.keys.length) addKey(v.focus, srcTime(c), p.x, p.y);   // racking: the point goes in as a key here
        put(); go(true);
      };
      el.style.cursor = "crosshair";
      document.addEventListener("pointerdown", on, true);
      window.addEventListener("keydown", esc, true);
    });
    paint();
    var s = settings(c); if (s) { var r = M[keyOf(c.name, s)]; if (!r) ask(c, s, keyOf(c.name, s), false); }
  }
  root.TlFocus = Object.assign({ isVideo: isVideo, url: url, state: state, html: html, wire: wire, paint: paint, settings: settings, _M: M }, pure);
})(typeof window !== "undefined" ? window : globalThis);
