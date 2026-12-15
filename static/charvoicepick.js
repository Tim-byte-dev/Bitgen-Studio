/* bitGen Studio — static/charvoicepick.js (3.389.0): 🔊 A CHARACTER'S VOICE, PICKED OR DESCRIBED (window.H3CharVoicePick).
 * Tim (15 Dec): "can i add a voice to sam?" - the 🎭 list's right-click ▸ 🔊 Voice… (static/qpwho.js) opens this box:
 *   NOW         who it speaks as now (GET /api/characters/voice/<name>: a picked saved voice / a voice with its name / its voice clip /
 *               none)
 *   A SAVED     any voice from Settings ▸ Audio ▸ voices (GET /api/tts - clones and designed voices) - or "its own" (none picked)
 *   DESCRIBE    a new designed voice in OmniVoice's words: gender, age (child … elderly), pitch (very low … very high), whisper, an
 *               accent (american, british, australian, canadian, indian …) - saved under the character's name
 *   ▶ Try it    says a line in the voice now picked (POST /api/characters/speak) - the first time OmniVoice loads, which takes a while
 *   💾 Use it   POST /api/characters/voice/<name> {voice} or …/design {instruct}
 * Pure (Node: scripts/test-voice389.js): HINT, optionsHtml(voices, cur). */
(function (root) {
  "use strict";
  const HINT = "gender, age (child … elderly), pitch (very low … very high), whisper, accent (american, british, australian, canadian, indian …)";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** the saved voices as <option>s - the usable ones, "its own" first - pure */
  function optionsHtml(voices, cur) {
    const L = (voices || []).filter((v) => v && v.ok !== false && v.name);
    return `<option value=""${cur ? "" : " selected"}>(its own - a voice with its name, or its voice clip)</option>`
      + L.map((v) => `<option value="${esc(v.name)}"${v.name === cur ? " selected" : ""}>${esc(v.name)} - ${v.kind === "design" ? "described: " + esc(String(v.instruct || "").slice(0, 60)) : "cloned"}</option>`).join("");
  }
  const pure = { HINT, optionsHtml };
  if (!root.document || !root.document.createElement) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  const HOW = { picked: "the saved voice picked for it", named: "the saved voice with its name", clip: "its own voice clip (cloned)", none: "no voice yet" };
  let audio = null;
  function dlg() {
    let d = $("cvpDlg"); if (d) return d;
    d = doc.createElement("dialog"); d.id = "cvpDlg"; d.className = "h3dlg";
    d.innerHTML = `<form method="dialog" style="min-width:440px;max-width:560px;display:flex;flex-direction:column;gap:9px">
      <h3 id="cvpTitle" style="margin:0">🔊 Voice</h3>
      <div id="cvpNow" class="dim" style="font-size:12px"></div>
      <label style="display:flex;flex-direction:column;gap:3px">A saved voice <select id="cvpSel"></select></label>
      <label style="display:flex;flex-direction:column;gap:3px">…or describe a new one <input id="cvpDesc" type="text" maxlength="200" placeholder="female, middle-aged, moderate pitch, australian accent"></label>
      <div class="dim" style="font-size:11px">In OmniVoice's words: ${esc(HINT)}. A description is saved as a voice with the character's name.</div>
      <div id="cvpMsg" style="font-size:12px;min-height:16px"></div>
      <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" class="ghost" id="cvpTry">▶ Try it</button><button type="button" id="cvpUse">💾 Use it</button><button type="button" class="ghost" id="cvpClose">Close</button></div>
    </form>`;
    doc.body.appendChild(d);
    $("cvpClose").onclick = () => { stopAudio(); d.close(); };
    d.addEventListener("close", stopAudio);
    return d;
  }
  function stopAudio() { if (audio) { try { audio.pause(); } catch (e) { /* fine */ } audio = null; } }
  const msg = (t, bad) => { const m = $("cvpMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8a80" : ""; } };
  async function now(name) {
    try { const v = await api("/api/characters/voice/" + encodeURIComponent(name)); $("cvpNow").textContent = `Speaks with: ${HOW[v.how] || v.how}${v.voice ? ` ("${v.voice}")` : v.clip ? ` (${v.clip})` : ""}`; return v; }
    catch (e) { $("cvpNow").textContent = "⚠ " + e.message; return {}; }
  }
  async function open(name, speaks) {
    const d = dlg(); $("cvpTitle").textContent = `🔊 ${name}'s voice`; $("cvpDesc").value = ""; msg("");
    const [v, t] = await Promise.all([now(name), api("/api/tts").catch(() => ({ voices: [] }))]);
    $("cvpSel").innerHTML = optionsHtml(t.voices || [], v.how === "picked" ? v.voice : "");
    const use = async () => {
      const desc = $("cvpDesc").value.trim();
      const r = desc ? await api(`/api/characters/voice/${encodeURIComponent(name)}/design`, { instruct: desc }) : await api(`/api/characters/voice/${encodeURIComponent(name)}`, { voice: $("cvpSel").value });
      await now(name); return r;
    };
    $("cvpUse").onclick = async () => { try { await use(); msg(`✓ ${speaks || name} speaks with it now - ▶ Try it to hear it`); } catch (e) { msg("⚠ " + e.message, true); } };
    $("cvpTry").onclick = async () => {
      stopAudio();
      try {
        if ($("cvpDesc").value.trim() || $("cvpSel").value !== ((await api("/api/characters/voice/" + encodeURIComponent(name))).voice || "")) await use();
        msg("▶ making the line - the first time the voice model loads, which can take a minute or two…");
        const go = () => api("/api/characters/speak", { name, text: `Hi Tim, it's ${speaks || name}. This is how I sound - what do you reckon?` });
        const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🔊 " + (speaks || name) + " is speaking", go) : await go();
        audio = new root.Audio("/passets/sound/" + encodeURIComponent(j.name)); audio.play().catch(() => {}); msg(`▶ ${speaks || name}: "${j.name}"`);
      } catch (e) { msg("⚠ " + e.message, true); }
    };
    if (!d.open) d.showModal();
    return d;
  }
  root.H3CharVoicePick = Object.assign({ open }, pure);
})(typeof window !== "undefined" ? window : globalThis);
