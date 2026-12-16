/* bitGen Studio — ext/timelinedock/captions.js (2.406.0): the timeline's 💬 CAPTION track.
 *
 * Tim: "lets start closing the gap and go with your suggestions as you see fit" (caption tracks from the transcript).
 *
 * ✨ From speech: every clip that speaks (V1, the video layers, any sound layer whose role is 🗣 voice) is transcribed
 * on this machine (faster-whisper - POST /api/captions/build, lib/captions.js), its words placed where the clip sits
 * (its trim and its 🎬 speed too) and cut into readable cues. The cues are then edited here (times, words, ＋ / ✕),
 * styled (font, size, colour, outline or a box, top / middle / bottom), drawn on the canvas exactly where the compile
 * burns them (scripts/captions_ass.py - the same numbers), burned into the movie and / or written as a .srt beside it.
 *
 * Stored on the timeline: tl.captions = {cues: [{start, end, text}], style, burn, srt, visible}.
 */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function log(t) { if (typeof logLine === "function") logLine("[captions] " + t); }
  function ready() { try { return !!(window.TlCanvas && TlCanvas.onComp && window.TlDlg); } catch (e) { return false; } }
  var STYLE = { font: "Arial", size: 5.5, color: "#ffffff", outline: 2.5, outline_color: "#000000", box: false,
                box_color: "#000000", box_opacity: 0.6, position: "bottom", margin: 6, bold: true,
                anim: "none", hi_color: "#ffe600", uppercase: false };
  var FONTS = ["Arial", "Helvetica", "Verdana", "Trebuchet MS", "Georgia", "Times New Roman", "Courier New", "Impact"];
  var dlg = null, info = null, busy = false;

  function C() {
    if (!tl.captions) tl.captions = { cues: [], style: Object.assign({}, STYLE), burn: true, srt: true, visible: true, show: "" };
    var c = tl.captions;
    c.style = Object.assign({}, STYLE, c.style || {});
    c.cues = c.cues || [];
    return c;
  }
  function save() { if (typeof tlSave === "function") tlSave(); TlCanvas.mark(); }
  function tc(t) { t = Math.max(0, +t || 0); var m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(2); }
  function cueAt(t) {
    var c = tl.captions;
    if (!c || c.visible === false || !c.cues) return null;
    for (var i = 0; i < c.cues.length; i++) { var q = c.cues[i]; if (t >= q.start && t < q.end) return q; }
    return null;
  }

  /* ---------------------------------------------------------------- drawn INTO the picture (= libass, scaled) */
  function hexA(h, a) {
    h = String(h || "#000").replace("#", ""); if (h.length === 3) h = h.split("").map(function (x) { return x + x; }).join("");
    var n = parseInt(h, 16) || 0;
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }
  function wrap(g, text, maxW) {
    var out = [];
    String(text).split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = "";
      words.forEach(function (w) {
        var tryL = line ? line + " " + w : w;
        if (line && g.measureText(tryL).width > maxW) { out.push(line); line = w; } else line = tryL;
      });
      if (line) out.push(line);
    });
    return out;
  }
  // 3.21.0: the words laid out on lines (the same wrap as before, word by word so each can animate)
  function layout(g, ws, st, maxW) {
    var lines = [], cur = null, sp = g.measureText(" ").width;
    ws.forEach(function (w, i) {
      var txt = CA() ? CA().shown(w.w, st) : w.w, wd = g.measureText(txt).width;
      if (!cur || w.br || (cur.items.length && cur.w + sp + wd > maxW)) { cur = { items: [], w: 0 }; lines.push(cur); }
      cur.items.push({ i: i, txt: txt, x: cur.items.length ? cur.w + sp : 0, wd: wd, fixed: !!w.fixed });
      cur.w = cur.items.length > 1 ? cur.w + sp + wd : wd;
    });
    return lines;
  }
  function CA() { return window.H3CapAnim || null; }
  function word(g, st, txt, x, y, ol, fill) {
    if (!st.box && ol > 0) { g.strokeStyle = st.outline_color; g.lineWidth = ol * 2; g.strokeText(txt, x, y); }
    g.fillStyle = fill; g.fillText(txt, x, y);
  }
  function paint(g, t, dim) {
    var q = cueAt(t); if (!q) return;
    var st = Object.assign({}, STYLE, tl.captions.style || {}), W = dim.W, H = dim.H, A = CA();
    // 3.22.0: a translation, or the words + the translation under them (static/capanim.js display)
    var dsp = A ? A.display(q, tl.captions.show) : { cue: q, extra: "" }, extra = dsp.extra;
    q = dsp.cue;
    var who = A && A.speakerOf ? A.speakerOf(q, st) : null, off = 0;   // 3.33.0: 🗣 the speaker's colour (and name)
    if (who && who.color) st.color = who.color;
    var anim = A && st.anim && st.anim !== "none" ? st.anim : "none";
    var size = Math.max(8, Math.round(H * Math.max(1, Math.min(20, +st.size || 5.5)) / 100));
    var ol = Math.max(0, Math.min(20, +st.outline)) * H / 1080, mV = Math.round(H * Math.max(0, Math.min(40, +st.margin)) / 100), mL = Math.round(W * 0.06);
    g.save();
    g.font = (st.bold !== false ? "bold " : "") + size + "px \"" + st.font + "\", Arial, sans-serif";
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
    var ws = A ? A.words(q) : String(q.text).split(/\s+/).filter(Boolean).map(function (w) { return { s: q.start, e: q.end, w: w }; });
    var k = A ? A.wordAt(ws, t) : -1, hi = st.hi_color || "#ffe600";
    if (anim === "single") ws = k >= 0 ? [ws[k]] : [];
    if (who && who.names && ws.length) { ws.unshift({ w: who.name + ":", fixed: true }); off = 1; }
    if (extra) String(extra).split(/\s+/).filter(Boolean).forEach(function (w, j) { ws.push({ w: w, br: j === 0, fixed: true }); });
    if (!ws.length) { g.restore(); return; }
    var lines = layout(g, ws, st, W - 2 * mL), lh = size * 1.15, total = lh * lines.length;
    var y0 = st.position === "top" ? mV + size * 0.9 : st.position === "middle" ? (H - total) / 2 + size * 0.9 : H - mV - total + size * 0.9;
    lines.forEach(function (ln, li) {
      var y = y0 + li * lh, x0 = W / 2 - ln.w / 2;
      if (st.box) {
        var pad = size * 0.18;
        g.fillStyle = hexA(st.box_color, Math.max(0, Math.min(1, +st.box_opacity)));
        g.fillRect(x0 - pad, y - size * 0.9 - pad, ln.w + 2 * pad, size * 1.15 + 2 * pad);
      }
      ln.items.forEach(function (it) {
        var x = x0 + it.x, at = anim === "single" ? k : it.i - off;   // the word's index in the cue (after the speaker's name)
        if (it.fixed) { word(g, st, it.txt, x, y, ol, st.color); return; }   // the translation line: never animated
        if (anim === "reveal" && at > k) return;
        if (anim === "karaoke") {
          var f = at < k ? 1 : at > k ? 0 : A.fillOf(A.words(q), k, t, q.end);
          word(g, st, it.txt, x, y, ol, st.color);
          if (f > 0) { g.save(); g.beginPath(); g.rect(x - ol, y - size * 1.2, (it.wd + 2 * ol) * f, size * 1.6); g.clip(); g.fillStyle = hi; g.fillText(it.txt, x, y); g.restore(); }
          return;
        }
        if ((anim === "highlight" || anim === "pop") && at === k) {
          if (anim === "pop") {
            var cx = x + it.wd / 2, cy = y - size * 0.35;
            g.save(); g.translate(cx, cy); g.scale(A.POP, A.POP); g.translate(-cx, -cy);
            word(g, st, it.txt, x, y, ol, hi); g.restore();
          } else word(g, st, it.txt, x, y, ol, hi);
          return;
        }
        word(g, st, it.txt, x, y, ol, st.color);
      });
    });
    g.restore();
  }

  /* ---------------------------------------------------------------- the dialog */
  function setBusy(on, msg) {
    busy = on;
    var b = $("tcapBuild"); if (b) { b.disabled = on; b.textContent = on ? "✨ transcribing…" : "✨ From speech"; }
    if (msg != null && $("tcapMsg")) $("tcapMsg").textContent = msg;
  }
  // only what the captions need (the server's JSON limit is small; keyframes / transforms stay home)
  function slim(c) { return { name: c.name, in: c.in, out: c.out, dur: c.dur, start: c.start, fx: c.fx && (c.fx.speed || c.fx.ramp || c.fx.reverse || c.fx.remap) ? { speed: c.fx.speed, ramp: c.fx.ramp, reverse: c.fx.reverse, remap: c.fx.remap } : undefined }; }
  function lay(L) { return L ? { muted: L.muted, visible: L.visible, role: L.role, clips: (L.clips || []).filter(function (c) { return !c.m3d && !c.text; }).map(slim) } : L; }
  function build() {
    if (busy) return;
    var c = C();
    // 3.410.0: asked in the app's own dialog (H3Ask), then built
    if (c.cues.length) { window.H3Ask.ok("Replace the " + c.cues.length + " caption(s) with new ones from the speech?", "Make captions").then(function (yes) { if (yes) buildGo(c); }); return; }
    buildGo(c);
  }
  function buildGo(c) {
    if (busy) return;
    var perSpk = !!($("tcapSpk") && $("tcapSpk").checked);
    var ready = !perSpk || (info && info.speakers && info.speakers.installed) || !window.H3NeedInstall ? Promise.resolve(true)
      : H3NeedInstall.ensure("speakers", "Captions per speaker need speaker detection (who speaks when).").then(function (ok) { if (ok && info) info.speakers = { installed: true }; return ok; });
    ready.then(function (ok) {
      if (!ok) { setBusy(false, "Speaker detection is not installed - the captions were not changed (untick 🗣 per speaker to make them without)"); return; }
      build2(c, perSpk);
    });
  }
  function build2(c, perSpk) {
    setBusy(true, "Listening to everything that speaks on the timeline" + (perSpk ? " and telling the voices apart" : "") + " - the first time takes a while, later it is cached.");
    fetch("/api/captions/build", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tl: { video: tl.video.map(slim), v1: lay(tl.v1), vmute: tl.vmute, vlayers: (tl.vlayers || []).map(lay), audio: (tl.audio || []).map(lay) },
                             maxChars: +$("tcapMax").value || 42, language: $("tcapLang").value.trim() || undefined,
                             speakers: perSpk || undefined, n: perSpk && $("tcapSpkN").value ? +$("tcapSpkN").value : undefined }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; }); })
      .then(function (j) {
        if (!(j.cues || []).length) {          // nothing heard: the captions there stay
          var why = (j.skipped || []).map(function (s) { return s.name + " (" + s.why + ")"; }).join(", ");
          setBusy(false, "No speech found" + (why ? " - " + why : "") + ".");
          return;
        }
        c.cues = j.cues;
        if (perSpk && j.speakers) c.style.speakers = mergeSpk(c.style.speakers, j.speakers);   // 3.33.0: names / colours you gave are kept
        else if (c.style.speakers) c.style.speakers.on = false;
        save();
        if (perSpk) paintDlg();
        var sk = (j.skipped || []).map(function (s) { return s.name + " (" + s.why + ")"; });
        setBusy(false, c.cues.length + " caption(s) from " + (j.sources || []).length + " file(s)" + (sk.length ? " · skipped: " + sk.join(", ") : ""));
        log(c.cues.length + " caption(s) made from the speech");
        paintList();
      })
      .catch(function (e) { setBusy(false, "⚠ " + (e.message || e)); alert("Captions: " + (e.message || e)); });
  }
  /* ---- 3.33.0: 🗣 speakers - a name and a colour each (style.speakers), who says each caption (cue.spk) */
  function optL(list, v) { return list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join(""); }
  var SPKC = ["#ffffff", "#ffe066", "#7fdbff", "#ff9ff3", "#9cff8f", "#ffb36b", "#c3a6ff", "#ff7b7b"];
  function mergeSpk(old, fresh) {
    var o = old && Array.isArray(old.list) ? old.list : [];
    return { on: true, names: !!(old && old.names), list: fresh.map(function (x, i) { return o[i] ? { name: o[i].name, color: o[i].color } : { name: x.name, color: x.color }; }) };
  }
  function spkList(c) { return c.style && c.style.speakers && c.style.speakers.on !== false ? c.style.speakers.list || [] : []; }
  function spkSel(c, q, i) {
    var L = spkList(c); if (!L.length) return "";
    return '<select data-spk="' + i + '" title="Who says it" style="max-width:96px">' + optL([["", "—"]].concat(L.map(function (x, k) { return [String(k), x.name]; })), q.spk != null ? String(q.spk) : "") + "</select>";
  }
  function spkHtml(c) {
    var S = c.style && c.style.speakers; if (!S || !(S.list || []).length) return '<div id="tcapSpkBox"></div>';
    return '<fieldset id="tcapSpkBox"><legend>🗣 Speakers <label><input type="checkbox" id="tcapSpkOn"' + (S.on !== false ? " checked" : "") + '> by colour</label>'
      + ' <label title="The speaker\'s name in front of their words"><input type="checkbox" id="tcapSpkNames"' + (S.names ? " checked" : "") + "> names</label></legend>"
      + S.list.map(function (x, k) {
        return '<div class="fx-row" data-sk="' + k + '"><input type="color" data-skc="' + k + '" value="' + esc(x.color) + '"><input type="text" data-skn="' + k + '" value="' + esc(x.name) + '" maxlength="30" style="width:130px">'
          + '<span class="fx-dim" data-skcount="' + k + '"></span></div>';
      }).join("")
      + '<div class="fx-row"><button type="button" class="ghost" id="tcapChecker" title="Each speaker\'s lines cut onto a sound track of their own (🗣 name), so each voice has its own fader - the clips\' own sound goes off">⇵ Split the dialogue by speaker</button>'
      + '<button type="button" class="ghost" id="tcapJoin" title="Take the 🗣 tracks away and give the clips their own sound back">↩ Join it again</button><span class="fx-dim" id="tcapChkMsg"></span></div>'
      + "</fieldset>";
  }
  function paintSpk() {
    var c = C();
    Array.prototype.forEach.call(document.querySelectorAll("[data-skcount]"), function (e) { var k = +e.dataset.skcount; e.textContent = c.cues.filter(function (q) { return q.spk === k; }).length + " caption(s)"; });
  }
  function wireSpk() {
    var c = C(), S = c.style && c.style.speakers; if (!S || !$("tcapSpkOn")) return;
    $("tcapSpkOn").onchange = function () { S.on = $("tcapSpkOn").checked; save(); paintList(); };
    $("tcapSpkNames").onchange = function () { S.names = $("tcapSpkNames").checked; save(); };
    Array.prototype.forEach.call(document.querySelectorAll("[data-skc]"), function (el) { el.oninput = el.onchange = function () { S.list[+el.dataset.skc].color = el.value; save(); }; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-skn]"), function (el) {
      el.addEventListener("keydown", function (e) { e.stopPropagation(); });
      el.onchange = function () { S.list[+el.dataset.skn].name = el.value.trim().slice(0, 30) || "Speaker " + (+el.dataset.skn + 1); save(); paintList(); };
    });
    paintSpk();
    if ($("tcapChecker")) $("tcapChecker").onclick = checkerSplit;
    if ($("tcapJoin")) $("tcapJoin").onclick = checkerJoin;
  }
  /* 3.34.0: ⇵ checkerboard dialogue (static/speakeredit.js checker) */
  function speaking() {
    var out = [], live = function (L) { return L && !L.muted && L.visible !== false; };
    if (live(tl.v1 || {}) && !tl.vmute) (tl.video || []).forEach(function (c) { out.push({ c: c, kind: "v1" }); });
    (tl.vlayers || []).forEach(function (L) { if (live(L) && (L.role || "voice") === "voice") (L.clips || []).forEach(function (c) { out.push({ c: c, kind: "vl" }); }); });
    (tl.audio || []).forEach(function (L) { if (live(L) && L.role === "voice" && !L.dialogue) (L.clips || []).forEach(function (c) { out.push({ c: c, kind: "aud" }); }); });
    return out;
  }
  function chkSay(t) { var e = $("tcapChkMsg"); if (e) e.textContent = t || ""; }
  function checkerSplit() {
    var SE = window.H3SpeakerEdit, c = C(); if (!SE) return;
    checkerJoin(true);
    var all = speaking(), r = SE.checker(all, c.cues, spkList(c));
    if (!r.tracks.length) { chkSay("No caption says who speaks - make them with 🗣 per speaker first"); return; }
    r.tracks.forEach(function (T) { var L = mkLayer(T.name, T.clips); L.role = "voice"; L.dialogue = true; tl.audio.push(L); });
    r.used.forEach(function (x) {
      var k = all.filter(function (a) { return a.c === x; })[0].kind;
      x.dialogueWas = k === "aud" ? { vol: x.volume == null ? 1 : x.volume } : { soundOut: !!x.soundOut };
      if (k === "aud") x.volume = 0; else x.soundOut = true;
    });
    save(); if (typeof renderTimeline === "function") renderTimeline();
    chkSay("⇵ " + r.tracks.length + " speaker track(s): " + r.tracks.map(function (T) { return T.name + " (" + T.clips.length + ")"; }).join(", "));
    log("dialogue split by speaker onto " + r.tracks.length + " track(s)");
  }
  function checkerJoin(quiet) {
    var had = (tl.audio || []).some(function (L) { return L.dialogue; });
    tl.audio = (tl.audio || []).filter(function (L) { return !L.dialogue; });
    var all = [].concat(tl.video || [], [].concat.apply([], (tl.vlayers || []).map(function (L) { return L.clips || []; })), [].concat.apply([], (tl.audio || []).map(function (L) { return L.clips || []; })));
    all.forEach(function (x) {
      if (!x || !x.dialogueWas) return;
      if ("vol" in x.dialogueWas) x.volume = x.dialogueWas.vol; else if (x.dialogueWas.soundOut) x.soundOut = true; else delete x.soundOut;
      delete x.dialogueWas;
    });
    if (quiet === true) return;
    save(); if (typeof renderTimeline === "function") renderTimeline();
    chkSay(had ? "↩ The dialogue is joined again - the clips play their own sound" : "Nothing was split");
  }
  function paintList() {
    var c = C(), L = $("tcapList"); if (!L) return;
    var trLang = /^both:/.test(c.show || "") ? "" : (c.show || "");   // 3.22.0: showing a translation -> edit it
    L.innerHTML = c.cues.length ? c.cues.map(function (q, i) {
      return '<div class="fx-row" data-i="' + i + '"><button class="ghost" data-go="' + i + '" title="Go there" style="padding:0 5px">▶</button>'
        + '<input type="number" step="0.05" min="0" data-k="start" value="' + q.start + '" style="width:64px" title="Starts (s)">'
        + '<input type="number" step="0.05" min="0" data-k="end" value="' + q.end + '" style="width:64px" title="Ends (s)">'
        + '<input type="text" data-k="text" value="' + esc(trLang && q.tr && q.tr[trLang] != null ? q.tr[trLang] : q.text) + '" style="flex:1;min-width:140px"' + (trLang ? ' title="' + esc(langName(trLang)) + ' (the words as said: ' + esc(q.text) + ')"' : "") + ">"
        + spkSel(c, q, i)
        + '<button class="ghost" data-del="' + i + '" title="Delete this caption" style="padding:0 6px">✕</button></div>';
    }).join("") : '<div class="fx-dim">No captions yet - ✨ From speech, or ＋ one at the position marker.</div>';
    Array.prototype.forEach.call(L.querySelectorAll("input[data-k]"), function (el) {
      el.addEventListener("keydown", function (e) { e.stopPropagation(); });
      el.addEventListener("change", function () {
        var i = +el.closest("[data-i]").dataset.i, q = c.cues[i], k = el.dataset.k, a0 = q.start, b0 = q.end;
        if (k === "text" && trLang) { q.tr = q.tr || {}; q.tr[trLang] = el.value; }
        else q[k] = k === "text" ? el.value : Math.max(0, +el.value || 0);
        if (q.end <= q.start) q.end = +(q.start + 0.5).toFixed(2);
        // 3.21.0: the words' own times move (and stretch) with the caption
        if (k !== "text" && Array.isArray(q.words) && b0 > a0) {
          var m = function (v) { return +(q.start + (v - a0) * (q.end - q.start) / (b0 - a0)).toFixed(3); };
          q.words = q.words.map(function (w) { return { s: m(w.s), e: m(w.e), w: w.w }; });
        }
        c.cues.sort(function (a, b) { return a.start - b.start; });
        save(); if (k !== "text") paintList();
      });
    });
    Array.prototype.forEach.call(L.querySelectorAll("select[data-spk]"), function (el) {
      el.onchange = function () { var q = c.cues[+el.dataset.spk]; if (el.value === "") delete q.spk; else q.spk = +el.value; save(); paintSpk(); };
    });
    Array.prototype.forEach.call(L.querySelectorAll("[data-go]"), function (b) { b.onclick = function () { TlCanvas.go(c.cues[+b.dataset.go].start + 0.01); }; });
    Array.prototype.forEach.call(L.querySelectorAll("[data-del]"), function (b) { b.onclick = function () { c.cues.splice(+b.dataset.del, 1); save(); paintList(); }; });
    var n = $("tcapCount"); if (n) n.textContent = c.cues.length + " caption(s)";
  }
  function paintDlg() {
    var c = C(), st = c.style;
    var opt = function (list, v) { return list.map(function (x) { var val = Array.isArray(x) ? x[0] : x, lab = Array.isArray(x) ? x[1] : x; return '<option value="' + esc(val) + '"' + (String(val) === String(v) ? " selected" : "") + ">" + esc(lab) + "</option>"; }).join(""); };
    dlg.body.innerHTML = ""
      + '<div class="fx-row"><button type="button" id="tcapBuild" title="Transcribe what is said on the timeline (on this machine) and make the captions">✨ From speech</button>'
      + '<label>max <input type="number" id="tcapMax" min="12" max="120" value="42" style="width:50px"> chars</label>'
      + '<label>language <input type="text" id="tcapLang" placeholder="auto" maxlength="8" style="width:56px"></label>'
      + '<label title="Who speaks each line: a caption per speaker, each in its own colour (and name) - speaker detection downloads the first time"><input type="checkbox" id="tcapSpk"' + (c.style && c.style.speakers && c.style.speakers.on !== false && (c.style.speakers.list || []).length ? " checked" : "") + '> 🗣 per speaker</label>'
      + '<select id="tcapSpkN" title="How many people speak (auto = find out)">' + opt([["", "auto"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"]], "") + "</select></div>"
      + spkHtml(c)
      + '<div class="fx-dim" id="tcapMsg">' + (info && info.asr && !info.asr.installed ? "Speech-to-text (faster-whisper) is not installed yet - Settings → Audio installs it." : "") + "</div>"
      + '<fieldset><legend><span id="tcapCount"></span> <button class="ghost" type="button" id="tcapAdd" title="A new caption at the position marker">＋</button></legend><div id="tcapList" style="max-height:30vh;overflow:auto"></div></fieldset>'
      + "<fieldset><legend>Style</legend>"
      + (CA() ? '<div class="fx-row"><select id="tcapPreset" title="A ready-made look (it sets the style below - change anything after)"><option value="">Preset…</option>'
        + CA().PRESETS.map(function (p) { return '<option value="' + p.id + '">' + esc(p.label) + "</option>"; }).join("") + "</select>"
        + '<select id="tcapAnim" title="How the words come in - timed to the speech (a caption typed by hand shares its time out over its words)">' + opt(CA().ANIMS, st.anim || "none") + "</select>"
        + '<input type="color" id="tcapHi" value="' + esc(st.hi_color || "#ffe600") + '" title="The colour of the word being said (highlight, karaoke, pop)">'
        + '<label title="Show the words in capitals (the .srt keeps them as typed)"><input type="checkbox" id="tcapUp"' + (st.uppercase ? " checked" : "") + "> AA</label></div>" : "")
      + '<div class="fx-row"><select id="tcapFont">' + opt(FONTS.concat(FONTS.indexOf(st.font) < 0 ? [st.font] : []), st.font) + "</select>"
      + '<label>size <input type="number" id="tcapSize" min="1" max="20" step="0.5" value="' + st.size + '" style="width:54px">%</label>'
      + '<input type="color" id="tcapColor" value="' + esc(st.color) + '" title="Text colour">'
      + '<label><input type="checkbox" id="tcapBold"' + (st.bold !== false ? " checked" : "") + "><b>B</b></label></div>"
      + '<div class="fx-row"><label>outline <input type="number" id="tcapOl" min="0" max="20" step="0.5" value="' + st.outline + '" style="width:50px"></label>'
      + '<input type="color" id="tcapOlC" value="' + esc(st.outline_color) + '" title="Outline colour">'
      + '<label><input type="checkbox" id="tcapBox"' + (st.box ? " checked" : "") + "> box</label>"
      + '<input type="color" id="tcapBoxC" value="' + esc(st.box_color) + '" title="Box colour">'
      + '<label><input type="number" id="tcapBoxO" min="0" max="100" value="' + Math.round(st.box_opacity * 100) + '" style="width:46px">%</label></div>'
      + '<div class="fx-row"><select id="tcapPos">' + opt([["bottom", "bottom"], ["middle", "middle"], ["top", "top"]], st.position) + "</select>"
      + '<label>margin <input type="number" id="tcapMargin" min="0" max="40" step="0.5" value="' + st.margin + '" style="width:50px">%</label></div></fieldset>'
      + langsHtml()
      + "<fieldset><legend>Output</legend>"
      + '<div class="fx-row"><label><input type="checkbox" id="tcapVis"' + (c.visible !== false ? " checked" : "") + "> on (canvas + compile)</label>"
      + '<label><input type="checkbox" id="tcapBurn"' + (c.burn !== false ? " checked" : "") + "> burn into the movie</label>"
      + '<label><input type="checkbox" id="tcapSrt"' + (c.srt ? " checked" : "") + "> .srt beside it</label></div></fieldset>";
    $("tcapBuild").onclick = build;
    wireSpk();                                             // 3.33.0
    wireLangs();
    $("tcapAdd").onclick = function () {
      var t = TlCanvas.state.t || 0;
      c.cues.push({ start: +t.toFixed(2), end: +(t + 2).toFixed(2), text: "…" });
      c.cues.sort(function (a, b) { return a.start - b.start; }); save(); paintList();
    };
    var sty = function () {
      Object.assign(c.style, { font: $("tcapFont").value, size: +$("tcapSize").value || 5.5, color: $("tcapColor").value, bold: $("tcapBold").checked,
        outline: Math.max(0, +$("tcapOl").value || 0), outline_color: $("tcapOlC").value, box: $("tcapBox").checked, box_color: $("tcapBoxC").value,
        box_opacity: Math.max(0, Math.min(1, (+$("tcapBoxO").value || 0) / 100)), position: $("tcapPos").value, margin: Math.max(0, +$("tcapMargin").value || 0) });
      if ($("tcapAnim")) Object.assign(c.style, { anim: $("tcapAnim").value, hi_color: $("tcapHi").value, uppercase: $("tcapUp").checked });
      save();
    };
    if ($("tcapPreset")) $("tcapPreset").onchange = function () {
      var p = CA().preset($("tcapPreset").value); if (!p) return;
      Object.assign(c.style, p.style); save(); paintDlg();
      log("Captions: the " + p.label + " look");
    };
    ["tcapFont", "tcapSize", "tcapColor", "tcapBold", "tcapOl", "tcapOlC", "tcapBox", "tcapBoxC", "tcapBoxO", "tcapPos", "tcapMargin"]
      .concat($("tcapAnim") ? ["tcapAnim", "tcapHi", "tcapUp"] : []).forEach(function (id) {
      $(id).addEventListener("input", sty); $(id).addEventListener("change", sty);
      $(id).addEventListener("keydown", function (e) { e.stopPropagation(); });
    });
    $("tcapVis").onchange = function () { c.visible = $("tcapVis").checked; save(); };
    $("tcapBurn").onchange = function () { c.burn = $("tcapBurn").checked; save(); };
    $("tcapSrt").onchange = function () { c.srt = $("tcapSrt").checked; save(); };
    paintList();
  }
  /* ---------------------------------------------------------------- 3.22.0: translations (lib/capTranslate.js, the LLM) */
  var LANGS0 = [["en", "English"], ["es", "Spanish"], ["fr", "French"], ["de", "German"], ["th", "Thai"], ["ja", "Japanese"], ["zh-CN", "Chinese (Simplified)"]];
  var trBusy = false, trStop = false;
  function langList() { return (info && info.langs) || LANGS0; }
  function langName(code) { var l = langList().filter(function (x) { return x[0] === code; })[0]; return l ? l[1] : code; }
  function madeLangs() {
    var seen = [];
    C().cues.forEach(function (q) { Object.keys(q.tr || {}).forEach(function (k) { if (seen.indexOf(k) < 0) seen.push(k); }); });
    return seen;
  }
  function langsHtml() {
    var c = C(), made = madeLangs(), show = c.show || "";
    var opt = function (v, lab) { return '<option value="' + esc(v) + '"' + (v === show ? " selected" : "") + ">" + esc(lab) + "</option>"; };
    return "<fieldset><legend>Languages</legend>"
      + '<div class="fx-row"><select id="tcapTo" title="Translate the captions into">' + langList().map(function (l) { return '<option value="' + esc(l[0]) + '">' + esc(l[1]) + "</option>"; }).join("") + "</select>"
      + '<button type="button" id="tcapTr" title="Translate every caption with the language model the prompt docker uses (on this computer, or your own endpoint) - the times stay">🌐 Translate</button>'
      + '<label>show <select id="tcapShow" title="What the canvas and the compile show">' + opt("", "the words as said")
      + made.map(function (k) { return opt(k, langName(k)) + opt("both:" + k, "both - " + langName(k) + " under"); }).join("") + "</select></label></div>"
      + '<div class="fx-dim" id="tcapTrMsg"></div>'
      + (made.length ? '<div class="fx-row">' + made.map(function (k) {
          return '<span class="fx-chip" style="display:inline-flex;align-items:center;gap:2px;border:1px solid var(--line, #444);border-radius:10px;padding:0 4px 0 8px">' + esc(langName(k)) + ' <button class="ghost" type="button" data-srt="' + esc(k) + '" title="Download the ' + esc(langName(k)) + ' .srt">⬇</button>'
            + '<button class="ghost" type="button" data-untr="' + esc(k) + '" title="Remove the ' + esc(langName(k)) + ' translation">✕</button></span>';
        }).join(" ") + "</div>" : "")
      + "</fieldset>";
  }
  function wireLangs() {
    var c = C();
    if (!$("tcapTr")) return;
    $("tcapTr").onclick = function () { if (trBusy) { trStop = true; return; } translateAll($("tcapTo").value); };
    $("tcapShow").onchange = function () { c.show = $("tcapShow").value; save(); paintList(); };
    Array.prototype.forEach.call(dlg.body.querySelectorAll("[data-srt]"), function (b) { b.onclick = function () { srtDownload(b.dataset.srt); }; });
    Array.prototype.forEach.call(dlg.body.querySelectorAll("[data-untr]"), function (b) {
      b.onclick = function () {
        var k = b.dataset.untr;
        window.H3Ask.ok("Remove the " + langName(k) + " translation?", "Remove").then(function (yes) {
          if (!yes) return;
          c.cues.forEach(function (q) { if (q.tr) { delete q.tr[k]; if (!Object.keys(q.tr).length) delete q.tr; } });
          if (c.show === k || c.show === "both:" + k) c.show = "";
          save(); paintDlg();
        });
      };
    });
  }
  function translateAll(to) {
    var c = C(), cues = c.cues.slice(), BATCH = 20, done = 0, missing = 0;
    if (!cues.length) { $("tcapTrMsg").textContent = "No captions to translate yet."; return; }
    trBusy = true; trStop = false;
    $("tcapTr").textContent = "■ Stop";
    var say = function (m) { var el = $("tcapTrMsg"); if (el) el.textContent = m; };
    var next = function () {
      if (trStop || done >= cues.length) return Promise.resolve();
      var part = cues.slice(done, done + BATCH);
      say("Translating into " + langName(to) + "… " + done + " / " + cues.length);
      return fetch("/api/captions/translate", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: part.map(function (q) { return q.text; }), to: to }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; }); })
        .then(function (j) {
          part.forEach(function (q, i) { var t = (j.texts || [])[i]; if (t) { q.tr = q.tr || {}; q.tr[to] = t; } });
          missing += j.missing || 0; done += part.length; save();
          return next();
        });
    };
    next().then(function () {
      trBusy = false;
      if (!c.show && done) c.show = "both:" + to;   // the first translation shows under the words
      save(); paintDlg();
      say((trStop ? "Stopped - " : "") + done + " / " + cues.length + " caption(s) in " + langName(to) + (missing ? " (" + missing + " kept as said - the model skipped them)" : "") + ".");
      log(done + " caption(s) translated into " + langName(to));
    }).catch(function (e) {
      trBusy = false; save(); paintDlg();
      say("⚠ " + (e.message || e) + (done ? " - " + done + " translated before it stopped" : ""));
    });
  }

  function srtDownload(lang) {
    lang = typeof lang === "string" ? lang : "";
    fetch("/api/captions/srt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cues: C().cues, lang: lang || undefined }) })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/plain" }));
        a.download = ((typeof tlName !== "undefined" && tlName) || "timeline") + (lang ? "." + lang : "") + ".srt"; document.body.appendChild(a); a.click(); a.remove();
      });
  }
  function openDlg() {
    if (!dlg) {
      dlg = TlDlg.make({ id: "tlCapDlg", title: "Captions", width: 620 });
      dlg.foot.innerHTML = '<button class="ghost" type="button" id="tcapClear" title="Remove every caption">Clear</button>'
        + '<button class="ghost" type="button" id="tcapDl" title="Download the captions as a .srt">⬇ .srt</button><span style="flex:1"></span>'
        + '<button type="button" id="tcapDone">Done</button>';
      $("tcapDone").onclick = function () { dlg.close(); };
      $("tcapDl").onclick = srtDownload;
      $("tcapClear").onclick = function () { window.H3Ask.ok("Remove every caption?", "Remove").then(function (yes) { if (yes) { C().cues = []; save(); paintList(); } }); };
    }
    fetch("/api/captions/info").then(function (r) { return r.json(); }).then(function (j) { info = j; if (j.fonts) FONTS = j.fonts; }).catch(function () { /* offline */ })
      .then(function () { paintDlg(); dlg.open(); });
  }

  function boot() {
    if (!ready()) { setTimeout(boot, 300); return; }
    TlCanvas.onComp(paint);
    TlDlg.button("tlCapBtn", "💬", "Captions", openDlg);
  }
  window.TlCaptions = { open: openDlg, cueAt: cueAt, paint: paint, checkerSplit: checkerSplit, checkerJoin: checkerJoin };
  boot();
})();
