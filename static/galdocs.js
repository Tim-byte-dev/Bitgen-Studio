/* bitGen Studio — static/galdocs.js (3.455.0): 📄 the Gallery's DOCUMENTS tab. Tim (18 Dec): "can we add a tab to gallery docker - Documents,
 * add all generated/saved document types to this docker, create a pdf viewer dialog for pdf files".
 *
 *   H3GalDocs.paint(box, files)   the rows - newest first: an icon for the kind, the name, where it lives, its size and when
 *   a click:  a PDF -> 📄 the viewer (static/pdfviewer.js) · a deck (.bgk) -> the Slides docker · a workbook (.bgs) -> the Sheets docker
 *             anything else (Word, text, SVG …) -> saved where you choose (the file itself)
 * The list comes from GET /api/documents (lib/documentsList.js - the project's pdf / dtp / docs / slides / sheets / output folders). */
(function (root) {
  "use strict";
  const doc = root.document;
  const ICON = { pdf: "📄", word: "📝", text: "🗒", web: "🌐", table: "📊", slides: "🖼", sheet: "📊", vector: "✒", book: "📚" };
  const WHERE = { dtp: "print", pdf: "PDFs", docs: "Word", slides: "slides", sheets: "sheets", output: "output" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
  /** what a click does with it (pure) */
  function actionOf(f) { return f.kind === "pdf" ? "view" : f.ext === "bgk" ? "slides" : f.ext === "bgs" ? "sheets" : "save"; }

  function css() {
    if (doc.getElementById("galDocsCss")) return;
    const st = doc.createElement("style"); st.id = "galDocsCss";
    st.textContent = "#gallery .gdoc{display:flex;gap:8px;align-items:center;padding:6px 8px;margin:0 0 4px;border:1px solid #2f2b27;border-radius:6px;cursor:pointer;background:#221f1c}"
      + "#gallery .gdoc:hover{border-color:#5a4f44;background:#2a2622}#gallery .gdoc .gi{font-size:22px;flex:none}"
      + "#gallery .gdoc .gt{flex:1;min-width:0}#gallery .gdoc .gn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px}"
      + "#gallery .gdoc .gm{font-size:11px;opacity:.65}#gallery .gdoc .go{flex:none;font-size:11px;opacity:.7}";
    doc.head.appendChild(st);
  }
  function showDock(id) {
    const el = doc.getElementById(id); if (!el) return false;
    const G = root.H3GoneDocks || {}, btn = Object.keys(G).find((b) => G[b] === id);
    if (el.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone(id, btn);
    if (el.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse(id);
    try { el.scrollIntoView({ block: "nearest" }); } catch (e) { /* fine */ }
    return true;
  }
  async function openIn(f, kind) {
    const api = kind === "slides" ? "/api/slides/file?name=" : "/api/sheets/file?name=", H = kind === "slides" ? root.H3Slides : root.H3Sheet;
    if (!H || !H.load) return save(f);
    const r = await root.fetch(api + encodeURIComponent(f.name)), d = await r.json();
    if (!r.ok || d.error) throw new Error(d.error || "HTTP " + r.status);
    showDock(kind === "slides" ? "slidesdock" : "sheetdock");
    H.load(d, f.name.replace(/\.(bgk|bgs)$/i, ""));
    return true;
  }
  function save(f) {
    const a = doc.createElement("a"); a.href = f.url + "&download=1"; a.download = f.name; doc.body.appendChild(a); a.click(); a.remove();
    return true;
  }
  async function act(f) {
    const a = actionOf(f);
    if (a === "view") return root.H3PdfView ? root.H3PdfView.open(f.url, f.name) : save(f);
    if (a === "slides" || a === "sheets") return openIn(f, a);
    return save(f);
  }
  function paint(box, files) {
    css();
    box.innerHTML = "";
    for (const f of files) {
      const el = doc.createElement("div"), a = actionOf(f);
      el.className = "gdoc"; el.dataset.name = f.name; el.dataset.folder = f.folder; el.dataset.kind = f.kind;
      el.tabIndex = 0; el.setAttribute("role", "button");
      const when = new Date(f.mtime).toLocaleString();
      el.title = `${f.name} — ${WHERE[f.folder] || f.folder} folder — ${when}`;
      el.innerHTML = `<span class="gi">${ICON[f.kind] || "📄"}</span><span class="gt"><div class="gn">${esc(f.name)}</div>`
        + `<div class="gm">${esc(WHERE[f.folder] || f.folder)} · ${kb(f.size)} · ${esc(when)}</div></span>`
        + `<span class="go">${a === "view" ? "👁 view" : a === "slides" ? "▶ slides" : a === "sheets" ? "▶ sheets" : "⬇ save"}</span>`;
      const go = () => act(f).catch((e) => { el.querySelector(".gm").textContent = "✗ " + e.message; });
      el.addEventListener("click", go);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      box.appendChild(el);
    }
  }
  root.H3GalDocs = { paint, act, actionOf };
})(typeof window !== "undefined" ? window : globalThis);
