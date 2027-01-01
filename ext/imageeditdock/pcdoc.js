/* pcdoc.js — THE IMAGE EDITOR'S LAYERED DOCUMENT, PHOTOSHOP-STYLE (2.389.0), window.PCDoc.
 *
 * Tim (verbatim): "can we build our image editor to have the same functionality and look as
 * https://github.com/storytold/photocraft" - asked how: "Rebuild ours, in phases". PhotoCraft is a clean-room
 * Photoshop; this file is the part of a Photoshop document the editor did not have - written from Photoshop's
 * public behaviour, no code of theirs:
 *
 *   LAYER TYPES   pixel | adjust (a non-destructive adjustment: filters.js's Adjustments, with a mask) | group
 *                 (pass-through or its own blend) | text (editable type, re-drawn from its settings) | shape (an
 *                 editable rectangle / ellipse / line / polygon - or, 2.421.0, kind "path": any Bézier outline with
 *                 combine / subtract / intersect / exclude components, pcpath.js) | fill (solid colour or gradient)
 *   PER LAYER     visibility, opacity, FILL opacity (the pixels, not the styles), 16 blend modes, a LAYER MASK
 *                 (white shows, black hides; density + feather, never touching the pixels), 2.421.0 a VECTOR MASK
 *                 (L.vmask = {path, on, density, feather, linked, invert} - pcpath.js), CLIPPING (shown only
 *                 where the layer below it is), LOCKS (transparency, pixels, position, all), a colour label and
 *                 LAYER STYLES: drop shadow, inner shadow, outer glow, inner glow, stroke (outside / inside /
 *                 centre), colour overlay, gradient overlay
 *   THE TREE      S.layers stays a flat bottom-to-top array (everything that walked it still works); a layer in a
 *                 group carries `parent` = the group's id and sits directly BELOW its group, contiguous. toTree /
 *                 fromTree convert; every move / group / ungroup goes through the tree so that never breaks. 2.442.0: a
 *                 FRAME (a closed shape with L.frame - pcframes.js) holds layers the same way (CorelDRAW's PowerClip).
 *   render(doc, env)  the composite: a sibling list bottom-up, each layer with the CLIP stack above it, an adjustment
 *                 layer re-colouring what is below it (inside its group), a pass-through group drawing straight into
 *                 its parent, any other group composited as one picture. `env` gives the canvases (the page's live
 *                 stroke preview included) - so the same function draws the screen, the AI's crop and the save.
 *
 * The tree helpers and the snapshots are pure (tested in Node); the compositing needs a 2D canvas (the browser test).
 */
(function (root) {
  "use strict";

  const ADJ_KINDS = [
    ["brightness", "Brightness / Contrast", "☀"], ["levels", "Levels", "▥"], ["curves", "Curves", "∿"],
    ["exposure", "Exposure", "±"], ["vibrance", "Vibrance", "▽"], ["huesat", "Hue / Saturation", "◑"],
    ["colorbalance", "Color Balance", "⚖"], ["bw", "Black & White", "◧"], ["photofilter", "Photo Filter", "◎"],
    ["channelmixer", "Channel Mixer", "⊕"], ["gradientmap", "Gradient Map", "▤"], ["invert", "Invert", "◐"],
    ["posterize", "Posterize", "▦"], ["threshold", "Threshold", "◩"],
  ];
  // 2.397.0: Photoshop's list and order (+ Bevel & Emboss, Satin, Pattern Overlay - drawn by pcstyles.js)
  const STYLE_KINDS = [
    ["bevel", "Bevel & Emboss"], ["stroke", "Stroke"], ["innerShadow", "Inner Shadow"], ["innerGlow", "Inner Glow"], ["satin", "Satin"],
    ["colorOverlay", "Color Overlay"], ["gradientOverlay", "Gradient Overlay"], ["patternOverlay", "Pattern Overlay"], ["outerGlow", "Outer Glow"], ["shadow", "Drop Shadow"],
  ];
  const STYLE_DEFAULTS = {
    shadow: { on: false, color: "#000000", opacity: 0.75, angle: 120, distance: 8, size: 10 },
    innerShadow: { on: false, color: "#000000", opacity: 0.75, angle: 120, distance: 5, size: 6 },
    outerGlow: { on: false, color: "#ffffbe", opacity: 0.75, size: 14 },
    innerGlow: { on: false, color: "#ffffbe", opacity: 0.75, size: 10 },
    stroke: { on: false, color: "#ff0000", opacity: 1, size: 3, position: "outside" },
    colorOverlay: { on: false, color: "#ff0000", opacity: 1, blend: "normal" },
    gradientOverlay: { on: false, c1: "#000000", c2: "#ffffff", opacity: 1, angle: 90, style: "linear", scale: 100, reverse: false, blend: "normal" },
    // 2.397.0
    bevel: { on: false, style: "inner bevel", depth: 100, direction: "up", size: 6, soften: 0, angle: 120, altitude: 30, hiColor: "#ffffff", hiOpacity: 0.75, shColor: "#000000", shOpacity: 0.75 },
    satin: { on: false, color: "#000000", opacity: 0.5, angle: 19, distance: 11, size: 14, invert: false, blend: "multiply" },
    patternOverlay: { on: false, pattern: "checker", scale: 100, c1: "#000000", c2: "#ffffff", opacity: 1, blend: "normal" },
  };
  const LABELS = ["none", "red", "orange", "yellow", "green", "blue", "violet", "gray"];
  const LABEL_HEX = { red: "#d0473f", orange: "#e08a2c", yellow: "#d8c13a", green: "#4aa25a", blue: "#3f7fd0", violet: "#8f5bd0", gray: "#8a8a8a" };
  const TEXT_DEFAULT = { str: "Text", font: "Arial", size: 48, weight: 400, italic: false, color: "#000000", align: "left", leading: 1.2, tracking: 0, x: 40, y: 40 };
  const SHAPE_DEFAULT = { kind: "rect", x: 0, y: 0, w: 100, h: 100, radius: 0, sides: 5, fill: "#3d7bd9", fillOn: true, stroke: "#000000", strokeW: 0, strokeOn: false, dash: false };

  const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));

  /* =============================== the tree (pure) =============================== */
  /** 2.442.0: a FRAME (CorelDRAW's PowerClip - pcframes.js) holds layers like a group: a closed shape with L.frame */
  const isFrameL = (L) => !!(L && L.frame && L.type === "shape");
  /** flat bottom-to-top layers -> [{L, kids}] bottom-to-top (a layer whose parent is gone lands at the root) */
  function toTree(layers) {
    const byId = new Map(), root = [];
    for (const L of layers) byId.set(L.id, { L, kids: [] });
    for (const L of layers) {
      const n = byId.get(L.id), p = L.parent != null ? byId.get(L.parent) : null;
      if (p && (p.L.type === "group" || isFrameL(p.L)) && p !== n) p.kids.push(n); else { if (L.parent != null && !p) L.parent = null; root.push(n); }
    }
    return root;
  }
  /** the tree back to the flat array: a group's (a frame's) children (bottom-up) right BELOW it */
  function fromTree(nodes, out) {
    out = out || [];
    for (const n of nodes) { if (n.kids.length) fromTree(n.kids, out); out.push(n.L); }
    return out;
  }
  const normalize = (layers) => fromTree(toTree(layers));
  function findNode(nodes, id, parent) {
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].L.id === id) return { list: nodes, i, parent: parent || null };
      const r = findNode(nodes[i].kids, id, nodes[i]); if (r) return r;
    }
    return null;
  }
  function descendants(layers, id) {
    const r = findNode(toTree(layers), id); const out = [];
    const walk = (n) => { for (const k of n.kids) { out.push(k.L); walk(k); } };
    if (r) walk(r.list[r.i]);
    return out;
  }
  function depth(layers, L) {
    let d = 0, p = L.parent; const byId = new Map(layers.map((x) => [x.id, x]));
    while (p != null && byId.has(p) && d < 50) { d++; p = byId.get(p).parent; }
    return d;
  }
  /** one step up (dir > 0) / down (dir < 0) among its siblings; past the end of a group it leaves the group */
  function move(layers, id, dir) {
    const T = toTree(layers), r = findNode(T, id); if (!r) return layers;
    const { list, i, parent } = r, node = list[i];
    if (dir > 0 && i < list.length - 1) { list.splice(i, 1); list.splice(i + 1, 0, node); }
    else if (dir < 0 && i > 0) { list.splice(i, 1); list.splice(i - 1, 0, node); }
    else if (parent && isFrameL(parent.L)) return layers;   // 2.821.0 (Tim: "layers inside a frame will be moved inside the frame group"): they stay in their frame
    else if (parent) {                                   // out of the group, just above / below it
      const pr = findNode(T, parent.L.id);
      list.splice(i, 1);
      pr.list.splice(dir > 0 ? pr.i + 1 : pr.i, 0, node);
      node.L.parent = parent.L.parent != null ? parent.L.parent : null;
    } else return layers;
    return fromTree(T);
  }
  /** to the top (dir > 0) / bottom of its sibling list */
  function moveEnd(layers, id, dir) {
    const T = toTree(layers), r = findNode(T, id); if (!r) return layers;
    const node = r.list.splice(r.i, 1)[0];
    if (dir > 0) r.list.push(node); else r.list.unshift(node);
    return fromTree(T);
  }
  /** `L` into the list: above the layer `refId` (or as the top child of that group when `into`) */
  function insert(layers, L, refId, into) {
    const T = toTree(layers), r = refId != null ? findNode(T, refId) : null, node = { L, kids: [] };
    if (!r) { L.parent = null; T.push(node); return fromTree(T); }
    const ref = r.list[r.i];
    if (into && (ref.L.type === "group" || isFrameL(ref.L))) { L.parent = ref.L.id; ref.kids.push(node); }
    else { L.parent = r.parent ? r.parent.L.id : null; r.list.splice(r.i + 1, 0, node); }
    return fromTree(T);
  }
  /** put the layers `ids` (siblings, or anything - they are lifted out) into the new group `G`, where the top one was */
  function group(layers, ids, G) {
    const T = toTree(layers), set = new Set(ids);
    let at = null, nodes = [];
    const lift = (list, parent) => {
      for (let i = 0; i < list.length; i++) {
        if (set.has(list[i].L.id)) {
          const n = list.splice(i, 1)[0]; nodes.push(n);
          at = { list, i, parent }; i--;
          continue;
        }
        lift(list[i].kids, list[i]);
      }
    };
    lift(T, null);
    if (!at) return layers;
    const g = { L: G, kids: nodes };
    G.parent = at.parent ? at.parent.L.id : null;
    for (const n of nodes) n.L.parent = G.id;
    at.list.splice(Math.min(at.i, at.list.length), 0, g);
    return fromTree(T);
  }
  function ungroup(layers, gid) {
    const T = toTree(layers), r = findNode(T, gid); if (!r) return layers;
    const g = r.list[r.i]; if (g.L.type !== "group") return layers;
    for (const k of g.kids) k.L.parent = g.L.parent != null ? g.L.parent : null;
    r.list.splice(r.i, 1, ...g.kids);
    return fromTree(T);
  }
  /** a layer and everything in it removed */
  function remove(layers, id) {
    const drop = new Set([id, ...descendants(layers, id).map((L) => L.id)]);
    return layers.filter((L) => !drop.has(L.id));
  }
  /** shown on screen = it and every group it is in are visible */
  function shown(layers, L) {
    const byId = new Map(layers.map((x) => [x.id, x]));
    let x = L, n = 0;
    while (x && n++ < 60) { if (!x.visible) return false; x = x.parent != null ? byId.get(x.parent) : null; }
    return true;
  }

  /* ============================ snapshots (undo) - pure ============================ */
  const STRUCT = ["name", "visible", "opacity", "fillOpacity", "blend", "type", "parent", "clip", "label", "open"];
  const DEEP = ["control", "locks", "styles", "transp", "adj", "text", "shape", "fill", "vmask", "smart", "frame", "artboard", "dimg", "dimPart", "l3d", "sketch", "bscene", "doc", "cal"];   // 2.846.0: + a booking calendar (pccalendar.js)   // 2.811.0: + a document frame (pcdoctext.js)   // 2.542.0: + a Blender layer's scene (pcblendlayer.js)   // 2.462.0: + a sketch layer's sketch (pcsketch.js)   // 2.460.0: + a 3D layer (pc3d.js)   // 2.457.0: + a dimension group and its parts (pcdimgroup.js)   // 2.442.0: + a frame (pcframes.js)   // 2.422.0: + a smart object's settings (pcsmart.js)   // 2.421.0: + the vector mask (pcpath.js)
  DEEP.push("webVideo");   // 2.853.0: + a 🎬 web film (pcwebai.js)
  DEEP.push("vars");       // 3.74.0: + a layer's variables (pcdatasets.js)
  DEEP.push("vblend");     // 3.97.0: + a blend (pcblend.js)
  DEEP.push("lpaint");     // 3.114.0: + a Live Paint group's fills (pclivepaint.js)
DEEP.push("sym");        // 3.94.0: + vector symmetry (pcvsym.js)
  DEEP.push("vp");         // 3.370.0: a type / shape layer kept ON a vanishing-point plane (pcvanish.js drawLive) comes back on undo
  DEEP.push("repeat");     // 3.76.0: + a pattern's settings (pcrepeat.js - its 3D path too) come back on undo
  DEEP.push("wrap", "ground", "groundShadow");   // 3.513.0 (the audit): text wrap, a layer standing on the ground, and which layer is its shadow
  const REF = ["symbol"];  // 3.513.0: a symbol copy's link - never changed in place, so kept by reference (its def can hold pictures): "Break Symbol Link" and "Update copies" come back on undo
  function snapLayer(L) {
    const s = { L };
    for (const k of REF) s[k] = L[k];
    for (const k of STRUCT) s[k] = L[k];
    for (const k of DEEP) s[k] = clone(L[k]);
    s.mask = L.mask || null;
    s.fmask = L.fmask || null;                       // 2.422.0: a smart object's filter mask (kept by reference, like the mask)
    s.maskProps = L.mask ? { on: L.mask.on, density: L.mask.density, feather: L.mask.feather, linked: L.mask.linked } : null;
    return s;
  }
  function putLayer(s) {
    const L = s.L;
    for (const k of REF) { if (s[k] === undefined) delete L[k]; else L[k] = s[k]; }
    for (const k of STRUCT) L[k] = s[k];
    for (const k of DEEP) L[k] = clone(s[k]);
    L.mask = s.mask || null;
    L.fmask = s.fmask || null;
    if (L.mask && s.maskProps) Object.assign(L.mask, s.maskProps);
    return L;
  }

  /* ============================ text / shape / fill drawing ============================ */
  const FONT_STACK = { Arial: "Arial, Helvetica, sans-serif", Helvetica: "Helvetica, Arial, sans-serif", Georgia: "Georgia, serif",
    "Times New Roman": "'Times New Roman', Times, serif", Verdana: "Verdana, sans-serif", "Courier New": "'Courier New', monospace",
    Impact: "Impact, 'Arial Black', sans-serif", "Trebuchet MS": "'Trebuchet MS', sans-serif", "Segoe UI": "'Segoe UI', system-ui, sans-serif",
    "Comic Sans MS": "'Comic Sans MS', cursive", serif: "serif", "sans-serif": "sans-serif", monospace: "monospace" };
  /* 3.66.0: a variable font's text is drawn with its own face - the family's file with the axes pinned (pcvfont.js);
     while that face loads, or for any other font, the family itself as before */
  const fontCss = (t) => { const V = root.PCVFont, a = V && V.alias ? V.alias(t) : null;
    return `${t.italic ? "italic " : ""}${t.weight || 400} ${Math.max(1, t.size)}px ${a ? `"${a}", ` : ""}${FONT_STACK[t.font] || `'${String(t.font || "Arial").replace(/'/g, "")}', sans-serif`}`; };
  /** 2.604.0: a text's own 2 x 2 matrix [a, b, c, d] (canvas order) round its centre - turned (t.rot, degrees) then the
   *  rest of a transform type keeps as type: t.xm (a skew / a stretch / a flip, the Move tool's side handles) - or null */
  function textMat(t) {
    const a = +(t && t.rot) || 0, X = t && Array.isArray(t.xm) && t.xm.length === 4 && t.xm.every((v) => isFinite(+v)) ? t.xm.map(Number) : null;
    if (!a && !X) return null;
    const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), R = [c, s, -s, c];
    if (!X) return R;
    return [R[0] * X[0] + R[2] * X[1], R[1] * X[0] + R[3] * X[1], R[0] * X[2] + R[2] * X[3], R[1] * X[2] + R[3] * X[3]];
  }
  /** 2.452.0: a TURNED text (t.rot, degrees - the Move tool's rotate handles) - the box round its turned corners
   *  (2.604.0: and skewed / stretched - textMat) */
  function textBox(t, g) {
    if (t && t.mesh && t._wbox) return t._wbox;                // 2.608.0: a warp grid's bounds (pclivewarp.js)
    const b = textBox0(t, g), M = textMat(t);
    if (!M) return b;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => [cx + M[0] * (x - cx) + M[2] * (y - cy), cy + M[1] * (x - cx) + M[3] * (y - cy)]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
    return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
  }
  /** a text layer's box in picture px, not turned (approximate without a canvas: 0.55 em per character) */
  function textBox0(t, g) {
    if (root.PCRuns && root.PCRuns.owns(t)) return root.PCRuns.box(t, g);   // 2.449.0: per-letter settings (pcruns.js)
    if (root.PCText && root.PCText.wants(t)) return root.PCText.box(t, g);   // 2.397.0: path / warp / vertical / 3D (pctext.js)
    if (root.PCType && root.PCType.owns(t)) return root.PCType.box(t, g);    // 2.426.0: scales, indents, paragraph text (pctype.js)
    const lines = String(t.str || "").split("\n"), lh = t.size * (t.leading || 1.2);
    let w = 0;
    // 2.602.0 (Tim: "make the select tool fit the text that is typed dynamically"): measured in the TEXT'S font and
    // tracking - the layer's context still had the canvas default (10px sans-serif), so every box (the typing frame, the
    // Move tool's handles, Align, a click's hit test) was far too narrow for the letters
    if (g && g.measureText) {
      g.save(); g.font = fontCss(t);
      if ("letterSpacing" in g) g.letterSpacing = ((t.tracking || 0) / 1000 * t.size).toFixed(2) + "px";
      for (const ln of lines) w = Math.max(w, g.measureText(ln).width);
      g.restore();
    } else for (const ln of lines) w = Math.max(w, ln.length * t.size * (0.55 + (t.tracking || 0) / 1000));
    const x = t.align === "center" ? t.x - w / 2 : t.align === "right" ? t.x - w : t.x;
    return { x, y: t.y, w: Math.max(1, w), h: Math.max(lh, lines.length * lh) };
  }
  function drawText(g, t) {
    g.save();
    g.font = fontCss(t); g.fillStyle = t.color || "#000"; g.textBaseline = "top"; g.textAlign = t.align || "left";
    if ("letterSpacing" in g) g.letterSpacing = ((t.tracking || 0) / 1000 * t.size).toFixed(2) + "px";
    const lh = t.size * (t.leading || 1.2);
    String(t.str || "").split("\n").forEach((ln, i) => g.fillText(ln, t.x, t.y + i * lh));
    g.restore();
  }
  function shapePath(g, s) {
    if (s.kind === "path") { if (root.PCPath) root.PCPath.traceAll(g, s.path); else g.beginPath(); return; }   // 2.421.0: a pen-drawn / edited shape
    g.beginPath();
    const x = Math.min(s.x, s.x + s.w), y = Math.min(s.y, s.y + s.h), w = Math.abs(s.w), h = Math.abs(s.h);
    if (s.kind === "ellipse") g.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
    else if (s.kind === "line") { g.moveTo(s.x, s.y); g.lineTo(s.x + s.w, s.y + s.h); }
    else if (s.kind === "polygon" || s.kind === "triangle") {
      const n = s.kind === "triangle" ? 3 : Math.max(3, Math.min(64, s.sides || 5));
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; const px = x + w / 2 + Math.cos(a) * w / 2, py = y + h / 2 + Math.sin(a) * h / 2; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath();
    } else if (Array.isArray(s.radii) && s.radii.some((v) => v > 0) && typeof g.roundRect === "function") g.roundRect(x, y, w, h, s.radii.map((v) => Math.max(0, Math.min(+v || 0, w / 2, h / 2))));   // 2.439.0: each corner its own
    else if (s.radius > 0 && typeof g.roundRect === "function") g.roundRect(x, y, w, h, Math.min(s.radius, w / 2, h / 2));
    else g.rect(x, y, w, h);
  }
  function drawShape(g, s) {
    if (s && s.appear && root.PCAppear && root.PCAppear.draw(g, s, drawShape0)) { if (s.tfill && s.tfill.on && root.PCTextFill) root.PCTextFill.fillShape(g, s, drawShape0); return; }   // 3.116.0: several fills / outlines (pcappear.js)
    drawShape0(g, s);
    if (s.tfill && s.tfill.on && root.PCTextFill) root.PCTextFill.fillShape(g, s, drawShape0);   // 2.608.0: the shape filled with text (pctextfill.js)
  }
  function drawShape0(g, s) {
    if (s.kind === "path") { if (root.PCPath) { g.save(); root.PCPath.drawPathShape(g, s); g.restore(); } return; }
    g.save(); shapePath(g, s);
    if (s.kind !== "line" && s.fillOn !== false) { g.fillStyle = s.fillGrad || s.meshFill ? gradStyle(g, s, { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) }) : s.fill || "#000"; g.fill(); }
    const sw = s.kind === "line" ? Math.max(1, s.strokeW || 4) : (s.strokeOn ? s.strokeW || 0 : 0);
    if (sw > 0) {
      g.lineWidth = sw; g.strokeStyle = s.kind === "line" ? (s.strokeOn ? s.stroke : s.fill) || "#000" : s.stroke || "#000";
      g.lineJoin = "round"; g.lineCap = "round";
      if (s.dash && g.setLineDash) g.setLineDash([sw * 3, sw * 2]);
      g.stroke();
    }
    g.restore();
  }
  /** 2.821.0: a vector shape's gradient fill (shape.fillGrad) as a canvas style over `box` - {type linear | radial | angle |
   *  reflected | diamond, x0, y0, x1, y1 (the Gradient tool's drag, picture px) | angle (no drag: across the box), css
   *  [[t, "rgba()"]] | stops [{t, c, a}] | c1 / c2}. Shapes, paths and vector lines all fill with it (pcpath / pcbezier). */
  /** 2.830.0: the fade point - p (0..1 along the line) -> how far between the colours: p ^ (ln 0.5 / ln mid), so at `mid` it is
   *  half way (CorelDRAW's midpoint slider) */
  function midEase(p, mid) { const m = Math.max(0.02, Math.min(0.98, mid == null ? 0.5 : +mid)), q = Math.max(0, Math.min(1, p)); return Math.abs(m - 0.5) < 1e-6 ? q : Math.pow(q, Math.log(0.5) / Math.log(m)); }
  const rgbaOf = (c) => { const s = String(c).trim(); let m = /^#([0-9a-f]{6})$/i.exec(s); if (m) { const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; } m = /rgba?\(([^)]+)\)/i.exec(s); if (m) { const v = m[1].split(",").map(parseFloat); return [v[0] || 0, v[1] || 0, v[2] || 0, v[3] == null || isNaN(v[3]) ? 1 : v[3]]; } return [0, 0, 0, 1]; };
  /** [[t, css]] sampled again so the half-way colour lands at `mid` */
  function midStops(stops, mid, n) {
    const st = stops.map(([t, c]) => [+t, rgbaOf(c)]).sort((a, b) => a[0] - b[0]), N = n || 24, out = [];
    const at = (s) => { if (s <= st[0][0]) return st[0][1]; for (let i = 1; i < st.length; i++) if (s <= st[i][0]) { const a = st[i - 1], b = st[i], u = (s - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1].map((v, k) => v + (b[1][k] - v) * u); } return st[st.length - 1][1]; };
    for (let k = 0; k <= N; k++) { const p = k / N, c = at(midEase(p, mid)); out.push([p, `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${+c[3].toFixed(4)})`]); }
    return out;
  }
  function gradStyle(g, s, box) {
    if (s && s.meshFill && root.PCMeshFill) { const M = root.PCMeshFill.style(g, s, box); if (M) return M; }   // 3.99.0: a mesh fill (pcmeshfill.js)
    const gr = s && s.fillGrad; if (!gr || !g.createLinearGradient) return (s && s.fill) || "#000";
    const b = box && box.w > 0 && box.h > 0 ? box : { x: 0, y: 0, w: 1, h: 1 }, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let x0, y0, x1, y1;
    if (gr.x0 != null && gr.x1 != null) { x0 = +gr.x0; y0 = +gr.y0; x1 = +gr.x1; y1 = +gr.y1; }
    else { const a = (+gr.angle || 0) * Math.PI / 180, r = Math.abs(b.w * Math.cos(a)) / 2 + Math.abs(b.h * Math.sin(a)) / 2; x0 = cx - Math.cos(a) * r; y0 = cy + Math.sin(a) * r; x1 = cx + Math.cos(a) * r; y1 = cy - Math.sin(a) * r; }
    const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0)), type = gr.type || "linear";
    let stops = Array.isArray(gr.css) && gr.css.length > 1 ? gr.css.map(([t, c]) => [+t, c])
      : Array.isArray(gr.stops) && gr.stops.length > 1 ? gr.stops.map((q) => { const n = parseInt(String(q.c || "#000000").slice(1), 16) || 0; return [+q.t || 0, `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${q.a == null ? 1 : q.a})`]; })
      : [[0, gr.c1 || s.fill || "#000"], [1, gr.c2 || "#fff"]];
    if (gr.mid != null && Math.abs(gr.mid - 0.5) > 1e-3) stops = midStops(stops, gr.mid);   // 2.830.0: the fade point (the slider on the line)
    // 3.91.0: rectangular / diamond fills and repeated / mirrored ones, pixel by pixel (pcfillnodes.js)
    const FN = root.PCFillNodes;
    if (FN && FN.squashed && FN.squashed(gr) && FN.needsPixels(gr)) { const P = FN.patternStyle(g, b, { x0, y0, x1, y1, aspect: gr.aspect, skew: gr.skew }, stops, type, gr.repeat); if (P) return P; }   // 3.109.0: a squashed / skewed fill
    if (FN && FN.needsPixels(gr)) { const P = FN.patternStyle(g, b, { x0, y0, x1, y1 }, stops, type, gr.repeat); if (P) return P; }
    let G;
    if (type === "radial" || type === "diamond") G = g.createRadialGradient(x0, y0, 0, x0, y0, len);
    else if (type === "angle" && g.createConicGradient) G = g.createConicGradient(Math.atan2(y1 - y0, x1 - x0), x0, y0);
    else if (type === "reflected") { G = g.createLinearGradient(2 * x0 - x1, 2 * y0 - y1, x1, y1); stops = stops.map(([t, c]) => [0.5 - t / 2, c]).reverse().concat(stops.map(([t, c]) => [0.5 + t / 2, c])); }
    else G = g.createLinearGradient(x0, y0, x1, y1);
    for (const [t, c] of stops) { try { G.addColorStop(Math.max(0, Math.min(1, t)), c); } catch (e) { /* a bad colour */ } }
    return G;
  }
  function drawFill(g, f, W, H) {
    if (f && f.kind === "pattern") {                      // 2.437.0: a pattern from the library (pcpattern.js), tiled at its scale
      const P = root.PCPattern, t = P && P.scaled ? P.scaled(f.pattern, f.scale) : null;
      if (t) { const pat = g.createPattern(t, "repeat"); if (pat.setTransform && (f.ox || f.oy) && root.DOMMatrix) pat.setTransform(new root.DOMMatrix().translate(f.ox || 0, f.oy || 0)); g.fillStyle = pat; }
      else g.fillStyle = "rgba(128,128,128,0.35)";      // still loading (the layer is drawn again when it is in)
      g.fillRect(0, 0, W, H); return;
    }
    if (!f || f.kind !== "gradient") { g.fillStyle = (f && f.color) || "#808080"; g.fillRect(0, 0, W, H); return; }
    const a = ((f.angle == null ? 90 : f.angle) * Math.PI) / 180, cx = W / 2, cy = H / 2;
    const r = Math.abs(W * Math.cos(a)) / 2 + Math.abs(H * Math.sin(a)) / 2;
    const grd = f.style === "radial" ? g.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) / 2)
      : g.createLinearGradient(cx - Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a) * r, cy - Math.sin(a) * r);
    if (Array.isArray(f.stops) && f.stops.length > 1) gradStopsInto(grd, f.stops);   // 2.434.0: the Gradient Editor's stops
    else { grd.addColorStop(0, f.c1 || "#000"); grd.addColorStop(1, f.c2 || "#fff"); }
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
  }
  /** [{t, c "#rrggbb", a}] onto a canvas gradient (2.434.0) */
  function gradStopsInto(grd, stops) {
    for (const s of stops) {
      const n = parseInt(String(s.c || "#000000").slice(1), 16) || 0, a = s.a == null ? 1 : Math.max(0, Math.min(1, +s.a));
      grd.addColorStop(Math.max(0, Math.min(1, +s.t || 0)), `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`);
    }
  }
  /** a text / shape / fill layer's pixels redrawn from its settings into L.canvas */
  /** a layer drawn from its settings (re-drawn after an undo / a size change): text, shape, fill, smart object */
  const isLive = (L) => !!L && (L.type === "text" || L.type === "shape" || L.type === "fill" || L.type === "smart" || L.type === "sketch" || L.type === "doc");   // 2.811.0: + doc   // 2.462.0: + a sketch (pcsketch.js)
  function rasterize(L) {
    const c = L.canvas, g = c && c.getContext ? c.getContext("2d") : null; if (!g) return;
    if (L.type === "smart") { if (L.smart && root.PCSmart) root.PCSmart.render(L); return; }   // 2.422.0: from its source (cached)
    // 2.608.0: a WARP GRID on a text / shape layer (pclivewarp.js): its plain picture (painted only when it changed) warped
    if (root.PCLiveWarp && root.PCLiveWarp.on(L) && root.PCLiveWarp.draw(L, () => paint(L, g, c))) { if (L.sym && root.PCVSym) root.PCVSym.replicate(L, c); L.ver = (L.ver || 0) + 1; return; }
    // 3.370.0 (Tim: "when press enter it puts the text in the right position, but edit in place stops working and the vp grid
    // dissappears"): a type / shape layer applied onto a vanishing-point plane stays live - drawn flat, then put onto its plane
    if (L.vp && root.PCVanish && root.PCVanish.drawLive && root.PCVanish.drawLive(L, (g2, c2) => paint(L, g2, c2))) { L.ver = (L.ver || 0) + 1; return; }
    paint(L, g, c);
    if (L.vblend && root.PCBlend) root.PCBlend.draw(g, L);   // 3.97.0: a blend - the shapes between its two ends (pcblend.js)
    if (L.sym && root.PCVSym) root.PCVSym.replicate(L, c);   // 3.94.0: vector symmetry - the mirror copies (pcvsym.js)
    if (L.lpaint && root.PCLivePaint) root.PCLivePaint.draw(g, L);   // 3.114.0: a Live Paint group's fills (pclivepaint.js)
    if (L.type === "shape" && !L.lpaint && root.PCLivePaint && root.PCLivePaint.member) root.PCLivePaint.member(g, L, c);   // 3.115.0: a shape in a Live Paint group whose edges have their own look
    if (L.type === "text" && L.text && L.text.appear && root.PCAppear && root.PCAppear.textStack) root.PCAppear.textStack(L, c);   // 3.117.0: a type layer's appearance stack (pcappear.js)
    L.ver = (L.ver || 0) + 1;
  }
  function paint(L, g, c) {
    g.clearRect(0, 0, c.width, c.height);
    // 3.49.0: DYNAMIC TEXT - paragraph text with t.dyn takes the size that fills its box (pctype.js fitTo) before it is drawn
    if (L.type === "text" && L.text && L.text.dyn && L.text.box && root.PCType && root.PCType.fitTo) {
      try { const s = root.PCType.fitTo(L.text, g); if (isFinite(s) && Math.abs(s - (+L.text.size || 0)) > 0.01) L.text.size = s; } catch (e) { /* drawn at its size */ }
    }
    if (L.type === "text" && L.text) {
      const fxDone = () => { if (root.PCLiveWarp) root.PCLiveWarp.dirty(L); rasterize(L); try { root.dispatchEvent(new root.CustomEvent("h3textfx", { detail: { id: L.id } })); } catch (e) { /* jsdom */ } };
      // 2.607.0: a preset on a WARPED / 3D / circle / path / vertical / panel-styled text - kept (pcfxshape.js)
      if (L.text.fx && root.PCFxShape && root.PCFxShape.shaped(L.text) && root.PCFxShape.draw(g, L.text, "pc:" + L.id, fxDone)) { /* drawn */ }
      else if (root.PCRuns && root.PCRuns.owns(L.text)) root.PCRuns.draw(g, L.text);   // 2.449.0: per-letter settings (pcruns.js)
      else if (root.PCText && root.PCText.wants(L.text)) root.PCText.draw(g, L.text);
      // 2.411.0: a TEXT EFFECT PRESET (static/textfx.js) - live: a quick picture now, the sharp one when typing pauses
      else if (L.text.fx && root.H3TextFx && root.H3TextFx.drawText(g, L.text, "pc:" + L.id, fxDone)) { /* drawn */ }
      else if (root.PCType && root.PCType.owns(L.text)) root.PCType.draw(g, L.text);   // 2.426.0: Character / Paragraph panels, paragraph text (pctype.js)
      else drawText(g, L.text);
      // 2.452.0: a turned text (the Move tool's rotate handles): drawn straight, then turned round its own centre
      // 2.604.0: + skewed / stretched / flipped (t.xm - the side handles) - textMat, still type
      const M = textMat(L.text);
      if (M) {
        const b = textBox0(L.text, g), cx = b.x + b.w / 2, cy = b.y + b.h / 2, d = c.ownerDocument;
        const t = d ? d.createElement("canvas") : new root.OffscreenCanvas(c.width, c.height); t.width = c.width; t.height = c.height;
        t.getContext("2d").drawImage(c, 0, 0);
        g.save(); g.clearRect(0, 0, c.width, c.height); g.translate(cx, cy); g.transform(M[0], M[1], M[2], M[3], 0, 0); g.translate(-cx, -cy); g.imageSmoothingQuality = "high"; g.drawImage(t, 0, 0); g.restore();
      }
    }
    else if (L.type === "shape" && L.shape) { if (L.shape.kind === "path" && root.PCPath) root.PCPath.fitShape(L.shape); drawShape(g, L.shape); }
    else if (L.type === "fill") drawFill(g, L.fill, c.width, c.height);
    else if (L.type === "sketch" && L.sketch && root.PCSketch) root.PCSketch.draw(g, L.sketch);
    else if (L.type === "doc" && L.doc && root.PCDocText) root.PCDocText.draw(g, L);   // 2.811.0: a document frame (pcdoctext.js)   // 2.462.0: a sketch layer
  }

  /* ================================ the compositor ================================ */
  const copyOf = (env, src, W, H) => { const c = env.newCanvas(W, H); c.getContext("2d").drawImage(src, 0, 0); return c; };
  /** the mask as an ALPHA canvas (white = shown), density + feather applied; cached per mask version */
  function maskAlpha(L, env, W, H) {
    const M = L.mask; if (!M || M.on === false || !M.canvas) return null;
    const src = (env.maskSrc && env.maskSrc(L)) || M.canvas;
    const key = `${M.ver || 0}|${M.density == null ? 1 : M.density}|${M.feather || 0}|${W}x${H}`;
    if (src === M.canvas && M._a && M._key === key) return M._a;
    const t = env.newCanvas(W, H), tg = t.getContext("2d");
    tg.drawImage(src, 0, 0);
    const d = tg.getImageData(0, 0, W, H), D = M.density == null ? 1 : M.density;
    for (let i = 0; i < d.data.length; i += 4) {
      const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; d.data[i + 3] = Math.round(255 - (255 - lum) * D);
    }
    tg.putImageData(d, 0, 0);
    let out = t;
    if (M.feather > 0) { out = env.newCanvas(W, H); const og = out.getContext("2d"); og.filter = `blur(${M.feather}px)`; og.drawImage(t, 0, 0); og.filter = "none"; }
    if (src === M.canvas) { M._a = out; M._key = key; }
    return out;
  }
  function masked(env, L, content, W, H) {
    const m = maskAlpha(L, env, W, H);
    // 2.421.0: + the VECTOR mask (a path - pcpath.js), on top of the pixel mask
    const v = L.vmask && L.vmask.on !== false && root.PCPath ? root.PCPath.vmaskAlpha(L, W, H, env.newCanvas) : null;
    // 2.830.0: + the TRANSPARENCY GRADIENT (pctransp.js - L.transp: from x % to y % opacity along a line, its fade point)
    let tp = L.transp && L.transp.on !== false && root.PCTransp ? root.PCTransp.alphaFor(env, L, content, W, H) : null;
    // 3.92.0: a vector shape's fill only / outline only - the shape drawn again with just that part faded (pctransp.js)
    const tc = tp && root.PCTransp.contentFor ? root.PCTransp.contentFor(env, L, tp, W, H) : null;
    if (tc) { content = tc; tp = null; }
    if (!m && !v && !tp) return content;
    const c = copyOf(env, content, W, H), g = c.getContext("2d");
    g.globalCompositeOperation = "destination-in"; if (m) g.drawImage(m, 0, 0); if (v) g.drawImage(v, 0, 0); if (tp) g.drawImage(tp, 0, 0); g.globalCompositeOperation = "source-over";
    return c;
  }
  // 2.411.0: styles.shadows = MORE drop shadows (a PSD text effect stacks 5 - 8 of them)
  const hasStyles = (L) => !!(L.styles && Object.entries(L.styles).some(([k, s]) => (k === "shadows" ? Array.isArray(s) && s.some((x) => x && x.on) : s && s.on)));
  /** content tinted one colour where it is (its silhouette) */
  function silhouette(env, content, color, W, H) {
    const c = copyOf(env, content, W, H), g = c.getContext("2d");
    g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
    return c;
  }
  function inverse(env, content, color, W, H) {
    const c = env.newCanvas(W, H), g = c.getContext("2d");
    g.fillStyle = color; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out"; g.drawImage(content, 0, 0); g.globalCompositeOperation = "source-over";
    return c;
  }
  /** grow a silhouette by r px (round): copies around a circle */
  function dilate(env, sil, r, W, H) {
    const c = env.newCanvas(W, H), g = c.getContext("2d");
    g.drawImage(sil, 0, 0);
    if (r <= 0) return c;
    const rings = r > 4 ? [r, r * 0.66, r * 0.33] : [r];
    for (const rr of rings) { const n = Math.max(8, Math.min(48, Math.round(rr * 4))); for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; g.drawImage(sil, Math.cos(a) * rr, Math.sin(a) * rr); } }
    return c;
  }
  /** 3.602.0: A LAYER'S STYLES ARE KEPT while its pixels and its settings stay the same (on the screen only). A soft glow or shadow on a big page is a
   *  blur of the whole page: four of them took 1.5 s for EVERY redraw. The pixels are compared by a hash of all of them, so nothing old is ever shown.
   *  Kept: the styles below (the others read more than the layer: puzzle, mirror, patterns, contour); never text (its stroke gets sharper later). */
  const KEEP_ST = new Set(["outerGlow", "innerGlow", "innerShadow", "shadow", "shadows", "stroke", "bevel", "satin", "colorOverlay", "gradientOverlay"]), KEEP_MAX = 384 * 1048576;
  let keptSt = new Map();   // layer -> {key, c}, the oldest use first
  const pixelHash = (c, W, H) => { const d = new Uint32Array(c.getContext("2d").getImageData(0, 0, W, H).data.buffer); let a = 2166136261, b = 5381; for (let i = 0; i < d.length; i++) { a = Math.imul(a ^ d[i], 16777619); b = Math.imul(b, 33) ^ d[i]; } return (a >>> 0).toString(36) + "." + (b >>> 0).toString(36); };
  const keepable = (env, L, W, H) => !!(env.screen && W * H > 2e6 && L.type !== "text" && !(env.live && env.live.id === L.id) && L.styles && Object.keys(L.styles).every((k) => { const v = L.styles[k]; return KEEP_ST.has(k) || !v || (Array.isArray(v) ? !v.length : !v.on); }));
  function styled(env, L, content, W, H) {
    const fo = L.fillOpacity == null ? 1 : L.fillOpacity;
    if (!hasStyles(L) && fo >= 1) return content;
    if (!keepable(env, L, W, H)) return styledNow(env, L, content, W, H);
    let key; try { key = [W, H, fo, JSON.stringify(L.styles), pixelHash(content, W, H)].join("|"); } catch (e) { return styledNow(env, L, content, W, H); }
    let k = keptSt.get(L);
    if (!k || k.key !== key) k = { key, c: styledNow(env, L, content, W, H) };
    keptSt.delete(L); keptSt.set(L, k);
    while (keptSt.size > 1 && keptSt.size * W * H * 4 > KEEP_MAX) keptSt.delete(keptSt.keys().next().value);
    return k.c;
  }
  function styledNow(env, L, content, W, H) {
    const fo = L.fillOpacity == null ? 1 : L.fillOpacity;
    const st = L.styles || {}, out = env.newCanvas(W, H), g = out.getContext("2d");
    const PZ = root.PCPuzzle, pz = st.puzzle;                                 // 3.329.0: 🧩 puzzle pieces (pcpuzzle.js) - the removed ones cut out FIRST: a clean hole the drop shadow falls into
    const pzSrc = content;                                                    // 3.331.0: 🪟 the uncut layer - stained glass keeps its lead round a pane taken out
    if (PZ && pz && pz.on && PZ.cutContent) content = PZ.cutContent(env, L, content, pz, W, H);
    const blurOf = (px) => (px > 0 ? `blur(${(px / 2).toFixed(1)}px)` : "none");
    const shs = (Array.isArray(st.shadows) ? st.shadows.slice().reverse() : []).concat(st.shadow ? [st.shadow] : []);
    const ST = root.PCShadowTool;
    for (const s1 of shs) {
      if (!s1 || !s1.on) continue;
      // 3.93.0: a perspective shadow / a feather direction (pcshadowtool.js castShadow) - else the plain offset blur as before
      if (ST && ST.castShadow && s1.fedge && s1.fedge !== "linear" && !((s1.persp && s1.persp.on) || (s1.fdir && s1.fdir !== "average"))) { g.save(); g.globalAlpha = s1.opacity == null ? 0.75 : s1.opacity; g.drawImage(ST.castShadow(env, silhouette(env, content, s1.color || "#000", W, H), s1, W, H), 0, 0); g.restore(); continue; }   // 3.110.0: a feather edge
      if (ST && ST.castShadow && ((s1.persp && s1.persp.on) || (s1.fdir && s1.fdir !== "average"))) {
        g.save(); g.globalAlpha = s1.opacity == null ? 0.75 : s1.opacity; g.drawImage(ST.castShadow(env, silhouette(env, content, s1.color || "#000", W, H), s1, W, H), 0, 0); g.restore();
        continue;
      }
      const a = (s1.angle || 0) * Math.PI / 180, dx = -Math.cos(a) * (s1.distance || 0), dy = Math.sin(a) * (s1.distance || 0);
      g.save(); g.globalAlpha = s1.opacity == null ? 0.75 : s1.opacity; g.filter = blurOf(s1.size); g.drawImage(silhouette(env, content, s1.color || "#000", W, H), dx, dy); g.restore();
    }
    const RF = root.PCReflect, rf = st.reflection;                            // 3.286.0: 🪞 Mirror / 🌊 Water - the layer mirrored under itself (pcreflect.js)
    if (RF && rf && rf.on && rf.kind !== "gloss") { const mc = RF.mirrorCanvas(env, content, rf, W, H, L); if (mc) g.drawImage(mc, 0, 0); }
    const bk = st.blockShadow;                                                // 3.93.0: the block shadow (solid, swept)
    if (bk && bk.on && bk.depth > 0 && ST && ST.blockShadow) g.drawImage(ST.blockShadow(env, silhouette(env, content, bk.color || "#333333", W, H), bk, W, H), 0, 0);
    const og = st.outerGlow;
    if (og && og.on) {
      const sil = silhouette(env, content, og.color || "#ffffbe", W, H);
      g.save(); g.globalAlpha = og.opacity == null ? 0.75 : og.opacity; g.filter = blurOf(og.size); g.globalCompositeOperation = "screen";
      g.drawImage(sil, 0, 0); g.drawImage(sil, 0, 0); g.restore();
    }
    const ctr = st.contour, CB = root.PCBlend;                               // 3.97.0: contour rings (pcblend.js) - outside behind the content
    const ctrC = ctr && ctr.on && CB && CB.contourCanvas ? CB.contourCanvas(env, content, ctr, W, H) : null;
    if (ctrC && ctr.dir !== "inside" && ctr.dir !== "center") g.drawImage(ctrC, 0, 0);
    // the content (fill opacity) with its overlays - 2.397.0: pcstyles.js (pattern / gradient / colour, blend modes)
    let body = content;
    const co = st.colorOverlay, go = st.gradientOverlay, PS = root.PCStyles;
    if (PS) body = PS.overlays(env, st, content, W, H);
    else if ((co && co.on) || (go && go.on)) {
      body = copyOf(env, content, W, H); const bg = body.getContext("2d");
      bg.globalCompositeOperation = "source-atop";
      if (go && go.on) {
        const a = (go.angle == null ? 90 : go.angle) * Math.PI / 180, r = Math.hypot(W, H) / 2;
        const grd = bg.createLinearGradient(W / 2 - Math.cos(a) * r, H / 2 + Math.sin(a) * r, W / 2 + Math.cos(a) * r, H / 2 - Math.sin(a) * r);
        grd.addColorStop(0, go.c1 || "#000"); grd.addColorStop(1, go.c2 || "#fff");
        bg.globalAlpha = go.opacity == null ? 1 : go.opacity; bg.fillStyle = grd; bg.fillRect(0, 0, W, H);
      }
      if (co && co.on) { bg.globalAlpha = co.opacity == null ? 1 : co.opacity; bg.fillStyle = co.color || "#f00"; bg.fillRect(0, 0, W, H); }
      bg.globalAlpha = 1; bg.globalCompositeOperation = "source-over";
    }
    g.save(); g.globalAlpha = fo; g.drawImage(body, 0, 0); g.restore();
    if (ctrC && (ctr.dir === "inside" || ctr.dir === "center")) g.drawImage(ctrC, 0, 0);   // 3.97.0: inside rings over it
    const sa = st.satin;                                                     // 2.397.0
    if (PS && sa && sa.on) { g.save(); g.globalAlpha = sa.opacity == null ? 0.5 : sa.opacity; g.globalCompositeOperation = PS.compOf(sa.blend || "multiply"); g.drawImage(PS.satinCanvas(env, content, sa, W, H), 0, 0); g.restore(); }
    for (const [k, off] of [["innerGlow", false], ["innerShadow", true]]) {
      const s = st[k]; if (!s || !s.on) continue;
      const a = (s.angle || 0) * Math.PI / 180, d = off ? (s.distance || 0) : 0;
      const t = env.newCanvas(W, H), tg = t.getContext("2d");
      tg.filter = blurOf(s.size); tg.drawImage(inverse(env, content, s.color || "#000", W, H), -Math.cos(a) * d, Math.sin(a) * d); tg.filter = "none";
      tg.globalCompositeOperation = "destination-in"; tg.drawImage(content, 0, 0);
      g.save(); g.globalAlpha = s.opacity == null ? 0.75 : s.opacity; if (!off) g.globalCompositeOperation = "screen"; g.drawImage(t, 0, 0); g.restore();
    }
    if (RF && rf && rf.on && rf.kind === "gloss") { const gc = RF.glossCanvas(env, content, rf, W, H); if (gc) g.drawImage(gc, 0, 0); }   // 3.286.0: ✨ Gloss - a sheen on the layer
    if (PZ && pz && pz.on && PZ.drawRelief) PZ.drawRelief(env, L, content, pz, W, H, g, pzSrc);   // 3.329.0: 🧩 each piece shaded as a real piece (Depth / Fillet / Light°) + the seams
    const bv = st.bevel;                                                     // 2.397.0: Bevel & Emboss
    if (PS && bv && bv.on && bv.style !== "stroke emboss") PS.drawBevel(env, L, content, bv, W, H, g);
    const sk = st.stroke;
    if (sk && sk.on && sk.size > 0) {
      const col = sk.color || "#f00", pos = sk.position || "outside";
      const ring = env.newCanvas(W, H), rg = ring.getContext("2d");
      const outR = pos === "outside" ? sk.size : pos === "center" ? sk.size / 2 : 0, inR = pos === "inside" ? sk.size : pos === "center" ? sk.size / 2 : 0;
      if (outR > 0) {
        // 2.411.0: env.dilate - the text effects draw the stroke from the letters' own outlines (exact, two draws)
        const dd = env.dilate ? env.dilate(content, outR, col) : null;
        rg.drawImage(dd || dilate(env, silhouette(env, content, col, W, H), outR, W, H), 0, 0);
        rg.globalCompositeOperation = "destination-out"; rg.drawImage(content, 0, 0); rg.globalCompositeOperation = "source-over";
      }
      if (inR > 0) {
        const t = silhouette(env, content, col, W, H), tg = t.getContext("2d");
        tg.globalCompositeOperation = "destination-in"; tg.drawImage(dilate(env, inverse(env, content, "#000", W, H), inR, W, H), 0, 0);
        rg.drawImage(t, 0, 0);
      }
      if (sk.fill === "gradient" && PS && PS.gradientFill) {                // 2.411.0: a gradient stroke
        rg.globalCompositeOperation = "source-in";
        rg.drawImage(PS.gradientFill(env, { stops: sk.stops, c1: sk.c1, c2: sk.c2, angle: sk.angle == null ? 90 : sk.angle, style: sk.style || "linear", scale: sk.scale || 100, reverse: !!sk.reverse },
          W, H, PS.alphaBox(content, W, H)), 0, 0);
        rg.globalCompositeOperation = "source-over";
      }
      g.save(); g.globalAlpha = sk.opacity == null ? 1 : sk.opacity; g.drawImage(ring, 0, 0); g.restore();
      // 2.411.0: STROKE EMBOSS - the bevel lights the stroke's ring (the letter and its stroke as one raised shape)
      if (PS && bv && bv.on && bv.style === "stroke emboss") {
        const un = copyOf(env, content, W, H); un.getContext("2d").drawImage(ring, 0, 0);
        const b = PS.bevelCanvases(env, L, un, Object.assign({}, bv, { style: "inner bevel" }), W, H);
        const clipTo = (c) => { const t = copyOf(env, c, W, H), tg = t.getContext("2d"); tg.globalCompositeOperation = "destination-in"; tg.drawImage(ring, 0, 0); return t; };
        PS.drawLit(g, clipTo(b.hi), clipTo(b.sh), bv);
      }
    }
    return out;
  }
  /** an adjustment layer re-colours `target` in place: through its mask, at its opacity */
  function applyAdjust(env, L, target, W, H, below, front) {
    if (!L.adj) return;
    const lights = L.adj.kind === "lights";   // 3.254.0: a live 💡 light layer (pclights.js through env.lights)
    if (lights ? !env.lights : !env.adjust) return;
    const g = target.getContext("2d"), d = g.getImageData(0, 0, W, H);
    const out = lights ? env.lights(L, d.data, below || null, front || null, W, H) : env.adjust(L.adj.kind, d.data, W, H, L.adj.params || {});
    if (!out) return;
    const m = maskAlpha(L, env, W, H), op = L.opacity == null ? 1 : L.opacity;
    if (!m && op >= 1) { for (let i = 0; i < out.length; i += 4) { d.data[i] = out[i]; d.data[i + 1] = out[i + 1]; d.data[i + 2] = out[i + 2]; } g.putImageData(d, 0, 0); return; }
    for (let i = 3; i < out.length; i += 4) out[i] = 255;           // the mix weight is the mask x opacity, never the alpha
    const t = env.newCanvas(W, H), tg = t.getContext("2d"), id = tg.createImageData(W, H);
    id.data.set(out); tg.putImageData(id, 0, 0);
    if (m) { tg.globalCompositeOperation = "destination-in"; tg.drawImage(m, 0, 0); }
    g.save(); g.globalAlpha = op; g.globalCompositeOperation = "source-atop"; g.drawImage(t, 0, 0); g.restore();
  }
  const isShown = (env, L) => L.visible !== false && !(env.skipControl && L.control);
  function contentOf(env, node, W, H) {
    const L = node.L;
    if (L.type === "group") {
      if (L.artboard && root.PCArtboards) return root.PCArtboards.content(env, node, W, H, renderList);   // 2.447.0: an artboard
      const c = env.newCanvas(W, H); renderList(env, node.kids, c, W, H); return c;
    }
    if (root.PCFrames && root.PCFrames.holds(node)) return root.PCFrames.content(env, node, W, H, renderList);   // 2.442.0: a frame and what is in it
    return env.srcFor(L);
  }
  function drawUnit(env, node, clips, acc, W, H) {
    const L = node.L;
    if (!isShown(env, L)) return;                           // a hidden base hides its clipped layers too
    const g = acc.getContext("2d");
    if (L.type === "adjust") { applyAdjust(env, L, acc, W, H); for (const c of clips) drawUnit(env, c, [], acc, W, H); return; }
    const blend = (!L.blend || L.blend === "normal") && L.shape && L.shape.overprint && root.PCSpotInk && root.PCSpotInk.opPreview && root.PCSpotInk.opPreview.on ? "multiply" : L.blend || (L.type === "group" ? "pass-through" : "normal");   // 3.111.0: + View ▸ Overprint Preview
    if (L.type === "group" && !L.artboard && blend === "pass-through" && !(L.mask && L.mask.on !== false) && (L.opacity == null || L.opacity >= 1) && !hasStyles(L)) {
      renderList(env, node.kids, acc, W, H);
      for (const c of clips) drawUnit(env, c, [], acc, W, H);
      return;
    }
    let content = masked(env, L, contentOf(env, node, W, H), W, H);
    if (clips.length) {
      const base = content;
      content = copyOf(env, base, W, H);
      const cg = content.getContext("2d");
      for (const c of clips) {
        const C = c.L; if (!isShown(env, C)) continue;
        if (C.type === "adjust") { applyAdjust(env, C, content, W, H); continue; }
        const cc = copyOf(env, styled(env, C, masked(env, C, contentOf(env, c, W, H), W, H), W, H), W, H), ccg = cc.getContext("2d");
        ccg.globalCompositeOperation = "destination-in"; ccg.drawImage(base, 0, 0);
        cg.save(); cg.globalAlpha = C.opacity == null ? 1 : C.opacity; cg.globalCompositeOperation = env.compositeOf(C.blend || "normal"); cg.drawImage(cc, 0, 0); cg.restore();
      }
    }
    const fin = styled(env, L, content, W, H);
    g.save(); g.globalAlpha = L.opacity == null ? 1 : L.opacity;
    g.globalCompositeOperation = env.compositeOf(blend === "pass-through" ? "normal" : blend);
    g.drawImage(fin, 0, 0); g.restore();
  }
  /** 3.254.0: a 💡 light layer set to light ALL layers: the layers above it stand in FRONT of the scene - they are drawn, then the
   *  whole lot is lit together, the light knowing which pixels are in front (lit with their own shape, casting shadows, hiding
   *  lights behind them) */
  const allLight = (env, L) => L.type === "adjust" && L.adj && L.adj.kind === "lights" && env.lights && isShown(env, L) && (L.adj.params || {}).scope !== "below";
  function renderList(env, nodes, acc, W, H) {
    for (let i = 0; i < nodes.length;) {
      if (allLight(env, nodes[i].L)) {
        const rest = nodes.slice(i + 1), below = copyOf(env, acc, W, H), fronts = [];
        for (let k = 0; k < rest.length;) {   // 3.255.0: each layer in front alone (a base + its clipped layers) - each its own distance
          let j = k + 1; while (j < rest.length && rest[j].L.clip) j++;
          if (isShown(env, rest[k].L)) { const c = env.newCanvas(W, H); renderList(env, rest.slice(k, j), c, W, H); fronts.push({ id: rest[k].L.id, canvas: c }); }
          k = j;
        }
        if (rest.length) renderList(env, rest, acc, W, H);
        applyAdjust(env, nodes[i].L, acc, W, H, below, fronts.length ? fronts : null);
        return;
      }
      const base = nodes[i], clips = [];
      let j = i + 1;
      while (j < nodes.length && nodes[j].L.clip) { clips.push(nodes[j]); j++; }
      drawUnit(env, base, clips, acc, W, H);
      i = j;
    }
  }
  /**
   * The composite of a document. doc = {w, h, layers}; env = {newCanvas(w, h), srcFor(L) -> the layer's pixels (the page
   * puts the live stroke / moved pixels in), maskSrc(L)? -> a live mask, adjust(kind, rgba, w, h, params) -> rgba,
   * compositeOf(blend), skipControl (the save / the AI: control layers are not part of the picture), into? (a canvas)}
   */
  function render(doc, env) {
    const W = doc.w, H = doc.h, acc = env.into || env.newCanvas(W, H);
    if (env.into) { const g = acc.getContext("2d"); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, H); }
    const tree = toTree(doc.layers);
    if (env.screen && keptSt.size) for (const L of [...keptSt.keys()]) if (!doc.layers.includes(L)) keptSt.delete(L);   // a closed document's are let go
    if (!liveRender(env, tree, acc, W, H)) renderList(env, tree, acc, W, H);
    return acc;
  }
  /** 3.602.0: WHILE ONE LAYER IS PAINTED OR MOVED nothing else changes - what is under it and what is over it are drawn once and kept
   *  for as long as the stroke / the move lasts (a poster with 120 layers drew all of them again for every move of the brush).
   *  env.live = {key: the stroke or the floating piece (an object), id: the layer}. What is over it is kept only when it is all plain
   *  (normal blend, no adjustment): then drawn as one picture it looks exactly the same. -> true when it drew the picture */
  const liveKept = typeof WeakMap === "function" ? new WeakMap() : null;
  const plainUnit = (n) => n.L.visible === false || (n.L.type !== "adjust" && !(n.L.shape && n.L.shape.overprint)
    && (!n.L.blend || n.L.blend === "normal" ? n.L.type !== "group" || !!n.L.blend || n.kids.every(plainUnit) : n.L.type === "group" && n.L.blend === "pass-through" && n.kids.every(plainUnit)));
  const holdsId = (n, id) => n.L.id === id || n.kids.some((k) => holdsId(k, id));
  function liveRender(env, tree, acc, W, H) {
    const v = env.live; if (!v || !v.key || !liveKept || tree.length < 3 || tree.some((n) => allLight(env, n.L))) return false;
    let a = tree.findIndex((n) => holdsId(n, v.id)); if (a < 0) return false;
    let b = a + 1; while (a > 0 && tree[a].L.clip) a--; while (b < tree.length && tree[b].L.clip) b++;
    const sig = [W, H, a, b].concat(tree.map((n) => [n.L.id, n.L.visible !== false, n.L.opacity, n.L.blend].join(":"))).join("|");
    let k = liveKept.get(v.key);
    if (!k || k.sig !== sig) {
      k = { sig, under: null, over: null }; liveKept.set(v.key, k);
      if (a > 0) { k.under = env.newCanvas(W, H); renderList(env, tree.slice(0, a), k.under, W, H); }
      if (b < tree.length && tree.slice(b).every(plainUnit)) { k.over = env.newCanvas(W, H); renderList(env, tree.slice(b), k.over, W, H); }
    }
    const g = acc.getContext("2d");
    if (k.under) g.drawImage(k.under, 0, 0);
    renderList(env, tree.slice(a, b), acc, W, H);
    if (k.over) g.drawImage(k.over, 0, 0); else if (b < tree.length) renderList(env, tree.slice(b), acc, W, H);
    return true;
  }
  /** one layer as it looks (mask + styles + fill), alone - Merge Down / Rasterize / the thumbnail */
  function renderLayer(doc, env, L) {
    const node = findNode(toTree(doc.layers), L.id); if (!node) return null;
    const W = doc.w, H = doc.h, acc = env.newCanvas(W, H);
    const n = node.list[node.i];
    const was = L.visible; L.visible = true;
    try { drawUnit(Object.assign({}, env, { skipControl: false }), Object.assign({}, n, { L: Object.assign({}, L, { clip: false, opacity: 1, blend: L.type === "group" ? "normal" : "normal" }) }), [], acc, W, H); }
    finally { L.visible = was; }
    return acc;
  }

  const api = { ADJ_KINDS, STYLE_KINDS, STYLE_DEFAULTS, LABELS, LABEL_HEX, TEXT_DEFAULT, SHAPE_DEFAULT, FONT_STACK,
                toTree, fromTree, normalize, findNode, descendants, depth, move, moveEnd, insert, group, ungroup, remove, shown,
                snapLayer, putLayer, clone, isLive, fontCss, textBox, textBox0, textMat, drawText, drawShape, drawFill, shapePath, rasterize,
                maskAlpha, styled, applyAdjust, render, renderLayer, hasStyles, gradStyle, midEase, midStops };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCDoc = api;
})(typeof window !== "undefined" ? window : globalThis);
