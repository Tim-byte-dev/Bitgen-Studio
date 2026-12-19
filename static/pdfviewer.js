/* bitGen Studio — static/pdfviewer.js (3.455.0): 📄 the PDF VIEWER dialog. Tim (18 Dec): "create a pdf viewer dialog for pdf files".
 * 3.458.0 (Tim: "add editing tools to the pdf viewer so user can edit pdf on the fly"): ✏ Edit opens the tool bar -
 *   🖐 pick (drag to move, Delete removes, double-click a text to change it) · T text (click, type; Enter = done, Shift+Enter = a new line)
 *   ✎ pen · 🖍 highlight · ▭ box · ⬜ white-out (covers what is under it) · 🖼 picture (pick one, then drag its box or click)
 *   the colour and the size (text size / line width, in pt) · ↻ turn the page · ＋ a blank page after it · 🗑 delete the page
 *   ↶ undo (Ctrl+Z) · 💾 Save (the old version goes to the project's recycle bin) · 💾 Save a copy… (a new name beside it)
 * The edits are drawn over the pages as you go (an SVG per page, in the page's own units) and written INTO the PDF by pdf-lib when it is
 * saved (static/vendor - offline): text as real PDF text (Helvetica; letters it has not got = a picture of the words), shapes and pen lines
 * as vectors, pictures embedded. A page change (turn / blank / delete) writes the edits in first, then reloads.
 *
 *   H3PdfView.open(url, title, target?)   target {folder, name} = where 💾 Save writes (routes/documents.js POST /api/documents/file);
 *                                         none = 💾 Save makes a copy in the project's pdf folder
 *   H3PdfView.close()  ·  H3PdfView.state()  ·  H3PdfView.bake() -> the PDF's bytes with the edits (tests)
 * Used by the Gallery's 📄 Documents tab and Assets ▸ Docs (static/galdocs.js); anything else can open a PDF with it. */
(function (root) {
  "use strict";
  const doc = root.document;
  const S = { pdf: null, url: "", title: "", scale: 1, fit: true, pages: [], obs: null, gen: 0, bytes: null, target: null,
    edit: false, tool: "pick", color: "#d23b30", size: 14, marks: {}, undo: [], sel: null, dirty: false, pic: null, typing: null };
  const TOOLS = [["pick", "🖐", "Pick - drag a mark to move it, Delete removes it, double-click a text to change it"], ["text", "T", "Text - click where it goes and type (Enter = done, Shift+Enter = a new line)"],
    ["pen", "✎", "Pen - draw"], ["hl", "🖍", "Highlight - drag over the words"], ["box", "▭", "Box - drag a frame"], ["white", "⬜", "White-out - drag over what should go"],
    ["img", "🖼", "Picture - pick one, then drag its box on the page (or click)"]];

  function loadScript(src, ready) {
    return new Promise((res, rej) => {
      const have = ready(); if (have) return res(have);
      const s = doc.createElement("script"); s.src = src;
      s.onload = () => { const v = ready(); v ? res(v) : rej(new Error(src + " did not load")); }; s.onerror = () => rej(new Error(src + " did not load"));
      doc.head.appendChild(s);
    });
  }
  const pdfjs = () => loadScript("/static/vendor/pdf.min.js", () => root.pdfjsLib).then((L) => {
    if (L.GlobalWorkerOptions && !L.GlobalWorkerOptions.workerSrc) L.GlobalWorkerOptions.workerSrc = "/static/vendor/pdf.worker.min.js";
    return L;
  });
  const pdflib = () => loadScript("/static/vendor/pdf-lib.min.js", () => root.PDFLib);
  const say = (m) => { const e = doc.getElementById("pdfvSay"); if (e) e.textContent = m; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function css() {
    if (doc.getElementById("pdfvCss")) return;
    const st = doc.createElement("style"); st.id = "pdfvCss";
    st.textContent = "#pdfvDlg{width:min(1100px,94vw);height:min(92vh,1400px);padding:0;border:1px solid #3a3530;border-radius:8px;background:#1d1b19;color:#ddd;display:none;flex-direction:column}"
      + "#pdfvDlg[open]{display:flex}#pdfvDlg::backdrop{background:rgba(0,0,0,.6)}"
      + "#pdfvBar,#pdfvTools{display:flex;gap:6px;align-items:center;padding:6px 10px;border-bottom:1px solid #3a3530;flex:none;flex-wrap:wrap}"
      + "#pdfvTools{background:#24211e;gap:4px}#pdfvTools[hidden]{display:none}#pdfvTools .sep{width:1px;height:20px;background:#3a3530;margin:0 4px}"
      + "#pdfvTools button{padding:2px 8px;min-width:30px}#pdfvTools button.on{border-color:var(--tiger,#f59e2c);color:var(--tiger,#f59e2c);background:rgba(245,158,44,.12)}"
      + "#pdfvTools input[type=number]{width:52px}#pdfvTools input[type=color]{width:30px;height:24px;padding:0;border:none;background:none}#pdfvSay{font-size:11.5px;opacity:.75;margin-left:6px}"
      + "#pdfvBar .t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:36%}#pdfvBar .sp{flex:1}#pdfvBar .dirty{color:var(--tiger,#f59e2c)}"
      + "#pdfvBar button{padding:2px 9px}#pdfvEdit.on{border-color:var(--tiger,#f59e2c);color:var(--tiger,#f59e2c)}#pdfvPage{width:46px;text-align:center}#pdfvZoom{min-width:48px;text-align:center;font-size:12px;opacity:.8}"
      + "#pdfvBody{flex:1;overflow:auto;background:#2a2724;padding:14px 0}"
      + "#pdfvBody .pg{margin:0 auto 14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.5);position:relative}"
      + "#pdfvBody .pg canvas{display:block;width:100%;height:100%}#pdfvBody .pg .n{position:absolute;right:6px;bottom:4px;font-size:11px;color:#888}"
      + "#pdfvBody .pg svg.mk{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}"
      + "#pdfvDlg.editing #pdfvBody .pg svg.mk{pointer-events:auto;cursor:crosshair}#pdfvDlg.editing.t-pick #pdfvBody .pg svg.mk{cursor:default}"
      + "#pdfvDlg.editing.t-pick svg.mk [data-i]{cursor:move}#pdfvDlg.editing.t-text #pdfvBody .pg svg.mk{cursor:text}"
      + "#pdfvBody .pg textarea.pdfvType{position:absolute;z-index:3;background:rgba(255,255,255,.85);border:1px dashed #f59e2c;outline:none;resize:none;overflow:hidden;padding:0;margin:0;font-family:Helvetica,Arial,sans-serif;line-height:1.2;white-space:pre;min-width:40px}"
      + "#pdfvMsg{padding:30px;text-align:center;opacity:.8}";
    doc.head.appendChild(st);
  }
  function dialog() {
    let d = doc.getElementById("pdfvDlg"); if (d) return d;
    css();
    d = doc.createElement("dialog"); d.id = "pdfvDlg"; d.setAttribute("aria-label", "PDF viewer");
    d.innerHTML = `<div id="pdfvBar"><span class="t" id="pdfvTitle"></span><span class="sp"></span>`
      + `<button type="button" class="ghost" id="pdfvEdit" title="Edit the PDF - text, pen, highlight, boxes, white-out, pictures, pages" aria-label="Edit">✏ Edit</button>`
      + `<button type="button" class="ghost" id="pdfvPrev" title="The page before (PageUp)" aria-label="Previous page">◀</button>`
      + `<input id="pdfvPage" type="text" inputmode="numeric" aria-label="Page"> <span id="pdfvOf"></span>`
      + `<button type="button" class="ghost" id="pdfvNext" title="The next page (PageDown)" aria-label="Next page">▶</button>`
      + `<button type="button" class="ghost" id="pdfvOut" title="Smaller (Ctrl -)" aria-label="Zoom out">−</button><span id="pdfvZoom"></span>`
      + `<button type="button" class="ghost" id="pdfvIn" title="Bigger (Ctrl +)" aria-label="Zoom in">+</button>`
      + `<button type="button" class="ghost" id="pdfvFit" title="Fit the width" aria-label="Fit the width">⤢</button>`
      + `<button type="button" class="ghost" id="pdfvSave" title="Download a copy (with your edits)" aria-label="Download a copy">⬇</button>`
      + `<button type="button" class="ghost" id="pdfvClose" title="Close (Esc)" aria-label="Close">✕</button></div>`
      + `<div id="pdfvTools" hidden>` + TOOLS.map(([id, ic, tip]) => `<button type="button" class="ghost" data-tool="${id}" title="${esc(tip)}" aria-label="${esc(tip.split(" - ")[0])}">${ic}</button>`).join("")
      + `<span class="sep"></span><input type="color" id="pdfvColor" title="Colour" aria-label="Colour" value="#d23b30">`
      + `<input type="number" id="pdfvSize" min="1" max="200" step="1" value="14" title="Text size / line width (pt)" aria-label="Size">`
      + `<span class="sep"></span><button type="button" class="ghost" id="pdfvRot" title="Turn this page a quarter turn" aria-label="Turn the page">↻</button>`
      + `<button type="button" class="ghost" id="pdfvAdd" title="A blank page after this one" aria-label="Add a blank page">＋</button>`
      + `<button type="button" class="ghost" id="pdfvDel" title="Delete this page" aria-label="Delete the page">🗑</button>`
      + `<span class="sep"></span><button type="button" class="ghost" id="pdfvUndo" title="Undo (Ctrl+Z)" aria-label="Undo">↶</button>`
      + `<button type="button" class="ghost" id="pdfvWrite" title="Save - the old version goes to the project's recycle bin" aria-label="Save">💾 Save</button>`
      + `<button type="button" class="ghost" id="pdfvCopy" title="Save a copy with a new name" aria-label="Save a copy">💾 Copy…</button>`
      + `<span id="pdfvSay"></span><input type="file" id="pdfvPic" accept="image/png, image/jpeg, image/webp" hidden></div>`
      + `<div id="pdfvBody" tabindex="0"><div id="pdfvMsg">Opening…</div></div>`;
    doc.body.appendChild(d);
    const $ = (id) => doc.getElementById(id);
    $("pdfvClose").onclick = () => { askClose(); };
    $("pdfvPrev").onclick = () => go(cur() - 1);
    $("pdfvNext").onclick = () => go(cur() + 1);
    $("pdfvIn").onclick = () => { S.fit = false; zoom(S.scale * 1.2); };   // a zoom of your own stays when the pages reload (a save, a page change)
    $("pdfvOut").onclick = () => { S.fit = false; zoom(S.scale / 1.2); };
    $("pdfvFit").onclick = () => { S.fit = true; zoom(fitScale()); };
    $("pdfvSave").onclick = () => download();
    $("pdfvEdit").onclick = () => editing(!S.edit);
    $("pdfvPage").onchange = () => go(parseInt($("pdfvPage").value, 10) || 1);
    d.querySelectorAll("#pdfvTools [data-tool]").forEach((b) => { b.onclick = () => pickTool(b.dataset.tool); });
    $("pdfvColor").oninput = () => { S.color = $("pdfvColor").value; const m = selMark(); if (m && m.t !== "white" && m.t !== "img") { push(S.sel.n); m.color = S.color; changed(S.sel.n); } };
    $("pdfvSize").oninput = () => { S.size = Math.max(1, Math.min(200, +$("pdfvSize").value || 14)); const m = selMark(); if (m && (m.t === "text" || m.t === "pen" || m.t === "box")) { push(S.sel.n); if (m.t === "text") m.size = S.size; else m.width = S.size / 7; changed(S.sel.n); } };
    $("pdfvPic").onchange = () => picPicked();
    $("pdfvRot").onclick = () => pageOp("rotate");
    $("pdfvAdd").onclick = () => pageOp("blank");
    $("pdfvDel").onclick = () => pageOp("delete");
    $("pdfvUndo").onclick = () => undo();
    $("pdfvWrite").onclick = () => write(false);
    $("pdfvCopy").onclick = () => write(true);
    d.addEventListener("close", () => clear());
    d.addEventListener("cancel", (e) => { if (S.typing) { e.preventDefault(); return; } if (S.dirty) { e.preventDefault(); askClose(); } });
    // the keys on the document (a click on a page leaves the focus on the page's body): only while this viewer is the dialog in front
    doc.addEventListener("keydown", (e) => {
      if (!d.open || (e.target !== doc.body && !d.contains(e.target))) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "PageDown") { e.preventDefault(); go(cur() + 1); } else if (e.key === "PageUp") { e.preventDefault(); go(cur() - 1); }
      else if ((e.ctrlKey || e.metaKey) && (e.key === "+" || e.key === "=")) { e.preventDefault(); S.fit = false; zoom(S.scale * 1.2); }
      else if ((e.ctrlKey || e.metaKey) && e.key === "-") { e.preventDefault(); S.fit = false; zoom(S.scale / 1.2); }
      else if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z") && S.edit) { e.preventDefault(); undo(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && S.edit && S.sel) { e.preventDefault(); removeSel(); }
    });
    $("pdfvBody").addEventListener("scroll", () => { const n = cur(); if (doc.activeElement !== $("pdfvPage")) $("pdfvPage").value = n; });
    return d;
  }
  const body = () => doc.getElementById("pdfvBody");
  function cur() {
    const b = body(); if (!b || !S.pages.length) return 1;
    const mid = b.scrollTop + b.clientHeight / 3;
    let n = 1; for (const p of S.pages) { if (p.el.offsetTop <= mid) n = p.n; else break; }
    return n;
  }
  function go(n) {
    if (!S.pages.length) return;
    const p = S.pages[Math.max(1, Math.min(S.pages.length, n)) - 1];
    body().scrollTop = p.el.offsetTop - 8; doc.getElementById("pdfvPage").value = p.n;
  }
  function fitScale() {
    const p = S.pages[0]; if (!p) return 1;
    return Math.max(0.2, Math.min(4, (body().clientWidth - 40) / p.w));
  }
  function zoom(s) {
    const at = cur(); S.scale = Math.max(0.2, Math.min(5, s));
    doc.getElementById("pdfvZoom").textContent = Math.round(S.scale * 100) + "%";
    for (const p of S.pages) { p.el.style.width = Math.round(p.w * S.scale) + "px"; p.el.style.height = Math.round(p.h * S.scale) + "px"; p.drawn = 0; }
    go(at); watch();
  }
  async function draw(p) {
    if (p.drawn === S.scale || p.busy) return;
    p.busy = true; const g = S.gen;
    try {
      const page = await S.pdf.getPage(p.n); if (g !== S.gen) return;
      const dpr = root.devicePixelRatio || 1, vp = page.getViewport({ scale: S.scale * dpr });
      const c = doc.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; if (g !== S.gen) return;
      const old = p.el.querySelector("canvas"); if (old) old.remove();
      p.el.insertBefore(c, p.el.firstChild); p.drawn = S.scale;
    } catch (e) { p.el.title = "This page could not be drawn: " + e.message; }
    finally { p.busy = false; }
  }
  function watch() {
    if (S.obs) S.obs.disconnect();
    S.obs = new root.IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const p = S.pages.find((x) => x.el === e.target); if (p) draw(p); } }, { root: body(), rootMargin: "600px 0px" });
    for (const p of S.pages) S.obs.observe(p.el);
  }
  function clear() { S.gen++; if (S.obs) S.obs.disconnect(); S.obs = null; try { if (S.pdf) S.pdf.destroy(); } catch (e) { /* gone */ } S.pdf = null; S.pages = []; S.typing = null; }

  /* ================= the edits: marks in each page's own units (pdf.js at scale 1, top-left origin) ================= */
  const pageOf = (n) => S.pages[n - 1];
  const marksOf = (n) => (S.marks[n] = S.marks[n] || []);
  const selMark = () => (S.sel ? (S.marks[S.sel.n] || [])[S.sel.i] : null);
  function push(n) { S.undo.push({ kind: "marks", n, before: clone(marksOf(n)) }); if (S.undo.length > 200) S.undo.shift(); }
  function changed(n) { S.dirty = true; renderMarks(pageOf(n)); title(); }
  function title() { const t = doc.getElementById("pdfvTitle"); if (t) t.innerHTML = "📄 " + esc(S.title) + (S.dirty ? ' <span class="dirty" title="Not saved yet">●</span>' : ""); }
  function markSvg(m, i, on) {
    const sel = on ? ' stroke-dasharray="4 3"' : "", ring = (x, y, w, h) => (on ? `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="#f59e2c" stroke-width="1.2" stroke-dasharray="4 3" pointer-events="none"/>` : "");
    if (m.t === "text") {
      const L = String(m.text).split("\n"), w = Math.max(...L.map((l) => textWidth(l, m.size))), h = L.length * m.size * 1.2;
      return `<g data-i="${i}"><rect x="${m.x}" y="${m.y}" width="${w}" height="${h}" fill="transparent"/>` + L.map((l, k) => `<text x="${m.x}" y="${m.y + m.size * 0.8 + k * m.size * 1.2}" font-family="Helvetica,Arial,sans-serif" font-size="${m.size}" fill="${m.color}" xml:space="preserve">${esc(l)}</text>`).join("") + ring(m.x, m.y, w, h) + "</g>";
    }
    if (m.t === "pen") return `<g data-i="${i}"><polyline points="${m.pts.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ")}" fill="none" stroke="${m.color}" stroke-width="${m.width}" stroke-linecap="round" stroke-linejoin="round"${sel}/><polyline points="${m.pts.map((q) => q.join(",")).join(" ")}" fill="none" stroke="transparent" stroke-width="${Math.max(8, m.width + 6)}"/></g>`;
    if (m.t === "hl") return `<g data-i="${i}"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="${m.color}" fill-opacity=".35"/>${ring(m.x, m.y, m.w, m.h)}</g>`;
    if (m.t === "box") return `<g data-i="${i}"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="transparent" stroke="${m.color}" stroke-width="${m.width}"/>${ring(m.x, m.y, m.w, m.h)}</g>`;
    if (m.t === "white") return `<g data-i="${i}"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="#ffffff"/>${ring(m.x, m.y, m.w, m.h)}</g>`;
    if (m.t === "img") return `<g data-i="${i}"><image href="${m.data}" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" preserveAspectRatio="none"/>${ring(m.x, m.y, m.w, m.h)}</g>`;
    return "";
  }
  let measureC = null;
  function textWidth(s, size) { measureC = measureC || doc.createElement("canvas"); const g = measureC.getContext("2d"); g.font = `${size}px Helvetica, Arial, sans-serif`; return Math.max(size * 0.3, g.measureText(s || " ").width); }
  function renderMarks(p) {
    if (!p) return;
    let svg = p.el.querySelector("svg.mk");
    if (!svg) { svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "mk"); p.el.appendChild(svg); hook(p, svg); }
    svg.setAttribute("viewBox", `0 0 ${p.w} ${p.h}`); svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML = (S.marks[p.n] || []).map((m, i) => markSvg(m, i, S.sel && S.sel.n === p.n && S.sel.i === i)).join("");
  }
  /** a pointer on the page -> the page's own units */
  function at(p, e) { const r = p.el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * p.w, (e.clientY - r.top) / r.height * p.h]; }
  function hook(p, svg) {
    svg.addEventListener("pointerdown", (e) => {
      if (!S.edit || e.button !== 0) return;
      try { body().focus({ preventScroll: true }); } catch (er) { /* fine */ }
      if (S.typing) { finishTyping(); return; }
      const [x, y] = at(p, e), hit = e.target.closest && e.target.closest("[data-i]");
      if (S.tool === "pick") {
        if (!hit) { S.sel = null; renderMarks(p); return; }
        const i = +hit.dataset.i; S.sel = { n: p.n, i }; push(p.n);
        const m = marksOf(p.n)[i], start = clone(m); let moved = false;
        const mv = (ev) => { const [x2, y2] = at(p, ev), dx = x2 - x, dy = y2 - y; if (Math.abs(dx) + Math.abs(dy) > 0.5) moved = true; move(m, start, dx, dy); renderMarks(p); };
        const up = () => { root.removeEventListener("pointermove", mv); root.removeEventListener("pointerup", up); if (!moved) S.undo.pop(); else { S.dirty = true; title(); } renderMarks(p); };
        root.addEventListener("pointermove", mv); root.addEventListener("pointerup", up); e.preventDefault(); renderMarks(p); return;
      }
      if (S.tool === "text") { e.preventDefault(); startTyping(p, x, y, -1); return; }
      if (S.tool === "img" && !S.pic) { doc.getElementById("pdfvPic").click(); return; }
      e.preventDefault();
      const L = marksOf(p.n); push(p.n);
      const m = S.tool === "pen" ? { t: "pen", pts: [[x, y]], color: S.color, width: Math.max(0.5, S.size / 7) }
        : S.tool === "img" ? { t: "img", x, y, w: 0, h: 0, data: S.pic.data, kind: S.pic.kind, ar: S.pic.ar }
        : { t: S.tool, x, y, w: 0, h: 0, color: S.tool === "hl" ? hlColour(S.color) : S.color, width: Math.max(0.5, S.size / 7) };
      L.push(m); const i = L.length - 1;
      const mv = (ev) => {
        const [x2, y2] = at(p, ev);
        if (m.t === "pen") { const q = m.pts[m.pts.length - 1]; if (Math.hypot(x2 - q[0], y2 - q[1]) > 1.2) m.pts.push([x2, y2]); }
        else { m.x = Math.min(x, x2); m.y = Math.min(y, y2); m.w = Math.abs(x2 - x); m.h = m.t === "img" ? m.w / (m.ar || 1) : Math.abs(y2 - y); if (m.t === "img" && y2 < y) m.y = y - m.h; }
        renderMarks(p);
      };
      const up = () => {
        root.removeEventListener("pointermove", mv); root.removeEventListener("pointerup", up);
        if (m.t === "img" && m.w < 4) { m.w = Math.min(p.w * 0.4, 180); m.h = m.w / (m.ar || 1); m.x = Math.min(x, p.w - m.w); m.y = Math.min(y, p.h - m.h); }
        const tiny = m.t === "pen" ? m.pts.length < 2 && (m.pts.push([x + 0.5, y + 0.5]), false) : m.w < 2 || m.h < 2;
        if (tiny) { L.splice(i, 1); S.undo.pop(); } else { S.sel = { n: p.n, i }; S.dirty = true; title(); }
        renderMarks(p);
      };
      root.addEventListener("pointermove", mv); root.addEventListener("pointerup", up);
    });
    svg.addEventListener("dblclick", (e) => {
      if (!S.edit) return;
      const hit = e.target.closest && e.target.closest("[data-i]"); if (!hit) return;
      const m = marksOf(p.n)[+hit.dataset.i]; if (!m || m.t !== "text") return;
      e.preventDefault(); startTyping(p, m.x, m.y, +hit.dataset.i);
    });
  }
  /** a highlight is a light colour: the colour picked when it is light, else highlighter yellow (pure) */
  function hlColour(c) { const n = parseInt(String(c || "").slice(1), 16) || 0, l = 0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255); return l > 150 ? c : "#ffe14d"; }
  function move(m, s, dx, dy) { if (m.t === "pen") m.pts = s.pts.map((q) => [q[0] + dx, q[1] + dy]); else { m.x = s.x + dx; m.y = s.y + dy; } }
  /** T: a box to type in, where the text goes */
  function startTyping(p, x, y, editIdx) {
    finishTyping();
    const old = editIdx >= 0 ? marksOf(p.n)[editIdx] : null, size = old ? old.size : S.size, color = old ? old.color : S.color;
    const ta = doc.createElement("textarea"); ta.className = "pdfvType"; ta.value = old ? old.text : ""; ta.setAttribute("aria-label", "Text on the page");
    const k = p.el.getBoundingClientRect().width / p.w;
    Object.assign(ta.style, { left: x * k + "px", top: y * k + "px", fontSize: size * k + "px", color, minHeight: size * k * 1.25 + "px", width: Math.max(80, (old ? textWidth(old.text, size) + size : size * 8) * k) + "px" });
    ta.rows = Math.max(1, ta.value.split("\n").length);
    p.el.appendChild(ta);
    S.typing = { p, x, y, editIdx, ta, size, color };
    if (old) { old.hiddenWhileTyping = true; S.sel = null; renderMarksTyping(p); }
    const grow = () => { ta.rows = Math.max(1, ta.value.split("\n").length); ta.style.width = Math.max(80, (Math.max(...ta.value.split("\n").map((l) => textWidth(l, size))) + size) * k) + "px"; };
    ta.addEventListener("input", grow);
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finishTyping(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finishTyping(true); }
      e.stopPropagation();
    });
    ta.addEventListener("blur", () => setTimeout(() => { if (S.typing && S.typing.ta === ta) finishTyping(); }, 0));
    setTimeout(() => ta.focus(), 0);
  }
  function renderMarksTyping(p) { const svg = p.el.querySelector("svg.mk"); if (!svg) return; (S.marks[p.n] || []).forEach((m, i) => { if (m.hiddenWhileTyping) { const g = svg.querySelector(`[data-i="${i}"]`); if (g) g.style.display = "none"; } }); }
  function finishTyping(cancel) {
    const T = S.typing; if (!T) return; S.typing = null;
    const text = T.ta.value.replace(/\s+$/, ""), L = marksOf(T.p.n); T.ta.remove();
    const old = T.editIdx >= 0 ? L[T.editIdx] : null; if (old) delete old.hiddenWhileTyping;
    if (!cancel) {
      if (old && text !== old.text) { push(T.p.n); if (text) old.text = text; else L.splice(T.editIdx, 1); S.dirty = true; }
      else if (!old && text) { push(T.p.n); L.push({ t: "text", x: T.x, y: T.y, size: T.size, color: T.color, text }); S.sel = { n: T.p.n, i: L.length - 1 }; S.dirty = true; }
    }
    renderMarks(T.p); title();
  }
  function removeSel() { if (!S.sel) return; const { n, i } = S.sel; push(n); marksOf(n).splice(i, 1); S.sel = null; changed(n); }
  function pickTool(t) {
    finishTyping();
    S.tool = t; const d = doc.getElementById("pdfvDlg");
    d.querySelectorAll("#pdfvTools [data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
    d.className = d.className.replace(/\bt-\w+/g, "").trim() + " t-" + t;
    if (t === "img") { if (S.pic) say("🖼 drag the picture's box on the page (or click) - another picture: pick 🖼 again"); doc.getElementById("pdfvPic").value = ""; doc.getElementById("pdfvPic").click(); }
    else say({ pick: "🖐 drag a mark to move it · Delete removes it · double-click a text to change it", text: "T click where the text goes, type, Enter", pen: "✎ draw on the page", hl: "🖍 drag over the words", box: "▭ drag a frame", white: "⬜ drag over what should go" }[t] || "");
  }
  function picPicked() {
    const f = doc.getElementById("pdfvPic").files[0]; if (!f) return;
    const rd = new root.FileReader();
    rd.onload = () => {
      const im = new root.Image();
      im.onload = () => {
        let data = String(rd.result), kind = /^data:image\/jpe?g/i.test(data) ? "jpg" : "png";
        if (!/^data:image\/(png|jpe?g)/i.test(data)) { const c = doc.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0); data = c.toDataURL("image/png"); kind = "png"; }
        S.pic = { data, kind, ar: im.naturalWidth / Math.max(1, im.naturalHeight) };
        say("🖼 " + f.name + " - drag its box on the page (or click)");
      };
      im.src = String(rd.result);
    };
    rd.readAsDataURL(f);
  }
  function editing(on) {
    S.edit = !!on; const d = doc.getElementById("pdfvDlg");
    doc.getElementById("pdfvTools").hidden = !S.edit; doc.getElementById("pdfvEdit").classList.toggle("on", S.edit);
    d.classList.toggle("editing", S.edit);
    if (S.edit) { pickTool(S.tool || "pick"); for (const p of S.pages) renderMarks(p); }
    else { finishTyping(); S.sel = null; for (const p of S.pages) renderMarks(p); }
  }
  function undo() {
    finishTyping();
    const u = S.undo.pop(); if (!u) { say("nothing to undo"); return; }
    if (u.kind === "marks") { S.marks[u.n] = u.before; S.sel = null; S.dirty = true; renderMarks(pageOf(u.n)); title(); }
    else if (u.kind === "bytes") { S.marks = u.marks; S.sel = null; reload(u.bytes, cur(), true); }
  }

  /* ================= into the PDF (pdf-lib) ================= */
  function rgbOf(PL, hex) { const n = parseInt(String(hex || "#000000").slice(1), 16) || 0; return PL.rgb((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }
  /** the edits written into the bytes -> new bytes (the marks are in each page's pdf.js scale-1 view: convertToPdfPoint takes them to the PDF's own) */
  async function bakeInto(bytes, marks, op) {
    const PL = await pdflib();
    const d = await PL.PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = d.getPages(); let font = null;
    for (const n of Object.keys(marks || {})) {
      const L = marks[n] || []; if (!L.length) continue;
      const P = pageOf(+n), pg = pages[+n - 1]; if (!P || !pg) continue;
      const pt = (x, y) => P.vp.convertToPdfPoint(x, y), rot = PL.degrees(P.rot || 0);
      const rect = (m) => { const a = pt(m.x, m.y), b = pt(m.x + m.w, m.y + m.h); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(b[0] - a[0]), height: Math.abs(b[1] - a[1]) }; };
      const image = async (data, kind, m) => {
        const raw = Uint8Array.from(root.atob(String(data).split(",")[1] || ""), (c) => c.charCodeAt(0));
        const img = kind === "jpg" ? await d.embedJpg(raw) : await d.embedPng(raw), a = pt(m.x, m.y + m.h);
        pg.drawImage(img, { x: a[0], y: a[1], width: m.w, height: m.h, rotate: rot });
      };
      for (const m of L) {
        if (m.t === "hl") pg.drawRectangle(Object.assign(rect(m), { color: rgbOf(PL, m.color), opacity: 0.35, borderWidth: 0 }));
        else if (m.t === "white") pg.drawRectangle(Object.assign(rect(m), { color: PL.rgb(1, 1, 1), borderWidth: 0 }));
        else if (m.t === "box") pg.drawRectangle(Object.assign(rect(m), { borderColor: rgbOf(PL, m.color), borderWidth: m.width, borderOpacity: 1 }));
        else if (m.t === "pen") { for (let k = 1; k < m.pts.length; k++) { const a = pt(m.pts[k - 1][0], m.pts[k - 1][1]), b = pt(m.pts[k][0], m.pts[k][1]); pg.drawLine({ start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, thickness: m.width, color: rgbOf(PL, m.color), lineCap: PL.LineCapStyle.Round }); } }
        else if (m.t === "img") await image(m.data, m.kind, m);
        else if (m.t === "text") {
          font = font || await d.embedFont(PL.StandardFonts.Helvetica);
          const lines = String(m.text).split("\n");
          let ok = true; try { lines.forEach((l) => font.encodeText(l)); } catch (e) { ok = false; }
          if (ok) lines.forEach((l, k) => { const a = pt(m.x, m.y + m.size * 0.8 + k * m.size * 1.2); pg.drawText(l, { x: a[0], y: a[1], size: m.size, font, color: rgbOf(PL, m.color), rotate: rot }); });
          else {   // letters Helvetica has not got (Chinese, Japanese, emoji …): a sharp picture of the words in their place
            const w = Math.max(...lines.map((l) => textWidth(l, m.size))) + 2, h = lines.length * m.size * 1.2, k = 4, c = doc.createElement("canvas");
            c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext("2d"); g.scale(k, k); g.fillStyle = m.color; g.font = `${m.size}px Helvetica, Arial, sans-serif`; g.textBaseline = "alphabetic";
            lines.forEach((l, j) => g.fillText(l, 0, m.size * 0.8 + j * m.size * 1.2));
            await image(c.toDataURL("image/png"), "png", { x: m.x, y: m.y, w, h });
          }
        }
      }
    }
    if (op) op(d, PL);
    return d.save();
  }
  async function reload(bytes, page, keepMarks) {
    S.bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (!keepMarks) S.marks = {};
    S.sel = null;
    await show(page || 1);
  }
  async function pageOp(what) {
    finishTyping();
    const n = cur(), P = pageOf(n); if (!P) return;
    if (what === "delete") {
      if (S.pages.length < 2) { say("a PDF keeps at least one page"); return; }
      if (root.H3Ask && !(await root.H3Ask.ok(`Delete page ${n} of ${S.pages.length}?`, "PDF"))) return;
    }
    try {
      const before = S.bytes, marks = clone(S.marks);
      const out = await bakeInto(S.bytes, S.marks, (d, PL) => {
        if (what === "rotate") { const pg = d.getPage(n - 1); pg.setRotation(PL.degrees(((pg.getRotation().angle || 0) + 90) % 360)); }
        else if (what === "delete") d.removePage(n - 1);
        else if (what === "blank") { const sz = d.getPage(n - 1).getSize(); d.insertPage(n, [sz.width, sz.height]); }
      });
      S.undo.push({ kind: "bytes", bytes: before, marks }); S.dirty = true;
      await reload(out, what === "blank" ? n + 1 : Math.min(n, S.pages.length - (what === "delete" ? 1 : 0)));
      title(); say(what === "rotate" ? `↻ page ${n} turned` : what === "blank" ? `＋ a blank page ${n + 1}` : `🗑 page ${n} deleted`);
    } catch (e) { say("✗ " + (e.message || e)); }
  }
  async function bake() { finishTyping(); return bakeInto(S.bytes, S.marks); }
  /** 💾 Save / 💾 Copy… -> the project (routes/documents.js); the old version goes to the recycle bin */
  async function write(copy) {
    finishTyping();
    const t = S.target || {};
    let name = t.name || (S.title.replace(/\.pdf$/i, "") + ".pdf"), folder = t.folder || "pdf", asCopy = copy || !t.folder;
    if (copy) {
      const nm = root.H3Ask ? await root.H3Ask.text("Save a copy", "The copy's name", name.replace(/\.pdf$/i, "") + " (edited)") : null;
      if (!nm) return null; name = nm.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|]+/g, "_") + ".pdf";
    }
    try {
      say("💾 saving…");
      const bytes = await bake();
      const r = await root.fetch(`/api/documents/file?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(name)}${asCopy ? "&copy=1" : ""}`, { method: "POST", headers: { "Content-Type": "application/pdf" }, body: bytes });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      S.target = { folder: j.folder, name: j.name }; S.title = j.name; S.url = j.url; S.undo = []; S.dirty = false;
      await reload(bytes, cur()); title();
      say(`💾 saved ${j.name}${j.old_in_bin ? " - the old version is in the project's recycle bin" : ""}`);
      try { if (typeof root.refreshAssetDocs === "function") root.refreshAssetDocs(true); if (typeof root.refreshGallery === "function") root.refreshGallery(); } catch (e) { /* the lists catch up */ }
      return j;
    } catch (e) { say("✗ not saved - " + (e.message || e)); return null; }
  }
  async function download() {
    try {
      const bytes = S.dirty ? await bake() : S.bytes, a = doc.createElement("a");
      a.href = root.URL.createObjectURL(new root.Blob([bytes], { type: "application/pdf" })); a.download = S.title.replace(/\.pdf$/i, "") + ".pdf";
      doc.body.appendChild(a); a.click(); setTimeout(() => { root.URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    } catch (e) { say("✗ " + (e.message || e)); }
  }
  async function askClose() {
    finishTyping();
    if (S.dirty && root.H3Ask && !(await root.H3Ask.ok("Close without saving your changes to " + S.title + "?", "PDF"))) return;
    close();
  }

  /** draw the pages of S.bytes */
  async function show(page) {
    const $ = (id) => doc.getElementById(id);
    clear(); const g = S.gen;
    body().innerHTML = '<div id="pdfvMsg">Opening…</div>'; $("pdfvOf").textContent = ""; $("pdfvPage").value = "";
    const L = await pdfjs();
    const pdf = await L.getDocument({ data: S.bytes.slice() }).promise; if (g !== S.gen) { pdf.destroy(); return false; }
    S.pdf = pdf; body().innerHTML = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const pg = await pdf.getPage(n); if (g !== S.gen) return false;
      const vp = pg.getViewport({ scale: 1 }), el = doc.createElement("div"); el.className = "pg"; el.dataset.n = n;
      el.innerHTML = `<span class="n">${n}</span>`; body().appendChild(el);
      const P = { n, w: vp.width, h: vp.height, el, drawn: 0, vp, rot: pg.rotate || 0 };
      S.pages.push(P); renderMarks(P);
    }
    $("pdfvOf").textContent = "of " + pdf.numPages;
    if (S.fit) zoom(fitScale()); else zoom(S.scale);
    go(page || 1); body().focus();
    return true;
  }
  async function open(url, title0, target) {
    const d = dialog(), $ = (id) => doc.getElementById(id);
    clear();
    S.url = String(url || ""); S.title = String(title0 || S.url.split("/").pop() || "PDF"); S.target = target && target.folder && target.name ? { folder: target.folder, name: target.name } : null;
    S.marks = {}; S.undo = []; S.sel = null; S.dirty = false; S.pic = null; S.fit = true;
    title(); $("pdfvTitle").title = S.title; say("");
    editing(false);
    body().innerHTML = '<div id="pdfvMsg">Opening…</div>';
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute("open", ""); } }
    const g = S.gen;
    try {
      const r = await root.fetch(S.url); if (!r.ok) throw new Error("HTTP " + r.status);
      const bytes = new Uint8Array(await r.arrayBuffer()); if (g !== S.gen) return false;
      S.bytes = bytes;
      return await show(1);
    } catch (e) { if (g === S.gen) body().innerHTML = `<div id="pdfvMsg">✗ This PDF could not be opened - ${esc(e.message || e)}</div>`; return false; }
  }
  function close() { const d = doc.getElementById("pdfvDlg"); S.dirty = false; if (d && d.open) d.close(); clear(); }
  root.H3PdfView = { open, close, bake, edit: editing, tool: pickTool, write,
    state: () => ({ pages: S.pages.length, drawn: S.pages.filter((p) => p.drawn).length, scale: S.scale, title: S.title, page: cur(), editing: S.edit, tool: S.tool,
      dirty: S.dirty, marks: Object.keys(S.marks).reduce((a, n) => a + (S.marks[n] || []).length, 0), target: S.target, rot: S.pages.map((p) => p.rot) }) };
})(typeof window !== "undefined" ? window : globalThis);
