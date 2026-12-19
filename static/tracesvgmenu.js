/* bitGen Studio — static/tracesvgmenu.js (3.460.0): ✒ TRACE TO SVG from a picture's right-click, in the Assets docker and the Gallery.
 * Tim's queue (IDEAS ▸ Image editor): "Save the traced .svg into the project; a 'Trace to SVG' right-click on Assets / Gallery pictures".
 * The picture opens in the image editor (a document of its own) and the editor's Trace dialog opens on Detailed (ext/imageeditdock/pctrace.js
 * - its "Trace + save .svg" keeps the .svg in the project: Gallery ▸ Documents).
 *   H3TraceSvg.menuItems(tile)   the Assets docker's right-click (static/assetgroups.js tileMenu) - a picture tile -> [["✒ Trace to SVG…", fn]]
 *   H3TraceSvg.open(url, name)   open + the dialog
 * The Gallery's picture tiles had no right-click: one with "✒ Trace to SVG…" (the same menu look as Assets - .agmenu). */
(function (root) {
  "use strict";
  const doc = root.document;
  const isPic = (n) => /\.(png|jpe?g|webp|gif|bmp|avif|tiff?)$/i.test(String(n || ""));
  function showDock(id) {
    const el = doc.getElementById(id); if (!el) return;
    const G = root.H3GoneDocks || {}, btn = Object.keys(G).find((b) => G[b] === id);
    if (el.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone(id, btn);
    if (el.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse(id);
  }
  async function editor() {
    showDock("imageeditdock");
    if (!root.imageEditorInstance && typeof root.mountImageEditor === "function") { try { root.mountImageEditor(); } catch (e) { /* it mounts itself */ } }
    for (let i = 0; i < 120; i++) {
      const E = root.imageEditorInstance && root.imageEditorInstance.E;
      if (E && E.openImage && E.trace && E.trace.dialog) return E;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error("the image editor did not start");
  }
  /** the picture in the image editor, then Trace on Detailed */
  async function open(url, name) {
    const E = await editor();
    const img = await new Promise((ok, no) => { const im = new root.Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("the picture did not load")); im.src = url; });
    E.openImage(img, String(name || "picture"));
    await new Promise((r) => setTimeout(r, 60));
    return E.trace.dialog({ mode: "detailed" });
  }
  const fail = (e) => { if (root.H3Ask) root.H3Ask.ok("✗ " + (e.message || e), "Trace to SVG"); };
  function menuItems(tile) {
    const url = tile && tile.dataset && tile.dataset.lbUrl, name = tile && (tile.dataset.agname || tile.dataset.name);
    if (!url || !(tile.dataset.agkind === "images" || isPic(name))) return [];
    return [["✒ Trace to SVG…", () => { open(url, name).catch(fail); }]];
  }
  /* ---- the Gallery's picture tiles: a right-click menu */
  function closeMenu() { const m = doc.querySelector(".agmenu.trmenu"); if (m) m.remove(); doc.removeEventListener("mousedown", outside, true); }
  function outside(e) { const m = doc.querySelector(".agmenu.trmenu"); if (m && !m.contains(e.target)) closeMenu(); }
  function menu(x, y, items) {
    closeMenu();
    const m = doc.createElement("div"); m.className = "agmenu trmenu";
    for (const it of items) { const b = doc.createElement("button"); b.type = "button"; b.textContent = it[0]; b.addEventListener("click", (e) => { e.stopPropagation(); closeMenu(); it[1](); }); m.appendChild(b); }
    doc.body.appendChild(m);
    m.style.left = Math.min(x, root.innerWidth - 220) + "px"; m.style.top = Math.min(y + 2, root.innerHeight - 40) + "px";
    setTimeout(() => doc.addEventListener("mousedown", outside, true), 0);
  }
  doc.addEventListener("contextmenu", (e) => {
    const t = e.target.closest && e.target.closest('#gallery .thumb[data-lb-kind="image"]');
    if (!t) return;
    const items = menuItems(t); if (!items.length) return;
    e.preventDefault(); e.stopPropagation();
    menu(e.clientX, e.clientY, items);
  });
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  root.H3TraceSvg = { open, menuItems, isPic };
})(typeof window !== "undefined" ? window : globalThis);
