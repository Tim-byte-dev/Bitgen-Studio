/* bitGen Studio — static/galdocs.js (3.455.0): 📄 the Gallery's DOCUMENTS tab. Tim (18 Dec): "can we add a tab to gallery docker - Documents,
 * add all generated/saved document types to this docker, create a pdf viewer dialog for pdf files".
 * 3.458.0 (Tim: "remove the view buttons from the document (gallery docker) icons, clicking the icon will open the pdf viewer ... make the
 * document icon the same as the type of document, add an x to the bottom right corner to remove the document from gallery (stays in assets
 * until deleted from assets). the filename minus extension will be under the picture in the icon box"):
 *
 *   H3GalDocs.paint(box, files)        ICON BOXES, newest first: the document type's icon (PDF, DOCX, SHEET, DECK, BGI … - iconSvg), the name
 *                                      without its extension under it, ✕ bottom right = out of the Gallery (POST /api/documents/hide - the
 *                                      file stays; Assets ▸ 📄 Docs lists it). The whole box is the button (click / Enter).
 *   H3GalDocs.paintAssets(box, files)  Assets ▸ 📄 Docs: the same boxes for every document (hidden ones too, marked) - ↩ back into the Gallery,
 *                                      🗑 delete = the project's recycle bin (DELETE /api/documents/file)
 *   a click:  a PDF -> 📄 the viewer (static/pdfviewer.js - view and edit) · a deck (.bgk) -> the Slides docker · a workbook (.bgs) -> the
 *             Sheets docker · an image editor project (.bgi) -> the image editor · anything else (Word, text, SVG …) -> saved where you choose
 * The list comes from GET /api/documents (lib/documentsList.js). */
(function (root) {
  "use strict";
  const doc = root.document;
  const WHERE = { dtp: "print", pdf: "PDFs", docs: "Word", slides: "slides", sheets: "sheets", output: "output", bgi: "image editor projects" };
  /* the type's colour and its label (pure) */
  const TYPE = { pdf: ["#d23b30"], word: ["#2f6fd8"], text: ["#7b8490"], web: ["#13958f"], table: ["#2b9a52"], slides: ["#e07a1f", "DECK"], sheet: ["#2b9a52", "SHEET"],
    vector: ["#8a4fe0"], book: ["#9a6a3a"], design: ["#f59e2c", "BGI"] };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
  /** the name without its extension (pure) */
  const stem = (n) => String(n || "").replace(/\.[a-z0-9]{1,5}$/i, "");
  /** what a click does with it (pure) */
  function actionOf(f) { return f.kind === "pdf" ? "view" : f.ext === "bgk" ? "slides" : f.ext === "bgs" ? "sheets" : f.ext === "bgi" ? "editor" : "save"; }
  /** the label on the icon: the type's word, else the extension (pure) */
  function labelOf(f) { const t = TYPE[f.kind] || []; return (f.ext === "bgk" || f.ext === "bgs" || f.ext === "bgi" ? t[1] : "") || String(f.ext || "doc").toUpperCase().slice(0, 5); }
  /** the type's icon - a page with a folded corner, the type's band and label, a mark for what is inside (pure) */
  function iconSvg(f) {
    const col = (TYPE[f.kind] || ["#8a8f98"])[0], lab = esc(labelOf(f)), k = f.kind;
    const inside = k === "table" || k === "sheet" ? '<path d="M14 22h28M14 29h28M14 36h28M23 18v22M33 18v22" stroke="#9aa3ad" stroke-width="1.4" fill="none"/><rect x="14" y="18" width="28" height="22" fill="none" stroke="#9aa3ad" stroke-width="1.4"/>'
      : k === "slides" ? '<rect x="13" y="18" width="30" height="19" rx="1.5" fill="none" stroke="#9aa3ad" stroke-width="1.6"/><path d="M17 33l6-7 5 5 4-3 7 5" stroke="' + col + '" stroke-width="1.6" fill="none"/>'
      : k === "design" || k === "vector" ? '<circle cx="21" cy="24" r="4" fill="' + col + '" opacity=".75"/><path d="M13 39l9-10 7 6 5-4 9 8z" fill="#9aa3ad" opacity=".8"/>'
      : '<path d="M14 19h28M14 25h28M14 31h22M14 37h26" stroke="#9aa3ad" stroke-width="1.8" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 56 68" width="56" height="68" aria-hidden="true"><path d="M6 3h32l13 13v48a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#f4f1ec" stroke="#cfc8bf" stroke-width="1"/>'
      + '<path d="M38 3v11a2 2 0 0 0 2 2h11" fill="#e2dcd3" stroke="#cfc8bf" stroke-width="1"/>' + inside
      + '<rect x="1" y="44" width="42" height="15" rx="2.5" fill="' + col + '"/><text x="22" y="55.2" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="'
      + (lab.length > 4 ? 8 : 9.5) + '" font-weight="700" fill="#fff">' + lab + "</text></svg>";
  }

  function css() {
    if (doc.getElementById("galDocsCss")) return;
    const st = doc.createElement("style"); st.id = "galDocsCss";
    st.textContent = ".gdocs{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;padding:2px}"
      + ".gdoc{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 6px 8px;border:1px solid var(--line,#2f2b27);border-radius:7px;cursor:pointer;background:var(--panel-2,#221f1c);min-width:0}"
      + ".gdoc:hover,.gdoc:focus-visible{border-color:var(--tiger,#f59e2c);outline:none}.gdoc .gi{flex:none;line-height:0}"
      + ".gdoc .gn{width:100%;text-align:center;font-size:11.5px;line-height:1.25;word-break:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--fg,#ddd)}"
      + ".gdoc .gm{font-size:10px;opacity:.6;text-align:center}.gdoc.hid{opacity:.55}"
      + ".gdoc .gx,.gdoc .gb{position:absolute;bottom:3px;border:none;background:none;color:var(--dim,#999);cursor:pointer;font-size:12px;line-height:1;padding:2px 3px;border-radius:3px}"
      + ".gdoc .gx{right:3px}.gdoc .gb{left:3px}.gdoc .gx:hover{color:var(--bad,#e05a4f);background:rgba(0,0,0,.35)}.gdoc .gb:hover{color:var(--tiger,#f59e2c);background:rgba(0,0,0,.35)}";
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
    if (H.okToLeave && !(await H.okToLeave())) return true;      // 3.518.0: the open workbook's changes first
    H.load(d, f.name.replace(/\.(bgk|bgs)$/i, ""));
    return true;
  }
  /** an image editor project (.bgi - a designer's piece) opened in the image editor, to work on */
  async function openEditor(f) {
    showDock("imageeditdock");
    if (!root.imageEditorInstance && typeof root.mountImageEditor === "function") { try { root.mountImageEditor(); } catch (e) { /* it mounts itself */ } }
    for (let i = 0; i < 120; i++) {
      const E = root.imageEditorInstance && root.imageEditorInstance.E;
      if (E && E.bgi && E.bgi.openFromProject) return E.bgi.openFromProject(f.name);
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error("the image editor did not start");
  }
  function save(f) {
    const a = doc.createElement("a"); a.href = f.url + "&download=1"; a.download = f.name; doc.body.appendChild(a); a.click(); a.remove();
    return true;
  }
  async function act(f) {
    const a = actionOf(f);
    if (a === "view") return root.H3PdfView ? root.H3PdfView.open(f.url, f.name, { folder: f.folder, name: f.name }) : save(f);
    if (a === "slides" || a === "sheets") return openIn(f, a);
    if (a === "editor") return openEditor(f);
    return save(f);
  }
  async function post(url, body, method) {
    const r = await root.fetch(url, body ? { method: method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { method: method || "POST" });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j;
  }
  /** one icon box */
  function box(f, extra) {
    const el = doc.createElement("div");
    el.className = "gdoc" + (f.hidden ? " hid" : ""); el.dataset.name = f.name; el.dataset.folder = f.folder; el.dataset.kind = f.kind;
    el.tabIndex = 0; el.setAttribute("role", "button");
    const when = new Date(f.mtime).toLocaleString();
    el.title = `${f.name}\n${WHERE[f.folder] || f.folder} folder · ${kb(f.size)} · ${when}${f.hidden ? "\n(removed from the Gallery)" : ""}`;
    el.setAttribute("aria-label", f.name);
    el.innerHTML = `<span class="gi">${iconSvg(f)}</span><span class="gn">${esc(stem(f.name))}</span>${extra || ""}`;
    const go = () => act(f).catch((e) => { el.title = "✗ " + e.message; if (root.H3Ask) root.H3Ask.ok("✗ " + f.name + ": " + e.message, "Documents"); });
    el.addEventListener("click", (e) => { if (e.target.closest("button")) return; go(); });
    el.addEventListener("keydown", (e) => { if (e.target !== el) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    return el;
  }
  function grid(target) { target.innerHTML = ""; const g = doc.createElement("div"); g.className = "gdocs"; target.appendChild(g); return g; }
  /** the Gallery's Documents tab */
  function paint(target, files) {
    css();
    const g = grid(target);
    for (const f of files) {
      const el = box(f, '<button type="button" class="gx" title="Remove from the Gallery - the file stays (Assets ▸ Docs)" aria-label="Remove from the Gallery">✕</button>');
      el.querySelector(".gx").addEventListener("click", async (e) => {
        e.stopPropagation();
        try { await post("/api/documents/hide", { folder: f.folder, name: f.name }); el.remove(); if (typeof root.refreshAssetDocs === "function") root.refreshAssetDocs(true); if (!g.children.length) target.innerHTML = '<span class="modehint">Every document is out of the Gallery - they are still in Assets ▸ Docs.</span>'; }
        catch (er) { if (root.H3Ask) root.H3Ask.ok("✗ " + er.message, "Documents"); }
      });
      g.appendChild(el);
    }
  }
  /** Assets ▸ 📄 Docs - every document, the hidden ones too; ↩ back into the Gallery, 🗑 to the recycle bin */
  function paintAssets(target, files, o) {
    css();
    const x = o || {}, g = grid(target);
    if (!files.length) { target.innerHTML = '<span class="modehint">No documents yet - print PDFs, reports, Word files, decks, sheets and the image editor\'s projects appear here.</span>'; return; }
    for (const f of files) {
      const el = box(f, (f.hidden ? '<button type="button" class="gb" title="Back into the Gallery" aria-label="Back into the Gallery">↩</button>' : "")
        + '<button type="button" class="gx" title="Delete - into the project\'s recycle bin" aria-label="Delete">🗑</button>');
      const b = el.querySelector(".gb");
      if (b) b.addEventListener("click", async (e) => { e.stopPropagation(); try { await post("/api/documents/show", { folder: f.folder, name: f.name }); if (x.changed) x.changed(); } catch (er) { if (root.H3Ask) root.H3Ask.ok("✗ " + er.message, "Assets"); } });
      el.querySelector(".gx").addEventListener("click", async (e) => {
        e.stopPropagation();
        if (x.confirm && !(await x.confirm(`Delete ${f.name}? (it goes to the project's recycle bin)`))) return;
        try { await post(`/api/documents/file?folder=${encodeURIComponent(f.folder)}&name=${encodeURIComponent(f.name)}`, null, "DELETE"); el.remove(); if (x.changed) x.changed(); }
        catch (er) { if (root.H3Ask) root.H3Ask.ok("✗ " + er.message, "Assets"); }
      });
      g.appendChild(el);
    }
  }
  root.H3GalDocs = { paint, paintAssets, act, actionOf, iconSvg, labelOf, stem };
})(typeof window !== "undefined" ? window : globalThis);
