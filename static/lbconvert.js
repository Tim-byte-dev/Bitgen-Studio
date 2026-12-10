/* bitGen Studio — static/lbconvert.js (3.288.0): 📘 CONVERT THE PREVIEWED VIDEO FOR FACEBOOK (H3LbConvert).
 *
 * Tim (verbatim): "can you add a video converter to video preview dialog to convert a video to a facebook format - Container: .mp4,
 * Video Codec: H.264, Audio Codec: AAC (Stereo, 128 kbps or higher), Frame Rate: 30 fps (or 60 fps max)".
 * While the preview dialog (#lb) shows a video, its video tools (static/lbtools.js) get 📘 Facebook MP4: a small panel in the dialog -
 * Frame rate (30 / 60 / its own, at most 60), Audio (AAC stereo 128 / 160 / 192 kbps), Quality (high / standard / smaller file) and
 * ⇩ Convert: ffmpeg on this computer (lib/videoConvert.js - H.264 High, AAC, .mp4 with its index at the front), next to the video as
 * <name>_facebook.mp4; the busy pill shows how far it is; when done ▶ shows the new file and the Gallery is refreshed.
 * 3.305.0 (Tim): the result is also copied where 💾 Save puts things - the last Save-as folder (static/saveas.js SaveAs.save; none
 * yet = Save as… once); the panel says which folder.
 * Pure (Node: scripts/test-3288.js): OPTS. */
(function (root) {
  "use strict";
  var OPTS = { fps: [["30", "30 fps (Facebook's)"], ["60", "60 fps (the most it takes)"], ["keep", "its own rate (at most 60)"]], audio: [["128", "128 kbps"], ["160", "160 kbps"], ["192", "192 kbps"]],
    quality: [["high", "High (bigger file)"], ["standard", "Standard"], ["small", "Smaller file"]] };
  if (typeof module !== "undefined" && module.exports) { module.exports = { OPTS: OPTS }; return; }
  var doc = root.document, $ = function (id) { return doc.getElementById(id); }, LS = "h3.lbconv.";
  var get = function (k, d) { try { var v = root.localStorage.getItem(LS + k); return v == null ? d : v; } catch (e) { return d; } }, put = function (k, v) { try { root.localStorage.setItem(LS + k, v); } catch (e) { /* fine */ } };
  function cur() { try { return lb && lb.items && lb.items[lb.i]; } catch (e) { return null; } }   // eslint-disable-line no-undef
  function showing() { var it = cur(), d = $("lb"); return !!(d && d.open && it && it.kind === "video"); }
  var running = null;
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  /** 3.305.0: the panel says where the result goes - 💾 Save's folder (the last Save-as folder) */
  function whereLine() {
    var w = $("lbConvWhere"), SA = root.SaveAs; if (!w) return;
    if (!SA || !SA.last) { w.textContent = ""; return; }
    SA.last().then(function (l) { w.textContent = l && l.exists && l.dir ? "saves to " + l.dir + " (💾 Save's folder - Shift-click 💾 Save to pick another)" : "saves to the folder you pick (asked once - then 💾 Save uses it too)"; });
  }
  function sel(id, list, v) { return '<select id="' + id + '">' + list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>"; }
  function panel() {
    var p = $("lbConvPanel"); if (p) return p;
    p = doc.createElement("div"); p.id = "lbConvPanel"; p.hidden = true;
    p.style.cssText = "position:fixed;right:24px;top:64px;z-index:5;background:var(--panel,#1d1d20);border:1px solid var(--line,#444);border-radius:8px;padding:10px 12px;min-width:300px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:13px";
    p.innerHTML = '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="flex:1">📘 Convert for Facebook</b><button class="ghost" type="button" id="lbConvX" title="Close">✕</button></div>'
      + '<div style="color:var(--dim,#999);margin-bottom:8px">.mp4 · H.264 video · AAC stereo audio - saved next to the video as <i>name</i>_facebook.mp4</div>'
      + '<div style="display:grid;grid-template-columns:auto 1fr;gap:6px 8px;align-items:center"><span>Frame rate</span>' + sel("lbConvFps", OPTS.fps, get("fps", "30"))
      + "<span>Audio</span>" + sel("lbConvAudio", OPTS.audio, get("audio", "128")) + "<span>Quality</span>" + sel("lbConvQ", OPTS.quality, get("quality", "standard")) + "</div>"
      + '<div style="display:flex;gap:6px;align-items:center;margin-top:10px"><button type="button" id="lbConvGo">⇩ Convert</button><span id="lbConvSay" style="color:var(--dim,#999);flex:1"></span></div><div id="lbConvWhere" style="color:var(--dim,#999);font-size:.72rem;margin-top:4px;word-break:break-all"></div>';
    var d = $("lb"); (d || doc.body).appendChild(p);
    $("lbConvX").onclick = function () { p.hidden = true; };
    ["lbConvFps", "lbConvAudio", "lbConvQ"].forEach(function (id) { $(id).onchange = function () { put({ lbConvFps: "fps", lbConvAudio: "audio", lbConvQ: "quality" }[id], $(id).value); }; });
    $("lbConvGo").onclick = function () { go(); };
    return p;
  }
  function sayP(t) { var s = $("lbConvSay"); if (s) s.innerHTML = t; }
  function go() {
    var it = cur(); if (!it || it.kind !== "video") { sayP("show a video first"); return Promise.resolve(null); }
    if (running) { sayP("still converting " + running.src + " …"); return Promise.resolve(null); }
    var B = root.H3Busy, id = B && B.begin ? B.begin("📘 Converting for Facebook…", { now: true }) : null, body = { url: it.url, fps: $("lbConvFps").value, audio: +$("lbConvAudio").value, quality: $("lbConvQ").value };
    $("lbConvGo").disabled = true; sayP("starting…");
    var fin = function (ok, html) { if (B && id) B.end(id, ok); running = null; $("lbConvGo").disabled = false; sayP(html); };
    return fetch("/api/videoconvert/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.id) { fin(false, "✗ " + ((j && j.error) || "could not start")); return null; }
      running = { id: j.id, src: it.name || "" };
      return new Promise(function (ok) {
        var poll = function () {
          fetch("/api/videoconvert/status?id=" + encodeURIComponent(j.id)).then(function (r) { return r.json(); }).then(function (s) {
            if (s.state === "running") { var pc = Math.round((s.pct || 0) * 100) + " %"; sayP("converting… " + pc); if (B && id && B.update) B.update(id, "📘 Converting for Facebook… " + pc); setTimeout(poll, 500); return; }
            if (s.state === "done") {
              // 3.305.0 (Tim: "when saving a converted video file, save it to the same folder that the save button will save it to"):
              // the result goes where 💾 Save puts things - the last Save-as folder (static/saveas.js; none yet = Save as… once)
              var shown = function (where) {
                fin(true, '✓ <b>' + esc(s.name) + '</b> ' + where + ' <button class="ghost" type="button" id="lbConvShow" title="Show it in this dialog">▶ show</button>');
                var sh = $("lbConvShow"); if (sh) sh.onclick = function () { try { if (typeof lbOpen === "function") lbOpen([{ kind: "video", url: s.url, name: s.name }], 0); else root.open(s.url, "_blank"); } catch (e) { root.open(s.url, "_blank"); } };   // eslint-disable-line no-undef
                try { if (typeof refreshGallery === "function") refreshGallery(); if (typeof refreshAssets === "function") refreshAssets(); } catch (e) { /* fine */ }   // eslint-disable-line no-undef
                ok(s);
              };
              var SA = root.SaveAs;
              if (!SA || !SA.save) { shown("saved next to the video"); return; }
              sayP("saving to 💾 Save's folder…");
              SA.save({ url: s.url, name: s.name, kind: "video" }).then(function (r) {
                shown(r && r.ok ? "saved to " + esc(r.path || r.dir || "the Save folder") : "converted (kept next to the video - not copied to a folder)");
              }, function () { shown("converted (kept next to the video)"); });
              return;
            }
            fin(false, "✗ " + (s.error || "it stopped")); ok(s);
          }).catch(function (e) { fin(false, "✗ " + e.message); ok(null); });
        };
        poll();
      });
    }).catch(function (e) { fin(false, "✗ " + e.message); return null; });
  }
  function build() {
    if ($("lb_tConv")) return;
    var g = $("lb_tgrp"); if (!g) return;
    var b = doc.createElement("button"); b.className = "ghost"; b.type = "button"; b.id = "lb_tConv"; b.textContent = "📘 Facebook MP4";
    b.title = "Convert this video for Facebook: .mp4, H.264, AAC stereo, 30 / 60 fps (ffmpeg on this computer)";
    b.onclick = function (e) { e.stopPropagation(); var p = panel(); p.hidden = !p.hidden; if (!p.hidden) { sayP(running ? "converting " + running.src + " …" : ""); whereLine(); } };
    g.appendChild(b);
  }
  function paint() { build(); var p = $("lbConvPanel"); if (p && !showing()) p.hidden = true; }
  function start() {
    var d = $("lb");
    if (d && root.MutationObserver) new root.MutationObserver(function () { setTimeout(paint, 0); }).observe(d, { attributes: true, attributeFilter: ["open"], childList: true, subtree: false });
    var nm = $("lb_name"); if (nm && root.MutationObserver) new root.MutationObserver(function () { setTimeout(paint, 0); }).observe(nm, { childList: true, characterData: true, subtree: true });
    paint();
  }
  root.H3LbConvert = { OPTS: OPTS, go: go, panel: panel, paint: paint };
  if (doc.readyState !== "loading") start(); else doc.addEventListener("DOMContentLoaded", start);
})(typeof window !== "undefined" ? window : globalThis);
