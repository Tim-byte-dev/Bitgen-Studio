/* bitGen Studio — lib/ueView.js (3.156.0): THE 🎮 UNREAL VIEW DOCKER's server side (beside the chat - ext/ueviewdock).
 *
 * Tim (verbatim): "is it possible to preview the mesh/body/physics in another docker in prompt chat?" … "both" (a live view of
 * the open Unreal level with ▶ Simulate, and the mesh shown in bitGen's own 3D viewer).
 *   simulate(on)        ▶ Simulate in Editor / ⏹ end it; on undefined = only ask -> {simulating, play_world}
 *   bounds(actor, play) an actor's box -> {actor, center, extent, radius} (focus on it)
 *   actors(query)       the open level's actors [{label, cls, loc}] (bridge 1.6.0's "actors")
 *   meshes(query)       Static + Skeletal Mesh assets [{path, name, cls}]
 *   exportMesh({asset | actor})  the bridge writes the mesh into the project's models3d/ as ue_<name>.glb (or .obj when
 *                       Unreal's glTF Exporter is off) -> {name, format, asset} - bitGen's 3D viewer loads it from
 *                       GET /api/tlcanvas/model/<name> (it is a model of the project from then on: a timeline 3D layer can use it)
 *   clean.*             the checks (pure - scripts/test-ue315600.js)
 * The live picture itself is lib/ueLive.js's frame (POST /api/unreal/frame) - with play: true while simulating.
 * Bridge 1.7.0 has simulate / bounds / export_mesh; an older one -> "update the bitGen Bridge plugin (1.7.0)".
 * Routes: routes/ueView.js.
 */
"use strict";
const path = require("path");
const UE = () => require("./unreal");

const bad = (m, status) => { const e = new Error(m); e.status = status || 400; return e; };
const assetPath = (p) => { const s = String(p || "").trim(); if (!/^\/[A-Za-z0-9_\-/. ]+$/.test(s) || s.includes("..")) throw bad("an asset path like /Game/Props/SM_Chair"); return s; };
const label = (s) => { const t = String(s || "").trim().slice(0, 80); if (!t) throw bad("say which actor (its label in the level)"); return t; };
const fileName = (s) => "ue_" + (String(s || "mesh").split("/").pop().replace(/\..*$/, "").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "mesh");

const clean = {
  simulate: (b) => (b && b.on != null ? { on: b.on === true || b.on === "true" || b.on === 1 || b.on === "1" } : {}),
  bounds: (b) => ({ actor: label(b && b.actor), play: !!(b && b.play) }),
  query: (q) => String(q || "").slice(0, 80),
  mesh: (b) => { const x = b || {}; if (x.asset) return { asset: assetPath(x.asset) }; if (x.actor) return { actor: label(x.actor) }; throw bad("pick a mesh asset or an actor"); },
  fileName,
};

async function bridge(cmd, args, ms) {
  try { return await UE().call(cmd, args, ms || 60000); }
  catch (e) {
    if (/unknown command/.test(String(e.message || ""))) throw bad("the bitGen Bridge plugin in your Unreal project is older than 1.7.0 - update it (🎮 Load UE project, or Settings ▸ 3D ▸ Unreal Engine ▸ install the plugin again) and restart the editor", 422);
    throw e;
  }
}
const strip = (j) => { const o = Object.assign({}, j); delete o.ok; return o; };

async function simulate(on) { return strip(await bridge("simulate", clean.simulate({ on }), 60000)); }
async function bounds(b) { return strip(await bridge("bounds", clean.bounds(b), 15000)); }
async function actors(q) { return strip(await bridge("actors", { query: clean.query(q), limit: 300 }, 20000)); }
async function meshes(q) {
  const query = clean.query(q);
  const [a, b] = await Promise.all([bridge("assets", { kind: "meshes", query, limit: 200 }, 20000), bridge("assets", { kind: "skeletal", query, limit: 100 }, 20000)]);
  return { items: (a.items || []).concat(b.items || []), more: !!(a.more || b.more) };
}
async function exportMesh(b, deps) {
  const c = clean.mesh(b), dir = (deps && deps.dir) || require("./m3d").dir();
  c.out = path.join(dir, fileName(c.asset || c.actor) + ".glb");
  const j = await bridge("export_mesh", c, 180000);
  const file = String(j.file || "");
  if (!file || path.dirname(path.resolve(file)) !== path.resolve(dir)) throw bad("Unreal wrote the mesh somewhere else (" + file + ")", 502);
  return { name: path.basename(file), format: j.format || path.extname(file).slice(1), asset: j.asset || c.asset || "" };
}

module.exports = { clean, simulate, bounds, actors, meshes, exportMesh };
