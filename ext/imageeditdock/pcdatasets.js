/* pcdatasets.js — VARIABLES AND DATA SETS (3.74.0), window.PCDataSets.
 *
 * Tim: "lets start round 4" - IMAGE-EDITOR-GAP Round 4 item 15: one design, a table of data, many pictures
 * (Photoshop's Image ▸ Variables + File ▸ Export ▸ Data Sets as Files).
 *
 * Image ▸ Variables ▸ 📊 Define… / Data Sets… (one panel, #pcDataSets; right-click a layer ▸ 📊 Variables…; Properties
 * shows a layer's variables) and File ▸ Export: Data Sets as Files….
 *   VARIABLES  on a layer, L.vars (kept with the layer, in undo and the .bgi):
 *                visible  a column - the layer shown or hidden (true / yes / 1 / x / show … shows it; false / no / 0 /
 *                         hide / an empty cell hides it)
 *                text     a column (text layers) - the words replaced; without one, {Column} in the text is filled
 *                         in ({#} = the data set's number)
 *                picture  a column (picture layers) - a picture by its file name (from 📁 Pictures… - a folder or
 *                         files picked; a path in the cell is matched by its file name) or a web / data address,
 *                         placed in the layer's box (its pixels' bounds when the variable was made): Fit, Fill, As is,
 *                         Conform (stretch), aligned at one of 9 points, clipped to the box or not; a picture not found
 *                         leaves the layer as designed
 *              orig {visible, str} = the layer as designed (taken while no data set is shown; a text edited while a
 *              data set is shown becomes the new design). The picture as designed stays in memory for "as designed".
 *   DATA SETS  S.dataSets {name, fields, rows, cur} (kept with the document and the .bgi): 📂 Import a .csv / .tsv /
 *              .txt (PCDocMerge.parseCSV - the first row names the columns), 📋 Paste, edit the cells, ＋ / 🗑 a row,
 *              ⤓ CSV. ◀ ▶ or the list shows a data set in the picture (one undo step); "— as designed —" puts the
 *              design back.
 *   EXPORT     every data set (or a range) flattened to PNG / JPEG - into the project (batch/<folder>, lib/batchStore),
 *              the image gallery, or downloaded - or ONE PDF with a page each (/api/pdf/save + a download). File
 *              names from a pattern: {doc} {#} {Column}. The document is left as it was. The waiting pill shows.
 * Pure (Node: scripts/test-ie37400.js): truthy, fieldIdx, valueOf, tokensIn, fillTokens, placeRect, alignOf,
 * fileNameFor, findPicture, baseName, cleanVars, cleanSets, problems, FITS, ALIGNS.
 */
(function (root) {
  "use strict";
  const MAX_ROWS = 5000, MAX_FIELDS = 100;
  const FITS = [["fit", "Fit (all of it inside the box)"], ["fill", "Fill (the box covered)"], ["asis", "As is (its own size)"], ["conform", "Conform (stretched to the box)"]];
  const ALIGNS = ["tl", "t", "tr", "l", "c", "r", "bl", "b", "br"];
  const TRUE = new Set(["true", "yes", "y", "1", "on", "show", "shown", "visible", "x", "✓", "✔"]);
  const FALSE = new Set(["false", "no", "n", "0", "off", "hide", "hidden", "", "-"]);
  /** a cell as shown / hidden */
  const truthy = (v) => { const s = String(v == null ? "" : v).trim().toLowerCase(); return TRUE.has(s) ? true : FALSE.has(s) ? false : true; };
  /** a column's index by its name (case and spaces do not matter); -1 when it is not there */
  const norm = (s) => String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, " ");
  const fieldIdx = (fields, name) => { const n = norm(name); return n ? (fields || []).findIndex((f) => norm(f) === n) : -1; };
  const valueOf = (fields, row, name) => { const i = fieldIdx(fields, name); return i < 0 || !row ? null : String(row[i] == null ? "" : row[i]); };
  /** the {Column} tokens in a text that name a column (+ {#}) */
  function tokensIn(str, fields) {
    const out = []; const re = /\{([^{}\n]{1,60})\}/g; let m;
    while ((m = re.exec(String(str || "")))) if (m[1] === "#" || fieldIdx(fields, m[1]) >= 0) out.push(m[1]);
    return out;
  }
  /** a text with its {Column} tokens filled in from a row ({#} = the data set's number, 1 = the first) */
  const fillTokens = (str, fields, row, index) => String(str == null ? "" : str).replace(/\{([^{}\n]{1,60})\}/g, (all, k) => (k === "#" ? String((index | 0) + 1) : fieldIdx(fields, k) >= 0 ? valueOf(fields, row, k) : all));
  /** an alignment point as fractions: [ax, ay] (0 = left / top, .5 = middle, 1 = right / bottom) */
  const alignOf = (a) => { const s = ALIGNS.includes(a) ? a : "c"; return [s.includes("l") ? 0 : s.includes("r") ? 1 : 0.5, s[0] === "t" ? 0 : s[0] === "b" ? 1 : 0.5]; };
  /** where a picture iw × ih goes in the box {x, y, w, h}: {x, y, w, h} */
  function placeRect(iw, ih, box, fit, align) {
    const [ax, ay] = alignOf(align); iw = Math.max(1, +iw || 1); ih = Math.max(1, +ih || 1);
    let w = iw, h = ih;
    if (fit === "conform") { w = box.w; h = box.h; }
    else if (fit === "fit" || fit === "fill" || !fit) { const k = (fit === "fill" ? Math.max : Math.min)(box.w / iw, box.h / ih); w = iw * k; h = ih * k; }
    const r = (v) => Math.round(v * 100) / 100;
    return { x: r(box.x + (box.w - w) * ax), y: r(box.y + (box.h - h) * ay), w: r(w), h: r(h) };
  }
  /** a file's name from a path or an address ("E:\\pics\\a.JPG" -> "a.JPG") */
  const baseName = (v) => String(v == null ? "" : v).trim().split(/[?#]/)[0].split(/[\\/]/).pop();
  /** a cell's picture among the picked names: the name, any case, with or without its extension -> the name, or null */
  function findPicture(value, names) {
    const b = baseName(value); if (!b) return null;
    const lo = b.toLowerCase(), stem = lo.replace(/\.[a-z0-9]{2,5}$/i, "");
    const list = Array.from(names || []);
    return list.find((n) => n.toLowerCase() === lo) || list.find((n) => n.toLowerCase().replace(/\.[a-z0-9]{2,5}$/i, "") === stem) || null;
  }
  const isAddress = (v) => /^(https?:|data:image\/|blob:|\/)/i.test(String(v || "").trim());
  /** a file name from the pattern: {doc} {#} (padded to the count's digits) {Column}; safe characters only */
  function fileNameFor(pattern, fields, row, index, total, docName, ext) {
    const pad = String(Math.max(1, total | 0)).length, num = String((index | 0) + 1).padStart(pad, "0");
    const stem = String(docName || "picture").replace(/\.[a-z0-9]{2,5}$/i, "");
    let s = String(pattern || "{doc}_{#}").replace(/\{([^{}]{1,60})\}/g, (all, k) => (k === "#" ? num : k.toLowerCase() === "doc" && fieldIdx(fields, k) < 0 ? stem : fieldIdx(fields, k) >= 0 ? valueOf(fields, row, k) : ""));
    s = s.replace(/[^\w .()-]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 90) || stem + "_" + num;
    return s + "." + (ext === "jpg" ? "jpg" : ext === "pdf" ? "pdf" : "png");
  }
  /** a layer's variables, tidy: {visible, text, picture, fit, align, clip, box, orig, shown, on} */
  function cleanVars(v) {
    v = v && typeof v === "object" ? v : {};
    const col = (s) => String(s == null ? "" : s).trim().slice(0, 60);
    const box = Array.isArray(v.box) && v.box.length === 4 && v.box.every((n) => isFinite(+n)) && +v.box[2] > 0 && +v.box[3] > 0 ? v.box.map((n) => Math.round(+n)) : null;
    return { visible: col(v.visible), text: col(v.text), picture: col(v.picture), fit: FITS.some(([k]) => k === v.fit) ? v.fit : "fit", align: ALIGNS.includes(v.align) ? v.align : "c",
      clip: v.clip !== false, box, orig: v.orig && typeof v.orig === "object" ? { visible: v.orig.visible !== false, str: typeof v.orig.str === "string" ? v.orig.str : null } : null,
      shown: typeof v.shown === "string" ? v.shown : null, on: !!v.on, tokens: !!v.tokens };
  }
  const anyVar = (v) => !!(v && (v.visible || v.text || v.picture));
  /** the data sets, tidy: {name, fields, rows, cur} */
  function cleanSets(s) {
    s = s && typeof s === "object" ? s : {};
    const fields = (Array.isArray(s.fields) ? s.fields : []).slice(0, MAX_FIELDS).map((f, i) => String(f == null ? "" : f).trim().slice(0, 60) || "Column " + (i + 1));
    const rows = (Array.isArray(s.rows) ? s.rows : []).slice(0, MAX_ROWS).filter(Array.isArray).map((r) => fields.map((_, i) => String(r[i] == null ? "" : r[i])));
    const cur = Number.isInteger(s.cur) && s.cur >= 0 && s.cur < rows.length ? s.cur : -1;
    return { name: String(s.name || "").slice(0, 120), fields, rows, cur };
  }
  /** what will not work: [text] - a variable's column missing, pictures not found */
  function problems(sets, layers, pictureNames) {
    const out = [], S = cleanSets(sets); pictureNames = Array.from(pictureNames || []);
    for (const L of layers || []) {
      const v = L && L.vars ? cleanVars(L.vars) : null; if (!v) continue;
      for (const k of ["visible", "text", "picture"]) if (v[k] && fieldIdx(S.fields, v[k]) < 0) out.push(`"${L.name}": no column "${v[k]}" for its ${k === "visible" ? "visibility" : k}`);
      if (v.picture && fieldIdx(S.fields, v.picture) >= 0) {
        const miss = S.rows.map((r) => valueOf(S.fields, r, v.picture)).filter((x) => x && !isAddress(x) && !findPicture(x, pictureNames));
        if (miss.length) out.push(`"${L.name}": ${miss.length} picture${miss.length > 1 ? "s" : ""} not among the picked ones (${miss.slice(0, 3).map(baseName).join(", ")}${miss.length > 3 ? " …" : ""}) - 📁 Pictures…`);
      }
    }
    return out;
  }
  const pure = { MAX_ROWS, MAX_FIELDS, FITS, ALIGNS, truthy, fieldIdx, valueOf, tokensIn, fillTokens, alignOf, placeRect, baseName, findPicture, isAddress, fileNameFor, cleanVars, anyVar, cleanSets, problems };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, win = doc.defaultView || root;
    if (!E.ui || !E.ui.addCmd) return;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const sets = () => { const d = S.dataSets; return d && Array.isArray(d.fields) && Array.isArray(d.rows) && Number.isInteger(d.cur) ? d : (S.dataSets = cleanSets(d)); };
    const isText = (L) => !!(L && L.text && typeof L.text.str === "string");
    const isPic = (L) => !!(L && L.type === "pixel" && L.canvas);
    const pictures = new Map();                  // picked files: name -> File
    const origPix = new WeakMap();               // a picture layer as designed (in memory)
    let panel = null, busy = false;

    /** a layer's pixels' bounds [x, y, w, h], or the whole picture */
    function boundsOf(L) {
      const c = L.canvas, w = c.width, h = c.height; let x0 = w, y0 = h, x1 = -1, y1 = -1;
      try {
        const d = c.getContext("2d").getImageData(0, 0, w, h).data;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      } catch (e) { /* fine */ }
      return x1 < 0 ? [0, 0, S.w, S.h] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
    }
    /** the layers a data set changes: [L] */
    function bound() {
      const F = sets().fields;
      return S.layers.filter((L) => L && L.type !== "group" && (anyVar(L.vars) || (isText(L) && tokensIn(L.vars && L.vars.orig && L.vars.on ? L.vars.orig.str : L.text.str, F).length)));
    }
    /** a picture by its cell: an Image (or null + a reason) */
    function loadPicture(value) {
      return new Promise((ok) => {
        const v = String(value || "").trim(); if (!v) return ok({ img: null, why: "empty" });
        let src = null, url = null;
        const nm = findPicture(v, pictures.keys());
        if (nm) src = url = URL.createObjectURL(pictures.get(nm)); else if (isAddress(v)) src = v; else return ok({ img: null, why: "not found: " + baseName(v) });
        const img = new win.Image(); if (/^https?:/i.test(src)) img.crossOrigin = "anonymous";
        img.onload = () => { ok({ img, url }); };
        img.onerror = () => { if (url) URL.revokeObjectURL(url); ok({ img: null, why: "could not be read: " + baseName(v) }); };
        img.src = src;
      });
    }
    /** load what a data set's picture variables need: Map(L -> Image), errors[] */
    async function prepare(row) {
      const S2 = sets(), pics = new Map(), errs = [];
      if (row < 0) return { pics, errs };
      for (const L of bound()) {
        const v = cleanVars(L.vars); if (!v.picture || !isPic(L)) continue;
        const val = valueOf(S2.fields, S2.rows[row], v.picture); if (val == null) continue;
        const r = await loadPicture(val); if (r.img) pics.set(L, r); else if (r.why !== "empty") errs.push(`${L.name}: ${r.why}`);
      }
      return { pics, errs };
    }
    function drawPicture(L, img, v) {
      const c = L.canvas, g = c.getContext("2d"), b = v.box || [0, 0, S.w, S.h], box = { x: b[0], y: b[1], w: b[2], h: b[3] };
      const r = placeRect(img.naturalWidth || img.width, img.naturalHeight || img.height, box, v.fit, v.align);
      g.save(); g.clearRect(0, 0, c.width, c.height);
      if (v.clip) { g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip(); }
      g.imageSmoothingQuality = "high"; g.drawImage(img, r.x, r.y, r.w, r.h); g.restore();
      L.ver = (L.ver || 0) + 1;
    }
    const copyCanvas = (c) => { const n = doc.createElement("canvas"); n.width = c.width; n.height = c.height; n.getContext("2d").drawImage(c, 0, 0); return n; };
    /** a data set into the layers (no undo step of its own); row -1 = as designed */
    function applyRaw(row, pics) {
      const S2 = sets(), rec = row >= 0 ? S2.rows[row] : null;
      for (const L of bound()) {
        const v = cleanVars(L.vars);
        if (!v.on) {                                         // showing the design: what it is now IS the design
          v.orig = { visible: L.visible !== false, str: isText(L) ? L.text.str : null };
          if (v.picture && isPic(L)) origPix.set(L, copyCanvas(L.canvas));
        } else if (isText(L) && v.shown != null && L.text.str !== v.shown) v.orig.str = L.text.str;   // edited while a data set showed
        if (!v.orig) v.orig = { visible: L.visible !== false, str: isText(L) ? L.text.str : null };
        if (v.visible) L.visible = rec ? truthy(valueOf(S2.fields, rec, v.visible)) : v.orig.visible;
        if (isText(L) && v.orig.str != null) {
          const s = !rec ? v.orig.str : v.text ? String(valueOf(S2.fields, rec, v.text) == null ? v.orig.str : valueOf(S2.fields, rec, v.text)) : fillTokens(v.orig.str, S2.fields, rec, row);
          if (s !== L.text.str) { L.text.str = s; D.rasterize(L); }
          v.shown = rec ? s : null;
        }
        if (v.picture && isPic(L)) {
          const p = rec && pics && pics.get(L);
          if (p) drawPicture(L, p.img, v);
          else if (origPix.has(L)) { const o = origPix.get(L), g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(o, 0, 0); L.ver = (L.ver || 0) + 1; }
        }
        v.on = !!rec; L.vars = v;
      }
      S2.cur = row;
    }
    const release = (pics) => { for (const p of pics.values()) if (p.url) URL.revokeObjectURL(p.url); };
    /** show a data set in the picture - one undo step (the view kept); -> {ok, errors} */
    async function show(row) {
      if (!S.w) { say("open a picture first"); return { ok: false, errors: ["no picture"] }; }
      const S2 = sets(); row = Math.max(-1, Math.min(S2.rows.length - 1, row | 0));
      const { pics, errs } = await prepare(row);
      const view = { zoom: S.zoom, panX: S.panX, panY: S.panY, userView: S.userView };
      E.docOp(row < 0 ? "Data sets: as designed" : `Data set ${row + 1}`, () => { applyRaw(row, pics); });
      Object.assign(S, view); if (E.applyView) E.applyView(); E.renderSoon && E.renderSoon();
      release(pics); paint();
      if (errs.length) say("📊 " + errs[0] + (errs.length > 1 ? ` (+${errs.length - 1})` : ""));
      return { ok: true, errors: errs };
    }
    (E.docExtras = E.docExtras || []).push({ snap: () => ({ cur: S.dataSets ? S.dataSets.cur : -1 }), put: (x) => { if (S.dataSets) S.dataSets.cur = x ? x.cur : -1; paint(); } });

    /** a layer's variables changed (one undo step) */
    function setVars(L, patch) {
      if (!L) return false;
      const v = cleanVars(Object.assign({}, L.vars || {}, patch || {}));
      if (v.picture && !v.box && isPic(L)) v.box = boundsOf(L);
      return E.structOp("Variables", () => { L.vars = anyVar(v) || v.on ? v : undefined; if (!L.vars) delete L.vars; });
    }

    /** every data set (or from..to, 1-based) as files: {format png|jpg|pdf, quality, pattern, dest project|gallery|download, folder, from, to} */
    async function exportAll(o) {
      o = Object.assign({ format: "png", quality: 0.92, pattern: "{doc}_{#}", dest: "project", folder: "", from: 1, to: 0 }, o || {});
      const S2 = sets(); if (!S.w) throw new Error("open a picture first"); if (!S2.rows.length) throw new Error("no data sets - 📂 Import a CSV first");
      if (busy) throw new Error("an export is running");
      const a = Math.max(1, o.from | 0), b = Math.min(S2.rows.length, (o.to | 0) || S2.rows.length); if (b < a) throw new Error("no data sets in that range");
      const folder = (o.folder || ("datasets-" + String(S.name || "picture").replace(/\.[a-z0-9]+$/i, ""))).replace(/[^\w .()-]+/g, "_").slice(0, 60);
      const L0 = bound(), keep = L0.map((L) => ({ L, visible: L.visible, text: isText(L) ? JSON.parse(JSON.stringify(L.text)) : null, pix: isPic(L) && L.vars && L.vars.picture ? copyCanvas(L.canvas) : null, vars: L.vars ? JSON.parse(JSON.stringify(L.vars)) : undefined }));
      const cur = S2.cur, rep = { done: 0, errors: [], saved: [], folder, pages: 0 }, used = new Set();
      let pdf = null, PL = null;
      if (o.format === "pdf") {
        PL = await new Promise((ok, no) => { if (win.PDFLib) return ok(win.PDFLib); const s = doc.createElement("script"); s.src = "/static/vendor/pdf-lib.min.js"; s.onload = () => (win.PDFLib ? ok(win.PDFLib) : no(new Error("pdf-lib did not load"))); s.onerror = () => no(new Error("pdf-lib is missing")); doc.head.appendChild(s); });
        pdf = await PL.PDFDocument.create(); pdf.setTitle(String(S.name || "Data sets")); pdf.setCreator("bitGen Studio"); pdf.setProducer("bitGen Studio");
      }
      busy = true;
      const work = async () => {
        for (let i = a - 1; i < b; i++) {
          if (panel) { const st = panel.querySelector("#dsProg"); if (st) st.textContent = `${i - a + 2} / ${b - a + 1}`; }
          try {
            const { pics, errs } = await prepare(i); errs.forEach((x) => rep.errors.push(`data set ${i + 1}: ${x}`));
            applyRaw(i, pics); release(pics);
            const flat = E.flatten();
            if (pdf) {
              const png = await new Promise((ok) => flat.toBlob(ok, "image/png")); const img = await pdf.embedPng(new Uint8Array(await png.arrayBuffer()));
              const pg = pdf.addPage([S.w * 0.75, S.h * 0.75]); pg.drawImage(img, { x: 0, y: 0, width: S.w * 0.75, height: S.h * 0.75 }); rep.pages++; rep.done++; continue;
            }
            let name = fileNameFor(o.pattern, S2.fields, S2.rows[i], i, S2.rows.length, S.name, o.format);
            for (let k = 2; used.has(name.toLowerCase()); k++) name = name.replace(/(?:_\d+)?\.(png|jpg)$/i, `_${k}.$1`);
            used.add(name.toLowerCase());
            const blob = await new Promise((ok) => flat.toBlob(ok, o.format === "jpg" ? "image/jpeg" : "image/png", o.quality));
            if (o.dest === "project") {
              const res = await win.fetch(`/api/batch/save?run=${encodeURIComponent(folder)}&name=${encodeURIComponent(name)}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: blob });
              const j = await res.json().catch(() => ({})); if (!res.ok) throw new Error(j.error || "the save was refused"); rep.saved.push(j.name || name);
            } else if (o.dest === "gallery") { const n = await E.saveToImages(blob, name); if (!n) throw new Error("the gallery did not take it"); rep.saved.push(n); }
            else { download(blob, name); rep.saved.push(name); await new Promise((ok) => win.setTimeout(ok, 120)); }
            rep.done++;
          } catch (e) { rep.errors.push(`data set ${i + 1}: ${e.message}`); }
        }
        if (pdf && rep.pages) {
          const bytes = await pdf.save(), stem = fileNameFor(o.pattern.replace(/\{#\}/g, "").replace(/[_ -]+$/, "") || "{doc}", [], [], 0, 1, S.name, "pdf").replace(/\.pdf$/, "");
          try { const r = await win.fetch("/api/pdf/save?name=" + encodeURIComponent(stem), { method: "POST", headers: { "Content-Type": "application/pdf" }, body: bytes }); const j = await r.json().catch(() => ({})); if (r.ok) rep.saved.push(j.name || stem + ".pdf"); } catch (e) { /* downloaded anyway */ }
          download(new Blob([bytes], { type: "application/pdf" }), stem + ".pdf");
        }
      };
      try { await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("📊 Exporting the data sets", work) : work()); }
      finally {
        for (const k of keep) {                               // the document as it was
          k.L.visible = k.visible;
          if (k.text) { k.L.text = k.text; D.rasterize(k.L); }
          if (k.pix) { const g = k.L.canvas.getContext("2d"); g.clearRect(0, 0, k.L.canvas.width, k.L.canvas.height); g.drawImage(k.pix, 0, 0); k.L.ver = (k.L.ver || 0) + 1; }
          if (k.vars === undefined) delete k.L.vars; else k.L.vars = k.vars;
        }
        S2.cur = cur; busy = false; E.refresh && E.refresh(); E.renderLayersPanel(); paint();
        if (panel) { const st = panel.querySelector("#dsProg"); if (st) st.textContent = ""; }
      }
      E.dataSets.last = rep;
      const where = o.format === "pdf" ? ` - one PDF, ${rep.pages} page${rep.pages === 1 ? "" : "s"}` : o.dest === "project" ? ` in the project's batch/${folder}` : o.dest === "gallery" ? " in the image gallery" : " (downloaded)";
      say(`📊 ${rep.done} data set${rep.done === 1 ? "" : "s"} exported${where}${rep.errors.length ? `, ${rep.errors.length} problem(s)` : ""}`);
      return rep;
    }
    function download(blob, name) { const a = doc.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click(); win.setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
    function importText(text, name) {
      const P = win.PCDocMerge; if (!P || !P.parseCSV) throw new Error("the CSV reader is missing");
      const r = P.parseCSV(text); if (!r.fields || !r.fields.length) throw new Error("no columns found - the first row names them");
      S.dataSets = cleanSets({ name: name || "", fields: r.fields, rows: r.rows, cur: -1 });
      paint(); return S.dataSets;
    }
    const csvCell = (s) => (/[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
    const toCSV = () => { const S2 = sets(); return [S2.fields].concat(S2.rows).map((r) => r.map((c) => csvCell(String(c))).join(",")).join("\r\n"); };

    /* ---- the panel */
    function open(focus) {
      if (!S.w) { say("open a picture first"); return null; }
      if (panel && panel.isConnected) { paint(); if (focus) { const el = panel.querySelector("#" + focus); if (el) el.scrollIntoView({ block: "nearest" }); } return panel; }
      const d = doc.createElement("div"); d.className = "kxdlg"; d.id = "pcDataSets";   // not .pcd: E.ui.dialog closes those (the Paste box would close the panel)
      d.style.cssText = "position:fixed;left:auto;right:24px;top:80px;transform:none;width:600px;max-width:94vw;max-height:88vh;overflow:auto;padding:0 8px 8px";
      d.innerHTML = `<h4 style="cursor:move;margin:0 -8px 6px">📊 Variables &amp; Data Sets</h4>
        <div id="dsVars"></div>
        <div class="kxrow" style="margin-top:6px"><b>Data sets</b><span id="dsInfo" style="color:var(--pc-dim);flex:1"></span></div>
        <div class="kxrow"><button class="ghost" id="dsImport" title="A .csv / .tsv / .txt file - the first row names the columns">📂 Import…</button><button class="ghost" id="dsPaste" title="Paste rows from a spreadsheet">📋 Paste…</button><button class="ghost" id="dsAddRow">＋ Row</button><button class="ghost" id="dsAddCol">＋ Column</button><button class="ghost" id="dsDelRow" title="Delete the shown data set's row">🗑 Row</button><button class="ghost" id="dsCsv" title="Download the table as a .csv">⤓ CSV</button><button class="ghost" id="dsPics" title="The pictures the picture variables name - a folder or files">📁 Pictures…</button><input type="file" id="dsFile" accept=".csv,.tsv,.txt,text/csv,text/plain" style="display:none"><input type="file" id="dsPicFiles" accept="image/*" multiple webkitdirectory style="display:none"></div>
        <div id="dsTable" style="max-height:200px;overflow:auto;border:1px solid var(--pc-line);border-radius:4px;margin:4px 0"></div>
        <div class="kxrow"><button class="ghost" id="dsPrev" title="The data set before">◀</button><select id="dsCur" style="flex:1" title="Show a data set in the picture (one undo step)"></select><button class="ghost" id="dsNext" title="The next data set">▶</button></div>
        <div id="dsProblems" style="color:#e0a040;font-size:11px;margin:2px 0"></div>
        <div class="kxrow" id="dsExportRow" style="margin-top:6px"><b>Export</b><span style="color:var(--pc-dim)">every data set as a file</span></div>
        <div class="kxrow"><span>Names</span><input type="text" id="dsPattern" value="{doc}_{#}" style="flex:1" title="{doc} = the picture's name, {#} = the data set's number, {Column} = a column's value"><select id="dsFormat"><option value="png">PNG</option><option value="jpg">JPEG</option><option value="pdf">One PDF (a page each)</option></select><span>Quality</span><input type="number" id="dsQ" min="10" max="100" value="92" style="width:52px"></div>
        <div class="kxrow"><span>Data sets</span><input type="number" id="dsFrom" min="1" value="1" style="width:60px"><span>to</span><input type="number" id="dsTo" min="1" style="width:60px"><select id="dsDest" title="Where the files go"><option value="project">Project folder (batch)</option><option value="gallery">Image gallery</option><option value="download">Download each</option></select><input type="text" id="dsFolder" placeholder="folder name" style="width:130px" title="The folder in the project's batch/"></div>
        <div class="kxrow"><button class="ghost" id="dsExport" style="border-color:var(--pc-accent)">⤓ Export Data Sets as Files</button><span id="dsProg" style="color:var(--pc-dim)"></span><span style="flex:1"></span><button class="ghost" id="dsClose">Close</button></div>`;
      (E.kx || E.host || doc.body).appendChild(d); panel = d;   // inside .kx: its theme colours if (E.ui.dragDialog) E.ui.dragDialog(d);
      const q = (id) => d.querySelector("#" + id);
      d.addEventListener("keydown", (e) => e.stopPropagation());
      q("dsImport").onclick = () => q("dsFile").click();
      q("dsFile").onchange = async () => { const f = q("dsFile").files[0]; q("dsFile").value = ""; if (!f) return; try { importText(await f.text(), f.name); say(`📊 ${S.dataSets.rows.length} data sets from ${f.name}`); } catch (e) { say("📊 " + e.message); } };
      q("dsPaste").onclick = () => E.ui.dialog("Paste Data Sets", `<div style="color:var(--pc-dim)">Rows from a spreadsheet or a CSV - the first row names the columns.</div><textarea id="dsPasteBox" style="width:100%;height:180px;font:12px ui-monospace,Consolas,monospace"></textarea>`,
        (dd) => { try { importText(dd.querySelector("#dsPasteBox").value, "pasted"); } catch (e) { say("📊 " + e.message); return false; } return true; }, { okLabel: "Use these" });
      q("dsAddRow").onclick = () => { const S2 = sets(); if (!S2.fields.length) S2.fields = ["Column 1"]; S2.rows.push(S2.fields.map(() => "")); paint(); };
      q("dsAddCol").onclick = () => { const S2 = sets(); const n = "Column " + (S2.fields.length + 1); S2.fields.push(n); S2.rows.forEach((r) => r.push("")); paint(); };
      q("dsDelRow").onclick = () => { const S2 = sets(); if (S2.cur < 0) return say("📊 show the data set to delete first"); S2.rows.splice(S2.cur, 1); S2.cur = -1; paint(); };
      q("dsCsv").onclick = () => download(new Blob(["\ufeff" + toCSV()], { type: "text/csv" }), (String(sets().name || S.name || "data").replace(/\.[a-z0-9]+$/i, "") || "data") + ".csv");
      q("dsPics").onclick = () => q("dsPicFiles").click();
      q("dsPicFiles").onchange = () => { const fs = Array.from(q("dsPicFiles").files || []); q("dsPicFiles").value = ""; addPictures(fs); };
      q("dsCur").onchange = () => show(+q("dsCur").value);
      q("dsPrev").onclick = () => { const S2 = sets(); if (S2.rows.length) show(S2.cur <= 0 ? S2.rows.length - 1 : S2.cur - 1); };
      q("dsNext").onclick = () => { const S2 = sets(); if (S2.rows.length) show(S2.cur >= S2.rows.length - 1 ? 0 : S2.cur + 1); };
      q("dsFormat").onchange = () => { const pdfOn = q("dsFormat").value === "pdf"; q("dsDest").disabled = pdfOn; q("dsFolder").disabled = pdfOn; };
      q("dsExport").onclick = async () => {
        q("dsExport").disabled = true;
        try {
          const rep = await exportAll({ format: q("dsFormat").value, quality: Math.max(0.1, Math.min(1, (+q("dsQ").value || 92) / 100)), pattern: q("dsPattern").value, dest: q("dsDest").value, folder: q("dsFolder").value.trim(), from: +q("dsFrom").value || 1, to: +q("dsTo").value || 0 });
          E.ui.dialog("Data Sets Exported", `<div>${rep.done} data set(s) exported${q("dsFormat").value === "pdf" ? " as one PDF" : q("dsDest").value === "project" ? ` to the project's batch/${esc(rep.folder)}` : ""}.</div>${rep.errors.length ? `<div style="margin-top:6px;color:var(--pc-dim)">Problems:</div><div style="max-height:160px;overflow:auto;font-size:11px">${rep.errors.map((x) => `<div>${esc(x)}</div>`).join("")}</div>` : ""}`, () => true, { okLabel: "OK" });
        } catch (e) { say("📊 " + e.message); }
        q("dsExport").disabled = false;
      };
      q("dsClose").onclick = () => { d.remove(); panel = null; };
      paint();
      if (focus) { const el = q(focus); if (el) el.scrollIntoView({ block: "nearest" }); }
      return d;
    }
    function addPictures(files) {
      let n = 0; for (const f of files || []) if (f && /^image\//.test(f.type || "") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test((f && f.name) || "")) { pictures.set(f.name, f); n++; }
      say(`📁 ${n} picture${n === 1 ? "" : "s"} ready (${pictures.size} in all)`); paint(); return n;
    }
    function colInput(id, val, tip) {
      const F = sets().fields;
      return `<input type="text" id="${id}" value="${esc(val)}" list="dsCols" placeholder="a column" style="width:130px" title="${esc(tip)}">`;
    }
    function paintVars() {
      const box = panel && panel.querySelector("#dsVars"); if (!box) return;
      const L = E.layer(), F = sets().fields;
      const list = `<datalist id="dsCols">${F.map((f) => `<option value="${esc(f)}">`).join("")}</datalist>`;
      if (!L || L.type === "group" || L.type === "adjust") { box.innerHTML = list + `<div class="kxrow"><b>Variables</b><span style="color:var(--pc-dim)">pick a picture or text layer</span></div>`; return; }
      const v = cleanVars(L.vars), t = isText(L), p = isPic(L);
      const toks = t ? tokensIn(v.on && v.orig ? v.orig.str : L.text.str, F) : [];
      box.innerHTML = list + `<div class="kxrow"><b>Variables</b><span style="color:var(--pc-dim)">of "${esc(L.name)}"</span></div>
        <div class="kxrow"><label style="width:110px"><input type="checkbox" id="dsVisOn"${v.visible ? " checked" : ""}> Visibility</label>${colInput("dsVis", v.visible, "A column of true / false (yes / no, 1 / 0, x / empty)")}</div>`
        + (t ? `<div class="kxrow"><label style="width:110px"><input type="checkbox" id="dsTxtOn"${v.text ? " checked" : ""}> Text</label>${colInput("dsTxt", v.text, "A column - the words replaced")}<span style="color:var(--pc-dim);font-size:11px">${toks.length ? "fills " + toks.map((k) => "{" + esc(k) + "}").join(" ") : "or put {Column} in the text"}</span></div>` : "")
        + (p ? `<div class="kxrow"><label style="width:110px"><input type="checkbox" id="dsPicOn"${v.picture ? " checked" : ""}> Picture</label>${colInput("dsPic", v.picture, "A column of picture file names (📁 Pictures…) or addresses")}</div>
          <div class="kxrow"><span>Fit</span><select id="dsFit">${FITS.map(([k, l]) => `<option value="${k}"${k === v.fit ? " selected" : ""}>${l}</option>`).join("")}</select><span>Align</span><select id="dsAlign">${ALIGNS.map((k) => `<option value="${k}"${k === v.align ? " selected" : ""}>${{ tl: "↖ top left", t: "↑ top", tr: "↗ top right", l: "← left", c: "• middle", r: "→ right", bl: "↙ bottom left", b: "↓ bottom", br: "↘ bottom right" }[k]}</option>`).join("")}</select><label><input type="checkbox" id="dsClip"${v.clip ? " checked" : ""}> Clip to the box</label></div>
          <div class="kxrow"><span style="color:var(--pc-dim)">Box ${v.box ? v.box.join(", ") : "(its pixels' bounds when you tick Picture)"}</span><button class="ghost" id="dsBox" title="The box = the layer's pixels now">⊡ Use its bounds now</button></div>` : "")
        + (!t && !p ? `<div style="color:var(--pc-dim);font-size:11px">This kind of layer can only be shown or hidden.</div>` : "");
      const q = (id) => box.querySelector("#" + id);
      const upd = () => {
        const patch = { visible: q("dsVisOn").checked ? q("dsVis").value.trim() || F[0] || "Visible" : "" };
        if (t) patch.text = q("dsTxtOn").checked ? q("dsTxt").value.trim() || F[0] || "Text" : "";
        if (p) Object.assign(patch, { picture: q("dsPicOn").checked ? q("dsPic").value.trim() || F[0] || "Picture" : "", fit: q("dsFit").value, align: q("dsAlign").value, clip: q("dsClip").checked });
        setVars(L, patch); paint();
      };
      box.querySelectorAll("input,select").forEach((el) => { if (el.id !== "dsBox") el.onchange = upd; });
      if (q("dsBox")) q("dsBox").onclick = () => { setVars(L, { box: boundsOf(L) }); paint(); };
    }
    function paintTable() {
      const box = panel && panel.querySelector("#dsTable"); if (!box) return;
      const S2 = sets(), show_ = S2.rows.slice(0, 500);
      if (!S2.fields.length) { box.innerHTML = `<div style="padding:8px;color:var(--pc-dim)">No data yet - 📂 Import a CSV (the first row names the columns: e.g. Name, Title, Photo, ShowBadge), 📋 Paste, or ＋ Column / ＋ Row.</div>`; return; }
      box.innerHTML = `<table style="border-collapse:collapse;font-size:12px;width:100%"><thead><tr><th style="width:28px">#</th>${S2.fields.map((f, c) => `<th><input type="text" data-h="${c}" value="${esc(f)}" style="width:100%;font-weight:bold" title="The column's name"></th>`).join("")}</tr></thead><tbody>`
        + show_.map((r, i) => `<tr${i === S2.cur ? ' style="background:var(--pc-on)"' : ""}><td><a href="#" data-show="${i}" title="Show it" style="color:var(--pc-accent)">${i + 1}</a></td>${r.map((c, k) => `<td><input type="text" data-r="${i}" data-c="${k}" value="${esc(c)}" style="width:100%"></td>`).join("")}</tr>`).join("")
        + `</tbody></table>${S2.rows.length > 500 ? `<div style="color:var(--pc-dim);padding:4px">the first 500 of ${S2.rows.length} shown - all are exported</div>` : ""}`;
      box.querySelectorAll("input[data-r]").forEach((el) => { el.onchange = () => { S2.rows[+el.dataset.r][+el.dataset.c] = el.value; paintMeta(); if (+el.dataset.r === S2.cur) show(S2.cur); }; });
      box.querySelectorAll("input[data-h]").forEach((el) => { el.onchange = () => { S2.fields[+el.dataset.h] = el.value.trim() || "Column " + (+el.dataset.h + 1); paint(); }; });
      box.querySelectorAll("a[data-show]").forEach((el) => { el.onclick = (e) => { e.preventDefault(); show(+el.dataset.show); }; });
    }
    function paintMeta() {
      if (!panel) return; const S2 = sets(), q = (id) => panel.querySelector("#" + id);
      q("dsInfo").textContent = S2.fields.length ? ` ${S2.rows.length} data set${S2.rows.length === 1 ? "" : "s"} · ${S2.fields.length} column${S2.fields.length === 1 ? "" : "s"}${S2.name ? " · " + S2.name : ""}${pictures.size ? ` · ${pictures.size} picture${pictures.size === 1 ? "" : "s"} picked` : ""}` : "";
      const lab = (r, i) => `${i + 1}: ${r.slice(0, 3).filter((x) => x).join(" · ").slice(0, 60)}`;
      q("dsCur").innerHTML = `<option value="-1"${S2.cur < 0 ? " selected" : ""}>— as designed —</option>` + S2.rows.slice(0, 2000).map((r, i) => `<option value="${i}"${i === S2.cur ? " selected" : ""}>${esc(lab(r, i))}</option>`).join("");
      if (!q("dsTo").value || +q("dsTo").value > S2.rows.length) q("dsTo").value = S2.rows.length || "";
      const pr = problems(S2, bound(), pictures.keys()), nb = bound().length;
      q("dsProblems").innerHTML = (S2.rows.length && !nb ? "<div>No layer has a variable yet - pick a layer and tick Visibility, Text or Picture (or put {Column} in a text).</div>" : "") + pr.map((x) => `<div>⚠ ${esc(x)}</div>`).join("");
    }
    function paint() { if (!panel || !panel.isConnected) { panel = null; return; } paintVars(); paintTable(); paintMeta(); }

    /* ---- Properties: a layer's variables */
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      if (panel) paintVars();
      if (!A || !anyVar(A.vars)) return;
      const v = cleanVars(A.vars), parts = [v.visible && "Visibility ← " + v.visible, v.text && "Text ← " + v.text, v.picture && "Picture ← " + v.picture].filter(Boolean);
      const row = doc.createElement("div"); row.className = "kxrow"; row.id = "ppVars";
      row.innerHTML = `<b>📊</b><span style="flex:1;color:var(--pc-dim);overflow:hidden;text-overflow:ellipsis" title="${esc(parts.join(" · "))}">${esc(parts.join(" · "))}</span><button class="ghost" id="ppVarsEd">Variables…</button>`;
      box.appendChild(row); row.querySelector("#ppVarsEd").onclick = () => open();
    }]);

    /* ---- the menus */
    const C = E.ui.addCmd, on = { enabled: () => !!S.w };
    C("image.vardefine", "📊 Define…", "", () => open("dsVars"), on);
    C("image.datasets", "Data Sets…", "", () => open("dsTable"), on);
    C("file.exportdatasets", "Data Sets as Files…", "", () => open("dsExportRow"), on);
    C("layer.variables", "📊 Variables…", "", () => open("dsVars"), on);
    const M = (n) => E.ui.MENUS.find(([x]) => x === n);
    const IM = M("Image"); if (IM) IM[1].push(E.ui.sep, { label: "Variables", items: ["image.vardefine", "image.datasets"] });
    const FM = M("File"); if (FM) { const items = FM[1]; let at = items.indexOf("file.exportboards"); if (at < 0) at = items.indexOf("file.export"); items.splice(at >= 0 ? at + 1 : items.length, 0, "file.exportdatasets"); }
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["layer.variables"]);
    E.dataSets = { open, show, exportAll, importText, toCSV, setVars, bound, addPictures, pictures, panel: () => panel, sets, boundsOf, last: null };
  }

  const PCDataSets = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCDataSets;
  root.PCDataSets = PCDataSets;
})(typeof window !== "undefined" ? window : globalThis);
