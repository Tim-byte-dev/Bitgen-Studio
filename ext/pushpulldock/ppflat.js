/* bitGen Studio — ext/pushpulldock/ppflat.js (3.327.0): ▭ THE FLAT PATTERN of a sheet metal / card / paper solid (window.PPFlat / require())
 * - FUSION-GAP 13. Tim: "go next with your suggestion" (the flat pattern + its DXF - cutting templates for card box nets too).
 *
 *   From the solid's own steps (its plan's ops), not by guessing from its shape: a ⌐ fold is left out (it only bent the strip it took
 *   from the flat sheet, so leaving it out IS the flat sheet) and its line kept as a bend line; a ⌐ flange becomes its side pushed out
 *   by BA + length (BA = angle × (r + K t) - static/body3docc.js flatFlange) with its bend line BA / 2 out; cuts / holes / anything
 *   drawn on the still-flat sheet come along as they are. A step that sits on a part already bent (a flange on a flange, a fold drawn
 *   on a folded flap - origami past the first layer) is listed as NOT UNFOLDED instead of being put in the wrong place.
 *   The flat sheet's TOP face read by OpenCascade (flatOf) -> loops (x, y) -> the 1:1 sheet: cut lines (VISIBLE), bend up = valley
 *   (CENTER, dash-dot, blue), bend down = mountain (HIDDEN, dashed, red), each bend labelled "UP 90° R2"; .svg / .pdf / .dxf
 *   (ppdrawout.js writers: the layers come from the classes).
 *   flatJob(job, sheet) -> {job, folds, skipped, top}  clipToLoops(a, b, loops)  areaOf(loops)  svgOf(name, flat, sheet)
 *   menu(anchor, so)  run(so) -> Promise {svg, w, h, area, bends, skipped}
 * Pure (Node: scripts/test-pp332700.js): flatJob, clipToLoops, areaOf, polysOf, svgOf.
 */
(function (root) {
  "use strict";
  const req = (p) => { try { return typeof require === "function" ? require(p) : null; } catch (e) { return null; } };
  const OCC = () => root.Body3DOCC || req("../../static/body3docc.js"), B3 = () => root.Body3D || req("../../static/body3d.js");
  const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** the flat job: -> {job: {ops}, folds: [{a, b (3D), up, angle, radius}], skipped: [names], top (the flat sheet's top z)} */
  function flatJob(job, sheet) {
    const ops = (job && job.ops) || [], base = ops[0];
    if (!base || base.op !== "extrude") throw new Error("the flat pattern needs a sheet metal solid that starts from a ⬆ Extrude");
    const z0 = Math.min(base.z || 0, (base.z || 0) + base.dist), top = Math.max(base.z || 0, (base.z || 0) + base.dist), tol = Math.max(1e-3, sheet.t * 0.05);
    const folds = [], cuts = [], skipped = [], out = [base], seams = [];   // 3.355.0: + seams (✂ slit / 🧴 glue / ┄ score) - their lines, coloured
    // a point of the flat sheet that no fold so far has moved: in the base's layer, on the staying side of every fold
    const onBase = (q) => q && q[2] >= z0 - tol && q[2] <= top + tol && cuts.every((c) => d3(q, c.m) <= c.s0 + tol);
    const pointsOf = (op) => [].concat(op.at ? [op.at.o] : [], (op.refs || []).map((r) => r.p), (op.pts || []).map((r) => r.p || r), op.ref ? [op.ref.p] : []).filter(Array.isArray);
    ops.slice(1).forEach((op) => {
      const name = op.id || op.op;
      if (op.op === "surfsketch" && op.use === "fold") {
        const F = OCC().foldFrame(op), mid = [0, 1, 2].map((k) => (F.P0[k] + F.P1[k]) / 2);   // the line's own middle (not where the drawing began)
        if (!onBase(mid)) { skipped.push({ id: op.id, why: "a fold drawn on a part already folded" }); return; }
        folds.push({ a: F.P0, b: F.P1, up: op.fold.up !== false, angle: op.fold.angle, radius: op.fold.radius, kind: "fold", id: op.id });   // 3.356.0: + id (the 2D net edits it)
        cuts.push({ m: F.m, s0: d3(F.P0, F.m) - F.ba / 2 });
        return;                                                           // left out: the flat sheet is as it was
      }
      if (op.op === "surfsketch" && op.seam) {                          // 3.355.0: a seam - its lines on the flat sheet (a slit is cut too)
        const L = seamLines(op);
        if (!L.every((pl) => pl.every(onBase))) { skipped.push({ id: op.id, why: "a seam drawn on a part already folded" }); return; }
        L.forEach((pl) => seams.push({ pts: pl, kind: op.seam }));
        if (op.seam === "slit") out.push(op);
        return;
      }
      if (op.op === "flange") {
        if (!op.refs.every((r) => onBase(r.p))) { skipped.push({ id: op.id, why: "a flange on a part already bent" }); return; }
        out.push(Object.assign({}, op, { op: "flatflange", ba: (op.angle * Math.PI / 180) * (op.radius + op.k * op.thick) }));
        return;
      }
      const P = pointsOf(op);
      if (P.length && !P.every(onBase)) { skipped.push({ id: op.id, why: "it sits on a part already bent" }); return; }
      out.push(op);
    });
    return { job: Object.assign({}, job, { ops: out }), folds, skipped, top, seams };
  }
  /** 3.355.0: a seam's open lines in 3D (its sketch plane: at.o + x·X + y·Y, Y = n × X) */
  function seamLines(op) {
    const at = op.at || {}, u = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => x / l); }, n = u(at.n || [0, 0, 1]), X = u(at.x || [1, 0, 0]);
    const Y = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]], o = at.o || [0, 0, 0];
    return (op.paths || []).map((pl) => pl.map((q) => [0, 1, 2].map((i) => o[i] + X[i] * q[0] + Y[i] * q[1])));
  }
  /** 3.355.0: the seam kinds' colours (the 3D view, the flat pattern, the .dxf layers) and words */
  const SEAM = { slit: { col: "#9b30d9", cls: "sslit", word: "✂ slit (cut, opens when folded)" }, glue: { col: "#2e9e44", cls: "sglue", word: "🧴 glue / join" }, score: { col: "#e07a10", cls: "sscore", word: "┄ score (marked, not folded)" } };
  /** a loop's segments as a polygon */
  const polyOf = (segs) => { const P = B3().segPoly(segs, 5 * Math.PI / 180); return P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-9 ? P.slice(0, -1) : P; };
  /** the flat sheet's loops (flatOf's {outer, holes}) -> [{outer: poly, holes: [poly]}] */
  const polysOf = (loops) => (loops || []).map((L) => ({ outer: polyOf(L.outer), holes: (L.holes || []).map(polyOf) }));
  const area2 = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const areaOf = (polys) => polys.reduce((s, L) => s + Math.abs(area2(L.outer)) - L.holes.reduce((h, P) => h + Math.abs(area2(P)), 0), 0);
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const inside = (p, polys) => polys.some((L) => inPoly(p, L.outer) && !L.holes.some((H) => inPoly(p, H)));
  /** a bend line (2D a -> b) clipped to the sheet: the parts inside it -> [[a, b]] */
  function clipToLoops(a, b, polys) {
    const ts = [0, 1], dx = b[0] - a[0], dy = b[1] - a[1];
    polys.forEach((L) => [L.outer].concat(L.holes).forEach((P) => P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) return;
      const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / den;
      if (t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
    })));
    ts.sort((x, y) => x - y); const at = (t) => [a[0] + dx * t, a[1] + dy * t], out = [];
    for (let i = 0; i + 1 < ts.length; i++) { if (ts[i + 1] - ts[i] < 1e-9) continue; if (inside(at((ts[i] + ts[i + 1]) / 2), polys)) out.push([at(ts[i]), at(ts[i + 1])]); }
    return out;
  }
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const f3 = (x) => (Math.round(x * 1000) / 1000).toString();
  /** the 1:1 sheet: flat = {polys, bends [{a, b (2D), up, angle, radius}], skipped}; -> {svg, w, h, area} */
  function svgOf(name, flat, sheet) {
    const polys = flat.polys, all = [].concat(...polys.map((L) => L.outer));
    if (!all.length) throw new Error("the flat sheet has no outline");
    const minx = Math.min(...all.map((p) => p[0])), maxx = Math.max(...all.map((p) => p[0])), miny = Math.min(...all.map((p) => p[1])), maxy = Math.max(...all.map((p) => p[1]));
    const M = 15, w = maxx - minx, h = maxy - miny, W = Math.ceil(w + 2 * M), H = Math.ceil(h + 2 * M + 16), X = (p) => [p[0] - minx + M, maxy - p[1] + M];
    const pts = (P) => P.map((p) => X(p).map(f3).join(",")).join(" "), out = [];
    polys.forEach((L) => [L.outer].concat(L.holes).forEach((P) => out.push('<polygon class="vis" points="' + pts(P) + '"/>')));
    let nb = 0;
    (flat.bends || []).forEach((bd) => clipToLoops(bd.a, bd.b, polys).forEach(([a, b]) => {
      nb++; const A = X(a), B = X(b), cl = bd.up ? "cl" : "hid", mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], ang = Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI, rot = ang > 90 ? ang - 180 : ang < -90 ? ang + 180 : ang;
      out.push('<line class="' + cl + '" x1="' + f3(A[0]) + '" y1="' + f3(A[1]) + '" x2="' + f3(B[0]) + '" y2="' + f3(B[1]) + '"/>');
      out.push('<text class="bl" x="' + f3(mid[0]) + '" y="' + f3(mid[1] - 1.2) + '" text-anchor="middle"' + (Math.abs(rot) > 0.5 ? ' transform="rotate(' + f3(rot) + " " + f3(mid[0]) + " " + f3(mid[1]) + ')"' : "") + ">" + (bd.up ? "UP" : "DOWN") + " " + f3(bd.angle) + "° R" + f3(bd.radius) + "</text>");
    }));
    let ns = 0;
    // a slit's line is drawn over its own cut (clipped to the sheet's overall box - a slit right across splits the sheet, its line in the gap)
    const boxLoop = [{ outer: [[minx, miny], [maxx, miny], [maxx, maxy], [minx, maxy]], holes: [] }];
    (flat.seams || []).forEach((sm) => { const c = (SEAM[sm.kind] || SEAM.score).cls, within = sm.kind === "slit" ? boxLoop : polys.map((L) => ({ outer: L.outer, holes: [] })); for (let i = 0; i + 1 < sm.pts.length; i++) clipToLoops(sm.pts[i], sm.pts[i + 1], within).forEach(([a, b]) => { ns++; const A = X(a), B = X(b); out.push('<line class="' + c + '" x1="' + f3(A[0]) + '" y1="' + f3(A[1]) + '" x2="' + f3(B[0]) + '" y2="' + f3(B[1]) + '"/>'); }); });   // 3.355.0
    const area = areaOf(polys);
    out.push('<text class="vn" x="' + M + '" y="' + f3(H - 9) + '">' + esc(name) + " - flat pattern 1:1 · " + f3(w) + " × " + f3(h) + " mm · t " + sheet.t + " mm · K " + sheet.k + "</text>");
    out.push('<text class="sm" x="' + M + '" y="' + f3(H - 4) + '">cut = solid lines · bend UP (valley) = dash-dot · bend DOWN (mountain) = dashed' + ((flat.seams || []).length ? " · slit = purple · glue / join = green · score = orange dashed" : "") + ((flat.skipped || []).length ? " · not unfolded: " + flat.skipped.length + " step(s)" : "") + "</text>");
    const css = ".vis{fill:none;stroke:#000;stroke-width:.35}.cl{stroke:#1a5fb4;stroke-width:.3;stroke-dasharray:6 1.5 1 1.5}.hid{stroke:#c01c28;stroke-width:.3;stroke-dasharray:3 1.5}.bl{font:2.5px sans-serif;fill:#333}.vn{font:bold 3.5px sans-serif}.sm{font:2.5px sans-serif;fill:#555}.sslit{stroke:#9b30d9;stroke-width:.35}.sglue{stroke:#2e9e44;stroke-width:.45}.sscore{stroke:#e07a10;stroke-width:.3;stroke-dasharray:2 1}";   // 3.355.0: + the seams
    const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + W + 'mm" height="' + H + 'mm" viewBox="0 0 ' + W + " " + H + '"><title>' + esc(name) + " flat pattern</title><style>" + css + '</style><rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>' + out.join("") + "</svg>\n";
    return { svg, w, h, area, bends: nb, seams: ns };
  }
  const pure = { flatJob, polysOf, areaOf, clipToLoops, svgOf, seamLines, SEAM };

  /* ---------------- the page */
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }
  const P = () => root.H3PushPull, say = (t) => { try { if (P() && P().msg) P().msg(t); } catch (e) { /* fine */ } };
  /** -> Promise {svg, w, h, area, bends, skipped, name} */
  async function run(so) {
    if (so && so.boxgen && root.PPBoxGen) {   // 3.358.0: 📐 a generated box is its own flat blank - its net, no flattening
      const net = root.PPBoxGen.flatNet(so), s0 = svgOf(so.name, { polys: net.polys, bends: net.bends, skipped: [], seams: net.seams }, net.sheet);
      return Object.assign(s0, { skipped: [], name: so.name, warnings: [], net });   // net.labels: the panels' names (3.359.0)
    }
    const sheet = root.PPSheet && root.PPSheet.rulesOf(so); if (!sheet) throw new Error("▭ the flat pattern is for sheet metal - ▤ Sheet metal ▸ Make it sheet metal first");
    const sk = so.sk || {}, pl = B3().plan(root.PPParams ? root.PPParams.bodyNow(so) : so.body, (id) => sk[id] || null);
    if (pl.errors && pl.errors.length) throw new Error(pl.errors[0].msg);
    const fj = flatJob(pl.job, sheet), R = await OCC().load(), r = OCC().flatOf(R, fj.job, fj.top), polys = polysOf(r.loops);
    const bends = fj.folds.concat(r.bends).map((b) => ({ a: [b.a[0], b.a[1]], b: [b.b[0], b.b[1]], up: b.up, angle: b.angle, radius: b.radius, id: b.id, kind: b.kind, tab: !!b.tab }));
    const seams = (fj.seams || []).map((sm) => ({ kind: sm.kind, pts: sm.pts.map((p) => [p[0], p[1]]) }));   // 3.355.0
    const s = svgOf(so.name, { polys, bends, skipped: fj.skipped, seams }, sheet);
    return Object.assign(s, { skipped: fj.skipped, name: so.name, warnings: r.warnings, net: { polys, bends, seams, sheet } });   // 3.356.0: + the raw net (ppnet.js)
  }
  const FMT = { svg: "image/svg+xml", pdf: "application/pdf", dxf: "application/dxf" };
  /** ▭ to a file: fmt svg | pdf | dxf -> Promise the file's data */
  function save(so, fmt) {
    const f = FMT[fmt] ? fmt : "svg", X = root.PPDrawOut, B = root.H3Busy;
    const work = () => run(so).then((r) => {
      const data = f === "svg" ? r.svg : f === "pdf" ? X.pdf(r.svg, { title: so.name + " flat pattern" }) : X.dxf(r.svg);
      const a = doc.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: FMT[f] })); a.download = String(so.name).replace(/[^\p{L}\p{N} ._-]+/gu, "_") + " flat pattern." + f;
      doc.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      say("▭ " + a.download + " - " + Math.round(r.w * 10) / 10 + " × " + Math.round(r.h * 10) / 10 + " mm at 1:1, " + r.bends + " bend line" + (r.bends === 1 ? "" : "s") + (r.skipped.length ? " · ⚠ not unfolded: " + r.skipped.map((x) => x.why).join("; ") : ""));
      PF.last = { w: r.w, h: r.h, area: r.area, bends: r.bends, seams: r.seams, skipped: r.skipped, fmt: f };
      try { if (root.H3TestEvent) root.H3TestEvent("pp_flat", f); } catch (e) { /* fine */ }
      return data;
    });
    return (B && B.heavy ? B.heavy("Unfolding the sheet", work) : work()).catch((e) => { say("▭ flat pattern: " + (e.message || e)); return null; });
  }
  function menu(anchor, so) {
    if (!P() || !P().menu || !anchor) return save(so, "svg");
    P().menu(anchor, [{ head: "▭ Flat pattern - 1:1, millimetres" }, { label: ".dxf - for a cutter / CAD (cut, bend up, bend down on their own layers)", run: () => save(so, "dxf") },
      { label: ".pdf - to print at 100 % and cut by hand", run: () => save(so, "pdf") }, { label: ".svg - to view / edit as a picture", run: () => save(so, "svg") }]
      .concat(root.PPNet ? [{ head: "📦 With artwork" }, { label: "📦 Net & mockup - the artwork on the net, a 3D mockup, 🖨 print to cut…", run: () => root.PPNet.open(so) }] : []));   // 3.356.0
    return null;
  }
  const PF = Object.assign({}, pure, { run, save, menu, last: null });
  root.PPFlat = PF;
})(typeof window !== "undefined" ? window : globalThis);
