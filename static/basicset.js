/* bitGen Studio — static/basicset.js (2.409.0): Basic Settings' OVERRIDE STYLE as one thing every video render sends.
 *
 * Tim: "if overide is checked in basic settings docker then all models including ltx2.3 and 2.5 use basic settings
 * including, cfg, steps, seed, model and loras, use prompt from prompt docker or prompt chat when video button is
 * pressed".
 *
 *   H3Basic.collect()  -> {override, steps, cfg, seed, model, loras} from Basic Settings (the video set)
 *   H3Basic.json()     -> the same as the `basic` form field (/api/generate, /api/ltx, the board's ▶)
 * The Model (override) box lists ComfyUI's models (GET /api/comfymodels - diffusion models, checkpoints, GGUF unets);
 * blank = the style's own. A line under the switch says what Override style is deciding right now.
 * The server side is lib/basicOverride.js (+ scripts/basic_apply.py for LTX's sigma schedule / guiders).
 */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function store() { try { return window.localStorage; } catch (e) { return null; } }
  var listed = false;

  function on() { var el = $("ovrStyle"); return el ? el.checked : true; }
  function loras() {
    if (window.H3OvrUse && !H3OvrUse.loras("video")) return [];   // 2.777.0: Use temporary LoRAs off
    try { return typeof tempLoras === "function" ? tempLoras("video") : []; } catch (e) { return []; }
  }
  function collect() {
    var st = $("steps"), cf = $("cfg"), sd = $("seed"), md = $("vidModel");
    return {
      override: on(),
      steps: st ? parseInt(st.value, 10) || 0 : 0,
      cfg: cf && cf.value !== "" ? parseFloat(cf.value) : null,
      seed: sd && sd.value !== "" ? parseInt(sd.value, 10) : -1,
      model: md && !(window.H3OvrUse && !H3OvrUse.model("video")) ? md.value.trim() : "",   // 2.777.0: Use model off = the style's own
      loras: on() ? loras() : [],
      text_encoder: $("vidTE") ? $("vidTE").value.trim() : "",   // 3.283.0
    };
  }
  function json() { return JSON.stringify(collect()); }

  function summary() {
    var el = $("ovrSummary"); if (!el) return;
    if (!on()) { el.textContent = "Off: each style's own settings."; return; }
    var b = collect();
    el.textContent = "Every video model (MiniMax H3, Wan, LTX 2.3 / 2.5): "
      + (b.steps ? b.steps + " steps" : "its own steps") + " · cfg " + (b.cfg != null ? b.cfg : "its own")
      + " · " + (b.seed >= 0 ? "seed " + b.seed : "random seed") + " · " + (b.model ? b.model.split("/").pop() : "the style's model")
      + (b.loras.length ? " · +" + b.loras.length + " LoRA(s)" : "") + (b.text_encoder ? " · text encoder " + b.text_encoder : "");
  }

  function fill(again) {
    if (listed && !again) return;
    listed = true;
    fetch("/api/comfymodels").then(function (r) { return r.json(); }).then(function (j) {
      var cats = j.categories || {}, names = [], pairs = [];
      (j.model_categories || ["checkpoints", "diffusers", "diffusion_models"]).concat(["unet", "unet_gguf"]).forEach(function (k) {
        // 2.622.0: a category is {files: [{name}]} (lib/comfyModels.js) - read as a plain list it threw, and the list stayed EMPTY
        var c = cats[k], L = Array.isArray(c) ? c.map(function (n) { return { name: n }; }) : ((c && c.files) || []);
        L.forEach(function (f) { var n = f && f.name; if (n && names.indexOf(n) < 0) { names.push(n); pairs.push({ cat: k, name: n, pod: f.pod, remote: f.remote, nopod: f.nopod }); } });
      });
      var dl = $("vidModelList"); if (!dl) return;
      // 2.788.0: the prompt docker's video style's family (static/famfilter.js) - its files, then the ones of no known family
      var shown = window.H3FamFilter && H3FamFilter.names ? H3FamFilter.names("video", pairs) : names.map(function (n) { return { name: n }; });
      // 2.797.0 (Tim: "show local/openrouter/runpod/all in the dropdowns then filter the model lists"): the place (static/basicplace.js)
      var BP = window.H3BasicPlace, byName = {}; pairs.forEach(function (p) { byName[p.name] = p; });
      if (BP) {
        var full = shown.map(function (x) { return Object.assign({}, byName[x.name] || {}, x); });
        var orN = window.H3OrMine && H3OrMine.state ? ((H3OrMine.state().mine || {}).video || []).length : 0;
        var n = BP.counts(full); n.openrouter += orN; n.all += orN;
        var ps = $("vidModelPlace"), pl = BP.get("video-model");
        if (ps) ps.innerHTML = BP.optionsHtml("video-model", pl, n);
        if (pl !== "all") shown = full.filter(function (x) { return BP.placeOf(x) === pl; });
      }
      dl.innerHTML = shown.map(function (x) { return '<option value="' + String(x.name).replace(/"/g, "&quot;") + '"' + (x.unknown ? ' label="family not known"' : "") + '></option>'; }).join("");
      if (window.H3OrMine && H3OrMine.paintAll) try { H3OrMine.paintAll(); } catch (e) { /* its own list */ }
      listed = names.length > 0;                  // nothing yet (ComfyUI not found) - the next focus asks again
    }).catch(function () { listed = false; });
  }

  function boot() {
    var md = $("vidModel");
    if (!md || !$("ovrStyle")) { setTimeout(boot, 200); return; }
    var te = $("vidTE");
    if (te) { try { var s0 = store(); if (s0 && s0.getItem("vidTE")) te.value = s0.getItem("vidTE"); } catch (e) { /* fine */ } te.addEventListener("focus", function () { fillTE(); }); te.addEventListener("keydown", function (e) { e.stopPropagation(); }); te.addEventListener("change", function () { try { var s1 = store(); if (s1) s1.setItem("vidTE", te.value.trim()); } catch (e) { /* fine */ } summary(); }); }
    var s = store();
    try { if (s && s.getItem("vidModel")) md.value = s.getItem("vidModel"); } catch (e) { /* fine */ }
    md.addEventListener("focus", fill);
    md.addEventListener("change", function () { try { if (s) s.setItem("vidModel", md.value.trim()); } catch (e) { /* fine */ } summary(); });
    md.addEventListener("keydown", function (e) { e.stopPropagation(); });
    ["ovrStyle", "steps", "cfg", "seed"].forEach(function (id) {
      var el = $(id); if (el) { el.addEventListener("input", summary); el.addEventListener("change", summary); }
    });
    var rows = $("tlvRows"); if (rows) rows.addEventListener("change", summary);
    setInterval(summary, 1500);              // the seed's 🎲 / ♻ and the LoRA rows change it from elsewhere
    summary();
  }
  /* 3.283.0 (Tim: "in basic settings docker show the list of comfy text encoders and llm's from the llm folder set in settings>llm"):
     the Text encoder box - ComfyUI's text_encoders / clip files, then the LLM folder's models (GET /api/llms) */
  var teListed = false;
  function fillTE(again) {
    if (teListed && !again) return; teListed = true;
    var dl = $("vidTEList"); if (!dl) return;
    var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); };
    Promise.all([
      fetch("/api/comfymodels").then(function (r) { return r.json(); }).catch(function () { return {}; }),
      fetch("/api/llms").then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (a) {
      var cats = (a[0] && a[0].categories) || {}, te = [];
      ["text_encoders", "clip"].forEach(function (k) { var c = cats[k], L = Array.isArray(c) ? c.map(function (n) { return { name: n }; }) : ((c && c.files) || []); L.forEach(function (f) { if (f && f.name && te.indexOf(f.name) < 0) te.push(f.name); }); });
      var llm = ((a[1] && a[1].files) || []).map(function (f) { return typeof f === "string" ? f : (f && (f.name || f.file)) || ""; }).filter(Boolean);
      dl.innerHTML = te.map(function (n) { return '<option value="' + esc(n) + '" label="ComfyUI text encoder"></option>'; }).join("")
        + llm.filter(function (n) { return te.indexOf(n) < 0; }).map(function (n) { return '<option value="' + esc(n) + '" label="LLM folder (Settings ▸ LLM)"></option>'; }).join("");
      dl.dataset.te = String(te.length); dl.dataset.llm = String(llm.length);
      teListed = te.length + llm.length > 0;
    });
  }
  function refill() { listed = false; fill(); }   // 2.788.0: the video style changed (static/famfilter.js)
  window.H3Basic = { collect: collect, json: json, summary: summary, on: on, refill: refill, fillTE: fillTE };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
