/* bitGen Studio — static/pdfviewer.js (3.455.0): 📄 the PDF VIEWER dialog. Tim (18 Dec): "create a pdf viewer dialog for pdf files".
 *
 *   H3PdfView.open(url, title)   bitGen's own dialog: every page drawn by pdf.js (static/vendor - offline, no plug-in), drawn as it
 *                                scrolls into view; ◀ ▶ / the page box, − + zoom, ⤢ fit the width, ⬇ save, ✕ / Esc.
 *   H3PdfView.close()
 * Used by the Gallery's 📄 Documents tab (static/galdocs.js); anything else can open a PDF with it. */
(function (root) {
  "use strict";
  const doc = root.document;
  const S = { pdf: null, url: "", title: "", scale: 1, fit: true, pages: [], obs: null, gen: 0 };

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

  function css() {
    if (doc.getElementById("pdfvCss")) return;
    const st = doc.createElement("style"); st.id = "pdfvCss";
    st.textContent = "#pdfvDlg{width:min(1100px,94vw);height:min(92vh,1400px);padding:0;border:1px solid #3a3530;border-radius:8px;background:#1d1b19;color:#ddd;display:none;flex-direction:column}"
      + "#pdfvDlg[open]{display:flex}#pdfvDlg::backdrop{background:rgba(0,0,0,.6)}"
      + "#pdfvBar{display:flex;gap:6px;align-items:center;padding:6px 10px;border-bottom:1px solid #3a3530;flex:none}"
      + "#pdfvBar .t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:40%}#pdfvBar .sp{flex:1}"
      + "#pdfvBar button{padding:2px 9px}#pdfvPage{width:46px;text-align:center}#pdfvZoom{min-width:48px;text-align:center;font-size:12px;opacity:.8}"
      + "#pdfvBody{flex:1;overflow:auto;background:#2a2724;padding:14px 0}"
      + "#pdfvBody .pg{margin:0 auto 14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.5);position:relative}"
      + "#pdfvBody .pg canvas{display:block;width:100%;height:100%}#pdfvBody .pg .n{position:absolute;right:6px;bottom:4px;font-size:11px;color:#888}"
      + "#pdfvMsg{padding:30px;text-align:center;opacity:.8}";
    doc.head.appendChild(st);
  }
  function dialog() {
    let d = doc.getElementById("pdfvDlg"); if (d) return d;
    css();
    d = doc.createElement("dialog"); d.id = "pdfvDlg"; d.setAttribute("aria-label", "PDF viewer");
    d.innerHTML = `<div id="pdfvBar"><span class="t" id="pdfvTitle"></span><span class="sp"></span>`
      + `<button type="button" class="ghost" id="pdfvPrev" title="The page before (PageUp)" aria-label="Previous page">◀</button>`
      + `<input id="pdfvPage" type="text" inputmode="numeric" aria-label="Page"> <span id="pdfvOf"></span>`
      + `<button type="button" class="ghost" id="pdfvNext" title="The next page (PageDown)" aria-label="Next page">▶</button>`
      + `<button type="button" class="ghost" id="pdfvOut" title="Smaller (Ctrl -)" aria-label="Zoom out">−</button><span id="pdfvZoom"></span>`
      + `<button type="button" class="ghost" id="pdfvIn" title="Bigger (Ctrl +)" aria-label="Zoom in">+</button>`
      + `<button type="button" class="ghost" id="pdfvFit" title="Fit the width" aria-label="Fit the width">⤢</button>`
      + `<a class="ghost" id="pdfvSave" title="Save a copy… (the file itself)" aria-label="Save a copy" style="padding:2px 9px;text-decoration:none">⬇</a>`
      + `<button type="button" class="ghost" id="pdfvClose" title="Close (Esc)" aria-label="Close">✕</button></div>`
      + `<div id="pdfvBody" tabindex="0"><div id="pdfvMsg">Opening…</div></div>`;
    doc.body.appendChild(d);
    const $ = (id) => doc.getElementById(id);
    $("pdfvClose").onclick = close;
    $("pdfvPrev").onclick = () => go(cur() - 1);
    $("pdfvNext").onclick = () => go(cur() + 1);
    $("pdfvIn").onclick = () => zoom(S.scale * 1.2);
    $("pdfvOut").onclick = () => zoom(S.scale / 1.2);
    $("pdfvFit").onclick = () => { S.fit = true; zoom(fitScale()); };
    $("pdfvPage").onchange = () => go(parseInt($("pdfvPage").value, 10) || 1);
    d.addEventListener("close", () => clear());
    d.addEventListener("keydown", (e) => {
      if (e.key === "PageDown") { e.preventDefault(); go(cur() + 1); } else if (e.key === "PageUp") { e.preventDefault(); go(cur() - 1); }
      else if ((e.ctrlKey || e.metaKey) && (e.key === "+" || e.key === "=")) { e.preventDefault(); zoom(S.scale * 1.2); }
      else if ((e.ctrlKey || e.metaKey) && e.key === "-") { e.preventDefault(); zoom(S.scale / 1.2); }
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
  function clear() { S.gen++; if (S.obs) S.obs.disconnect(); S.obs = null; try { if (S.pdf) S.pdf.destroy(); } catch (e) { /* gone */ } S.pdf = null; S.pages = []; }

  async function open(url, title) {
    const d = dialog(), $ = (id) => doc.getElementById(id);
    clear(); const g = S.gen;
    S.url = String(url || ""); S.title = String(title || S.url.split("/").pop() || "PDF");
    $("pdfvTitle").textContent = "📄 " + S.title; $("pdfvTitle").title = S.title;
    const save = $("pdfvSave"); save.href = S.url + (S.url.includes("?") ? "&" : "?") + "download=1"; save.setAttribute("download", S.title);
    body().innerHTML = '<div id="pdfvMsg">Opening…</div>'; $("pdfvOf").textContent = ""; $("pdfvPage").value = "";
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute("open", ""); } }
    try {
      const L = await pdfjs();
      const pdf = await L.getDocument({ url: S.url }).promise; if (g !== S.gen) { pdf.destroy(); return false; }
      S.pdf = pdf; body().innerHTML = "";
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n); if (g !== S.gen) return false;
        const vp = page.getViewport({ scale: 1 }), el = doc.createElement("div"); el.className = "pg"; el.dataset.n = n;
        el.innerHTML = `<span class="n">${n}</span>`; body().appendChild(el);
        S.pages.push({ n, w: vp.width, h: vp.height, el, drawn: 0 });
      }
      $("pdfvOf").textContent = "of " + pdf.numPages; $("pdfvPage").value = 1;
      S.fit = true; zoom(fitScale()); body().focus();
      return true;
    } catch (e) { if (g === S.gen) body().innerHTML = `<div id="pdfvMsg">✗ This PDF could not be opened - ${String(e.message || e).replace(/</g, "&lt;")}</div>`; return false; }
  }
  function close() { const d = doc.getElementById("pdfvDlg"); if (d && d.open) d.close(); clear(); }
  root.H3PdfView = { open, close, state: () => ({ pages: S.pages.length, drawn: S.pages.filter((p) => p.drawn).length, scale: S.scale, title: S.title, page: cur() }) };
})(typeof window !== "undefined" ? window : globalThis);
