/* pcrestyle.js — 3.53.0: ✨ RESTYLE WITH AN INTENSITY SLIDER (IMAGE-EDITOR-GAP Round 2 item 7), window.PCRestyle.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2).
 *
 * Image ▸ ✨ Restyle…: the picture (or the selection) drawn again in another style, with your image model on this
 * computer. Pick a look - Watercolour, Oil painting, Pencil sketch, Ink and wash, Anime, Comic book, Pixel art,
 * Cinematic, Vintage film, Clay 3D, Stained glass, Neon - or write your own words (they go after the look), and set
 * the INTENSITY: low keeps the picture almost as it is with a touch of the style, high lets the style take it over.
 * ☐ Keep the composition holds Intensity at 70 % or less (shapes and faces stay where they are). Each result is a new
 * layer (through ⏳ Pending like every AI run) - hide or delete it like any layer.
 * Pure (Node: scripts/test-ie35300.js): LOOKS, promptFor(look, words), strengthFor(intensity, keep).
 */
(function (root) {
  "use strict";
  const LOOKS = [
    ["watercolour", "Watercolour", "a watercolour painting, soft washes of colour, paper texture, gentle bleeding edges"],
    ["oil", "Oil painting", "an oil painting, visible brush strokes, rich colour, canvas texture"],
    ["pencil", "Pencil sketch", "a graphite pencil sketch, fine hatching, white paper"],
    ["ink", "Ink and wash", "an ink and wash drawing, bold black lines, grey washes"],
    ["anime", "Anime", "an anime illustration, clean line art, cel shading, bright colours"],
    ["comic", "Comic book", "a comic book illustration, inked outlines, halftone dots, flat colours"],
    ["pixel", "Pixel art", "pixel art, a small limited palette, crisp square pixels"],
    ["cinematic", "Cinematic", "a cinematic film still, dramatic lighting, rich contrast, colour graded"],
    ["vintage", "Vintage film", "a vintage film photograph, faded colours, grain, soft light"],
    ["clay", "Clay 3D", "a clay 3D render, soft matte modelling clay, studio light"],
    ["glass", "Stained glass", "a stained glass window, lead lines between bright glass pieces"],
    ["neon", "Neon", "a neon-lit night scene, glowing neon colours, deep shadows"],
  ];
  /** the words the model gets: the look, then your own words, and "keep what is there" */
  function promptFor(look, words) {
    const L = LOOKS.find((x) => x[0] === look), w = String(words || "").trim();
    const style = [L ? L[2] : "", w].filter(Boolean).join(", ");
    return (style ? "the same picture as " + style : "the same picture") + ", the same subjects, layout and composition";
  }
  /** Intensity (5..95 %) -> the Refine strength; ☐ Keep the composition = at most 70 */
  function strengthFor(intensity, keep) { const v = Math.max(5, Math.min(95, Math.round(+intensity || 50))); return keep ? Math.min(70, v) : v; }

  function install(E) {
    const S = E.S, doc = E.doc || root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.restyle." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.restyle." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    function run(o) {
      if (!S.w) return say("open a picture first"), null;
      if (!E.runAI) return say("the AI is not connected (reload the page)"), null;
      const look = o.look || "watercolour", strength = strengthFor(o.intensity, o.keep !== false), prompt = promptFor(look, o.words);
      const name = (LOOKS.find((x) => x[0] === look) || [0, "own words"])[1];
      store.set("last", { look, intensity: +o.intensity || 50, keep: o.keep !== false, words: o.words || "" });
      const req = { mode: "refine", strength, prompt, direct: true, keep: E.layer && E.layer(), label: "🎨 " + name + " " + strength + " %" };
      E.runAI(req);
      say(`🎨 restyling as ${name} at ${strength} %${E.hasSel && E.hasSel() ? " in the selection" : ""} - the result comes in as a new layer`);
      return req;
    }
    function dialog() {
      if (!S.w) return say("open a picture first"), null;
      const last = store.get("last", { look: "watercolour", intensity: 50, keep: true, words: "" });
      const esc = (t) => String(t).replace(/[<&"]/g, (c) => ({ "<": "&lt;", "&": "&amp;", '"': "&quot;" }[c]));
      return E.ui.dialog("✨ Restyle", `
        <div class="kxrow"><span>Look</span><select id="rsLook">${LOOKS.map(([v, l]) => `<option value="${v}"${v === last.look ? " selected" : ""}>${l}</option>`).join("")}<option value=""${!last.look ? " selected" : ""}>Only my words</option></select></div>
        <div class="kxrow"><span>Your words</span><input id="rsWords" type="text" value="${esc(last.words || "")}" placeholder="optional - added to the look (autumn colours, at night …)" style="flex:1"></div>
        <div class="kxrow"><span>Intensity</span><input id="rsInt" type="range" min="5" max="95" value="${last.intensity}" style="flex:1"><b id="rsIntV" style="min-width:3em;text-align:right">${last.intensity} %</b></div>
        <div class="kxrow"><label><input type="checkbox" id="rsKeep"${last.keep !== false ? " checked" : ""}> Keep the composition (Intensity at most 70 %)</label></div>
        <div class="kxrow" style="color:var(--pc-dim)">Low = a touch of the look, high = the look takes over. ${E.hasSel && E.hasSel() ? "Only the selection is restyled." : "The whole picture is restyled - select an area first to restyle just that."} Your image model, on this computer; the result is a new layer.</div>`,
        (d) => { run({ look: d.querySelector("#rsLook").value, words: d.querySelector("#rsWords").value, intensity: +d.querySelector("#rsInt").value, keep: d.querySelector("#rsKeep").checked }); },
        { okLabel: "✨ Restyle", init(d) { const r = d.querySelector("#rsInt"), v = d.querySelector("#rsIntV"); r.oninput = () => { v.textContent = r.value + " %"; }; } });
    }
    E.restyle = { run, dialog };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("image.restyle", "✨ Restyle…", "", () => dialog(), { enabled: () => !!S.w }, ["Image", "image.relight"]);
  }

  const api = { LOOKS, promptFor, strengthFor, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCRestyle = api;
})(typeof window !== "undefined" ? window : globalThis);
