/* bitGen Studio — 3.125.0: ISOLATION MODE (Illustrator's "Isolate Selected Group"), Illustrator gap Round F item 2.
 *
 * Double-click a part of a group with the Move tool (or Layer ▸ ⧉ Isolate Group) and the group is worked on alone:
 *   - everything else is dimmed on the canvas (a white veil, the group drawn again over it) and can't be picked,
 *   - the Layers panel greys the rest and its rows can't be clicked (as Illustrator shows only the group there),
 *   - new shapes / layers land inside the group (the group's top part is picked when it starts),
 *   - Smart Guides line up with the group's parts only,
 *   - a bar at the top shows where you are: Picture ▸ Group ▸ Inner group - a crumb goes back to that level.
 * Groups inside groups: double-click again to go one level deeper. Esc, a double-click on empty canvas or ⤺ Leave goes
 * one level up. Isolation is a way of looking - it is not an undo step and is not saved.
 *
 * Pure (Node-testable): chainOf, subsetOf, enterTarget. */
(function (root) {
  "use strict";

  /** the groups above L, outermost first, below `rootId` (null = the whole picture); [] = L is not in a group there */
  function chainOf(layers, L, rootId) {
    const byId = new Map(layers.map((x) => [x.id, x]));
    const out = [];
    let p = L && L.parent != null ? byId.get(L.parent) : null;
    while (p && p.id !== rootId) { if (p.type === "group") out.unshift(p); p = p.parent != null ? byId.get(p.parent) : null; }
    if (rootId != null && !p) return [];                      // L is not inside the isolated group at all
    return out;
  }
  /** the ids the isolated group holds: itself + everything inside (any depth) */
  function subsetOf(layers, id) {
    const out = new Set([id]); let grew = true;
    while (grew) { grew = false; for (const L of layers) if (L.parent != null && out.has(L.parent) && !out.has(L.id)) { out.add(L.id); grew = true; } }
    return out;
  }
  /** a double-click on L while `stack` (group ids, outermost first) is isolated -> the group to go into, or null */
  function enterTarget(layers, L, stack) {
    const top = stack.length ? stack[stack.length - 1] : null;
    const ch = chainOf(layers, L, top);
    return ch.length ? ch[0] : null;
  }
  const pure = { chainOf, subsetOf, enterTarget };

  function install(E) {
    const S = E.S, D = E.D, say = E.say || (() => {}), store = E.store, doc = E.doc || root.document;
    if (!E.ui || !E.ui.addCmd || !D || !D.render || !E.stage) return;
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const opt = Object.assign({ dbl: true }, store.get("isolate", {}) || {});
    let stack = [], subset = null, bar = null, tmp = null, fixing = false, docKey = null;   // docKey: the document isolated in (its undo list)
    const byId = (id) => S.layers.find((L) => L.id === id);
    const top = () => (stack.length ? byId(stack[stack.length - 1]) : null);
    const inside = (L) => !subset || (!!L && subset.has(L.id));
    function refresh() {
      stack = stack.filter((id) => { const G = byId(id); return G && G.type === "group"; });
      subset = stack.length ? subsetOf(S.layers, stack[stack.length - 1]) : null;
    }
    function redraw() { showBar(); if (E.renderLayersPanel) E.renderLayersPanel(); if (E.refresh) E.refresh(); }   // the panel greys / un-greys; the canvas dims
    /** go into group G (one level below the current one, or straight to it from anywhere above) */
    function enter(G) {
      if (!G || G.type !== "group") return say("pick a group (or a part of one) to isolate");
      const cur = top();
      if (cur && !subsetOf(S.layers, cur.id).has(G.id)) stack = [];
      if (!stack.length || stack[stack.length - 1] !== G.id) {
        const path = []; let p = G;
        while (p && !(stack.length && p.id === stack[stack.length - 1])) { if (p.type === "group") path.unshift(p.id); p = p.parent != null ? byId(p.parent) : null; }
        stack = stack.concat(path);
      }
      refresh(); docKey = S.undo;
      // new layers land inside: the group's top part picked (an empty group: the group itself - Add goes into it)
      const kids = S.layers.filter((L) => L.parent === G.id);
      const A = E.layer();
      if (!(A && subset.has(A.id) && A.id !== G.id)) { const k = kids.length ? kids[kids.length - 1] : G; E.setActive(S.layers.indexOf(k)); }
      if (G.open === false) G.open = true;
      say(`⧉ Isolation: ${G.name || "the group"} - the rest is dimmed and out of reach; new layers go into it (Esc or a double-click outside leaves)`);
      redraw();
    }
    /** one level up (all = back to the whole picture) */
    function leave(all) {
      if (!stack.length) return;
      stack = all ? [] : stack.slice(0, -1);
      refresh();
      say(stack.length ? `⧉ Isolation: back in ${top().name || "the group"}` : "⧉ Isolation off - the whole picture again");
      redraw();
    }
    function isolateCmd() {
      const A = E.layer(); if (!A) return say("open a picture first");
      if (A.type === "group") return enter(A);
      const ch = chainOf(S.layers, A, stack.length ? stack[stack.length - 1] : null);
      if (ch.length) return enter(ch[ch.length - 1]);           // the group the picked layer is in (innermost)
      if (A.parent != null) { const P = byId(A.parent); if (P && P.type === "group") return enter(P); }
      say("⧉ Isolate Group: pick a group or a layer inside one");
    }

    /* ---- the canvas: the rest dimmed (screen renders only - exports and Save are untouched) */
    const prevRender = D.render;
    D.render = function (d, env) {
      const out = prevRender.apply(this, arguments);
      if (!subset || !env || !env.screen || !d || d.layers !== S.layers || !out || !out.getContext) return out;
      if (S.undo !== docKey) { stack = []; refresh(); root.setTimeout(redraw, 0); return out; }   // another document (a tab, Open…)
      if (stack.length && !byId(stack[stack.length - 1])) { root.setTimeout(() => { refresh(); redraw(); }, 0); return out; }
      refresh();                                                       // layers made / moved / deleted inside since
      // the picked layer ended up outside (a layer deleted, a command): the group's top part again - isolation stays
      const A = E.layer();
      if (A && !subset.has(A.id) && !fixing) { fixing = true; root.setTimeout(() => { fixing = false; const T = top(); if (!subset || !T || !E.layer() || subset.has(E.layer().id)) return; const kids = S.layers.filter((L) => L.parent === T.id); E.setActive(S.layers.indexOf(kids.length ? kids[kids.length - 1] : T)); }, 0); }
      const W = d.w, H = d.h;
      if (!tmp || tmp.width !== W || tmp.height !== H) tmp = env.newCanvas ? env.newCanvas(W, H) : Object.assign(doc.createElement("canvas"), { width: W, height: H });
      // the isolated group drawn alone: as a COPY at the top level - D.render's tree would otherwise take a layer whose
      // parent is not in the list out of that parent (pcdoc.js toTree), and the real group would leave its group
      const topId = stack[stack.length - 1];
      const part = S.layers.filter((L) => subset.has(L.id)).map((L) => (L.id === topId && L.parent != null ? Object.assign({}, L, { parent: null }) : L));
      prevRender.call(this, { w: W, h: H, layers: part }, Object.assign({}, env, { into: tmp }));
      const g = out.getContext("2d");
      g.save(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      g.fillStyle = "rgba(255,255,255,0.62)"; g.fillRect(0, 0, W, H);
      g.drawImage(tmp, 0, 0); g.restore();
      return out;
    };
    /* ---- picking: only the isolated group's parts (the core's layerAt, Ctrl+click, Auto-select, pcselhl all ask E.hitLayer) */
    const prevHit = E.hitLayer;
    E.hitLayer = function (L, x, y) {
      if (subset && !subset.has(L.id)) return false;
      const r = prevHit ? prevHit.apply(this, arguments) : null;
      if (subset && r && typeof r === "object" && !subset.has(r.id)) return false;
      return r;
    };
    E.isolateHit = (L) => inside(L);
    const host = E.host || E.stage.parentNode || E.stage;
    const onCanvas = (e) => e.target === E.stage || E.stage.contains(e.target);
    const MOVE_TOOLS = ["move", "none"];
    // a press on something outside (a text's box is hit by its box, not its pixels): nothing picked
    host.addEventListener("pointerdown", (e) => {
      if (!subset || !MOVE_TOOLS.includes(S.tool) || e.button !== 0 || !onCanvas(e) || !E.selHl || !E.selHl.objectAt) return;
      if (bar && bar.contains(e.target)) return;
      const [x, y] = E.pos(e), L = E.selHl.objectAt(x, y);
      if (L && !subset.has(L.id)) { e.stopImmediatePropagation(); e.preventDefault(); if (E.selHl.deselect) E.selHl.deselect(); }
    }, true);
    // the double-click: a part of a group = into the group; empty canvas / outside while isolated = one level up
    host.addEventListener("dblclick", (e) => {
      if (!opt.dbl || !S.w || !MOVE_TOOLS.includes(S.tool) || !onCanvas(e) || (bar && bar.contains(e.target))) return;
      if (S.frameEdit != null) return;                                   // pcframes' own double-click (edit a frame's contents)
      const [x, y] = E.pos(e), L = E.selHl && E.selHl.objectAt ? E.selHl.objectAt(x, y) : null;
      const G = L ? enterTarget(S.layers, L, stack) : null;
      if (G && !G.dimg) {   // a dimension group's parts stay one dimension (pcdimgroup.js)
        e.stopImmediatePropagation(); e.preventDefault(); enter(G); return; }
      if (stack.length && (!L || !subset.has(L.id))) { e.stopImmediatePropagation(); e.preventDefault(); leave(false); }
    }, true);
    // Esc with the Move tool: one level up (ahead of the Esc that deselects; Global Edit's Esc first when it is on)
    host.addEventListener("keydown", (e) => {
      if (!stack.length || e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey || !MOVE_TOOLS.includes(S.tool) || S.drag) return;
      const t = e.target, tag = (t && t.tagName) || "";
      if ((/INPUT|TEXTAREA|SELECT/.test(tag) && t.type !== "range") || (t && t.isContentEditable)) return;
      if (E.globalEdit && E.globalEdit.on()) return;
      e.preventDefault(); e.stopImmediatePropagation(); leave(false);
    }, true);
    // the Layers panel: the rest greyed
    const le = E.ui.layerExtra;
    E.ui.layerExtra = function (Ly, i, row) {
      const r = le ? le.apply(this, arguments) : undefined;
      if (row && row.style) { const out = !!subset && !subset.has(Ly.id); row.style.opacity = out ? "0.38" : ""; row.style.pointerEvents = out ? "none" : ""; }   // outside the isolated group: out of reach here too (Esc / the bar leave)
      return r;
    };

    /* ---- the bar: where you are */
    function showBar() {
      if (!stack.length) { if (bar) bar.style.display = "none"; return; }
      if (!bar) {
        bar = doc.createElement("div"); bar.id = "pcIsoBar"; bar.className = "pcisobar";
        if (!doc.getElementById("pcIsoCss")) {
          const st = doc.createElement("style"); st.id = "pcIsoCss";
          st.textContent = ".kx .pcisobar{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:31;display:flex;gap:6px;align-items:center;padding:4px 8px;border:1px solid var(--pc-accent,#2680eb);border-radius:6px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,.35);white-space:nowrap}"
            + ".kx .pcisobar a{cursor:pointer;color:var(--pc-accent,#6aa9ff);text-decoration:none}.kx .pcisobar a:hover{text-decoration:underline}.kx .pcisobar b{color:var(--pc-text,#fff)}.kx .pcisobar button{padding:2px 8px}";
          doc.head.appendChild(st);
        }
        E.stage.appendChild(bar);
        bar.onpointerdown = (e) => e.stopPropagation();
        bar.ondblclick = (e) => e.stopPropagation();
      }
      const crumbs = [`<a data-lvl="-1" title="The whole picture (leave isolation)">Picture</a>`].concat(stack.map((id, k) => {
        const G = byId(id), nm = esc((G && G.name) || "Group");
        return k === stack.length - 1 ? `<b>${nm}</b>` : `<a data-lvl="${k}" title="Back to this group">${nm}</a>`;
      }));
      bar.innerHTML = `<span>⧉</span>${crumbs.join(" ▸ ")}<button type="button" id="pcIsoLeave" title="One level up (Esc)">⤺ Leave</button>`;
      bar.style.display = "";
      bar.querySelectorAll("[data-lvl]").forEach((a) => { a.onclick = (e) => { e.stopPropagation(); const k = +a.dataset.lvl; stack = k < 0 ? [] : stack.slice(0, k + 1); refresh(); say(stack.length ? `⧉ Isolation: back in ${top().name || "the group"}` : "⧉ Isolation off - the whole picture again"); redraw(); }; });
      bar.querySelector("#pcIsoLeave").onclick = (e) => { e.stopPropagation(); leave(false); };
    }

    E.ui.addCmd("layer.isolate", "⧉ Isolate Group", "", isolateCmd, { enabled: () => !!E.layer() }, ["Layer", "layer.ungroup"]);
    E.ui.addCmd("layer.isolateexit", "Exit Isolation Mode", "", () => leave(true), { enabled: () => stack.length > 0 }, ["Layer", "layer.isolate"]);
    E.ui.addCmd("view.isolatedbl", "Double-Click a Group Isolates It", "", () => { opt.dbl = !opt.dbl; store.set("isolate", opt); say(opt.dbl ? "a double-click on a group's part isolates the group" : "a double-click on a group's part picks it for transforming (Layer ▸ ⧉ Isolate Group still isolates)"); }, { checked: () => opt.dbl }, ["View", "view.smartguides"]);
    E.isolate = { enter, leave, isolate: isolateCmd, stack: () => stack.slice(), inside, on: () => stack.length > 0, opt };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCIsolate = api;
})(typeof window !== "undefined" ? window : globalThis);
