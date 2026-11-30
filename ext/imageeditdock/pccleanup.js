/* pccleanup.js — 3.48.0: 🧹 LAYER CLEANUP (IMAGE-EDITOR-GAP Round 1 item 4), window.PCCleanup.
 *
 * Tim (verbatim): "Please continue with the photoshop catchup."
 *
 * Layer ▸ 🧹 Layer Cleanup…: in one go
 *   - empty layers deleted: pixel layers with nothing on them, text layers with no words, groups left with nothing in them
 *   - layers still called "Layer 3", "Layer 1 copy", "Shape 2" … named by what is on them: a text layer by its words; a
 *     picture layer by the local vision model (POST /api/imageedit/layernames - lib/imageEditAi.js; each layer cropped
 *     to what is on it, on white, at most 384 px). Names you gave yourself are never touched.
 * Each part is one undo step.
 * Pure (Node: scripts/test-ie34800.js): isDefaultName(name), alphaBox(data, w, h) -> {x, y, w, h} | null, textName(str),
 * emptyIds(layers, hasPixels(L)) -> ids (groups that end up empty too).
 */
(function (root) {
  "use strict";
  const DEFAULT_RX = /^(layer( \d+)?( copy( \d+)?)?|.+ copy( \d+)?|text( \d+)?|shape( \d+)?|group \d+|untitled.*|pasted( layer)?( \d+)?|new layer( \d+)?|ellipse( \d+)?|rectangle( \d+)?|polygon( \d+)?|line( \d+)?)$/i;
  function isDefaultName(n) { return DEFAULT_RX.test(String(n || "").trim()); }
  /** the box round the pixels that are not transparent (alpha > 8) */
  function alphaBox(d, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) { const r = y * w * 4; for (let x = 0; x < w; x++) if (d[r + x * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /** a text layer's name from its words (first line, at most 30 letters) */
  function textName(str) { const t = String(str || "").split("\n").map((s) => s.trim()).find(Boolean) || ""; return t.length > 30 ? t.slice(0, 29).trimEnd() + "…" : t; }
  /** the layers to delete: empty pixel layers (hasPixels false), text with no words, then groups with nothing left */
  function emptyIds(layers, hasPixels) {
    const gone = new Set();
    for (const L of layers) {
      if (L.type === "pixel" && !hasPixels(L)) gone.add(L.id);
      else if (L.type === "text" && !(L.text && String(L.text.str || "").trim())) gone.add(L.id);
    }
    let more = true;
    while (more) {
      more = false;
      for (const G of layers) if (G.type === "group" && !gone.has(G.id) && !layers.some((x) => x.parent === G.id && !gone.has(x.id))) { gone.add(G.id); more = true; }
    }
    return [...gone];
  }

  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    const pixelsOf = (L) => { try { const c = L.canvas; return c.getContext("2d").getImageData(0, 0, c.width, c.height); } catch (e) { return null; } };
    const hasPixels = (L) => { const d = pixelsOf(L); return !d || !!alphaBox(d.data, d.width, d.height); };
    const toName = () => S.layers.filter((L) => isDefaultName(L.name) && (L.type === "pixel" || L.type === "smart" || L.type === "shape" || L.type === "text"));
    /** the layer cropped to what is on it, on white, at most 384 px - a JPEG data URL */
    function thumb(L) {
      const d = pixelsOf(L); if (!d) return null;
      const b = alphaBox(d.data, d.width, d.height); if (!b) return null;
      const k = Math.min(1, 384 / Math.max(b.w, b.h)), c = doc.createElement("canvas"); c.width = Math.max(8, Math.round(b.w * k)); c.height = Math.max(8, Math.round(b.h * k));
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(L.canvas, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.85);
    }
    function deleteEmpty() {
      const ids = emptyIds(S.layers, hasPixels);
      if (!ids.length) return 0;
      if (ids.length >= S.layers.length) { say("every layer is empty - nothing deleted"); return 0; }
      E.structOp(`🧹 delete ${ids.length} empty layer${ids.length === 1 ? "" : "s"}`, () => {
        S.layers = S.layers.filter((L) => !ids.includes(L.id));
        S.active = Math.max(0, Math.min(S.active, S.layers.length - 1));
      });
      if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      return ids.length;
    }
    async function nameAll(useVision) {
      const list = toName(), names = new Map();
      for (const L of list) if (L.type === "text") { const n = textName(L.text && L.text.str); if (n) names.set(L.id, n); }
      const pics = useVision ? list.filter((L) => L.type !== "text").map((L) => ({ id: L.id, data: thumb(L) })).filter((x) => x.data) : [];
      if (pics.length) {
        const go = async () => {
          const r = await fetch("/api/imageedit/layernames", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ layers: pics }) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || "the vision model did not answer (" + r.status + ")");
          return j.names || [];
        };
        try {
          const got = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("Naming the layers (vision model)", go) : go());
          for (const x of got) if (x && x.name) names.set(isNaN(+x.id) ? x.id : +x.id, x.name);
        } catch (e) { say("🧹 the picture layers keep their names: " + e.message); }
      }
      const todo = list.filter((L) => names.has(L.id) && names.get(L.id) !== L.name);
      if (!todo.length) return 0;
      E.structOp(`🧹 name ${todo.length} layer${todo.length === 1 ? "" : "s"}`, () => { for (const L of todo) L.name = String(names.get(L.id)).slice(0, 60); });
      if (E.renderLayersPanel) E.renderLayersPanel();
      return todo.length;
    }
    async function run(o) {
      o = Object.assign({ empty: true, names: true, vision: true }, o || {});
      if (!S.w) return say("open a picture first"), null;
      const del = o.empty ? deleteEmpty() : 0, named = o.names ? await nameAll(o.vision) : 0;
      say(`🧹 Layer Cleanup: ${del} empty layer${del === 1 ? "" : "s"} deleted, ${named} layer${named === 1 ? "" : "s"} named`);
      return { deleted: del, named };
    }
    function dialog() {
      if (!S.w) return say("open a picture first");
      const old = doc.getElementById("pcCleanDlg"); if (old) old.remove();
      const nEmpty = emptyIds(S.layers, hasPixels).length, list = toName(), nText = list.filter((L) => L.type === "text").length;
      const el = doc.createElement("div"); el.id = "pcCleanDlg";
      el.style.cssText = "position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:9000;width:380px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px";
      el.innerHTML = `<b>🧹 Layer Cleanup</b>
        <div style="margin:8px 0;display:flex;flex-direction:column;gap:6px">
          <label><input type="checkbox" id="pcclEmpty" ${nEmpty ? "checked" : "disabled"}> Delete empty layers (${nEmpty})</label>
          <label><input type="checkbox" id="pcclNames" ${list.length ? "checked" : "disabled"}> Name layers still called "Layer 3", "Shape 2" … (${list.length}: ${nText} text by their words)</label>
          <label style="margin-left:20px"><input type="checkbox" id="pcclVision" ${list.length - nText ? "checked" : "disabled"}> picture layers by what is on them (the local vision model)</label>
          <span style="color:var(--pc-dim,#999)">Names you gave yourself are never changed. Each part is one undo.</span></div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="pcclGo">Clean up</button><button type="button" id="pcclX">Cancel</button></div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id);
      q("pcclX").onclick = () => el.remove();
      q("pcclGo").onclick = async () => { q("pcclGo").disabled = true; const r = await run({ empty: q("pcclEmpty").checked, names: q("pcclNames").checked, vision: q("pcclVision").checked }); el.remove(); return r; };
    }
    E.cleanup = { run, dialog, deleteEmpty, nameAll };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("layer.cleanup", "🧹 Layer Cleanup…", "", () => dialog(), { enabled: () => !!S.w }, ["Layer", null, true]);
  }

  const api = { isDefaultName, alphaBox, textName, emptyIds, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCCleanup = api;
})(typeof window !== "undefined" ? window : globalThis);
