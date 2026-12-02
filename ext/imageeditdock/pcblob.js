/* pcblob.js — THE BLOB BRUSH (3.121.0), window.PCBlob.
 *
 * Tim (verbatim): "next please" - docs/ILLUSTRATOR-GAP.md Round F item 1, part 2.
 *
 *   LAYER ▸ 🖌 BLOB BRUSH (Shift+B): paint, and the strokes become ONE FILLED SHAPE (an outline whose nodes the Shape tool
 *   edits) in the foreground colour. A stroke that touches a shape of the SAME colour (a plain fill - no outline, no
 *   gradient, no appearance stack) merges with it - so many strokes build one shape; strokes in another colour make
 *   another shape. ALT-drag = the BLOB ERASER: the stroke is taken out of the filled shapes it crosses (any colour; a
 *   shape erased to nothing goes). Size on the bar ([ / ] change it). Each stroke one undo step.
 *   How: the stroke drawn round-capped into a mask (2x for smaller pictures), the touching shapes' fills too; the union (or
 *   the difference) traced back to curves (PCPath.fromMask - Shape Builder's way). A mode (no tool-column button).
 * Pure (Node: scripts/test-ie312100.js): sameColour, touches, union, minus, boxOfStroke.
 */
(function (root) {
  "use strict";
  const sameColour = (a, b) => String(a || "").trim().toLowerCase().replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, "#$1$1$2$2$3$3") === String(b || "").trim().toLowerCase().replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, "#$1$1$2$2$3$3");
  /** do two masks (Uint8, > 127 = in) share a pixel? */
  function touches(a, b) { for (let i = 0; i < a.length; i++) if (a[i] > 127 && b[i] > 127) return true; return false; }
  function union(list, n) { const o = new Uint8Array(n); for (const m of list) for (let i = 0; i < n; i++) if (m[i] > 127) o[i] = 255; return o; }
  function minus(a, b) { const o = Uint8Array.from(a); for (let i = 0; i < o.length; i++) if (b[i] > 127) o[i] = 0; return o; }
  /** the box a stroke of width w covers (+ a margin) */
  function boxOfStroke(pts, w, m) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } const r = w / 2 + (m || 2); return { x: x0 - r, y: y0 - r, w: x1 - x0 + 2 * r, h: y1 - y0 + 2 * r }; }
  /** 3.122.0: the brush width at a pressure (0..1): from MIN_W of the size (the lightest touch) to the whole size */
  const MIN_W = 0.2;
  const widthAt = (size, p, on) => (on === false || p == null ? size : size * (MIN_W + (1 - MIN_W) * Math.max(0, Math.min(1, +p))));
  /** dabs along a stroke whose points carry their own width [x, y, w]: circles close enough to make a smooth band */
  function dabs(pts) {
    const out = []; if (!pts.length) return out;
    out.push([pts[0][0], pts[0][1], pts[0][2] / 2]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0, w0] = pts[i - 1], [x1, y1, w1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), step = Math.max(0.4, Math.min(w0, w1) / 6), n = Math.max(1, Math.ceil(d / step));
      for (let k = 1; k <= n; k++) { const t = k / n; out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (w0 + (w1 - w0) * t) / 2]); }
    }
    return out;
  }
  const area = (m) => { let n = 0; for (let i = 0; i < m.length; i++) if (m[i] > 127) n++; return n; };

  function install(E) {
    const S = E.S, D = E.D, Q = root.PCPath, doc = E.doc || root.document, say = E.say, store = E.store;
    if (!E.tools || !Q || !Q.fromMask || !D || !E.ui || !E.ui.addCmd) return;
    const opt = Object.assign({ size: 24, pressure: true }, store.get("blob", {})), keep = () => store.set("blob", opt);
    /** this event's brush width (the pen's pressure through Tablet's curve; a mouse = the whole size) */
    const wOf = (e) => widthAt(Math.max(1, +opt.size || 24), E.tablet && E.tablet.pressure && e ? E.tablet.pressure(e) : 1, opt.pressure);
    /** 3.122.0: the group of the Live Paint the layer L is in (null = none) */
    const lpGroupOf = (L) => { for (let p = L && L.parent, n = 0; p != null && n < 60; n++) { if (S.layers.some((x) => x.parent === p && x.lpaint)) return p; const P = S.layers.find((x) => x.id === p); p = P ? P.parent : null; } return null; };
    /** the Live Paint group a stroke is painted into (its start inside one of the group's regions) */
    const lpUnder = (pts) => { const LP = E.livePaint; if (!LP || !LP.hit) return null; for (const q of [pts[0], pts[Math.floor(pts.length / 2)]]) { const h = LP.hit(q[0], q[1]); if (h && h.F && h.F.parent != null) return h.F.parent; } return null; };
    let prev = null, stroke = null, erase = false;
    const plain = (L) => !!(L && L.type === "shape" && L.shape && !L.locked && L.visible !== false && D.shown(S.layers, L) && !L.shape.dim && !L.vblend && !L.lpaint
      && (L.shape.fillOn !== false || lpGroupOf(L) != null) && L.shape.kind !== "line" && !L.shape.line && !L.shape.fillGrad && !L.shape.meshFill && !(Array.isArray(L.shape.appear) && L.shape.appear.length) && !(L.shape.tfill && L.shape.tfill.on));
    const mergeable = (L, col) => plain(L) && L.shape.fillOn !== false && !(L.shape.strokeOn && +L.shape.strokeW > 0) && sameColour(L.shape.fill, col);
    /** a layer's fill drawn into a crop mask */
    function fillMask(L, C) {
      const c = doc.createElement("canvas"); c.width = C.w; c.height = C.h; const g = c.getContext("2d");
      g.setTransform(C.K, 0, 0, C.K, -C.x * C.K, -C.y * C.K);
      D.drawShape(g, Object.assign({}, L.shape, { appear: null, fill: "#000000", fillOn: true, fillGrad: null, meshFill: null, strokeOn: false, tfill: null, spot: null }));
      const d = g.getImageData(0, 0, C.w, C.h).data, m = new Uint8Array(C.w * C.h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127 ? 255 : 0; return m;
    }
    function strokeMask(pts, w, C) {
      const c = doc.createElement("canvas"); c.width = C.w; c.height = C.h; const g = c.getContext("2d");
      g.setTransform(C.K, 0, 0, C.K, -C.x * C.K, -C.y * C.K); g.strokeStyle = g.fillStyle = "#000"; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round";
      const varied = pts.some((p) => p[2] != null && Math.abs(p[2] - pts[0][2]) > 0.25);
      if (varied) { for (const [x, y, r] of dabs(pts.map((p) => [p[0], p[1], p[2] == null ? w : p[2]]))) { g.beginPath(); g.arc(x, y, Math.max(0.3, r), 0, Math.PI * 2); g.fill(); } }   // 3.122.0: the pen's pressure - a band of dabs
      else if (pts.length === 1) { g.beginPath(); g.arc(pts[0][0], pts[0][1], (pts[0][2] || w) / 2, 0, Math.PI * 2); g.fill(); }
      else { g.lineWidth = pts[0][2] || w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
      const d = g.getImageData(0, 0, C.w, C.h).data, m = new Uint8Array(C.w * C.h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127 ? 255 : 0; return m;
    }
    /** the work area: the stroke's box and the boxes of the shapes it may touch, kept near the picture */
    function cropOf(box, Ls) {
      let x0 = box.x, y0 = box.y, x1 = box.x + box.w, y1 = box.y + box.h;
      for (const L of Ls) { const s = L.shape, b = s.kind === "path" ? Q.bbox(s.path) : { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) }; if (!b) continue; x0 = Math.min(x0, b.x - 2); y0 = Math.min(y0, b.y - 2); x1 = Math.max(x1, b.x + b.w + 2); y1 = Math.max(y1, b.y + b.h + 2); }
      x0 = Math.max(-S.w, Math.floor(x0)); y0 = Math.max(-S.h, Math.floor(y0)); x1 = Math.min(2 * S.w, Math.ceil(x1)); y1 = Math.min(2 * S.h, Math.ceil(y1));
      const K = (x1 - x0) * (y1 - y0) <= 1.2e6 ? 2 : 1;
      return { x: x0, y: y0, K, w: Math.max(1, Math.round((x1 - x0) * K)), h: Math.max(1, Math.round((y1 - y0) * K)) };
    }
    const overlaps = (L, box) => { const s = L.shape, b = s.kind === "path" ? Q.bbox(s.path) : { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) }; return b && b.x <= box.x + box.w && b.x + b.w >= box.x && b.y <= box.y + box.h && b.y + b.h >= box.y; };
    const pathOf = (m, C) => Q.transform(Q.fromMask(m, C.w, C.h, 0.8, 4 * C.K * C.K), [1 / C.K, 0, 0, 1 / C.K, C.x, C.y]);
    function setPath(L, p) { if (L.shape.kind !== "path") L.shape = Q.toPathShape(L.shape); L.shape = Object.assign({}, L.shape, { path: p }); delete L.shape.gen; delete L.shape.media; Q.syncShape(L.shape); D.rasterize(L); }
    /** a painted stroke: a new blob, or merged with the same-colour shapes it touches - one undo step */
    function paint(pts, colour) {
      const w = Math.max(1, +opt.size || 24, ...pts.map((p) => p[2] || 0)), col = colour || S.fg || "#000000", box = boxOfStroke(pts, w, 2);
      // 3.122.0: painted inside a Live Paint group = a shape of that group (its outline cuts the regions; same-colour blobs in it merge)
      const G = lpUnder(pts), inG = (L) => G != null && D.descendants(S.layers, G).includes(L);
      const cand = S.layers.filter((L) => mergeable(L, col) && overlaps(L, box) && (G != null ? inG(L) : lpGroupOf(L) == null)), C = cropOf(box, cand), sm = strokeMask(pts, w, C);
      const hit = cand.map((L) => ({ L, m: fillMask(L, C) })).filter((h) => touches(h.m, sm));
      const path = pathOf(union([sm].concat(hit.map((h) => h.m)), C.w * C.h), C);
      if (!path || !path.subs || !path.subs.length) return null;
      let out = null;
      E.structOp(hit.length ? "blob brush (merged)" : "blob brush", () => {
        if (hit.length) {
          const top = hit.reduce((a, b) => (S.layers.indexOf(b.L) > S.layers.indexOf(a.L) ? b : a)).L;
          setPath(top, path);
          for (const h of hit) if (h.L !== top) S.layers.splice(S.layers.indexOf(h.L), 1);
          out = top;
        } else {
          out = E.makeLayer("Blob", S.w, S.h, "shape");
          out.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path, fill: col, fillOn: true, strokeOn: false, stroke: "#000000", strokeW: 0 });
          Q.syncShape(out.shape); D.rasterize(out);
          if (G != null) {   // the top of the Live Paint group's shapes
            const kids = D.descendants(S.layers, G).map((L) => S.layers.indexOf(L));
            out.parent = G; S.layers.splice(Math.max(...kids) + 1, 0, out); S.active = S.layers.indexOf(out); return;
          }
          // on top of what it paints over (fresh paint is never hidden under an older shape it crosses)
          const A = E.layer(), under = S.layers.filter((L) => L.type === "shape" && L.shape && overlaps(L, box)).map((L) => S.layers.indexOf(L));
          const at = Math.max(A ? S.layers.indexOf(A) + 1 : 0, under.length ? Math.max(...under) + 1 : 0, A ? 0 : S.layers.length); out.parent = A && A.type !== "group" ? A.parent : null;
          S.layers.splice(at, 0, out);
        }
        S.active = S.layers.indexOf(out);
      });
      say((G != null ? "Blob Brush (in the Live Paint group): " : "Blob Brush: ") + (hit.length ? `merged with ${hit.length} shape(s) of that colour into “${out.name}”` : "a new filled shape - strokes that touch it in the same colour merge with it"));
      return out;
    }
    /** Alt: the stroke taken out of the filled shapes it crosses (a shape erased to nothing goes) - one undo step */
    function eraseWith(pts) {
      const w = Math.max(1, +opt.size || 24, ...pts.map((p) => p[2] || 0)), box = boxOfStroke(pts, w, 2), cand = S.layers.filter((L) => plain(L) && overlaps(L, box));
      if (!cand.length) return say("Blob Eraser: no filled shape under the stroke"), 0;
      const C = cropOf(box, cand), sm = strokeMask(pts, w, C), hit = cand.map((L) => ({ L, m: fillMask(L, C) })).filter((h) => touches(h.m, sm));
      if (!hit.length) return say("Blob Eraser: no filled shape under the stroke"), 0;
      let gone = 0;
      E.structOp("blob eraser", () => {
        for (const h of hit) {
          const left = minus(h.m, sm);
          if (area(left) < 6 * C.K * C.K) { S.layers.splice(S.layers.indexOf(h.L), 1); gone++; continue; }
          const p = pathOf(left, C); if (p && p.subs && p.subs.length) setPath(h.L, p); else { S.layers.splice(S.layers.indexOf(h.L), 1); gone++; }
        }
        S.active = Math.max(0, Math.min(S.active, S.layers.length - 1));
      });
      say(`Blob Eraser: ${hit.length} shape(s) erased${gone ? `, ${gone} gone` : ""}`);
      return hit.length;
    }
    const back = () => { stroke = null; E.setTool(prev && prev !== "blob" ? prev : "move"); E.drawOverlay(); };
    E.tools.blob = {
      id: "blob", name: "Blob Brush", cursor: "crosshair",
      options() { return `<span style="color:var(--pc-dim)">Paint - strokes become one filled shape; touching the same colour = merged. Alt-drag = erase</span><span class="sep"></span><label title="The brush size ([ / ])">Size <input id="blobSize" type="number" min="1" max="400" value="${opt.size}" style="width:4em"> px</label><label title="A pen's pressure makes the stroke thinner (light) or up to the size (hard) - through Tablet's curve"><input type="checkbox" id="blobPr" ${opt.pressure ? "checked" : ""}> Pressure</label><span class="sep"></span><button type="button" class="ghost" id="blobDone">✔ Done</button>`; },
      bindOptions(o) { const q = (id) => o.querySelector("#" + id); if (q("blobSize")) q("blobSize").onchange = () => { opt.size = Math.max(1, Math.min(400, +q("blobSize").value || 24)); keep(); }; if (q("blobPr")) q("blobPr").onchange = () => { opt.pressure = q("blobPr").checked; keep(); }; if (q("blobDone")) q("blobDone").onclick = back; },
      hover(e, fx, fy) { E.tools.blob.at = [fx, fy]; E.drawOverlay(); },
      down(e, fx, fy) { stroke = [[fx, fy, wOf(e)]]; erase = !!(e && e.altKey); E.drawOverlay(); },
      move(e, fx, fy) { E.tools.blob.at = [fx, fy]; if (!stroke) return E.drawOverlay(); const l = stroke[stroke.length - 1]; if (Math.hypot(fx - l[0], fy - l[1]) > 1) stroke.push([fx, fy, wOf(e)]); E.drawOverlay(); },
      up() { const s = stroke; stroke = null; E.drawOverlay(); if (!s) return; if (erase) eraseWith(s); else paint(s); },
      key(ev) {
        if (ev.key === "Escape" || ev.key === "Enter") { back(); return true; }
        if (ev.key === "[" || ev.key === "]") { opt.size = Math.max(1, Math.min(400, Math.round(opt.size * (ev.key === "]" ? 1.2 : 1 / 1.2)))); keep(); E.renderOptions(); E.drawOverlay(); return true; }
        return false;
      },
      leave() { stroke = null; },
    };
    (E.overlayHooks = E.overlayHooks || []).push((g) => {
      if (S.tool !== "blob") return;
      const w = Math.max(1, +opt.size || 24);
      if (stroke) { g.globalAlpha = 0.5; g.fillStyle = erase ? "#ffffff" : S.fg || "#000"; for (const [x, y, r] of dabs(stroke.map((p) => [p[0], p[1], p[2] || w]))) { g.beginPath(); g.arc(x, y, Math.max(0.3, r), 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }
      const at = E.tools.blob.at; if (at) { g.lineWidth = 1 / Math.max(0.05, S.zoom || 1); g.strokeStyle = "rgba(128,128,128,0.9)"; g.beginPath(); g.arc(at[0], at[1], w / 2, 0, Math.PI * 2); g.stroke(); }
    });
    E.ui.addCmd("layer.blobbrush", "🖌 Blob Brush", "Shift+B", () => { if (!S.w) return say("open a picture first"); prev = S.tool !== "blob" ? S.tool : prev; E.setTool("blob"); say("Blob Brush: paint - one filled shape; Alt-drag erases; [ / ] size; Esc = done"); });
    const M = E.ui.MENUS.find(([x]) => x === "Layer"); if (M) M[1].push("layer.blobbrush");
    E.blob = { paint, erase: eraseWith, opt };
  }

  const api = { sameColour, touches, union, minus, boxOfStroke, widthAt, dabs, MIN_W, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCBlob = api;
})(typeof window !== "undefined" ? window : globalThis);
