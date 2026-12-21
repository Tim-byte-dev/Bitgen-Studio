/* ext/codedock/cdpcb.js — 3.493.0: 🧩 the node editor's wires drawn as PCB TRACES (window.H3Pcb; pure - Node tests require it).
 * Tim (21 Dec): "wires could look like a pcb, with vias to make it multilevel?" Two copper layers: TOP (order wires, copper to the
 * hardware, power) and BOTTOM (values, devices, variables, the buses). A trace runs at 0 / 45 / 90° on a grid, round the nodes (never
 * over them); traces on the same layer NEVER cross or touch - one goes down a VIA to the other layer and comes back up instead.
 *   route({ rects, links, grid }) -> [{ id, ok, pts: [[x, y, layer], …], vias: [[x, y], …] }]
 *     rects: [{x, y, w, h}] (the nodes); links: [{ id, net, layer (0 top / 1 bottom - preferred), a: {x, y, dir}, b: {x, y, dir} }]
 *     dir = the way the trace leaves the port (+1 right, -1 left). net = links from the same output share copper.
 *   A* over (x, y, layer) - octile steps, a cost for each turn, for a via and for running on the other layer; a diagonal needs both of
 *   its side cells free (two diagonals can never cross through a corner). A link it cannot route comes back ok: false (drawn straight). */
(function (root) {
  "use strict";
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
  const VIA = 8, OFFL = 0.35, TURN = [0, 0.4, 1.2, 3, 6];
  /** a small binary heap of [f, index] */
  function Heap() { const a = []; return {
    push(f, i) { a.push([f, i]); let k = a.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (a[p][0] <= a[k][0]) break; [a[p], a[k]] = [a[k], a[p]]; k = p; } },
    pop() { const top = a[0], last = a.pop(); if (a.length) { a[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === k) break; [a[m], a[k]] = [a[k], a[m]]; k = m; } } return top; },
    get size() { return a.length; } }; }

  /** route every link; links that could not get through (walled in by earlier ones) go FIRST in a new round - up to 3 rounds, the best
   *  round wins (fewest left unrouted, then fewest vias) */
  function route(o) {
    let best = null, first = [];
    for (let round = 0; round < 3; round++) {
      const r = routeOnce(o, first);
      const bad = r.filter((x) => x && !x.ok).length, vias = r.reduce((a, x) => a + (x ? x.vias.length : 0), 0);
      if (!best || bad < best.bad || (bad === best.bad && vias < best.vias)) best = { r, bad, vias };
      if (!bad) break;
      first = [...new Set([...r.filter((x) => x && !x.ok).map((x) => x.id), ...first])];
    }
    return best.r;
  }
  function routeOnce(o, first) {
    const G = o.grid || 10, rects = o.rects || [], links = o.links || [];
    const xs = [], ys = [];
    for (const r of rects) { xs.push(r.x, r.x + r.w); ys.push(r.y, r.y + r.h); }
    for (const l of links) { xs.push(l.a.x, l.b.x); ys.push(l.a.y, l.b.y); }
    if (!xs.length) return [];
    const M = 8 * G, x0 = Math.floor((Math.min(...xs) - M) / G) * G, y0 = Math.floor((Math.min(...ys) - M) / G) * G;
    const W = Math.ceil((Math.max(...xs) + M - x0) / G) + 1, H = Math.ceil((Math.max(...ys) + M - y0) / G) + 1, N = W * H;
    const cx = (x) => Math.max(0, Math.min(W - 1, Math.round((x - x0) / G - 0.5))), cy = (y) => Math.max(0, Math.min(H - 1, Math.round((y - y0) / G - 0.5)));
    const px = (c) => x0 + c * G + G / 2, py = (c) => y0 + c * G + G / 2;
    const blocked = new Uint8Array(N), occ = [new Int32Array(N), new Int32Array(N)];
    for (const r of rects) {   // a node + a cell round it
      const a = cx(r.x) - 1, b = cx(r.x + r.w) + 1, c = cy(r.y) - 1, d = cy(r.y + r.h) + 1;
      for (let y = Math.max(0, c); y <= Math.min(H - 1, d); y++) for (let x = Math.max(0, a); x <= Math.min(W - 1, b); x++) blocked[y * W + x] = 1;
    }
    const nets = new Map(); let nn = 0; const netId = (k) => { if (!nets.has(k)) nets.set(k, ++nn); return nets.get(k); };
    // each end: a stub straight out of its port, past the node's margin
    const ends = links.map((l) => {
      const sa = { x: l.a.x + l.a.dir * 2.2 * G, y: l.a.y }, sb = { x: l.b.x + l.b.dir * 2.2 * G, y: l.b.y };
      return { l, net: netId(l.net || l.id), sa, sb, ca: [cx(sa.x), cy(sa.y)], cb: [cx(sb.x), cy(sb.y)] };
    });
    // each port's exit cells belong to its own net from the start (no other trace may wall a port in)
    for (const e of ends) for (const [x, y] of [e.ca, e.cb]) { blocked[y * W + x] = 0; for (const dx of [-1, 0, 1]) { const xx = x + dx; if (xx < 0 || xx >= W) continue; const i = y * W + xx; if (blocked[i]) continue; if (!occ[0][i]) occ[0][i] = e.net; if (!occ[1][i]) occ[1][i] = e.net; } }
    // short ones first: they have the fewest ways round
    const len = (e) => Math.abs(e.ca[0] - e.cb[0]) + Math.abs(e.ca[1] - e.cb[1]), pri = (e) => { const k = (first || []).indexOf(e.l.id); return k < 0 ? 1e9 : k; };
    const orderIx = ends.map((e, i) => i).sort((i, j) => pri(ends[i]) - pri(ends[j]) || len(ends[i]) - len(ends[j]));
    const out = new Array(ends.length);
    const free = (L, i, net) => !blocked[i] && (occ[L][i] === 0 || occ[L][i] === net);
    const g = new Float32Array(2 * N), from = new Int32Array(2 * N), dirOf = new Int8Array(2 * N), seen = new Uint32Array(2 * N);
    let stamp = 0;
    for (const k of orderIx) {
      const e = ends[k], pref = e.l.layer || 0, net = e.net;
      stamp++;
      const goal = e.cb[1] * W + e.cb[0], [gx, gy] = e.cb;
      const hfun = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
      const heap = Heap(), si = e.ca[1] * W + e.ca[0];
      for (const L of [0, 1]) { if (!free(L, si, net)) continue; const s = L * N + si; seen[s] = stamp; g[s] = L === pref ? 0 : 2; from[s] = -1; dirOf[s] = e.l.a.dir > 0 ? 0 : 4; heap.push(g[s] + hfun(e.ca[0], e.ca[1]), s); }
      let found = -1, expanded = 0;
      while (heap.size && expanded < (o.maxExpand || 90000)) {
        const [f, s] = heap.pop(); const L = s >= N ? 1 : 0, i = s - L * N, x = i % W, y = (i / W) | 0;
        if (f - hfun(x, y) > g[s] + 1e-6) continue;
        expanded++;
        if (i === goal) { found = s; break; }
        const d0 = dirOf[s];
        for (let d = 0; d < 8; d++) {
          const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const ni = ny * W + nx; if (!free(L, ni, net)) continue;
          if (d & 1) { if (!free(L, y * W + nx, net) || !free(L, ny * W + x, net)) continue; }   // a diagonal: both side cells free
          let turn = Math.abs(d - d0); if (turn > 4) turn = 8 - turn;
          const cost = g[s] + (d & 1 ? 1.414 : 1) + TURN[turn] + (L === pref ? 0 : OFFL), t = L * N + ni;
          if (seen[t] === stamp && g[t] <= cost) continue;
          seen[t] = stamp; g[t] = cost; from[t] = s; dirOf[t] = d; heap.push(cost + hfun(nx, ny), t);
        }
        const o2 = (1 - L) * N + i;   // a via
        if (free(1 - L, i, net)) { const cost = g[s] + VIA; if (!(seen[o2] === stamp && g[o2] <= cost)) { seen[o2] = stamp; g[o2] = cost; from[o2] = s; dirOf[o2] = d0; heap.push(cost + hfun(x, y), o2); } }
      }
      const l = e.l, la = pref;
      if (found < 0) { out[k] = { id: l.id, ok: false, pts: [[l.a.x, l.a.y, la], [e.sa.x, e.sa.y, la], [e.sb.x, e.sb.y, la], [l.b.x, l.b.y, la]], vias: [] }; continue; }
      // back along the path; claim its cells
      const cells = []; for (let s = found; s >= 0; s = from[s]) cells.push(s); cells.reverse();
      for (const s of cells) { const L = s >= N ? 1 : 0; occ[L][s - L * N] = net; }
      const pts = [], vias = [];
      const L0 = cells[0] >= N ? 1 : 0, Ln = cells[cells.length - 1] >= N ? 1 : 0;
      pts.push([l.a.x, l.a.y, L0], [e.sa.x, e.sa.y, L0]);
      for (let j = 0; j < cells.length; j++) {
        const s = cells[j], L = s >= N ? 1 : 0, i = s - L * N, P = [px(i % W), py((i / W) | 0), L];
        const last = pts[pts.length - 1];
        if (j > 0 && last[2] !== L) vias.push([P[0], P[1]]);   // the same cell, the other layer = a via
        pts.push(P);
      }
      pts.push([e.sb.x, e.sb.y, Ln], [l.b.x, l.b.y, Ln]);
      out[k] = { id: l.id, ok: true, pts: tidy(pts), vias };
    }
    return out;
  }
  /** drop repeated points and middles of straight same-layer runs */
  function tidy(pts) {
    const a = [];
    for (const p of pts) { const q = a[a.length - 1]; if (q && Math.abs(q[0] - p[0]) < 0.01 && Math.abs(q[1] - p[1]) < 0.01 && q[2] === p[2]) continue; a.push(p); }
    const b = [];
    for (let i = 0; i < a.length; i++) {
      const p = a[i], q = b[b.length - 1], r = a[i + 1];
      if (q && r && q[2] === p[2] && r[2] === p[2]) { const c = (p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0]); if (Math.abs(c) < 0.01 && (p[0] - q[0]) * (r[0] - p[0]) + (p[1] - q[1]) * (r[1] - p[1]) >= 0) continue; }
      b.push(p);
    }
    return b;
  }
  /** the runs of one layer: [[x, y], …] polylines (for drawing a layer at a time) */
  function runs(pts, layer) {
    const out = []; let cur = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (b[2] === layer && a[2] === layer) { if (!cur) { cur = [[a[0], a[1]]]; out.push(cur); } cur.push([b[0], b[1]]); }
      else cur = null;
    }
    return out;
  }
  root.H3Pcb = { route, runs, tidy };
  if (typeof module !== "undefined" && module.exports) module.exports = root.H3Pcb;
})(typeof window !== "undefined" ? window : globalThis);
