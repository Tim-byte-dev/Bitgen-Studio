/* bitGen Studio — ext/timelinedock/tlfluid.js (3.190.0): 🌊 FLUID FX - smoke, steam, fire, water, dust made from a few
 * keyframes you paint. window.TlFluid.
 *
 * Tim (verbatim): "please add these ... * The fluid-effects LoRA add-on." (Paint-a-Plate's fluid shot, made our own:
 * AInVFX's ainvfx-fluid IC-LoRA for LTX 2.5 through ComfyUI - scripts/fluid_make.py; the LoRA = Settings ▸ Add-ons ▸
 * 🌊 Fluid FX LoRA.)
 *
 *   🌊 Fluid FX… (the timeline picture's right-click menu)
 *     Kind          smoke plume, steam, heavy smoke, fire, explosion, water, dust, fog, clouds - fills the words and
 *                   says which flat colour to paint (light grey smoke, white steam, dark grey heavy smoke, orange +
 *                   yellow fire, light blue + white water)
 *     Keyframes     Start / Middle / End: a picture of the project's Images, or ✎ Paint - a black picture at the
 *                   size opens in the image editor: paint one flat blob per volume, Ctrl+S, it is picked. One is
 *                   enough; the model reads them at frame 0, the 8-frame grid point nearest the middle, the last.
 *     Size / length the model card's sizes (960x512 …) and 2 .. 5 s; seed (-1 random)
 *     ▶ Make        -> the project's video/fluid_<hash>.mp4, put on a NEW video layer at the playhead, set to
 *                   Screen (its black lets the shot through), scaled to cover the frame
 * Pure (Node: scripts/test-3190.js): KINDS, SIZES, LENGTHS, clean, request, coverScale.
 */
(function (root) {
  "use strict";
  var KINDS = [
    ["smoke plume", "light grey"], ["white steam", "white"], ["heavy dark smoke", "dark grey"], ["fire, flames", "orange + yellow"],
    ["explosion, fireball", "orange + yellow"], ["water splash", "light blue + white"], ["dust cloud", "light grey"],
    ["fog bank", "white"], ["clouds", "white"]];
  var SIZES = [[960, 512], [1024, 576], [576, 1024], [512, 512], [1920, 1088]];
  var LENGTHS = [[49, "2 s"], [73, "3 s"], [97, "4 s"], [121, "5 s"]];
  var ATS = ["start", "middle", "end"];
  function clean(f) {
    f = f || {};
    var k = Math.max(0, Math.min(KINDS.length - 1, Math.floor(+f.kind) || 0));
    var sz = SIZES.filter(function (s) { return s[0] === +f.width && s[1] === +f.height; })[0] || SIZES[0];
    var keys = {}; ATS.forEach(function (a) { keys[a] = String((f.keys || {})[a] || "").slice(0, 200); });
    return { kind: k, prompt: String(f.prompt == null ? KINDS[k][0] : f.prompt).slice(0, 400), width: sz[0], height: sz[1],
      frames: LENGTHS.map(function (l) { return l[0]; }).indexOf(+f.frames) >= 0 ? +f.frames : 121, keys: keys,
      seed: Number.isFinite(+f.seed) && +f.seed >= 0 ? Math.floor(+f.seed) : -1 };
  }
  /** the POST body for /api/scene/fluid - {body} or {why} */
  function request(f) {
    var keys = ATS.filter(function (a) { return f.keys[a]; }).map(function (a) { return { name: f.keys[a], at: a }; });
    if (!keys.length) return { why: "paint at least one keyframe (✎ Paint) or pick one" };
    return { body: { keys: keys, width: f.width, height: f.height, frames: f.frames, prompt: f.prompt, seed: f.seed } };
  }
  /** the scale that makes a w x h clip cover a W x H frame */
  function coverScale(w, h, W, H) { return Math.round(Math.max(W / Math.max(1, w), H / Math.max(1, h)) * 10000) / 10000; }
  var pure = { KINDS: KINDS, SIZES: SIZES, LENGTHS: LENGTHS, ATS: ATS, clean: clean, request: request, coverScale: coverScale };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ---------------- the page ---------------- */
  var KEY = "h3.tlfluid";
  var load = function () { try { return clean(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return clean({}); } };
  var store = function (f) { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch (e) { /* fine */ } };
  var RUN = null;
  function say(t) { try { root.TlCanvas.say(t); } catch (e) { /* fine */ } }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (x) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]; }); }
  function images() {
    return fetch("/api/passets").then(function (r) { return r.json(); }).then(function (j) { return (j.images || []).map(function (x) { return x.name; }).filter(function (n) { return /\.(png|jpe?g|webp)$/i.test(n); }); }).catch(function () { return []; });
  }
  function close() { var d = document.getElementById("tlFluidDlg"); if (d) d.remove(); }
  function paintKey(f, at) {
    var ed = root.imageEditorInstance && root.imageEditorInstance.E;
    if (!ed || !ed.openImage) { say("🌊 open the image editor (its docker) first"); return; }
    var cv = document.createElement("canvas"); cv.width = f.width; cv.height = f.height;
    var g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, f.width, f.height);
    var name = "fluidkey_" + at + "_" + Date.now().toString(36) + ".png";
    var im = new Image();
    im.onload = function () {
      ed.openImage(im, name);
      f.keys[at] = name; store(f); paint();
      say("🌊 paint the " + KINDS[f.kind][0] + " in flat " + KINDS[f.kind][1] + " on the black (one blob per volume; black = no fluid), then Ctrl+S - " + name + " is picked for " + at);
    };
    im.src = cv.toDataURL("image/png");
  }
  function make(f) {
    var q = request(f);
    if (!q.body) { say("🌊 " + q.why); return Promise.resolve(null); }
    var C = root.TlCanvas, S = root.TlScene, t0 = C && C.state ? +C.state.t || 0 : 0;
    RUN = { id: "", p: 0, stage: "starting" }; paint();
    return S.start("/api/scene/fluid", q.body).then(function (x) { RUN.id = x.id; return S.watch(x.id, function (s) { RUN.p = s.p; RUN.stage = s.stage; paint(); }); })
      .then(function (res) {
        RUN = null;
        var dur = +res.dur || f.frames / 24, st = C.state;
        var L = C.newLayer("video", { name: res.file, src: "video", start: t0, dur: dur, in: 0, out: dur, opacity: 1,
          tf: { x: 0, y: 0, scale: coverScale(res.width || f.width, res.height || f.height, st.W || f.width, st.H || f.height), rot: 0 } }, "🌊 Fluid");
        if (L) { L.blend = "screen"; if (typeof tlSave === "function") tlSave(); if (C.mark) C.mark(); if (C.paintProps) C.paintProps(); }
        say("🌊 " + res.file + " is on a new layer at " + t0.toFixed(2) + " s, set to Screen" + (res.cached ? " (made before)" : ", seed " + res.seed));
        paint();
        return res;
      }).catch(function (e) { RUN = null; paint(); say("🌊 " + e.message); return null; });
  }
  function paint() {
    var d = document.getElementById("tlFluidDlg"); if (!d) return;
    var f = load(), q = request(f);
    var h = '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="flex:1">🌊 Fluid FX (ainvfx-fluid · LTX 2.5)</b><button class="ghost" id="tlFlX" title="Close">✕</button></div>'
      + '<div class="tlp-row" style="flex-wrap:wrap;gap:6px"><select id="tlFlKind">' + KINDS.map(function (k, i) { return '<option value="' + i + '"' + (i === f.kind ? " selected" : "") + ">" + esc(k[0]) + "</option>"; }).join("") + "</select>"
      + '<span class="tlp-none">paint it in flat <b>' + esc(KINDS[f.kind][1]) + "</b> on black</span></div>"
      + '<div class="tlp-row"><input id="tlFlPrompt" style="flex:1;min-width:220px" value="' + esc(f.prompt) + '" title="What the fluid is and its light (after the model\'s trigger word)"></div>'
      + ATS.map(function (a) {
        return '<div class="tlp-row" style="gap:6px"><span style="width:52px">' + a + '</span><select id="tlFlKey_' + a + '" style="flex:1"><option value="">none</option>'
          + (f.keys[a] ? '<option value="' + esc(f.keys[a]) + '" selected>' + esc(f.keys[a]) + "</option>" : "") + '</select><button class="ghost" data-paint="' + a + '" title="A black picture at the size into the image editor">✎ Paint</button></div>';
      }).join("")
      + '<div class="tlp-row" style="flex-wrap:wrap;gap:6px"><label>size <select id="tlFlSize">' + SIZES.map(function (s) { return '<option value="' + s[0] + "x" + s[1] + '"' + (s[0] === f.width && s[1] === f.height ? " selected" : "") + ">" + s[0] + "×" + s[1] + "</option>"; }).join("") + "</select></label>"
      + '<label>length <select id="tlFlLen">' + LENGTHS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === f.frames ? " selected" : "") + ">" + l[1] + "</option>"; }).join("") + "</select></label>"
      + '<label title="-1 = a new one every time">seed <input type="number" id="tlFlSeed" min="-1" value="' + f.seed + '" style="width:80px"></label></div>'
      + '<div class="tlp-row" style="gap:6px">' + (RUN ? '<span class="tlp-none">⏳ ' + esc(RUN.stage || "") + " " + Math.round((RUN.p || 0) * 100) + '%</span><button class="ghost" id="tlFlStop">■ Stop</button>'
        : '<button class="ghost" id="tlFlGo"' + (q.body ? "" : ' disabled title="' + esc(q.why) + '"') + ">▶ Make</button>" + (q.body ? '<span class="tlp-none">a new layer at the playhead, Screen</span>' : '<span class="tlp-none">' + esc(q.why) + "</span>"))
      + "</div><div class=\"tlp-none\" style=\"margin-top:4px\">needs Settings ▸ Add-ons ▸ 🌊 Fluid FX LoRA and the LTX 2.5 models</div>";
    d.innerHTML = h;
    var g = function (id) { return d.querySelector("#" + id); };
    d.querySelectorAll("input").forEach(function (el) { el.addEventListener("keydown", function (e) { e.stopPropagation(); }); });
    images().then(function (ls) { ATS.forEach(function (a) { var sel = g("tlFlKey_" + a); if (!sel) return; ls.forEach(function (n) { if (n === f.keys[a]) return; var o = document.createElement("option"); o.value = n; o.textContent = n; sel.appendChild(o); }); }); });
    var keep = function (repaint) {
      var sz = g("tlFlSize").value.split("x"), keys = {};
      ATS.forEach(function (a) { keys[a] = g("tlFlKey_" + a).value; });
      var nf = clean({ kind: +g("tlFlKind").value, prompt: g("tlFlPrompt").value, width: +sz[0], height: +sz[1], frames: +g("tlFlLen").value, keys: keys, seed: +g("tlFlSeed").value });
      if (+g("tlFlKind").value !== f.kind && (!f.prompt || f.prompt === KINDS[f.kind][0])) nf.prompt = KINDS[nf.kind][0];
      store(nf); if (repaint) paint();
    };
    g("tlFlKind").addEventListener("change", function () { keep(true); });
    ["tlFlPrompt", "tlFlSize", "tlFlLen", "tlFlSeed"].concat(ATS.map(function (a) { return "tlFlKey_" + a; })).forEach(function (id) { g(id).addEventListener("change", function () { keep(id.indexOf("tlFlKey_") === 0); }); });
    d.querySelectorAll("[data-paint]").forEach(function (b) { b.addEventListener("click", function () { keep(false); paintKey(load(), b.getAttribute("data-paint")); }); });
    g("tlFlX").addEventListener("click", close);
    if (g("tlFlGo")) g("tlFlGo").addEventListener("click", function () { keep(false); make(load()); });
    if (g("tlFlStop")) g("tlFlStop").addEventListener("click", function () { if (RUN && RUN.id) root.TlScene.cancel(RUN.id); });
  }
  function open() {
    var d = document.getElementById("tlFluidDlg");
    if (!d) {
      d = document.createElement("div"); d.id = "tlFluidDlg"; d.setAttribute("role", "dialog");
      d.style.cssText = "position:fixed;right:18px;top:80px;z-index:2147482000;width:420px;max-width:92vw;padding:10px;background:var(--panel,#1c1a17);border:1px solid var(--line,#3a352d);border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.55);font-size:.8rem;color:var(--fg,#e8e2d6)";
      document.body.appendChild(d);
    }
    paint();
    return d;
  }
  root.TlFluid = Object.assign({ open: open, close: close, make: make, paintKey: paintKey }, pure);
})(typeof window !== "undefined" ? window : globalThis);
