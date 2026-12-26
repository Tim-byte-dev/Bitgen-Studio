/* bitGen Studio — ext/pushpulldock/pptimeline.js (3.163.0): THE TIMELINE - Fusion 360's feature timeline along the bottom of
 * the 📏 Sketcher's view (window.PPTimeline / require()).
 *
 * Tim (verbatim): "can we catchup to fusion 360 and check stability and ux" - the Design core + materials, sheet metal and
 * surfaces, in the Sketcher only; each release also fixes what it finds in the area it touches. The timeline is the first:
 * every later feature hangs off it.
 *
 * A solid's features (⬆ ↻ ⧖ ➰ ◜ ◺ ▢ ⊕ …) in the order they are built, left to right, with the ROLLBACK MARKER (the orange
 * bar) after the last one built:
 *   drag the marker (or ⏮ ◀ ▶ ⏭)  the solid shows itself as it was at that point - the features after it are greyed and not
 *                                  built; a new feature goes in AT the marker (the marker moves on past it), as in Fusion
 *   double-click a feature         ✎ change it (one past the marker is shown rolled forward while its panel is open; ✓ OK
 *                                  leaves the marker where it was)
 *   drag a feature                 a new place in the order (the first stays a body-making one: Extrude / Revolve / Loft /
 *                                  Sweep); a feature that cannot be built there shows red with why
 *   right-click a feature          ✎ Change · 👁 Suppress / use again · ⏸ Roll to here · ✎ Rename · ✕ Delete
 * The solid picked in the view is the one shown; with none picked, the ▾ list picks one. Every change is one undo step and is
 * only made when the solid can be rebuilt (the model stays as it was and the timeline says why).
 *
 * body.roll = how many features are built (missing = all) - Body3D.plan / rollOf honour it.
 * Pure (Node: scripts/test-pp316300.js): BASE, reorder, rollAfterMove, rollAfterDelete, gapAt.
 */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const BASE = ["extrude", "revolve", "loft", "sweep"];               // the features that make a body - the first must be one

  /** features moved: item `from` dropped in gap `gap` (0 … n, the gaps between the items as they are now) -> {list, to} | {why} */
  function reorder(features, from, gap) {
    const L = (features || []).slice(), n = L.length;
    if (!(from >= 0 && from < n) || !(gap >= 0 && gap <= n)) return { why: "nothing to move" };
    const to = gap > from ? gap - 1 : gap;
    if (to === from) return { list: L, to, same: true };
    const [x] = L.splice(from, 1); L.splice(to, 0, x);
    if (!BASE.includes(L[0] && L[0].type)) return { why: "the first feature must make the body (Extrude, Revolve, Loft or Sweep) - " + (from === 0 ? "it cannot move later" : "this one cannot go first") };
    return { list: L, to };
  }
  /** the marker (roll = how many are built; null = all) after item `from` was dropped in gap `gap` */
  function rollAfterMove(roll, from, gap, n) {
    if (roll == null || roll >= n) return null;
    const was = from < roll, lands = gap <= roll, r = roll + (lands ? 1 : 0) - (was ? 1 : 0);
    return r >= n ? null : Math.max(1, r);
  }
  /** the marker after item i is deleted */
  function rollAfterDelete(roll, i, n) {
    if (roll == null) return null;
    const r = i < roll ? roll - 1 : roll;
    return r >= n - 1 ? null : Math.max(1, r);
  }
  /** the gap (0 … n) nearest an x on screen, from the items' middles (left to right) */
  function gapAt(mids, x) { let g = 0; for (const m of mids) if (x > m) g++; return g; }

  const pure = { BASE, reorder, rollAfterMove, rollAfterDelete, gapAt };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the bar (the browser) ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), S = () => root.PPSolid, G = () => root.PPGeo, B3 = () => root.Body3D;
  const $ = (id) => doc.getElementById(id);
  const TL = { sid: null, drag: null, hover: "", menu: null, why: "" };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function css() {
    if ($("ppTimelineCss")) return;
    const s = doc.createElement("style"); s.id = "ppTimelineCss";
    s.textContent = "#ppTimeline{position:absolute;left:8px;right:calc(8px + var(--ppSecW,0px));bottom:8px;z-index:6;display:none;align-items:center;gap:4px;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:3px 6px;font-size:11px;box-shadow:0 4px 16px #0007;user-select:none}"
      + "#ppTimeline select{font-size:11px;max-width:130px}#ppTimeline .tlb{font-size:12px;padding:1px 5px;min-width:24px}"
      + "#ppTimeline .tls{flex:1;min-width:60px;display:flex;align-items:center;gap:3px;overflow-x:auto;overflow-y:hidden;padding:2px 4px;position:relative;scrollbar-width:thin}"
      + "#ppTimeline .tli{flex:none;min-width:26px;height:24px;border:1px solid var(--line,#555);border-radius:4px;display:flex;align-items:center;justify-content:center;padding:0 5px;cursor:grab;background:#ffffff0a;font-size:13px;line-height:1;position:relative}"
      + "#ppTimeline .tli:hover{border-color:var(--tiger,#f59e2c)}#ppTimeline .tli.off{opacity:.45}#ppTimeline .tli.off::after{content:'';position:absolute;left:3px;right:3px;top:50%;border-top:1.5px solid currentColor;transform:rotate(-20deg)}"
      + "#ppTimeline .tli.past{opacity:.3;filter:grayscale(1)}#ppTimeline .tli.err{border-color:#e5534b;background:#e5534b30}#ppTimeline .tli.cur{outline:2px solid var(--tiger,#f59e2c);outline-offset:1px}"
      + "#ppTimeline .tli.moving{opacity:.25}#ppTimeline .tlm{flex:none;width:7px;height:26px;background:var(--tiger,#f59e2c);border-radius:2px;cursor:ew-resize;box-shadow:0 0 0 1px #0006}"
      + "#ppTimeline .tld{position:absolute;top:1px;bottom:1px;width:3px;background:#2680eb;border-radius:2px;pointer-events:none}"
      + "#ppTimeline .tlx{flex:none;max-width:38%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dim,#999)}#ppTimeline .tlx.bad{color:#ff8a7a}"
      + "#ppTlMenu{position:absolute;z-index:8;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:4px;font-size:11px;box-shadow:0 6px 20px #0009;min-width:170px}"
      + "#ppTlMenu button{display:block;width:100%;text-align:left;font-size:11px;padding:3px 8px;margin:1px 0}#ppTlMenu input{width:100%;box-sizing:border-box;font-size:11px;margin:2px 0}#ppTlMenu .h{color:var(--tiger,#f59e2c);font-weight:600;padding:2px 6px 4px}";
    doc.head.appendChild(s);
  }
  function bar() {
    let b = $("ppTimeline");
    if (!b) {
      const v = $("ppView"); if (!v) return null; css();
      b = el("div"); b.id = "ppTimeline"; b.setAttribute("role", "toolbar"); b.setAttribute("aria-label", "Timeline"); v.appendChild(b);
      ["pointerdown", "pointerup", "pointermove", "dblclick", "wheel", "contextmenu", "click"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation()));
      b.addEventListener("wheel", (e) => { const s = b.querySelector(".tls"); if (s && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { s.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    }
    return b;
  }

  /** the solid shown: the one picked in the view, else the last shown, else the newest */
  function current(st) {
    const L = S().solids(st.M); if (!L.length) return null;
    const ids = new Set(); const gs = new Set(); (st.sel.f || []).forEach((id) => { const F = G().face(st.M, id); if (F && F.grp) gs.add(F.grp); }); gs.forEach((g) => { const so = S().solidByGroup(st.M, g); if (so) ids.add(so.id); });
    const sess = S().sess && S().sess(); if (sess && sess.sid != null) ids.clear(), ids.add(sess.sid);
    if (ids.size === 1) TL.sid = [...ids][0];
    return S().solidOf(st.M, TL.sid) || L[L.length - 1];
  }
  const rollN = (so) => (B3().rollOf ? B3().rollOf(so.body) : so.body.features.length);
  /** the features that cannot be built: the plan's errors + the steps the last build could not do */
  function errorsOf(so) { const e = {}; try { S().planOf(so).errors.forEach((x) => { e[x.id] = x.msg; }); } catch (x) { /* none */ } (S().warnsOf ? S().warnsOf(so.id) : []).forEach((w) => { if (w.id && !e[w.id]) e[w.id] = w.msg; }); return e; }
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  /** a short message on the bar's right (6 s) */
  function flash(t) { TL.why = t; clearTimeout(TL.wt); TL.wt = setTimeout(() => { TL.why = ""; paint(); }, 6000); paint(); }
  /** a change to the shown solid's features - rebuilt, one undo step; refused (said why) when it cannot be built */
  function change(so, fn, label) {
    TL.why = "";
    if (S().sess && S().sess()) S().cancel(true);
    return S().now(so.id, fn, label, true).then((okd) => { if (!okd) flash("⚠ " + (S().state.err || "it could not be built") + " - nothing changed"); else paint(); return okd; });
  }
  function setRoll(so, r) {
    const n = so.body.features.length, v = r == null || r >= n ? null : Math.max(1, Math.round(r));
    if ((so.body.roll == null ? null : so.body.roll) === v) return Promise.resolve(false);
    return change(so, (x) => { if (v == null) delete x.body.roll; else x.body.roll = v; }, "timeline roll");
  }
  function move(so, from, gap) {
    const r = reorder(so.body.features, from, gap); if (r.why) { flash("⚠ " + r.why); say("🧊 " + r.why); return Promise.resolve(false); }
    if (r.same) return Promise.resolve(false);
    const roll = rollAfterMove(so.body.roll == null ? null : so.body.roll, from, gap, so.body.features.length);
    const id = so.body.features[from].id;
    return change(so, (x) => { const i = x.body.features.findIndex((f) => f.id === id), y = reorder(x.body.features, i, gap); if (y.why) return false; x.body.features = y.list; if (roll == null) delete x.body.roll; else x.body.roll = roll; }, "timeline move");
  }
  function del(so, fid) {
    const i = so.body.features.findIndex((f) => f.id === fid); if (i < 0) return Promise.resolve(false);
    if (i === 0) { flash("⚠ the first feature makes the body - remove the solid itself instead (Delete)"); return Promise.resolve(false); }
    const roll = rollAfterDelete(so.body.roll == null ? null : so.body.roll, i, so.body.features.length);
    return change(so, (x) => { x.body.features = x.body.features.filter((f) => f.id !== fid); if (roll == null) delete x.body.roll; else x.body.roll = roll; }, "timeline delete");
  }
  function suppress(so, fid) {
    const i = so.body.features.findIndex((f) => f.id === fid); if (i <= 0) return Promise.resolve(false);
    return change(so, (x) => { const f = x.body.features.find((q) => q.id === fid); f.off = !f.off; }, "timeline suppress");
  }
  function rename(so, fid, name) {
    const v = String(name || "").trim().slice(0, 60); if (!v) return Promise.resolve(false);
    return S().now(so.id, (x) => { const f = x.body.features.find((q) => q.id === fid); if (!f || f.name === v) return false; f.name = v; }, "timeline rename", false).then((k) => { paint(); return k; });
  }
  function pickSolid(so) { const st = ST(); if (!st || !so) return; TL.sid = so.id; P().setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); }

  /* ---------------- the right-click menu */
  function closeMenu() { if (TL.menu) { TL.menu.remove(); TL.menu = null; } }
  function menu(so, f, i, at) {
    closeMenu();
    const v = $("ppView"); if (!v) return;
    const m = el("div"); m.id = "ppTlMenu"; TL.menu = m;
    ["pointerdown", "pointerup", "pointermove", "wheel", "contextmenu", "click", "dblclick", "keydown"].forEach((t) => m.addEventListener(t, (e) => e.stopPropagation()));
    m.appendChild(el("div", "h", S().labelOf(B3().normFeature(f) || f)));
    const item = (txt, title, fn, dis) => { const x = el("button", "ghost", txt); x.type = "button"; x.title = title; x.disabled = !!dis; x.onclick = () => { closeMenu(); fn(); }; m.appendChild(x); return x; };
    item("✎ Change…", "Its values, with a live preview (double-click does it too)", () => S().edit(so.id, f.id));
    item(f.off ? "👁 Use it again" : "👁 Suppress", f.off ? "Build it again" : "Leave it out (kept - use it again later)", () => suppress(so, f.id), i === 0);
    item("⏸ Roll to here", "The marker just after it - the solid as it was then; a new feature goes in here", () => setRoll(so, i + 1));
    const nm = el("input"); nm.type = "text"; nm.value = f.name || ""; nm.title = "Its name - Enter keeps it"; nm.setAttribute("aria-label", "Feature name");
    nm.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); const val = nm.value; closeMenu(); rename(so, f.id, val); } if (e.key === "Escape") closeMenu(); };
    m.appendChild(nm);
    if (f.weld && root.PPWeld) item(f.weld.off ? "⛓ Weld again" : "🔗 Unweld", f.weld.off ? "It slides on its " + f.weld.face + " again" : "The free move: ✥ Move moves its corners (it can leave its " + f.weld.face + ")", () => root.PPWeld.toggle(so.id, f.id));   // 3.222.0 (W2)
    item("✕ Delete", "Take it out of the solid", () => del(so, f.id), i === 0);
    v.appendChild(m);
    const vr = v.getBoundingClientRect(), mw = 190, mh = m.offsetHeight || 170;
    m.style.left = Math.max(4, Math.min(vr.width - mw - 4, at[0] - vr.left)) + "px"; m.style.top = Math.max(4, at[1] - vr.top - mh - 6) + "px";
    setTimeout(() => { const off = (e) => { if (!m.contains(e.target)) { closeMenu(); doc.removeEventListener("pointerdown", off, true); } }; doc.addEventListener("pointerdown", off, true); }, 0);
  }

  /* ---------------- painting */
  function paint() {
    const b = bar(), st = ST(); if (!b || !st || !st.M) return;
    if (TL.drag) return;                                               // not while something is dragged on it
    const so = st.M && S() && S().solids ? current(st) : null;
    const diag = b.parentNode && b.parentNode.querySelector(".ppdiag");
    if (!so) { b.style.display = "none"; TL.sig = ""; if (diag) diag.style.bottom = "8px"; closeMenu(); return; }
    b.style.display = "flex"; if (diag) diag.style.bottom = "48px";
    const busy = !!(S().state.busy), sess = S().sess && S().sess(), n = so.body.features.length, roll = rollN(so), errs = errorsOf(so);
    // drawn again only when something it shows changed (a click's selection change must not swap the items under a double-click)
    const sig = JSON.stringify([so.id, so.name, so.body.features.map((f) => [f.id, f.type, f.name, !!f.off, f.weld ? !f.weld.off : null, f.slide || null]), roll, errs, busy, sess ? sess.fid || 1 : 0, TL.why, S().solids(st.M).map((x) => x.id + x.name)]);
    if (sig === TL.sig && b.firstChild) return;
    TL.sig = sig; b.innerHTML = "";
    const sel = el("select"); sel.title = "The solid the timeline shows (pick one in the view, or here)"; sel.setAttribute("aria-label", "Solid");
    S().solids(st.M).forEach((x) => { const o = el("option", "", "🧊 " + x.name); o.value = x.id; sel.appendChild(o); });
    sel.value = so.id; sel.onchange = () => { const x = S().solidOf(st.M, +sel.value); if (x) pickSolid(x); };
    b.appendChild(sel);
    const btn = (txt, title, fn, dis) => { const x = el("button", "ghost tlb", txt); x.type = "button"; x.title = title; x.disabled = busy || !!sess || !!dis; x.onclick = fn; b.appendChild(x); return x; };
    btn("⏮", "To the start - only the first feature built", () => setRoll(so, 1), roll <= 1);
    btn("◀", "One feature back", () => setRoll(so, roll - 1), roll <= 1);
    btn("▶", "One feature on", () => setRoll(so, roll + 1), roll >= n);
    btn("⏭", "To the end - every feature built", () => setRoll(so, null), roll >= n);
    const strip = el("div", "tls"); b.appendChild(strip);
    const mark = () => { const m = el("div", "tlm"); m.title = "The rollback marker - drag it: the solid as it was at that point (features after it are not built; a new one goes in here)"; m.dataset.k = "mark"; strip.appendChild(m); return m; };
    so.body.features.forEach((f, i) => {
      if (i === roll) mark();
      const nf = B3().normFeature(f) || f, lab = S().labelOf(nf), bad = errs[f.id];
      const it = el("div", "tli" + (f.off ? " off" : "") + (i >= roll ? " past" : "") + (bad ? " err" : "") + (sess && sess.fid === f.id ? " cur" : ""), (f.remove ? "✂" : f.weld && !f.weld.off ? "🔗" : S().ICON[f.type]) || "•");   // 3.222.0: 🔗 a welded boss / pocket   // 3.206.0: ✂ a Remove outside / inside
      it.title = lab + (f.off ? " (suppressed)" : "") + (i >= roll ? " - after the marker, not built" : "") + (bad ? "\n⚠ " + bad : "") + "\nDouble-click: change · drag: move · right-click: more";
      it.dataset.fid = f.id; it.dataset.i = i;
      it.onmouseenter = () => { const x = b.querySelector(".tlx"); if (x && !TL.why) { x.textContent = (bad ? "⚠ " + bad : lab); x.className = "tlx" + (bad ? " bad" : ""); } };
      it.onmouseleave = () => { const x = b.querySelector(".tlx"); if (x && !TL.why) setInfo(x); };
      it.ondblclick = () => { if (!busy) { closeMenu(); pickSolid(so); S().edit(so.id, f.id); } };
      it.oncontextmenu = (e) => { e.preventDefault(); if (!busy && !sess) menu(so, f, i, [e.clientX, e.clientY]); };
      it.addEventListener("pointerdown", (e) => { if (e.button !== 0 || busy || sess) return; startDrag(e, { fid: f.id, from: i, el: it }, strip, so); });
      strip.appendChild(it);
    });
    if (roll >= n) mark();
    strip.querySelector(".tlm").addEventListener("pointerdown", (e) => { if (e.button !== 0 || busy || sess) return; startDrag(e, { marker: true }, strip, so); });
    const info = el("div", "tlx"); b.appendChild(info);
    const setInfo = (x) => {
      const ne = Object.keys(errs).length;
      x.className = "tlx" + (ne || TL.why ? " bad" : "");
      x.textContent = TL.why || (busy ? "⏳ building…" : (ne ? "⚠ " + ne + " can't be built · " : "") + (roll < n ? "⏸ " + roll + " of " + n + " built" : n + " feature" + (n === 1 ? "" : "s")));
    };
    setInfo(info);
    const mk = strip.querySelector(".tlm"); if (mk && mk.scrollIntoView && roll < n) { const sr = strip.getBoundingClientRect(), mr = mk.getBoundingClientRect(); if (mr.left < sr.left || mr.right > sr.right) strip.scrollLeft += mr.left - sr.left - sr.width / 2; }
  }
  /** a drag on the strip: a feature (moved in the order) or the marker (rolled) - a blue line shows where it lands */
  function startDrag(e, what, strip, so) {
    const x0 = e.clientX; let on = false, ind = null, gap = -1;
    const mids = () => [...strip.querySelectorAll(".tli")].map((x) => { const r = x.getBoundingClientRect(); return r.left + r.width / 2; });
    const place = (cx) => {
      const M = mids(), items = [...strip.querySelectorAll(".tli")], sr = strip.getBoundingClientRect();
      gap = gapAt(M, cx);
      if (!ind) { ind = el("div", "tld"); strip.appendChild(ind); }
      const at = gap < items.length ? items[gap].getBoundingClientRect().left - 3 : (items.length ? items[items.length - 1].getBoundingClientRect().right + 1 : sr.left + 4);
      ind.style.left = (at - sr.left + strip.scrollLeft) + "px";
    };
    const mv = (ev) => {
      if (!on && Math.abs(ev.clientX - x0) < 5) return;
      if (!on) { on = true; TL.drag = what; closeMenu(); if (what.el) what.el.classList.add("moving"); }
      place(ev.clientX);
      const sr = strip.getBoundingClientRect(); if (ev.clientX > sr.right - 12) strip.scrollLeft += 8; else if (ev.clientX < sr.left + 12) strip.scrollLeft -= 8;
    };
    const up = () => {
      doc.removeEventListener("pointermove", mv, true); doc.removeEventListener("pointerup", up, true);
      const was = on; TL.drag = null; if (ind) ind.remove(); if (what.el) what.el.classList.remove("moving");
      if (!was) { if (what.fid) pickSolid(so); return; }
      if (what.marker) setRoll(so, gap); else move(so, what.from, gap);
      paint();
    };
    doc.addEventListener("pointermove", mv, true); doc.addEventListener("pointerup", up, true);
    e.preventDefault();
  }
  doc.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  root.PPTimeline = Object.assign({}, pure, { paint, setRoll, move, del, suppress, rename, state: TL, current: () => { const st = ST(); return st && st.M ? current(st) : null; } });
})(typeof window !== "undefined" ? window : globalThis);
