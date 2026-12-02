/* pcspotink.js — NAMED SPOT INKS AND OVERPRINT (3.103.0), window.PCSpotInk.
 *
 * Tim (verbatim): "go with next" - docs/CORELDRAW-GAP.md Round C item 3 (spot inks you name yourself - no Pantone data,
 * "just use the standards" - and overprint).
 *
 *   THE PROPERTY BAR (a vector shape): ◉ Spot ▾ - Process (none) / your spot inks / ＋ New spot ink… (a name and how it
 *   looks); Tint %; ⊕ Overprint (the fill prints over what is under it instead of knocking it out). The shape shows the
 *   ink's look at its tint. shape.spot = {name, color (the look), cmyk (the stand-in for proofs), tint 0..1};
 *   shape.overprint = true. Your inks are kept for next time (and any ink a document uses is offered).
 *   EXPORT: the fill goes into the PDF as a Separation colour (its own plate, named, with the CMYK stand-in) - every
 *   vector shape coloured with it; overprint = an /OP ExtGState. SEPARATIONS PREVIEW: a plate per spot ink, the process
 *   plates knocked out under it (unless it overprints).
 * Pure (Node: scripts/test-ie310300.js): tintOf, mixLook, spotOps, collect.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hexRgb = (h) => { const n = parseInt(String(h || "#000000").slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbHex = (c) => "#" + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const tintOf = (s) => (s && s.spot ? clamp(s.spot.tint == null ? 1 : +s.spot.tint, 0, 1) : 1);
  /** how an ink looks at a tint (paper white -> the ink) */
  function mixLook(color, tint) { const c = hexRgb(color), t = clamp(tint, 0, 1); return rgbHex(c.map((v) => 255 + (v - 255) * t)); }
  /** a vector op list (pcdtpout.toPdfOps) with its fill colour swapped for the spot ink: csName = the page's colour-space
   *  key -> ops (["cs", name], ["scn", tint] for a fill; the outline stays process) */
  function spotOps(ops, kind, csName, tint) {
    if (kind !== "fill") return ops;
    return ops.flatMap((o) => (o[0] === "k" || o[0] === "rg" ? [["cs", csName], ["scn", tint]] : [o]));
  }
  /** the spot inks a document's layers use: {name: {color, cmyk, layers}} */
  function collect(layers) {
    const out = {};
    for (const L of layers || []) {
      // 3.111.0: + an outline's ink (shape.spotStroke) and a text's (text.spot)
      for (const s of [L && L.shape && L.shape.spot, L && L.shape && L.shape.spotStroke, L && L.text && L.text.spot]) { if (!s || !s.name) continue; (out[s.name] = out[s.name] || { color: s.color, cmyk: s.cmyk, layers: 0 }).layers++; }
    }
    return out;
  }

  function install(E) {
    const { S, D, doc, say, store } = E;
    if (!E.propbar || !E.propbar.extras || !doc) return;
    const isVec = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.shape.line && L.shape.kind !== "line");
    const MO = root.PCMode;
    const cmykOf = (hex) => { const c = hexRgb(hex); if (E.cmykOf) return E.cmykOf(c[0], c[1], c[2]).slice(0, 4).map((v) => Math.round(v * 1000) / 1000); if (MO && MO.buildLut) { const L = MO.buildLut({ press: "coated" }, 9); return MO.lutAt(L, L.cmyk, 4, c[0], c[1], c[2]).map((v) => Math.round(v * 1000) / 1000); } return [0, 0, 0, 1]; };
    const inks = () => { const mine = store.get("spotInks", []) || [], used = collect(S.layers); for (const [n, v] of Object.entries(used)) if (!mine.some((x) => x.name === n)) mine.push({ name: n, color: v.color, cmyk: v.cmyk }); return mine; };
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    function setSpot(L, ink, tint) {
      E.setLayer(L, ink ? "spot ink" : "process colour", (x) => {
        const s = Object.assign({}, x.shape);
        if (ink) { s.spot = { name: ink.name, color: ink.color, cmyk: ink.cmyk || cmykOf(ink.color), tint: tint == null ? tintOf(x.shape) : tint }; s.fill = mixLook(ink.color, s.spot.tint); s.fillOn = true; delete s.fillGrad; delete s.meshFill; }
        else delete s.spot;
        x.shape = s;
      });
      rerender();
    }
    /** 3.111.0: an outline's or a text's spot ink (part "stroke" | "text") */
    function setPartSpot(L, part, ink, tint) {
      E.setLayer(L, ink ? (part === "text" ? "text spot ink" : "outline spot ink") : "process colour", (x) => {
        if (part === "text") { const t = Object.assign({}, x.text); if (ink) { t.spot = { name: ink.name, color: ink.color, cmyk: ink.cmyk || cmykOf(ink.color), tint: tint == null ? (t.spot && t.spot.tint != null ? t.spot.tint : 1) : tint }; t.color = mixLook(ink.color, t.spot.tint); } else delete t.spot; x.text = t; }
        else { const s = Object.assign({}, x.shape); if (ink) { s.spotStroke = { name: ink.name, color: ink.color, cmyk: ink.cmyk || cmykOf(ink.color), tint: tint == null ? (s.spotStroke && s.spotStroke.tint != null ? s.spotStroke.tint : 1) : tint }; s.stroke = mixLook(ink.color, s.spotStroke.tint); s.strokeOn = true; } else delete s.spotStroke; x.shape = s; }
        if (D.rasterize) D.rasterize(x);
      });
      rerender();
    }
    /** 3.111.0: View ▸ Overprint Preview - layers set to overprint are drawn multiplied over what is under them (as the inks mix) */
    api.opPreview = api.opPreview || { on: false };
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("view.oppreview", "Overprint Preview", "", () => { api.opPreview.on = !api.opPreview.on; E.refresh && E.refresh(); E.render ? E.render() : E.drawOverlay(); say(api.opPreview.on ? "overprint preview: layers set to overprint (⊕) mix with what is under them, as the inks will" : "overprint preview off"); }, { checked: () => api.opPreview.on });
      const VM = E.ui.MENUS && E.ui.MENUS.find(([x]) => x === "View"); if (VM) VM[1].push("view.oppreview");
    }
    let lastOb = null;
    const rerender = () => { if (lastOb) lastOb.dataset.lid = ""; if (E.propbar.render) E.propbar.render(); };
    function newInk(then) {
      const old = doc.getElementById("pcSpotDlg"); if (old) old.remove();
      const d = doc.createElement("div"); d.id = "pcSpotDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:28%;transform:translateX(-50%);z-index:9002;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:12px 14px;min-width:300px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      d.innerHTML = `<div style="font-weight:600;margin-bottom:8px">New spot ink</div>
        <div class="kxrow"><span style="width:60px">Name</span><input id="spName" placeholder="the name your printer uses for the ink" style="flex:1"></div>
        <div class="kxrow"><span style="width:60px">Looks</span><input type="color" id="spCol" value="#e8743b"> <span style="color:var(--pc-dim,#999)">how it shows here (and its CMYK stand-in in proofs)</span></div>
        <div id="spErr" style="color:#ff8a8a;min-height:16px"></div>
        <div class="kxrow" style="justify-content:flex-end;gap:6px"><button class="ghost" id="spCancel">Cancel</button><button id="spOk">Add</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id);
      $("spName").addEventListener("keydown", (e) => e.stopPropagation()); $("spName").focus();
      $("spCancel").onclick = () => d.remove();
      $("spOk").onclick = () => {
        const name = $("spName").value.trim().replace(/[()<>[\]{}/%#]/g, "").slice(0, 60);
        if (!name) { $("spErr").textContent = "give the ink a name"; return; }
        if (/^(cyan|magenta|yellow|black|all|none)$/i.test(name)) { $("spErr").textContent = "that name belongs to a process ink"; return; }
        const ink = { name, color: $("spCol").value, cmyk: cmykOf($("spCol").value) }, list = (store.get("spotInks", []) || []).filter((x) => x.name !== name);
        list.push(ink); store.set("spotInks", list); d.remove(); if (then) then(ink);
      };
      return d;
    }
    const inkSel = (id, cur, title) => `<select id="${id}" title="${title}" style="max-width:110px"><option value="">◉ Process</option>${inks().map((x) => `<option value="${esc(x.name)}"${cur && cur.name === x.name ? " selected" : ""}>● ${esc(x.name)}</option>`).join("")}<option value="+">＋ New ink…</option></select>`;
    // 3.111.0: a text's ink, and (below) a shape outline's
    E.propbar.extras.push((L, ob) => {
      if (!L || L.type !== "text" || !L.text) return;
      lastOb = ob;
      const span = doc.createElement("span"); span.style.cssText = "display:inline-flex;align-items:center;gap:3px"; span.className = "pbSpotT";
      span.innerHTML = inkSel("pbSpotT", L.text.spot, "Spot ink for the text: printed with an ink of its own (its own plate)");
      ob.appendChild(span);
      const q = span.querySelector("#pbSpotT"); q.onchange = () => { const v = q.value; if (v === "+") return newInk((ink) => setPartSpot(L, "text", ink, 1)); setPartSpot(L, "text", v ? inks().find((x) => x.name === v) : null); };
    });
    E.propbar.extras.push((L, ob) => {
      if (!isVec(L) || !L.shape.strokeOn) return;
      const span = doc.createElement("span"); span.style.cssText = "display:inline-flex;align-items:center;gap:3px"; span.className = "pbSpotO";
      span.innerHTML = `<span style="color:var(--pc-dim)" title="The outline's ink">✒</span>` + inkSel("pbSpotO", L.shape.spotStroke, "Spot ink for the outline: printed with an ink of its own");
      ob.appendChild(span);
      const q = span.querySelector("#pbSpotO"); q.onchange = () => { const v = q.value; if (v === "+") return newInk((ink) => setPartSpot(L, "stroke", ink, 1)); setPartSpot(L, "stroke", v ? inks().find((x) => x.name === v) : null); };
    });
    E.propbar.extras.push((L, ob) => {
      if (!isVec(L)) return;
      lastOb = ob;
      const s = L.shape, sp = s.spot, list = inks();
      const span = doc.createElement("span"); span.style.cssText = "display:inline-flex;align-items:center;gap:3px"; span.className = "pbSpot";
      span.innerHTML = `<select id="pbSpot" title="Spot ink: the fill printed with an ink of its own (its own plate) instead of the process inks" style="max-width:120px"><option value="">◉ Process</option>${list.map((x) => `<option value="${esc(x.name)}"${sp && sp.name === x.name ? " selected" : ""}>◉ ${esc(x.name)}</option>`).join("")}<option value="+">＋ New spot ink…</option></select>`
        + (sp ? `<input type="number" id="pbTint" min="0" max="100" value="${Math.round(tintOf(s) * 100)}" title="Tint (%)" style="width:44px">%` : "")
        + `<button type="button" class="ghost kxsm${s.overprint ? " on" : ""}" id="pbOP" title="Overprint: the fill prints over what is under it (no white gap if the plates are a little off) instead of knocking it out">⊕</button>`;
      ob.appendChild(span);
      const q = (id) => span.querySelector("#" + id);
      q("pbSpot").onchange = () => {
        const v = q("pbSpot").value;
        if (v === "+") return newInk((ink) => setSpot(L, ink, 1));
        setSpot(L, v ? inks().find((x) => x.name === v) : null);
      };
      if (q("pbTint")) { q("pbTint").addEventListener("keydown", (e) => e.stopPropagation()); q("pbTint").onchange = () => setSpot(L, s.spot, clamp(+q("pbTint").value || 0, 0, 100) / 100); }
      q("pbOP").onclick = () => { E.setLayer(L, "overprint", (x) => { x.shape = Object.assign({}, x.shape, { overprint: !x.shape.overprint }); }); rerender(); };
    });
    E.spotInk = { setSpot, setPartSpot, newInk, inks, collect: () => collect(S.layers) };
  }

  const api = { tintOf, mixLook, spotOps, collect, install, opPreview: { on: false } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCSpotInk = api;
})(typeof window !== "undefined" ? window : globalThis);
