/* pclightai.js — 3.52.0: THE ☼ LIGHT ADJUSTMENT LAYER'S AI HALF (IMAGE-EDITOR-GAP Round 2 item 6), window.PCLightAI.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2: "+ the Light adjustment layer's AI half").
 *
 * A ☼ Light adjustment layer (3.45.0 - exposure, contrast, highlights, shadows, whites, blacks) gets, in Properties:
 *   ✨ Auto           the six settings worked out for the picture under the layer - the middle tones to a natural
 *                     brightness, the brightest and darkest parts to the ends without clipping, deep shadows opened,
 *                     blown highlights brought back. Only what the layer's MASK shows counts: put it on the subject first
 *                     and Auto lights the subject, not the sky behind it. One undo step.
 *   ✨ Subject        the layer's mask = the picture's main subject (Select Subject - the AI matte when installed,
 *   ✨ Background     else built in) or everything but it, so the light changes only there. ⬜ Everywhere = no mask.
 * Also Layer ▸ ✨ Light on the Subject… (a new Light layer masked to the subject, then ✨ Auto for it).
 * Pure (Node: scripts/test-ie35200.js): lumPercentiles(rgba, weight, ps), bisect(f, lo, hi, target, steps), autoLight(rgba,
 * w, h, weight, applyFn), TARGET.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const TARGET = { mid: 118, white: 246, black: 8, p95: 236, p10: 28 };
  const ZERO = () => ({ exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0 });
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /** the brightness percentiles (0..255) of the pixels, each weighted by weight[i] (0..255, null = all) and alpha */
  function lumPercentiles(d, weight, ps) {
    const H = new Float64Array(256); let n = 0;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const wt = (weight ? weight[j] / 255 : 1) * (d[i + 3] / 255); if (wt <= 0.02) continue;
      H[Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])] += wt; n += wt;
    }
    const out = {};
    for (const p of ps) {
      if (!n) { out[p] = 128; continue; }
      let acc = 0, v = 255; const goal = n * p / 100;
      for (let k = 0; k < 256; k++) { acc += H[k]; if (acc >= goal) { v = k; break; } }
      out[p] = v;
    }
    return out;
  }
  /** the x in lo..hi where f(x) reaches target (f rising or falling - found from the ends), `steps` halvings */
  function bisect(f, lo, hi, target, steps) {
    const up = f(hi) >= f(lo);
    for (let i = 0; i < (steps || 12); i++) { const m = (lo + hi) / 2, v = f(m); if ((v < target) === up) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /** the Light layer's six settings for this picture (rgba w x h, weight = the mask or null; applyFn = the Light
   *  adjustment's own maths (s, w, h, params) -> rgba) */
  function autoLight(d, w, h, weight, applyFn) {
    const run = (p) => applyFn(d, w, h, Object.assign(ZERO(), p));
    const pc = (p, ps) => lumPercentiles(run(p), weight, ps);
    const cur = ZERO();
    const before = lumPercentiles(d, weight, [0.5, 10, 50, 95, 99.5]);
    // exposure: the middle tones to a natural brightness (a little leeway each way is kept as it is)
    if (Math.abs(before[50] - TARGET.mid) > 12) cur.exposure = Math.round(clamp(bisect((x) => pc({ exposure: x }, [50])[50], -2.5, 2.5, TARGET.mid, 12), -2.5, 2.5) * 20) / 20;
    // deep shadows opened, blown highlights brought back
    let st = pc(cur, [10, 95]);
    if (st[10] < TARGET.p10) cur.shadows = Math.round(clamp((TARGET.p10 - st[10]) * 1.6, 0, 60));
    if (st[95] > TARGET.p95) cur.highlights = -Math.round(clamp((st[95] - TARGET.p95) * 3, 0, 70));
    // the ends: the brightest to near white, the darkest to near black - neither clipped
    st = pc(cur, [0.5, 99.5]);
    if (Math.abs(st[99.5] - TARGET.white) > 3) cur.whites = Math.round(clamp(bisect((x) => pc(Object.assign({}, cur, { whites: x }), [99.5])[99.5], -100, 100, TARGET.white, 10), -100, 100));
    st = pc(cur, [0.5]);
    if (Math.abs(st[0.5] - TARGET.black) > 3) cur.blacks = Math.round(clamp(bisect((x) => pc(Object.assign({}, cur, { blacks: x }), [0.5])[0.5], -100, 100, TARGET.black, 10), -100, 100));
    return cur;
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const isLight = (L) => !!(L && L.type === "adjust" && L.adj && L.adj.kind === "light");
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    /** what is visible under L (L and everything above it hidden for a moment) */
    function below(L) {
      if (E.sceneBelow) return E.sceneBelow(L);
      const i = S.layers.indexOf(L), hid = [];
      S.layers.forEach((x, k) => { if (k >= i && x.visible) { hid.push(x); x.visible = false; } });
      let c; try { c = E.flatten(); } finally { hid.forEach((x) => { x.visible = true; }); }
      return ctx(c).getImageData(0, 0, S.w, S.h);
    }
    /** the picture under L and its mask at most 256 px long (Auto looks at it many times) */
    function sample(L) {
      const id = below(L), k = Math.min(1, 256 / Math.max(S.w, S.h)), w = Math.max(1, Math.round(S.w * k)), h = Math.max(1, Math.round(S.h * k));
      const big = doc.createElement("canvas"); big.width = S.w; big.height = S.h; ctx(big).putImageData(id, 0, 0);
      const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = ctx(c); g.drawImage(big, 0, 0, w, h);
      let weight = null;
      if (L.mask && L.mask.on !== false && L.mask.canvas) {
        const m = doc.createElement("canvas"); m.width = w; m.height = h; ctx(m).drawImage(L.mask.canvas, 0, 0, w, h);
        const md = ctx(m).getImageData(0, 0, w, h).data; weight = new Uint8Array(w * h); for (let i = 0; i < weight.length; i++) weight[i] = md[i * 4];
      }
      return { d: g.getImageData(0, 0, w, h).data, w, h, weight };
    }
    function auto(L) {
      L = L || (E.layer && E.layer());
      if (!isLight(L)) return say("✨ Auto: pick a ☼ Light adjustment layer"), null;
      const F = root.IEFilters && root.IEFilters.byId("light"); if (!F) return say("the Light adjustment is not loaded (reload the page)"), null;
      const sm = sample(L), p = autoLight(sm.d, sm.w, sm.h, sm.weight, (s, w, h, q) => F.apply(s, w, h, q, null));
      E.setLayer(L, "✨ auto light", (x) => { Object.assign(x.adj.params, p); });
      if (E.ui && E.ui.props) E.ui.props();
      say(`✨ Auto light${sm.weight ? " (for what the mask shows)" : ""}: exposure ${p.exposure >= 0 ? "+" : ""}${p.exposure}, highlights ${p.highlights}, shadows ${p.shadows}, whites ${p.whites}, blacks ${p.blacks}`);
      return p;
    }
    function maskFrom(m, invert) {
      const M = E.newMask("#000"), g = ctx(M.canvas), id = g.createImageData(S.w, S.h);
      for (let i = 0; i < m.length; i++) { const v = invert ? 255 - m[i] : m[i]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      g.putImageData(id, 0, 0); return M;
    }
    /** where the light changes: "subject" | "background" | "all" */
    async function where(L, what) {
      L = L || (E.layer && E.layer());
      if (!isLight(L)) return say("pick a ☼ Light adjustment layer"), false;
      if (what === "all") { E.structOp("light everywhere", () => { L.mask = null; }); if (E.ui && E.ui.props) E.ui.props(); say("☼ Light changes the whole picture"); return true; }
      if (!E.subject || !E.subject.find) return say("Select Subject is not loaded (reload the page)"), false;
      const go = () => E.subject.find();
      let r = null;
      try { r = await (root.H3Busy && root.H3Busy.task ? root.H3Busy.task("✨ Finding the subject", go) : go()); } catch (e) { say("✨ " + e.message); return false; }
      if (!r || !r.mask || !r.mask.some((v) => v > 127)) return say("no subject found"), false;
      const M = maskFrom(r.mask, what === "background");
      E.structOp(what === "background" ? "light on the background" : "light on the subject", () => { L.mask = M; });
      if (E.ui && E.ui.props) E.ui.props();
      say(`☼ Light now changes only the ${what === "background" ? "background" : "subject"} (${r.method === "ai" ? "AI matte" : "built in"}) - paint the layer's mask to fix the edge, ✨ Auto sets it for there`);
      return true;
    }
    async function lightOnSubject() {
      if (!S.w) return say("open a picture first"), null;
      if (!E.newAdjust) return say("adjustment layers are not loaded"), null;
      E.newAdjust("light");
      const L = E.layer && E.layer(); if (!isLight(L)) return null;
      if (await where(L, "subject")) auto(L);
      return L;
    }
    E.lightAI = { auto, where, lightOnSubject };
    if (E.ui) {
      E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
        if (!isLight(A)) return;
        const row = doc.createElement("div"); row.className = "kxrow"; row.id = "ppLightAI"; row.style.cssText = "margin-top:6px;flex-wrap:wrap;gap:4px";
        const m = A.mask ? "masked" : "all";
        row.innerHTML = `<button class="ghost" id="ppLAuto" title="Set the six sliders for the picture under this layer (only what its mask shows counts)">✨ Auto</button>`
          + `<button class="ghost" id="ppLSub" title="Only the main subject: the layer's mask = Select Subject">✨ Subject</button>`
          + `<button class="ghost" id="ppLBg" title="Only the background: the layer's mask = everything but the subject">✨ Background</button>`
          + `<button class="ghost" id="ppLAll" title="The whole picture (no mask)"${m === "all" ? " disabled" : ""}>⬜ Everywhere</button>`;
        box.appendChild(row);
        row.querySelector("#ppLAuto").onclick = () => auto(A);
        row.querySelector("#ppLSub").onclick = () => where(A, "subject");
        row.querySelector("#ppLBg").onclick = () => where(A, "background");
        row.querySelector("#ppLAll").onclick = () => where(A, "all");
      }]);
      if (E.ui.addCmd) E.ui.addCmd("layer.lightsubject", "✨ Light on the Subject…", "", () => lightOnSubject(), { enabled: () => !!S.w }, ["Layer", "layer.harmonize"]);
    }
  }

  const api = { TARGET, lumPercentiles, bisect, autoLight, install };
  if (isNode) module.exports = api;
  else root.PCLightAI = api;
})(typeof window !== "undefined" ? window : globalThis);
