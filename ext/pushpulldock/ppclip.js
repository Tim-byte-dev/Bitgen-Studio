/* bitGen Studio — ext/pushpulldock/ppclip.js (3.566.0): SHAPES JOINED AND CUT WITHOUT GIVING UP (window.PPClip / require()).
 * polygon-clipping now and then loses its way when two walls' lines are the same but for the last digit ("Unable to pop() ..."):
 * a house of twenty rooms then came out as loose walls. wrap(pc) -> the same union / difference / intersection / xor; one that
 * fails is tried again with its points on a grid of 0.01, 0.1, then 1 mm. The first try is as before: what worked is unchanged.
 * Node: scripts/test-house566.js. */
(function (root) {
  "use strict";
  let of = null, made = null;
  const snap = (g, k) => (typeof g[0] === "number" ? [Math.round(g[0] * k) / k, Math.round(g[1] * k) / k] : g.map((x) => snap(x, k)));
  function wrap(pc) {
    if (!pc || pc === of) return pc ? made : pc;
    const op = (name) => (...a) => { let err = null; for (const k of [0, 1e5, 1e4, 1e3]) { try { return pc[name].apply(pc, k ? a.map((g) => snap(g, k)) : a); } catch (e) { err = err || e; } } throw err; };
    of = pc; made = Object.assign({}, pc, { union: op("union"), difference: op("difference"), intersection: op("intersection"), xor: op("xor") }); return made;
  }
  const api = { wrap };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPClip = api;
})(typeof window !== "undefined" ? window : globalThis);
