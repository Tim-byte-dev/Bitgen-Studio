/* bitGen Studio — static/roleplay.js (3.421.0): 🎭 IMMERSIVE ROLEPLAY in the chats (window.H3Roleplay).
 * Tim (16 Dec, verbatim): "for the roleplay, can we have the sound fx made instead of the character describing, like instead of say the car
 * wheels are screeching, have a sfx of the car wheels screeching, or its raining, have the sfx play" and "make the roleplay immersive".
 *   🎭 the switch (on by default, remembered; beside 📷 📹 in the ✨ quick prompt and the prompt chat): the talk asks the character to stay
 *   in the scene and to put sounds as cues (lib/roleplay.js - the request's `immersive`); its answer comes back with `sfx` cues.
 *   react(name, j)  its words spoken in its own voice (H3CharVoice - the 🔊 switch; the *🔊 …* marks are not read out) and its sounds
 *                   played: POST /api/roleplay/sfx -> from the project's 🔊 SFX library at once, or made (Stable Audio Open - the
 *                   models checked first: H3ModelsFound, ⬇ Download / Cancel) and played when ready. A one-shot (tyres screeching)
 *                   plays where it falls in the words (spread over how long they take to say) - if it is made too late (> 45 s) it
 *                   is kept for next time instead; a lasting sound (rain - "loop") plays softly under the talk, fading into the next
 *                   one; [SFX: stop], 🎭 off or another character = quiet.
 *   Pure (scripts/test-roleplay421.js): KEY, unspoken, delayOf.
 */
(function (root) {
  "use strict";
  const KEY = "h3.immersive";
  /** the words to say out loud - its sound marks out */
  function unspoken(text) { return String(text || "").replace(/\*🔊[^*]*\*/g, " ").replace(/[ \t]+/g, " ").replace(/\s+([.,!?])/g, "$1").trim(); }
  /** when a one-shot plays (ms after the answer shows): where it falls in the words - at the voice's pace (~14 letters a second) when it
   *  speaks, else a quick read (~60), at most 12 s */
  function delayOf(at, voiced) { return Math.min(12000, Math.max(0, Math.round((+at || 0) / (voiced ? 14 : 60) * 1000))); }
  const pure = { KEY, unspoken, delayOf };
  if (!root.document || !root.document.createElement) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const doc = root.document;
  const on = () => { try { return root.localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } };
  const log = (t) => { try { if (typeof root.logLine === "function") root.logLine(t); } catch (e) { /* fine */ } };
  let loop = null, loopKey = "", gen = 0, declinedAt = 0;
  const playing = new Set();
  function fade(a, to, ms, done) {
    const from = a.volume, t0 = Date.now();
    (function step() { const k = Math.min(1, (Date.now() - t0) / ms); try { a.volume = from + (to - from) * k; } catch (e) { /* fine */ } if (k < 1) root.setTimeout(step, 50); else if (done) done(); })();
  }
  function stopLoop() { if (!loop) return; const a = loop; loop = null; loopKey = ""; fade(a, 0, 1200, () => { try { a.pause(); } catch (e) { /* fine */ } }); }
  function stop() { gen++; stopLoop(); for (const a of playing) { try { a.pause(); } catch (e) { /* fine */ } } playing.clear(); }
  function setOn(b) { try { root.localStorage.setItem(KEY, b ? "1" : "0"); } catch (e) { /* fine */ } if (!b) stop(); root.dispatchEvent(new CustomEvent("h3immersive", { detail: { on: !!b } })); }
  function playOnce(url) { const a = new root.Audio(url); a.volume = 0.9; playing.add(a); a.onended = a.onerror = () => playing.delete(a); a.play().catch(() => playing.delete(a)); return a; }
  function playLoop(url, key) {
    if (loopKey === key && loop) return;
    stopLoop();
    const a = new root.Audio(url); a.loop = true; a.volume = 0; loop = a; loopKey = key;
    a.play().then(() => fade(a, 0.35, 1500)).catch(() => { if (loop === a) { loop = null; loopKey = ""; } });
  }
  const post = async (u, b) => { const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const sleep = (ms) => new Promise((ok) => root.setTimeout(ok, ms));
  /** the models a made sound needs - asked once (Cancel = none made for a few minutes) */
  async function modelsOk() {
    if (Date.now() - declinedAt < 5 * 60000) return false;
    if (!root.H3ModelsFound || !root.H3ModelsFound.ensure) return true;
    let need = null; try { need = await (await root.fetch("/api/roleplay/needs")).json(); } catch (e) { return true; }
    const ok = await root.H3ModelsFound.ensure({ files: (need && need.files) || [], from: "🎭 Roleplay sounds (Stable Audio Open)" });
    if (!ok) declinedAt = Date.now();
    return ok;
  }
  /** the cues of one answer -> heard (t0 = when the answer showed) */
  async function sounds(cues, voiced) {
    const my = ++gen, t0 = Date.now(), list = (cues || []).slice(0, 4);
    if (list.some((c) => c.stop)) stopLoop();
    const want = list.filter((c) => !c.stop); if (!want.length) return [];
    let got; try { got = (await post("/api/roleplay/sfx", { cues: want.map((c) => ({ text: c.text, loop: !!c.loop })) })).sounds || []; } catch (e) { log("[🎭] the sounds: " + (e.message || e)); return []; }
    if (got.some((s) => !s.ready) && !(await modelsOk())) { log("[🎭] the sound models are not here - the sounds that were not made before stay silent"); got = got.filter((s) => s.ready); }
    const heard = [];
    await Promise.all(got.map(async (s, i) => {
      const cue = want.find((c) => c.text === s.text) || want[i] || {}, due = t0 + delayOf(cue.at, voiced);
      let url = s.url;
      if (!s.ready) {
        for (let n = 0; n < 240 && !url; n++) {   // up to 8 minutes for a made one
          await sleep(2000); if (my !== gen && !s.loop) return;
          let st = null; try { st = await (await root.fetch("/api/roleplay/sfx/" + encodeURIComponent(s.key))).json(); } catch (e) { st = null; }
          if (st && st.error) { log("[🎭] " + s.text + ": " + st.error); return; }
          if (st && st.ready) url = st.url;
        }
        if (!url) return;
      }
      if (!on()) return;
      if (s.loop) { if (my === gen || !loop) { playLoop(url, s.key); heard.push(s.text); } return; }
      if (Date.now() - t0 > 45000) { log("[🎭] \"" + s.text + "\" was made - it plays the next time"); return; }
      const wait = due - Date.now(); if (wait > 0) await sleep(wait);
      if (my !== gen || !on()) return;
      playOnce(url); heard.push(s.text);
    }));
    return heard;
  }
  /** an answer: its words in its voice, its sounds */
  function react(name, j) {
    if (!on() || !j) return Promise.resolve([]);
    const text = unspoken(j.reply != null ? j.reply : j.text), voiced = !!(root.H3CharVoice && root.H3CharVoice.on && root.H3CharVoice.on());
    if (voiced && text && name && !j.spoken) root.H3CharVoice.say(name, text);   // 3.447.0: already said sentence by sentence as it streamed
    return sounds(j.sfx || [], voiced);
  }
  /** the 🎭 switch for a bar */
  function button(cls, id) {
    const b = doc.createElement("button"); b.type = "button"; b.className = "ghost " + (cls || ""); if (id) b.id = id;
    const paint = () => { const o = on(); b.textContent = "🎭"; b.style.opacity = o ? "1" : ".45"; b.setAttribute("aria-pressed", String(o));
      b.title = o ? "🎭 Immersive - they stay in the scene, speak in their own voice, and sounds play instead of being described (rain, tyres screeching …) - click: off" : "🎭 Immersive is off - click: they stay in the scene, speak, and sounds play"; b.setAttribute("aria-label", b.title.split(" - ")[0]); };
    b.onclick = () => setOn(!on()); root.addEventListener("h3immersive", paint); paint(); return b;
  }
  root.H3Roleplay = Object.assign({}, pure, { on, setOn, react, sounds, stop, stopLoop, button, looping: () => loopKey });
})(typeof window !== "undefined" ? window : globalThis);
