/* pcneural.js — 3.54.0: THE NEURAL SET'S AI HALF + THE NEURAL MENU (IMAGE-EDITOR-GAP Round 2 item 8), window.PCNeural.
 *
 * Tim (verbatim): "great, lets do the next round"
 *
 * Filter ▸ Neural ▸ holds the whole set:
 *   JPEG Clean-up…, Photo Restoration…, Skin Smoothing…   on the pixels, instant (filters7.js)
 *   ✨ Colorize…        a black-and-white (or faded) photo given natural colour by your EDIT model on this computer;
 *                       your words steer it ("her dress is dark red", "a blue 1950s car"); ☐ Period colours (muted, as a
 *                       colour photo of its time would be)
 *   ✨ Smart Portrait…  a face changed by sliders - Happiness, Age, Head turn, Gaze, Light from, Hair - each slider's
 *                       amount turned into words for the edit model ("smiling slightly", "about 10 years older" …),
 *                       the same person, clothes and background kept
 *   ✨ Depth Blur…      what you click stays sharp, the rest blurred by its distance (pcdepthblur.js)
 * The ✨ edit runs go through ⏳ Pending like every AI run; each result is a new layer. With a selection only that part
 * is changed. No edit model picked = it says so (the editor's ✏ Edit style).
 * Pure (Node: scripts/test-ie35400.js): colorizePrompt(o), portraitPrompt(o), amountWord(v), PORTRAIT.
 */
(function (root) {
  "use strict";
  /** how strongly a slider value (0..100 either way) reads */
  function amountWord(v) { const a = Math.abs(+v || 0); return a < 8 ? "" : a < 35 ? "slightly " : a < 70 ? "" : "very "; }
  function colorizePrompt(o) {
    const w = String((o && o.words) || "").trim();
    return "Colorize this black and white photo with natural, realistic colours"
      + (o && o.period ? " - the muted colours of a colour photograph of its own time" : "")
      + ". Keep every detail, face, shape and the lighting exactly as they are; only add colour."
      + (w ? " " + w.replace(/\s*\.?\s*$/, ".") : "");
  }
  // [id, label, min, max, the words for a value below 0, the words above 0]
  const PORTRAIT = [
    ["happy", "Happiness", -100, 100, (v) => `make the person look ${amountWord(v)}sad`, (v) => `make the person ${amountWord(v)}smile`],
    ["age", "Age", -100, 100, (v) => `make the person look about ${Math.max(3, Math.round(Math.abs(v) / 4))} years younger`, (v) => `make the person look about ${Math.max(3, Math.round(v / 4))} years older`],
    ["turn", "Head turn", -100, 100, (v) => `turn the head ${amountWord(v)}to the left`, (v) => `turn the head ${amountWord(v)}to the right`],
    ["gaze", "Gaze", -100, 100, (v) => `have the eyes look ${amountWord(v)}to the left`, (v) => `have the eyes look ${amountWord(v)}to the right`],
    ["light", "Light from", -100, 100, (v) => `light the face ${amountWord(v)}more from the left`, (v) => `light the face ${amountWord(v)}more from the right`],
    ["hair", "Hair", -100, 100, (v) => `make the hair ${amountWord(v)}thinner and shorter`, (v) => `make the hair ${amountWord(v)}fuller and thicker`],
  ];
  /** the sliders -> one instruction for the edit model ("" when every slider is at 0) */
  function portraitPrompt(o) {
    const parts = [];
    for (const [id, , , , lo, hi] of PORTRAIT) { const v = +((o || {})[id]) || 0; if (Math.abs(v) < 8) continue; parts.push(v < 0 ? lo(v) : hi(v)); }
    if (!parts.length) return "";
    const s = parts.join(", ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ". Keep the same person and identity, the same clothes, framing and background; a natural photograph.";
  }

  function install(E) {
    const S = E.S, doc = E.doc || root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.neural." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.neural." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    const editStyle = () => { const el = doc.getElementById("ieEditStyle"); return el ? el.value : ""; };
    function edit(prompt, label) {
      if (!S.w) return say("open a picture first"), null;
      if (!E.runAI) return say("the AI is not connected (reload the page)"), null;
      if (!editStyle()) return say(`${label}: pick an edit model first (the ✨ panel's ✏ Edit style) - it does this on this computer`), null;
      const req = { mode: "edit", prompt, editStyle: editStyle(), into: false, whole: !(E.hasSel && E.hasSel()), direct: true, keep: E.layer && E.layer(), label };
      E.runAI(req);
      say(`${label}: sent to the edit model${E.hasSel && E.hasSel() ? " (in the selection)" : ""} - the result comes in as a new layer`);
      return req;
    }
    const colorize = (o) => { store.set("colorize", o || {}); return edit(colorizePrompt(o || {}), "🎨 colorize"); };
    const portrait = (o) => { const p = portraitPrompt(o || {}); store.set("portrait", o || {}); if (!p) return say("✨ Smart Portrait: move a slider first"), null; return edit(p, "🙂 smart portrait"); };
    const esc = (t) => String(t).replace(/[<&"]/g, (c) => ({ "<": "&lt;", "&": "&amp;", '"': "&quot;" }[c]));
    function colorizeDialog() {
      if (!S.w) return say("open a picture first"), null;
      const last = store.get("colorize", { words: "", period: false });
      return E.ui.dialog("✨ Colorize", `
        <div class="kxrow"><span>Your words</span><input id="nzWords" type="text" value="${esc(last.words || "")}" placeholder="optional - her dress is dark red, a blue car …" style="flex:1"></div>
        <div class="kxrow"><label><input type="checkbox" id="nzPeriod"${last.period ? " checked" : ""}> Period colours (muted, as a colour photo of its time)</label></div>
        <div class="kxrow" style="color:var(--pc-dim)">Your edit model adds the colour on this computer - every detail and face is kept. ${E.hasSel && E.hasSel() ? "Only the selection is coloured." : ""} The result is a new layer.</div>`,
        (d) => { colorize({ words: d.querySelector("#nzWords").value, period: d.querySelector("#nzPeriod").checked }); }, { okLabel: "✨ Colorize" });
    }
    function portraitDialog() {
      if (!S.w) return say("open a picture first"), null;
      const last = store.get("portrait", {});
      const row = ([id, label, min, max]) => `<div class="kxrow"><span style="min-width:6.5em">${label}</span><input type="range" class="nzP" data-id="${id}" min="${min}" max="${max}" value="${+last[id] || 0}" style="flex:1"><b class="nzV" data-id="${id}" style="min-width:2.5em;text-align:right">${+last[id] || 0}</b></div>`;
      return E.ui.dialog("✨ Smart Portrait", PORTRAIT.map(row).join("") + `
        <div class="kxrow" style="color:var(--pc-dim)" id="nzSay"></div>
        <div class="kxrow"><button type="button" class="ghost" id="nzZero">Reset</button></div>`,
        (d) => { const o = {}; d.querySelectorAll(".nzP").forEach((r) => { o[r.dataset.id] = +r.value; }); return portrait(o) ? true : false; },
        { okLabel: "✨ Change", init(d) {
          const sayIt = () => { const o = {}; d.querySelectorAll(".nzP").forEach((r) => { o[r.dataset.id] = +r.value; }); d.querySelector("#nzSay").textContent = portraitPrompt(o) || "Move a slider - each one becomes words for your edit model."; };
          d.querySelectorAll(".nzP").forEach((r) => { r.oninput = () => { d.querySelector(`.nzV[data-id="${r.dataset.id}"]`).textContent = r.value; sayIt(); }; });
          d.querySelector("#nzZero").onclick = () => { d.querySelectorAll(".nzP").forEach((r) => { r.value = 0; d.querySelector(`.nzV[data-id="${r.dataset.id}"]`).textContent = "0"; }); sayIt(); };
          sayIt();
        } });
    }
    E.neural = { colorize, portrait, colorizeDialog, portraitDialog, edit };
    if (E.ui && E.ui.addCmd) {
      const on = { enabled: () => !!S.w };
      E.ui.addCmd("neural.colorize", "✨ Colorize…", "", () => colorizeDialog(), on);
      E.ui.addCmd("neural.portrait", "✨ Smart Portrait…", "", () => portraitDialog(), on);
      E.ui.addCmd("neural.depthblur", "✨ Depth Blur…", "", () => (E.depthBlur ? E.depthBlur.open() : say("Depth Blur is not loaded (reload the page)")), on);
      // into Filter ▸ Neural (filters7's three are already there - the menu is built from the filters' own `sub`)
      const F = (E.ui.MENUS || []).find((m) => m[0] === "Filter");
      const sub = F && F[1].find((x) => x && x.label === "Neural");
      if (sub) sub.items.push(E.ui.sep, "neural.colorize", "neural.portrait", "neural.depthblur");
      else if (F) F[1].push({ label: "Neural", items: ["neural.colorize", "neural.portrait", "neural.depthblur"] });
    }
  }
  const api = { amountWord, colorizePrompt, PORTRAIT, portraitPrompt, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCNeural = api;
})(typeof window !== "undefined" ? window : globalThis);
