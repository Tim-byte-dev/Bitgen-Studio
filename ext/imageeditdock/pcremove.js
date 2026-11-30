/* pcremove.js — 3.50.0: THE 🩹 REMOVE TOOL + ✨ FIND DISTRACTIONS (IMAGE-EDITOR-GAP Round 2 item 5), window.PCRemove.
 *
 * Tim (verbatim): "continue with round 2"
 *
 * The Remove tool (in the J group, after Spot Healing - Photoshop's order): brush over what should go - a red trail shows it - and when you let go
 * it is removed. Its options bar:
 *   Size            the brush
 *   Mode            ✨ AI (the edit / inpaint model, as ✨ Remove - it runs through ⏳ Pending like every AI run) or
 *                   ⚡ Quick (on this computer, at once: the editor's own content-aware fill)
 *   ☐ Shadows too   the area grows round what you painted and further down (where its shadow / reflection falls)
 *   ☐ After each stroke   off = paint several strokes, then ✓ Remove
 *   Output          this layer / a new layer (⚡ Quick; ✨ AI results go into ⏳ Pending as always)
 *   ✨ Find distractions ▾   People · Wires and cables · Text and signs · Cars · Litter: found by Segment Anything by words
 *                   (the app's own segmenter), shown in red to check, then ✓ Remove takes them all
 * Your selection is never used or changed - the strokes / the found areas are the mask (runAI {mask}).
 * Pure (Node: scripts/test-ie35000.js): DISTRACTIONS, grow(mask, w, h, r, down), unionInto(a, b), anyOn(mask), wordsFor(keys).
 */
(function (root) {
  "use strict";
  const DISTRACTIONS = [["people", "People", "person"], ["wires", "Wires and cables", "power line . wire . cable"], ["text", "Text and signs", "text . sign . logo"],
    ["cars", "Cars", "car . vehicle"], ["litter", "Litter", "trash . litter . bottle"]];
  /** the words the segmenter is asked for */
  function wordsFor(keys) { return DISTRACTIONS.filter(([k]) => (keys || []).includes(k)).map((d) => d[2]); }
  /** the mask grown by r px round every side and `down` px further down (a shadow / a reflection) -> a new mask */
  function grow(m, w, h, r, down) {
    const R = Math.max(0, Math.round(r || 0)), Dn = Math.max(0, Math.round(down || 0));
    if (!R && !Dn) return Uint8Array.from(m);
    // across, then down / up: a square dilation of radius R (two 1-D passes, running counts)
    const a = new Uint8Array(w * h), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { const o = y * w; let c = 0; for (let x = -R; x <= R; x++) if (x >= 0 && x < w && m[o + x] > 127) c++;
      for (let x = 0; x < w; x++) { a[o + x] = c ? 255 : 0; const add = x + R + 1, rem = x - R; if (add < w && m[o + add] > 127) c++; if (rem >= 0 && m[o + rem] > 127) c--; } }
    for (let x = 0; x < w; x++) { let c = 0; const up = R, dn = R + Dn;     // a pixel is in when a painted pixel is up to dn above it or R below it
      for (let y = -dn; y <= up; y++) if (y >= 0 && y < h && a[y * w + x]) c++;
      for (let y = 0; y < h; y++) { out[y * w + x] = c ? 255 : 0; const add = y + up + 1, rem = y - dn; if (add < h && a[add * w + x]) c++; if (rem >= 0 && a[rem * w + x]) c--; } }
    return out;
  }
  function unionInto(a, b) { for (let i = 0; i < a.length; i++) if (b[i] > a[i]) a[i] = b[i]; return a; }
  function anyOn(m) { for (let i = 0; i < m.length; i++) if (m[i] > 127) return true; return false; }

  function install(E) {
    const S = E.S, doc = E.doc || root.document, T = E.tools, P = E.P, R = root.PCRetouch;
    if (!T) return;
    const say = (t) => (E.say ? E.say(t) : null), store = E.store, ctx = (c) => c.getContext("2d");
    S.rmMode = store.get("t.rmMode", "ai"); S.rmShadow = store.get("t.rmShadow", false); S.rmAuto = store.get("t.rmAuto", true); S.rmOut = store.get("t.rmOut", "layer");
    let paint = null, mask = null, found = null, ver = 0;   // the stroke being painted, the strokes waiting, the distractions found (ver: the red's cache)
    const newMask = () => new Uint8Array(S.w * S.h);
    function strokeMask() {
      if (!paint) return null;
      const d = ctx(paint.c).getImageData(0, 0, S.w, S.h).data, m = newMask();
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 20 ? 255 : 0;
      return m;
    }
    /** the area to remove: the strokes + found, grown when Shadows too is on */
    function areaOf(m) {
      if (!m || !anyOn(m)) return null;
      const bb = P.bbox(m, S.w, S.h); if (!bb) return null;
      const r = Math.max(3, Math.round(Math.max(bb.w, bb.h) * 0.04)), down = S.rmShadow ? Math.round(bb.h * 0.35) : 0;
      return grow(m, S.w, S.h, S.rmShadow ? r * 2 : r, down);
    }
    function quick(area) {
      if (!R || !R.inpaint) return say("the quick fill is not loaded (reload the page)"), false;
      const L = E.layer(), onLayer = S.rmOut === "layer" && L && L.type === "pixel" && !E.onMask(L);
      const src = onLayer ? L.canvas : E.flatten();
      const id = ctx(src).getImageData(0, 0, S.w, S.h), out = R.inpaint(id.data, S.w, S.h, area, { seed: 9, margin: 2 }), fm = P.feather(area, S.w, S.h, 3);
      if (onLayer) {
        E.pxOp("🩹 remove", (c, g) => { const d = g.getImageData(0, 0, S.w, S.h); for (let i = 0; i < fm.length; i++) { const a = Math.max(fm[i], area[i]) / 255; if (!a) continue; for (let k = 0; k < 4; k++) d.data[i * 4 + k] = d.data[i * 4 + k] * (1 - a) + out[i * 4 + k] * a; } g.putImageData(d, 0, 0); });
      } else {
        const N = E.makeLayer("Removed", S.w, S.h), g = ctx(N.canvas), d = g.createImageData(S.w, S.h);
        for (let i = 0; i < fm.length; i++) { const a = Math.max(fm[i], area[i]); if (!a) continue; for (let k = 0; k < 3; k++) d.data[i * 4 + k] = out[i * 4 + k]; d.data[i * 4 + 3] = a; }
        g.putImageData(d, 0, 0); E.addLayer(N, "🩹 remove (new layer)");
      }
      return true;
    }
    async function removeNow() {
      const m = mask ? Uint8Array.from(mask) : newMask(); if (found) unionInto(m, found);
      const area = areaOf(m);
      mask = null; found = null; ver++; if (E.drawOverlay) E.drawOverlay();
      if (!area) return say("paint over what should go first (or ✨ Find distractions)"), false;
      if (S.rmMode === "quick") return E.heavy ? E.heavy("🩹 Removing", () => quick(area)) : quick(area);   // 3.51.0: a big picture shows the pill first
      if (!E.runAI) return say("the AI is not connected (reload the page)"), false;
      await E.runAI({ mode: "remove", mask: area });
      return true;
    }
    async function maskOfUrl(url) {
      const im = await E.imgOf(url), c = doc.createElement("canvas"); c.width = S.w; c.height = S.h; const g = ctx(c);
      g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, S.w, S.h);
      const d = g.getImageData(0, 0, S.w, S.h).data, m = newMask();
      for (let i = 0; i < m.length; i++) m[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 127 && d[i * 4 + 3] > 127 ? 255 : 0;
      return m;
    }
    async function findDistractions(keys) {
      if (!S.w) return say("open a picture first"), null;
      if (!E.segRequest) return say("Segment Anything is not loaded (reload the page)"), null;
      const words = wordsFor(keys); if (!words.length) return say("pick what to look for"), null;
      const m = newMask(); let n = 0;
      for (const w of words) {
        let j = null; try { j = await E.segRequest("text", { prompt: w, instances: false, refine: true }); } catch (e) { say("✨ Find distractions: " + e.message); return null; }
        if (!j) return null;
        for (const mk of j.masks || []) { unionInto(m, await maskOfUrl(mk.url)); n++; }
      }
      if (!n) { say("✨ nothing found to remove"); return m; }
      found = m; ver++; if (E.drawOverlay) E.drawOverlay(); if (E.renderOptions) E.renderOptions();
      say(`✨ found ${n} area${n === 1 ? "" : "s"} (red) - ✓ Remove takes them away, ✕ forgets them`);
      return m;
    }
    const sizeRow = () => `<label title="Brush size">Size <input type="range" id="prmSize" min="2" max="500" value="${Math.round(S.size || 30)}" style="width:90px"></label>`;
    T.remove = {
      id: "remove", name: "Remove Tool", brush: true, cursor: "none",
      options() {
        const waiting = !!(mask && anyOn(mask)) || !!found;
        return sizeRow() + `<span class="sep"></span><label title="✨ AI: the edit / inpaint model (best for big things - through ⏳ Pending); ⚡ Quick: here, at once">Mode <select id="prmMode"><option value="ai"${S.rmMode === "ai" ? " selected" : ""}>✨ AI</option><option value="quick"${S.rmMode === "quick" ? " selected" : ""}>⚡ Quick</option></select></label>`
          + `<label title="Take its shadow / reflection too: the area grows round it and further down"><input type="checkbox" id="prmShadow"${S.rmShadow ? " checked" : ""}> Shadows too</label>`
          + `<label title="Off: paint several strokes, then ✓ Remove"><input type="checkbox" id="prmAuto"${S.rmAuto ? " checked" : ""}> After each stroke</label>`
          + `<label title="⚡ Quick: into this layer or a new one (✨ AI results always go into ⏳ Pending)">Output <select id="prmOut"><option value="layer"${S.rmOut === "layer" ? " selected" : ""}>This layer</option><option value="new"${S.rmOut === "new" ? " selected" : ""}>New layer</option></select></label>`
          + `<span class="sep"></span><button class="ghost" id="prmFind" title="Find people, wires, text … to remove (Segment Anything by words)">✨ Find distractions ▾</button>`
          + (waiting ? `<button class="ghost" id="prmGo" title="Remove what is painted / found">✓ Remove</button><button class="ghost" id="prmX" title="Forget the strokes / what was found">✕</button>` : "");
      },
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id);
        q("prmSize").oninput = () => { if (E.setSize) E.setSize(+q("prmSize").value); else S.size = +q("prmSize").value; };
        q("prmMode").onchange = () => { S.rmMode = q("prmMode").value; store.set("t.rmMode", S.rmMode); };
        q("prmShadow").onchange = () => { S.rmShadow = q("prmShadow").checked; store.set("t.rmShadow", S.rmShadow); };
        q("prmAuto").onchange = () => { S.rmAuto = q("prmAuto").checked; store.set("t.rmAuto", S.rmAuto); };
        q("prmOut").onchange = () => { S.rmOut = q("prmOut").value; store.set("t.rmOut", S.rmOut); };
        q("prmFind").onclick = (e) => {
          const kxr = (E.kx || doc.body).getBoundingClientRect(), r = e.target.getBoundingClientRect();
          const ids = DISTRACTIONS.map(([k, label]) => { const id = "rm.find." + k; if (E.ui && !E.ui.CMD.has(id)) E.ui.addCmd(id, label, "", () => findDistractions([k])); return id; });
          if (E.ui && !E.ui.CMD.has("rm.find.all")) E.ui.addCmd("rm.find.all", "All of these", "", () => findDistractions(DISTRACTIONS.map((d) => d[0])));
          E.ui.menuAt(ids.concat(["-", "rm.find.all"]), r.left - kxr.left, r.bottom - kxr.top, 0);
        };
        if (q("prmGo")) q("prmGo").onclick = () => { removeNow(); if (E.renderOptions) E.renderOptions(); };
        if (q("prmX")) q("prmX").onclick = () => { mask = null; found = null; ver++; if (E.drawOverlay) E.drawOverlay(); if (E.renderOptions) E.renderOptions(); };
      },
      down(e, fx, fy) {
        if (!S.w) return false;
        paint = { c: doc.createElement("canvas"), last: [fx, fy] }; paint.c.width = S.w; paint.c.height = S.h;
        const g = ctx(paint.c); g.fillStyle = g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round"; g.lineWidth = S.size || 30;
        g.beginPath(); g.arc(fx, fy, (S.size || 30) / 2, 0, Math.PI * 2); g.fill(); E.drawOverlay();
      },
      move(e, fx, fy) { if (!paint) return; const g = ctx(paint.c); g.beginPath(); g.moveTo(paint.last[0], paint.last[1]); g.lineTo(fx, fy); g.stroke(); paint.last = [fx, fy]; E.drawOverlay(); },
      up() {
        const m = strokeMask(); paint = null; if (!m) return;
        mask = mask ? unionInto(mask, m) : m; ver++;
        if (S.rmAuto) removeNow(); else { if (E.drawOverlay) E.drawOverlay(); if (E.renderOptions) E.renderOptions(); say("painted - more strokes, then ✓ Remove"); }
      },
      leave() { paint = null; },
    };
    // the strokes / what was found, in red
    const tint = (m) => { const c = doc.createElement("canvas"); c.width = S.w; c.height = S.h; const g = ctx(c), id = g.createImageData(S.w, S.h); for (let i = 0; i < m.length; i++) if (m[i] > 127) { id.data[i * 4] = 255; id.data[i * 4 + 1] = 59; id.data[i * 4 + 2] = 59; id.data[i * 4 + 3] = 255; } g.putImageData(id, 0, 0); return c; };
    let tintCache = null;
    E.overlayHooks.push((g) => {
      if (!S.w || (S.tool !== "remove" && !found)) return;
      g.save(); g.globalAlpha = 0.45;
      if (paint) g.drawImage(paint.c, 0, 0);
      if (mask || found) { if (!tintCache || tintCache.ver !== ver) { const m = newMask(); if (mask) unionInto(m, mask); if (found) unionInto(m, found); tintCache = { ver, c: tint(m) }; } g.drawImage(tintCache.c, 0, 0); }
      g.restore();
    });
    E.removeTool = { removeNow, findDistractions, areaOf, state: () => ({ mask: !!mask, found: !!found }) };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("edit.finddistract", "✨ Find Distractions…", "", () => { if (E.setTool) E.setTool("remove"); findDistractions(DISTRACTIONS.map((d) => d[0])); }, { enabled: () => !!S.w }, ["Edit", "edit.sky"]);
  }

  const api = { DISTRACTIONS, wordsFor, grow, unionInto, anyOn, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCRemove = api;
})(typeof window !== "undefined" ? window : globalThis);
