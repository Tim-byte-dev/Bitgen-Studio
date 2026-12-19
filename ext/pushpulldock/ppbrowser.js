/* bitGen Studio — ext/pushpulldock/ppbrowser.js (3.470.0): THE SKETCHER'S BROWSER LAYOUT (window.PPBrowser / require()).
 * Tim (20 Dec): "can we make the ux more like fusion 360 for sketcher" - he picked the browser tree on the left, a switch between it
 * and the old layout ("Switch between both"), and the right-click marking menu, the S key search box and the CAD keys (ppmarking.js).
 *
 *   View ▾ ▸ ◫ Layout: Browser / ◫ Layout: Classic - kept per browser (localStorage pp.layout). Browser = the 🗂 Outline drawn as a
 *   design browser, in the CAD order:
 *     ⊕ Origin         the origin, the X / Y / Z axes and the XY / XZ / YZ planes - its 👁 hides / shows the grid and the axes
 *     🖼 Canvases       the reference pictures (as before)
 *     ✎ Sketches        the flat shapes and lines the drawing tools made (a face not yet pushed / pulled)
 *     ⬛ Bodies          the solids and groups
 *     🧩 Components, ⚙ Joints, 📐 Construction (as before)
 *     🏛 Architecture   room groups, rooms, walls, roofs, floors, stairs, lights, furniture, cameras - only what the model has
 *     🧍 DAZ characters (as before)
 *   Every row keeps what the Outline does (click = pick, 👁, double-click / F2 = rename, its own buttons).
 *   Right-click a row (both layouts): Select · Zoom to · Hide / Show · Rename · Delete (a shape, a plane or a line).
 *
 * Pure (Node: scripts/test-browser470.js): arrange(T, M), ORIGIN.
 */
(function (root) {
  "use strict";
  const ORIGIN = [["org:o", "Origin", "◦"], ["org:x", "X axis", "⟶"], ["org:y", "Y axis", "⟶"], ["org:z", "Z axis", "⟶"], ["org:xy", "XY plane", "▱"], ["org:xz", "XZ plane", "▱"], ["org:yz", "YZ plane", "▱"]];
  const ARCH = ["sec:groups", "sec:rooms", "sec:walls", "sec:roofs", "sec:slabs", "sec:stairs", "sec:lights", "sec:items", "sec:cams"];
  const FLAT = new Set(["shape", "lines"]);
  /** the Outline's tree (ppoutline.js tree()) in the browser's order (pure) - nothing dropped, only moved */
  function arrange(T, M, o) {
    const L = Array.isArray(T) ? T : [], by = (k) => L.find((n) => n.key === k), used = new Set();
    const take = (k) => { const n = by(k); if (n) used.add(k); return n; };
    const out = [{ key: "sec:origin", label: "Origin", icon: "⊕", section: "sec:origin", origin: true, hidden: !!(o && o.originHidden),
      children: ORIGIN.map(([key, label, icon]) => ({ key, label, icon })) }];
    const cv = take("sec:canvas"); if (cv) out.push(cv);
    const sh = take("sec:shapes"), kids = sh ? sh.children || [] : [];
    out.push({ key: "sec:sketches", label: "Sketches", icon: "✎", section: "sec:sketches", children: kids.filter((n) => n.shape && FLAT.has(n.shape.kind)) });
    out.push({ key: "sec:bodies", label: "Bodies", icon: "⬛", section: "sec:bodies", children: kids.filter((n) => !(n.shape && FLAT.has(n.shape.kind))) });
    ["sec:comps", "sec:joints", "sec:cons"].forEach((k) => { const n = take(k); if (n) out.push(n); });
    const arch = ARCH.map(take).filter((n) => n && (n.children || []).length).map((n) => Object.assign({}, n, { section: n.section, folder: n.key }));
    if (arch.length) out.push({ key: "sec:arch", label: "Architecture", icon: "🏛", section: "sec:arch", children: arch });
    L.forEach((n) => { if (!used.has(n.key) && !ARCH.includes(n.key)) out.push(n); });   // anything else (DAZ characters …) as it was
    return out;
  }
  const pure = { arrange, ORIGIN, ARCH };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, H = () => root.H3PushPull;
  const ls = { get: (k) => { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* fine */ } } };
  const on = () => ls.get("pp.layout") === "browser";
  function set(v) {
    ls.set("pp.layout", v === "browser" ? "browser" : "classic");
    const h = H(); if (h && h.msg) h.msg(v === "browser" ? "◫ Browser layout - Origin, Sketches, Bodies, Components, Construction (View ▾ ▸ Layout: Classic goes back)" : "◫ Classic layout");
    if (root.PPOutline && root.PPOutline.paint) root.PPOutline.paint();
    sync();
  }
  /* ⊕ Origin's 👁: the grid and the axes */
  function originHidden() { const h = H(), V = h && h.state && h.state.V; return !!(V && V.originHidden); }
  function toggleOrigin() {
    const h = H(), V = h && h.state && h.state.V; if (!V) return false;
    V.originHidden = !V.originHidden;
    if (V.grid) V.grid.visible = !V.originHidden;
    if (V.axesGroup) V.axesGroup.visible = !V.originHidden;
    if (V.render) try { V.render(); } catch (e) { /* the next frame draws it */ }
    return V.originHidden;
  }
  /* View ▾: the two layout entries, the one in use ticked */
  function sync() {
    const sel = doc.getElementById("ppViewSel"); if (!sel) return;
    [["layout:browser", "Browser"], ["layout:classic", "Classic"]].forEach(([v, t]) => {
      let o = [...sel.options].find((x) => x.value === v);
      if (!o) { o = doc.createElement("option"); o.value = v; sel.appendChild(o); }
      o.textContent = "◫ Layout: " + t + ((v === "layout:browser") === on() ? " ✓" : "");
    });
  }
  /* right-click a row */
  function rowMenu(e) {
    const row = e.target.closest && e.target.closest("#ppOutline .orow"); if (!row) return;
    e.preventDefault(); e.stopPropagation();
    const h = H(), O = root.PPOutline, n = O && O.node ? O.node(row.dataset.key) : null; if (!h || !h.menu || !n) return;
    const lab = row.querySelector(".olab"), eye = row.querySelector(".oeye"), anchor = { getBoundingClientRect: () => ({ left: e.clientX, bottom: e.clientY, top: e.clientY, right: e.clientX }) };
    const pick = () => { if (lab) lab.dispatchEvent(new MouseEvent("click", { bubbles: true })); };
    const items = [{ head: n.label }];
    if (!n.section && !n.folder && !n.origin && (n.sel || n.shape || n.cons || n.canvas != null || n.daz)) {
      items.push({ label: "➤ Select", run: pick });
      items.push({ label: "⤢ Zoom to", run: () => { pick(); setTimeout(() => { try { h.zoomSel(); } catch (x) { /* fine */ } }, 60); } });
    }
    if (n.origin) items.push({ label: originHidden() ? "👁 Show the grid and axes" : "🚫 Hide the grid and axes", run: () => { toggleOrigin(); O.paint(); } });
    else if (eye) items.push({ label: eye.classList.contains("off") ? "👁 Show" : "🚫 Hide", run: () => eye.dispatchEvent(new MouseEvent("click", { bubbles: true })) });
    if (!n.section && !n.folder && !n.origin && !n.active && O.startRename) items.push({ label: "✎ Rename", run: () => O.startRename(n.key) });
    if (n.shape) items.push({ label: "🗑 Delete", run: () => { pick(); setTimeout(() => { try { h.erase(); } catch (x) { /* fine */ } }, 60); } });
    else if (n.cons) { const del = row.querySelector('[data-act="delcons"]'); if (del) items.push({ label: "🗑 Delete", run: () => del.dispatchEvent(new MouseEvent("click", { bubbles: true })) }); }
    if (items.length > 1) h.menu(anchor, items);
  }
  function boot() {
    sync();
    doc.addEventListener("contextmenu", rowMenu, true);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
  root.PPBrowser = Object.assign({}, pure, { on, set, sync, toggleOrigin, originHidden });
})(typeof window !== "undefined" ? window : globalThis);
