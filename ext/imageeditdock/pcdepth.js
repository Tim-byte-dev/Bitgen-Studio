/* pcdepth.js — 3.54.0: THE PICTURE'S DEPTH, ONE PLACE FOR THE EDITOR (window.PCDepth, E.depth).
 *
 * Tim (verbatim): "great, lets do the next round" (IMAGE-EDITOR-GAP Round 2 item 8 - ✨ Depth Blur needs the depth that
 * ✨ Relight (3.52.0) already used; it lives here now so both ask for it the same way).
 *
 *   E.depth.installed()              -> is the depth model there (GET /api/clipfx/look/status?part=depth)
 *   E.depth.ai(canvas, why)          -> {D, w, h} | null: the picture (≤ 1024 px) to POST /api/imageedit/depth (Depth
 *                                       Anything V2 Small on this computer, 16 bits over R / G, nearer = bigger). Not
 *                                       installed = the Download / Cancel box (H3NeedInstall look_depth, `why` said in
 *                                       it) and then once more; Cancel = null. The activity pill shows while it works.
 *   E.depth.quick(canvas, gw, gh)    -> a Float32Array: the shape from the brightness (no model)
 * The maths (quickDepth, decodeDepth, resample) are pcrelight.js's pure parts.
 */
(function (root) {
  "use strict";
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, R = root.PCRelight;
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    async function installed() {
      try { return !!(await (await win.fetch("/api/clipfx/look/status?part=depth")).json()).installed; } catch (e) { return false; }
    }
    async function ai(canvas, why, again) {
      const cw = canvas.width || S.w, ch = canvas.height || S.h;
      const k = Math.min(1, 1024 / Math.max(cw, ch)), w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k));
      const c = doc.createElement("canvas"); c.width = w; c.height = h; ctx(c).drawImage(canvas, 0, 0, w, h);
      const png = await new Promise((ok) => c.toBlob(ok, "image/png"));
      const go = async () => {
        const r = await win.fetch("/api/imageedit/depth", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: png });
        if (r.status === 409) { const j = await r.json().catch(() => ({})); return { need: j.need || "look_depth", error: j.error }; }
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "the depth model did not answer");
        const bmp = await win.createImageBitmap(await r.blob());
        const t = doc.createElement("canvas"); t.width = w; t.height = h; const g = ctx(t); g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0, w, h);
        return { D: R.decodeDepth(g.getImageData(0, 0, w, h).data, w, h), w, h };
      };
      const res = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("✨ Finding the shape of the picture (depth)", go) : go());
      if (res && res.need) {
        if (again || !win.H3NeedInstall) throw new Error(res.error || "the depth model is not installed");
        const ok = await win.H3NeedInstall.ensure(res.need, why || "the shape of the picture");
        if (!ok) return null;
        return ai(canvas, why, true);
      }
      return res;
    }
    function quick(canvas, gw, gh) {
      const t = doc.createElement("canvas"); t.width = gw; t.height = gh; const g = ctx(t); g.imageSmoothingQuality = "high"; g.drawImage(canvas, 0, 0, gw, gh);
      return R.quickDepth(g.getImageData(0, 0, gw, gh).data, gw, gh);
    }
    E.depth = { installed, ai: (canvas, why) => ai(canvas, why, false), quick };
  }
  const api = { install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCDepth = api;
})(typeof window !== "undefined" ? window : globalThis);
