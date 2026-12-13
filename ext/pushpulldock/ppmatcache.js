/* bitGen Studio — ext/pushpulldock/ppmatcache.js (3.371.0): THE 📏 SKETCHER VIEW'S MATERIALS MADE ONCE (window.PPMatCache / require()).
 *
 * Tim (13 Dec): "smooth 3d operations in sketcher it is getting slow with just 1 box". ppview.js rebuild() (every step of a drag) and
 * paintSel() (every hover) threw their materials away and made new ones - and a material disposed before the new one is made takes its
 * compiled shader program with it, so the graphics card compiled the shaders again on every step (measured: 54 shader compiles in a
 * 20-step face drag, 10 just hovering - slow on Windows, where Chrome compiles them through Direct3D). Now a material is made once per
 * look (kind + its settings) and kept; ppview's clear() leaves cached materials alone (only the geometry is thrown away).
 *
 * create(T) -> {get(kind, params) -> a shared material (userData.cached), size(), drop()}; keyOf(kind, params) is pure (Node:
 * scripts/test-pp337100.js): textures / colours / numbers in the key, the same settings = the same key.
 */
(function (root) {
  "use strict";
  /** the key for a material's look: kind + its settings in a fixed order (a texture by its uuid, a colour object by its hex) */
  function keyOf(kind, params) {
    const o = params || {}, ks = Object.keys(o).sort();
    return kind + "|" + ks.map((k) => {
      const v = o[k];
      if (v && typeof v === "object") return k + "=" + (v.uuid ? "tex:" + v.uuid : v.isColor ? "#" + v.getHexString() : Array.isArray(v) ? "[" + v.length + "]" : JSON.stringify(v));
      return k + "=" + String(v);
    }).join(";");
  }
  /** a cache of materials for one three.js (T) */
  function create(T) {
    const map = new Map();
    const get = (kind, params) => {
      const k = keyOf(kind, params);
      let m = map.get(k);
      if (!m) { m = new T[kind](params); m.userData.cached = true; m.userData.cacheKey = k; map.set(k, m); }
      return m;
    };
    /** every cached material disposed (a new view / the context lost) */
    const drop = () => { map.forEach((m) => { try { m.dispose(); } catch (e) { /* gone */ } }); map.clear(); };
    return { get, size: () => map.size, drop };
  }
  const api = { keyOf, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PPMatCache = api;
})(typeof window !== "undefined" ? window : globalThis);
