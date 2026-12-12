/* pcpzpresets.js — 🎛 THE 🧩 PUZZLE TOOL'S PRESETS (3.346.0), window.PCPuzzlePresets.
 *
 * Tim (verbatim, with pictures of jigsaw cuts - a 70-piece XL and a 260-piece "Unique" landscape, a kids' tray puzzle, chunky coloured
 * pieces, a photo puzzle -, of shattered glass and of bullet holes in metal): "can we add these puzzle shapes, bulletholes and presets to
 * our puzzle tool - for bulletholes every hole clicked to be random".
 *
 *   BUILT-IN   ready-made settings for the 🧩 Puzzle tool, in groups (🧩 Jigsaw, 🧸 Kids, 🎬 FX, 🪟 Glass & 🧱 stone). A jigsaw preset
 *              names a piece COUNT, not rows x cols: the rows and cols are fitted to the layer it goes on (its width : height), so the
 *              pieces come out near square on a landscape or a portrait alike.
 *   YOURS      💾 the bar's settings saved under a name (localStorage, through the tool's own store - kept on this computer), listed under
 *              ★ Yours; 🗑 takes one away. Nothing that belongs to one layer is saved (its pieces taken out, its box, its bullet holes, its
 *              impact point, the ids of its picture layers).
 * Pure (Node: scripts/test-pz346.js): BUILTIN, GROUPS, fitCount, patchOf, cleanForSave, userList, saveUser, deleteUser, find.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const GROUPS = ["🧩 Jigsaw", "🧸 Kids", "🎬 FX", "🪟 Glass & 🧱 stone"];
  const PCS = { look: "pieces", seam: 1, seamColor: "#000000", light: 135 };
  const BUILTIN = [
    { id: "classic24", group: "🧩 Jigsaw", name: "🧩 Classic - 24 pieces", count: 24, set: Object.assign({}, PCS, { style: "classic", knob: 22, depth: 45, fillet: 5, corner: 0 }) },
    { id: "classic100", group: "🧩 Jigsaw", name: "🧩 Classic - 100 pieces", count: 100, set: Object.assign({}, PCS, { style: "classic", knob: 22, depth: 40, fillet: 4, corner: 0 }) },
    { id: "classic500", group: "🧩 Jigsaw", name: "🧩 Classic - 500 pieces", count: 500, set: Object.assign({}, PCS, { style: "classic", knob: 24, depth: 35, fillet: 3, corner: 0 }) },
    { id: "classic1000", group: "🧩 Jigsaw", name: "🧩 Classic - 1000 pieces", count: 1000, set: Object.assign({}, PCS, { style: "classic", knob: 24, depth: 30, fillet: 2, corner: 0 }) },
    { id: "unique70", group: "🧩 Jigsaw", name: "🌀 Unique XL - 70 big pieces", count: 70, set: Object.assign({}, PCS, { style: "unique", knob: 26, depth: 50, fillet: 6, corner: 0 }) },
    { id: "unique260", group: "🧩 Jigsaw", name: "🌀 Unique - 260 pieces", count: 260, set: Object.assign({}, PCS, { style: "unique", knob: 26, depth: 40, fillet: 4, corner: 0 }) },
    { id: "photo48", group: "🧩 Jigsaw", name: "📷 Photo puzzle - 48 raised pieces", count: 48, set: Object.assign({}, PCS, { style: "classic", knob: 24, depth: 75, fillet: 10, corner: 0 }) },
    { id: "tray12", group: "🧸 Kids", name: "🧸 Kids' tray - 12 chunky pieces", count: 12, set: Object.assign({}, PCS, { style: "classic", knob: 30, depth: 60, fillet: 9, seam: 2, corner: 40 }) },
    { id: "tray24", group: "🧸 Kids", name: "🧸 Kids' tray - 24 pieces", count: 24, set: Object.assign({}, PCS, { style: "classic", knob: 28, depth: 55, fillet: 7, seam: 2, corner: 35 }) },
    { id: "smash", group: "🎬 FX", name: "💥 Smashed through - a big hole", set: { look: "shatter", holeSize: 34, rows: 7, cols: 26, knob: 36, depth: 60, hole: "clear" } },
    { id: "chip", group: "🎬 FX", name: "💥 Stone chip - cracks from one point", set: { look: "shatter", holeSize: 2, rows: 5, cols: 30, knob: 18, depth: 40, hole: "picture" } },
    { id: "spider", group: "🎬 FX", name: "🕸 Spider-web crack", set: { look: "cobweb", holeSize: 3, rows: 10, cols: 20, knob: 12, depth: 35, hole: "picture" } },
    { id: "metal", group: "🎬 FX", name: "🔩 Bullet holes in metal", set: { look: "bullets", bulletKind: "metal", bullet: 24, bulletVary: 45, hole: "dark" } },
    { id: "glassshots", group: "🎬 FX", name: "🪟 Bullet holes in glass", set: { look: "bullets", bulletKind: "glass", bullet: 14, bulletVary: 35, hole: "dark" } },
    { id: "wallshots", group: "🎬 FX", name: "🧱 Bullet holes in a wall", set: { look: "bullets", bulletKind: "wall", bullet: 18, bulletVary: 50, hole: "dark" } },
    { id: "church", group: "🪟 Glass & 🧱 stone", name: "🪟 Church window", count: 60, set: { look: "glass", lead: 7, leadColor: "#3b3b3b", glass: 80, tint: 75, tintOn: true, tintMode: "jewel", reflect: 30, knob: 18, depth: 45, fillet: 5 } },   // 3.347.0: tinted + a reflection
    { id: "granite", group: "🪟 Glass & 🧱 stone", name: "🧱 Granite wall", count: 40, set: { look: "stone", texture: "granite", texLayer: 0, texName: "", mortar: 7, depth: 55, fillet: 6, knob: 20 } },
  ];
  /** rows x cols for about count pieces over a box w x h - the pieces near square (4 : 3 when the box is not known) */
  function fitCount(count, w, h) {
    const a = w > 0 && h > 0 ? w / h : 4 / 3, n = clamp(Math.round(+count) || 1, 1, 3600);
    const cols = clamp(Math.round(Math.sqrt(n * a)), 1, 60), rows = clamp(Math.round(n / cols), 1, 60);
    return { rows, cols };
  }
  /** a preset's settings for a box [x, y, w, h] (its count fitted to it; no box = 4 : 3) */
  function patchOf(p, box) {
    const o = Object.assign({}, p && p.set);
    if (p && p.count) Object.assign(o, fitCount(p.count, box ? box[2] : 0, box ? box[3] : 0));
    return o;
  }
  const PER_LAYER = ["removed", "box", "on", "holes", "impact", "texLayer", "picLayer", "mosaicLayer", "mosaicName", "picName"];
  /** the bar's settings without what belongs to one layer */
  function cleanForSave(opt) { const o = Object.assign({}, opt); for (const k of PER_LAYER) delete o[k]; if (o.texture === "layer") { o.texture = "granite"; delete o.texName; } return o; }
  const KEY = "presets";
  /** your presets [{id: "u:<name>", group: "★ Yours", name, set}] from a store {get(k, d), set(k, v)} */
  function userList(store) {
    const raw = store && store.get ? store.get(KEY, []) : [];
    return (Array.isArray(raw) ? raw : []).filter((p) => p && typeof p.name === "string" && p.name.trim() && p.set && typeof p.set === "object").slice(0, 40)
      .map((p) => ({ id: "u:" + p.name.trim().slice(0, 40), group: "★ Yours", name: p.name.trim().slice(0, 40), set: cleanForSave(p.set) }));
  }
  /** 💾 save (or replace, by name) -> the list */
  function saveUser(store, name, opt) {
    const nm = String(name || "").trim().slice(0, 40); if (!nm) return null;
    const list = userList(store).filter((p) => p.name !== nm).map((p) => ({ name: p.name, set: p.set }));
    list.push({ name: nm, set: cleanForSave(opt) }); store.set(KEY, list.slice(-40));
    return userList(store);
  }
  /** 🗑 take one away (by name or "u:<name>") -> true if it was there */
  function deleteUser(store, name) {
    const nm = String(name || "").replace(/^u:/, ""), list = userList(store), left = list.filter((p) => p.name !== nm);
    if (left.length === list.length) return false;
    store.set(KEY, left.map((p) => ({ name: p.name, set: p.set }))); return true;
  }
  /** a preset by id - built in, or one of yours (ids "u:<name>") */
  const find = (id, user) => BUILTIN.find((p) => p.id === id) || (user || []).find((p) => p.id === id) || null;
  const api = { BUILTIN, GROUPS, fitCount, patchOf, cleanForSave, userList, saveUser, deleteUser, find };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCPuzzlePresets = api;
})(typeof window !== "undefined" ? window : globalThis);
