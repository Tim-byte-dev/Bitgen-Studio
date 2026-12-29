/* bitGen Studio — ext/pushpulldock/ppscale.js (3.558.0): SCALE 1 : n ON THE SKETCHER'S BAR (window.PPScale / require()).
 *
 * Tim (27 Dec): "add a scale 1:(input n) input on the top menubar of sketcher so user can make scale models or rc models from the airframe".
 *   Scale 1 : [n]   the drawing stays in real size; what is made from it for a printer - .stl, .3mf, 🖨 in pieces, ✂ a panel - comes out n times smaller.
 *                   Kept with the model (its view). The finished size stands beside it. The .glb / .obj for Blender, Unreal and the timeline stay real size.
 *   🖨              the scale model: how big, what gets too thin to print, cut into pieces that fit the printer (ppsplit.js) with holes for pins of
 *                   filament, saved as one .3mf (each piece its own object) or an .stl each
 * Pure (Node: scripts/test-scale558.js): parse, word, tag, apply, fewer, thinOnes. */
(function (root) {
  "use strict";
  const SP = () => root.PPSplit || (typeof require === "function" ? require("./ppsplit.js") : null);
  const st = { n: 1 };
  /** "72", "1:72", "1/72", "1 : 72" -> 72; "2:1" -> 0.5; anything else = null */
  function parse(t) { const m = /^\s*(?:(\d+(?:[.,]\d+)?)\s*[:/]\s*)?(\d+(?:[.,]\d+)?)\s*$/.exec(String(t)); if (!m) return null; const a = m[1] == null ? 1 : +m[1].replace(",", "."), b = +m[2].replace(",", "."), n = b / a; return a > 0 && n >= 0.01 && n <= 100000 ? +n.toFixed(4) : null; }
  const word = (n) => (n >= 1 ? "1:" + +n.toFixed(3) : +(1 / n).toFixed(3) + ":1"), tag = (n) => (n === 1 ? "" : "_" + word(n).replace(":", "-"));
  const apply = (list, n) => (n === 1 ? list : list.map((g) => Object.assign({}, g, { pos: Array.from(g.pos, (x) => x / n) })));
  const mm = (x) => (x >= 1000 ? Math.round(x) : x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100), sizeText = (s) => s.map(mm).join(" × ") + " mm";
  const count = (s, bed) => s.reduce((c, x, i) => c * Math.max(1, Math.ceil(x / bed[i] - 1e-6)), 1);
  /** a scale a little smaller (12 % at most) that takes fewer pieces -> {n, pieces} | null */
  function fewer(size, n, bed) { const c = count(size, bed); if (c < 2) return null; const up = n >= 20 ? 1 : n >= 5 ? 0.5 : 0.1; let best = null; for (let m = Math.floor(n / up) * up + up; m <= n * 1.12 + 1e-9; m += up) { const k = count(size.map((x) => x * n / m), bed); if (k < c && (!best || k < best.pieces)) best = { n: +m.toFixed(2), pieces: k }; } return best; }
  /** the parts (by name) thinner than `lim` mm as made -> [{name, t, n}] thinnest first; bodies = ppsplit's, already in made size */
  function thinOnes(bodies, lim) { const by = new Map(); bodies.forEach((b) => { const t = SP().thick(b); if (t >= lim) return; const o = by.get(b.name) || { name: b.name, t, n: 0 }; o.t = Math.min(o.t, t); o.n++; by.set(b.name, o); }); return [...by.values()].sort((a, b) => a.t - b.t); }
  /** 3.569.0: the solids that are a surface to look at and no body to print (sheet: true - the A310's cockpit trims) -> their groups */
  const sheets = (M) => new Set((M.solids || []).filter((s) => s.sheet).map((s) => s.gid));
  const pure = { sheets, parse, word, tag, apply, fewer, thinOnes, sizeText, count };

  /* ================================ the page ================================ */
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const $ = (id) => doc.getElementById(id), P = () => root.H3PushPull, say = (t) => { try { P().msg(t); } catch (e) { /* fine */ } }, el = (h) => { const d = doc.createElement("div"); d.innerHTML = h; return d.firstElementChild; };
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(root.localStorage.getItem(k) || "null"); root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } return v; };
  /** the model's triangles by solid / group (what is hidden stays out), the building and the aircraft too -> ppsplit's items */
  function items(only) {
    const S = P().state, M = S.M, V = S.V, out = new Map(); if (!M || !V) return []; const name = new Map((M.g || []).map((g) => [g.id, g.name])), hid = root.PPGeo.hiddenGroups(M), col = new Map(); (M.solids || []).forEach((s) => { name.set(s.gid, s.name); col.set(s.gid, s.col); });
    const sh = sheets(M); M.f.forEach((F) => { if (F.hid || sh.has(F.grp) || root.PPGeo.isHidden(M, F, hid)) return; const k = F.grp == null ? 0 : F.grp; if (!out.has(k)) out.set(k, { name: name.get(k) || (k ? "group " + k : "loose faces"), gid: k, col: col.get(k) || F.mat || null, tris: [] }); const t = V.tri(F), o = out.get(k); for (const q of t) o.tris.push(q); });
    const L = [...out.values()].concat(root.PPInst ? root.PPInst.items(sh) : []); if (only === "model") return L;
    (S.A ? S.A.exportMeshes() : []).map((g) => ["building", g]).concat((root.PPAeroDock ? root.PPAeroDock.exportMeshes() : []).map((g) => ["aircraft", g])).forEach(([nm, g]) => { const t = [], p = (i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]; for (let i = 0; i < g.idx.length; i += 3) t.push([p(g.idx[i]), p(g.idx[i + 1]), p(g.idx[i + 2])]); L.push({ name: g.name || nm, gid: nm, col: g.color, tris: t }); });
    return L;
  }
  function realBox() { let b = null; items().forEach((it) => it.tris.forEach((t) => t.forEach((p) => { if (!b) b = { min: p.slice(), max: p.slice() }; for (let i = 0; i < 3; i++) { if (p[i] < b.min[i]) b.min[i] = p[i]; if (p[i] > b.max[i]) b.max[i] = p[i]; } }))); return b; }
  /** the finished size (mm) or null */
  const size = () => { const b = realBox(); return b ? [0, 1, 2].map((i) => (b.max[i] - b.min[i]) * 1000 / st.n) : null; };
  let timer = null;
  function paint() {
    const i = $("ppScaleN"), o = $("ppScaleOut"); if (!i || !o) return; if (doc.activeElement !== i) i.value = String(+st.n.toFixed(3)); $("ppScaleL").classList.toggle("on", st.n !== 1);
    if (st.n === 1 || !P() || !P().state.V) { o.textContent = ""; return; } const s = size(); o.textContent = s ? sizeText(s) : ""; o.title = "The finished size at " + word(st.n) + " (left - right × front - back × height)";
  }
  const soon = () => { if (st.n === 1) return; clearTimeout(timer); timer = setTimeout(paint, 500); };
  function set(n, quiet) { if (!(n > 0)) return; const ch = n !== st.n; st.n = n; paint(); if (ch && !quiet && P().touched) P().touched(); if (!quiet) { const s = n === 1 ? null : size(); say(n === 1 ? "Scale 1:1 - what is made is as big as the drawing" : "Scale " + word(n) + (s ? " - finished " + sizeText(s) : "") + " · the drawing stays in real size; .stl, .3mf, 🖨 and ✂ panels use the scale"); try { if (root.H3TestEvent) root.H3TestEvent("pp_scale", String(n)); } catch (e) { /* fine */ } } }

  /* ---------------- 🖨 the scale model in pieces */
  const DEF = { bed: [320, 320, 320], pin: 2, deep: 6, drop: true, lim: 0.2 };
  const opts = () => { const o = Object.assign({}, DEF, store("pp.print") || {}); if (!Array.isArray(o.bed) || o.bed.length !== 3) o.bed = DEF.bed; return o; };
  function open() {
    const h = P(); if (!h || !h.state.V) return null; const raw = items(); if (!raw.some((x) => x.tris.length)) { say("🖨 the model is empty - draw something first"); return null; }
    const old = $("ppPrintDlg"); if (old) old.remove(); const s = opts(), num = (id, v, mn, mx, sp, w) => '<input id="' + id + '" type="number" min="' + mn + '" max="' + mx + '" step="' + sp + '" value="' + v + '" style="width:' + (w || 62) + 'px">';
    const d = el('<dialog id="ppPrintDlg" class="ppmake"><b>🖨 A scale model to print</b><div class="mrow"><label title="How many times smaller than the drawing">Scale 1 : <input id="ppPrN" type="text" inputmode="decimal" style="width:60px" value="' + +st.n.toFixed(3) + '"></label>' + [12, 24, 32, 48, 72, 100, 144, 200].map((n) => '<button type="button" class="ghost" data-n="' + n + '">1:' + n + "</button>").join("")
      + '</div><div class="mrow"><span title="What your printer can make in one go">Printer</span>' + num("ppPrX", s.bed[0], 50, 2000, 5) + " × " + num("ppPrY", s.bed[1], 50, 2000, 5) + " × " + num("ppPrZ", s.bed[2], 50, 2000, 5) + ' mm <label title="Two small round holes in both sides of a cut, where there is room inside: a piece of filament in each and the parts line up. 1.75 mm filament: 2 mm holes">Pin holes ⌀ <select id="ppPrPin"><option value="0">none</option><option value="2">2 mm (1.75 filament)</option><option value="3.1">3.1 mm (2.85 filament, rod)</option><option value="4.2">4.2 mm (4 mm dowel)</option></select></label></div>'
      + '<div class="mrow"><label><input id="ppPrDrop" type="checkbox"' + (s.drop ? " checked" : "") + "> Leave out what is thinner than</label>" + num("ppPrLim", s.lim, 0.05, 2, 0.05) + ' mm</div><canvas id="ppPrCv" width="760" height="300"></canvas><div id="ppPrInfo" class="minfo"></div><div class="mrow mend"><button type="button" class="ghost" id="ppPrNo">Close</button><button type="button" id="ppPrStl" title="Every piece its own .stl (in a .zip when there are several)">⤓ .stl</button><button type="button" id="ppPr3mf" title="One file, every piece its own object, the colours in it">⤓ .3mf</button></div></dialog>');
    doc.body.appendChild(d); $("ppPrPin").value = String(s.pin); if ($("ppPrPin").selectedIndex < 0) $("ppPrPin").value = "2";
    const B1 = SP().bodies(raw, 1000), box = SP().boxOf(B1), sz = [0, 1, 2].map((i) => box.max[i] - box.min[i]), T1 = B1.map((b) => SP().thick(b));
    const read = () => { const n = parse($("ppPrN").value) || st.n, v = (id, a) => { const x = parseFloat($(id).value); return x > 0 ? x : a; }; return { n, bed: [v("ppPrX", 320), v("ppPrY", 320), v("ppPrZ", 320)], pin: +$("ppPrPin").value || 0, deep: DEF.deep, drop: $("ppPrDrop").checked, lim: v("ppPrLim", 0.2) }; };
    function paintDlg() {
      const o = read(), S1 = sz.map((x) => x / o.n), c = $("ppPrCv"), g = c.getContext("2d"), th = new Map(); store("pp.print", { bed: o.bed, pin: o.pin, drop: o.drop, lim: o.lim });
      B1.forEach((b, i) => { const t = T1[i] / o.n; if (t < 0.4) { const q = th.get(b.name) || { t, n: 0 }; q.t = Math.min(q.t, t); q.n++; th.set(b.name, q); } });
      g.fillStyle = getComputedStyle(d).backgroundColor; g.fillRect(0, 0, c.width, c.height); const k = Math.min(300 / sz[0], 340 / sz[0], 252 / Math.max(sz[1], 1), 9e9), k2 = Math.min(400 / Math.max(sz[1], sz[0]), 252 / Math.max(sz[2], 1)), side = sz[1] >= sz[0] ? 1 : 0;
      const view = (a, b, kk, x0, title, fa, fb) => { const w = sz[a] * kk, hh = sz[b] * kk; g.save(); g.translate(x0, 24 + (252 - hh) / 2); g.fillStyle = "#8d97a0"; g.beginPath(); let bt = 0; B1.forEach((q) => q.t.forEach((t) => { if (++bt % 150 === 0) { g.fill("nonzero"); g.beginPath(); } const p = t.map((i) => q.v[i]); if ((p[1][a] - p[0][a]) * (p[2][b] - p[0][b]) - (p[1][b] - p[0][b]) * (p[2][a] - p[0][a]) < 0) p.reverse(); g.moveTo((p[0][a] - box.min[a]) * kk, hh - (p[0][b] - box.min[b]) * kk); g.lineTo((p[1][a] - box.min[a]) * kk, hh - (p[1][b] - box.min[b]) * kk); g.lineTo((p[2][a] - box.min[a]) * kk, hh - (p[2][b] - box.min[b]) * kk); g.closePath(); })); g.fill("nonzero");
        g.strokeStyle = "#f59e2c"; g.lineWidth = 1.5; g.setLineDash([6, 4]); SP().places(0, S1[a], o.bed[a]).forEach((x) => { const X = x * o.n * kk; g.beginPath(); g.moveTo(X, -8); g.lineTo(X, hh + 8); g.stroke(); }); SP().places(0, S1[b], o.bed[b]).forEach((y) => { const Y = hh - y * o.n * kk; g.beginPath(); g.moveTo(-8, Y); g.lineTo(w + 8, Y); g.stroke(); }); g.setLineDash([]); g.restore();
        g.fillStyle = "#9a917f"; g.font = "12px sans-serif"; g.fillText(title + " - " + mm(S1[a]) + " × " + mm(S1[b]) + " mm", x0, 14); return w; };
      const w1 = view(0, 1, k, 14, "From above"); view(side, 2, Math.min(k2, (c.width - w1 - 60) / sz[side]), w1 + 44, "From the side");
      const pcs = count(S1, o.bed), few = fewer(S1, o.n, o.bed), thin = [...th].sort((a, b) => a[1].t - b[1].t), gone = o.drop ? thin.filter((x) => x[1].t < o.lim).length : 0;
      $("ppPrInfo").innerHTML = ""; const add = (t, cls) => { const p = doc.createElement("div"); p.textContent = t; if (cls) p.className = cls; $("ppPrInfo").appendChild(p); };
      add("At " + word(o.n) + ": " + sizeText(S1) + " · " + (pcs === 1 ? "fits your printer in one piece" : "up to " + pcs + " pieces (the dashed lines)") + (few ? " · at 1:" + few.n + " it takes " + (few.pieces === 1 ? "one piece" : few.pieces) + (few.pieces === 1 ? "" : " pieces") : ""));
      if (thin.length) add("⚠ Thin at this scale (a 0.4 mm nozzle prints about 0.4 mm): " + thin.slice(0, 6).map(([n, q]) => n + " " + q.t.toFixed(2)).join(", ") + (thin.length > 6 ? " and " + (thin.length - 6) + " more" : "") + (gone ? " · " + gone + " left out" : ""), "mwarn");
      add("To print a hollow skin 1.2 mm thick at this scale: ▢ Shell the body in the drawing, wall " + Math.round(1.2 * o.n) + " mm.");
      return o;
    }
    d.querySelectorAll("[data-n]").forEach((b) => { b.onclick = () => { $("ppPrN").value = b.dataset.n; paintDlg(); }; }); d.addEventListener("input", (e) => { if (e.target.id !== "ppPrN" || parse(e.target.value)) paintDlg(); }); d.addEventListener("keydown", (e) => e.stopPropagation());
    const make = (fmt) => { const o = paintDlg(); set(o.n); const work = () => new Promise((ok) => setTimeout(ok, 40)).then(() => build(raw, o, fmt)); (root.H3Busy && root.H3Busy.heavy ? root.H3Busy.heavy("Cutting the model into pieces", work) : work()).then((r) => { if (r) { d.close(); d.remove(); } }).catch((e) => say("🖨 " + (e.message || e))); };
    $("ppPr3mf").onclick = () => make("3mf"); $("ppPrStl").onclick = () => make("stl"); $("ppPrNo").onclick = () => { const n = parse($("ppPrN").value); if (n) set(n); d.close(); d.remove(); };
    paintDlg(); d.showModal(); return d;
  }
  function build(raw, o, fmt) {
    let L = SP().bodies(raw, 1000 / o.n); const all = L.length; if (o.drop) L = L.filter((b) => SP().thick(b) >= o.lim); if (!L.length) throw new Error("everything is thinner than " + o.lim + " mm at " + word(o.n) + " - a bigger model, or untick that");
    const r = SP().split(L, { bed: o.bed, pin: o.pin, deep: o.deep }), nm = P().nameNow() + tag(o.n), N = r.pieces.length, safe = nm.replace(/[^\p{L}\p{N} ._-]+/gu, "_"), open1 = L.filter((b) => b.open).length;
    const obs = r.pieces.map((p, i) => { const by = new Map(), m = p.box.min; p.parts.forEach((x) => { const c = x.col && root.PPFurn && root.PPFurn.hex ? root.PPFurn.hex(x.col) : x.col || "#d8d2c4"; if (!by.has(c)) by.set(c, []); by.get(c).push(x); });
      const parts = [...by].map(([c, X]) => { const v = [], t = []; X.forEach((x) => { const b = v.length; x.v.forEach((q) => v.push([q[0] - m[0], q[1] - m[1], q[2] - m[2]])); x.t.forEach((q) => t.push([q[0] + b, q[1] + b, q[2] + b])); }); return { name: X.length === 1 ? X[0].name : "colour " + c, color: c, v, t }; });
      const row = Math.ceil(Math.sqrt(N)); return { name: P().nameNow() + (N > 1 ? " " + (i + 1) + " of " + N : ""), parts, move: [(i % row) * (o.bed[0] + 40), -Math.floor(i / row) * (o.bed[1] + 40), 0] }; });
    if (fmt === "3mf") P().download(safe + ".3mf", SP().threemf(obs, nm), "model/3mf");
    else if (N === 1) P().download(safe + ".stl", SP().stl(obs[0].parts, nm), "model/stl");
    else { const f = {}; obs.forEach((x, i) => { f[safe + "_" + String(i + 1).padStart(String(N).length, "0") + "_of_" + N + ".stl"] = SP().stl(x.parts, x.name); }); P().download(safe + "_pieces.zip", root.PPOut.zipStore(f), "application/zip"); }
    PS.last = { pieces: N, pins: r.pins, bad: r.bad, left: all - L.length, open: open1, fmt, objects: obs };
    say("🖨 " + nm + " - " + sizeText([0, 1, 2].map((i) => r.box.max[i] - r.box.min[i])) + ", " + (N === 1 ? "one piece" : N + " pieces") + (r.pins ? ", " + r.pins + " pin holes a side" : "") + (all - L.length ? " · " + (all - L.length) + " parts thinner than " + o.lim + " mm left out" : "") + (open1 || r.bad ? " · ⚠ " + (open1 || r.bad) + " parts are not closed bodies - let the slicer repair them" : ""));
    try { if (root.H3TestEvent) root.H3TestEvent("pp_print", N + " " + fmt); } catch (e) { /* fine */ } return PS.last;
  }
  const PS = Object.assign({}, pure, { items, size, set, paint, soon, open, build, n: () => st.n, state: () => ({ n: st.n }), restore: (o) => { set(o && o.n > 0 ? +o.n : 1, true); setTimeout(paint, 300); }, last: null });
  const i = $("ppScaleN"); if (i) { const go = () => { const n = parse(i.value); if (n) set(n); else { i.value = String(+st.n.toFixed(3)); say("Scale: a number - 72 is 1:72"); } }; i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); i.blur(); if (P().state.V) P().state.V.canvas.focus({ preventScroll: true }); } if (e.key === "Escape") { i.value = String(+st.n.toFixed(3)); i.blur(); } }); i.addEventListener("change", go); i.addEventListener("focus", () => i.select()); }
  const b = $("ppScaleGo"); if (b) b.onclick = () => (P() && P().guard ? P().guard("🖨", open) : open());
  root.PPScale = PS;
})(typeof window !== "undefined" ? window : globalThis);
