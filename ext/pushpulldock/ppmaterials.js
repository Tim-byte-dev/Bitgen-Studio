/* bitGen Studio — ext/pushpulldock/ppmaterials.js (3.321.0): ◈ MATERIALS FOR SOLIDS - appearance + physical (window.PPMaterials / require()).
 * docs/FUSION-GAP.md item 11, M1 of claude/PROPOSAL-MATERIALS.md - Tim's answers (11 Dec): "1. yes, 2 - materials per selection (whichever
 * is selected face or solid) 3 - both, 4 - go with your suggestion" (the colour box = a TINT over the material).
 *
 *   LIB     ~32 materials {id, name, group, color, metal 0..1, rough 0..1, opacity, density g/cm³, words (for the ✨ photo), hg (a
 *           building material whose texture it borrows - the woods, marble, concrete)}: metals, plastics, woods, other.
 *   A face's value (F.mat) for one: "mat:pm-<id>" or "mat:pm-<id>|#rrggbb" (tinted) - the Sketcher's face values already take
 *   "mat:<building material>" and "tex:<picture>", so everything that draws / exports a face goes on working.
 *   The solid keeps so.pm (its material id, null = a plain colour - so.col as before) and so.fmat [{p, n, m, c}] - picked FACES with
 *   their own material / tint, found again after every rebuild by place: p = a point on the face, n = its normal (the solid's own mm,
 *   the ◇ pick's ref) - the face whose triangles pass nearest p with a normal along n.
 *   valueOf(id, tint)  owns(v)  parse(v) -> {m, tint}  look(T, v, base) -> {color, map, rough, metal, opacity, env}  hex(v)
 *   triMats(so, mesh) -> the face value of every triangle of the solid's mesh (its faceGroups)   density(so)
 *   panelRow(box, so, {now, picked}) the solid panel's ◈ Material row: the whole solid, or the ◇ picked faces when there are any.
 *   envMap(T, renderer) a soft studio environment (PMREM of a drawn gradient) - metals reflect it; set per material, not on the scene.
 * Pure (Node: scripts/test-pp332100.js): LIB, GROUPS, get, valueOf, owns, parse, hex, triMats, density, faceOfRef.
 */
(function (root) {
  "use strict";
  const M_ = (id, name, group, color, metal, rough, density, words, extra) => Object.assign({ id, name, group, color, metal, rough, opacity: 1, density, words }, extra || {});
  const LIB = [
    // metals
    M_("steel", "Steel", "Metals", "#8a8d91", 1, 0.45, 7.85, "steel"),
    M_("stainless", "Stainless steel (brushed)", "Metals", "#b4b7bb", 1, 0.3, 8.0, "brushed stainless steel"),
    M_("alu", "Aluminium (brushed)", "Metals", "#c9ccd0", 1, 0.32, 2.70, "brushed aluminium"),
    M_("alu-black", "Aluminium (anodised black)", "Metals", "#2a2b2e", 0.85, 0.42, 2.70, "black anodised aluminium"),
    M_("brass", "Brass", "Metals", "#c9a24b", 1, 0.3, 8.5, "polished brass"),
    M_("copper", "Copper", "Metals", "#c27a50", 1, 0.3, 8.96, "copper"),
    M_("gold", "Gold", "Metals", "#e0b847", 1, 0.2, 19.3, "gold"),
    M_("chrome", "Chrome", "Metals", "#e6e8ea", 1, 0.06, 7.19, "polished chrome"),
    M_("cast-iron", "Cast iron", "Metals", "#4a4b4d", 0.9, 0.75, 7.2, "cast iron"),
    // plastics
    M_("pla", "PLA", "Plastics", "#e8e6e0", 0, 0.55, 1.24, "3D printed PLA plastic"),
    M_("petg", "PETG", "Plastics", "#d7e3ea", 0, 0.35, 1.27, "PETG plastic"),
    M_("abs", "ABS", "Plastics", "#dcdad4", 0, 0.5, 1.04, "ABS plastic"),
    M_("nylon", "Nylon", "Plastics", "#efece4", 0, 0.65, 1.15, "nylon"),
    M_("resin", "Resin", "Plastics", "#d9d4c8", 0, 0.25, 1.15, "smooth resin"),
    M_("acrylic", "Acrylic (clear)", "Plastics", "#eef6fb", 0, 0.05, 1.18, "clear acrylic", { opacity: 0.35 }),
    M_("polycarb", "Polycarbonate (clear)", "Plastics", "#e8f1f6", 0, 0.08, 1.20, "clear polycarbonate", { opacity: 0.4 }),
    M_("rubber", "Rubber", "Plastics", "#232323", 0, 0.92, 1.1, "black rubber"),
    M_("paint-gloss", "Paint (gloss)", "Plastics", "#d0d0d0", 0, 0.18, 1.3, "gloss painted"),
    M_("paint-matt", "Paint (matt)", "Plastics", "#d0d0d0", 0, 0.85, 1.3, "matt painted"),
    // woods (the building materials' grain)
    M_("oak", "Oak", "Woods", "#b08a5a", 0, 0.7, 0.75, "oak wood", { hg: "oak" }),
    M_("pine", "Pine", "Woods", "#d9b77f", 0, 0.75, 0.5, "pine wood", { hg: "wood" }),
    M_("walnut", "Walnut", "Woods", "#6b4a32", 0, 0.65, 0.65, "walnut wood", { hg: "walnut" }),
    M_("maple", "Maple", "Woods", "#e2c99a", 0, 0.6, 0.7, "maple wood", { hg: "wood" }),
    M_("plywood", "Plywood", "Woods", "#d4b483", 0, 0.8, 0.6, "plywood", { hg: "wood" }),
    M_("mdf", "MDF", "Woods", "#b99a73", 0, 0.9, 0.75, "MDF board"),
    // other
    M_("concrete", "Concrete", "Other", "#a7a59f", 0, 0.95, 2.4, "concrete", { hg: "concrete" }),
    M_("glass", "Glass", "Other", "#dfeef3", 0, 0.03, 2.5, "glass", { opacity: 0.28 }),
    M_("ceramic", "Ceramic (glazed)", "Other", "#f3f1ec", 0, 0.12, 2.4, "glazed ceramic"),
    M_("marble", "Marble", "Other", "#e9e6e0", 0, 0.2, 2.7, "white marble", { hg: "marble" }),
    M_("carbon", "Carbon fibre", "Other", "#1e1f21", 0.2, 0.3, 1.6, "carbon fibre"),
    M_("leather", "Leather", "Other", "#6e4630", 0, 0.7, 0.86, "leather", { hg: "leather" }),
    M_("light", "Light (it glows)", "Other", "#fff4d6", 0, 0.4, 1.2, "lit lamps", { glow: 1 }),   // 3.559.0: a lamp - the colour box tints it (Tim: "add the nav lights and landing lights")
    M_("stone", "Stone", "Other", "#8f8a80", 0, 0.9, 2.6, "stone", { hg: "stone" }),
  ];
  const BY = new Map(LIB.map((m) => [m.id, m]));
  const GROUPS = ["Metals", "Plastics", "Woods", "Other"];
  const get = (id) => (id ? BY.get(String(id).replace(/^mat:pm-/, "").split("|")[0]) || null : null);
  const HEX = /^#[0-9a-f]{6}$/i;
  /** a material (+ a tint) as a face value */
  const valueOf = (id, tint) => (get(id) ? "mat:pm-" + get(id).id + (HEX.test(tint || "") ? "|" + tint.toLowerCase() : "") : (HEX.test(tint || "") ? tint.toLowerCase() : null));
  const owns = (v) => typeof v === "string" && v.startsWith("mat:pm-") && !!get(v);
  const parse = (v) => { if (!owns(v)) return null; const [a, t] = v.split("|"); return { m: get(a), tint: HEX.test(t || "") ? t : null }; };
  /** the colour it shows (exports, swatches): the tint, else the material's own */
  const hex = (v) => { const p = parse(v); return p ? p.tint || p.m.color : v; };
  /** 3.322.0: a colour in a word (pure) - for the ✨ photo's words: "#3366cc" -> "blue" */
  function colourName(h) {
    if (!HEX.test(h || "")) return "";
    const r = parseInt(h.substr(1, 2), 16) / 255, g = parseInt(h.substr(3, 2), 16) / 255, b = parseInt(h.substr(5, 2), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (d < 0.08) return l < 0.15 ? "black" : l > 0.88 ? "white" : l < 0.4 ? "dark grey" : l > 0.7 ? "light grey" : "grey";
    let hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hu = (hu * 60 + 360) % 360;
    const s = d / (1 - Math.abs(2 * l - 1));
    if (hu >= 15 && hu < 40 && (l < 0.45 || s < 0.45)) return l < 0.25 ? "dark brown" : "brown";
    const name = hu < 15 || hu >= 345 ? "red" : hu < 40 ? "orange" : hu < 70 ? "yellow" : hu < 160 ? "green" : hu < 195 ? "teal" : hu < 255 ? "blue" : hu < 290 ? "purple" : "pink";
    return (l < 0.3 ? "dark " : l > 0.75 ? "light " : "") + name;
  }
  /** 3.322.0: a face value in words (pure) - "mat:pm-alu|#3366cc" -> "blue brushed aluminium"; not one of ours -> null */
  const wordsOf = (v) => { const p = parse(v); return p ? (p.tint ? colourName(p.tint) + " " : "") + p.m.words : null; };
  /** what three.js draws: base = the building material's look for its texture (PPFurn's) */
  function look(T, v, base) {
    const p = parse(v); if (!p) return null;
    const b = p.m.hg && base ? base(T, "mat:" + p.m.hg) : null;
    return { color: p.tint || p.m.color, map: b ? b.map : null,   // 3.322.0: the building textures are grey grain TINTED by the colour (white left them grey)
      rough: p.m.rough, metal: p.m.metal, opacity: p.m.opacity, env: p.m.metal > 0 || p.m.rough < 0.3, glow: p.m.glow || 0 };
  }
  // the face of a mesh's faceGroups [start, count, faceId] (OpenCascade's: in INDEX units - 3 per triangle, as ppbrep reads them) a reference {p, n} (the solid's mm) belongs to: the nearest triangle whose
  // normal points along n -> the faceGroups index | -1
  function faceOfRef(mesh, ref) {
    const V = mesh.vertices, Tr = mesh.triangles, G = mesh.faceGroups || [], p = ref.p, n = ref.n;
    let best = -1, bd = Infinity;
    G.forEach((g, gi) => {
      for (let i = g[0]; i + 2 < g[0] + g[1]; i += 3) {
        const a = 3 * Tr[i], b = 3 * Tr[i + 1], c = 3 * Tr[i + 2];
        const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
        if (nx * n[0] + ny * n[1] + nz * n[2] < 0.7) continue;
        const cx = (V[a] + V[b] + V[c]) / 3, cy = (V[a + 1] + V[b + 1] + V[c + 1]) / 3, cz = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
        const plane = Math.abs((p[0] - V[a]) * nx + (p[1] - V[a + 1]) * ny + (p[2] - V[a + 2]) * nz), d = plane * 4 + Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz);
        if (d < bd) { bd = d; best = gi; }
      }
    });
    return best;
  }
  /** the face value of each TRIANGLE of the solid's mesh (index = triangle): its picked faces' own, else the solid's (material + tint, or
   *  its plain colour) -> [value | null] */
  function triMats(so, mesh) {
    const n = (mesh.triangles || []).length / 3, base = so.pm ? valueOf(so.pm, so.col) : so.col || null, out = new Array(n).fill(base);
    const G = mesh.faceGroups || [];
    (so.fmat || []).forEach((f) => {
      if (!f || !f.p || !f.n) return;
      const gi = faceOfRef(mesh, f); if (gi < 0) return;
      const v = f.m ? valueOf(f.m, f.c) : f.c || base, g = G[gi];
      for (let t = g[0] / 3; t < (g[0] + g[1]) / 3 && t < n; t++) out[t] = v;
    });
    return out;
  }
  /** the solid's density (g/cm³) from its material, null = none set */
  const density = (so) => { const m = so && get(so.pm); return m ? m.density : null; };

  /* ---------------- the page */
  const doc = root.document;
  let ENV = null;
  /** a soft studio environment for reflections: a drawn gradient (bright top, a horizon band, a dim floor) through PMREM */
  function envMap(T, renderer, own) {   // 3.598.0: own = for another renderer than the view's (a texture belongs to the one that made it)
    if ((ENV && !own) || !T || !renderer || !doc) return ENV; let E = null;
    try {
      const c = doc.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.42, "#d8dde4"); gr.addColorStop(0.5, "#8d9299"); gr.addColorStop(0.56, "#5b5e63"); gr.addColorStop(1, "#2b2c2e");
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      g.fillStyle = "rgba(255,255,255,0.9)"; [[90, 60], [300, 45], [430, 80]].forEach(([x, y]) => { g.fillRect(x, y, 60, 18); });   // softboxes
      const tex = new T.CanvasTexture(c); tex.mapping = T.EquirectangularReflectionMapping; if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      const pm = new T.PMREMGenerator(renderer); E = pm.fromEquirectangular(tex).texture; pm.dispose(); tex.dispose();
    } catch (e) { E = null; }
    if (!own) ENV = E; return E;
  }
  /** the solid panel's ◈ Material row: a grouped dropdown; with ◇ faces of this solid picked it sets THOSE faces' material */
  function panelRow(box, so, o) {
    if (!doc) return null;
    const faces = ((o && o.picked) || []).filter((h) => h && h.kind === "face" && (h.sid == null || h.sid === so.id) && h.ref);
    const row = doc.createElement("div"); row.className = "sr ppmatrow";
    const lab = doc.createElement("span"); lab.textContent = "◈ Material" + (faces.length ? " - " + faces.length + " picked face" + (faces.length === 1 ? "" : "s") : ""); lab.title = faces.length ? "The ◇ picked faces get the material (the rest of the solid keeps its own)" : "The whole solid's material - pick faces first (◇ Pick ▸ Faces) to give only them one";
    const sel = doc.createElement("select"); sel.dataset.ownkeys = "1"; sel.className = "ppmatsel";
    const op = (v, t) => { const x = doc.createElement("option"); x.value = v; x.textContent = t; return x; };
    sel.appendChild(op("", faces.length ? "- the solid's own -" : "- none (a plain colour) -"));
    GROUPS.forEach((gname) => { const og = doc.createElement("optgroup"); og.label = gname; LIB.filter((m) => m.group === gname).forEach((m) => og.appendChild(op(m.id, m.name + " · " + m.density + " g/cm³"))); sel.appendChild(og); });
    const cur = faces.length === 1 ? ((so.fmat || []).find((f) => near(f, faces[0].ref)) || {}).m || "" : faces.length ? "" : so.pm || "";
    sel.value = cur || "";
    sel.onchange = () => {
      const id = sel.value || null;
      o.now(so.id, (x) => {
        if (faces.length) {
          x.fmat = (x.fmat || []).filter((f) => !faces.some((h) => near(f, h.ref)));
          if (id) faces.forEach((h) => x.fmat.push({ p: h.ref.p.slice(), n: h.ref.n.slice(), m: id, c: null }));
          if (!x.fmat.length) delete x.fmat;
        } else { x.pm = id; x.col = null; }                         // a new material: its own colour (the colour box tints it after)
      }, faces.length ? "face material" : "solid material");
    };
    row.appendChild(lab); row.appendChild(sel); box.appendChild(row);
    return row;
  }
  const near = (f, r) => f && r && Math.hypot(f.p[0] - r.p[0], f.p[1] - r.p[1], f.p[2] - r.p[2]) < 1e-3 && f.n[0] * r.n[0] + f.n[1] * r.n[1] + f.n[2] * r.n[2] > 0.99;

  const api = { LIB, GROUPS, get, valueOf, owns, parse, hex, colourName, wordsOf, look, faceOfRef, triMats, density, envMap, panelRow };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) module.exports = api;
  else root.PPMaterials = api;
})(typeof window !== "undefined" ? window : globalThis);
