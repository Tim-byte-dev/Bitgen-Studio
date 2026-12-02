/* pcimpose.js — IMPOSITION AND A SEPARATIONS PREVIEW (3.102.0), window.PCImpose.
 *
 * Tim (verbatim): "continue next" - docs/CORELDRAW-GAP.md Round C item 2 (imposition + a separations preview).
 *
 *   IMPOSITION (File ▸ Export ▸ Document ▸ Print-ready ▸ Imposition): the pages laid out on press sheets -
 *     N-UP            as many pages as fit on the sheet, in order (2-up, 4-up, 8-up … - whichever way round holds more)
 *     STEP & REPEAT   each page repeated to fill its own sheet (business cards, labels, flyers)
 *     BOOKLET         saddle-stitched: the pages (blank ones added to a multiple of 4) in printer's spreads, front and
 *                     back of each sheet in turn (print both sides, fold, staple) - the spine cut clean, the other
 *                     sides with their bleed
 *     The sheet: A4 / A3 / SRA3 / Letter / Tabloid (a booklet on a sheet too small for its spread gets a sheet its own
 *     size); the gap between pages (mm, at least twice the bleed); crop marks at the grid's cut lines outside it and
 *     registration marks. Each page goes in as itself (its vectors, text and fonts - pdf-lib form objects); a PDF/X file
 *     stays PDF/X.
 *   SEPARATIONS PREVIEW (View ▸ Separations Preview… or the export dialog's ◐ button): the page as the press prints it,
 *     ink by ink - tick Cyan / Magenta / Yellow / Black on and off, each plate as a grey picture, the total ink under the
 *     pointer, ⚠ the areas over the press's ink limit in red. The same press model as the CMYK export.
 * 3.111.0 (Tim: "finish up the corel gap please"): CREEP for a thick saddle-stitched booklet (the inner sheets' pages moved
 *   toward the spine, up to `creepMm` at the middle spread - their fore-edges stick out once folded and trimmed) and PERFECT
 *   BINDING (folded signatures of `sig` sheets each, stacked - not nested - for a glued spine; creep within each).
 *   Pure (scripts/test-ie311100.js): perfectOrder, creepShift.
 * Pure (Node: scripts/test-ie310200.js): SHEETS, gridFit, nUpSheets, bookletOrder, sheetMarks, imposePdf (given pdf-lib),
 *   separate, simulate.
 */
(function (root) {
  "use strict";
  const MM = 72 / 25.4, r3 = (v) => Math.round(v * 1000) / 1000;
  const SHEETS = { A4: [595.28, 841.89], A3: [841.89, 1190.55], SRA3: [907.09, 1275.59], Letter: [612, 792], Tabloid: [792, 1224] };
  const MODES = [["none", "None"], ["nup", "N-up (pages in order)"], ["repeat", "Step & repeat"], ["booklet", "Booklet (saddle stitch)"], ["perfect", "Perfect bound (signatures)"]];
  const MARGIN = 30;   // pt round the grid: crop and registration marks

  /** how many cells of cw x ch (+ gap) fit on a sheet W x H (a margin round it), whichever way round holds more ->
   *  {cols, rows, W, H (the sheet as used), x0, y0 (the grid's corner, centred)} */
  function gridFit(W, H, cw, ch, gap, margin) {
    const m = margin == null ? MARGIN : margin, fit = (w, h) => {
      const cols = Math.max(0, Math.floor((w - 2 * m + gap) / (cw + gap))), rows = Math.max(0, Math.floor((h - 2 * m + gap) / (ch + gap)));
      const gw = cols * cw + Math.max(0, cols - 1) * gap, gh = rows * ch + Math.max(0, rows - 1) * gap;
      return { cols, rows, W: w, H: h, x0: (w - gw) / 2, y0: (h - gh) / 2, n: cols * rows };
    };
    const a = fit(W, H), b = fit(H, W);
    return b.n > a.n ? b : a;
  }
  /** the sheets for n pages: nup = in order, `per` a sheet; repeat = every page its own sheet, filled with it */
  function nUpSheets(n, per, mode) {
    const out = [];
    if (per < 1) return out;
    if (mode === "repeat") for (let i = 0; i < n; i++) out.push(new Array(per).fill(i));
    else for (let i = 0; i < n; i += per) out.push(Array.from({ length: Math.min(per, n - i) }, (_, k) => i + k));
    return out;
  }
  /** saddle-stitch order: n pages padded to a multiple of 4 -> sides [[left, right] …] (front, back of each sheet in turn;
   *  -1 = a blank page) */
  function bookletOrder(n) {
    const N = Math.max(4, Math.ceil(n / 4) * 4), pg = (i) => (i < n ? i : -1), out = [];
    for (let s = 0; s < N / 4; s++) {
      out.push([pg(N - 1 - 2 * s), pg(2 * s)]);          // front: the last unplaced page left, the first right
      out.push([pg(2 * s + 1), pg(N - 2 - 2 * s)]);      // back
    }
    return out;
  }
  /** 3.111.0: perfect binding - signatures of `sig` sheets (4 × sig pages each), each folded like a little booklet, stacked
   *  in order -> sides [[left, right] …] (-1 = blank) */
  function perfectOrder(n, sig) {
    const P = 4 * Math.max(1, Math.min(8, Math.round(sig || 4))), out = [];
    for (let g = 0; g * P < Math.max(n, 1); g++) for (const [l, r] of bookletOrder(P)) { const f = (i) => (i < 0 || g * P + i >= n ? -1 : g * P + i); out.push([f(l), f(r)]); }
    return out;
  }
  /** 3.111.0: creep - side k of `sides` (2 sides a sheet, the sheets nested from the outside in, `per` sheets nested
   *  together) -> how far (pt) its pages move toward the spine: 0 on the outer sheet, `creep` on the innermost */
  function creepShift(k, sides, creep, per) {
    const S = Math.max(1, per || Math.ceil(sides / 2)), s = Math.floor(k / 2) % S;
    return S <= 1 ? 0 : (+creep || 0) * s / (S - 1);
  }
  /** crop marks for a grid of trims: xs, ys = the cut lines (pt), the grid's box [x0, y0, x1, y1] (with the bleed), d =
   *  the gap from it -> [[x0, y0, x1, y1] lines] - ticks outside the grid only (inside they would cross the next page) */
  function sheetMarks(xs, ys, box, d, len) {
    const L = len || 12, out = [];
    for (const x of xs) { out.push([x, box[1] - d, x, box[1] - d - L]); out.push([x, box[3] + d, x, box[3] + d + L]); }
    for (const y of ys) { out.push([box[0] - d, y, box[0] - d - L, y]); out.push([box[2] + d, y, box[2] + d + L, y]); }
    return out.map((l) => l.map(r3));
  }
  /** a print PDF (no marks, pages = trim + bleed b pt round it) laid out on sheets -> a pdf-lib PDFDocument (not saved):
   *  o = {mode nup | repeat | booklet, sheet "A4" … , gapMm, bleed (pt), cmyk (marks in every ink), reg} */
  async function imposePdf(PL, bytes, o) {
    const src = await PL.PDFDocument.load(bytes), out = await PL.PDFDocument.create(), n = src.getPageCount(), b = Math.max(0, +o.bleed || 0);
    if (!n) return { doc: out, sheets: 0 };
    const p0 = src.getPage(0), { width: PW, height: PH } = p0.getSize(), tw = PW - 2 * b, th = PH - 2 * b;
    const ink = o.cmyk ? PL.cmyk(1, 1, 1, 1) : PL.rgb(0, 0, 0), sheetWH = SHEETS[o.sheet] || SHEETS.A4;
    const line = (pg, l) => pg.drawLine({ start: { x: l[0], y: l[1] }, end: { x: l[2], y: l[3] }, thickness: 0.25, color: ink });
    const reg = (pg, cx, cy) => { pg.drawCircle({ x: cx, y: cy, size: 4, borderWidth: 0.25, borderColor: ink }); line(pg, [cx - 6.4, cy, cx + 6.4, cy]); line(pg, [cx, cy - 6.4, cx, cy + 6.4]); };
    let sheets = 0, perSheet = 0;
    if (o.mode === "booklet" || o.mode === "perfect") {
      const perf = o.mode === "perfect", sg = Math.max(1, Math.min(8, Math.round(+o.sig || 4)));
      const sides = perf ? perfectOrder(n, sg) : bookletOrder(n), sw = 2 * tw, creep = Math.max(0, +o.creepMm || 0) * MM, need = [sw + 2 * b + 2 * MARGIN, PH + 2 * MARGIN];
      let [W, H] = sheetWH; if (need[0] > W || need[1] > H) { if (need[0] <= H && need[1] <= W) [W, H] = [H, W]; else [W, H] = need; }
      const x0 = (W - sw) / 2, y0 = (H - th) / 2;
      for (let k = 0; k < sides.length; k++) {
        const [l, r] = sides[k], cs = creepShift(k, sides.length, creep, perf ? sg : 0);   // 3.111.0
        const pg = out.addPage([r3(W), r3(H)]);
        // the left page: its bleed on the left / top / bottom, cut at the spine; the right page the other way
        for (const [i, left] of [[l, true], [r, false]]) {
          if (i < 0) continue;
          const bb = left ? { left: 0, bottom: 0, right: b + tw, top: PH } : { left: b, bottom: 0, right: PW, top: PH };
          const [e] = await out.embedPages([src.getPage(i)], [bb]);
          pg.drawPage(e, { x: r3((left ? x0 - b : x0 + tw) + (left ? cs : -cs)), y: r3(y0 - b), width: r3(bb.right - bb.left), height: r3(bb.top - bb.bottom) });
        }
        for (const m of sheetMarks([x0, x0 + tw, x0 + sw], [y0, y0 + th], [x0 - b, y0 - b, x0 + sw + b, y0 + th + b], 3)) line(pg, m);
        if (o.reg !== false) { reg(pg, W / 2, y0 - b - 18); reg(pg, W / 2, y0 + th + b + 18); }
        sheets++;
      }
      return { doc: out, sheets, perSheet: 2, sides: sides.length, W, H, creep: creep / MM, signatures: perf ? Math.ceil(sides.length / (2 * sg)) : 1 };
    }
    const gap = Math.max(2 * b, (+o.gapMm || 0) * MM), G = gridFit(sheetWH[0], sheetWH[1], tw + 2 * b, th + 2 * b, gap - 2 * b > 0 ? gap - 2 * b : 0, MARGIN);
    // the cells: trim + bleed each, `gap` between the trims (the bleeds meet when gap = 2 b)
    const step = (gap - 2 * b > 0 ? gap - 2 * b : 0);
    perSheet = G.n;
    if (!perSheet) return { doc: out, sheets: 0, perSheet: 0, tooBig: true };
    const emb = await out.embedPages(src.getPages());
    const layout = nUpSheets(n, perSheet, o.mode === "repeat" ? "repeat" : "nup");
    for (const list of layout) {
      const pg = out.addPage([r3(G.W), r3(G.H)]), xs = new Set(), ys = new Set();
      list.forEach((i, k) => {
        const c = k % G.cols, rr = Math.floor(k / G.cols), x = G.x0 + c * (tw + 2 * b + step), y = G.H - G.y0 - (rr + 1) * (th + 2 * b) - rr * step;
        pg.drawPage(emb[i], { x: r3(x), y: r3(y), width: r3(PW), height: r3(PH) });
        xs.add(r3(x + b)); xs.add(r3(x + b + tw)); ys.add(r3(y + b)); ys.add(r3(y + b + th));
      });
      const used = Math.min(list.length, perSheet), rowsUsed = Math.ceil(used / G.cols), colsUsed = Math.min(G.cols, used);
      const box = [G.x0, G.H - G.y0 - rowsUsed * (th + 2 * b) - (rowsUsed - 1) * step, G.x0 + colsUsed * (tw + 2 * b) + (colsUsed - 1) * step, G.H - G.y0];
      for (const m of sheetMarks([...xs], [...ys], box, 3)) line(pg, m);
      if (o.reg !== false) { reg(pg, (box[0] + box[2]) / 2, box[1] - 18); reg(pg, (box[0] + box[2]) / 2, box[3] + 18); }
      sheets++;
    }
    return { doc: out, sheets, perSheet, cols: G.cols, rows: G.rows, W: G.W, H: G.H };
  }

  /* ================================ separations ================================ */
  /** RGBA -> the four plates (0..255 ink each, a Uint8Array per plate) + the total ink (0..400 %); cmykOf(r, g, b) -> [c, m, y, k] 0..1 */
  function separate(rgba, w, h, cmykOf) {
    const n = w * h, P = [0, 1, 2, 3].map(() => new Uint8Array(n)), tot = new Uint16Array(n), cache = new Map();
    for (let i = 0; i < n; i++) {
      const o = i * 4, a = rgba[o + 3] / 255; if (!a) continue;
      const key = (rgba[o] << 16) | (rgba[o + 1] << 8) | rgba[o + 2];
      let c = cache.get(key); if (!c) { c = cmykOf(rgba[o], rgba[o + 1], rgba[o + 2]).slice(0, 4); if (cache.size > 300000) cache.clear(); cache.set(key, c); }
      let t = 0; for (let k = 0; k < 4; k++) { const v = Math.round(c[k] * a * 255); P[k][i] = v; t += v; }
      tot[i] = Math.round(t / 255 * 100);
    }
    return { plates: P, total: tot, w, h };
  }
  /** the plates printed with only the inks that are on: on = [c, m, y, k] booleans; rel(c, m, y, k) -> sRGB 0..1 (the press)
   *  -> RGBA; over = the ink limit (%) to paint red (0 = none) */
  function simulate(sep, on, rel, over) {
    const n = sep.w * sep.h, out = new Uint8ClampedArray(n * 4), cache = new Map(), P = sep.plates;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      if (over && sep.total[i] > over) { out[o] = 255; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 255; continue; }
      const v = [on[0] ? P[0][i] : 0, on[1] ? P[1][i] : 0, on[2] ? P[2][i] : 0, on[3] ? P[3][i] : 0], key = ((v[0] >> 2) << 18) | ((v[1] >> 2) << 12) | ((v[2] >> 2) << 6) | (v[3] >> 2);
      let s = cache.get(key); if (!s) { s = rel(v[0] / 255, v[1] / 255, v[2] / 255, v[3] / 255).map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255)); cache.set(key, s); }
      out[o] = s[0]; out[o + 1] = s[1]; out[o + 2] = s[2]; out[o + 3] = 255;
    }
    return out;
  }

  /** spot-ink plates from their layers' pixels (alpha x tint), one a name: [{name, color, overprint, plate Uint8Array}] */
  function spotPlates(list, w, h) {
    const by = new Map();
    for (const s of list) {
      let p = by.get(s.name); if (!p) { p = { name: s.name, color: s.color, overprint: s.overprint, plate: new Uint8Array(w * h), knock: new Uint8Array(w * h) }; by.set(s.name, p); }
      for (let i = 0; i < w * h; i++) { const a = s.alpha[i * 4 + 3]; if (!a) continue; p.plate[i] = Math.max(p.plate[i], Math.round(a * s.tint)); if (!s.overprint) p.knock[i] = Math.max(p.knock[i], a); }
    }
    return [...by.values()];
  }
  /** the process plates knocked out under the spot inks (unless they overprint), the spot plates added to the total */
  function withSpots(sep, spots) {
    for (const sp of spots) for (let i = 0; i < sep.w * sep.h; i++) {
      if (sp.knock[i]) { const f = 1 - sp.knock[i] / 255; for (let k = 0; k < 4; k++) sep.plates[k][i] = Math.round(sep.plates[k][i] * f); }
      if (sp.plate[i]) sep.total[i] = Math.round(sep.plates.reduce((t, P) => t + P[i], 0) / 2.55) + Math.round(spots.reduce((t, s) => t + s.plate[i], 0) / 2.55);
    }
    return sep;
  }
  /** a spot ink printed over a simulated picture (multiplied: an ink is a filter on the paper) */
  function overSpot(rgba, sp) {
    const c = [1, 3, 5].map((j) => parseInt(String(sp.color || "#000000").slice(j, j + 2), 16) / 255);
    for (let i = 0; i < sp.plate.length; i++) { const t = sp.plate[i] / 255; if (!t) continue; const o = i * 4; for (let k = 0; k < 3; k++) rgba[o + k] = Math.round(rgba[o + k] * (1 - t + t * c[k])); }
    return rgba;
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const { S, doc, win, say, store } = E;
    if (!E.ui || !E.ui.addCmd || !doc) return;
    const MO = root.PCMode;
    const luts = new Map(), lutOf = (press) => { if (!luts.has(press)) luts.set(press, MO.buildLut({ press, gcr: "medium" }, 17)); return luts.get(press); };
    function dialog() {
      if (!S.w || !MO) return say("open a document first");
      const old = doc.getElementById("pcSepDlg"); if (old) old.remove();
      const pv = store.get("dtp.print", {}) || {}, press0 = pv.press || "coated";
      const d = doc.createElement("div"); d.id = "pcSepDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:8%;transform:translateX(-50%);z-index:9001;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:10px 12px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);max-width:94vw;max-height:90vh;overflow:auto";
      const INK = [["C", "Cyan", "#00aeef"], ["M", "Magenta", "#ec008c"], ["Y", "Yellow", "#fff200"], ["K", "Black", "#231f20"]];
      const SPOTS = [...new Set(S.layers.filter((L) => L.visible !== false && L.shape && L.shape.spot && L.shape.spot.name).map((L) => L.shape.spot.name))];
      d.innerHTML = `<div style="font-weight:600;margin-bottom:6px">Separations preview - ${E.pages && E.pages.count && E.pages.count() > 1 ? "this page" : "the document"}</div>
        <div class="kxrow" style="gap:10px;flex-wrap:wrap">${INK.map(([k, n, c]) => `<label title="Print the ${n.toLowerCase()} plate"><input type="checkbox" data-ink="${k}" checked> <span style="display:inline-block;width:10px;height:10px;background:${c};border:1px solid #888"></span> ${n}</label>`).join("")}${SPOTS.map((n, i) => `<label title="The spot ink “${n}” - a plate of its own"><input type="checkbox" data-ink="S${i}" checked> ◉ ${n.replace(/[<>&"]/g, "")}</label>`).join("")}
          <select id="sepPress" title="The press the inks are separated for">${[["coated", "Coated paper"], ["uncoated", "Uncoated paper"], ["newsprint", "Newsprint"]].map(([v, l]) => `<option value="${v}"${v === press0 ? " selected" : ""}>${l}</option>`).join("")}</select>
          <label title="Paint the areas with more ink than this in red - the press model keeps to its own limit; set your print shop's (often 260 - 320 %)"><input type="checkbox" id="sepOver"> ⚠ Over <input type="number" id="sepTac" min="100" max="400" step="5" style="width:52px"> % ink</label>
          <span id="sepInfo" style="color:var(--pc-dim,#999);min-width:220px">Point at the picture for its inks</span></div>
        <div style="display:flex;gap:10px;margin-top:6px;align-items:flex-start"><canvas id="sepView" style="max-width:62vw;max-height:70vh;background:#fff;cursor:crosshair"></canvas>
          <div id="sepPlates" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${INK.concat(SPOTS.map((n, i) => ["S" + i, "◉ " + n.replace(/[<>&"]/g, "")])).map(([k, n]) => `<div style="text-align:center"><canvas data-plate="${k}" style="width:120px;max-height:30vh;object-fit:contain;background:#fff;border:1px solid #555"></canvas><div>${n}</div></div>`).join("")}</div></div>
        <div class="kxrow" style="justify-content:flex-end;margin-top:6px"><button id="sepClose">Close</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id);
      $("sepClose").onclick = () => d.remove();
      // 3.103.0: spot-ink layers (pcspotink.js) are their own plates - the process plates are made without them
      const spotLs = S.layers.filter((L) => L.visible !== false && L.shape && L.shape.spot && L.shape.spot.name && L.canvas), was = spotLs.map((L) => L.visible);
      spotLs.forEach((L) => { L.visible = false; });
      let comp; try { comp = E.flatten(); } finally { spotLs.forEach((L, i) => { L.visible = was[i]; }); }
      const k = Math.min(1, 900 / Math.max(comp.width, comp.height)), w = Math.max(1, Math.round(comp.width * k)), h = Math.max(1, Math.round(comp.height * k));
      const sc = doc.createElement("canvas"); sc.width = w; sc.height = h; const sg = sc.getContext("2d"); sg.fillStyle = "#fff"; sg.fillRect(0, 0, w, h); sg.drawImage(comp, 0, 0, w, h);
      const rgba = sg.getImageData(0, 0, w, h).data;
      const spots = spotPlates(spotLs.map((L) => { const c = doc.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(L.canvas, 0, 0, w, h); return { name: L.shape.spot.name, color: L.shape.spot.color, tint: L.shape.spot.tint == null ? 1 : +L.shape.spot.tint, overprint: !!L.shape.overprint, alpha: c.getContext("2d").getImageData(0, 0, w, h).data }; }), w, h);
      let sep = null, L = null;
      const draw = () => {
        const on = INK.map(([kk]) => d.querySelector(`[data-ink="${kk}"]`).checked);
        if (!$("sepTac").value) $("sepTac").value = Math.round(L.press.tac * 100);
        const tac = Math.max(100, Math.min(400, +$("sepTac").value || 300));
        const v = $("sepView"); v.width = w; v.height = h;
        const sim = simulate(sep, on, L.press.rel, $("sepOver").checked ? tac : 0);
        spots.forEach((sp, si) => { const cb = d.querySelector(`[data-ink="S${si}"]`); if (cb && cb.checked) overSpot(sim, sp); });
        const id = v.getContext("2d").createImageData(w, h); id.data.set(sim); v.getContext("2d").putImageData(id, 0, 0);
        d.querySelectorAll("[data-plate]").forEach((c, pi) => {
          c.width = w; c.height = h; const g = c.getContext("2d"), pd = g.createImageData(w, h), P = pi < 4 ? sep.plates[pi] : spots[pi - 4].plate;
          for (let i = 0; i < w * h; i++) { const g8 = 255 - P[i]; pd.data[i * 4] = pd.data[i * 4 + 1] = pd.data[i * 4 + 2] = g8; pd.data[i * 4 + 3] = 255; }
          g.putImageData(pd, 0, 0);
        });
      };
      const run = () => {
        const go = () => { L = lutOf($("sepPress").value); const out = [0, 0, 0, 0]; sep = separate(rgba, w, h, (r, g, b) => (r === g && g === b ? [0, 0, 0, 1 - r / 255] : MO.lutAt(L, L.cmyk, 4, r, g, b, out))); withSpots(sep, spots); draw(); };
        const B = win.H3Busy; return B && B.heavy ? B.heavy("Separating the inks", async () => go()) : go();
      };
      d.querySelectorAll("[data-ink]").forEach((x) => { x.onchange = draw; });
      $("sepOver").onchange = draw; $("sepTac").onchange = draw; $("sepTac").addEventListener("keydown", (e) => e.stopPropagation()); $("sepPress").onchange = () => { $("sepTac").value = ""; run(); };
      $("sepView").addEventListener("mousemove", (e) => {
        if (!sep) return; const r = e.target.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * w), y = Math.floor((e.clientY - r.top) / r.height * h);
        if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x, p = sep.plates.map((P) => Math.round(P[i] / 2.55));
        $("sepInfo").textContent = `C ${p[0]} %  M ${p[1]} %  Y ${p[2]} %  K ${p[3]} %  ·  total ${sep.total[i]} %`;
      });
      E.sepView = { dialog: d, ready: Promise.resolve(run()), get: () => sep };
      return d;
    }
    E.ui.addCmd("view.separations", "Separations Preview…", "", dialog, { enabled: () => !!S.w });
    const V = E.ui.MENUS.find(([x]) => x === "View");
    if (V) { const items = V[1], at = items.indexOf("view.maskov"); items.splice(at >= 0 ? at + 1 : items.length, 0, "view.separations"); }
    E.separations = { dialog };
  }

  const api = { SHEETS, MODES, MARGIN, gridFit, nUpSheets, bookletOrder, perfectOrder, creepShift, sheetMarks, imposePdf, separate, simulate, spotPlates, withSpots, overSpot, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCImpose = api;
})(typeof window !== "undefined" ? window : globalThis);
