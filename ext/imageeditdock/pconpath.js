/* pconpath.js — ↝ ON A PATH (3.25.0): a text or a layer put on a path by clicking the path; its pattern properties in the
 * Properties panel; dragged ALONG the path with the Move tool. window.PCOnPath (E.onPath).
 *
 * Tim (verbatim): "allow user to select text right click add text to path then click the path, do the same with layers , in
 * properties of text or layer that has been added to a path add the pattern properties, if user clicks an object and drages on
 * the path move the object along the path , make the new start position when user releases the drag"
 *
 *   Right-click a text or a layer (in the Layers panel or on the picture) ▸ ↝ Add Text to Path / ↝ Add Layer to Path, then
 *   CLICK THE PATH (every path shows while you choose: the Pen's Work Path, the saved paths, shape layers drawn as lines /
 *   curves / outlines; Esc cancels).
 *     a TEXT   - its letters follow the path (Type on a Path - pctext.js t.path: kind "curve", the points copied from the path,
 *                pat {count, end, scale0, scale1}); its Start (%) = where it begins
 *     a LAYER  - a 🔁 Pattern layer of it along the path (pcrepeat.js L.repeat: "To path" - turned with it - one copy at the
 *                start, the original hidden); more copies from its properties
 *   Properties panel ▸ ↝ On the path: Number, From / To %, Size first -> last %, (a layer: Path / To path, Turn each,
 *   ⚙ every pattern setting…), (a text: ☐ Other side of the path, ☐ Mirror - 3.47.0), ✕ Off the path.
 *   Move tool: press ON the object and drag - it slides along its path (the nearest point of the path follows the pointer);
 *   releasing makes that the new Start (the copies keep their spacing). Alt-drag moves it the old way (a text with its path).
 * Pure (Node: scripts/test-onpath-32500.js): slide(o, dPct) - start / end moved together, held inside the path.
 */
(function (root) {
  "use strict";
  /** the start / end moved by dPct %, each held in lo..hi - the start follows the pointer to the very ends (a copy's span
   *  closes up near an end and opens again on the way back, as it is worked out from where the drag began) */
  function slide(start, end, dPct, lo, hi) {
    const L = lo == null ? 0 : lo, H = hi == null ? 100 : hi, c = (v) => Math.max(L, Math.min(H, v));
    return { start: c(start + dPct), end: c(end + dPct) };
  }
  const pure = { slide };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  function install(E) {
    const S = E.S, doc = root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const R = () => root.PCRepeat, TX = () => root.PCText;
    const pathOfText = (L) => !!(L && L.type === "text" && L.text && L.text.path && L.text.path.kind === "curve");
    const onPathPattern = (L) => !!(L && L.repeat && L.repeat.o && (L.repeat.o.type === "path" || L.repeat.o.type === "topath"));

    /* ================= ↝ Add to Path: pick the path ================= */
    let picking = null;                 // {id (the layer), prevTool, paths: [{ref, name, polys}], hover}
    function candidates(exceptId) {
      if (!E.repeat) return [];
      return E.repeat.pathList(exceptId).map((p) => ({ ref: p.ref, name: p.name, polys: E.repeat.polysOf(p.path) })).filter((p) => p.polys.length);
    }
    function pathNear(x, y) {
      let best = null; const r = 10 / (S.zoom || 1);
      for (const c of picking.paths) { const pr = R().project(c.polys, x, y); if (pr && pr.d <= r && (!best || pr.d < best.pr.d)) best = { c, pr }; }
      return best;
    }
    function start(mode) {
      const L = E.layer(); if (!S.w || !L) return say("pick a text or a layer first");
      if (L.repeat) return say("↝ this is already a pattern on a path - drag it along the path with the Move tool, or change it in Properties");
      const paths = candidates(L.id);
      if (!paths.length) return say("↝ there is no path yet - draw one with the Pen (P), or a line / curve with the shape tools, then try again");
      if (mode === "text" && L.type !== "text") return say("↝ pick a text layer first (or ↝ Add Layer to Path for any layer)");
      picking = { id: L.id, prevTool: S.tool, paths, hover: null, mode: mode === "text" ? "text" : L.type === "text" && mode !== "layer" ? "text" : "layer" };
      if (E.setTool) E.setTool("onpathpick");
      say(`↝ now click the path for ${picking.mode === "text" ? "the text" : L.name} (Esc cancels)`);
      E.drawOverlay();
    }
    function stop() { const p = picking; picking = null; if (p && E.setTool) E.setTool(p.prevTool && p.prevTool !== "onpathpick" ? p.prevTool : "move"); E.drawOverlay(); }
    E.tools.onpathpick = {
      id: "onpathpick", name: "Click the path", cursor: "crosshair",
      options: () => `<span style="color:var(--pc-dim)">↝ click the path to put it on · Esc cancels</span>`,
      down(e, x, y) {
        if (!picking) { stop(); return false; }
        const hit = pathNear(x, y);
        if (!hit) { say("↝ that is not on a path - click one of the paths shown (Esc cancels)"); return false; }
        const L = S.layers.find((l) => l.id === picking.id); const p = picking; stop();
        if (L) attach(L, hit.c, x, y, p.mode);
        return false;
      },
      move(e, x, y) { if (!picking) return; const h = pathNear(x, y); const k = h ? h.c : null; if (k !== picking.hover) { picking.hover = k; E.drawOverlay(); } },
      key(e) { if (e.key === "Escape" && picking) { stop(); say("↝ cancelled"); return true; } return false; },
      leave() { if (picking) { picking = null; E.drawOverlay(); } },
    };
    // the paths while choosing (the one under the pointer bold)
    E.overlayHooks.push((g, px) => {
      if (!picking) return;
      g.save(); g.setLineDash([6 * px, 4 * px]);
      for (const c of picking.paths) {
        const on = c === picking.hover; g.lineWidth = (on ? 3 : 1.5) * px; g.strokeStyle = on ? "#ff8a00" : "rgba(38,128,235,.9)";
        for (const p of c.polys) { g.beginPath(); p.pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (p.closed) g.closePath(); g.stroke(); }
      }
      g.restore();
    });

    /** put the layer on the path: a text's letters follow it; a layer becomes a pattern of it along it */
    function attach(L, c, hx, hy, mode) {
      if (L.type === "text" && mode !== "layer") {
        // the sub-path clicked (the nearest). 3.75.0: its own NODES (anchors + Bézier handles) - only the nodes the path
        // has (a path with no anchors to read: its points, kept to <= 160)
        let best = c.polys[0], bd = Infinity, bi = 0;
        c.polys.forEach((p, i) => { const q = R().project([p], hx, hy); if (q && q.d < bd) { bd = q.d; best = p; bi = i; } });
        const path = E.repeat && E.repeat.pathOf ? E.repeat.pathOf(c.ref) : null, P = root.PCPath;
        const subs = path && P ? (path.subs || []).filter((sb) => sb && sb.pts && sb.pts.length && P.flatten(sb, 0.3).length >= 2) : [];
        const sb = subs[bi] && subs[bi].pts.length >= 2 ? subs[bi] : null;
        const pts = sb ? sb.pts.map((q) => [q.x, q.y]) : TX().simplify(best.pts, 0.4, 160);
        const r2 = (v) => Math.round(v * 100) / 100;
        const bez = sb ? sb.pts.map((q) => ({ ix: r2((isFinite(q.ix) ? q.ix : q.x) - q.x), iy: r2((isFinite(q.iy) ? q.iy : q.y) - q.y), ox: r2((isFinite(q.ox) ? q.ox : q.x) - q.x), oy: r2((isFinite(q.oy) ? q.oy : q.y) - q.y) })) : null;
        E.setLayer(L, "↝ text on the path", (x) => {
          const t = x.text, was = t.path ? null : { align: t.align };
          t.path = { kind: "curve", pts: pts.map((q) => [r2(q[0] - t.x), r2(q[1] - t.y)]), offset: 0, flip: false, effect: "rainbow", align: "baseline", src: Object.assign({}, c.ref), pat: { count: 1, end: 100, scale0: 100, scale1: 100 } };
          if (bez) { t.path.bez = bez; if (sb.closed) t.path.closed = true; }
          { const d3p = E.pathD3Of ? E.pathD3Of(c.ref) : null; if (d3p && d3p.on) t.path.d3 = JSON.parse(JSON.stringify(d3p)); }   // 3.82.0: the path's 🧊 3D (Path properties) taken along
          if (was) t.path.was = was;
          t.align = "left";
        });
        if (E.renderOptions) E.renderOptions(); if (E.ui.props) E.ui.props();
        say(`↝ ${L.name} follows ${c.name} - drag it along the path with the Move tool; Properties ▸ ↝ On the path for copies`);
        return;
      }
      if (!E.repeat) return;
      const d3p = E.pathD3Of ? E.pathD3Of(c.ref) : null;                 // 3.82.0: the path's 🧊 3D (Path properties) taken along
      const P = E.repeat.make(L, c.ref, Object.assign({ type: "topath", count: 1, start: 0, end: 100, scale0: 100, scale1: 100, hideSrc: true, hidePath: false }, d3p && d3p.on ? { d3: JSON.parse(JSON.stringify(d3p)) } : {}), null);
      if (P) { if (E.ui.props) E.ui.props(); say(`↝ ${L.name} is on ${c.name} - drag it along the path with the Move tool; Properties ▸ ↝ On the path for more copies`); }
    }

    E.ui.addCmd("layer.addtexttopath", "↝ Add Text to Path (then click the path)", "", () => start("text"), {
      enabled: () => { const L = E.layer(); return !!(S.w && L && L.type === "text"); } }, ["Layer", null, true]);
    E.ui.addCmd("layer.addtopath", "↝ Add Layer to Path (then click the path)", "", () => start("layer"), {
      enabled: () => { const L = E.layer(); return !!(S.w && L && !L.repeat && L.type !== "group"); } }, ["Layer", "layer.addtexttopath"]);
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["layer.addtexttopath", "layer.addtopath"]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat(["layer.addtexttopath", "layer.addtopath"]);

    /* ================= Properties ▸ ↝ On the path ================= */
    const n = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="any" value="${Math.round((+v || 0) * 100) / 100}" style="width:${w || 56}px"${tip ? ` title="${tip}"` : ""}>`;
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      const $ = (id) => doc.getElementById(id);
      if (pathOfText(A)) {
        const p = A.text.path, q = TX().patOf(p) || { count: 1, end: 100, scale0: 100, scale1: 100 };
        const row = doc.createElement("div"); row.id = "ppOnPath"; row.style.marginTop = "6px";
        row.innerHTML = `<div class="kxrow"><b>↝ On the path</b><span style="color:var(--pc-dim)">drag the text along it (Move tool)</span></div>
          <div class="kxrow"><span title="How many times the text runs along the path">Number</span>${n("ppOpN", q.count, 1, 200, 52)}
            <span title="Where it starts / where the last copy starts (% of the path)">From</span>${n("ppOpA", p.offset || 0, -100, 100)}<span>% to</span>${n("ppOpB", q.end, -100, 100)}<span>%</span></div>
          <div class="kxrow"><span title="The first copy's size and the last one's">Size</span>${n("ppOpS0", q.scale0, 1, 1000)}<span>% →</span>${n("ppOpS1", q.scale1, 1, 1000)}<span>%</span>
            <button class="ghost" id="ppOpOff" title="Take the text off the path (straight again)">✕ Off the path</button></div>
          <div class="kxrow"><label title="The text on the other side of the path (it reads the other way round)"><input type="checkbox" id="ppOpFlip"${p.flip ? " checked" : ""}> Other side of the path</label>
            <label title="3.47.0: the text stays on its side of the path, mirrored (reads back to front, like a reflection)"><input type="checkbox" id="ppOpMir"${p.mirror ? " checked" : ""}> Mirror</label></div>`
          + (E.ui.slider ? E.ui.slider("ppOpAn", "Angle", p.angle || 0, -180, 180, 1, "°", "3.75.0: each letter of the text turned on its spot (double-click = 0)")
            + E.ui.slider("ppOpTw", "Twist", p.twist || 0, -720, 720, 1, "°", "3.75.0: the letters turned round the path's direction - 0 at the first letter, this much at the last (double-click = 0)")
            + E.ui.slider("ppOpLift", "Distance", p.lift || 0, -300, 300, 1, "px", "3.96.0: how far the letters sit from the path (+ away on their side, - toward the other; double-click = 0)") : "")
          + (TX().bezOk && TX().bezOk(p) ? `<div class="kxrow" style="color:var(--pc-dim);font-size:11px">${p.pts.length} nodes from the path - 🧊 Orbit: double-click the path to add one</div>` : "");
        box.appendChild(row);
        { const d3 = E.path3d && E.path3d.section ? E.path3d.section(A) : null; if (d3) row.appendChild(d3); }   // 3.76.0: the path's 🧊 3D - a path property
        if (E.ui.bindSlider) { E.ui.bindSlider(A, "ppOpAn", "path text: angle", (x, v) => { x.text.path.angle = v; }); E.ui.bindSlider(A, "ppOpTw", "path text: twist", (x, v) => { x.text.path.twist = v; }); E.ui.bindSlider(A, "ppOpLift", "path text: distance", (x, v) => { x.text.path.lift = v; }); }
        const apply = () => E.setLayer(A, "↝ text on the path", (x) => {
          const t = x.text.path; t.offset = Math.max(-100, Math.min(100, +$("ppOpA").value || 0));
          t.pat = { count: Math.max(1, Math.min(200, Math.round(+$("ppOpN").value || 1))), end: Math.max(-100, Math.min(100, +$("ppOpB").value || 0)), scale0: Math.max(1, +$("ppOpS0").value || 100), scale1: Math.max(1, +$("ppOpS1").value || 100) };
        });
        ["ppOpN", "ppOpA", "ppOpB", "ppOpS0", "ppOpS1"].forEach((id) => { $(id).onchange = apply; });
        $("ppOpFlip").onchange = () => { E.setLayer(A, "path text: other side", (x) => { x.text.path.flip = $("ppOpFlip").checked; }); if (E.ui.props) E.ui.props(); };
        $("ppOpMir").onchange = () => { E.setLayer(A, "path text: mirror", (x) => { x.text.path.mirror = $("ppOpMir").checked; }); if (E.ui.props) E.ui.props(); };
        $("ppOpOff").onclick = () => { E.setLayer(A, "text off the path", (x) => { const w = x.text.path && x.text.path.was; x.text.path = null; if (w && w.align) x.text.align = w.align; }); if (E.ui.props) E.ui.props(); if (E.renderOptions) E.renderOptions(); };
        return;
      }
      if (A && A.repeat && E.repeat) {
        const o = R().clean(A.repeat.o), along = o.type === "path" || o.type === "topath";
        const row = doc.createElement("div"); row.id = "ppOnPath"; row.style.marginTop = "6px";
        row.innerHTML = `<div class="kxrow"><b>${along ? "↝ On the path" : "🔁 Pattern"}</b>${along ? `<span style="color:var(--pc-dim)">drag it along the path (Move tool)</span>` : ""}</div>
          <div class="kxrow"><span>Type</span><select id="ppOpT">${R().TYPES.map(([v, l]) => `<option value="${v}"${v === o.type ? " selected" : ""}>${l.split(" - ")[0]}</option>`).join("")}</select>
            ${o.type === "rect" ? "" : `<span title="How many copies">Number</span>${n("ppOpN", o.count, 1, 1000, 52)}`}</div>
          ${along ? `<div class="kxrow"><span title="Where along the path the copies start and end (one copy: where it sits)">From</span>${n("ppOpA", o.start, 0, 100)}<span>% to</span>${n("ppOpB", o.end, 0, 100)}<span>%</span></div>` : ""}
          <div class="kxrow"><span title="Every copy turned this much more">Turn</span>${n("ppOpTn", o.turn, -360, 360, 52)}<span>°</span>
            <span title="The first copy's size and the last one's">Size</span>${n("ppOpS0", o.scale0, 1, 1000)}<span>% →</span>${n("ppOpS1", o.scale1, 1, 1000)}<span>%</span></div>
          <div class="kxrow"><button class="ghost" id="ppOpAll" title="Every pattern setting (grid, circle, the path …)">⚙ All settings…</button></div>`;
        box.appendChild(row);
        if (along) { const d3 = E.path3d && E.path3d.section ? E.path3d.section(A) : null; if (d3) row.appendChild(d3); }   // 3.76.0: the path's 🧊 3D - a layer, a shape, a picture on the path too
        const src = () => S.layers.find((l) => l.id === A.repeat.src);
        const apply = () => {
          const s0 = src(); if (!s0) return say("the pattern's original layer is gone");
          const o2 = Object.assign({}, A.repeat.o, { type: $("ppOpT").value, turn: $("ppOpTn").value, scale0: $("ppOpS0").value, scale1: $("ppOpS1").value });
          if ($("ppOpN")) o2.count = $("ppOpN").value;
          if ($("ppOpA")) { o2.start = $("ppOpA").value; o2.end = $("ppOpB").value; }
          E.repeat.make(s0, A.repeat.path, o2, A); if (E.ui.props) E.ui.props();
        };
        ["ppOpT", "ppOpN", "ppOpA", "ppOpB", "ppOpTn", "ppOpS0", "ppOpS1"].forEach((id) => { if ($(id)) $(id).onchange = apply; });
        $("ppOpAll").onclick = () => E.repeat.dialog();
      }
    }]);

    /* ================= the Move tool: drag the object ALONG its path ================= */
    /** a press on an object that sits on a path -> a drag handler {move, up} | null (imageedit.js asks first) */
    function press(e, x, y, A) {
      if (!A || e.altKey || !S.w) return null;
      if (pathOfText(A)) {
        if (!TX().hit(A.text, x, y, A.canvas.getContext("2d"))) return null;
        const poly = TX().polyOf(A.text); if (!poly || poly.length < 2) return null;
        // the path as the text sees it (without its flip - offsets count from the start of the drawn direction)
        const polys = [{ pts: poly }], p0 = R().project(polys, x, y); if (!p0) return null;
        const off0 = A.text.path.offset || 0, q = TX().patOf(A.text.path), end0 = q ? q.end : 100;
        say("↝ sliding " + A.name + " along its path - let go to make that its start");
        return {
          move(ev, mx, my) {
            const p = R().project(polys, mx, my); if (!p) return;
            const r = slide(off0, end0, p.pct - p0.pct, -100, 100);
            E.liveSet(A, (L) => { L.text.path.offset = Math.round(r.start * 100) / 100; if (L.text.path.pat) L.text.path.pat.end = Math.round(r.end * 100) / 100; });
          },
          up() { E.commitLive("↝ slide along the path"); if (E.ui.props) E.ui.props(); if (E.renderOptions) E.renderOptions(); say(`↝ ${A.name} starts at ${Math.round(A.text.path.offset)} % of its path`); },
        };
      }
      if (onPathPattern(A) && E.repeat) {
        const xi = Math.floor(x), yi = Math.floor(y);
        let on = false;
        try { const d = A.canvas.getContext("2d").getImageData(Math.max(0, xi - 3), Math.max(0, yi - 3), 7, 7).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) { on = true; break; } } catch (er) { on = false; }
        if (!on) return null;
        const src = S.layers.find((l) => l.id === A.repeat.src), path = E.repeat.pathOf(A.repeat.path);
        if (!src || !path) return null;
        const polys = E.repeat.polysOf(path), p0 = R().project(polys, x, y); if (!p0) return null;
        const o0 = R().clean(A.repeat.o);
        // where the copy under the pointer is (one copy: the start) - the grab keeps its place relative to the pointer
        say("↝ sliding " + A.name + " along its path - let go to make that its start");
        let last = null;
        return {
          move(ev, mx, my) {
            const p = R().project(polys, mx, my); if (!p) return;
            const r = slide(o0.start, o0.end, p.pct - p0.pct, 0, 100), o2 = Object.assign({}, A.repeat.o, { start: r.start, end: r.end });
            const res = E.repeat.render(src, A.repeat.path, o2); if (res.error) return;
            last = o2;
            E.liveSet(A, (L) => { const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(res.canvas, 0, 0); L.ver = (L.ver || 0) + 1; L.repeat.o = R().clean(o2); });
          },
          up() {
            if (!last) { if (E.cancelLive) E.cancelLive(); return; }
            E.commitLive("↝ slide along the path"); if (E.ui.props) E.ui.props();
            say(`↝ ${A.name} starts at ${Math.round(R().clean(A.repeat.o).start)} % of its path`);
          },
        };
      }
      return null;
    }
    E.onPathPress = function (e, fx, fy, A) { return (E.path3dPress && E.path3dPress(e, fx, fy, A)) || press.apply(this, arguments); };   // 3.84.0: a node / the cube / Alt+click first (pcpath3d.js)
    E.onPath = { start, stop, attach, press, picking: () => !!picking };
  }

  const PCOnPath = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCOnPath;
  else root.PCOnPath = PCOnPath;
})(typeof window !== "undefined" ? window : globalThis);
