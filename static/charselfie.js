/* bitGen Studio — static/charselfie.js (3.403.0): 🤳 / 🎥 A SELFIE FROM A SPECIALIST (window.H3Selfie) - shared by the ✨ quick prompt
 * (static/quickchat.js) and the prompt docker's chat (ext/promptdock/pttalk.js).
 * Tim (16 Dec, verbatim): "when talking to a specialist, can we add a selfie button and a video selfie button to the prompt chat (icon only
 * buttons) use the styles that are set in the prompt docker. get the llm to generate the pictures or videos. use the characters photo as
 * reference image or their refmod if it exists."
 *   take(name, kind, o)   1. POST /api/characters/selfie - the character's own LLM writes what it says + the prompt (lib/characterSelfie.js)
 *                         2. o.onSay(line) - its words in the chat at once
 *                         3. the prompt docker's Generate makes it with the style picked there for pictures / videos (generateFrom - the
 *                            same path as ✨ Generate); window.H3GenOnce rides with that render's queue item: while IT is sent, her first
 *                            picture is first in the reference dock (then out again - index.html generateOne) and `character` goes with a
 *                            video (/api/generate -> her RefMod spliced into an H3 graph). A picture style that takes references uses
 *                            her photo; a text-only picture style has only the words (and its own LoRAs) to go on.
 *                         4. o.onMedia([output names]) when the render is done (the page's h3:generated event)
 *   mediaHtml(names)      the picture / video under the message (pure)
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function mediaHtml(names) {
    return (names || []).slice(0, 4).map((n) => { const u = "/outputs/" + encodeURIComponent(String(n)); return /\.(mp4|webm|mov|mkv)$/i.test(n)
      ? `<video class="selfiemedia" src="${esc(u)}" controls playsinline preload="metadata" style="display:block;max-width:100%;max-height:320px;border-radius:8px;margin-top:6px"></video>`
      : `<a href="${esc(u)}" target="_blank" rel="noopener" class="selfielink"><img class="selfiemedia" src="${esc(u)}" alt="selfie" style="display:block;max-width:100%;max-height:320px;border-radius:8px;margin-top:6px"></a>`; }).join("");
  }
  const pure = { mediaHtml };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, pending = [];
  /* her photo as a reference-dock entry - NOT put in the dock here: it rides with the render's queue item and generateOne (index.html)
     puts it first while THAT item is sent, then takes it out (a queue busy with other renders never sees it) */
  async function photoRef(url, name) {
    if (!url) return null;
    try {
      const r = await root.fetch(url); if (!r.ok) return null;
      const blob = await r.blob(), file = new File([blob], String(name || "photo.png").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 60) || "photo.png", { type: blob.type || "image/png" });
      return { file, url: URL.createObjectURL(file), subject: 1, role: "person", roleOther: "", fromSelfie: true };
    } catch (e) { return null; }
  }
  async function take(name, kind, o) {
    const x = o || {}, k = kind === "video" ? "video" : "image";
    if (typeof root.generateFrom !== "function") throw new Error("the prompt docker is not here - its Generate makes the selfie");
    const r = await root.fetch("/api/characters/selfie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, kind: k, turns: x.turns || [], llm_file: x.llm_file || "" }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { const e = new Error(j.error || "HTTP " + r.status); e.need = j.need; throw e; }
    if (x.onSay) x.onSay(j.say, j);
    const ref = await photoRef(j.photo, j.photoName);
    root.H3GenOnce = { character: j.name, ref, selfie: k };   // runGenerate hands it to the queue item(s) it makes
    pending.push({ text: j.prompt, gm: k, onMedia: x.onMedia, at: Date.now() }); if (pending.length > 12) pending.shift();
    try { await root.generateFrom(k, j.prompt, { queue: true }); } finally { root.H3GenOnce = null; }   // 3.405.0: queued even mid-render
    return j;
  }
  doc.addEventListener("h3:generated", async (e) => {
    const d = e.detail || {}; if (d.status !== "done") return;
    const t = String(d.text || "").trim(), i = pending.findIndex((p) => p.gm === d.mode && t && (p.text === t || p.text.includes(t) || t.includes(p.text)));
    if (i < 0) return;
    const p = pending.splice(i, 1)[0];
    let outs = []; try { const jj = await (await root.fetch("/api/jobs/" + encodeURIComponent(d.job))).json(); outs = ((jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]) || []).filter(Boolean).map(String); } catch (er) { outs = []; }
    if (p.onMedia) p.onMedia(outs.filter((n) => /\.(png|jpe?g|webp|mp4|webm|mov|mkv)$/i.test(n)));
  });
  root.H3Selfie = Object.assign({ take }, pure);
})(typeof window !== "undefined" ? window : globalThis);
