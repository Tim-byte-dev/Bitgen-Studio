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
  const pure = { DEF, rulesOf, baseOf, canBe, firstRules, defaults, label };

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
      inp("t", "Thickness", "The sheet's thickness (mm) - its base follows; every flange's bend is this thick", 0.01);
      inp("r", "Bend r", "The inside bend radius for flanges that do not set their own (mm)", 0.01);
      inp("k", "K-factor", "Where the neutral line lies in a bend (0 = inside … 0.5 = the middle) - for the flat pattern", 0, 1);
      const off = el("button", "ghost", "✕"); off.type = "button"; off.title = "Not sheet metal any more (its flanges stop building until it is again)"; off.onclick = () => o.now(so.id, (x) => { delete x.body.sheet; }, "not sheet metal", true); wrap.appendChild(off);
      wrap.appendChild(el("span", "sw", "◇ Pick ▸ Faces, click a thin side, then ⌐ Flange"));
    }
    box.appendChild(wrap);
    return wrap;
  }
  /** the ⌐ Flange session's fields (ppsolid paintSess) */
  function fields(T, c) {
    if (T !== "flange") return false;
    const R = rulesOf(c.so) || DEF;
    c.lenIn("Length", "length", "the straight wall after the bend");
    const a = el("input"); a.type = "number"; a.step = "15"; a.min = "1"; a.max = "180"; a.value = c.d.angle; a.dataset.k = "angle";
    a.onchange = () => { const v = +a.value; if (!(v > 0 && v <= 180)) { a.value = c.d.angle; return; } c.set("angle", String(v)); };
    c.row("Angle (°)", a, "how far it bends - 90 = square up; up to 180 (folded back)");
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
  root.PPSheet = Object.assign({}, pure, { panelRow, fields, start });
})(typeof window !== "undefined" ? window : globalThis);
