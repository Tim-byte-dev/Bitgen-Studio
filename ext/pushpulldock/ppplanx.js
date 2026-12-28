/* bitGen Studio — ext/pushpulldock/ppplanx.js (3.566.0): WHAT A WALL IS MADE OF AND WHERE THE ROOF'S LINES RUN, ON THE FLOOR PLAN
 * (window.PPPlanX / require()) - added to ppplan.js's symbols, so the 📐 view and the 📄 Plans sheets both have them.
 *
 * Tim: "exterior walls are 245mm thick, 9.5mm gyprock, 90mm studs, airgap and bricks, interior walls are 90mm thick, gyprock, 70mm
 * studs, gyprock. (please show this in the plans), also i am not certain how u placed the ridge beams"
 *
 *   wallLayers(A, z, H, hid, col)  every typed wall's layers as fills (brick, frame, batts, plasterboard; an air gap = the paper),
 *                                  the openings cut out                                      A.struct.planLayers === false: off
 *   legend(A, z, H, hid, col, under)  (under = metres kept free below the walls: a sheet's dimensions)
 *                                    a cut through each wall type in use, eight times the size, its layers in millimetres + the total
 *   roofLines(A, z, H, hid, col)   the eaves, ridges, hips and valleys dashed, the ridges named and with their height over the floor
 *                                                                                            A.struct.planRoof: on
 * Pure. Node: scripts/test-house566.js (with globalThis.polygonClipping). */
(function (root) {
  "use strict";
  const PC = () => (root.PPClip ? root.PPClip.wrap(root.polygonClipping) : root.polygonClipping || null), WT = () => root.PPWallType, lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const COL = { brick: "#a5614a", block: "#a9a59c", concrete: "#a9a59c", stone: "#9b968c", render: "#d8cfbd", weatherboard: "#b78a5c", fibre: "#c9c5bb", metal: "#8f979d", tiles: "#b9c6cc", wrap: "#6f93b8", batten: "#b88f5c", board: "#e3c558", insul: "#e3c558", timber: "#d3a566", steel: "#9aa3ab", plaster: "#f3f1ea", wetboard: "#b9d6c4" };
  const area2 = (P) => { let s = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; }); return s / 2; };
  const ring = (P) => { const r = (area2(P) < 0 ? P.slice().reverse() : P).map((p) => [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6]); r.push(r[0].slice()); return r; };
  const mm = (v) => String(Math.round(v * 10000) / 10);
  const typed = (A, z, H, hid) => (A.rooms || []).filter((R) => Math.abs(R.z - z) < 0.01 && !hid("room:" + R.id) && R.wt).flatMap((R) => H.mitreQuads(R).filter((q) => R.wt[q.i] && !hid("room:" + R.id + ":wall:" + q.i)).map((q) => ({ R, q, T: WT().find(A, R.wt[q.i]) }))).filter((w) => w.T);
  const on = (A) => !!(WT() && !(A.struct && A.struct.planLayers === false));
  function wallLayers(A, z, H, hid, paper) {
    const pc = PC(); if (!pc || !on(A)) return [];
    const by = new Map(), put = (c, P) => { if (!by.has(c)) by.set(c, []); by.get(c).push([ring(P)]); };
    typed(A, z, H, hid).forEach(({ q, T }) => { const tot = WT().total(T), [lS, lE, rE, rS] = q.quad; WT().section(T).forEach((x) => { const a = x.from / tot, b = x.to / tot; put(x.k === "gap" ? "gap" : COL[x.k] || "#cccccc", [lerp(rS, lS, b), lerp(rE, lE, b), lerp(rE, lE, a), lerp(rS, lS, a)]); }); });
    if (!by.size) return [];
    const cut = (A.ops || []).map((op) => H.opInfo(A, op)).filter((I) => I && Math.abs(I.R.z - z) < 0.01).map((I) => [ring(I.rect)]), out = [];
    by.forEach((L, c) => { try { let U = pc.union.apply(null, L); if (cut.length) U = pc.difference.apply(null, [U].concat(cut)); U.forEach((g) => out.push({ rings: g, col: c === "gap" ? paper : c, k: "wall", layer: true })); } catch (e) { /* this layer is not shown */ } });
    return out.sort((a, b) => (a.col === COL.timber ? 1 : 0) - (b.col === COL.timber ? 1 : 0));
  }
  /** -> {fills, lines, texts} under the plan's left end */
  function legend(A, z, H, hid, col, under) {
    const out = { fills: [], lines: [], texts: [] }; if (!on(A)) return out;
    const W = typed(A, z, H, hid), ids = [...new Set(W.map((w) => w.T.id))]; if (!ids.length) return out;
    let x0 = Infinity, y0 = Infinity; (A.rooms || []).forEach((R) => { if (Math.abs(R.z - z) < 0.01) R.pts.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); }); });
    const K = 12, h = 1.25, y1 = y0 - Math.max(3.3, (under || 0) + 1.35); let x = x0;
    const L = (pts, c) => out.lines.push({ pts, col: c || col.ink, k: "sym", dash: false });
    ids.slice(0, 6).forEach((id) => {
      const T = WT().find(A, id), S = WT().section(T), tot = WT().total(T), w = Math.max(tot * K, 0.5), kind = W.some((q) => q.T.id === id && H.wallKind(A, q.R, q.q.i) === "ext") ? "Outside wall" : "Inside wall";
      S.forEach((s) => { const a = x + s.from / tot * w, b = x + s.to / tot * w; out.fills.push({ rings: [ring([[a, y1 - h], [b, y1 - h], [b, y1], [a, y1]])], col: s.k === "gap" ? col.fill : COL[s.k] || "#cccccc", k: "furn" }); L([[a, y1 - h], [a, y1]], col.dim);
        if (s.ins) { const n = 7, z0 = []; for (let i = 0; i <= n; i++) z0.push([i % 2 ? b - 0.03 : a + 0.03, y1 - h * i / n]); L(z0, "#9a7a1e"); } });
      L([[x, y1], [x + w, y1], [x + w, y1 - h], [x, y1 - h], [x, y1]]);
      L([[x, y1 + 0.16], [x + w, y1 + 0.16]]); [x, x + w].forEach((q) => L([[q - 0.05, y1 + 0.11], [q + 0.05, y1 + 0.21]]));
      const long = S.map((s) => mm(s.t) + "  " + (s.k === "timber" ? "timber frame" : s.k === "gap" ? "air gap" : s.k === "plaster" ? "plasterboard" : WT().LAYERS[s.k].label.toLowerCase()) + (s.ins ? " + batts" : "")), tw = Math.max(...long.map((t) => t.length)) * 0.13;
      out.texts.push({ p: [x + w / 2, y1 + 0.36], t: mm(tot), h: 0.25, col: col.text, bold: true }, { p: [x + (w + 0.35 + tw) / 2, y1 + 0.8], t: kind + " · " + mm(tot) + " mm", h: 0.32, col: col.text, bold: true });
      long.forEach((t, i) => { const y = y1 - 0.09 - i * 0.29; out.fills.push({ rings: [ring([[x + w + 0.14, y - 0.06], [x + w + 0.27, y - 0.06], [x + w + 0.27, y + 0.06], [x + w + 0.14, y + 0.06]])], col: S[i].k === "gap" ? col.fill : COL[S[i].k] || "#cccccc", k: "furn" }); L([[x + w + 0.14, y - 0.06], [x + w + 0.27, y - 0.06], [x + w + 0.27, y + 0.06], [x + w + 0.14, y + 0.06], [x + w + 0.14, y - 0.06]], col.dim); out.texts.push({ p: [x + w + 0.36 + t.length * 0.065, y], t, h: 0.23, col: col.text }); });
      x += w + 0.6 + tw + 0.7;
    });
    return out;
  }
  function roofLines(A, z, H, hid, col) {
    const out = { lines: [], texts: [] }; if (!(A.struct && A.struct.planRoof)) return out;
    (A.roofs || []).forEach((rf) => {
      if (rf.type === "flat" || rf.type === "follow" || !rf.rooms.some((id) => { const R = A.rooms.find((q) => q.id === id); return R && Math.abs(R.z - z) < 0.01; })) return;
      const F = H.roofFrame(A, rf); if (!F) return; const tops = H.roofShape(rf.type, F.W, F.D, rf.over, F.top, Math.tan(rf.pitch * Math.PI / 180), F.t, rf, F.ring).tops, P = (p) => [F.o[0] + F.U[0] * p[0] + F.V[0] * p[1], F.o[1] + F.U[1] * p[0] + F.V[1] * p[1]], seen = new Set(), lo = Math.min(...tops.flatMap((Q) => Q.map((p) => p[2])));
      tops.forEach((Q) => Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], k = [a, b].map((p) => p.map((v) => v.toFixed(3)).join()).sort().join("|"); if (seen.has(k)) return; seen.add(k);
        const A2 = P(a), B2 = P(b), len = Math.hypot(B2[0] - A2[0], B2[1] - A2[1]), flat = Math.abs(a[2] - b[2]) < 1e-4; out.lines.push({ pts: [A2, B2], col: flat && a[2] > lo + 0.05 ? "#d4553a" : col.glass, k: "sym", dash: true, roof: flat ? (a[2] > lo + 0.05 ? "ridge" : "eave") : "slope" });
        if (flat && a[2] > lo + 0.05 && len > 1.2) out.texts.push({ p: [(A2[0] + B2[0]) / 2 + (Math.abs(B2[0] - A2[0]) < 0.1 ? 0.75 : 0), (A2[1] + B2[1]) / 2 + 0.16], t: "ridge " + (a[2] - z).toFixed(2) + " m", h: 0.2, col: "#d4553a" }); }));
    });
    return out;
  }
  const api = { COL, wallLayers, legend, roofLines };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPPlanX = api;
})(typeof window !== "undefined" ? window : globalThis);
