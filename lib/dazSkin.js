// bitGen Studio — lib/dazSkin.js (3.24.0): a Daz skin joint's weight map, whichever way the figure stores it.
//
// Tim: "daz horse 3 shows in the library, it adds in the explorer but doesn't show in the viewport of sketcher".
// Genesis 9 (and most props) keep each joint's weights in `node_weights` (one map). TriAx figures - Genesis 3 / 8 and the
// animals made the same way (Daz Horse 3) - may keep them only in `local_weights` {x, y, z} (one map per twist / bend axis)
// with `scale_weights` beside them. Before, only node_weights was read: such a figure was built with every vertex on one
// bone (it never posed). Here: node_weights when there; else per vertex the strongest of the local x / y / z maps (they
// share their region, they differ in falloff per axis); else scale_weights. The caller normalises a vertex's 4 strongest.
//   weightsOf(joint) -> [[vertex, weight] ...]          kindOf(skin) -> "node" | "local" | "scale" | "none"
"use strict";

function pairs(m) { return Array.isArray(m && m.values) ? m.values.filter((p) => Array.isArray(p) && p.length >= 2 && isFinite(+p[0]) && isFinite(+p[1])) : []; }

function weightsOf(jt) {
  if (!jt || typeof jt !== "object") return [];
  const nw = pairs(jt.node_weights);
  if (nw.length) return nw;
  const lw = jt.local_weights;
  if (lw && typeof lw === "object") {
    const best = new Map();
    for (const ax of ["x", "y", "z"]) for (const [v, w] of pairs(lw[ax])) { const k = +v; if (!(best.get(k) >= +w)) best.set(k, +w); }
    if (best.size) return [...best.entries()].sort((a, b) => a[0] - b[0]);
  }
  return pairs(jt.scale_weights);
}
function kindOf(skin) {
  const J = (skin && skin.joints) || [];
  if (J.some((j) => pairs(j.node_weights).length)) return "node";
  if (J.some((j) => j.local_weights && ["x", "y", "z"].some((a) => pairs(j.local_weights[a]).length))) return "local";
  if (J.some((j) => pairs(j.scale_weights).length)) return "scale";
  return "none";
}

module.exports = { weightsOf, kindOf };
