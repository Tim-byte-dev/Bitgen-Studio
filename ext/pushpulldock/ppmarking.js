/* bitGen Studio — ext/pushpulldock/ppmarking.js (3.470.0): THE SKETCHER'S MARKING MENU, ITS TOOL SEARCH AND THE CAD KEYS
 * (window.PPMarking / require()). Tim (20 Dec): "can we make the ux more like fusion 360 for sketcher" - he ticked "Marking menu on
 * right-click", "S key search box" and "Fusion's shortcut keys".
 *
 *   MARKING MENU  a right-click in the view (no drag - a right-drag still pans): a ring of 8 round the pointer - ↻ Repeat the last tool,
 *                 ↶ Undo, ⌫ Delete, ⇧ Push/Pull, 🔎 Search, ✥ Move, ╱ Line, ⤢ Fit - and what the thing under the pointer offers
 *                 (ppfacemenu.js: a shape on a solid's face, a solid's face or edge …) in a list under it. Esc / a click elsewhere
 *                 closes it. Both layouts.
 *   SEARCH        🔎 a box: type part of a tool's name (or a word of its tip), ↑ ↓, Enter runs it - every tool and button of the
 *                 Sketcher. S opens it in the ◫ Browser layout (in Classic, S is still ⤡ Scale - 🔎 in the marking menu opens it).
 *   KEYS          in the ◫ Browser layout (ppbrowser.js): S search · E extrude and Q press pull (= ⇧ Push/Pull) · O offset; L line,
 *                 R rectangle, C circle, M move stay as they are. Classic keeps its own (E eraser, O orbit, S scale …).
 *
 * Pure (Node: scripts/test-browser470.js): RING, ringAt(cx, cy, r), FKEYS, match(list, q).
 */
(function (root) {
  "use strict";
  const RING = [["repeat", "↻", "Repeat"], ["undo", "↶", "Undo"], ["delete", "⌫", "Delete"], ["pushpull", "⇧", "Push/Pull"], ["search", "🔎", "Search"], ["move", "✥", "Move"], ["line", "╱", "Line"], ["fit", "⤢", "Fit"]];
  /** the 8 places round (cx, cy) - north first, clockwise (pure) */
  const ringAt = (cx, cy, r) => RING.map((x, i) => { const a = -Math.PI / 2 + i * Math.PI / 4; return { id: x[0], x: Math.round(cx + r * Math.cos(a)), y: Math.round(cy + r * Math.sin(a)) }; });
  /** the CAD keys in the browser layout: key -> a tool, or "search" (pure) */
  const FKEYS = { s: "search", e: "pushpull", q: "pushpull", o: "offset" };
  /** the tools whose name (or tip) has every word typed - name matches first (pure) */
  function match(list, q) {
    const w = String(q || "").toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return (list || []).slice(0, 12);
    const hit = (s) => w.every((x) => String(s || "").toLowerCase().includes(x));
    const a = (list || []).filter((t) => hit(t.label)), b = (list || []).filter((t) => !a.includes(t) && hit(t.label + " " + (t.tip || "")));
    return a.concat(b).slice(0, 12);
  }
  const pure = { RING, ringAt, FKEYS, match };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, H = () => root.H3PushPull, ST = () => (H() ? H().state : null);
  const U = { ring: null, box: null, last: "" };
  function css() {
    if (doc.getElementById("ppMarkCss")) return;
    const s = doc.createElement("style"); s.id = "ppMarkCss";
    s.textContent = "#ppMark{position:fixed;inset:0;z-index:10060;pointer-events:none}"
      + "#ppMark .mk{position:fixed;transform:translate(-50%,-50%);pointer-events:auto;white-space:nowrap;padding:4px 9px;border-radius:14px;border:1px solid var(--line,#555);background:var(--panel,#1f1c17);color:var(--fg,#eee);font-size:12px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35)}"
      + "#ppMark .mk:hover{border-color:var(--accent,#f59e2c);color:var(--accent,#f59e2c)}#ppMark .mkdot{position:fixed;width:8px;height:8px;border-radius:50%;background:var(--accent,#f59e2c);transform:translate(-50%,-50%)}"
      + "#ppSearch{position:fixed;z-index:10071;width:300px;background:var(--panel,#1f1c17);border:1px solid var(--line,#555);border-radius:8px;padding:6px;box-shadow:0 6px 20px rgba(0,0,0,.45)}"
      + "#ppSearch input{width:100%;box-sizing:border-box}#ppSearch .sr{padding:3px 6px;border-radius:4px;cursor:pointer;font-size:12px;display:flex;gap:6px}#ppSearch .sr.on,#ppSearch .sr:hover{background:var(--accent,#f59e2c);color:#111}";
    doc.head.appendChild(s);
  }
  const lab = (t) => { const L = (ST() && ST().T && ST().T.TOOLS || []).find((x) => x[0] === t); return L ? L[2] : t; };
  function close() { if (U.ring) { U.ring.remove(); U.ring = null; } }
  function run(id) {
    const h = H(), S = ST(); if (!h || !S || !S.T) return;
    if (id === "repeat") { if (U.last) S.T.use(U.last); else S.T.use("select"); }
    else if (id === "undo") h.undo();
    else if (id === "delete") h.erase();
    else if (id === "search") search();
    else if (id === "fit") { if (S.V && S.V.extents) S.V.extents(); }
    else S.T.use(id);
  }
  /** the ring at [x, y]; p = what is under the pointer (its own menu under the ring - ppfacemenu.js) */
  function open(at, p) {
    css(); close(); closeSearch();
    const [x, y] = at, m = doc.createElement("div"); m.id = "ppMark"; U.ring = m;
    const dot = doc.createElement("div"); dot.className = "mkdot"; dot.style.left = x + "px"; dot.style.top = y + "px"; m.appendChild(dot);
    ringAt(x, y, 78).forEach((q, i) => {
      const [id, icon, name] = RING[i], b = doc.createElement("button"); b.type = "button"; b.className = "mk"; b.dataset.mk = id;
      b.textContent = icon + " " + (id === "repeat" && U.last ? "Repeat " + lab(U.last) : id === "search" ? "Search (S)" : name);
      b.style.left = q.x + "px"; b.style.top = q.y + "px";
      b.onclick = (e) => { e.stopPropagation(); close(); run(id); };
      m.appendChild(b);
    });
    ["pointerdown", "pointerup", "click", "contextmenu", "wheel"].forEach((t) => m.addEventListener(t, (e) => e.stopPropagation()));
    doc.body.appendChild(m);
    if (p && root.PPFaceMenu && root.PPFaceMenu.openMenu) { try { root.PPFaceMenu.openMenu(p, [x, y], [x - 90, y + 112]); } catch (e) { /* its own menu failed - the ring is still there */ } }
    return true;
  }
  /* ---- 🔎 search */
  function commands() {
    const host = doc.getElementById("pushpulldock"); if (!host) return [];
    const seen = new Set(), out = [];
    host.querySelectorAll("button").forEach((b) => {
      if (b.closest("#ppOutline") || b.closest("#ppFaceMenu") || b.closest("#ppSearch")) return;
      const t = (b.title || "").replace(/\s+/g, " ").trim(), txt = (b.textContent || "").replace(/\s+/g, " ").trim();
      const name = (t ? t.split(/ [-·(] | - |: /)[0] : txt).slice(0, 60).trim(); if (!name || name.length < 2 || /^[✕×?]$/.test(name)) return;
      const icon = txt.length <= 3 ? txt : ""; const key = name.toLowerCase(); if (seen.has(key)) return; seen.add(key);
      out.push({ label: (icon && !name.startsWith(icon) ? icon + " " : "") + name, tip: t, el: b });
    });
    return out;
  }
  function closeSearch() { if (U.box) { U.box.remove(); U.box = null; } }
  function search() {
    css(); closeSearch(); close();
    const S = ST(), v = S && S.V ? S.V.canvas.getBoundingClientRect() : { left: 200, top: 120, width: 600 };
    const box = doc.createElement("div"); box.id = "ppSearch"; box.dataset.ownkeys = "1"; U.box = box;
    box.style.left = Math.round(v.left + (v.width - 300) / 2) + "px"; box.style.top = Math.round(v.top + 40) + "px";
    box.innerHTML = '<input type="text" placeholder="🔎 a tool - type part of its name, Enter runs it" aria-label="Search the Sketcher\'s tools"><div class="srl"></div>';
    const inp = box.querySelector("input"), list = box.querySelector(".srl"), all = commands();
    let hits = [], cur = 0;
    const paint = () => { hits = match(all, inp.value); cur = Math.min(cur, Math.max(0, hits.length - 1)); list.innerHTML = ""; hits.forEach((h, i) => { const r = doc.createElement("div"); r.className = "sr" + (i === cur ? " on" : ""); r.textContent = h.label; r.title = h.tip || ""; r.onclick = () => go(h); list.appendChild(r); }); };
    const go = (h) => { closeSearch(); if (h && h.el) { try { h.el.click(); } catch (e) { /* fine */ } } const c = ST() && ST().V && ST().V.canvas; if (c && !doc.querySelector("dialog[open]")) c.focus({ preventScroll: true }); };
    inp.addEventListener("input", () => { cur = 0; paint(); });
    inp.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); cur = Math.min(hits.length - 1, cur + 1); paint(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); cur = Math.max(0, cur - 1); paint(); }
      else if (e.key === "Enter") { e.preventDefault(); go(hits[cur]); }
    });
    ["pointerdown", "pointerup", "click", "wheel", "contextmenu"].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation()));
    doc.body.appendChild(box); paint(); inp.focus();
    return box;
  }
  /* ---- the keys (browser layout) - before the Sketcher's own (ppdock.js) */
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && (U.ring || U.box)) { close(); closeSearch(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    const S = ST(); if (!S || !S.T || !S.booted || !root.PPBrowser || !root.PPBrowser.on()) return;
    const a = doc.activeElement, dock = doc.getElementById("pushpulldock"), inDock = a && a.closest && a.closest("#pushpulldock");
    if (!(S.over || inDock || (dock && dock.matches(":hover")))) return;
    if (a && a !== (S.V && S.V.canvas) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    if (a && a.closest && a.closest("[data-ownkeys]")) return;
    if (doc.querySelector("dialog[open]")) return;
    const t = FKEYS[String(e.key || "").toLowerCase()]; if (!t || e.repeat) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (t === "search") search(); else S.T.use(t);
  }
  function boot() {
    root.addEventListener("keydown", keys, true);
    doc.addEventListener("pointerdown", (e) => { if (U.ring && !U.ring.contains(e.target)) close(); if (U.box && !U.box.contains(e.target)) closeSearch(); }, true);
    // ↻ Repeat: the last tool used (not Select / Orbit / Pan / Zoom)
    const t = setInterval(() => { const S = ST(); if (!S || !S.T || S.T.__mk) return; const use = S.T.use; S.T.use = function (n) { if (n && !/^(select|orbit|pan|zoom)$/.test(n)) U.last = n; return use.apply(this, arguments); }; S.T.__mk = true; }, 700);
    U.timer = t;
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
  root.PPMarking = Object.assign({}, pure, { open, close, search, closeSearch, run, enabled: () => true, state: U });
})(typeof window !== "undefined" ? window : globalThis);
