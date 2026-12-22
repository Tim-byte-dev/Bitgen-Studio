/* pcmultisel.js — NO TOOL, THE SELECTION BOX AND SEVERAL LAYERS PICKED AT ONCE (2.474.0), window.PCMultiSel.
 *
 * Tim (verbatim): "esc deselects all tools. when no tool selected click and drag shows a dashed bounding box that
 * selects everything in the bounding box. shift + select layer in layer docker selects every layer between the 2
 * shift+click layers, ctrl+click adds or removes layers from the selection. del deletes all selected layers."
 *
 *   Esc            no tool (and nothing picked); Esc again = what it did before (leave full screen…). A tool's own
 *                  Esc (a crop, a pen path, a polygon lasso) still comes first.
 *   NO TOOL        hover = the blue outline; click an object = it is picked (Shift / Ctrl = add or take away);
 *                  drag on the picture = a DASHED BOX: left to right picks what is wholly inside, right to left
 *                  what it touches (as CAD programs do); Shift adds to what is picked
 *   LAYERS PANEL   click = one layer; Shift-click = every layer between the last clicked and this one; Ctrl-click
 *                  = add / take away one (the picked ones stay numbered 1, 2, 3 for ✨ Compose / → References)
 *   MOVE TOOL      a drag on any of several picked layers moves them all (one undo step)
 *   DEL            deletes every picked layer (one undo step; with a pixel selection it still clears the pixels)
 * The picked layers are S.picks (layer ids, in the order picked) + the active layer. E.multi.
 * 2.547.0 (Tim: "when the user selects multiple layers in the image-editor and presses the delete button, delete all the
 *   selected layers, if the user pressed ctrl+g then group the layers, if user selects 1 group and presses ctrl+g then
 *   ungroup that group"): Layer ▸ Delete Layer - the Layers panel's 🗑, Shift+Del - deletes every picked layer too (one
 *   undo step); Ctrl+G (Layer ▸ Group Layers) puts every picked layer in ONE new group (above the top one picked, the
 *   panel's order kept), and with one group selected it ungroups it. One plain layer: grouped alone, as before.
 * 3.232.0 (Tim: "when using ctrl+d can u make it like coreldraw, move or rotate the next part by the same distance/amount as the
 *   last ctrl D object"): SMART DUPLICATE - Ctrl+D, then move / turn / scale / skew the copy (Move tool, arrow keys, the
 *   handles, the options bar, the Transform docker), then Ctrl+D again with the copy still picked: the new copy gets the SAME
 *   step - the same shift, and the same turn / scale / skew round its own middle - and every Ctrl+D after it repeats it (a
 *   row, a fan, a spiral). Change the latest copy and the step changes with it. Copy + step = ONE undo step. The finished
 *   transforms reach E.xformDone(layers, matrix) (imageedit.js move / nudge, pchandles.js, pcdockers.js).
 * Pure (Node: scripts/test-multisel.js, test-layers547.js, test-ie323200.js): boxPick(boxes, rect, crossing), rangeIds(order, a, b),
 *   norm(rect), groupKey(n, activeType) -> "many" | "ungroup" | "one" | null; mulM(a, b) (a after b), isId(m), smartStep(m, c).
 */
(function (root) {
  "use strict";
  const norm = (r) => ({ x: Math.min(r.x0, r.x1), y: Math.min(r.y0, r.y1), w: Math.abs(r.x1 - r.x0), h: Math.abs(r.y1 - r.y0) });
  /** boxes [{id, b: {x, y, w, h}}] in the rectangle: wholly inside (window) or touching it (crossing) -> ids */
  function boxPick(boxes, rect, crossing) {
    const R = norm(rect);
    return boxes.filter(({ b }) => b && b.w > 0 && b.h > 0 && (crossing
      ? b.x < R.x + R.w && b.x + b.w > R.x && b.y < R.y + R.h && b.y + b.h > R.y
      : b.x >= R.x && b.y >= R.y && b.x + b.w <= R.x + R.w && b.y + b.h <= R.y + R.h)).map((o) => o.id);
  }
  /** the ids from a to b (inclusive) in `order` (the panel's top-to-bottom order) */
  function rangeIds(order, a, b) {
    const i = order.indexOf(a), j = order.indexOf(b); if (i < 0 || j < 0) return j >= 0 ? [b] : [];
    return order.slice(Math.min(i, j), Math.max(i, j) + 1);
  }
  /** 2.547.0: what Ctrl+G does - n layers selected (the picked + the active), the active one's type */
  function groupKey(n, activeType) {
    const k = Math.max(0, parseInt(n, 10) || 0);
    if (k >= 2) return "many";
    if (activeType === "group") return "ungroup";
    return activeType ? "one" : null;
  }
  /** 3.232.0: matrices [a, b, c, d, e, f] (x' = a x + c y + e, y' = b x + d y + f) - a after b */
  const mulM = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const isId = (m) => !m || (Math.abs(m[0] - 1) < 1e-6 && Math.abs(m[1]) < 1e-6 && Math.abs(m[2]) < 1e-6 && Math.abs(m[3] - 1) < 1e-6 && Math.abs(m[4]) < 1e-3 && Math.abs(m[5]) < 1e-3);
  /** 3.232.0 smart duplicate: the last copy was made with its middle at c and has been transformed by m since -> the step for
   *  the next copy (made where the last one is now, middle c2 = m(c)): the same turn / scale / skew round c2 and the same shift
   *  (x -> A (x - c2) + c2 + d, d = c2 - c) -> {m, c: c2} */
  function smartStep(m, c) {
    const c2 = [m[0] * c[0] + m[2] * c[1] + m[4], m[1] * c[0] + m[3] * c[1] + m[5]], dx = c2[0] - c[0], dy = c2[1] - c[1];
    return { m: [m[0], m[1], m[2], m[3], c2[0] + dx - (m[0] * c2[0] + m[2] * c2[1]), c2[1] + dy - (m[1] * c2[0] + m[3] * c2[1])], c: c2 };
  }
  const pure = { norm, boxPick, rangeIds, groupKey, mulM, isId, smartStep };

  function install(E) {
    const { S, D, say } = E, SH = root.PCSelHl;
    if (!E.stage || !E.overlayHooks || !E.dockers || !E.dockers.boxOf) return;
    S.picks = S.picks || [];
    const byId = (id) => S.layers.find((x) => x.id === id) || null;
    const pickable = (L) => !!L && (SH ? SH.pickable(L) && !SH.isBackground(L, S.layers, E.dockers.boxOf(L), S.w, S.h) : L.type !== "group");
    const tidy = () => { S.picks = (S.picks || []).filter((id) => S.layers.some((x) => x.id === id)); return S.picks; };
    const repaint = () => { E.renderLayersPanel(); E.drawOverlay(); };
    /** the picked layers (the active one too, when something is picked) */
    function list() { tidy(); const A = E.layer(); const ids = S.picks.slice(); if (A && S.objSel !== false && ids.length && !ids.includes(A.id)) ids.push(A.id); return ids.map(byId).filter(Boolean); }
    const count = () => list().length;
    const has = (L) => tidy().includes(L.id);
    function clear() { if (S.picks.length) { S.picks = []; repaint(); } }
    function set(ids, active) {
      S.picks = ids.slice(); const A = active != null ? byId(active) : byId(ids[ids.length - 1]);
      if (A) { const i = S.layers.indexOf(A); if (i !== S.active) E.setActive(i); }
      S.objSel = ids.length > 0 || S.objSel; repaint();
    }
    /** add / take away one layer (the active one joins first, so Ctrl-click makes two) */
    function toggle(L) {
      tidy(); const A = E.layer();
      if (!S.picks.length && A && A !== L && S.objSel !== false) S.picks.push(A.id);
      const at = S.picks.indexOf(L.id);
      if (at >= 0) { S.picks.splice(at, 1); const last = byId(S.picks[S.picks.length - 1]); if (last) E.setActive(S.layers.indexOf(last)); }
      else { S.picks.push(L.id); E.setActive(S.layers.indexOf(L)); }
      S.objSel = true; repaint();
      say(S.picks.length ? `${S.picks.length} layer(s) picked - Del deletes them, the Move tool moves them together` : "nothing picked");
    }
    /** a press at (x, y) on one of several picked layers (its box) */
    function hit(x, y) { return list().some((L) => { const b = E.dockers.boxOf(L); return b && x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h; }); }
    /** the core's Move tool asks: several picked and the press on one of them -> move them all */
    E.multiMove = (x, y) => { const L = list(); return L.length > 1 && hit(x, y) ? L.filter((l) => !(l.locks && (l.locks.all || l.locks.pos))) : null; };
    /** Del: every picked layer, one undo step */
    function deleteAll() {
      const L = list(); if (L.length < 2) return false;
      const ids = new Set(L.map((x) => x.id));
      return E.structOp("delete layers", () => {
        let left = S.layers;
        for (const id of ids) left = D.remove(left, id);
        if (!left.length) { say("the last layer stays"); return false; }
        const i = S.active; S.layers = left; S.picks = []; S.active = Math.max(0, Math.min(i - ids.size, S.layers.length - 1)); S.maskEdit = false; S.objSel = false;
      }) && (say(`${ids.size} layers deleted`), true);
    }

    /* ---- NO TOOL: hover, click, the dashed selection box */
    let box = null, pathDrag = null;     // 3.24.0: a path picked here drags through pcpen.js pathPress
    E.tools.none = {
      id: "none", name: "No tool", cursor: "default",
      options: () => '<span class="tn">No tool</span><span class="sep"></span><span style="color:var(--pc-dim)">click an object to pick it (Shift / Ctrl adds) · drag a box: left to right = what is wholly inside, right to left = what it touches · Del deletes what is picked · a tool letter (V, M, B…) picks a tool</span>',
      down(e, x, y) {
        pathDrag = !e.shiftKey && !e.ctrlKey && !e.metaKey && E.pathPress ? E.pathPress(e, x, y) : null;
        if (pathDrag) { box = null; return true; }
        const add = e.shiftKey || e.ctrlKey || e.metaKey, i = x >= 0 && y >= 0 && x < S.w && y < S.h ? E.layerAt(Math.floor(x), Math.floor(y)) : -1, L = i >= 0 ? S.layers[i] : null;
        if (L && pickable(L)) {
          if (add) toggle(L); else { if (!has(L)) S.picks = []; E.setActive(i); S.objSel = true; repaint(); }
          box = null; return false;                                                         // a click picks - nothing to drag
        }
        box = { x0: x, y0: y, x1: x, y1: y, add, before: add ? list().map((l) => l.id) : [] };
        return true;
      },
      move(e, x, y) { if (pathDrag) { pathDrag.move(e, x, y); return; } if (!box) return; box.x1 = x; box.y1 = y; E.drawOverlay(); },
      up(e, x, y) {
        if (pathDrag) { const d = pathDrag; pathDrag = null; d.up(e, x, y); return; }
        if (!box) return; const b = box; box = null; b.x1 = x; b.y1 = y;
        const R = norm(b);
        if (R.w < 3 && R.h < 3) { if (!b.add) { S.picks = []; S.objSel = false; } repaint(); return; }   // a click on nothing: nothing picked
        const crossing = b.x1 < b.x0;
        const boxes = S.layers.filter((L) => pickable(L) && L.visible !== false && D.shown(S.layers, L)).map((L) => ({ id: L.id, b: E.dockers.boxOf(L) }));
        const got = boxPick(boxes, b, crossing), ids = b.add ? Array.from(new Set(b.before.concat(got))) : got;
        if (!ids.length) { S.picks = []; S.objSel = false; repaint(); say("nothing in the box"); return; }
        set(ids); S.objSel = true; E.drawOverlay();
        say(`${ids.length} layer(s) picked (${crossing ? "touching" : "wholly inside"} the box) - Del deletes them, V moves them together`);
      },
    };
    E.overlayHooks.push((g, px) => {
      // the dashed box
      if (box) {
        const R = norm(box), crossing = box.x1 < box.x0;
        g.save(); g.lineWidth = px; g.setLineDash([6 * px, 4 * px]); g.strokeStyle = crossing ? "#3fb950" : "#3aa0ff"; g.fillStyle = crossing ? "rgba(63,185,80,.08)" : "rgba(58,160,255,.08)";
        g.fillRect(R.x, R.y, R.w, R.h); g.strokeRect(R.x, R.y, R.w, R.h); g.restore();
      }
      // every picked layer outlined (the active one has its own outline + handles)
      const L = list(); if (L.length < 2 || !S.w) return;
      g.save(); g.lineWidth = 1.4 * px; g.setLineDash([5 * px, 3 * px]); g.strokeStyle = "#ff8a00";
      for (const x of L) { const b = E.dockers.boxOf(x); if (b && b.w > 0) g.strokeRect(b.x, b.y, b.w, b.h); }
      g.restore();
    });
    /* ---- Esc = no tool (after the tool's own Esc and the pending things the core cancels); Del = every picked layer */
    const keyBase = E.ui.key;
    E.ui.key = (e) => {
      const k = (e.key || "").toLowerCase();
      if (k === "escape" && !e.ctrlKey && !e.metaKey && !e.altKey && S.w) {
        const pending = (S.pts && S.pts.length) || (S.results && S.results.length) || S.viewMask || S.drag;
        // 3.69.0 (Tim: "esc in image editor deselects everything"): the selected area, the picked objects / paths / anchors,
        // the Layers picks - all of it (pcpickmodes.js deselectAll, = Shift+Ctrl+A) - and, as before, no tool
        if (!pending) {
          const n = E.deselectAll ? E.deselectAll() : (S.picks = [], S.objSel = false, []);
          if (S.tool !== "none") { E.setTool("none"); repaint(); say("everything deselected, no tool - drag a box to pick layers, or press a tool's letter (V = Move)"); return true; }
          repaint(); if (n.length) { say("deselected: " + n.join(", ")); return true; }
          if (!root.document.body.classList.contains("ie-full")) return true;      // 3.513.0: nothing left to let go of = Esc leaves full screen (the core's)
        }
      }
      if ((k === "delete" || k === "del") && !e.ctrlKey && !e.metaKey && !E.hasSel() && list().length > 1) { deleteAll(); return true; }
      return keyBase ? keyBase(e) : false;
    };
    /* 2.547.0: the 🗑 / Layer ▸ Delete Layer / Shift+Del and Ctrl+G act on every picked layer */
    const delOne = E.deleteLayer, groupOne = E.groupActive, ungroupOne = E.ungroupActive;
    E.deleteLayer = function () { if (list().length > 1) return deleteAll(); return delOne ? delOne.apply(this, arguments) : undefined; };
    function groupAll() {
      const L = list(); if (L.length < 2) return false;
      const ids = L.map((x) => x.id);
      return E.structOp("group layers", () => {
        const G = E.makeLayer("Group " + (S.layers.filter((x) => x.type === "group").length + 1), S.w, S.h, "group");
        const next = D.group(S.layers, ids, G); if (next === S.layers) return false;
        S.layers = next; S.picks = []; S.objSel = false; S.active = S.layers.indexOf(G);
      }) && (say(`${ids.length} layers grouped - Ctrl+G with the group selected ungroups it`), true);
    }
    E.groupActive = function () {
      const A = E.layer(), how = groupKey(list().length, A && A.type);
      if (root.H3TestEvent) { try { root.H3TestEvent("ie_ctrl_g", how || "none"); } catch (e) { /* the 🧪 list */ } }
      if (how === "many") return groupAll();
      if (how === "ungroup") return ungroupOne ? ungroupOne() : undefined;
      return groupOne ? groupOne.apply(this, arguments) : undefined;
    };
    /** 3.223.0 (Tim: Ctrl+D duplicates "just like coreldraw does"): the picked layers duplicated - ONE ↶ step, the copies picked
        (a picked layer inside a picked group comes with its group) */
    let sd = null;                                     // 3.232.0: the last Ctrl+D - {ids (the copies), c (their middle when made), m (since)}
    const sameSet = (ids) => !!sd && ids.length === sd.ids.size && ids.every((i) => sd.ids.has(i));
    E.xformDone = (Ls, m) => { if (sd && Ls && Ls.length && sameSet(Ls.map((x) => x.id))) sd.m = mulM(m, sd.m); };
    const middle = (ids) => { const bs = ids.map((id) => byId(id)).filter(Boolean).map((L) => E.dockers.boxOf(L)).filter((b) => b && b.w >= 0); if (!bs.length) return [0, 0]; const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y)), x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h)); return [(x0 + x1) / 2, (y0 + y1) / 2]; };
    function duplicateAll() {
      const Ls = list(), src = Ls.length >= 2 ? Ls : E.layer() ? [E.layer()] : []; if (!src.length) return 0;
      const step = sameSet(src.map((L) => L.id)) && !isId(sd.m) ? smartStep(sd.m, sd.c) : null;   // the last copy was moved / turned
      const n0 = S.undo.length, copies = [];
      if (Ls.length < 2) { const A = E.layer(); E.duplicateLayer(); const C = E.layer(); if (C && C !== A) copies.push(C.id); }
      else {
        const ids = new Set(Ls.map((L) => L.id)), under = (L) => { let p = L.parent; while (p != null) { if (ids.has(p)) return true; const P = byId(p); p = P ? P.parent : null; } return false; };
        const todo = S.layers.filter((L) => ids.has(L.id) && !under(L));
        todo.forEach((L) => { E.setActive(S.layers.indexOf(L)); E.duplicateLayer(); const C = E.layer(); if (C && C !== L) copies.push(C.id); });
      }
      if (step && copies.length && E.dockers && E.dockers.xformLayer) {   // the same step again
        const before = E.snapStruct(), lst = [];
        try { for (const id of copies) { const C = byId(id); if (C) E.dockers.xformLayer(C, step.m, lst); } lst.push({ t: "struct", before, after: E.snapStruct() }); E.push({ t: "multi", list: lst, label: "repeat" }); }
        catch (er) { E.putStruct(before); }
      }
      const added = S.undo.splice(n0), label = (copies.length > 1 ? "duplicate " + copies.length + " layers" : "duplicate layer") + (step ? " (the same step)" : "");
      if (added.length) { S.undo.push(added.every((x) => x.t === "struct") ? { t: "struct", before: added[0].before, after: added[added.length - 1].after, label } : { t: "multi", list: added, label }); if (E.ui && E.ui.history) E.ui.history(); }
      if (copies.length > 1) set(copies, copies[copies.length - 1]); else { S.picks = []; S.objSel = true; }
      sd = copies.length ? (step ? { ids: new Set(copies), c: step.c, m: step.m } : { ids: new Set(copies), c: middle(copies), m: [1, 0, 0, 1, 0, 0] }) : null;
      if (E.refresh) E.refresh(); E.renderLayersPanel(); E.drawOverlay();
      say(step ? `⧉ duplicated with the same step as the last copy - Ctrl+D again repeats it` : `⧉ ${copies.length > 1 ? copies.length + " layers" : "layer"} duplicated - move / turn the copy, then Ctrl+D repeats that step`);
      return copies.length;
    }
    E.multi = { list, count, has, clear, set, toggle, hit, deleteAll, groupAll, duplicateAll, box: () => box && norm(box), smart: () => sd && { ids: [...sd.ids], c: sd.c, m: sd.m } };
  }
  const PCMultiSel = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCMultiSel;
  else root.PCMultiSel = PCMultiSel;
})(typeof window !== "undefined" ? window : globalThis);
