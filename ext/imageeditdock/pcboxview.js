/* pcboxview.js — 📦 A BOX DESIGNED IN THE IMAGE EDITOR (3.357.0), E.boxView / window.PCBoxView.
 *
 * Tim (verbatim): "allow user the send flat box to image editor with the exact dimensions so the user can design the box in image
 * editor, allow user to split the view in image-editor so they can see a preview of the box open or closed and orbit it. when user
 * clicks a face on the box , select that face in the image editor flat image - both sides of the box can be edited."
 *
 *   DESIGN      the Sketcher's 📦 Net & mockup ▸ 🎨 Design in the image editor (ppnet.js) sends the unfolded net here: a document
 *               of TWO pages at the net's exact size + its bleed (mm, a dpi that fits - 300 when the sheet allows it):
 *                 "Outside"  the face of the stock that ends up outside the folded box
 *                 "Inside"   the other face - drawn as you see it when the sheet is turned over (mirrored, as it is printed)
 *               Each page has a locked ✂ Dieline layer (cut black, fold blue / red, seams) - a CONTROL layer: you see it, it never
 *               prints, saves or reaches the box. Rulers read mm (the page's dpi).
 *   SPLIT VIEW  View ▸ 📦 Box preview: a pane beside the canvas - the box folded from the pages as they are now (live, a moment after
 *               each change), Open ↔ Closed slider + ▶, drag = orbit, wheel = zoom.
 *   FACE CLICK  a click on a face of the box = that panel selected on its page (the outside face -> Outside, the inside -> Inside),
 *               the page brought to the front - paint / fill / place into it.
 *   BACK        📤 Put on the box (or 💾 / Ctrl+S): both pages, flattened without the dieline, go onto the solid (so.net.faces) -
 *               the 📦 window's mockup and its 🖨 print (a page per face) use them. One undo step in the Sketcher.
 *
 * The link lives on the document (S.boxNet - pcdocs.js DOC_KEYS, kept in a .bgi by pcbgi.js).
 * Pure (Node: scripts/test-boxview357.js): dpiFor, pageOf, toPx, outsideFace, regionTris, faceOfHit, ccw.
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  const DPIS = [300, 200, 150, 96, 72];
  /** the highest print dpi whose page fits maxPx a side */
  const dpiFor = (wmm, hmm, maxPx) => DPIS.find((d) => Math.max(wmm, hmm) / 25.4 * d <= (maxPx || 8000)) || 72;
  /** the page: the net's box + its bleed -> {w, h, ox, oy} in mm (page x = x + ox) */
  function pageOf(polys, bleed) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    (polys || []).forEach((pl) => pl.outer.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
    const b = Math.max(0, +bleed || 0);
    return { w: x1 - x0 + 2 * b, h: y1 - y0 + 2 * b, ox: b - x0, oy: b - y0, box: { x0, y0, x1, y1 } };
  }
  /** a net point (mm, y up) -> page px of a face: the underside is mirrored (it is seen from the other side) */
  const toPx = (p, face, pg, kx, ky) => [(face === "under" ? pg.w - (p[0] + pg.ox) : p[0] + pg.ox) * kx, (pg.h - (p[1] + pg.oy)) * ky];
  /** which face ends up outside: bends folded up (valleys) bring the top face inside, so the underside is outside */
  function outsideFace(bends) { let up = 0, dn = 0; (bends || []).forEach((b) => (b.up === false ? dn++ : up++)); return up >= dn ? "under" : "top"; }
  /** the triangles of panel r -> [[p, p, p] …] in mm */
  const regionTris = (net, r) => net.T.map((t, i) => (net.reg[i] === r ? t.map((v) => net.V[v]) : null)).filter(Boolean);
  /** a triangle's points counter-clockwise (y up) - so its front is the top face */
  const ccw = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) >= 0 ? [a, b, c] : [a, c, b]);
  /** a hit (the face normal in world space, the ray's direction) -> "top" (its front) | "under" */
  const faceOfHit = (n, dir) => (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0 ? "top" : "under");
  /* 3.359.0: PANEL-AWARE - each panel's name, its upright direction and its outline (the packaging road's step 3) */
  const inTri = (p, a, b, c) => { const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (w[0] - u[0]) * (v[1] - u[1]), d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  const triArea = (t) => Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) / 2;
  /** net + labels ([{name, at, up, hidden}] - a generated box's, else none) -> [{r, name, up, hidden, area, c}] per panel (biggest first) */
  function panelsOf(net, labels) {
    const out = [];
    for (let r = 0; r < net.nReg; r++) { const T = regionTris(net, r); let A = 0, cx = 0, cy = 0; T.forEach((t) => { const a = triArea(t); A += a; cx += a * (t[0][0] + t[1][0] + t[2][0]) / 3; cy += a * (t[0][1] + t[1][1] + t[2][1]) / 3; });
      const l = (labels || []).find((x) => T.some((t) => inTri(x.at, t[0], t[1], t[2])));
      out.push({ r, name: l ? l.name : "", up: l ? l.up : [0, 1], hidden: !!(l && l.hidden), area: A, c: A ? [cx / A, cy / A] : [0, 0] }); }
    out.sort((a, b) => b.area - a.area); let k = 0;
    out.forEach((p, i) => { if (!p.name) p.name = !labels && i === 0 ? "Main panel" : "Panel " + (++k); });
    return out;
  }
  /** the lines a panel can end on: the cut outline (outer + holes) and the bends -> [[a, b] …] */
  const edgesOf = (polys, bends) => [].concat(...(polys || []).map((pl) => [pl.outer].concat(pl.holes || []).map((L) => L.map((p, i) => [p, L[(i + 1) % L.length]]))).flat(), (bends || []).map((b) => [b.a, b.b]));
  const onSeg = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], L2 = d[0] * d[0] + d[1] * d[1] || 1, t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L2; if (t < -1e-6 || t > 1 + 1e-6) return false; return Math.hypot(a[0] + d[0] * t - p[0], a[1] + d[1] * t - p[1]) < 1e-3; };
  /** panel r's outline: the edges of its triangles that no other of its triangles shares, kept only where they lie on a cut or a fold
      (a triangle split on its neighbour's corner leaves inner edges unmatched) -> [[a, b] …] (mm) */
  function outlineOf(net, r, segs) {
    const key = (p) => Math.round(p[0] * 1000) + "," + Math.round(p[1] * 1000), cnt = new Map();
    regionTris(net, r).forEach((t) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(([a, b]) => { const k = [key(a), key(b)].sort().join("|"), e = cnt.get(k); e ? e.n++ : cnt.set(k, { n: 1, a, b }); }));
    return [...cnt.values()].filter((e) => e.n === 1 && (!segs || segs.some(([a, b]) => onSeg([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], a, b)))).map((e) => [e.a, e.b]);
  }
  /** a panel's text angle on a face's page (radians, canvas): its up (net) as seen on that page */
  function upAngle(p, face, pg) { const a = toPx(p.c, face, pg, 1, 1), b = toPx([p.c[0] + p.up[0], p.c[1] + p.up[1]], face, pg, 1, 1), d = [b[0] - a[0], b[1] - a[1]]; return Math.atan2(d[0], -d[1]); }
  const pure = { DPIS, dpiFor, pageOf, toPx, outsideFace, regionTris, ccw, faceOfHit, panelsOf, outlineOf, edgesOf, upAngle };

  /* ================================ the editor ================================ */
  function install(E) {
    const { S, doc, say, ctx, newCanvas } = E, win = root;
    const FACE_WORD = { top: "top face", under: "underside" };
    const st = { pane: null, cv: null, three: null, frac: 1, play: 0, poll: 0, sig: "", cache: {}, dirty: true, busy: false };
    const B = () => win.H3Busy;
    const busy = (label, fn) => (B() && B().task ? B().task(label, fn) : fn());
    const PP = () => win.PPNet;

    /* ---- the document */
    function pagesOf() { const pp = S.pages; return pp && Array.isArray(pp.list) ? pp : null; }
    function pageIdx(face) { const bx = S.boxNet, pp = pagesOf(); if (!bx || !pp) return -1; return pp.list.findIndex((p) => p.id === bx.pageIds[face]); }
    function curFace() { const bx = S.boxNet, pp = pagesOf(); if (!bx || !pp) return null; const id = (pp.list[pp.cur] || {}).id; return id === bx.pageIds.top ? "top" : id === bx.pageIds.under ? "under" : null; }
    /** the dieline of a face on a canvas of the page (cut, folds, seams) */
    function dieline(L, face) {
      const bx = S.boxNet, g = ctx(L.canvas), P = (p) => toPx(p, face, bx.pg, bx.kx, bx.ky), w = Math.max(1, bx.kx * 0.3);
      const line = (pts, col, lw, dash) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
      bx.polys.forEach((pl) => [pl.outer].concat(pl.holes || []).forEach((Lp) => line(Lp.concat([Lp[0]]), "#111111", w)));
      bx.bends.forEach((b) => line([b.a, b.b], b.up === false ? "#d03030" : "#2060d0", w, b.up === false ? [bx.kx * 2, bx.kx * 1.2] : [bx.kx * 3, bx.kx, bx.kx * 0.6, bx.kx]));
      const SC = { slit: "#9b30d9", glue: "#2e9e44", score: "#e07a10" };
      (bx.seams || []).forEach((sm) => line(sm.pts, SC[sm.kind] || "#e07a10", w * 1.2, sm.kind === "score" ? [bx.kx * 2, bx.kx] : null));
      const b = bx.pg.box, o = P([b.x0, b.y0]), q = P([b.x1, b.y1]);   // the bleed edge, dotted
      g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeRect(0.5, 0.5, L.canvas.width - 1, L.canvas.height - 1); g.setLineDash([]); void o; void q;
    }
    /** 3.359.0: each panel's name written the way it reads when folded (its up, mirrored for the underside), a 3 mm safe band inside
        its edges (keep text and logos out of it - a cut or fold may wander), hidden panels (tucks, flaps) named "(inside)" in grey */
    function guides(L, face) {
      const bx = S.boxNet, g = ctx(L.canvas), P = (p) => toPx(p, face, bx.pg, bx.kx, bx.ky), safe = 3 * bx.kx, segs = edgesOf(bx.polys, bx.bends);
      (bx.panels || []).forEach((p) => {
        const T = regionTris(bx.net, p.r); if (!T.length) return;
        g.save(); g.beginPath(); T.forEach((t) => t.forEach((q, i) => { const v = P(q); i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]); }) || g.closePath()); g.clip();
        g.beginPath(); outlineOf(bx.net, p.r, segs).forEach(([a, b]) => { const u = P(a), v = P(b); g.moveTo(u[0], u[1]); g.lineTo(v[0], v[1]); });
        g.strokeStyle = p.hidden ? "rgba(120,120,120,.18)" : "rgba(220,40,40,.2)"; g.lineWidth = safe * 2; g.lineCap = "round"; g.stroke(); g.restore();
        let w = 0, h = 0; { const xs = T.flat().map((q) => q[0]), ys = T.flat().map((q) => q[1]); w = Math.max(...xs) - Math.min(...xs); h = Math.max(...ys) - Math.min(...ys); }
        const fs = Math.max(8, Math.min(Math.min(w, h) * 0.14, 12) * bx.kx), c = P(p.c);
        g.save(); g.translate(c[0], c[1]); g.rotate(upAngle(p, face, bx.pg)); g.font = (p.hidden ? "italic " : "bold ") + Math.round(fs) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = p.hidden ? "rgba(110,110,110,.65)" : "rgba(30,90,200,.6)"; g.fillText((p.hidden ? "(inside) " : "") + p.name, 0, 0);
        if (!p.hidden) { g.font = Math.round(fs * 0.8) + "px sans-serif"; g.fillText("▲", 0, -fs * 1.05); }
        g.restore();
      });
    }
    function dressPage(face, art) {
      const bx = S.boxNet, bg = S.layers[0];
      if (bg) { const g = ctx(bg.canvas); g.fillStyle = bx.stock || "#f4efe4"; g.fillRect(0, 0, S.w, S.h); if (art) g.drawImage(art, 0, 0, S.w, S.h); bg.name = (face === bx.outside ? "Outside" : "Inside") + " artwork"; }
      const Gd = E.makeLayer("▦ Panels - names, upright, 3 mm safe zone (does not print)", S.w, S.h); Gd.control = true; Gd.locks = { all: true }; Gd.boxGuide = true; guides(Gd, face);
      const L = E.makeLayer("✂ Dieline (does not print)", S.w, S.h); L.control = true; L.locks = { all: true }; L.boxDie = true; dieline(L, face);
      S.layers.push(Gd, L); S.active = 0;
      E.refresh(); E.renderLayersPanel();
    }
    const loadImg = (src) => new Promise((ok) => { if (!src) { ok(null); return; } const i = new win.Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = String(src).replace(/^\/passets\/images\/(.*)$/, (m, n) => "/passets/images/" + encodeURIComponent(n)); });

    /** link (ppnet.js) = {sid, name, polys, bends, seams, net, bleed, stock, faces?: {top, under}} -> the two-page document */
    async function design(link) {
      if (!link || !link.net || !link.polys) throw new Error("no net came from the Sketcher");
      if (!E.pages || !win.PCPages) throw new Error("the editor's pages are not here (pcpages.js)");
      const pg = pageOf(link.polys, link.bleed), dpi = dpiFor(pg.w, pg.h, 8000), CP = win.PCPages, spec = (name) => CP.cleanPage({ name, preset: "Custom", wmm: pg.w, hmm: pg.h, dpi });
      const px = CP.pagePx(spec("x")), outside = outsideFace(link.bends), inside = outside === "top" ? "under" : "top";
      const arts = { top: await loadImg(link.faces && link.faces.top), under: await loadImg(link.faces && link.faces.under) };
      E.openDoc(px.w, px.h, "📦 " + (link.name || "box"), null);
      S.boxNet = { sid: link.sid, name: link.name || "box", polys: link.polys, bends: link.bends, seams: link.seams || [], net: link.net, sheet: link.sheet || null, bleed: +link.bleed || 0, stock: link.stock || "#f4efe4",
        pg, dpi, kx: px.w / pg.w, ky: px.h / pg.h, outside, pageIds: {}, labels: link.labels || null };
      S.boxNet.panels = panelsOf(link.net, link.labels).map((p) => ({ r: p.r, name: p.name, up: p.up, hidden: p.hidden, c: p.c }));
      const pp = E.pages.ensure(); Object.assign(pp.list[0], spec("Outside - the " + FACE_WORD[outside]), { name: "Outside - the " + FACE_WORD[outside] });
      S.boxNet.pageIds[outside] = pp.list[0].id; dressPage(outside, arts[outside]);
      const e = E.pages.add(Object.assign(spec("Inside"), { name: "Inside - the " + FACE_WORD[inside] + " (as seen turned over)" }));
      S.boxNet.pageIds[inside] = e.id; dressPage(inside, arts[inside]);
      S.undo = []; S.redo = [];
      E.pages.go(0); S.undo = []; S.redo = [];
      st.cache = {}; st.dirty = true;
      say(`📦 ${S.boxNet.name}: ${Math.round(pg.w)} × ${Math.round(pg.h)} mm (the net + ${S.boxNet.bleed} mm bleed) at ${dpi} dpi - two pages, Outside and Inside; the ✂ dieline never prints. Click a face in the 📦 preview to select it`);
      await openPane();
      return { w: px.w, h: px.h, dpi, outside };
    }

    /* ---- the textures: each face's page, flattened (no dieline), at most 2048 px */
    function shrink(c) { const k = Math.min(1, 2048 / Math.max(c.width, c.height)), o = newCanvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k))); ctx(o).drawImage(c, 0, 0, o.width, o.height); return o; }
    async function refreshAll() {
      if (!S.boxNet || !E.pages.eachPage) return;
      const ids = S.boxNet.pageIds;
      await E.pages.eachPage((pg) => { const f = pg && pg.id === ids.top ? "top" : pg && pg.id === ids.under ? "under" : null; if (f) st.cache[f] = shrink(E.flatten()); });
      st.dirty = true;
    }
    function refreshCur() { const f = curFace(); if (!f) return null; st.cache[f] = shrink(E.flatten()); return f; }
    /** 3.358.0: a face's new picture onto its texture - no geometry rebuilt (the preview follows the brush) */
    function updateTex(f) {
      const t3 = st.three; if (!f || !t3 || !t3.tex[f] || !st.cache[f]) { st.dirty = true; build(); draw(); return; }
      t3.tex[f].image = st.cache[f]; t3.tex[f].needsUpdate = true; draw();
    }
    /** the editor drew the canvas (a brush dab, a fill, an undo …): the face follows within a tenth of a second */
    function live() {
      if (!st.pane || !S.boxNet || st.liveT) return;
      st.liveT = setTimeout(() => { st.liveT = 0; if (!st.pane || !S.boxNet) return; try { updateTex(refreshCur()); st.sig = sigOf(); st.lives = (st.lives || 0) + 1; } catch (e) { /* the next draw tries again */ } }, 90);
    }
    const sigOf = () => { const u = S.undo || [], pp = pagesOf(); return [pp ? pp.cur : 0, u.length, (S.redo || []).length, S.layers.length, S.layers.map((L) => (L.visible === false ? 0 : 1) + ":" + (L.opacity == null ? 1 : L.opacity)).join(","), u.length ? (u[u.length - 1].__bx || (u[u.length - 1].__bx = Math.random())) : 0].join("|"); };

    /* ---- the pane */
    function three() {
      if (win.H3THREE) return Promise.resolve(win.H3THREE);
      return new Promise((ok, no) => { const sc = doc.createElement("script"); sc.src = "/static/vendor/three-m3d.min.js"; sc.onload = () => (win.H3THREE ? ok(win.H3THREE) : no(new Error("three.js did not load"))); sc.onerror = () => no(new Error("three.js did not load")); (doc.head || doc.body).appendChild(sc); });
    }
    function css() {
      if (doc.getElementById("pcBoxCss")) return; const s = doc.createElement("style"); s.id = "pcBoxCss";
      s.textContent = ".pcboxpane{flex:0 0 40%;min-width:120px;max-width:calc(100% - 165px);display:flex;flex-direction:column;border-left:1px solid var(--pc-line,#3a342a);background:#2a2622;color:var(--pc-text,#e8e2d6);font-size:12px}"
        + ".pcboxpane .pcbxbar{display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding:4px 6px;border-bottom:1px solid var(--pc-line,#3a342a)}.pcboxpane canvas{flex:1;min-height:0;width:100%;display:block;cursor:grab}"
        + ".pcboxpane .pcbxhint{color:#a59c8a;padding:3px 6px}.pcboxpane button{cursor:pointer}"
        + ".pcbxsplit{flex:0 0 5px;cursor:col-resize;background:var(--pc-line,#3a342a)}.pcbxsplit:hover{background:#f5a623}"
        + ".pcboxpane.float{position:fixed;z-index:60;resize:both;overflow:hidden;border:1px solid #f5a623;border-radius:8px;box-shadow:0 8px 28px rgba(0,0,0,.55);min-width:200px;min-height:180px}"
        + ".pcboxpane.float .pcbxbar{cursor:move}.pcboxpane.float .pcbxhint{display:none}";
      (doc.head || doc.body).appendChild(s);
    }
    async function openPane() {
      if (!S.boxNet) { say("📦 the box preview is for a box sent from the Sketcher - its 📦 Net & mockup ▸ 🎨 Design in the image editor"); return false; }
      if (!PP() || !PP().foldMats) { say("📦 the box preview needs the Sketcher (its extension) - it folds the net"); return false; }
      await three().catch(() => null); if (!win.H3THREE) { say("📦 three.js did not load"); return false; }
      if (!st.pane) {
        css();
        const p = doc.createElement("div"); p.className = "pcboxpane"; p.id = "pcBoxPane";
        p.innerHTML = '<div class="pcbxbar"><b>📦 Box</b><span>Open</span><input type="range" class="pcbxfrac" min="0" max="100" value="100" style="flex:1;min-width:60px" title="Open ↔ closed"><span>Closed</span>'
          + '<button type="button" class="pcbxplay" title="Watch it fold up">▶</button><button type="button" class="pcbxsend" title="Both pages onto the solid in the Sketcher (its mockup and print use them) - also 💾 / Ctrl+S">📤 Put on the box</button>'
          + '<select class="pcbxpanel" title="Select a panel on this page (its name as the folded box shows it)"></select><button type="button" class="pcbxfloat" title="Float the preview over the canvas (drag its bar, resize its corner) - or dock it beside the canvas again">⧉</button><button type="button" class="pcbxclose" title="Close the preview">✕</button></div><canvas class="pcbxcv" title="Drag = orbit, wheel = zoom, click a face = select it on its page"></canvas>'
          + '<div class="pcbxhint">Click a face to select it on its page (outside → Outside, inside → Inside). Drag to orbit, wheel to zoom.</div>';
        const sp = doc.createElement("div"); sp.className = "pcbxsplit"; sp.title = "Drag to give the canvas or the box more room";
        E.stage.after(sp); sp.after(p); st.pane = p; st.split = sp; st.cv = p.querySelector(".pcbxcv");
        hookSplit(sp); p.querySelector(".pcbxfloat").onclick = () => setFloat(!st.float); hookFloatDrag(p.querySelector(".pcbxbar"));
        const wSaved = +(load("pcbox.w") || 0); if (wSaved > 150) p.style.flex = "0 0 " + wSaved + "px";
        // 3.358.0 (Tim: "in a narrow editor docker the canvas and preview are tight ... please fix"): a narrow editor floats it
        const autoFloat = () => { if (!st.pane || st.float) return; const saved = load("pcbox.float"), hw = E.stage.parentElement.getBoundingClientRect().width + (st.pane.getBoundingClientRect().width || 0);
          if (saved === "1" || (saved !== "0" && hw > 0 && hw < 640)) setFloat(true, true); };
        autoFloat(); setTimeout(autoFloat, 120); setTimeout(autoFloat, 700);   // the docker may still be growing (maximized just now)
        p.querySelector(".pcbxfrac").oninput = (e) => { st.frac = +e.target.value / 100; draw(); };
        p.querySelector(".pcbxplay").onclick = play;
        p.querySelector(".pcbxsend").onclick = () => send();
        const ps = p.querySelector(".pcbxpanel"); ps.onchange = () => { const r = +ps.value; ps.value = ""; if (Number.isFinite(r) && ps.dataset.go !== "") selectFace(curFace() || S.boxNet.outside, r); };
        p.querySelector(".pcbxclose").onclick = closePane;
        hookMouse(st.cv);
        st.ro = new win.ResizeObserver(() => draw()); st.ro.observe(st.cv);
      }
      const ps = st.pane.querySelector(".pcbxpanel"); if (ps) ps.innerHTML = '<option value="">▦ Panel…</option>' + (S.boxNet.panels || []).map((q) => `<option value="${q.r}">${q.hidden ? "(inside) " : ""}${q.name}</option>`).join("");
      st.three = null; st.mesh = null; await refreshAll(); build(); draw();
      clearInterval(st.poll); st.sig = sigOf(); st.poll = setInterval(tick, 450);
      if (!S.userView) E.fitView();
      return true;
    }
    function load(k) { try { return win.localStorage.getItem(k); } catch (e) { return null; } }
    function keep(k, v) { try { win.localStorage.setItem(k, v); } catch (e) { /* per-viewer nicety only */ } }
    /** the bar between the canvas and the docked preview: drag = its width (remembered) */
    function hookSplit(sp) {
      sp.addEventListener("pointerdown", (e) => {
        if (st.float) return; sp.setPointerCapture(e.pointerId); const hr = sp.parentElement.getBoundingClientRect();
        const mv = (ev) => { const w = Math.max(120, Math.min(hr.width - 165, hr.right - ev.clientX)); st.pane.style.flex = "0 0 " + Math.round(w) + "px"; draw(); };
        const up = () => { sp.removeEventListener("pointermove", mv); sp.removeEventListener("pointerup", up); keep("pcbox.w", String(Math.round(st.pane.getBoundingClientRect().width))); if (!S.userView) E.fitView(); };
        sp.addEventListener("pointermove", mv); sp.addEventListener("pointerup", up);
      });
    }
    /** ⧉ float: the preview as a small window over the canvas (the canvas gets the whole width) - or docked beside it */
    function setFloat(on, quiet) {
      const p = st.pane; if (!p) return; st.float = !!on; p.classList.toggle("float", st.float); if (st.split) st.split.style.display = st.float ? "none" : "";
      if (st.float) { const r = E.stage.getBoundingClientRect(), w = Math.min(340, Math.max(220, r.width * 0.45)), h = Math.min(320, Math.max(200, r.height * 0.45));
        const sv = (load("pcbox.fpos") || "").split(",").map(Number), ok = sv.length === 4 && sv.every(Number.isFinite) && sv[0] < win.innerWidth - 60 && sv[1] < win.innerHeight - 40;
        Object.assign(p.style, ok ? { left: sv[0] + "px", top: sv[1] + "px", width: sv[2] + "px", height: sv[3] + "px" } : { left: Math.round(r.right - w - 12) + "px", top: Math.round(r.bottom - h - 12) + "px", width: Math.round(w) + "px", height: Math.round(h) + "px" }); }
      else { p.style.left = p.style.top = p.style.width = p.style.height = ""; }
      if (!quiet) keep("pcbox.float", st.float ? "1" : "0");
      setTimeout(() => { draw(); if (S.w && !S.userView) E.fitView(); }, 30);
    }
    function hookFloatDrag(bar) {
      bar.addEventListener("pointerdown", (e) => {
        if (!st.float || e.target.closest("button,input")) return; const p = st.pane, r = p.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; bar.setPointerCapture(e.pointerId);
        const mv = (ev) => { p.style.left = Math.max(0, Math.min(win.innerWidth - 60, ev.clientX - dx)) + "px"; p.style.top = Math.max(0, Math.min(win.innerHeight - 30, ev.clientY - dy)) + "px"; };
        const up = () => { bar.removeEventListener("pointermove", mv); bar.removeEventListener("pointerup", up); const q = p.getBoundingClientRect(); keep("pcbox.fpos", [q.left, q.top, q.width, q.height].map(Math.round).join(",")); };
        bar.addEventListener("pointermove", mv); bar.addEventListener("pointerup", up);
      });
    }
    function closePane() { clearInterval(st.poll); if (st.split) st.split.remove(); st.split = null; cancelAnimationFrame(st.play); if (st.ro) st.ro.disconnect(); if (st.three) { try { st.three.R.dispose(); } catch (e) { /* fine */ } } st.three = null; if (st.pane) st.pane.remove(); st.pane = null; if (S.w && !S.userView) E.fitView(); }
    let tickBusy = false;
    function tick() {
      if (!st.pane || !doc.body.contains(st.pane)) { closePane(); return; }
      if (!S.boxNet) { closePane(); return; }
      const s = sigOf(); if (s === st.sig || tickBusy || S.drag || S.stroke) return; st.sig = s; tickBusy = true;
      try { updateTex(refreshCur()); } finally { tickBusy = false; }
    }
    function play() { cancelAnimationFrame(st.play); const t0 = performance.now(), D = 2400, f = (t) => { const k = Math.min(1, (t - t0) / D); st.frac = k; const r = st.pane && st.pane.querySelector(".pcbxfrac"); if (r) r.value = String(Math.round(k * 100)); draw(); if (k < 1 && st.pane) st.play = requestAnimationFrame(f); }; st.play = requestAnimationFrame(f); }

    /** the meshes: the top face (front sides, its page's texture) and the underside (back sides, mirrored u) */
    function build() {
      const T = win.H3THREE, bx = S.boxNet; if (!T || !bx || !st.cv) return;
      if (!st.three) {
        const R = new T.WebGLRenderer({ canvas: st.cv, antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(win.devicePixelRatio || 1);
        const sc = new T.Scene(); sc.background = new T.Color(0x2a2622); sc.add(new T.HemisphereLight(0xffffff, 0x554433, 1.15)); const dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(0.6, -0.8, 1.2); sc.add(dl);
        st.three = { R, sc, cam: new T.PerspectiveCamera(35, 1, 0.1, 100000), grp: new T.Group(), rx: -0.95, rz: 0.55, dist: 1, tex: {} }; sc.add(st.three.grp);
      }
      const t3 = st.three;
      for (const f of ["top", "under"]) if (st.dirty || !t3.tex[f]) {
        const src = st.cache[f]; if (t3.tex[f]) t3.tex[f].dispose();
        const c = src || (() => { const o = newCanvas(4, 4), g = ctx(o); g.fillStyle = bx.stock; g.fillRect(0, 0, 4, 4); return o; })();
        t3.tex[f] = new T.CanvasTexture(c); if (T.SRGBColorSpace) t3.tex[f].colorSpace = T.SRGBColorSpace;
      }
      st.dirty = false;
      geometry();
    }
    function geometry() {
      const T = win.H3THREE, bx = S.boxNet, t3 = st.three, net = bx.net, pg = bx.pg;
      // 3.358.0: rounded folds (PPNet.foldMesh - the sheet's radius; a hinge when the link has no sheet)
      const fm = PP().foldMesh ? PP().foldMesh(net, bx.bends, st.frac, { allow: PP().allowOf(bx.sheet) }) : null;
      const pos = [], uvT = [], uvU = [], tri = [];
      if (fm) { fm.pos.forEach((v) => pos.push(v)); fm.flat.forEach((p) => { const u = (p[0] + pg.ox) / pg.w, v = (p[1] + pg.oy) / pg.h; uvT.push(u, v); uvU.push(1 - u, v); }); fm.reg.forEach((r) => tri.push(r)); }
      else { const M = PP().foldMats(net, bx.bends, st.frac);
        net.T.forEach((t, i) => { const pts = ccw(net.V[t[0]], net.V[t[1]], net.V[t[2]]); tri.push(net.reg[i]);
          pts.forEach((p) => { const q = PP().apply(M[net.reg[i]], [p[0], p[1], 0]), u = (p[0] + pg.ox) / pg.w, v = (p[1] + pg.oy) / pg.h; pos.push(q[0], q[1], q[2]); uvT.push(u, v); uvU.push(1 - u, v); }); }); }
      const mk = (uv) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
      t3.grp.children.slice().forEach((m) => { t3.grp.remove(m); if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
      const top = new T.Mesh(mk(uvT), new T.MeshStandardMaterial({ map: t3.tex.top, roughness: 0.75, side: T.FrontSide })), und = new T.Mesh(mk(uvU), new T.MeshStandardMaterial({ map: t3.tex.under, roughness: 0.8, side: T.BackSide }));
      top.userData.face = "top"; und.userData.face = "under"; t3.grp.add(top, und); t3.triReg = tri;
      if (!t3.center) { top.geometry.computeBoundingSphere(); t3.center = top.geometry.boundingSphere.center.clone(); t3.radius = top.geometry.boundingSphere.radius || 50; }
    }
    function draw() {
      const t3 = st.three, c = st.cv; if (!t3 || !c) return;
      if (st.frac !== st.lastFrac) { st.lastFrac = st.frac; geometry(); }
      const r = c.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      t3.R.setSize(r.width, r.height, false); t3.cam.aspect = r.width / r.height; t3.cam.updateProjectionMatrix();
      const d = t3.radius * 3.2 * t3.dist, cx = t3.center;
      t3.cam.position.set(cx.x - d * Math.sin(t3.rx) * Math.sin(t3.rz), cx.y - d * Math.sin(-t3.rx) * Math.cos(t3.rz), cx.z + d * Math.cos(t3.rx)); t3.cam.up.set(0, 0, 1); t3.cam.lookAt(cx);
      t3.R.render(t3.sc, t3.cam);
    }
    function hookMouse(c) {
      c.addEventListener("pointerdown", (e) => {
        const t3 = st.three; if (!t3) return; const x0 = e.clientX, y0 = e.clientY, a = t3.rx, b = t3.rz; let moved = false; c.setPointerCapture(e.pointerId);
        const mv = (ev) => { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 4) moved = true; t3.rz = b + (ev.clientX - x0) * 0.01; t3.rx = Math.max(-3.1, Math.min(0.2, a + (ev.clientY - y0) * 0.01)); draw(); };
        const up = (ev) => { c.removeEventListener("pointermove", mv); c.removeEventListener("pointerup", up); if (!moved) pickAt(ev.clientX, ev.clientY); };
        c.addEventListener("pointermove", mv); c.addEventListener("pointerup", up);
      });
      c.addEventListener("wheel", (e) => { e.preventDefault(); if (st.three) { st.three.dist *= e.deltaY > 0 ? 1.1 : 0.9; draw(); } }, { passive: false });
    }
    /** a click on the box -> {face, region} | null */
    function hitAt(cx, cy) {
      const T = win.H3THREE, t3 = st.three, c = st.cv; if (!T || !t3) return null;
      draw(); t3.cam.updateMatrixWorld();   // the box as it is on screen now
      const r = c.getBoundingClientRect(), ray = new T.Raycaster(), m = new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(m, t3.cam);
      const hits = ray.intersectObjects(t3.grp.children, false); if (!hits.length) return null;
      const h = hits[0], n = h.face.normal.clone().transformDirection(h.object.matrixWorld), face = faceOfHit([n.x, n.y, n.z], [ray.ray.direction.x, ray.ray.direction.y, ray.ray.direction.z]);
      return { face, region: t3.triReg[h.faceIndex] };
    }
    function pickAt(cx, cy) { const h = hitAt(cx, cy); if (h) selectFace(h.face, h.region); }
    /** panel `region` of `face` selected on its page (the page brought to the front) - one undo step */
    function selectFace(face, region) {
      const bx = S.boxNet; if (!bx) return false;
      const i = pageIdx(face); if (i < 0) { say("📦 the " + FACE_WORD[face] + "'s page is gone"); return false; }
      const pp = pagesOf(); if (pp.cur !== i) E.pages.go(i);
      const c = newCanvas(S.w, S.h), g = ctx(c); g.fillStyle = "#fff"; g.beginPath();
      regionTris(bx.net, region).forEach((t) => t.forEach((p, k) => { const q = toPx(p, face, bx.pg, bx.kx, bx.ky); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }) || g.closePath());
      g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
      const d = g.getImageData(0, 0, S.w, S.h).data, mask = new Uint8Array(S.w * S.h); let n = 0;
      for (let k = 0; k < mask.length; k++) if (d[k * 4 + 3] > 127) { mask[k] = 255; n++; }
      if (!n) return false;
      E.changeSel(mask, "select a box face");
      const pn = (bx.panels || []).find((q) => q.r === region), nm = pn ? pn.name : "panel " + (region + 1);
      say(`📦 ${nm} selected on the ${face === bx.outside ? "Outside" : "Inside"} page (the ${FACE_WORD[face]}) - its ▲ is the way it reads when folded; keep text out of the red 3 mm band`);
      st.lastPick = { face, region, n, name: nm };
      return true;
    }

    /* ---- back onto the solid */
    async function pic(c, name) {
      const blob = await new Promise((ok) => c.toBlob(ok, "image/png")), fd = new FormData(); fd.append("file", blob, String(name).replace(/[^\w.\- ]+/g, "_"));
      const r = await fetch("/api/passets?scope=project", { method: "POST", body: fd }), j = await r.json(); if (!r.ok || !j.name) throw new Error(j.error || "the picture was not saved"); return "/passets/images/" + j.name;
    }
    async function send() {
      const bx = S.boxNet; if (!bx) { say("📦 this picture is not a box from the Sketcher"); return null; }
      if (!PP() || !PP().applyFaces) { say("📦 the Sketcher is not here to take the box (its extension)"); return null; }
      if (E.endText) E.endText();
      try {
        return await busy("📤 Putting the artwork on the box", async () => {
          const out = {}, ids = bx.pageIds, flats = {};
          await E.pages.eachPage((pg) => { const f = pg && pg.id === ids.top ? "top" : pg && pg.id === ids.under ? "under" : null; if (f) { const c = E.flatten(), o = newCanvas(c.width, c.height); ctx(o).drawImage(c, 0, 0); flats[f] = o; } });
          for (const f of ["top", "under"]) if (flats[f]) out[f] = await pic(flats[f], bx.name + " " + (f === bx.outside ? "outside" : "inside") + ".png");
          const ok = PP().applyFaces(bx.sid, { top: out.top || "", under: out.under || "", bleed: bx.bleed });
          say(ok ? `📤 the outside and inside artwork are on ${bx.name} - the 📦 mockup and its 🖨 print use them (one step - ↶ in the Sketcher takes it back)` : "📤 " + bx.name + " is gone from the Sketcher (undone or deleted)");
          return ok ? bx.name : null;
        });
      } catch (e) { say("📤 " + (e.message || e)); return null; }
    }

    E.boxSave = send;
    const prevAfter = E.afterRender; E.afterRender = function () { if (prevAfter) try { prevAfter.apply(this, arguments); } catch (e) { /* theirs */ } live(); };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("view.boxpreview", "📦 Box preview (split view)", "", () => (st.pane ? closePane() : openPane()), { checked: () => !!st.pane, enabled: () => !!S.boxNet }, ["View", "view.compare"]);
    E.boxView = { design, openPane, closePane, selectFace, hitAt, send, refreshAll, state: st, faceOfPage: curFace, panels: () => (S.boxNet && S.boxNet.panels) || [] };
  }

  const PCBoxView = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCBoxView;
  else root.PCBoxView = PCBoxView;
})(typeof window !== "undefined" ? window : globalThis);
