/* bitGen Studio — ext/synthdock/synthmap.js (3.268.0): 🎛 THE KEY MAP (window.H3SynthMap) - the Edit Booth's own map for a MIDI keyboard.
 * Tim: "for this sketch make it 100% compatible with bitgen studio edit booth. allow user to assign keys on the synth station 49 to
 * samples select by the user for those keys, macro buttons, etc".
 *   🎛 Map (the top bar) opens it. A key map belongs to a keyboard: "Akai SynthStation 49" is picked by itself when the MIDI input's
 *   name has bitGen-Synth (the 🎹 Wi-Fi adapter's rtpMIDI session) or SynthStation in it; "Any keyboard" otherwise; ＋ your own.
 *   🎓 Learn   press 🎓, then a key, a pad or a button on the keyboard - what it sent is that line's trigger: a note, a CC (a button or
 *              a knob: on when it goes up past half), a program change, a SysEx message or Start / Continue / Stop. The keyboard's
 *              makers do not say what its buttons send - 🎓 does not need to know. "last in" shows every message as it comes.
 *   🔊 Sample  any sound the booth has (the kit, 📂 My samples, the project's SFX, the Sound assets, songs) - ▸ one shot, ✋ while
 *              held, 🔁 a loop on / off; its volume, its pitch (semitones), harder = louder or not
 *   ⚡ Action  a button of the booth: the timeline (▶ ⏮ ● ⟳ ⚑ 💾), the looper (▶ ⏺), octave ⬇ ⬆, patch ◀ ▶, 🎙, ⏺, ⏹ all off, 🕒,
 *              ↶ ↷, a drum pad (1-16), ⏹ the mapped samples
 *   🧩 Macro   several actions one after the other, each with a wait (ms) before it
 *   ⇶ Samples onto keys   pick sounds, press the first key - one sound a key, up from it
 *   A mapped key / button does not play the synth (tick "+ synth" to have both). ⏸ turns the map off without losing it.
 *   The SynthStation's ◀ ▶ octave buttons change the notes its keys send - learn a key with the octave you will play it in.
 * Saved on the server (lib/synthMaps.js, routes/synth.js /api/synth/maps). synthdock.js hands every MIDI message to take() first.
 * Pure (Node: scripts/test-synthmap326800.js): noteName, parse, srcOf, matches, edge, describe, cleanMap, cleanAll, pickProfile,
 * spread, actionOf, ACTIONS, BUILTIN.
 */
(function (root) {
  "use strict";
  var NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  function noteName(n) { return NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); }
  var RT = { 250: "Start", 251: "Continue", 252: "Stop" };
  function hex(d, max) { var s = []; for (var i = 0; i < d.length && i < (max || 24); i++) s.push(("0" + (d[i] & 255).toString(16)).slice(-2)); return s.join(" ") + (d.length > (max || 24) ? " …" : ""); }
  /** a MIDI message (bytes) -> {t: on | off | cc | pc | sx | rt | tick | bend | at, ch 1-16 (0 = none), n, v} */
  function parse(d) {
    if (!d || !d.length) return null;
    var st = d[0] & 255;
    if (st === 0xf0) return { t: "sx", ch: 0, n: hex(d), v: 127 };
    if (st >= 0xf8) return RT[st] ? { t: "rt", ch: 0, n: st, v: 127 } : { t: "tick", ch: 0, n: st, v: 0 };
    if (st < 0x80 || st >= 0xf0) return { t: "tick", ch: 0, n: st, v: 0 };
    var hi = st & 0xf0, ch = (st & 0x0f) + 1, a = d.length > 1 ? d[1] & 127 : 0, b = d.length > 2 ? d[2] & 127 : 0;
    if (hi === 0x90) return b > 0 ? { t: "on", ch: ch, n: a, v: b } : { t: "off", ch: ch, n: a, v: 0 };
    if (hi === 0x80) return { t: "off", ch: ch, n: a, v: 0 };
    if (hi === 0xb0) return { t: "cc", ch: ch, n: a, v: b };
    if (hi === 0xc0) return { t: "pc", ch: ch, n: a, v: 127 };
    if (hi === 0xe0) return { t: "bend", ch: ch, n: 0, v: (b << 7) | a };
    return { t: "at", ch: ch, n: a, v: b };
  }
  /** what 🎓 takes from a message (a press only - a note off, a CC going down, clock, pitch bend: nothing) */
  function srcOf(ev) {
    if (!ev) return null;
    if (ev.t === "on") return { t: "note", ch: ev.ch, n: ev.n };
    if (ev.t === "cc" && ev.v > 0) return { t: "cc", ch: ev.ch, n: ev.n };
    if (ev.t === "pc") return { t: "pc", ch: ev.ch, n: ev.n };
    if (ev.t === "sx") return { t: "sx", ch: 0, n: ev.n };
    if (ev.t === "rt") return { t: "rt", ch: 0, n: ev.n };
    return null;
  }
  /** is the message this trigger's? (ch 0 = any channel) */
  function matches(src, ev) {
    if (!src || !ev) return false;
    if (src.ch && ev.ch && src.ch !== ev.ch) return false;
    if (src.t === "note") return (ev.t === "on" || ev.t === "off") && ev.n === src.n;
    if (src.t === "cc") return ev.t === "cc" && ev.n === src.n;
    if (src.t === "pc") return ev.t === "pc" && ev.n === src.n;
    if (src.t === "sx") return ev.t === "sx" && ev.n === src.n;
    if (src.t === "rt") return ev.t === "rt" && ev.n === src.n;
    return false;
  }
  /** press / release (prev = the CC's value before; a CC is on above half) */
  function edge(src, ev, prev) {
    if (src.t === "note") return ev.t === "on" ? "press" : "release";
    if (src.t === "cc") { var was = (prev || 0) >= 64, is = ev.v >= 64; return is && !was ? "press" : !is && was ? "release" : null; }
    return "press";
  }
  function describe(src) {
    if (!src) return "(not learnt yet)";
    var c = src.ch ? " · ch " + src.ch : "";
    if (src.t === "note") return "🎹 " + noteName(src.n) + " (note " + src.n + ")" + c;
    if (src.t === "cc") return "🎚 CC " + src.n + c;
    if (src.t === "pc") return "🔢 program " + src.n + c;
    if (src.t === "sx") return "🧾 SysEx " + String(src.n).slice(0, 23) + (String(src.n).length > 23 ? "…" : "");
    if (src.t === "rt") return "⏯ " + (RT[src.n] || src.n);
    return "?";
  }
  /* the booth's buttons a key can press (id, words, the element it clicks | null = done here) */
  var ACTIONS = [
    ["The timeline", [["tl.play", "▶ / ⏸ play the timeline", "syTPlay"], ["tl.start", "⏮ back to the start", "syTStart"], ["tl.rec", "● record onto the timeline", "syTRec"], ["tl.loop", "⟳ the timeline's loop on / off", "syTLoop"], ["tl.mark", "⚑ a marker at the playhead", "syTMark"], ["tl.save", "💾 save the timeline", "syTSave"]]],
    ["The looper", [["lp.play", "▶ / ⏹ the loop", "syPlay"], ["lp.rec", "⏺ record the looper", "syLRec"], ["pads.rec", "⏺ pads into the loop", "syPadRec"]]],
    ["The keyboard", [["oct.down", "⬇ an octave down", null], ["oct.up", "⬆ an octave up", null], ["patch.prev", "◀ the patch before", "syPrev"], ["patch.next", "▶ the next patch", "syNext"], ["sample", "🎙 sample it", "sySample"], ["rec", "⏺ record what you play", "syRec"], ["panic", "⏹ every note off", "syPanic"]]],
    ["The booth", [["click", "🕒 the metronome on / off", "syClick"], ["undo", "↶ undo", "syUndo"], ["redo", "↷ redo", "syRedo"], ["map.stop", "⏹ stop the mapped samples", null]]],
    ["The drum pads", (function () { var a = []; for (var i = 1; i <= 16; i++) a.push(["pad." + i, "🥁 pad " + i, null]); return a; })()]
  ];
  function actionOf(id) { for (var g = 0; g < ACTIONS.length; g++) for (var i = 0; i < ACTIONS[g][1].length; i++) if (ACTIONS[g][1][i][0] === id) return ACTIONS[g][1][i]; return null; }
  var BUILTIN = [{ id: "synthstation49", name: "Akai SynthStation 49", match: ["bitGen-Synth", "SynthStation"] }, { id: "any", name: "Any keyboard", match: [] }];
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var SND = /^(kit|my|sfx|snd|out):(?!\.+$)[^\u0000-\u001f<>\/\\]{1,250}$/;   // 3.521.0: ".." inside a name is fine
  var uidN = 0;
  function uid() { uidN++; return "m" + Date.now().toString(36) + uidN.toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function cleanSrc(s) {
    if (!s || typeof s !== "object") return null;
    var t = ["note", "cc", "pc", "sx", "rt"].indexOf(s.t) >= 0 ? s.t : null; if (!t) return null;
    var ch = clamp(Math.round(+s.ch) || 0, 0, 16);
    if (t === "sx") { var h = String(s.n || "").toLowerCase(); return /^f0( [0-9a-f]{2}){1,23}( …)?$/.test(h) ? { t: t, ch: 0, n: h } : null; }
    if (t === "rt") return RT[+s.n] ? { t: t, ch: 0, n: +s.n } : null;
    var n = Math.round(+s.n); return Number.isFinite(n) && n >= 0 && n <= 127 ? { t: t, ch: ch, n: n } : null;
  }
  function cleanTo(o) {
    o = o && typeof o === "object" ? o : {};
    if (o.k === "act") return { k: "act", act: actionOf(o.act) ? o.act : "tl.play" };
    if (o.k === "mac") {
      var st = (Array.isArray(o.steps) ? o.steps : []).slice(0, 24).map(function (x) { return { act: actionOf(x && x.act) ? x.act : "tl.play", wait: clamp(Math.round(+(x && x.wait)) || 0, 0, 10000) }; });
      return { k: "mac", steps: st.length ? st : [{ act: "tl.play", wait: 0 }] };
    }
    return { k: "snd", snd: SND.test(String(o.snd || "")) ? String(o.snd) : "kit:clap", mode: ["one", "hold", "loop"].indexOf(o.mode) >= 0 ? o.mode : "one",
             vol: Number.isFinite(+o.vol) ? clamp(+o.vol, 0, 1) : 0.85, pitch: Number.isFinite(+o.pitch) ? clamp(Math.round(+o.pitch), -24, 24) : 0, vel: o.vel !== false };
  }
  function cleanMap(m) { m = m && typeof m === "object" ? m : {}; return { id: /^[\w-]{1,40}$/.test(String(m.id || "")) ? String(m.id) : uid(), src: cleanSrc(m.src), to: cleanTo(m.to), thru: !!m.thru }; }
  /** the saved maps, always with the two built-in keyboards (their maps kept), ids unique */
  function cleanAll(j) {
    j = j && typeof j === "object" ? j : {};
    var seen = {}, out = [];
    (Array.isArray(j.profiles) ? j.profiles : []).slice(0, 40).forEach(function (p) {
      if (!p || typeof p !== "object") return;
      var id = /^[\w-]{1,40}$/.test(String(p.id || "")) ? String(p.id) : null; if (!id || seen[id]) return; seen[id] = 1;
      var b = BUILTIN.filter(function (x) { return x.id === id; })[0];
      out.push({ id: id, name: b ? b.name : String(p.name || id).replace(/[\u0000-\u001f<>]/g, "").slice(0, 60) || id, match: b ? b.match.slice() : (Array.isArray(p.match) ? p.match : []).map(String).filter(Boolean).slice(0, 6).map(function (x) { return x.slice(0, 60); }),
                maps: (Array.isArray(p.maps) ? p.maps : []).slice(0, 300).map(cleanMap) });
    });
    BUILTIN.forEach(function (b) { if (!seen[b.id]) out.push({ id: b.id, name: b.name, match: b.match.slice(), maps: [] }); });
    var rank = function (p) { for (var k = 0; k < BUILTIN.length; k++) if (BUILTIN[k].id === p.id) return k; return BUILTIN.length; };
    out = out.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return rank(a[0]) - rank(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });   // the built-ins first, yours in their order
    var ids = out.map(function (p) { return p.id; });
    return { v: 1, profiles: out, cur: j.cur === "auto" || ids.indexOf(j.cur) < 0 ? "auto" : j.cur, on: j.on !== false };
  }
  /** the keyboard's map: the one picked, else (auto) the first whose words are in the input's name, else "Any keyboard" */
  function pickProfile(all, inputName, cur) {
    var ps = (all && all.profiles) || [];
    if (cur && cur !== "auto") { var p = ps.filter(function (x) { return x.id === cur; })[0]; if (p) return p; }
    var nm = String(inputName || "").toLowerCase();
    if (nm) for (var i = 0; i < ps.length; i++) if (ps[i].match.some(function (w) { return nm.indexOf(String(w).toLowerCase()) >= 0; })) return ps[i];
    return ps.filter(function (x) { return x.id === "any"; })[0] || ps[0] || null;
  }
  /** ⇶ one sound a key, up from the first note */
  function spread(first, snds, ch) {
    return (snds || []).filter(function (s) { return SND.test(String(s)); }).slice(0, 128 - first).map(function (s, i) { return cleanMap({ src: { t: "note", ch: ch || 0, n: first + i }, to: { k: "snd", snd: s, mode: "one", vol: 0.85, pitch: 0, vel: true } }); });
  }
  var pure = { noteName: noteName, parse: parse, srcOf: srcOf, matches: matches, edge: edge, describe: describe, cleanMap: cleanMap, cleanAll: cleanAll, pickProfile: pickProfile, spread: spread, actionOf: actionOf, ACTIONS: ACTIONS, BUILTIN: BUILTIN };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  var doc = root.document; if (!doc) return;
  var $ = function (id) { return doc.getElementById(id); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var O = null, M = cleanAll(null), S = { learn: null, last: null, input: "", cc: {}, voices: {}, press: {}, loaded: false, saveT: 0, fired: 0, spread: false };
  function prof() { return pickProfile(M, S.input, M.cur); }
  function msg(t, bad) { if (O && O.msg) O.msg(t, bad); }
  function save() {
    root.clearTimeout(S.saveT);
    S.saveT = root.setTimeout(function () {
      root.fetch("/api/synth/maps", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(M) }).then(function (r) { if (!r.ok) msg("🎛 the key map could not be saved", true); }, function () { msg("🎛 the key map could not be saved", true); });
    }, 250);
  }
  function load() {
    return root.fetch("/api/synth/maps").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (j) { M = cleanAll(j); S.loaded = true; render(); return M; });
  }
  /* ---- playing ---- */
  function stopVoice(id, fade) {
    var v = S.voices[id]; if (!v) return; delete S.voices[id];
    var c = O.ctx(), t = c.currentTime;
    v.forEach(function (x) { try { x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(x.g.gain.value, t); x.g.gain.linearRampToValueAtTime(0, t + (fade || 0.04)); x.s.stop(t + (fade || 0.04) + 0.01); } catch (e) { /* gone */ } });
    paintPlaying();
  }
  function stopAll() { Object.keys(S.voices).forEach(function (id) { stopVoice(id, 0.03); }); }
  function playSnd(m, vel) {
    var to = m.to, c = O.ctx();
    if (to.mode === "loop" && S.voices[m.id]) { stopVoice(m.id); return; }
    var press = S.press[m.id] = (S.press[m.id] || 0) + 1;
    O.loop.buffer(to.snd).then(function (b) {
      if (to.mode === "hold" && S.press[m.id] !== press) return;   // 3.521.0: let go before the sound was read - it played on by itself
      var s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; s.playbackRate.value = Math.pow(2, to.pitch / 12); s.loop = to.mode === "loop";
      g.gain.value = to.vol * (to.vel ? Math.max(0.05, vel) : 1);
      s.connect(g); g.connect(O.dest()); s.start(c.currentTime + 0.003);
      var list = S.voices[m.id] || (S.voices[m.id] = []); list.push({ s: s, g: g });
      if (list.length > 8) { var old = list.shift(); try { old.s.stop(); } catch (e) { /* gone */ } }
      s.onended = function () { var l = S.voices[m.id]; if (!l) return; S.voices[m.id] = l.filter(function (x) { return x.s !== s; }); if (!S.voices[m.id].length) delete S.voices[m.id]; paintPlaying(); };
      paintPlaying();
    }).catch(function (e) { msg("🎛 " + e.message, true); });
  }
  function act(id, vel) {
    var a = actionOf(id); if (!a) return false;
    if (id === "oct.down" || id === "oct.up") { if (O.octave) O.octave(id === "oct.up" ? 1 : -1); return true; }
    if (id === "map.stop") { stopAll(); return true; }
    if (/^pad\.\d+$/.test(id)) { if (root.H3SynthPads) { O.ctx(); root.H3SynthPads.hit(+id.slice(4) - 1, vel == null ? 0.9 : vel); } return true; }
    var b = $(a[2]); if (!b || b.disabled) return false;
    b.click(); return true;
  }
  function macro(steps, vel) {
    var i = 0;
    (function next() { if (i >= steps.length) return; var s = steps[i++]; root.setTimeout(function () { act(s.act, vel); next(); }, s.wait || 0); })();
  }
  function run(m, e, ev) {
    if (e === "press") { S.fired++; flashRow(m.id); }
    var vel = ev.t === "on" ? ev.v / 127 : 1;
    if (m.to.k === "snd") { if (e === "press") playSnd(m, vel); else if (m.to.mode === "hold") { S.press[m.id] = (S.press[m.id] || 0) + 1; stopVoice(m.id); } return; }
    if (e !== "press") return;
    if (m.to.k === "act") act(m.to.act, vel); else macro(m.to.steps, vel);
  }
  /** synthdock.js hands every message here first; true = it was the map's (the synth does not play it) */
  function take(d, inputName) {
    var ev = parse(d); if (!ev || ev.t === "tick") return false;
    if (inputName != null && String(inputName) !== S.input) { S.input = String(inputName); S.last = ev; render(); }   // another keyboard = maybe another map
    S.last = ev; paintLast();
    if (S.learn === "first") {   // ⇶: the first key
      var s1 = srcOf(ev); if (!s1) return ev.t !== "off";
      S.learn = null; if (s1.t === "note") { var f1 = $("syMapFirst"); if (f1) f1.value = s1.n; msg("🎛 the first key: " + noteName(s1.n)); }
      return true;
    }
    if (S.learn) {
      var src = srcOf(ev); if (!src) return ev.t !== "off";
      var p = prof();
      if (S.learn === "new") { var m = cleanMap({ src: src, to: { k: "snd", snd: lastSnd() } }); p.maps.push(m); S.learn = null; save(); render(); msg("🎛 " + describe(src) + " learnt - pick what it does"); }
      else { var mm = p.maps.filter(function (x) { return x.id === S.learn; })[0]; if (mm) mm.src = src; S.learn = null; save(); render(); msg("🎛 " + describe(src) + " learnt"); }
      return true;
    }
    if (!M.on) return false;
    var p2 = prof(); if (!p2) return false;
    var hit = false, own = false, key = ev.ch + ":" + ev.n, prev = S.cc[key];
    p2.maps.forEach(function (m) {
      if (!matches(m.src, ev)) return;
      hit = true; if (!m.thru) own = true;
      var e = edge(m.src, ev, prev); if (e) run(m, e, ev);
    });
    if (ev.t === "cc") S.cc[key] = ev.v;
    return hit && own;
  }
  function lastSnd() { var p = prof(); for (var i = p.maps.length - 1; i >= 0; i--) if (p.maps[i].to.k === "snd") return p.maps[i].to.snd; return "kit:clap"; }
  /* ---- the panel ---- */
  function opt(v, t, sel) { return '<option value="' + esc(v) + '"' + (v === sel ? " selected" : "") + ">" + esc(t) + "</option>"; }
  function soundOpts(cur) {
    var C = root.H3SynthCore, h = '<optgroup label="Built-in kit">', have = {};
    (C && C.KIT || []).forEach(function (k) { h += opt("kit:" + k[0], k[1], cur); have["kit:" + k[0]] = 1; });
    h += "</optgroup>";
    var pre = { my: 1, sfx: 1, snd: 1, out: 1 };
    ((O && O.sources && O.sources()) || []).forEach(function (g) {
      if (!g.items || !g.items.length || !pre[g.id]) return;
      h += '<optgroup label="' + esc(g.name) + '">' + g.items.slice(0, 400).map(function (it) { have[g.id + ":" + it.name] = 1; return opt(g.id + ":" + it.name, it.name, cur); }).join("") + "</optgroup>";
    });
    if (cur && !have[cur]) h += opt(cur, (O && O.loop ? O.loop.sndName(cur) : cur) + " (missing)", cur);
    return h;
  }
  function actOpts(cur) { return ACTIONS.map(function (g) { return '<optgroup label="' + esc(g[0]) + '">' + g[1].map(function (a) { return opt(a[0], a[1], cur); }).join("") + "</optgroup>"; }).join(""); }
  function toHtml(m) {
    var to = m.to;
    if (to.k === "snd") return '<select data-f="snd" title="The sound">' + soundOpts(to.snd) + '</select><select data-f="mode" title="How it plays">' + opt("one", "▸ one shot", to.mode) + opt("hold", "✋ while held", to.mode) + opt("loop", "🔁 loop on / off", to.mode) + "</select>"
      + '<label title="Volume">🔊<input type="range" data-f="vol" min="0" max="1" step="0.05" value="' + to.vol + '"></label><label title="Pitch (semitones)">♯<input type="number" data-f="pitch" min="-24" max="24" value="' + to.pitch + '" style="width:44px"></label>'
      + '<label title="Hit harder = louder"><input type="checkbox" data-f="vel"' + (to.vel ? " checked" : "") + "> vel</label>";
    if (to.k === "act") return '<select data-f="act" title="The button it presses">' + actOpts(to.act) + "</select>";
    return '<span class="symacro">' + to.steps.map(function (s, i) { return '<span class="symstep">' + (i ? '<input type="number" data-f="wait" data-s="' + i + '" min="0" max="10000" step="50" value="' + s.wait + '" title="Wait (ms) before this step">ms ' : "") + '<select data-f="sact" data-s="' + i + '">' + actOpts(s.act) + "</select>" + (to.steps.length > 1 ? '<b class="syx" data-f="sdel" data-s="' + i + '" title="Take this step out">✕</b>' : "") + "</span>"; }).join(" → ")
      + ' <button type="button" class="ghost" data-f="sadd" title="＋ a step">＋</button></span>';
  }
  function rowHtml(m) {
    return '<div class="symrow' + (S.voices[m.id] ? " playing" : "") + (S.learn === m.id ? " learning" : "") + '" data-id="' + esc(m.id) + '">'
      + '<button type="button" class="ghost symsrc" data-f="learn" title="🎓 Learn: click, then press the key / pad / button">' + (S.learn === m.id ? "🎓 press it…" : esc(describe(m.src))) + "</button>"
      + '<select data-f="ch" title="Which channel (any = all)">' + opt("0", "any ch", String(m.src ? m.src.ch : 0)) + (function () { var h = ""; for (var c = 1; c <= 16; c++) h += opt(String(c), "ch " + c, String(m.src ? m.src.ch : 0)); return h; })() + "</select>"
      + '<select data-f="k" title="What it does">' + opt("snd", "🔊 Sample", m.to.k) + opt("act", "⚡ Action", m.to.k) + opt("mac", "🧩 Macro", m.to.k) + "</select>"
      + '<span class="symto">' + toHtml(m) + "</span>"
      + '<label title="Play the synth too"><input type="checkbox" data-f="thru"' + (m.thru ? " checked" : "") + "> + synth</label>"
      + '<button type="button" class="ghost" data-f="test" title="Try it">▶</button><button type="button" class="ghost" data-f="del" title="Take this line out">🗑</button></div>';
  }
  function render() {
    var box = $("syMap"); if (!box || !box.classList.contains("on")) return;
    var p = prof(), sel = $("syMapProf");
    if (sel) sel.innerHTML = opt("auto", "⚙ by the MIDI input (" + (pickProfile(M, S.input, "auto") || {}).name + ")", M.cur) + M.profiles.map(function (x) { return opt(x.id, x.name + " (" + x.maps.length + ")", M.cur); }).join("") + opt("+new", "＋ a key map of your own…", "");
    var del = $("syMapDel"); if (del) del.disabled = BUILTIN.some(function (b) { return b.id === p.id; });
    var t = $("syMapTitle"); if (t) t.textContent = p.name;
    var on = $("syMapOn"); if (on) { on.textContent = M.on ? "⏸ Map on" : "▶ Map off"; on.classList.toggle("on", M.on); }
    var rows = $("syMapRows");
    if (rows) rows.innerHTML = p.maps.length ? p.maps.map(rowHtml).join("") : '<div class="symempty">Nothing mapped on the ' + esc(p.name) + ' yet - 🎓 Learn, then press a key, a pad or a button on it; or ⇶ put samples on keys.</div>';
    var sp = $("syMapSpreadBox"); if (sp) sp.style.display = S.spread ? "" : "none";
    var l = $("syMapLearn"); if (l) { l.classList.toggle("on", S.learn === "new"); l.textContent = S.learn === "new" ? "🎓 press a key, pad or button…" : "🎓 Learn a new one"; }
    paintLast();
  }
  function paintLast() {
    var l = $("syMapLast"); if (!l) return;
    var e = S.last, sx = e && srcOf(e);
    l.textContent = (S.input ? S.input + " · " : "") + "last in: " + (!e ? "—" : sx ? describe(sx) + (e.t === "on" || e.t === "cc" ? " = " + e.v : "") : e.t === "off" ? "note off " + noteName(e.n) : e.t === "cc" ? "🎚 CC " + e.n + " = " + e.v : e.t === "bend" ? "pitch bend " + e.v : e.t);
  }
  function paintPlaying() { var rows = doc.querySelectorAll("#syMapRows .symrow"); for (var i = 0; i < rows.length; i++) rows[i].classList.toggle("playing", !!S.voices[rows[i].getAttribute("data-id")]); }
  function flashRow(id) { var r = doc.querySelector('#syMapRows .symrow[data-id="' + id + '"]'); if (!r) return; r.classList.remove("hit"); void r.offsetWidth; r.classList.add("hit"); }
  function mapOf(el) { var r = el.closest(".symrow"); if (!r) return null; var id = r.getAttribute("data-id"); return prof().maps.filter(function (m) { return m.id === id; })[0] || null; }
  function change(e) {
    var el = e.target, f = el.getAttribute("data-f"), m = mapOf(el); if (!m || !f) return;
    var to = m.to;
    if (f === "ch") { if (m.src && m.src.t !== "sx" && m.src.t !== "rt") m.src.ch = +el.value; }
    else if (f === "k") { m.to = cleanTo({ k: el.value, snd: lastSnd() }); save(); render(); return; }
    else if (f === "snd") to.snd = el.value;
    else if (f === "mode") { if (S.voices[m.id]) stopVoice(m.id); to.mode = el.value; }
    else if (f === "vol") to.vol = +el.value;
    else if (f === "pitch") to.pitch = Math.max(-24, Math.min(24, Math.round(+el.value) || 0));
    else if (f === "vel") to.vel = el.checked;
    else if (f === "act") to.act = el.value;
    else if (f === "sact") to.steps[+el.getAttribute("data-s")].act = el.value;
    else if (f === "wait") to.steps[+el.getAttribute("data-s")].wait = Math.max(0, Math.min(10000, Math.round(+el.value) || 0));
    else if (f === "thru") m.thru = el.checked;
    save();
  }
  function click(e) {
    var el = e.target.closest("[data-f]"); if (!el || el.tagName === "SELECT" || el.tagName === "INPUT") return;
    var f = el.getAttribute("data-f"), m = mapOf(el); if (!m) return;
    var p = prof();
    if (f === "learn") { S.learn = S.learn === m.id ? null : m.id; render(); return; }
    if (f === "del") { stopVoice(m.id); p.maps = p.maps.filter(function (x) { return x !== m; }); save(); render(); return; }
    if (f === "test") { O.ctx(); var fake = m.src && m.src.t === "note" ? { t: "on", v: 100 } : { t: "cc", v: 127 }; run(m, "press", fake); if (m.to.k === "snd" && m.to.mode === "hold") root.setTimeout(function () { S.press[m.id] = (S.press[m.id] || 0) + 1; stopVoice(m.id); }, 700); return; }
    if (f === "sadd") { m.to.steps.push({ act: "tl.play", wait: 200 }); save(); render(); return; }
    if (f === "sdel") { m.to.steps.splice(+el.getAttribute("data-s"), 1); save(); render(); return; }
  }
  function show(v) {
    var box = $("syMap"), b = $("syMapBtn"); if (!box) return false;
    var want = v == null ? !box.classList.contains("on") : !!v;
    box.classList.toggle("on", want); if (b) b.classList.toggle("on", want);
    if (!want) { S.learn = null; S.spread = false; }
    if (want) { if (!S.loaded) load(); else render(); }
    return want;
  }
  function spreadGo() {
    var list = $("syMapSnds"), first = Math.max(0, Math.min(127, Math.round(+$("syMapFirst").value) || 48));
    var snds = list ? [].slice.call(list.selectedOptions || []).map(function (o) { return o.value; }) : [];
    if (!snds.length) { msg("🎛 pick the sounds first (Ctrl / Shift + click for several)", true); return 0; }
    var p = prof(), add = spread(first, snds, 0);
    p.maps = p.maps.filter(function (m) { return !(m.src && m.src.t === "note" && add.some(function (a) { return a.src.n === m.src.n; })); }).concat(add);
    S.spread = false; save(); render();
    msg("🎛 " + add.length + " sounds on " + noteName(first) + " - " + noteName(first + add.length - 1) + " of the " + p.name);
    return add.length;
  }
  function wire() {
    var box = $("syMap"); if (!box || box.dataset.wired) return;
    box.dataset.wired = "1";
    on("syMapBtn", function () { show(); });
    on("syMapClose", function () { show(false); });
    on("syMapLearn", function () { S.learn = S.learn === "new" ? null : "new"; render(); });
    on("syMapOn", function () { M.on = !M.on; if (!M.on) stopAll(); save(); render(); });
    on("syMapSpread", function () { S.spread = !S.spread; render(); var l = $("syMapSnds"); if (S.spread && l) l.innerHTML = soundOpts(null).replace(/<option[^>]*\(missing\)<\/option>/, ""); });
    on("syMapSpreadGo", spreadGo);
    on("syMapFirstLearn", function () { S.learn = "first"; msg("🎛 press the first key"); });
    on("syMapDel", function () {
      var p = prof(); if (BUILTIN.some(function (b) { return b.id === p.id; })) return;
      var ask = typeof root.appConfirm === "function" ? root.appConfirm("🗑 Delete the key map " + p.name + "?") : Promise.resolve(root.confirm("Delete the key map " + p.name + "?"));
      Promise.resolve(ask).then(function (y) { if (!y) return; M.profiles = M.profiles.filter(function (x) { return x !== p; }); M.cur = "auto"; save(); render(); });
    });
    $("syMapProf").addEventListener("change", function (e) {
      var v = e.target.value;
      if (v !== "+new") { M.cur = v; stopAll(); save(); render(); return; }
      var ask = typeof root.askText === "function" ? root.askText("🎛 A key map", "Its name (a keyboard, a set of sounds …):", "My keyboard") : Promise.resolve(root.prompt ? root.prompt("Its name:", "My keyboard") : null);
      Promise.resolve(ask).then(function (n) {
        n = String(n || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60); if (!n) { render(); return; }
        var id = "u" + Date.now().toString(36); M.profiles.push({ id: id, name: n, match: S.input ? [S.input] : [], maps: [] }); M.cur = id; save(); render();
      });
    });
    var rows = $("syMapRows");
    rows.addEventListener("change", change); rows.addEventListener("input", function (e) { if (e.target.getAttribute("data-f") === "vol") change(e); });
    rows.addEventListener("click", click);
    box.addEventListener("keydown", function (e) { e.stopPropagation(); });   // typing here never plays the synth's computer keys
  }
  function on(id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); }
  /** init({ctx(), dest(), loop (H3SynthLoop: buffer, sndName), msg(), sources(), octave(d)}) - synthdock.js */
  function init(o) { O = o; wire(); load(); }
  root.H3SynthMap = Object.assign({ init: init, take: take, show: show, load: load, spreadGo: spreadGo, stopAll: stopAll, act: act,
    learn: function (id) { S.learn = id || "new"; render(); return S.learn; },
    set: function (j) { M = cleanAll(j); S.loaded = true; render(); save(); return M; },
    info: function () { var p = prof(); return { profile: p && p.id, name: p && p.name, cur: M.cur, on: M.on, maps: p ? p.maps.length : 0, all: JSON.parse(JSON.stringify(M)), learning: S.learn, input: S.input, last: S.last, playing: Object.keys(S.voices), fired: S.fired }; } }, pure);
})(typeof window !== "undefined" ? window : globalThis);
