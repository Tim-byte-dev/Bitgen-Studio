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
 */
(function (root) {
  "use strict";
  const DEF = { t: 1.5, r: 1.5, k: 0.44 };
  // 3.326.0 (Tim: "this can be used for cardboard too to make boxes" … "and maybe even origami?"): starting rules for a material
  const PRESETS = [["steel", "Sheet steel 1.5 mm", { t: 1.5, r: 1.5, k: 0.44 }], ["alu", "Aluminium 2 mm", { t: 2, r: 2, k: 0.43 }], ["thin", "Thin steel 0.8 mm", { t: 0.8, r: 0.8, k: 0.44 }],
    ["cardboard", "Corrugated cardboard 3 mm", { t: 3, r: 1, k: 0.5 }], ["card", "Card 0.5 mm", { t: 0.5, r: 0.25, k: 0.5 }], ["paper", "Paper (origami) 0.2 mm", { t: 0.2, r: 0.1, k: 0.5 }]];
  const num = (v, d) => { const x = +v; return Number.isFinite(x) ? x : d; };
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
  function label(f, fmt) {
    const F = fmt || ((x) => x + " mm"), n = (f.refs || []).length;
    return "⌐ " + f.name + " - " + F(f.length) + " at " + f.angle + "° " + (f.side === "down" ? "down" : "up") + (String(f.radius || "").trim() ? ", r " + F(f.radius) : "") + (n > 1 ? " (" + n + " sides)" : "");
  }
  /** 3.326.0: a fold's timeline words - "⌐ Fold 1 - 90° up (valley)" */
  const foldLabel = (f, fmt) => "⌐ " + f.name + " - " + (f.angle || "90") + "° " + (f.side === "down" ? "down (mountain)" : "up (valley)") + (String(f.radius || "").trim() ? ", r " + (fmt ? fmt(f.radius) : f.radius + " mm") : "") + (f.flip ? ", the other side" : "");
  const pure = { foldLabel, PRESETS, DEF, rulesOf, baseOf, canBe, firstRules, defaults, label };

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
          o.now(so.id, (x) => { x.body.sheet = Object.assign({}, rulesOf(x) || R, { [k]: v }); if (k === "t") { const f = baseOf(x); if (f) f.dist = String(v); } }, "sheet " + lab.toLowerCase(), true); };
        const l = el("label", "", lab + " "); l.appendChild(i); l.title = title; wrap.appendChild(l);
      };
      const ps = el("select"); ps.dataset.ownkeys = "1"; ps.id = "ppSheetPreset"; ps.title = "Start from a material's usual thickness / bend radius / K-factor (cardboard and paper fold tight)";   // 3.326.0
      const o0 = el("option", "", "Material…"); o0.value = ""; ps.appendChild(o0); PRESETS.forEach(([k, t]) => { const op = el("option", "", t); op.value = k; ps.appendChild(op); });
      ps.onchange = () => { const P = PRESETS.find((x) => x[0] === ps.value); if (!P) return; o.now(so.id, (x) => { x.body.sheet = Object.assign({}, P[2]); const f = baseOf(x); if (f) f.dist = String(P[2].t); }, "sheet: " + P[1], true); };
      wrap.appendChild(ps);
      inp("t", "Thickness", "The sheet's thickness (mm) - its base follows; every flange's bend is this thick", 0.01);
      inp("r", "Bend r", "The inside bend radius for flanges that do not set their own (mm)", 0.01);
      inp("k", "K-factor", "Where the neutral line lies in a bend (0 = inside … 0.5 = the middle) - for the flat pattern", 0, 1);
      const fp = el("button", "ghost", "▭ Flat pattern"); fp.type = "button"; fp.id = "ppSheetFlat"; fp.title = "The sheet laid flat at 1:1 - cut lines, bend lines (up / down, angle, radius) - as .dxf / .pdf / .svg (3.327.0)";   // 3.327.0
      fp.onclick = () => { if (root.PPFlat) root.PPFlat.menu(fp, so); }; wrap.appendChild(fp);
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
  /** the ⌐ Flange session's fields (ppsolid paintSess) */
  function fields(T, c) {
    if (T !== "flange") return false;
    const R = rulesOf(c.so) || DEF;
    c.lenIn("Length", "length", "the straight wall after the bend");
    angleRow(c, "how far it bends - drag the slider to bend it live; 90 = square up; up to 180 (folded back)");   // 3.326.0: + the slider
    const r = el("input"); r.type = "text"; r.value = c.d.radius || ""; r.placeholder = "rule (" + R.r + " mm)"; r.dataset.k = "radius";
    r.onchange = () => { const v = r.value.trim(); if (v === "") { c.set("radius", ""); return; } const x = parseFloat(v); if (!(x > 0)) { r.value = c.d.radius || ""; return; } c.set("radius", String(x)); };
    c.row("Bend radius", r, "the inside bend radius (mm) - blank = the sheet's rule");
    c.selIn("Bend", "side", [["up", "Up"], ["down", "Down"]], "which way it bends from the sheet");
    c.b.appendChild(el("div", "sw", (c.d.refs || []).length + " side" + ((c.d.refs || []).length === 1 ? "" : "s") + " · the sheet " + R.t + " mm thick"));
    return true;
  }
  /** ⌐ from ◇ picked faces */
  function start(so, picks) {
    if (!rulesOf(so)) { say("⌐ " + so.name + " is not sheet metal yet - ▤ Sheet metal ▸ Make it sheet metal in its panel first"); return null; }
    if (!(picks || []).length) { say("⌐ pick the sheet's thin side first (◇ Pick ▸ Faces)"); return null; }
    return S().startPick(so.id, "flange", defaults(so, picks));
  }
  root.PPSheet = Object.assign({}, pure, { panelRow, fields, foldFields, start });
})(typeof window !== "undefined" ? window : globalThis);
