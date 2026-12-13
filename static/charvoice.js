/* bitGen Studio — static/charvoice.js (3.372.0): 🔊 CHARACTERS SPEAK THEIR REPLIES IN THEIR OWN VOICES (window.H3CharVoice).
 * Tim (14 Dec): "characters speaking their own voices". say(name, text) queues one line; the lines are spoken ONE AT A TIME in the order
 * they came (POST /api/characters/speak - routes/characterVoice.js: the character's picked / same-named saved voice, else its own voice
 * clip cloned), each played when it is ready and kept in the project's Sound assets. on() / setOn(b): the 🔊 switch (remembered, on by
 * default). A character with no voice is said ONCE ("… has no voice yet") and then left silent. stop() empties the queue and stops
 * the one playing. Used by the 👥 Room (each reply) and the 🏛 council (each seat's answer).
 * Pure (Node: scripts/test-charvoice372.js): KEY. */
(function (root) {
  "use strict";
  const KEY = "h3.charVoice";
  const pure = { KEY };
  if (!root.document || !root.document.createElement) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const q = [], told = new Set(); let busy = false, audio = null, gen = 0;
  const on = () => { try { return root.localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } };
  const setOn = (b) => { try { root.localStorage.setItem(KEY, b ? "1" : "0"); } catch (e) { /* fine */ } if (!b) stop(); root.dispatchEvent(new CustomEvent("h3charvoice", { detail: { on: !!b } })); };
  const log = (t) => { try { if (typeof root.logLine === "function") root.logLine(t); } catch (e) { /* fine */ } };
  function say(name, text) { if (!on() || !name || !String(text || "").trim()) return; q.push({ name, text: String(text), g: gen }); pump(); }
  async function pump() {
    if (busy) return; busy = true;
    try {
      while (q.length) {
        const it = q.shift(); if (it.g !== gen) continue;
        let j = null;
        try {
          const r = await root.fetch("/api/characters/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: it.name, text: it.text }) });
          j = await r.json(); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
        } catch (e) { if (!told.has(it.name)) { told.add(it.name); log("[🔊] " + it.name + ": " + (e.message || e)); } continue; }
        if (it.g !== gen || !on()) continue;
        await new Promise((ok) => {
          audio = new root.Audio("/passets/sound/" + encodeURIComponent(j.name)); audio.dataset.vizName = j.name;
          audio.onended = audio.onerror = () => ok(); audio.play().catch(() => ok());
        });
        audio = null;
        if (typeof root.refreshAssets === "function") try { root.refreshAssets(); } catch (e) { /* fine */ }
      }
    } finally { busy = false; }
  }
  function stop() { gen++; q.length = 0; if (audio) { try { audio.pause(); } catch (e) { /* fine */ } audio = null; } }
  /** a 🔊 toggle button for a bar (its state follows the switch everywhere) */
  function button(extra) {
    const b = root.document.createElement("button"); b.type = "button"; b.className = "ghost gbtn" + (extra ? " " + extra : "");
    const paint = () => { b.textContent = on() ? "🔊" : "🔇"; b.title = on() ? "The characters speak their replies in their own voices (their voice clip, or a saved voice) - click: quiet" : "Quiet - click: the characters speak their replies in their own voices"; };
    b.onclick = () => setOn(!on()); root.addEventListener("h3charvoice", paint); paint(); return b;
  }
  root.H3CharVoice = Object.assign({}, pure, { say, stop, on, setOn, button, queued: () => q.length, speaking: () => busy });
})(typeof window !== "undefined" ? window : globalThis);
