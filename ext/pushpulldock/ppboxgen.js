/* ppboxgen.js — 📐 THE BOX GENERATOR (3.358.0), window.PPBoxGen.
 *
 * Step 2 of claude/PROPOSAL-PACKAGING.md (Tim: "go with next, use your suggestions for the 3 questions" - card first, corrugated as an
 * option; home print AND print shop; the H2D's knife for card): pick a style, type the INSIDE size (L × W × H, mm) and the stock -> a
 * correct flat blank (the dieline: cut outline, folds, a thumb notch, glue flap) as a Sketcher sheet solid. Its 📦 Net & mockup folds it
 * (rounded folds), 🎨 designs both sides in the image editor, 🖨 prints it 1:1. The size lives on the solid (so.boxgen): ✎ change it in
 * the solid panel and the blank is made again.
 *
 *   STYLES  rte    reverse tuck end - the top tuck on the back panel, the bottom tuck on the front (the classic carton)
 *           ste    straight tuck end - both tucks on the back panel (a window / display front)
 *           tray   a four-wall tray, the end walls' corner flaps glued inside the long walls (+ a lid: a tray 2 stock thicker,
 *                  a third of the height)
 *           sleeve a four-panel tube open at both ends (for a tray, or soap)
 *   STOCK   card 0.35 / 0.5 / 0.8 mm (crease radius = the thickness, k 0.44), E-flute 1.5 / B-flute 3 mm corrugated (k 0.5).
 *   SIZES   each panel = the inside size + one stock thickness (what the fold takes); the flaps from the size: a glue flap 8 - 18 mm
 *           with 15° ends, a tuck 10 - 25 mm with tapered corners, dust flaps ¾ of the depth with a relief cut at their hinge, a
 *           thumb notch on the front's free top edge.
 *
 *   3.410.0 (Tim, 14 Dec: "add some box templates for sketcher"; 16 Dec: "build your 3 ideas"): two more styles -
 *           hinged a hinged-lid box: a tray whose back wall goes on into the lid, the lid's front tuck slides inside the front wall,
 *                  ears on the lid's sides tuck inside the side walls
 *           mailer the hinged box for posting (corrugated): its front wall is DOUBLE - an inner panel folds 180° over the top
 *                  edge and holds the corner flaps between the two layers
 *           tray + sleeve: a DRAWER - the tray and an outer sleeve it slides in (the sleeve 1 mm bigger all round)
 *   TEMPLATES  ready-made boxes to start from (📐 ▸ Templates): 🎁 lidded box, 🗃 tray, 📮 mailer, 🗄 drawer, 📦 hinged lid,
 *              🧴 tuck carton - each fills the style, stock and size (change them before 📐 Make).
 *   3.415.0 (Tim: "can i cutout a window of the boxes and add inner packing like some screwdriver boxes"):
 *     WINDOW  a hole cut in a panel - win: front | top (a tuck end's / hinged box's top; a tray's base) | lid (a tray's lid's top) -
 *             winW / winH (shares of the panel), winShape round (a rounded rectangle) | oval; kept 5 mm from every fold; a glue line
 *             round it for a clear film (acetate) patch 6 mm bigger (seam kind "glue")
 *     INSERT  inner packing for a tray: style "insert" - a card deck that sits in the box on four legs (insH high), with cut-outs that
 *             hold the products: slots (a long stadium - screwdrivers, brushes), rects, rounds (bits, vials) - slots / slotLen /
 *             slotWid / slotShape; a tray with ☑ insert makes it too (insertFor). Template 🪛 Screwdriver set: a tray, its lid with a
 *             window, and a 5-slot insert.
 * Pure (Node: scripts/test-boxgen358.js, scripts/test-boxtpl410.js, test-boxwin415.js): STYLES, STOCKS, TEMPLATES, stockOf, check, netOf,
 * sleeveFor, insertFor, cutouts. The flat run (ppflat.js run) and the 📦 window
 * (ppnet.js open) use netOf for a solid with so.boxgen.
 */
(function (root) {
  "use strict";
  const STYLES = [["rte", "Reverse tuck end (RTE)"], ["ste", "Straight tuck end (STE)"], ["tray", "Tray (glued corners)"], ["sleeve", "Sleeve (open ends)"],
    ["hinged", "Hinged lid (tuck front)"], ["mailer", "Mailer (double front wall)"], ["rsc", "Shipping carton (RSC, flaps)"], ["pyramid", "Pyramid (glued)"], ["insert", "Insert - inner packing (cut-outs)"]];
  const STOCKS = [["card35", "Card 0.35 mm", 0.35, 0.44], ["card50", "Card 0.5 mm", 0.5, 0.44], ["card80", "Board 0.8 mm", 0.8, 0.44], ["eflute", "E-flute corrugated 1.5 mm", 1.5, 0.5], ["bflute", "B-flute corrugated 3 mm", 3, 0.5]];
  const DEF = { style: "rte", L: 80, W: 50, H: 120, stock: "card50", lid: false, sleeve: false,
    win: "none", winW: 0.6, winH: 0.5, winShape: "round", insert: false, slots: 4, slotLen: 150, slotWid: 16, slotShape: "slot", insH: 20 };
  const WINS = [["none", "No window"], ["front", "Window in the front"], ["top", "Window in the top"], ["lid", "Window in the lid (tray + lid)"]];
  const CUTS = [["slot", "Slots (long, rounded ends)"], ["rect", "Rectangles"], ["round", "Round holes"]];
  /* 3.410.0: ready-made boxes - the fields they fill (a drawer = a tray + its sleeve) */
  const TEMPLATES = [
    { id: "lidded", label: "🎁 Lidded box", tip: "a tray and a lid that slips over it (gift box)", spec: { style: "tray", L: 150, W: 100, H: 60, stock: "card80", lid: true } },
    { id: "tray", label: "🗃 Tray", tip: "an open tray with glued corners", spec: { style: "tray", L: 200, W: 140, H: 40, stock: "card50" } },
    { id: "mailer", label: "📮 Mailer", tip: "a hinged box for posting, corrugated, its front wall doubled", spec: { style: "mailer", L: 220, W: 160, H: 60, stock: "eflute" } },
    { id: "drawer", label: "🗄 Drawer box", tip: "a tray that slides into a sleeve (matchbox)", spec: { style: "tray", L: 100, W: 70, H: 30, stock: "card50", sleeve: true } },
    { id: "hinged", label: "📦 Hinged lid", tip: "one piece: the lid hinged on the back wall, a tuck at the front", spec: { style: "hinged", L: 120, W: 80, H: 50, stock: "card50" } },
    { id: "carton", label: "🧴 Tuck carton", tip: "the classic reverse tuck end carton", spec: { style: "rte", L: 60, W: 40, H: 150, stock: "card35" } },
    // 3.413.0 (Tim: "add some box templates")
    { id: "shipping", label: "🚚 Shipping carton", tip: "the regular slotted carton (FEFCO 0201) - four flaps top and bottom, taped shut", spec: { style: "rsc", L: 300, W: 200, H: 150, stock: "bflute" } },
    { id: "pizza", label: "🍕 Pizza box", tip: "a flat hinged box in corrugated", spec: { style: "hinged", L: 300, W: 300, H: 40, stock: "eflute" } },
    { id: "shoe", label: "👟 Shoe box", tip: "a tray and its lid in board", spec: { style: "tray", L: 300, W: 180, H: 110, stock: "card80", lid: true } },
    { id: "bottle", label: "🍾 Bottle box", tip: "a tall tuck end carton for a bottle", spec: { style: "rte", L: 90, W: 90, H: 320, stock: "card80" } },
    { id: "jewel", label: "💍 Jewellery drawer", tip: "a small tray and the sleeve it slides into", spec: { style: "tray", L: 60, W: 60, H: 25, stock: "card80", sleeve: true } },
    { id: "pyramid", label: "🔺 Pyramid gift box", tip: "four triangles on a square base, glued tabs", spec: { style: "pyramid", L: 80, W: 80, H: 80, stock: "card35" } },
    { id: "cube", label: "🎲 Cube box", tip: "a cube with tuck ends", spec: { style: "rte", L: 80, W: 80, H: 80, stock: "card50" } },
    // 3.415.0: windows and inner packing
    { id: "screwdriver", label: "🪛 Screwdriver set", tip: "a tray, its lid with a window, and an insert with 5 slots that hold the screwdrivers", spec: { style: "tray", L: 220, W: 130, H: 35, stock: "card80", lid: true, win: "lid", winW: 0.7, winH: 0.55, insert: true, slots: 5, slotLen: 190, slotWid: 16, slotShape: "slot", insH: 22 } },
    { id: "windowcarton", label: "🪟 Window carton", tip: "a tuck end carton with a window in the front", spec: { style: "rte", L: 70, W: 40, H: 160, stock: "card35", win: "front", winW: 0.65, winH: 0.55, winShape: "round" } },
    { id: "bits", label: "🔩 Bit box", tip: "a small tray, its lid with a window and an insert of round holes for the bits", spec: { style: "tray", L: 120, W: 50, H: 30, stock: "card80", lid: true, win: "lid", winW: 0.75, winH: 0.6, insert: true, slots: 8, slotWid: 8, slotShape: "round", insH: 18 } }];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = (x) => Math.round(x * 1000) / 1000;
  const stockOf = (id) => { const s = STOCKS.find((x) => x[0] === id) || STOCKS[1]; return { id: s[0], label: s[1], t: s[2], r: s[2], k: s[3] }; };
  function check(sp) {
    const s = Object.assign({}, DEF, sp || {});
    if (!STYLES.some((x) => x[0] === s.style)) return "no such box style";
    for (const k of ["L", "W", "H"]) { const v = +s[k]; if (!Number.isFinite(v) || v < 10) return k + " must be 10 mm or more"; if (v > 2000) return k + " must be 2 m or less"; }
    if (s.style === "insert" || (s.style === "tray" && s.insert)) { const why = cutouts(s.style === "insert" ? s : insertFor(s)).why; if (why) return why; }
    return "";
  }
  /** a strip of panels side by side (height PH), each with an optional top / bottom flap: shapes as points from the base's left end to
      its right (base at y 0, the flap toward +y; a bottom flap is drawn mirrored), hinge [x0, x1] on the base, inner fold lines */
  function strip(panels, PH) {
    const pts = [], bends = [], xs = []; let x = 0;
    panels.forEach((p) => { xs.push(x); x += p.w; });
    const push = (q) => { const l = pts[pts.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-9) pts.push([r3(q[0]), r3(q[1])]); };
    panels.forEach((p, i) => (p.bot ? p.bot.pts : [[0, 0], [p.w, 0]]).forEach((q) => push([xs[i] + q[0], -q[1]])));
    for (let i = panels.length - 1; i >= 0; i--) { const sh = (panels[i].top ? panels[i].top.pts : [[0, 0], [panels[i].w, 0]]).slice().reverse(); sh.forEach((q) => push([xs[i] + q[0], PH + q[1]])); }
    if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-9) pts.pop();
    const B = (a, b, kind) => bends.push({ a: [r3(a[0]), r3(a[1])], b: [r3(b[0]), r3(b[1])], up: true, angle: 90, kind });
    for (let i = 1; i < panels.length; i++) B([xs[i], 0], [xs[i], PH], "wall");
    panels.forEach((p, i) => {
      for (const [f, y0, sg] of [[p.top, PH, 1], [p.bot, 0, -1]]) {
        if (!f) continue;
        if (f.hinge) B([xs[i] + f.hinge[0], y0], [xs[i] + f.hinge[1], y0], f.kind || "flap");
        (f.folds || []).forEach((fl) => B([xs[i] + fl[0], y0 + sg * fl[1]], [xs[i] + fl[2], y0 + sg * fl[1]], "tuck"));
      }
    });
    return { outer: pts, bends, width: x };
  }
  /** -> {polys, bends, seams, sheet, size: {w, h}, panels: [names]} (mm, y up) - a solid's flat blank */
  function netOf(sp) {
    const s = Object.assign({}, DEF, sp || {}), why = check(s); if (why) throw new Error(why);
    const st = stockOf(s.stock), t = st.t, sheet = { t, r: st.r, k: st.k };
    let out;
    if (s.style === "tray") out = tray(+s.L, +s.W, +s.H, t);
    else if (s.style === "hinged" || s.style === "mailer") out = hinged(+s.L, +s.W, +s.H, t, s.style === "mailer");
    else if (s.style === "rsc") out = rsc(+s.L, +s.W, +s.H, t);
    else if (s.style === "pyramid") out = pyramid(+s.L, +s.W, +s.H, t);
    else if (s.style === "insert") out = insertNet(s, t);
    else if (s.style === "sleeve") out = sleeve(+s.L, +s.W, +s.H, t);
    else out = tuck(+s.L, +s.W, +s.H, t, s.style === "rte");
    const b = out.outer.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, mv = (q) => [r3(q[0] - cx), r3(q[1] - cy)];   // centred on the origin
    const labels = (out.labels || []).map((l) => ({ name: l.name, at: mv(l.at), up: l.up, hidden: !!l.hidden }));   // 3.359.0: each panel's name + its upright direction
    // 3.415.0: the window (a hole in its panel, a film glue line round it) and the insert's cut-outs
    const holes = (out.holes || []).slice(), seams = [];
    const wr = windowRect(s, out.rects || {});
    if (wr) { holes.push(roundRect(wr, s.winShape)); seams.push({ kind: "glue", pts: rectPts(grow(wr, 6)) }); }
    return { polys: [{ outer: out.outer.map(mv), holes: holes.map((h) => h.map(mv)) }], bends: out.bends.map((x) => Object.assign({}, x, { a: mv(x.a), b: mv(x.b), radius: st.r })),
      seams: seams.map((x) => ({ kind: x.kind, pts: x.pts.map(mv) })), sheet, labels, window: wr ? { panel: wr.panel } : null,
      size: { w: r3(b[2] - b[0]), h: r3(b[3] - b[1]) }, panels: out.panels || [], style: s.style, stock: st };
  }
  function tuck(L, W, H, t, reverse) {
    const PL = L + t, PW = W + t, PH = H + t, G = clamp(W * 0.5, 8, 18), gc = G * Math.tan(15 * Math.PI / 180);
    const T = clamp(W * 0.6, 10, 25), cT = Math.min(T * 0.6, PL * 0.2), D = clamp(Math.min(W * 0.75, L * 0.6), 6, 80), rel = Math.max(1, 2 * t);
    const lid = () => ({ pts: [[0, 0], [0, PW], [cT, PW + T], [PL - cT, PW + T], [PL, PW], [PL, 0]], hinge: [0, PL], folds: [[0, PW, PL]], kind: "lid" });
    const dust = () => ({ pts: [[0, 0], [rel, 0], [rel, D * 0.55], [rel + D * 0.45, D], [PW - rel - D * 0.15, D], [PW - rel, D * 0.8], [PW - rel, 0], [PW, 0]], hinge: [rel, PW - rel], kind: "dust" });
    const rn = Math.min(10, PL * 0.15), notch = () => { const c = PL / 2, q = [[0, 0], [c - rn, 0]]; for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; q.push([c - rn * Math.cos(a), -rn * Math.sin(a)]); } q.push([c + rn, 0], [PL, 0]); return { pts: q }; };
    const glue = { w: G, top: { pts: [[0, -gc], [G, 0]] }, bot: { pts: [[0, -gc], [G, 0]] } };
    const back = { w: PL, top: lid(), bot: reverse ? null : lid() }, front = { w: PL, top: notch(), bot: reverse ? lid() : null };
    const side = () => ({ w: PW, top: dust(), bot: dust() });
    const r = strip([glue, back, side(), front, side()], PH);
    r.panels = ["glue", "back", "side", "front", "side"];
    r.rects = { front: [G + PL + PW, 0, G + 2 * PL + PW, PH], top: [G, PH, G + PL, PH + PW] };   // 3.415.0: where a window can go
    // 3.359.0: names as the folded box is seen from outside, standing (the strip folds so the 1st side is on the right of the front);
    // up = the way the panel's text reads upright - walls +y, a lid toward the back panel
    const x = [0, G, G + PL, G + PL + PW, G + 2 * PL + PW], mid = PH / 2, top = (i) => (i === 1 ? [0, -1] : [0, -1]), bot = (i) => (i === 1 ? [0, 1] : [0, -1]);
    r.labels = [{ name: "Glue flap", at: [G / 2, mid], up: [0, 1], hidden: true }, { name: "Back", at: [x[1] + PL / 2, mid], up: [0, 1] }, { name: "Right", at: [x[2] + PW / 2, mid], up: [0, 1] },
      { name: "Front", at: [x[3] + PL / 2, mid], up: [0, 1] }, { name: "Left", at: [x[4] + PW / 2, mid], up: [0, 1] }];
    [[1, back], [3, front]].forEach(([i, pn]) => {
      if (pn.top && pn.top.kind === "lid") r.labels.push({ name: "Top", at: [x[i] + PL / 2, PH + PW / 2], up: top(i) }, { name: "Top tuck", at: [x[i] + PL / 2, PH + PW + T / 2], up: [0, 1], hidden: true });
      if (pn.bot && pn.bot.kind === "lid") r.labels.push({ name: "Bottom", at: [x[i] + PL / 2, -PW / 2], up: bot(i) }, { name: "Bottom tuck", at: [x[i] + PL / 2, -PW - T / 2], up: [0, 1], hidden: true });
    });
    [2, 4].forEach((i) => r.labels.push({ name: "Dust flap", at: [x[i] + PW / 2, PH + D / 2], up: [0, 1], hidden: true }, { name: "Dust flap", at: [x[i] + PW / 2, -D / 2], up: [0, 1], hidden: true }));
    return r;
  }
  function sleeve(L, W, H, t) {
    const PL = L + t, PW = W + t, G = clamp(W * 0.5, 8, 18), gc = G * Math.tan(15 * Math.PI / 180);
    const r = strip([{ w: G, top: { pts: [[0, -gc], [G, 0]] }, bot: { pts: [[0, -gc], [G, 0]] } }, { w: PL }, { w: PW }, { w: PL }, { w: PW }], H);
    r.panels = ["glue", "top", "side", "bottom", "side"];
    r.rects = { front: [G, 0, G + PL, H] };
    const x = [0, G, G + PL, G + PL + PW, G + 2 * PL + PW];
    r.labels = [{ name: "Glue flap", at: [G / 2, H / 2], up: [0, 1], hidden: true }, { name: "Front", at: [x[1] + PL / 2, H / 2], up: [0, 1] }, { name: "Right", at: [x[2] + PW / 2, H / 2], up: [0, 1] },
      { name: "Back", at: [x[3] + PL / 2, H / 2], up: [0, 1] }, { name: "Left", at: [x[4] + PW / 2, H / 2], up: [0, 1] }];
    return r;
  }
  function tray(L, W, H, t) {
    const PL = L + t, PW = W + t, PH = H + t, F = clamp(Math.min(PW * 0.45, PH * 0.9), 6, 60), g = Math.max(1, 2 * t), sl = F * 0.3;
    // the base [0, PL] × [0, PW]; walls on its four sides; the front / back walls' corner flaps (their hinges on the walls' ends)
    const o = [[0, -PH], [PL, -PH], [PL, -PH + g], [PL + F, -PH + g + sl], [PL + F, -g - sl], [PL, -g], [PL, 0], [PL + PH, 0], [PL + PH, PW], [PL, PW],
      [PL, PW + g], [PL + F, PW + g + sl], [PL + F, PW + PH - g - sl], [PL, PW + PH - g], [PL, PW + PH], [0, PW + PH], [0, PW + PH - g], [-F, PW + PH - g - sl], [-F, PW + g + sl], [0, PW + g],
      [0, PW], [-PH, PW], [-PH, 0], [0, 0], [0, -g], [-F, -g - sl], [-F, -PH + g + sl], [0, -PH + g]].map((q) => [r3(q[0]), r3(q[1])]);
    const B = (a, b, kind) => ({ a, b, up: true, angle: 90, kind });
    const bends = [B([0, 0], [PL, 0], "wall"), B([PL, 0], [PL, PW], "wall"), B([PL, PW], [0, PW], "wall"), B([0, PW], [0, 0], "wall"),
      B([PL, -PH + g], [PL, -g], "corner"), B([PL, PW + g], [PL, PW + PH - g], "corner"), B([0, PW + PH - g], [0, PW + g], "corner"), B([0, -g], [0, -PH + g], "corner")];
    const labels = [{ name: "Bottom", at: [PL / 2, PW / 2], up: [0, 1] }, { name: "Front", at: [PL / 2, -PH / 2], up: [0, -1] }, { name: "Back", at: [PL / 2, PW + PH / 2], up: [0, 1] },
      { name: "Left", at: [-PH / 2, PW / 2], up: [-1, 0] }, { name: "Right", at: [PL + PH / 2, PW / 2], up: [1, 0] }].concat([[PL + F / 2, -PH / 2], [PL + F / 2, PW + PH / 2], [-F / 2, PW + PH / 2], [-F / 2, -PH / 2]].map((at) => ({ name: "Corner flap", at, up: [0, 1], hidden: true })));
    return { outer: o, bends, labels, panels: ["base", "front", "right", "back", "left", "flap", "flap", "flap", "flap"], rects: { top: [0, 0, PL, PW], front: [0, -PH, PL, 0] } };
  }
  /** 3.410.0: a hinged-lid box (mailer: + the double front wall). The tray's base and walls (corner flaps on the front / back walls'
      ends, glued inside the side walls); the back wall goes on into the lid (one stock longer, so it closes over the walls), the lid's
      front edge into a tapered tuck that slides inside the front wall, ears on the lid's sides that tuck inside the side walls. */
  function hinged(L, W, H, t, mailer) {
    const PL = L + t, PW = W + t, PH = H + t, F = clamp(Math.min(PW * 0.45, PH * 0.9), 6, 60), g = Math.max(1, 2 * t), sl = F * 0.3;
    const LW = PW + t, Y0 = PW + PH, Y1 = Y0 + LW, T = clamp(PH * 0.6, 10, 40), cT = Math.min(T * 0.6, PL * 0.2);
    const e = Math.max(1, 2 * t), E = clamp(Math.min(PH * 0.8, LW * 0.45), 6, 60), es = E * 0.3;
    const IH = PH - 2 * t, ic = Math.max(1, 2 * t);                                     // mailer: the inner front panel (180° over the top edge)
    const front = mailer ? [[0, -PH], [ic, -PH], [ic + 1.5 * ic, -PH - IH], [PL - ic - 1.5 * ic, -PH - IH], [PL - ic, -PH], [PL, -PH]] : [[0, -PH], [PL, -PH]];
    const o = front.concat([[PL, -PH + g], [PL + F, -PH + g + sl], [PL + F, -g - sl], [PL, -g], [PL, 0], [PL + PH, 0], [PL + PH, PW], [PL, PW],
      [PL, PW + g], [PL + F, PW + g + sl], [PL + F, Y0 - g - sl], [PL, Y0 - g], [PL, Y0],
      [PL, Y0 + e], [PL + E, Y0 + e + es], [PL + E, Y1 - e - es], [PL, Y1 - e], [PL, Y1], [PL - cT, Y1 + T], [cT, Y1 + T], [0, Y1],
      [0, Y1 - e], [-E, Y1 - e - es], [-E, Y0 + e + es], [0, Y0 + e], [0, Y0],
      [0, Y0 - g], [-F, Y0 - g - sl], [-F, PW + g + sl], [0, PW + g], [0, PW], [-PH, PW], [-PH, 0], [0, 0], [0, -g], [-F, -g - sl], [-F, -PH + g + sl], [0, -PH + g]]).map((q) => [r3(q[0]), r3(q[1])]);
    const B = (a, b, kind, angle) => ({ a, b, up: true, angle: angle || 90, kind });
    const bends = [B([0, 0], [PL, 0], "wall"), B([PL, 0], [PL, PW], "wall"), B([PL, PW], [0, PW], "wall"), B([0, PW], [0, 0], "wall"),
      B([PL, -PH + g], [PL, -g], "corner"), B([PL, PW + g], [PL, Y0 - g], "corner"), B([0, Y0 - g], [0, PW + g], "corner"), B([0, -g], [0, -PH + g], "corner"),
      B([0, Y0], [PL, Y0], "lid"), B([PL, Y0 + e], [PL, Y1 - e], "dust"), B([0, Y1 - e], [0, Y0 + e], "dust"), B([0, Y1], [PL, Y1], "tuck")];
    if (mailer) bends.push(B([ic, -PH], [PL - ic, -PH], "rollin", 180));
    const labels = [{ name: "Bottom", at: [PL / 2, PW / 2], up: [0, 1] }, { name: "Front", at: [PL / 2, -PH / 2], up: [0, -1] }, { name: "Back", at: [PL / 2, PW + PH / 2], up: [0, 1] },
      { name: "Left", at: [-PH / 2, PW / 2], up: [-1, 0] }, { name: "Right", at: [PL + PH / 2, PW / 2], up: [1, 0] }, { name: "Top", at: [PL / 2, Y0 + LW / 2], up: [0, -1] },
      { name: "Tuck", at: [PL / 2, Y1 + T / 2], up: [0, 1], hidden: true }, { name: "Ear", at: [PL + E / 2, Y0 + LW / 2], up: [0, 1], hidden: true }, { name: "Ear", at: [-E / 2, Y0 + LW / 2], up: [0, 1], hidden: true }]
      .concat([[PL + F / 2, -PH / 2], [PL + F / 2, PW + PH / 2], [-F / 2, PW + PH / 2], [-F / 2, -PH / 2]].map((at) => ({ name: "Corner flap", at, up: [0, 1], hidden: true })));
    if (mailer) labels.push({ name: "Inner front", at: [PL / 2, -PH - IH / 2], up: [0, 1], hidden: true });
    return { outer: o, bends, labels, panels: ["base", "front", "right", "back", "left", "lid", "tuck", "ear", "ear", "flap", "flap", "flap", "flap"].concat(mailer ? ["inner"] : []),
      rects: { front: [0, -PH, PL, 0], top: [0, Y0, PL, Y1] } };
  }
  /** 3.413.0: a regular slotted carton (FEFCO 0201): four walls in a strip (glue flap first), every wall with a flap top and
      bottom half the width deep (so the long flaps meet in the middle), slots between the flaps - taped shut */
  function rsc(L, W, H, t) {
    const PL = L + t, PW = W + t, PH = H + t, G = clamp(W * 0.25, 20, 40), gc = G * Math.tan(15 * Math.PI / 180), F = PW / 2, sl = Math.max(3, 2 * t);
    const flap = (w) => ({ pts: [[0, 0], [sl / 2, 0], [sl / 2, F], [w - sl / 2, F], [w - sl / 2, 0], [w, 0]], hinge: [sl / 2, w - sl / 2], kind: "flap" });
    const wall = (w) => ({ w, top: flap(w), bot: flap(w) });
    const r = strip([{ w: G, top: { pts: [[0, -gc], [G, 0]] }, bot: { pts: [[0, -gc], [G, 0]] } }, wall(PL), wall(PW), wall(PL), wall(PW)], PH);
    r.panels = ["glue", "back", "side", "front", "side"];
    const x = [0, G, G + PL, G + PL + PW, G + 2 * PL + PW], mid = PH / 2;
    r.rects = { front: [x[3], 0, x[3] + PL, PH] };
    r.labels = [{ name: "Glue flap", at: [G / 2, mid], up: [0, 1], hidden: true }, { name: "Back", at: [x[1] + PL / 2, mid], up: [0, 1] }, { name: "Right", at: [x[2] + PW / 2, mid], up: [0, 1] },
      { name: "Front", at: [x[3] + PL / 2, mid], up: [0, 1] }, { name: "Left", at: [x[4] + PW / 2, mid], up: [0, 1] }];
    [1, 2, 3, 4].forEach((i) => { const w = i % 2 ? PL : PW; r.labels.push({ name: i % 2 ? "Top flap" : "Inner flap", at: [x[i] + w / 2, PH + F / 2], up: [0, 1], hidden: true }, { name: i % 2 ? "Bottom flap" : "Inner flap", at: [x[i] + w / 2, -F / 2], up: [0, 1], hidden: true }); });
    return r;
  }
  /** 3.413.0: a pyramid: a rectangular base (L × W), a triangle on each side up to the apex H above its middle, a glue tab on each
      triangle's second slanted edge (glued inside the next triangle). The fold angles from the real geometry. */
  function pyramid(L, W, H, t) {
    const PL = L + t, PW = W + t, sL = Math.hypot(H, PW / 2), sW = Math.hypot(H, PL / 2), g = clamp(Math.min(sL, sW) * 0.12, 5, 15);
    const deg = (r) => r * 180 / Math.PI, aL = 180 - deg(Math.atan2(H, PW / 2)), aW = 180 - deg(Math.atan2(H, PL / 2));
    // the folded pyramid: the dihedral between two neighbouring triangles (their shared slanted edge) -> a tab's fold
    const apex = [PL / 2, PW / 2, H], n = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = Math.hypot(...x); return x.map((q) => q / k); };
    const n1 = n([0, 0, 0], [PL, 0, 0], apex), n2 = n([PL, 0, 0], [PL, PW, 0], apex), tab = deg(Math.acos(Math.max(-1, Math.min(1, n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2]))));
    const corners = [[0, 0], [PL, 0], [PL, PW], [0, PW]], apexes = [[PL / 2, -sL], [PL + sW, PW / 2], [PL / 2, PW + sL], [-sW, PW / 2]];
    const o = [], bends = [], B = (a, b, kind, angle) => bends.push({ a: [r3(a[0]), r3(a[1])], b: [r3(b[0]), r3(b[1])], up: true, angle: r3(angle), kind });
    for (let i = 0; i < 4; i++) {
      const c0 = corners[i], ap = apexes[i], c1 = corners[(i + 1) % 4];
      o.push(c0, ap);
      const u = [c1[0] - ap[0], c1[1] - ap[1]], Lu = Math.hypot(u[0], u[1]), e = [u[0] / Lu, u[1] / Lu], out = [e[1], -e[0]], d = g * 0.9;
      const p1 = [ap[0] + e[0] * d * 1.6 + out[0] * g, ap[1] + e[1] * d * 1.6 + out[1] * g], p2 = [c1[0] - e[0] * d + out[0] * g, c1[1] - e[1] * d + out[1] * g];
      o.push(p1, p2);
      B(c0, c1, "wall", i % 2 ? aW : aL);
      B(ap, c1, "tab", 180 - tab);
    }
    const labels = [{ name: "Bottom", at: [PL / 2, PW / 2], up: [0, 1] }, { name: "Front", at: [PL / 2, -sL / 3], up: [0, -1] }, { name: "Right", at: [PL + sW / 3, PW / 2], up: [1, 0] },
      { name: "Back", at: [PL / 2, PW + sL / 3], up: [0, 1] }, { name: "Left", at: [-sW / 3, PW / 2], up: [-1, 0] }];
    return { outer: o.map((q) => [r3(q[0]), r3(q[1])]), bends, labels, panels: ["base", "front", "right", "back", "left", "tab", "tab", "tab", "tab"] };
  }
  /* ---- 3.415.0: windows and inserts */
  const grow = (r, d) => Object.assign({}, r, { x0: r.x0 - d, y0: r.y0 - d, x1: r.x1 + d, y1: r.y1 + d });
  const rectPts = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1], [r.x0, r.y0]];
  /** the window's rectangle in its panel: winW × winH of the panel, centred, kept 5 mm (+ the film's 6) inside it - or null */
  function windowRect(s, rects) {
    const on = s.win, R = rects[on]; if (!R || s.win === "none" || s.win === "lid" || !s.win) return null;   // "lid": the tray's lid's own top (make())
    const pw = R[2] - R[0], ph = R[3] - R[1], keep = 11, w = clamp(+s.winW || 0.6, 0.1, 0.95) * pw, h = clamp(+s.winH || 0.5, 0.1, 0.95) * ph;
    const W2 = Math.min(w, pw - 2 * keep), H2 = Math.min(h, ph - 2 * keep); if (W2 < 5 || H2 < 5) return null;
    const cx = (R[0] + R[2]) / 2, cy = (R[1] + R[3]) / 2;
    return { panel: on, x0: cx - W2 / 2, y0: cy - H2 / 2, x1: cx + W2 / 2, y1: cy + H2 / 2 };
  }
  /** a rounded rectangle (corner radius ~ a sixth of the short side, ≤ 8 mm) or an oval, as points */
  function roundRect(r, shape) {
    const w = r.x1 - r.x0, h = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, P = [];
    if (shape === "oval") { for (let i = 0; i < 48; i++) { const a = 2 * Math.PI * i / 48; P.push([r3(cx + Math.cos(a) * w / 2), r3(cy + Math.sin(a) * h / 2)]); } return P; }
    const rr = Math.min(8, Math.min(w, h) / 6), c = [[r.x1 - rr, r.y0 + rr, -90], [r.x1 - rr, r.y1 - rr, 0], [r.x0 + rr, r.y1 - rr, 90], [r.x0 + rr, r.y0 + rr, 180]];
    c.forEach(([x, y, a0]) => { for (let i = 0; i <= 4; i++) { const a = (a0 + 22.5 * i) * Math.PI / 180; P.push([r3(x + rr * Math.cos(a)), r3(y + rr * Math.sin(a))]); } });
    return P;
  }
  /** a tray's insert: the deck 1 mm smaller than the tray's inside, its legs insH high, the tray's cut-outs */
  function insertFor(sp) {
    const s = Object.assign({}, DEF, sp);
    return { style: "insert", stock: s.stock, L: r3(+s.L - 1), W: r3(+s.W - 1), H: r3(Math.max(10, Math.min(+s.insH || 20, +s.H - 2))), slots: s.slots, slotLen: s.slotLen, slotWid: s.slotWid, slotShape: s.slotShape,
      lid: false, sleeve: false, insert: false, win: "none" };
  }
  /** the insert's cut-outs on its deck (L × W): slots / rects stacked across W, rounds in a row along L -> {holes [[pts]], why} */
  function cutouts(sp) {
    const s = Object.assign({}, DEF, sp), L = +s.L, W = +s.W, n = Math.max(1, Math.min(40, Math.round(+s.slots || 1))), len = +s.slotLen, wid = +s.slotWid, m = 4;
    if (!(wid >= 3)) return { holes: [], why: "a cut-out must be 3 mm wide or more" };
    const holes = [];
    if (s.slotShape === "round") {
      const d = wid, gap = (L - 2 * m - n * d) / (n + 1);
      if (gap < 2 || d > W - 2 * m) return { holes: [], why: `${n} round holes of ${d} mm do not fit on a ${r3(L)} × ${r3(W)} mm insert - fewer or smaller` };
      for (let i = 0; i < n; i++) { const cx = m + gap * (i + 1) + d * (i + 0.5), P = []; for (let k = 0; k < 32; k++) { const a = 2 * Math.PI * k / 32; P.push([r3(cx + Math.cos(a) * d / 2), r3(W / 2 + Math.sin(a) * d / 2)]); } holes.push(P); }
      return { holes, why: "" };
    }
    const gap = (W - 2 * m - n * wid) / (n + 1);
    if (gap < 2) return { holes: [], why: `${n} cut-outs ${wid} mm wide do not fit across a ${r3(W)} mm insert - fewer or narrower` };
    if (!(len >= wid) || len > L - 2 * m) return { holes: [], why: `a cut-out ${len} mm long does not fit on a ${r3(L)} mm insert (at most ${r3(L - 2 * m)})` };
    for (let i = 0; i < n; i++) {
      const cy = m + gap * (i + 1) + wid * (i + 0.5), x0 = (L - len) / 2, x1 = x0 + len, P = [];
      if (s.slotShape === "rect") P.push([r3(x0), r3(cy - wid / 2)], [r3(x1), r3(cy - wid / 2)], [r3(x1), r3(cy + wid / 2)], [r3(x0), r3(cy + wid / 2)]);
      else { const rr = wid / 2; for (let k = 0; k <= 12; k++) { const a = -Math.PI / 2 + Math.PI * k / 12; P.push([r3(x1 - rr + rr * Math.cos(a)), r3(cy + rr * Math.sin(a))]); } for (let k = 0; k <= 12; k++) { const a = Math.PI / 2 + Math.PI * k / 12; P.push([r3(x0 + rr + rr * Math.cos(a)), r3(cy + rr * Math.sin(a))]); } }
      holes.push(P);
    }
    return { holes, why: "" };
  }
  /** the insert's net: the deck (L × W) with the cut-outs, a leg H deep on each side folded DOWN, the corners notched so the legs miss */
  function insertNet(s, t) {
    const L = +s.L, W = +s.W, H = +s.H, g = Math.max(1, 2 * t);
    const o = [[g, 0], [g, -H], [L - g, -H], [L - g, 0], [L, 0], [L, g], [L + H, g], [L + H, W - g], [L, W - g], [L, W], [L - g, W], [L - g, W + H], [g, W + H], [g, W], [0, W], [0, W - g], [-H, W - g], [-H, g], [0, g], [0, 0]].map((q) => [r3(q[0]), r3(q[1])]);
    const B = (a, b) => ({ a, b, up: false, angle: 90, kind: "leg" });
    const bends = [B([g, 0], [L - g, 0]), B([L, g], [L, W - g]), B([L - g, W], [g, W]), B([0, W - g], [0, g])];
    const labels = [{ name: "Deck", at: [L / 2, W / 2], up: [0, 1] }].concat([[L / 2, -H / 2], [L + H / 2, W / 2], [L / 2, W + H / 2], [-H / 2, W / 2]].map((at) => ({ name: "Leg", at, up: [0, 1], hidden: true })));
    return { outer: o, bends, labels, panels: ["deck", "leg", "leg", "leg", "leg"], holes: cutouts(s).holes };
  }
  /** 3.410.0: a drawer's outer sleeve - its tube the tray's outside + 1 mm clearance (the tray slides in along its length) */
  function sleeveFor(sp) {
    const s = Object.assign({}, DEF, sp), t = stockOf(s.stock).t;
    return { style: "sleeve", stock: s.stock, L: r3(+s.W + 2 * t + 1), W: r3(+s.H + t + 1), H: r3(+s.L + 2 * t), lid: false, sleeve: false };
  }
  const pure = { STYLES, STOCKS, DEF, TEMPLATES, WINS, CUTS, stockOf, check, netOf, sleeveFor, insertFor, cutouts };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const P = () => root.H3PushPull, SO = () => root.PPSolid, say = (m) => { try { P().say(m); } catch (e) { /* fine */ } };
  const MM = 1000, TOOL = ["boxgen", "📐", "Box generator"], HINT = "📐 a folding box from its inside size - start from a template (lidded, tray, mailer, drawer, hinged lid, carton) or pick a style and the stock; its 📦 Net & mockup folds it, 🖨 prints it to cut";
  /** a solid's spec (ppsolid.create): the blank's outline extruded by the stock's thickness, sheet metal (so the ▤ row and 📦 work) */
  function specOf(sp, at) {
    const n = netOf(sp), o = at || [0, 0, 0], P0 = n.polys[0].outer, area = Math.abs(P0.reduce((a, q, i) => { const r = P0[(i + 1) % P0.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
    const seg = (L) => L.map((a, i) => ({ k: "L", a: a.slice(), b: L[(i + 1) % L.length].slice() }));
    const prof = { outer: seg(P0), holes: (n.polys[0].holes || []).map(seg), area };   // 3.415.0: the window / the insert's cut-outs go through
    const name = (STYLES.find((x) => x[0] === n.style) || [0, "Box"])[1].replace(/ \(.*\)$/, "") + " " + sp.L + "×" + sp.W + "×" + sp.H;
    return { name, sk: { prim: { shapeProfiles: [prof] } }, fr: { o: o.slice(), R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 1 / MM },
      feat: { type: "extrude", sketch: "prim", profiles: "all", dist: String(n.stock.t), dir: "one", dist2: "0", z: "0", mode: "new" },
      sheet: { t: n.stock.t, r: n.stock.r, k: n.stock.k }, boxgen: Object.assign({}, DEF, sp), size: n.size };
  }
  async function make(sp) {
    const st = P() && P().state; if (!st || !SO() || !SO().create) return null;
    const s = Object.assign({}, DEF, sp), why = check(s); if (why) { say("📐 " + why); return null; }
    const at = root.PPPrim && root.PPPrim.placeAt ? root.PPPrim.placeAt(st.M.v, netOf(s).size.w / 2 / MM) : [0, 0, 0];
    const sid = await SO().create(specOf(s, at));
    if (sid != null && s.style === "tray" && s.lid) {
      const lid = Object.assign({}, s, { L: r3(+s.L + 2 * stockOf(s.stock).t + 1), W: r3(+s.W + 2 * stockOf(s.stock).t + 1), H: r3(Math.max(10, +s.H / 3)), lid: false, sleeve: false, insert: false, win: s.win === "lid" ? "top" : "none" });
      const at2 = root.PPPrim.placeAt(P().state.M.v, netOf(lid).size.w / 2 / MM); await SO().create(Object.assign(specOf(lid, at2), { name: "Lid " + lid.L + "×" + lid.W + "×" + lid.H }));
    }
    if (sid != null && s.style === "tray" && s.insert) {                 // 3.415.0: 🪛 the inner packing - the insert with its cut-outs
      const ins = insertFor(s), at4 = root.PPPrim.placeAt(P().state.M.v, netOf(ins).size.w / 2 / MM);
      await SO().create(Object.assign(specOf(ins, at4), { name: "Insert " + ins.L + "×" + ins.W + " (" + ins.slots + " cut-outs)" }));
    }
    if (sid != null && s.style === "tray" && s.sleeve) {                 // 3.410.0: 🗄 a drawer - the sleeve the tray slides into
      const sv = sleeveFor(s), at3 = root.PPPrim.placeAt(P().state.M.v, netOf(sv).size.w / 2 / MM);
      await SO().create(Object.assign(specOf(sv, at3), { name: "Drawer sleeve " + sv.L + "×" + sv.W + "×" + sv.H }));
    }
    if (sid != null) say("📐 " + (P().state.M.solids.find((x) => x.id === sid) || {}).name + " - the flat blank (" + Math.round(netOf(s).size.w) + " × " + Math.round(netOf(s).size.h) + " mm); ▤ ▸ 📦 Net & mockup folds it, ✎ in the solid panel changes its size");
    return sid;
  }
  /** ✎ the solid's size / style / stock changed -> the blank made again (one undo step) */
  function resize(sid, sp) {
    const s = Object.assign({}, DEF, sp), why = check(s); if (why) { say("📐 " + why); return Promise.resolve(false); }
    const so = P().state.M.solids.find((x) => x.id === sid); if (!so) return Promise.resolve(false);
    const spec = specOf(s, so.fr.o);
    return SO().now(sid, (x) => { x.sk = Object.assign({}, x.sk, spec.sk); x.boxgen = spec.boxgen; x.body.sheet = Object.assign({}, x.body.sheet || {}, spec.sheet); const f0 = x.body.features[0]; if (f0) f0.dist = spec.feat.dist; }, "📐 box size", true);
  }
  function fieldsHtml(s) {
    const opt = (L, v) => L.map((x) => `<option value="${x[0]}"${x[0] === v ? " selected" : ""}>${x[1]}</option>`).join("");
    const n2 = (k, v) => `<input data-bg="${k}" type="number" min="0.1" max="0.95" step="0.05" value="${v}" style="width:52px">`;
    return `<label>Style <select data-bg="style">${opt(STYLES, s.style)}</select></label><label>Stock <select data-bg="stock">${opt(STOCKS, s.stock)}</select></label>`
      + `<label title="Inside length - the front">L <input data-bg="L" type="number" min="10" max="2000" step="1" value="${s.L}" style="width:62px"> mm</label>`
      + `<label title="Inside width - front to back">W <input data-bg="W" type="number" min="10" max="2000" step="1" value="${s.W}" style="width:62px"> mm</label>`
      + `<label title="Inside height">H <input data-bg="H" type="number" min="10" max="2000" step="1" value="${s.H}" style="width:62px"> mm</label>`
      + `<label class="bglid" title="A tray: a lid as well - a tray 2 stock thicknesses bigger, a third of the height"${s.style === "tray" ? "" : " hidden"}><input data-bg="lid" type="checkbox"${s.lid ? " checked" : ""}> + a lid</label>`
      + `<label class="bgsleeve" title="A tray: a sleeve it slides into as well - a drawer box (the sleeve 1 mm bigger all round)"${s.style === "tray" ? "" : " hidden"}><input data-bg="sleeve" type="checkbox"${s.sleeve ? " checked" : ""}> + a sleeve (drawer)</label>`
      // 3.415.0: a window, the inner packing
      + `<label title="A window cut in a panel - a clear film glued behind it (the glue line shows where)">🪟 <select data-bg="win">${opt(WINS, s.win)}</select></label>`
      + `<label class="bgwin" title="The window's size - a share of the panel's width and height"${s.win === "none" ? " hidden" : ""}>${n2("winW", s.winW)} × ${n2("winH", s.winH)} <select data-bg="winShape"><option value="round"${s.winShape === "round" ? " selected" : ""}>rounded</option><option value="oval"${s.winShape === "oval" ? " selected" : ""}>oval</option></select></label>`
      + `<label class="bgins" title="A tray: an insert as well - a card deck on legs inside it with cut-outs that hold the products"${s.style === "tray" ? "" : " hidden"}><input data-bg="insert" type="checkbox"${s.insert ? " checked" : ""}> + an insert</label>`
      + `<span class="bgcuts"${s.style === "insert" || (s.style === "tray" && s.insert) ? "" : " hidden"} style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap"><label title="What the products sit in">Cut-outs <select data-bg="slotShape">${opt(CUTS, s.slotShape)}</select></label>`
      + `<label title="How many">× <input data-bg="slots" type="number" min="1" max="40" step="1" value="${s.slots}" style="width:46px"></label>`
      + `<label title="A cut-out's length (slots / rectangles - along the box)">long <input data-bg="slotLen" type="number" min="5" max="2000" step="1" value="${s.slotLen}" style="width:58px"> mm</label>`
      + `<label title="A cut-out's width (a round hole's diameter)">wide <input data-bg="slotWid" type="number" min="3" max="500" step="0.5" value="${s.slotWid}" style="width:52px"> mm</label>`
      + `<label class="bginsh" title="How high the insert's deck stands in the tray"${s.style === "tray" ? "" : " hidden"}>at <input data-bg="insH" type="number" min="10" max="500" step="1" value="${s.insH}" style="width:52px"> mm</label></span>`;
  }
  /** 3.415.0: the fields a style has (lid / sleeve / insert for a tray, the window's size, the cut-outs) */
  function showFor(box, v) {
    const q = (c) => box.querySelector(c), tray = v.style === "tray";
    [".bglid", ".bgsleeve", ".bgins", ".bginsh"].forEach((c) => { if (q(c)) q(c).hidden = !tray; });
    if (q(".bgwin")) q(".bgwin").hidden = v.win === "none";
    if (q(".bgcuts")) q(".bgcuts").hidden = !(v.style === "insert" || (tray && v.insert));
  }
  const readFields = (box) => { const o = {}; box.querySelectorAll("[data-bg]").forEach((e) => { const k = e.dataset.bg; o[k] = e.type === "checkbox" ? e.checked : e.type === "number" ? +e.value : e.value; }); return o; };
  /** a small drawing of the blank: cut black, folds blue */
  function preview(cv, s) {
    const g = cv.getContext("2d"); g.fillStyle = "#2a2622"; g.fillRect(0, 0, cv.width, cv.height);
    let n; try { n = netOf(s); } catch (e) { g.fillStyle = "#e06060"; g.font = "13px sans-serif"; g.fillText(e.message, 10, 24); return null; }
    const k = Math.min((cv.width - 20) / n.size.w, (cv.height - 30) / n.size.h), X = (q) => cv.width / 2 + q[0] * k, Y = (q) => (cv.height - 14) / 2 - q[1] * k;
    g.beginPath(); n.polys[0].outer.forEach((q, i) => (i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q)))); g.closePath(); g.fillStyle = "#f4efe4"; g.fill(); g.strokeStyle = "#111"; g.lineWidth = 1.2; g.stroke();
    // 3.415.0: the window / cut-outs (holes - the background shows through) and the film's glue line
    (n.polys[0].holes || []).forEach((h) => { g.beginPath(); h.forEach((q, i) => (i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q)))); g.closePath(); g.fillStyle = "#2a2622"; g.fill(); g.strokeStyle = "#111"; g.stroke(); });
    g.setLineDash([3, 3]); g.strokeStyle = "#2e9e44"; (n.seams || []).forEach((sm) => { g.beginPath(); sm.pts.forEach((q, i) => (i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q)))); g.stroke(); }); g.setLineDash([]);
    g.setLineDash([5, 3]); g.strokeStyle = "#2060d0"; n.bends.forEach((b) => { g.beginPath(); g.moveTo(X(b.a), Y(b.a)); g.lineTo(X(b.b), Y(b.b)); g.stroke(); }); g.setLineDash([]);
    g.fillStyle = "#cfc6b4"; g.font = "12px sans-serif"; const more = s.style === "tray" ? [s.lid && (s.win === "lid" ? "+ a lid with a window" : "+ a lid"), s.sleeve && "+ a sleeve", s.insert && "+ an insert (" + s.slots + " cut-outs)"].filter(Boolean).join(" ") : "";
    g.fillText(Math.round(n.size.w) + " × " + Math.round(n.size.h) + " mm flat · " + n.bends.length + " folds · " + n.stock.label + (n.window ? " · 🪟 window (green: the film's glue line)" : "") + (more ? " · " + more : ""), 8, cv.height - 6);
    return n;
  }
  /** 📐 the dialog: style, stock, the inside size, a drawing of the blank -> 📐 Make the box */
  function open() {
    let d = $("bgDlg"); if (d) d.remove();
    d = doc.createElement("dialog"); d.id = "bgDlg"; d.style.cssText = "background:var(--panel,#1d1a15);color:var(--text,#e8e2d6);border:1px solid var(--line,#3a342a);border-radius:10px;padding:12px;max-width:620px";
    const last = (() => { try { return JSON.parse(root.localStorage.getItem("ppboxgen.last") || "null"); } catch (e) { return null; } })(), s = Object.assign({}, DEF, last || {});
    d.innerHTML = `<b>📐 Box generator</b> <span style="color:#9a917f;font-size:12px">- the INSIDE size; each panel adds one stock thickness for its fold</span>`
      + `<div class="bgtpl" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center"><span style="color:#9a917f;font-size:12px">Templates</span>`
      + TEMPLATES.map((x) => `<button type="button" data-tpl="${x.id}" title="${x.tip} - fills the style, stock and size; change them, then 📐 Make">${x.label}</button>`).join("") + `</div>`
      + `<div class="bgf" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;align-items:center">${fieldsHtml(s)}</div><canvas id="bgPrev" width="580" height="300" style="display:block;border-radius:6px"></canvas>`
      + `<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button type="button" id="bgCancel">Cancel</button><button type="button" id="bgMake">📐 Make the box</button></div>`;
    doc.body.appendChild(d);
    const box = d.querySelector(".bgf"), paint = () => { const v = readFields(box); showFor(box, v); preview($("bgPrev"), v); };
    box.addEventListener("input", paint); box.addEventListener("change", paint); paint();
    // 3.410.0: a template fills the fields (the picture follows)
    d.querySelectorAll("[data-tpl]").forEach((b) => { b.onclick = () => { const tp = TEMPLATES.find((x) => x.id === b.dataset.tpl); if (!tp) return; box.innerHTML = fieldsHtml(Object.assign({}, DEF, tp.spec)); paint();
      say("📐 " + tp.label.replace(/^\S+\s/, "") + " - " + tp.tip); if (root.H3TestEvent) root.H3TestEvent("boxgen_template", tp.id); }; });
    $("bgCancel").onclick = () => { d.close(); d.remove(); };
    $("bgMake").onclick = async () => { const v = readFields(box), why = check(v); if (why) { say("📐 " + why); return; } try { root.localStorage.setItem("ppboxgen.last", JSON.stringify(v)); } catch (e) { /* fine */ } d.close(); d.remove(); await make(v); };
    d.showModal(); return d;
  }
  /** the solid panel of a generated box: its size (✎ = made again) and 📦 */
  function panel(b, so) {
    if (!so || !so.boxgen) return;
    const s = Object.assign({}, DEF, so.boxgen), w = doc.createElement("div"); w.className = "sprim ppboxgen";
    w.innerHTML = `<div class="sh">📐 ${(STYLES.find((x) => x[0] === s.style) || [0, "Box"])[1]}</div><div class="bgf" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">${fieldsHtml(s)}</div>`
      + `<div style="margin-top:6px"><button type="button" class="bgnet" title="Fold it, put the artwork on it, print it">📦 Net & mockup</button></div>`;
    const f = w.querySelector(".bgf"); f.addEventListener("change", () => { showFor(f, readFields(f)); resize(so.id, Object.assign({}, s, readFields(f))); });
    w.querySelector(".bgnet").onclick = () => root.PPNet && root.PPNet.open(so);
    b.appendChild(w);
  }
  /** ppflat.js run for a generated box: the blank's own net (no OpenCascade flattening needed) */
  function flatNet(so) { const n = netOf(so.boxgen); return { polys: n.polys, bends: n.bends, seams: n.seams, sheet: n.sheet, labels: n.labels }; }
  root.PPBoxGen = Object.assign({}, pure, { TOOL, HINT, open, make, resize, panel, specOf, flatNet });
})(typeof window !== "undefined" ? window : globalThis);
