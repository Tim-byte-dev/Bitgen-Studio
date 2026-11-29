/* bitGen Studio — ext/timelinedock/dub.js (3.31.0, EDITOR-GAP Round 2 item 1): 🌐 AI DUBBING of a clip.
 * Tim: "go with next". A clip's 🎧 Sound ▸ 🌐 Dub… (V1, a video layer or a sound clip): the speech heard, translated by
 * the app's language model, spoken again in the speaker's OWN voice (cloned from the clip) or a saved voice, fitted to
 * the clip's timing and mixed over its music & effects (song separation) - lib/dub.js does it, routes/dub.js serves it.
 * The dub goes on a new "DUB <code>" sound track under the clip and the clip's own sound is turned off (soundOut on a
 * video clip, volume 0 on a sound clip); ↩ Original sound undoes both. The lines come back to read and edit: 🔁 Dub
 * again speaks only the changed ones (the rest are cached). Lip sync of the picture is not done (yet).
 * 3.32.0 (Tim: "add both, give the user options, only dl when user selects one to use and it is missing"): 👄 LIP SYNC -
 * a dubbed VIDEO clip's mouth moved to the dub by the engine you pick (LatentSync 1.6 / 1.5, MuseTalk 1.5 - lib/lipSync.js);
 * the picked one downloads only when it is not here (the Download / Cancel box). The clip then plays the synced video
 * (<clip>_lips_<engine>.mp4); ↩ Original picture puts the clip back.
 *   TlDub.open(clip, kind)     TlDub.state {last}     pure: TlDub.applyResult(tl, clip, kind, res, mk), TlDub.undo(tl, clip),
 *   TlDub.orig(clip), TlDub.applyLips(clip, res), TlDub.undoLips(clip)
 */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var KEY = "bitgen.dub";
  var S = { last: null, clip: null, kind: "", job: null, info: null };
  var dlg = null;
  function prefs() { try { var j = JSON.parse(localStorage.getItem(KEY) || "null"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } }
  function keep(o) { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(prefs(), o))); } catch (e) { /* only for now */ } }
  function srcRange(c) { var a = +c.in || 0, b = c.out != null ? +c.out : (+c.dur || a); return [a, b]; }
  function retimed(c) { return !!(c.fx && (window.H3ClipFx && H3ClipFx.retimed ? H3ClipFx.retimed(c.fx) : (c.fx.speed && c.fx.speed !== 1) || c.fx.ramp || c.fx.remap || c.fx.reverse)); }

  /** pure: the dub on the timeline - a new DUB track with the dub at the clip's start; the clip's own sound off */
  function applyResult(t, c, kind, r, mk) {
    var tr = (t.audio = t.audio || []);
    var old = c.dub && c.dub.name;
    if (old) tr.forEach(function (L) { L.clips = (L.clips || []).filter(function (x) { return x.name !== old; }); });
    var nm = "DUB " + r.to, L = null;
    for (var i = 0; i < tr.length; i++) if (tr[i].name === nm && !(tr[i].clips || []).some(function (x) { return x.start < (+c.start || 0) + r.dur && x.start + (x.out - x.in) > (+c.start || 0); })) { L = tr[i]; break; }
    if (!L) { L = mk(nm); L.role = "voice"; tr.push(L); }
    var d = { name: r.name, dur: r.dur, start: +c.start || 0, in: 0, out: r.dur, dubOf: c.name };
    L.clips.push(d);
    if (!c.dub) c.dub = kind === "aud" ? { vol: c.volume == null ? 1 : c.volume } : { soundOut: !!c.soundOut };
    c.dub.name = r.name; c.dub.to = r.to;
    if (kind === "aud") c.volume = 0; else c.soundOut = true;
    return { track: L, clip: d };
  }
  /** pure: ↩ the original sound back, the dub clip taken off (its file stays in Sound) */
  function undo(t, c) {
    if (!c.dub) return false;
    var nm = c.dub.name;
    (t.audio || []).forEach(function (L) { L.clips = (L.clips || []).filter(function (x) { return x.name !== nm; }); });
    t.audio = (t.audio || []).filter(function (L) { return !(/^DUB /.test(L.name) && !(L.clips || []).length); });
    if ("vol" in c.dub) c.volume = c.dub.vol; else if (c.dub.soundOut) c.soundOut = true; else delete c.soundOut;
    delete c.dub;
    return true;
  }

  /** pure: the clip's own source (before a lip sync replaced its file) -> {name, in, out} */
  function orig(c) { if (c.lips) return { name: c.lips.name, in: c.lips.in, out: c.lips.out }; var r = srcRange(c); return { name: c.name, in: r[0], out: r[1] }; }
  /** pure: the clip plays the synced video (its in..out became the whole new file) */
  function applyLips(c, r) {
    if (!c.lips) c.lips = { name: c.name, src: c.src, in: +c.in || 0, out: c.out != null ? +c.out : +c.dur || 0, dur: c.dur };
    c.lips.engine = r.engine; c.name = r.name; c.src = "video"; c.in = 0; c.out = r.dur; c.dur = r.dur;
    return c;
  }
  function undoLips(c) {
    if (!c.lips) return false;
    var L = c.lips; c.name = L.name; c.src = L.src; c.in = L.in; c.out = L.out; c.dur = L.dur; delete c.lips;
    return true;
  }
  function say(t, bad) { var m = $("tdbMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#e66" : ""; } }
  function post(u, b) { return fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw Object.assign(new Error(j.error || "HTTP " + r.status), { status: r.status }); return j; }); }); }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (sel ? " selected" : "") + ">" + esc(label) + "</option>"; }

  function paint() {
    var c = S.clip, I = S.info || { langs: [], voices: [], ready: {} }, p = prefs(), rg = srcRange(c);
    var langs = I.langs.map(function (l) { return opt(l[0], l[1], l[0] === (p.to || "es")); }).join("");
    var from = opt("", "detect", !p.from) + I.langs.map(function (l) { return opt(l[0], l[1], l[0] === p.from); }).join("");
    var voices = opt("auto", "🗣 the speaker's own (cloned from this clip)", (p.voice || "auto") === "auto")
      + I.voices.map(function (v) { return opt(v, v, v === p.voice); }).join("");
    var R = I.ready || {};
    var miss = [!R.asr ? "speech to text (asked for when you press 🌐 Dub)" : "", !R.tts ? "text to speech - Settings ▸ Audio installs OmniVoice" : ""].filter(Boolean);
    dlg.body.innerHTML = '<div class="fx-dim">' + esc(c.name) + " · " + (rg[1] - rg[0]).toFixed(1) + " s (its in to out)" + (c.dub ? " · dubbed into " + esc(c.dub.to) + " now" : "") + "</div>"
      + '<fieldset><legend>Dub</legend>'
      + '<div class="fx-row"><label>into <select id="tdbTo">' + langs + '</select></label><label>spoken in <select id="tdbFrom">' + from + "</select></label></div>"
      + '<div class="fx-row"><label>voice <select id="tdbVoice">' + voices + "</select></label></div>"
      + '<div class="fx-row"><label title="Music &amp; effects: song separation takes the voice out and keeps the rest under the dub">behind it <select id="tdbBed">'
      + opt("music", "its music & effects (the voice taken out)", (p.bed || "music") === "music") + opt("duck", "its own sound, ducked under the dub", p.bed === "duck") + opt("mute", "nothing - only the dub", p.bed === "mute") + "</select></label>"
      + '<label title="A line longer than its gap is sped up to fit (at most ' + (I.max_tempo || 1.3) + 'x)"><input type="checkbox" id="tdbFit"' + (p.fit === false ? "" : " checked") + "> fit lines to the timing</label></div>"
      + (miss.length ? '<div class="fx-dim" style="color:#e9a">not installed: ' + esc(miss.join("; ")) + "</div>" : "")
      + '<div class="fx-dim">The words are translated by the app\'s language model (the prompt docker\'s LLM). 👄 Lip sync below moves the mouth in the picture to them.</div></fieldset>'
      + lipsHtml()
      + '<div class="fx-row"><div style="flex:1;height:6px;background:var(--line);border-radius:3px;overflow:hidden"><i id="tdbBar" style="display:block;height:100%;width:0;background:var(--tiger)"></i></div></div>'
      + '<div class="fx-dim" id="tdbMsg" role="status" style="min-height:1.2em"></div>'
      + '<div id="tdbLines" style="max-height:38vh;overflow:auto"></div>';
    ["tdbTo", "tdbFrom", "tdbVoice", "tdbBed"].forEach(function (id) { $(id).onchange = function () { keep({ to: $("tdbTo").value, from: $("tdbFrom").value, voice: $("tdbVoice").value, bed: $("tdbBed").value }); }; });
    $("tdbFit").onchange = function () { keep({ fit: $("tdbFit").checked }); };
    $("tdbUndo").style.display = c.dub ? "" : "none";
    if ($("tdbLipGo")) { $("tdbLipGo").onclick = function () { lips(); }; $("tdbLips").onchange = function () { keep({ lips: $("tdbLips").value }); paintLipNote(); }; paintLipNote(); }
    if ($("tdbLipUndo")) $("tdbLipUndo").onclick = function () {
      if (undoLips(S.clip)) { if (typeof tlSave === "function") tlSave(); if (typeof renderTimeline === "function") renderTimeline(); paint(); say("↩ The clip plays its own picture again (the synced video stays in Video)"); }
    };
    if (S.last && S.last.clipName === orig(c).name) paintLines(S.last.res);
  }
  function lipsHtml() {
    var c = S.clip; if (S.kind === "aud") return "";
    var items = (S.lips && S.lips.items) || [], p = prefs(), pick = p.lips || (items[0] && items[0].id) || "latentsync16";
    return '<fieldset><legend>👄 Lip sync</legend>'
      + '<div class="fx-row"><label>engine <select id="tdbLips">' + items.map(function (i) { return opt(i.id, i.label + (i.present ? " ✓" : ""), i.id === pick); }).join("") + "</select></label>"
      + '<button type="button" id="tdbLipGo"' + (c.dub ? "" : " disabled") + ' title="' + (c.dub ? "Move the mouth in the picture to the dub" : "Dub the clip first") + '">👄 Sync the lips</button>'
      + (c.lips ? '<button type="button" class="ghost" id="tdbLipUndo" title="The clip plays its own picture again">↩ Original picture</button>' : "") + "</div>"
      + '<div class="fx-dim" id="tdbLipNote"></div></fieldset>';
  }
  function paintLipNote() {
    var e = $("tdbLipNote"), sel = $("tdbLips"); if (!e || !sel) return;
    var it = ((S.lips && S.lips.items) || []).filter(function (i) { return i.id === sel.value; })[0];
    e.textContent = !it ? "" : it.present ? "✓ here - ready" + (S.clip.lips ? " · synced with " + (S.clip.lips.engine || "an engine") + " now" : "")
      : "not here yet - it downloads when you press 👄 Sync the lips (" + it.size + ")";
  }
  function lips() {
    var c = S.clip, sel = $("tdbLips"); if (!c || !sel) return Promise.resolve(null);
    if (!c.dub) { say("Dub the clip first - the lips follow the dub", true); return Promise.resolve(null); }
    var eng = sel.value, it = ((S.lips && S.lips.items) || []).filter(function (i) { return i.id === eng; })[0] || {}, NI = window.H3NeedInstall;
    var need = it.present || !NI ? Promise.resolve(true) : NI.ensure("lipsync_" + eng, "Lip sync moves the mouth in the picture to the dub.");
    return need.then(function (ok) {
      if (!ok) { say("Not downloaded - nothing was changed", true); return null; }
      it.present = true; paintLipNote();
      var o = orig(c);
      busy(true); $("tdbLipGo").disabled = true; say("👄 starting…");
      var B = window.H3Busy && H3Busy.begin ? H3Busy.begin("Lip sync " + o.name) : null, okB = false;
      return post("/api/lipsync/start", { engine: eng, name: o.name, in: o.in, out: o.out, audio: c.dub.name }).then(function (j) { S.job = j.id; S.jobKind = "lipsync"; return follow(j.id, "/api/lipsync/"); }).then(function (j) {
        if (j.state !== "done") { say(j.state === "cancelled" ? "Stopped - nothing was changed" : "⚠ " + j.error, j.state !== "cancelled"); return null; }
        applyLips(c, j.result);
        if (typeof tlSave === "function") tlSave();
        if (typeof renderTimeline === "function") renderTimeline();
        paint(); okB = true;
        say("✓ Lips synced with " + j.result.label.replace(/ \(.*\)$/, "") + " - the clip plays " + j.result.name + " (↩ Original picture puts it back)");
        if (typeof logLine === "function") logLine("[lipsync] " + o.name + " -> " + j.result.name + " (" + eng + ")");
        return j.result;
      }).catch(function (e) { say("⚠ " + (e.message || e), true); return null; })
        .then(function (r) { busy(false); S.job = null; S.jobKind = ""; if ($("tdbLipGo")) $("tdbLipGo").disabled = !c.dub; if (B != null) H3Busy.end(B, okB); return r; });
    });
  }
  function paintLines(r) {
    var L = $("tdbLines"); if (!L) return;
    L.innerHTML = r && r.lines ? r.lines.map(function (l, i) {
      return '<div class="fx-row" style="align-items:flex-start" data-i="' + i + '"><span class="fx-dim" style="width:54px">' + (+l.start).toFixed(1) + " s</span>"
        + '<span style="flex:1;font-size:.74rem;opacity:.8">' + esc(l.text) + "</span>"
        + '<textarea data-tr="' + i + '" rows="2" style="flex:1.2;font-size:.76rem">' + esc(l.tr) + "</textarea>"
        + '<span class="fx-dim" style="width:46px" title="' + (l.over ? "still longer than its gap - shorten it" : l.tempo > 1 ? "sped up to fit" : "") + '">' + (l.over ? "⚠" : "") + (l.tempo > 1 ? "⚡" + l.tempo + "x" : "") + "</span></div>";
    }).join("") + (r.notes && r.notes.length ? '<div class="fx-dim">' + r.notes.map(esc).join("<br>") + "</div>" : "") : "";
    Array.prototype.forEach.call(L.querySelectorAll("textarea"), function (t) { t.addEventListener("keydown", function (e) { e.stopPropagation(); }); });
    $("tdbAgain").style.display = r && r.lines ? "" : "none";
  }
  function edited() {
    var r = S.last && S.last.res; if (!r) return null;
    return r.lines.map(function (l, i) { var t = document.querySelector('#tdbLines textarea[data-tr="' + i + '"]'); return { start: l.start, end: l.end, text: l.text, tr: t ? t.value.trim() : l.tr }; });
  }
  function busy(on) { $("tdbGo").disabled = on; $("tdbAgain").disabled = on; $("tdbStop").style.display = on ? "" : "none"; }
  function follow(id, base) {
    return new Promise(function (resolve) {
      var tick = function () {
        fetch((base || "/api/dub/") + encodeURIComponent(id), { h3quiet: true }).then(function (r) { return r.json(); }).then(function (j) {
          say(j.step || "…"); var bar = $("tdbBar"); if (bar && j.total) bar.style.width = Math.round(100 * j.done / j.total) + "%";
          if (j.state === "running") { setTimeout(tick, 700); return; }
          resolve(j);
        }).catch(function () { setTimeout(tick, 1500); });
      };
      tick();
    });
  }
  function run(lines) {
    var c = S.clip, o0 = orig(c), rg = [o0.in, o0.out];
    if (retimed(c)) { say("A clip with a speed change, ramp, remap or reverse cannot be dubbed - dub it at normal speed", true); return Promise.resolve(null); }
    var body = { name: o0.name, in: rg[0], out: rg[1], to: $("tdbTo").value, from: $("tdbFrom").value || undefined, voice: $("tdbVoice").value, bed: $("tdbBed").value, fit: $("tdbFit").checked, lines: lines || undefined };
    var R = (S.info || {}).ready || {}, NI = window.H3NeedInstall;
    var need = Promise.resolve(true);
    if (!lines && !R.asr && NI) need = NI.ensure("whisper", "Dubbing hears the words first.").then(function (ok) { if (ok) R.asr = true; return ok; });
    return need.then(function (ok) {
      if (!ok) { say("Speech to text is needed to hear the words", true); return null; }
      if (body.bed === "music" && !R.demucs && NI) return NI.ensure("demucs", "Keeping only the music & effects behind the dub needs song separation.").then(function (ok2) { if (ok2) R.demucs = true; else body.bed = "duck"; return true; });
      return true;
    }).then(function (ok) {
      if (!ok) return null;
      busy(true); say("starting…");
      var B = window.H3Busy && H3Busy.begin ? H3Busy.begin("Dubbing " + c.name) : null, okB = false;
      return post("/api/dub/start", body).then(function (j) { S.job = j.id; return follow(j.id); }).then(function (j) {
        if (j.state !== "done") { say(j.state === "cancelled" ? "Stopped - nothing was changed" : "⚠ " + j.error, j.state !== "cancelled"); return null; }
        var put = applyResult(tl, c, S.kind, j.result, function (n) { return mkLayer(n); });
        if (typeof tlSave === "function") tlSave();
        if (typeof renderTimeline === "function") renderTimeline();
        S.last = { clipName: orig(c).name, res: j.result, placed: put };
        paint(); okB = true;                                       // (paint first: it redraws the message line)
        say("✓ Dubbed into " + j.result.lang + " - " + j.result.name + " on " + put.track.name + "; the clip's own sound is off (↩ brings it back)");
        if (typeof logLine === "function") logLine("[dub] " + c.name + " -> " + j.result.name + " (" + j.result.lines.length + " lines, " + j.result.bed + ")" + (j.result.notes.length ? " · " + j.result.notes.join(" · ") : ""));
        return j.result;
      }).catch(function (e) { say("⚠ " + (e.message || e), true); return null; })
        .then(function (r) { busy(false); S.job = null; if (B != null) H3Busy.end(B, okB); return r; });
    });
  }
  function open(c, kind) {
    if (!c || !c.name) return;
    S.clip = c; S.kind = kind || "v1";
    if (!dlg) {
      dlg = TlDlg.make({ id: "tlDubDlg", title: "🌐 Dub", width: 720 });
      dlg.foot.innerHTML = '<button type="button" id="tdbUndo" class="ghost" title="The clip\'s own sound back; the dub taken off the timeline (its file stays in Sound)">↩ Original sound</button>'
        + '<span style="flex:1"></span><button type="button" id="tdbStop" class="ghost" style="display:none">■ Stop</button>'
        + '<button type="button" id="tdbAgain" class="ghost" style="display:none" title="Speak the lines again with your edits (unchanged lines are not spoken again)">🔁 Dub again</button>'
        + '<button type="button" id="tdbGo">🌐 Dub</button><button type="button" id="tdbDone" class="ghost">Done</button>';
      $("tdbDone").onclick = function () { dlg.close(); };
      $("tdbGo").onclick = function () { run(null); };
      $("tdbAgain").onclick = function () { run(edited()); };
      $("tdbStop").onclick = function () { if (S.job) post((S.jobKind === "lipsync" ? "/api/lipsync/" : "/api/dub/") + encodeURIComponent(S.job) + "/cancel"); };
      $("tdbUndo").onclick = function () {
        if (undo(tl, S.clip)) { if (typeof tlSave === "function") tlSave(); if (typeof renderTimeline === "function") renderTimeline(); paint(); say("↩ The clip's own sound is back; the dub is off the timeline (its file stays in Sound)"); }
      };
    }
    fetch("/api/dub/info").then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (j) {
      S.info = j || { langs: [["es", "Spanish"]], voices: [], ready: {} };
      return fetch("/api/lipsync/status").then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (ls) { S.lips = ls || { items: [] }; });
    }).then(function () {
      if (c.dub && (!S.last || S.last.clipName !== orig(c).name)) {
        return fetch("/api/dub/lines/" + encodeURIComponent(c.dub.name)).then(function (r) { return r.ok ? r.json() : null; }).then(function (k) {
          if (k && k.lines) S.last = { clipName: orig(c).name, res: { name: c.dub.name, lines: k.lines, notes: [] } };
        }).catch(function () { /* none */ });
      }
    }).then(function () { paint(); dlg.open(); });
  }
  window.TlDub = { open: open, state: S, applyResult: applyResult, undo: undo, run: run, orig: orig, applyLips: applyLips, undoLips: undoLips, lips: lips };
})();
