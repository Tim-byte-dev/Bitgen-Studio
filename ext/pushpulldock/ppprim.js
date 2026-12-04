/* bitGen Studio — ext/pushpulldock/ppprim.js (3.180.0): ⬚ SHAPES - PRIMITIVES TO START A MODEL FROM (window.PPPrim).
 * Tim (verbatim): "create some primatives as a starting point for a model".
 *
 *   The Sketcher's toolbox, section "Shapes": ◼ Box, ⌭ Cylinder, ⊙ Tube, ● Sphere, ▲ Cone, ◎ Torus. A click puts one in the
 *   model (on the ground, beside what is there) as a 🧊 solid (ppsolid.js create) - fillet it, shell it, combine it, draw on
 *   it, ⧉ Plain it into faces to Push/Pull … Its sizes stay editable: the solid panel's "⬚ Shape" rows (Width / Depth /
 *   Height, Radius …) rebuild it (later features - a fillet - are built again on the new size).
 *   Each is one sketch + one feature: Box / Cylinder / Tube = a profile extruded up; Sphere / Cone / Torus = a half-section
 *   revolved round the upright axis (exact curves - a true circle, not segments).
 * Pure (Node: scripts/test-pp318000.js): KINDS, DEF, check(kind, p) -> words | "", specOf(kind, p, at) -> {name, sk, fr, feat,
 *   prim}, spanOf(kind, p) (its half-width, metres), placeAt(verts, half) -> [x, y, 0]. Sizes in millimetres. */
(function (root) {
  "use strict";
  const MM = 1000, r6 = (x) => Math.round(x * 1e6) / 1e6;
  const KINDS = ["box", "cylinder", "tube", "sphere", "cone", "torus"];
  const TOOLS = [["pr_box", "◼", "Box"], ["pr_cylinder", "⌭", "Cylinder"], ["pr_tube", "⊙", "Tube"], ["pr_sphere", "●", "Sphere"], ["pr_cone", "▲", "Cone"], ["pr_torus", "◎", "Torus"]];
  const HINT = {
    pr_box: "◼ a box (1 m) to start from - a 🧊 solid: its Width / Depth / Height in the solid panel",
    pr_cylinder: "⌭ a cylinder - a 🧊 solid: its Radius / Height in the solid panel",
    pr_tube: "⊙ a tube (a hollow cylinder) - its Radius / Wall / Height in the solid panel",
    pr_sphere: "● a sphere sitting on the ground - its Radius in the solid panel",
    pr_cone: "▲ a cone - its Radius, Top radius (0 = a point) and Height in the solid panel",
    pr_torus: "◎ a torus (a ring) - its Ring radius and Tube radius in the solid panel",
  };
  const NAME = { box: "Box", cylinder: "Cylinder", tube: "Tube", sphere: "Sphere", cone: "Cone", torus: "Torus" };
  /** the sizes (mm) - the fields, in order: [key, label] */
  const DEF = { box: { w: 1000, d: 1000, h: 1000 }, cylinder: { r: 500, h: 1000 }, tube: { r: 500, t: 100, h: 1000 }, sphere: { r: 500 }, cone: { r: 500, r2: 0, h: 1000 }, torus: { R: 500, r: 150 } };
  const FIELDS = { box: [["w", "Width"], ["d", "Depth"], ["h", "Height"]], cylinder: [["r", "Radius"], ["h", "Height"]], tube: [["r", "Radius"], ["t", "Wall"], ["h", "Height"]],
    sphere: [["r", "Radius"]], cone: [["r", "Radius"], ["r2", "Top radius"], ["h", "Height"]], torus: [["R", "Ring radius"], ["r", "Tube radius"]] };
  /** sizes that cannot make the shape -> why (words) | "" */
  function check(kind, p) {
    if (!DEF[kind]) return "no such shape";
    for (const [k, lb] of FIELDS[kind]) { const v = +p[k]; if (!Number.isFinite(v) || v < 0 || (v === 0 && k !== "r2")) return lb + " must be more than 0"; }
    if (kind === "tube" && +p.t >= +p.r) return "the Wall must be thinner than the Radius";
    if (kind === "torus" && +p.r >= +p.R) return "the Tube radius must be less than the Ring radius";
    return "";
  }
  const L = (a, b) => ({ k: "L", a, b });
  const poly = (P) => P.map((a, i) => L(a.slice(), P[(i + 1) % P.length].slice()));
  const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
  const UP = (o) => ({ o: o.slice(), R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 1 / MM });           // the sketch on the ground (x, y)
  const SIDE = (o) => ({ o: o.slice(), R: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], s: 1 / MM });         // upright (x, z): its y = up
  const extrude = (h) => ({ type: "extrude", sketch: "prim", profiles: "all", dist: String(r6(h)), dir: "one", dist2: "0", z: "0", mode: "new" });
  const revolve = () => ({ type: "revolve", sketch: "prim", profiles: "all", angle: "360", axis: "ax", z: "0", mode: "new" });
  const AX = { ax: { o: [0, 0], d: [0, 1] } };
  /** a shape -> what ppsolid.create needs (at: the middle of its foot, metres) */
  function specOf(kind, p0, at) {
    const p = Object.assign({}, DEF[kind], p0 || {}), o = at || [0, 0, 0], why = check(kind, p); if (why) throw new Error(why);
    let prof, fr, feat, axes = null;
    if (kind === "box") { const w = p.w / 2, d = p.d / 2, P = [[-w, -d], [w, -d], [w, d], [-w, d]]; prof = { outer: poly(P), holes: [], area: area(P) }; fr = UP(o); feat = extrude(p.h); }
    else if (kind === "cylinder") { prof = { outer: [{ k: "C", c: [0, 0], r: r6(p.r) }], holes: [], area: Math.PI * p.r * p.r }; fr = UP(o); feat = extrude(p.h); }
    else if (kind === "tube") { const ri = p.r - p.t; prof = { outer: [{ k: "C", c: [0, 0], r: r6(p.r) }], holes: [[{ k: "C", c: [0, 0], r: r6(ri) }]], area: Math.PI * (p.r * p.r - ri * ri) }; fr = UP(o); feat = extrude(p.h); }
    else if (kind === "sphere") { const r = p.r; prof = { outer: [L([0, 0], [0, 2 * r]), { k: "A", a: [0, 2 * r], m: [r, r], b: [0, 0] }], holes: [], area: Math.PI * r * r / 2 }; fr = SIDE(o); feat = revolve(); axes = AX; }
    else if (kind === "cone") { const P = +p.r2 > 0 ? [[0, 0], [p.r, 0], [p.r2, p.h], [0, p.h]] : [[0, 0], [p.r, 0], [0, p.h]]; prof = { outer: poly(P), holes: [], area: area(P) }; fr = SIDE(o); feat = revolve(); axes = AX; }
    else { prof = { outer: [{ k: "C", c: [r6(p.R), r6(p.r)], r: r6(p.r) }], holes: [], area: Math.PI * p.r * p.r }; fr = SIDE(o); feat = revolve(); axes = AX; }
    const sk = { prim: Object.assign({ shapeProfiles: [prof] }, axes ? { shapeAxes: JSON.parse(JSON.stringify(axes)) } : {}) };
    const prim = { kind }; FIELDS[kind].forEach(([k]) => { prim[k] = r6(+p[k]); });
    return { name: NAME[kind], sk, fr, feat, prim };
  }
  /** its half-width on the ground (metres) - placed clear of what is there */
  function spanOf(kind, p0) { const p = Object.assign({}, DEF[kind], p0 || {}); return (kind === "box" ? Math.max(p.w, p.d) / 2 : kind === "torus" ? p.R + p.r : p.r) / MM; }
  /** where the next one goes: the origin in an empty model, else to the right of everything (a 30 cm gap), its middle in y */
  function placeAt(verts, half) {
    const V = (verts || []).filter((q) => q && q.every(Number.isFinite)); if (!V.length) return [0, 0, 0];
    let x1 = -Infinity, y0 = Infinity, y1 = -Infinity; V.forEach((q) => { x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    return [r6(x1 + 0.3 + half), r6((y0 + y1) / 2), 0];
  }
  const pure = { KINDS, TOOLS, HINT, DEF, FIELDS, NAME, check, specOf, spanOf, placeAt };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined") module.exports = pure; return; }

  const P = () => root.H3PushPull, G = () => root.PPGeo, SO = () => root.PPSolid;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  /** a toolbox button: the shape put in */
  function make(id, sizes) {
    const kind = String(id).replace(/^pr_/, ""), st = P() && P().state; if (!st || !st.M || !SO() || !SO().create) return Promise.resolve(null);
    let sp; try { sp = specOf(kind, sizes, placeAt(st.M.v, spanOf(kind, sizes))); } catch (e) { say("⬚ " + e.message); return Promise.resolve(null); }
    if (st.color && /^#[0-9a-f]{6}$/i.test(st.color)) sp.col = st.color;
    if (st.T && st.T.name && st.T.name() !== "select") st.T.use("select");
    return SO().create(sp).then((sid) => { if (sid != null) { try { const V = st.V; if (V && V.extents) V.extents(); } catch (e) { /* fine */ } } return sid; });
  }
  /** the solid panel: a shape's sizes - changed = rebuilt (its first feature + sketch; the rest built again) */
  function panel(b, so) {
    const pr = so && so.prim; if (!pr || !FIELDS[pr.kind]) return;
    const box = el("div", "sprim"); box.dataset.prim = pr.kind;
    box.appendChild(el("div", "sh", "⬚ " + NAME[pr.kind]));
    const fmt = (mm) => G().fmtLen(mm / MM);
    FIELDS[pr.kind].forEach(([k, lb]) => {
      const r = el("label", "sr"), i = el("input"); i.type = "text"; i.value = fmt(pr[k]); i.dataset.pk = k; i.title = "metres - or 250mm, 30cm, 2ft …";
      i.onchange = () => {
        const v = G().parseVcb(String(i.value).replace(/\s+/g, "")), mm = v && v.vals.length ? r6(v.vals[0] * MM) : null;
        const next = Object.assign({}, pr, { [k]: mm }), why = mm == null ? "type a length" : check(pr.kind, next);
        if (why) { say("⬚ " + why); i.value = fmt(pr[k]); return; }
        resize(so.id, next);
      };
      r.appendChild(el("span", "", lb)); r.appendChild(i); box.appendChild(r);
    });
    b.appendChild(box);
  }
  function resize(sid, next) {
    return SO().now(sid, (x) => {
      const sp = specOf(next.kind, next, x.fr.o), f0 = x.body.features[0]; if (!f0) return false;
      x.sk = Object.assign({}, x.sk, sp.sk); x.prim = sp.prim;
      ["dist", "angle", "axis", "dir"].forEach((k) => { if (sp.feat[k] != null) f0[k] = sp.feat[k]; });
    }, "shape size", true);
  }
  root.PPPrim = Object.assign({}, pure, { make, panel, resize });
})(typeof window !== "undefined" ? window : globalThis);
