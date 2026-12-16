/* bitGen Studio — ext/pushpulldock/ppprepress.js (3.412.0): 🖨 PREPRESS for a box net's print - step 5 of claude/PROPOSAL-PACKAGING.md
 * (part 1). window.PPPrepress.
 *
 * Tim (verbatim): "continue next please" - the packaging road's next step: what a print shop asks for, and printing a big net at home.
 *   SPOT COLOURS  the cut lines go into the .pdf as the spot colour "Dieline" and the folds as "Creases" (Separation colour spaces,
 *                 100 % magenta / 100 % cyan as their stand-ins) - a print shop's RIP sends them to the cutter, never onto the card.
 *                 spots(PL, pdf, page) -> stroke(name, segs [[a, b]] (pt), width pt, dash pt[] | null)
 *   TILES         a net bigger than the paper over A4 / A3 / Letter sheets: the fewest sheets (portrait or landscape), each with a
 *                 printable area inside its margin, OVERLAP mm shared with the next sheet (grey band), registration crosses at the
 *                 area's corners and a label (A1, A2 … B1 - rows top to bottom) - print at 100 %, line the crosses up, tape.
 *                 tiles(page {w, h} mm, sheet "a4" | "a3" | "letter", {overlap, margin}) -> {sheet: {w, h}, cols, rows, area: {w, h},
 *                 tiles: [{col, row, x0, y0, label}]} (x0, y0: the net page's mm at the tile area's bottom-left)
 * Pure (Node: scripts/test-prepress412.js). */
(function (root) {
  "use strict";
  const SHEETS = { a4: [210, 297], a3: [297, 420], letter: [215.9, 279.4] };
  const SHEET_LABELS = [["fit", "One page the size of the net"], ["a4", "A4 sheets (tiled)"], ["a3", "A3 sheets (tiled)"], ["letter", "Letter sheets (tiled)"]];
  const SPOTS = { Dieline: [0, 1, 0, 0], Creases: [1, 0, 0, 0] };   // CMYK stand-ins (what a viewer shows)
  function layout(pw, ph, sw, sh, overlap, margin) {
    const aw = sw - 2 * margin, ah = sh - 2 * margin, step = (a) => Math.max(1, a - overlap);
    const n = (len, a) => (len <= a ? 1 : 1 + Math.ceil((len - a) / step(a)));
    const cols = n(pw, aw), rows = n(ph, ah);
    return { cols, rows, aw, ah, count: cols * rows };
  }
  function tiles(page, sheet, o) {
    const S = SHEETS[sheet] || SHEETS.a4, ov = Math.max(0, +((o || {}).overlap != null ? o.overlap : 10)), mg = Math.max(0, +((o || {}).margin != null ? o.margin : 8));
    const P = layout(page.w, page.h, S[0], S[1], ov, mg), L = layout(page.w, page.h, S[1], S[0], ov, mg);
    const land = L.count < P.count, use = land ? L : P, sw = land ? S[1] : S[0], sh = land ? S[0] : S[1];
    const out = [], letter = (r) => String.fromCharCode(65 + (r % 26)) + (r >= 26 ? Math.floor(r / 26) : "");
    for (let r = 0; r < use.rows; r++) for (let c = 0; c < use.cols; c++) {
      // rows counted from the TOP of the net (A at the top), the page's y from the bottom
      const x0 = Math.min(c * (use.aw - ov), Math.max(0, page.w - use.aw)), yTop = Math.min(r * (use.ah - ov), Math.max(0, page.h - use.ah));
      out.push({ col: c, row: r, x0: Math.round(x0 * 1000) / 1000, y0: Math.round((page.h - yTop - use.ah) * 1000) / 1000, label: letter(r) + (c + 1) });
    }
    return { sheet: { w: sw, h: sh }, landscape: land, cols: use.cols, rows: use.rows, area: { w: use.aw, h: use.ah }, overlap: ov, margin: mg, tiles: out };
  }
  /** the spot colours on a pdf-lib page: -> stroke(name, segs, width, dash) */
  function spots(PL, pdf, page) {
    const ctx = pdf.context, N = (s) => PL.PDFName.of(s), res = page.node.Resources();
    let cs = res.lookup(N("ColorSpace"));
    if (!cs) { cs = ctx.obj({}); res.set(N("ColorSpace"), cs); }
    Object.keys(SPOTS).forEach((name) => {
      const fn = ctx.register(ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: SPOTS[name], N: 1 }));
      cs.set(N(name), ctx.register(ctx.obj([N("Separation"), N(name), N("DeviceCMYK"), fn])));
    });
    const O = PL.PDFOperator, ON = PL.PDFOperatorNames;
    return function stroke(name, segs, width, dash) {
      const ops = [PL.pushGraphicsState(), O.of(ON.StrokingColorspace, [N(name)]), O.of(ON.StrokingColorN, [PL.PDFNumber.of(1)]), PL.setLineWidth(width), PL.setDashPattern(dash || [], 0)];
      segs.forEach(([a, b]) => { ops.push(PL.moveTo(a[0], a[1]), PL.lineTo(b[0], b[1])); });
      ops.push(PL.stroke(), PL.popGraphicsState());
      page.pushOperators(...ops);
    };
  }
  const api = { SHEETS, SHEET_LABELS, SPOTS, tiles, spots };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPPrepress = api;
})(typeof window !== "undefined" ? window : globalThis);
