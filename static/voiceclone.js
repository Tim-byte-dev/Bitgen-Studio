/* bitGen Studio — static/voiceclone.js (3.390.0): 🔊 CLONE A VOICE FOR A CHARACTER, ON A WAVEFORM YOU SELECT FROM (window.H3CharVoiceClone).
 * Tim (15 Dec, verbatim): "can we add voice clone to the character editor docker (omnigen) with the selectable waveform? to make it easier
 * to create a new voice". The character editor (Video docker ▸ a character ▸ ✏) has a 🔊 Voice tab (ext/videodock/characters.js):
 *   FROM        one of the character's own voice clips (GET /api/characters/<name>/file/<clip>), a project sound / video (/passets/…), or
 *               a file from this computer - drawn as a WAVEFORM
 *   SELECT      drag across it for the part to clone (10-30 s of clean speech clones best - it says so when shorter); a click clears it;
 *               ▶ Play plays the selection (or the whole clip), with a playhead; again = ■ Stop
 *   TRANSCRIPT  ⌶ Transcribe (faster-whisper on the selection - POST /api/asr/transcribe-upload) or typed - OmniVoice clones from the clip
 *               AND its exact words
 *   💾 Save     the selection cut on the PC (ffmpeg) and saved as a voice clone with the character's name (POST /api/tts/voices) and
 *               PICKED for it (POST /api/characters/voice/<name>) - its talk, the 👥 Room, the phone app speak with it
 *   ▶ Try it    a line in the new voice (POST /api/characters/speak) - OmniVoice loads the first time (a minute or two)
 * Settings ▸ Audio ▸ Voice clones and the SFX docker's 🧬 Clone a voice (ext/sfxdock/sfxclone.js - window.H3VoiceClone, which is why this
 * one is H3CharVoiceClone) still have their own (any voice name). Pure (Node: scripts/test-voiceclone390.js): playRange, selText,
 * voiceName, peaks.
 */
(function (root) {
  "use strict";
  /** what ▶ plays: the selection (when one) else the whole clip */
  function playRange(sel, dur) { return sel && sel.b - sel.a >= 0.05 ? { a: sel.a, b: sel.b, whole: false } : { a: 0, b: dur, whole: true }; }
  /** the selection said back ("3.20s → 18.75s (15.55s)" + the advice when short) */
  function selText(sel) {
    if (!sel) return "drag across the waveform to choose the part to clone";
    const d = sel.b - sel.a;
    return `${sel.a.toFixed(2)}s → ${sel.b.toFixed(2)}s (${d.toFixed(2)}s)` + (d < 3 ? " - short: 10-30 s of clean speech clones best" : d > 40 ? " - long: 10-30 s is plenty" : "");
  }
  /** the voice's name: the character's, in the letters a voice name may have (lib/tts.js VOICE_RE) */
  function voiceName(n) { return String(n || "").replace(/[^A-Za-z0-9._ -]+/g, "").trim().slice(0, 48) || "voice"; }
  /** one channel's samples -> n pairs [min, max] for drawing */
  function peaks(data, n) {
    const out = [], step = Math.max(1, Math.floor(data.length / n));
    for (let i = 0; i < n; i++) { let lo = 0, hi = 0; for (let j = i * step, e = Math.min(data.length, j + step); j < e; j++) { const v = data[j]; if (v < lo) lo = v; if (v > hi) hi = v; } out.push([lo, hi]); }
    return out;
  }
  const pure = { playRange, selText, voiceName, peaks };
  if (!root.document || !root.document.createElement) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  const doc = root.document;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  /** the picker inside host for character `name` (speaks = the name it goes by) */
  async function open(host, name, speaks) {
    if (!host) return null;
    const who = speaks || name;
    if (!name) { host.innerHTML = '<p class="hint">Save the character first - then give it a voice here.</p>'; return null; }
    host.innerHTML = `<div class="vcl" style="display:flex;flex-direction:column;gap:7px">
      <p class="hint" style="margin:0">Clone a voice for <b>${esc(who)}</b>: pick a clip, drag across the waveform for 10-30 s of clean speech, check the words, 💾 Save.
        <span class="vclnow"></span></p>
      <div style="display:flex;gap:6px;align-items:end;flex-wrap:wrap"><label class="f" style="flex:1;min-width:200px;margin:0">From<select class="vclsrc"></select></label>
        <label class="f" style="margin:0">…or a file<input class="vclfile" type="file" accept="audio/*,video/*,.m4a,.aac,.opus,.flac,.ogg,.wav,.mp3"></label></div>
      <canvas class="vclwave" height="96" style="width:100%;height:96px;display:block;border:1px solid var(--line);border-radius:6px;background:var(--ink);cursor:crosshair" aria-label="The waveform - drag to select"></canvas>
      <div style="display:flex;gap:6px;align-items:center"><span class="vclsel hint" style="flex:1">pick a clip</span>
        <button type="button" class="ghost vclplay" disabled>▶ Play</button></div>
      <div style="display:flex;gap:6px;align-items:end"><label class="f" style="flex:1;margin:0">What is said in the selection</label><button type="button" class="ghost vcltr" disabled>⌶ Transcribe</button></div>
      <textarea class="vcltext" rows="2" spellcheck="false" placeholder="Type exactly what is said, or ⌶ Transcribe"></textarea>
      <div style="display:flex;gap:6px;align-items:center"><span class="vclmsg hint" style="flex:1"></span>
        <button type="button" class="ghost vcltry">▶ Try it</button><button type="button" class="vclsave" style="border-color:var(--tiger);color:var(--tiger)" disabled>💾 Save as ${esc(who)}'s voice</button></div></div>`;
    const q = (k) => host.querySelector(k), S = { blob: null, fname: "", buf: null, sel: null, play: null, pk: null };
    const msg = (t, bad) => { q(".vclmsg").textContent = t || ""; q(".vclmsg").style.color = bad ? "#ff8a80" : ""; };
    // what it speaks with now
    try { const v = await api("/api/characters/voice/" + encodeURIComponent(name)); q(".vclnow").textContent = v.how === "none" ? "It has no voice yet." : `Now: ${v.voice ? '"' + v.voice + '"' : v.clip || v.how}${v.how === "clip" ? " (its clip, cloned each time)" : ""}.`; } catch (e) { /* fine */ }
    // the sources: its own clips, then the project's sounds and videos
    let clips = [];
    try { const L = (await api("/api/characters")).characters || []; const c = L.find((x) => x.name === name); clips = (c && c.voices) || []; } catch (e) { clips = []; }
    let A = { sound: [], video: [] }; try { if (typeof root.assets !== "undefined" && root.assets) A = root.assets; else if (typeof assets !== "undefined") A = assets; } catch (e) { /* none */ }   // eslint-disable-line no-undef
    const opts = [];
    clips.forEach((f) => opts.push({ v: "c:" + f, t: `🎭 ${who}'s clip - ${f.split("/").pop()}`, url: `/api/characters/${encodeURIComponent(name)}/file/${encodeURIComponent(f)}` }));
    ((A && A.sound) || []).forEach((a) => opts.push({ v: "s:" + a.name, t: "🔊 " + a.name, url: "/passets/sound/" + encodeURIComponent(a.name) }));
    ((A && A.video) || []).forEach((a) => opts.push({ v: "v:" + a.name, t: "🎬 " + a.name, url: "/passets/video/" + encodeURIComponent(a.name) }));
    q(".vclsrc").innerHTML = '<option value="">- pick a clip -</option>' + opts.map((o) => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join("");
    const cv = q(".vclwave");
    function draw() {
      const w = cv.clientWidth || 600, h = cv.height; cv.width = w; const g = cv.getContext("2d"); g.clearRect(0, 0, w, h);
      if (!S.buf) return;
      if (!S.pk || S.pk.length !== w) S.pk = peaks(S.buf.getChannelData(0), w);
      const css = getComputedStyle(doc.documentElement), tiger = css.getPropertyValue("--tiger").trim() || "#f59e2c", dim = css.getPropertyValue("--dim").trim() || "#9a917f";
      if (S.sel) { const x0 = S.sel.a / S.buf.duration * w, x1 = S.sel.b / S.buf.duration * w; g.fillStyle = tiger + "33"; g.fillRect(x0, 0, x1 - x0, h); }
      g.fillStyle = dim; const mid = h / 2;
      S.pk.forEach(([lo, hi], x) => { const inSel = S.sel && x >= S.sel.a / S.buf.duration * w && x <= S.sel.b / S.buf.duration * w; g.fillStyle = inSel ? tiger : dim; g.fillRect(x, mid + lo * mid, 1, Math.max(1, (hi - lo) * mid)); });
      if (S.play) { const t = S.play.a + (S.play.ctx.currentTime - S.play.t0); g.fillStyle = "#fff"; g.fillRect(t / S.buf.duration * w, 0, 1, h); }
    }
    async function show(blob, fname) {
      stop(); S.blob = blob; S.fname = fname || "clip"; S.sel = null; S.pk = null; msg("reading the clip…");
      try { const ctx = new (root.AudioContext || root.webkitAudioContext)(); S.buf = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close(); }
      catch (e) { S.buf = null; draw(); msg("⚠ that clip could not be read as sound", true); return; }
      q(".vclsel").textContent = selText(null) + ` · ${S.buf.duration.toFixed(1)} s`; q(".vclplay").disabled = false; q(".vcltr").disabled = false; q(".vclsave").disabled = false;
      msg(""); draw();
    }
    q(".vclsrc").onchange = async () => {
      const o = opts.find((x) => x.v === q(".vclsrc").value); if (!o) return; q(".vclfile").value = "";
      try { const r = await root.fetch(o.url); if (!r.ok) throw new Error("HTTP " + r.status); await show(await r.blob(), o.v.slice(2).split("/").pop()); } catch (e) { msg("⚠ " + e.message, true); }
    };
    q(".vclfile").onchange = () => { const f = q(".vclfile").files[0]; if (f) { q(".vclsrc").value = ""; show(f, f.name); } };
    // drag = select, a click = clear
    cv.addEventListener("pointerdown", (e) => {
      if (!S.buf) return; const r = cv.getBoundingClientRect(), tAt = (x) => Math.max(0, Math.min(S.buf.duration, (x - r.left) / r.width * S.buf.duration));
      const t0 = tAt(e.clientX); let moved = false; cv.setPointerCapture(e.pointerId);
      const mv = (ev) => { const t1 = tAt(ev.clientX); if (Math.abs(t1 - t0) < 0.02) return; moved = true; S.sel = { a: Math.min(t0, t1), b: Math.max(t0, t1) }; q(".vclsel").textContent = selText(S.sel); draw(); };
      const up = () => { cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); if (!moved) { S.sel = null; q(".vclsel").textContent = selText(null); draw(); } };
      cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up);
    });
    function stop() {
      if (!S.play) return; const p = S.play; S.play = null;
      try { p.src.onended = null; p.src.stop(); } catch (e) { /* ended */ } try { p.ctx.close(); } catch (e) { /* fine */ }
      q(".vclplay").textContent = "▶ Play"; draw();
    }
    q(".vclplay").onclick = () => {
      if (S.play) { stop(); return; } if (!S.buf) return;
      const ctx = new (root.AudioContext || root.webkitAudioContext)(), src = ctx.createBufferSource(), r = playRange(S.sel, S.buf.duration);
      src.buffer = S.buf; src.connect(ctx.destination); src.start(0, r.a, r.b - r.a);
      S.play = { ctx, src, a: r.a, t0: ctx.currentTime }; src.onended = () => { if (S.play && S.play.src === src) stop(); };
      q(".vclplay").textContent = "■ Stop"; const tick = () => { if (!S.play || S.play.src !== src) return; draw(); root.requestAnimationFrame(tick); }; tick();
    };
    const form = (extra) => { const fd = new root.FormData(); fd.append("file", S.blob, S.fname); if (S.sel) { fd.append("start", S.sel.a); fd.append("end", S.sel.b); } Object.keys(extra || {}).forEach((k) => fd.append(k, extra[k])); return fd; };
    q(".vcltr").onclick = async () => {
      const b = q(".vcltr"); b.disabled = true; msg("⌶ listening to the selection…");
      try { const r = await root.fetch("/api/asr/transcribe-upload", { method: "POST", body: form() }); const j = await r.json(); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
        q(".vcltext").value = j.text || ""; msg("✓ transcribed - check it reads exactly right"); } catch (e) { msg("⚠ " + e.message, true); }
      b.disabled = false;
    };
    q(".vclsave").onclick = async () => {
      if (!S.blob) return;
      if (!S.sel && S.buf && S.buf.duration > 40) { msg("drag across the waveform first - 10-30 s of clean speech", true); return; }
      if (!q(".vcltext").value.trim()) { msg("the words first - ⌶ Transcribe or type them (a clone without them comes out slurred)", true); return; }
      const vn = voiceName(name); msg("💾 saving…");
      try {
        const r = await root.fetch("/api/tts/voices", { method: "POST", body: form({ name: vn, text: q(".vcltext").value.trim() }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
        await api("/api/characters/voice/" + encodeURIComponent(name), { voice: vn });
        q(".vclnow").textContent = `Now: "${vn}".`; msg(`✓ ${who} speaks with it now - ▶ Try it`);
        try { root.dispatchEvent(new root.CustomEvent("h3voices", { detail: { voice: vn, character: name } })); } catch (e) { /* old */ }
      } catch (e) { msg("⚠ " + e.message, true); }
    };
    q(".vcltry").onclick = async () => {
      msg("▶ making a line - the first time the voice model loads (a minute or two)…");
      try {
        const go = () => api("/api/characters/speak", { name, text: `Hi, it's ${who}. This is my voice now - how does it sound?` });
        const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🔊 " + who + " is speaking", go) : await go();
        const a = new root.Audio("/passets/sound/" + encodeURIComponent(j.name)); a.play().catch(() => {}); msg("▶ " + j.name);
      } catch (e) { msg("⚠ " + e.message, true); }
    };
    root.addEventListener("resize", () => { S.pk = null; draw(); });
    return { state: () => S, show, stop };
  }
  root.H3CharVoiceClone = Object.assign({ open }, pure);
})(typeof window !== "undefined" ? window : globalThis);
