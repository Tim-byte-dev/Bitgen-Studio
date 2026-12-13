/* bitGen Studio — ext/pushpulldock/ppsheet.js (3.325.0): ▤ SHEET METAL in the Sketcher (window.PPSheet / require()) - FUSION-GAP 12.
 *
 *   A solid becomes sheet metal from its solid panel (▤ Sheet metal ▸ Make it sheet metal): its RULES (body.sheet = {t thickness, r bend
 *   radius, k K-factor}, mm) are kept on the body and its first ⬆ Extrude (the BASE FACE: a drawn face pushed up) takes the thickness -
 *   change the thickness and the base follows. Then ◇ Pick ▸ Faces, click the sheet's thin side(s), ⌐ Flange: a bend (inner radius =
 *   the rule unless set, outer = r + t) by Angle° up or down, then a straight wall of Length - static/body3d.js "flange", built by
 *   OpenCascade (static/body3docc.js flangeOn). A flange on a flange's end works the same. The K-factor is kept for the flat pattern
 *   (FUSION-GAP 13: the unfold).
 *   DEF  rulesOf(so)  canBe(so) -> "" | why not  baseOf(so) -> the base extrude  label(f, fmt)  defaults(so, picks)
 *   panelRow(box, so, {now, fmt, lenVal})  fields(T, ctx)  start(so, picks)
 * Pure (Node: scripts/test-pp332500.js): DEF, rulesOf, canBe, baseOf, label, defaults.
 * 3.355.0 (Tim's answers: a gauge table - yes; a flange's Length = the wall only or the outside height - "right click context menu for
 *   both or a dropdown in it's property panel offering the choice"; seam lines = a slit, a glue / join line or a score - "each type will
 *   be a different color"): GAUGES (sheet steel, galvanised, stainless, aluminium - the published standard gauge thicknesses, mm), the
 *   sheet's Thickness by mm or a gauge (body.sheet.gauge "system:number" sets t), Flange length = the wall only | the outside height
 *   (body.sheet.len; a flange may set its own: f.lenRef - static/body3d.js wallOf), ✂ / 🧴 / ┄ seams (a drawn line's Use "seam",
 *   f.seam slit | glue | score, f.kerf) - each as a dropdown in its panel AND on a right-click there.
 *   Pure: GAUGES, gaugeList(sys), gaugeMm(code), gaugeOf(sheet), lenWord(v), SEAMKINDS.
 */
(function (root) {
  "use strict";
  const DEF = { t: 1.5, r: 1.5, k: 0.44 };
  // 3.326.0 (Tim: "this can be used for cardboard too to make boxes" … "and maybe even origami?"): starting rules for a material
  const PRESETS = [["steel", "Sheet steel 1.5 mm", { t: 1.5, r: 1.5, k: 0.44 }], ["alu", "Aluminium 2 mm", { t: 2, r: 2, k: 0.43 }], ["thin", "Thin steel 0.8 mm", { t: 0.8, r: 0.8, k: 0.44 }],
    ["cardboard", "Corrugated cardboard 3 mm", { t: 3, r: 1, k: 0.5 }], ["card", "Card 0.5 mm", { t: 0.5, r: 0.25, k: 0.5 }], ["paper", "Paper (origami) 0.2 mm", { t: 0.2, r: 0.1, k: 0.5 }]];
  const num = (v, d) => { const x = +v; return Number.isFinite(x) ? x : d; };
  // 3.355.0: GAUGE TABLES - the published standard thicknesses (mm) for each gauge number: sheet steel (Manufacturers' Standard Gauge),
  // galvanised steel, stainless steel and aluminium (Brown & Sharpe). Standards, not anyone's catalogue - check a supplier's own sheet.
  const GAUGES = {
    steel: { name: "Sheet steel", g: { 3: 6.073, 4: 5.695, 5: 5.314, 6: 4.935, 7: 4.554, 8: 4.176, 9: 3.797, 10: 3.416, 11: 3.038, 12: 2.657, 13: 2.278, 14: 1.897, 15: 1.709, 16: 1.519, 17: 1.367, 18: 1.214, 19: 1.062, 20: 0.912, 21: 0.836, 22: 0.759, 23: 0.683, 24: 0.607, 25: 0.531, 26: 0.455, 27: 0.417, 28: 0.378, 29: 0.343, 30: 0.305 } },
    galv: { name: "Galvanised steel", g: { 8: 4.270, 9: 3.891, 10: 3.510, 11: 3.132, 12: 2.753, 13: 2.372, 14: 1.994, 15: 1.803, 16: 1.613, 17: 1.461, 18: 1.311, 19: 1.158, 20: 1.006, 21: 0.930, 22: 0.853, 23: 0.777, 24: 0.701, 25: 0.627, 26: 0.551, 27: 0.513, 28: 0.475, 29: 0.437, 30: 0.399 } },
    stainless: { name: "Stainless steel", g: { 8: 4.191, 10: 3.571, 11: 3.175, 12: 2.778, 14: 1.984, 16: 1.588, 18: 1.270, 20: 0.953, 22: 0.794, 24: 0.635, 26: 0.476, 28: 0.397, 30: 0.318 } },
    alu: { name: "Aluminium", g: { 8: 3.264, 9: 2.906, 10: 2.588, 11: 2.305, 12: 2.053, 13: 1.828, 14: 1.628, 15: 1.450, 16: 1.291, 17: 1.150, 18: 1.024, 19: 0.912, 20: 0.812, 21: 0.723, 22: 0.644, 23: 0.573, 24: 0.511, 25: 0.455, 26: 0.405, 27: 0.361, 28: 0.321, 29: 0.286, 30: 0.255 } } };
  /** a system's gauges, thickest first: [[code "sys:n", label "18 ga - 1.214 mm", mm]] */
  const gaugeList = (sys) => { const G = GAUGES[sys]; return G ? Object.keys(G.g).map(Number).sort((a, b) => a - b).map((n) => [sys + ":" + n, n + " ga - " + G.g[n] + " mm", G.g[n]]) : []; };
  /** "steel:18" -> 1.214 | null */
  const gaugeMm = (code) => { const m = /^(\w+):(\d+)$/.exec(String(code || "")); const G = m && GAUGES[m[1]]; return G && G.g[m[2]] != null ? G.g[m[2]] : null; };
  /** the sheet's gauge when it still matches its thickness: {sys, n, code, name} | null */
  const gaugeOf = (sh) => { const c = sh && sh.gauge, mm = gaugeMm(c); if (mm == null || Math.abs(mm - num(sh.t, -1)) > 1e-6) return null; const [sys, n] = String(c).split(":"); return { sys, n: +n, code: c, name: GAUGES[sys].name }; };
  /** what a flange's Length measures, in words */
  const lenWord = (v) => (v === "outside" ? "the outside height" : "the wall only");
  const SEAMKINDS = [["slit", "✂ Slit - cut, opens when folded", "#9b30d9"], ["glue", "🧴 Glue / join - a tab or edge joined here", "#2e9e44"], ["score", "┄ Score - marked, not folded", "#e07a10"]];
  /** the solid's rules (mm) | null */
  function rulesOf(so) {
    const s = so && so.body && so.body.sheet; if (!s) return null;
    const t = num(s.t, 0), r = s.r == null || s.r === "" ? t : num(s.r, 0), k = s.k == null || s.k === "" ? DEF.k : num(s.k, -1);
    return t > 0 && r > 0 && k >= 0 && k <= 1 ? { t, r, k } : null;
  }
  /** the base face: the first feature, a one-way ⬆ Extrude */
  const baseOf = (so) => { const f = so && so.body && so.body.features && so.body.features[0]; return f && f.type === "extrude" && (f.dir || "one") === "one" ? f : null; };
  /** "" when it can be sheet metal, else why not */
  function canBe(so) {
    if (!so || !so.body) return "no solid";
    if (!baseOf(so)) return "sheet metal starts from a flat face pushed up by ⬆ Extrude (one side) - this solid starts otherwise";
    return "";
  }
  /** the first rules for a solid: its base's thickness when it is thin (≤ 6 mm), else 1.5 mm; the radius = the thickness */
  function firstRules(so) { const b = baseOf(so), d = b ? Math.abs(num(b.dist, 0)) : 0, t = d > 0 && d <= 6 ? d : DEF.t; return { t, r: t, k: DEF.k }; }
  /** a new flange's values */
  function defaults(so, picks) { return { refs: (picks || []).map((x) => ({ p: x.ref.p.slice(), n: x.ref.n.slice() })), length: "20", angle: "90", radius: "", side: "up" }; }
  /** 3.367.0: a flange's extent in words - "" (the whole side) | " · partial (5 / 10 mm from the ends, round reliefs)" */
  function extentWord(f, fmt) {
    if (f.extent !== "partial") return "";
    const F = fmt || ((x) => x + " mm"), rel = f.relief === "none" ? "no reliefs" : (f.relief === "round" ? "round" : "rectangular") + " reliefs";
    return " · partial (" + F(f.off1 || "0") + " / " + F(f.off2 || "0") + " from the ends, " + rel + ")";
  }
  const HEMS = [["", "⌐ a flange (its angle)"], ["flat", "↩ hem - flat (folded back, a gap of half the thickness)"], ["open", "↩ hem - open (folded back, a gap of the thickness)"]];
  function label(f, fmt) {
    const F = fmt || ((x) => x + " mm"), n = (f.refs || []).length;
    if (f.hem === "flat" || f.hem === "open") return "↩ " + f.name + " - a " + f.hem + " hem " + F(f.length) + " " + (f.side === "down" ? "down" : "up") + extentWord(f, fmt) + (n > 1 ? " (" + n + " sides)" : "");   // 3.367.0
    if (+f.taper > 0) return "🧴 " + f.name + " - a glue tab " + F(f.length) + ", ends " + f.taper + "°, at " + f.angle + "° " + (f.side === "down" ? "down" : "up") + (n > 1 ? " (" + n + " sides)" : "");   // 3.356.0
    return "⌐ " + f.name + " - " + F(f.length) + " at " + f.angle + "° " + (f.side === "down" ? "down" : "up") + (String(f.radius || "").trim() ? ", r " + F(f.radius) : "") + extentWord(f, fmt) + (n > 1 ? " (" + n + " sides)" : "");
  }
  /** 3.326.0: a fold's timeline words - "⌐ Fold 1 - 90° up (valley)" */
  const foldLabel = (f, fmt) => "⌐ " + f.name + " - " + (f.angle || "90") + "° " + (f.side === "down" ? "down (mountain)" : "up (valley)") + (String(f.radius || "").trim() ? ", r " + (fmt ? fmt(f.radius) : f.radius + " mm") : "") + (f.flip ? ", the other side" : "");
  /** 3.355.0: a seam's timeline words - "✂ Slit (Fold 1) - 0.3 mm wide" / "🧴 Glue line (Seam 2)" / "┄ Score (Seam 2)" */
  const seamLabel = (f, fmt) => (f.seam === "slit" ? "✂ Slit" : f.seam === "glue" ? "🧴 Glue / join line" : "┄ Score line") + " (" + f.name + ")" + (f.seam === "slit" ? " - " + (fmt ? fmt(f.kerf || "0.3") : (f.kerf || "0.3") + " mm") + " wide" : "");
  const pure = { extentWord, HEMS, seamLabel, foldLabel, PRESETS, DEF, rulesOf, baseOf, canBe, firstRules, defaults, label, GAUGES, gaugeList, gaugeMm, gaugeOf, lenWord, SEAMKINDS };

  /* ---------------- the page */
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const S = () => root.PPSolid, say = (t) => { try { if (root.H3PushPull && root.H3PushPull.msg) root.H3PushPull.msg(t); } catch (e) { /* fine */ } };
  const el = (t, cls, txt) => { const e = doc.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  /** the solid panel's ▤ Sheet metal row */
  function panelRow(box, so, o) {
    const R = rulesOf(so), wrap = el("div", "sr ppsheetrow"); wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center";
    wrap.appendChild(el("span", "", "▤ Sheet metal"));
    if (!R) {
      const why = canBe(so), b = el("button", "ghost", "Make it sheet metal"); b.type = "button"; b.id = "ppSheetMake"; b.disabled = !!why;
      b.title = why || "Its first ⬆ Extrude becomes the sheet (" + firstRules(so).t + " mm thick, bend radius the same, K-factor 0.44 - change them after); then ◇ Pick ▸ Faces, click a thin side, ⌐ Flange";
      b.onclick = () => { const r0 = firstRules(so); o.now(so.id, (x) => { x.body.sheet = r0; const f = baseOf(x); if (f) f.dist = String(r0.t); }, "sheet metal", true); say("▤ " + so.name + " is sheet metal now - " + r0.t + " mm; ◇ Pick ▸ Faces, click a thin side (its edge), then ⌐ Flange"); };
      wrap.appendChild(b);
    } else {
      const inp = (k, lab, title, min, max) => {
        const i = el("input"); i.type = "number"; i.step = k === "k" ? "0.01" : "0.1"; i.min = String(min); if (max != null) i.max = String(max); i.value = String(R[k]); i.dataset.sheet = k; i.dataset.ownkeys = "1"; i.style.width = "62px"; i.title = title;
        i.onchange = () => { const v = +i.value; if (!(v > min - 1e-9) || (max != null && v > max) || (k !== "k" && !(v > 0))) { i.value = String(R[k]); return; }
          o.now(so.id, (x) => { x.body.sheet = Object.assign({}, x.body.sheet, rulesOf(x) || R, { [k]: v }); if (k === "t") { delete x.body.sheet.gauge; const f = baseOf(x); if (f) f.dist = String(v); } }, "sheet " + lab.toLowerCase(), true); };   // 3.355.0: its other settings kept (Flange length); a typed thickness leaves the gauge
        const l = el("label", "", lab + " "); l.appendChild(i); l.title = title; wrap.appendChild(l);
      };
      const ps = el("select"); ps.dataset.ownkeys = "1"; ps.id = "ppSheetPreset"; ps.title = "Start from a material's usual thickness / bend radius / K-factor (cardboard and paper fold tight)";   // 3.326.0
      const o0 = el("option", "", "Material…"); o0.value = ""; ps.appendChild(o0); PRESETS.forEach(([k, t]) => { const op = el("option", "", t); op.value = k; ps.appendChild(op); });
      ps.onchange = () => { const P = PRESETS.find((x) => x[0] === ps.value); if (!P) return; o.now(so.id, (x) => { const keep = x.body.sheet && x.body.sheet.len ? { len: x.body.sheet.len } : {}; x.body.sheet = Object.assign(keep, P[2]); const f = baseOf(x); if (f) f.dist = String(P[2].t); }, "sheet: " + P[1], true); };   // 3.355.0: Flange length kept
      wrap.appendChild(ps);
      inp("t", "Thickness", "The sheet's thickness (mm) - its base follows; every flange's bend is this thick (typing one leaves the gauge)", 0.01);
      // 3.355.0: thickness by a GAUGE (a system, then its number) - and what a flange's Length measures; both on a right-click here too
      const sh = so.body.sheet || {}, gz = gaugeOf(sh);
      const gs = el("select"); gs.dataset.ownkeys = "1"; gs.id = "ppSheetGaugeSys"; gs.title = "Thickness by: millimetres, or a gauge number of a metal's standard table";
      [["", "mm"]].concat(Object.keys(GAUGES).map((k) => [k, GAUGES[k].name + " gauge"])).forEach(([v, t]) => { const op = el("option", "", t); op.value = v; gs.appendChild(op); });
      gs.value = gz ? gz.sys : "";
      const gn = el("select"); gn.dataset.ownkeys = "1"; gn.id = "ppSheetGauge"; gn.title = "The gauge - its standard thickness (check your supplier's)"; gn.hidden = !gz;
      const fillGn = (sys, pick) => { gn.innerHTML = ""; gaugeList(sys).forEach(([c, t]) => { const op = el("option", "", t); op.value = c; gn.appendChild(op); }); gn.hidden = !sys; if (pick) gn.value = pick; };
      if (gz) fillGn(gz.sys, gz.code);
      const setGauge = (code) => { const mm = gaugeMm(code); if (mm == null) return; o.now(so.id, (x) => { const R0 = rulesOf(x) || R, r = Math.abs(R0.r - R0.t) < 1e-9 ? mm : R0.r; x.body.sheet = Object.assign({}, x.body.sheet, { t: mm, r, gauge: code }); const f = baseOf(x); if (f) f.dist = String(mm); }, "sheet " + code.replace(":", " ") + " gauge", true); say("▤ " + GAUGES[code.split(":")[0]].name + " " + code.split(":")[1] + " gauge = " + mm + " mm thick"); };
      gs.onchange = () => { if (!gs.value) { o.now(so.id, (x) => { const c = Object.assign({}, x.body.sheet); delete c.gauge; x.body.sheet = c; }, "sheet thickness in mm", true); return; } const L = gaugeList(gs.value), near = L.reduce((b, q) => (Math.abs(q[2] - R.t) < Math.abs(b[2] - R.t) ? q : b), L[0]); fillGn(gs.value, near[0]); setGauge(near[0]); };
      gn.onchange = () => setGauge(gn.value);
      const gl = el("label", "", "by "); gl.appendChild(gs); gl.appendChild(gn); wrap.appendChild(gl);
      const ls = el("select"); ls.dataset.ownkeys = "1"; ls.id = "ppSheetLen"; ls.title = "What a ⌐ flange's Length measures: the straight wall after the bend, or the outside height (from the outer virtual sharp - the outside faces' meeting line, as most drawings dimension it); a flange can set its own";
      [["wall", "the wall only"], ["outside", "the outside height"]].forEach(([v, t]) => { const op = el("option", "", t); op.value = v; ls.appendChild(op); });
      ls.value = sh.len === "outside" ? "outside" : "wall";
      const setLen = (v) => o.now(so.id, (x) => { x.body.sheet = Object.assign({}, x.body.sheet, { len: v }); }, "flange length = " + lenWord(v), true);
      ls.onchange = () => setLen(ls.value);
      const ll = el("label", "", "Flange length = "); ll.appendChild(ls); wrap.appendChild(ll);
      wrap.addEventListener("contextmenu", (e) => {
        if (e.target && e.target.tagName === "INPUT") return;              // a number box keeps its own (copy / paste)
        e.preventDefault(); e.stopPropagation();
        const H = root.H3PushPull; if (!H || !H.menu) return;
        const at = { getBoundingClientRect: () => ({ left: e.clientX, bottom: e.clientY, top: e.clientY, right: e.clientX }) };
        const items = [{ head: "Thickness by" }, { label: (gz ? "" : "✓ ") + "Millimetres (type it)", run: () => { if (gz) { gs.value = ""; gs.onchange(); } } }]
          .concat(Object.keys(GAUGES).map((k) => ({ label: (gz && gz.sys === k ? "✓ " : "") + GAUGES[k].name + " gauge…", run: () => { gs.value = k; gs.onchange(); } })))
          .concat([{ head: "A flange's Length measures" }], [["wall", "The wall only (after the bend)"], ["outside", "The outside height (to the outer virtual sharp)"]].map(([v, t]) => ({ label: ((sh.len === "outside" ? "outside" : "wall") === v ? "✓ " : "") + t, run: () => setLen(v) })));
        H.menu(at, items);
      });
      inp("r", "Bend r", "The inside bend radius for flanges that do not set their own (mm)", 0.01);
      inp("k", "K-factor", "Where the neutral line lies in a bend (0 = inside … 0.5 = the middle) - for the flat pattern", 0, 1);
      const fp = el("button", "ghost", "▭ Flat pattern"); fp.type = "button"; fp.id = "ppSheetFlat"; fp.title = "The sheet laid flat at 1:1 - cut lines, bend lines (up / down, angle, radius) - as .dxf / .pdf / .svg (3.327.0)";   // 3.327.0
      fp.onclick = () => { if (root.PPFlat) root.PPFlat.menu(fp, so); }; wrap.appendChild(fp);
      const nb = el("button", "ghost", "📦 Net & mockup"); nb.type = "button"; nb.id = "ppSheetNet"; nb.title = "The flat net with your artwork on it, folded up as a 3D mockup - fold it on the flat net, 🖨 print it on the stock at 1:1 with bleed and crop marks, then cut (3.356.0)";
      nb.onclick = () => { if (root.PPNet) root.PPNet.open(so); }; wrap.appendChild(nb);   // 3.356.0
      const off = el("button", "ghost", "✕"); off.type = "button"; off.title = "Not sheet metal any more (its flanges stop building until it is again)"; off.onclick = () => o.now(so.id, (x) => { delete x.body.sheet; }, "not sheet metal", true); wrap.appendChild(off);
      wrap.appendChild(el("span", "sw", "Fold an edge: ◇ Pick ▸ Faces, its thin side, ⌐ Flange · a seam: ✏ Draw on it, a ╱ line, ✓ Finish = ⌐ Fold along it · cut / perforate: ✏ Draw on it, shapes, ⌧ Cut through (⊞ Pattern repeats a hole)"));
    }
    box.appendChild(wrap);
    return wrap;
  }
  /** 3.326.0: an angle as a number + a slider - the slider folds it live (the preview rebuilds on each step it settles on) */
  function angleRow(c, title) {
    const a = el("input"); a.type = "number"; a.step = "5"; a.min = "1"; a.max = "180"; a.value = c.d.angle; a.dataset.k = "angle"; a.style.width = "58px";
    const sl = el("input"); sl.type = "range"; sl.min = "1"; sl.max = "180"; sl.step = "1"; sl.value = c.d.angle; sl.dataset.ka = "angle"; sl.style.width = "110px";
    let tm = 0; const put = (v) => { clearTimeout(tm); tm = setTimeout(() => c.set("angle", String(v)), 120); };
    a.onchange = () => { const v = +a.value; if (!(v > 0 && v <= 180)) { a.value = c.d.angle; return; } sl.value = String(v); c.set("angle", String(v)); };
    sl.oninput = () => { a.value = sl.value; put(+sl.value); };
    const w = el("span", ""); w.style.cssText = "display:inline-flex;gap:6px;align-items:center"; w.appendChild(a); w.appendChild(sl);
    c.row("Angle (°)", w, title);
  }
  /** ⌐ a fold along a drawn line: the surface sketch's fields when its Use is ⌐ (ppsurf fields) */
  function foldFields(c) {
    const R = rulesOf(c.so) || DEF;
    angleRow(c, "how far it folds - drag the slider to fold it live; 90 = square, 180 = folded flat back");
    const r = el("input"); r.type = "text"; r.value = c.d.radius || ""; r.placeholder = "rule (" + R.r + " mm)"; r.dataset.k = "radius";
    r.onchange = () => { const v = r.value.trim(); if (v === "") { c.set("radius", ""); return; } const x = parseFloat(v); if (!(x > 0)) { r.value = c.d.radius || ""; return; } c.set("radius", String(x)); };
    c.row("Bend radius", r, "the inside bend radius (mm) - blank = the sheet's rule");
    c.selIn("Fold", "side", [["up", "Up (valley - toward you)"], ["down", "Down (mountain - away)"]], "which way the moving side folds: up out of the face the line is on, or down behind it");
    const fl = el("input"); fl.type = "checkbox"; fl.checked = !!c.d.flip; fl.dataset.k = "flip"; fl.onchange = () => c.set("flip", fl.checked);
    c.row("The other side moves", fl, "which side of the line folds - the other one stays put");
    c.b.appendChild(el("div", "sw", "the flat strip it bends uses up angle × (r + K·t) - centred on the line · the sheet " + R.t + " mm"));
  }
  /** 3.355.0: ✂ / 🧴 / ┄ a seam along a drawn line - its kind (a dropdown + a colour chip, and on a right-click), a slit's width */
  function seamFields(c) {
    if (!SEAMKINDS.some((k) => k[0] === c.d.seam)) c.d.seam = "score";       // a line just turned into a seam: ┄ score, a 0.3 mm slit width ready
    if (c.d.kerf == null || c.d.kerf === "") c.d.kerf = "0.3";
    const kind = SEAMKINDS.find((k) => k[0] === c.d.seam) || SEAMKINDS[2];
    const sel = c.selIn("Seam", "seam", SEAMKINDS.map(([v, t]) => [v, t]), "slit = cut right through (it opens when the sheet is folded); glue / join = where a tab or an edge is joined after folding; score = marked, not folded - each in its own colour on the model and the flat pattern");
    if (sel && sel.parentElement) {
      const chip = el("span", ""); chip.style.cssText = "display:inline-block;width:22px;height:4px;border-radius:2px;margin-left:6px;vertical-align:middle;background:" + kind[2]; chip.dataset.seamcol = kind[0]; sel.parentElement.appendChild(chip);
      sel.parentElement.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); const H = root.H3PushPull; if (!H || !H.menu) return;
        const at = { getBoundingClientRect: () => ({ left: e.clientX, bottom: e.clientY, top: e.clientY, right: e.clientX }) };
        H.menu(at, [{ head: "Seam" }].concat(SEAMKINDS.map(([v, t]) => ({ label: (kind[0] === v ? "✓ " : "") + t, run: () => { c.set("seam", v); sel.value = v; } })), [{ head: "Or" }, { label: "⌐ Fold along it instead", run: () => c.set("use", "fold") }])); });
    }
    if (kind[0] === "slit") c.lenIn("Slit width", "kerf", "how wide the slit is cut (a blade / laser kerf) - it runs the whole drawn line");
    const R = rulesOf(c.so) || DEF;
    c.b.appendChild(el("div", "sw", kind[0] === "slit" ? "cut right through the " + R.t + " mm sheet along the line - it opens when the sheet is folded" : kind[0] === "glue" ? "marked in green where a tab or an edge is glued / joined - the flat pattern's GLUE layer" : "marked in orange (dashed), not folded - the flat pattern's SCORE layer"));
  }
  /** the ⌐ Flange session's fields (ppsolid paintSess) */
  function fields(T, c) {
    if (T !== "flange") return false;
    const R = rulesOf(c.so) || DEF;
    const sh0 = (c.so && c.so.body && c.so.body.sheet) || {}, ref = c.d.lenRef || (sh0.len === "outside" ? "outside" : "wall");
    c.lenIn("Length", "length", ref === "outside" ? "the outside height - from the outer virtual sharp (the wall = this less (r + t)·tan(angle / 2))" : "the straight wall after the bend");
    // 3.355.0: what this flange's Length measures - the sheet's rule, or its own (a dropdown here, and on a right-click)
    const lr = c.selIn("Length is", "lenRef", [["", "the sheet's rule (" + lenWord(sh0.len) + ")"], ["wall", "the wall only"], ["outside", "the outside height"]], "what Length measures for this flange: the straight wall after the bend, or the outside height to the outer virtual sharp");
    if (lr && lr.parentElement) lr.parentElement.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); const H = root.H3PushPull; if (!H || !H.menu) return;
      const at = { getBoundingClientRect: () => ({ left: e.clientX, bottom: e.clientY, top: e.clientY, right: e.clientX }) };
      H.menu(at, [{ head: "This flange's Length measures" }].concat([["", "The sheet's rule (" + lenWord(sh0.len) + ")"], ["wall", "The wall only"], ["outside", "The outside height"]].map(([v, t]) => ({ label: ((c.d.lenRef || "") === v ? "✓ " : "") + t, run: () => { c.set("lenRef", v); lr.value = v; } })))); });
    // 3.367.0: a HEM - the edge folded right back over the sheet (180°), its gap half the thickness (flat) or the thickness (open)
    c.selIn("Shape", "hem", HEMS, "a flange bends to its angle; a HEM folds the edge right back over the sheet (180°) - a flat hem leaves a gap of half the thickness, an open hem the thickness (its Length = the folded-back part)");
    const hem = c.d.hem === "flat" || c.d.hem === "open";
    if (!hem) {
      angleRow(c, "how far it bends - drag the slider to bend it live; 90 = square up; up to 180 (folded back)");   // 3.326.0: + the slider
      const r = el("input"); r.type = "text"; r.value = c.d.radius || ""; r.placeholder = "rule (" + R.r + " mm)"; r.dataset.k = "radius";
      r.onchange = () => { const v = r.value.trim(); if (v === "") { c.set("radius", ""); return; } const x = parseFloat(v); if (!(x > 0)) { r.value = c.d.radius || ""; return; } c.set("radius", String(x)); };
      c.row("Bend radius", r, "the inside bend radius (mm) - blank = the sheet's rule");
    } else c.b.appendChild(el("div", "sw", "↩ folded back 180°, inside radius " + (c.d.hem === "open" ? R.t / 2 : R.t / 4) + " mm (a gap of " + (c.d.hem === "open" ? R.t : R.t / 2) + " mm over the sheet)"));
    c.selIn("Bend", "side", [["up", "Up"], ["down", "Down"]], "which way it bends from the sheet");
    // 3.367.0: Extent - the whole side, or PARTIAL: offsets from the side's two ends, and a bend relief notched in beside each end
    c.selIn("Extent", "extent", [["", "the whole side"], ["partial", "partial - offsets from the ends"]], "a flange along the whole side, or only part of it (offsets from each end); a partial flange gets a bend relief beside each end so the sheet does not tear there");
    if (c.d.extent === "partial") {
      c.lenIn("Offset, start", "off1", "how far the flange starts from the side's first end (0 = at the end)");
      c.lenIn("Offset, end", "off2", "how far it stops short of the side's other end (0 = at the end)");
      c.selIn("Bend relief", "relief", [["", "▭ rectangular"], ["round", "◖ round end"], ["none", "none - it tears (a tear relief)"]], "a notch cut into the sheet beside each end of a partial flange's bend - it lets the bend form without tearing the sheet next to it");
      if (c.d.relief !== "none") {
        const num = (k, ph, lab, title) => { const i = el("input"); i.type = "text"; i.value = c.d[k] || ""; i.placeholder = ph; i.dataset.k = k;
          i.onchange = () => { const v = i.value.trim(); if (v === "") { c.set(k, ""); return; } const x = parseFloat(v); if (!(x > 0)) { i.value = c.d[k] || ""; return; } c.set(k, String(x)); };
          c.row(lab, i, title); };
        num("rw", "the thickness (" + R.t + " mm)", "Relief width", "how wide each relief notch is (mm) - blank = the sheet's thickness");
        num("rd", "r + t (" + Math.round(((+c.d.radius || R.r) + R.t) * 100) / 100 + " mm)", "Relief depth", "how far each notch goes into the sheet from the side (mm) - blank = the bend radius + the thickness, just past the bend");
      }
    }
    // 3.356.0 (Tim: "real glue tab (a flap with its own fold)"): 🧴 the ends cut in - a glue tab; square = a plain flange
    const te = c.selIn("Ends", "taper", [["", "▭ square - a flange"], ["15", "🧴 glue tab, ends 15°"], ["30", "🧴 glue tab, ends 30°"], ["45", "🧴 glue tab, ends 45°"], ["60", "🧴 glue tab, ends 60°"]], "a GLUE TAB: the flap's two ends cut in at this angle (from the fold out to its tip) so it tucks inside when the box is closed - it folds on its own fold like any flange; the flat pattern has its shape");
    if (te && c.d.taper && ![...te.options].some((o) => o.value === String(c.d.taper))) { const op = el("option", "", "🧴 glue tab, ends " + c.d.taper + "°"); op.value = String(c.d.taper); te.appendChild(op); te.value = String(c.d.taper); }
    c.b.appendChild(el("div", "sw", (c.d.refs || []).length + " side" + ((c.d.refs || []).length === 1 ? "" : "s") + " · the sheet " + R.t + " mm thick"));
    return true;
  }
  /** ⌐ from ◇ picked faces */
  function start(so, picks, how) {
    if (!rulesOf(so)) { say("⌐ " + so.name + " is not sheet metal yet - ▤ Sheet metal ▸ Make it sheet metal in its panel first"); return null; }
    if (!(picks || []).length) { say("⌐ pick the sheet's thin side first (◇ Pick ▸ Faces)"); return null; }
    const d = defaults(so, picks);
    if (how && how.tab) Object.assign(d, { length: "12", taper: "45" });  // 3.356.0: 🧴 a glue tab - 12 mm, ends cut in 45°
    return S().startPick(so.id, "flange", d);
  }
  root.PPSheet = Object.assign({}, pure, { panelRow, fields, foldFields, seamFields, start });
})(typeof window !== "undefined" ? window : globalThis);
