// bitGen Studio — lib/ueImport.js (2.579.0): SEND A MODEL TO UNREAL - the 📐 SolidCraft docker's "Send to Unreal".
// Tim: "add send to blender,send to unreal, send to homebuilder and send to image-editor buttons in soldicraft docker".
// SolidCraft's OBJ is millimetres with Z up; Unreal's OBJ import reads an OBJ as Y up (the format's own convention) in
// centimetres. So the model is rewritten Y up in cm - (x, y, z) mm -> (x, z, -y) / 10 (a rotation: the faces keep their
// winding) - into projects/<p>/unreal/import/<name>.obj, and the bridge plugin (1.4.0: import_mesh) imports it as a
// Static Mesh in /Game/bitGen/SolidCraft and places it in the open level (sent again: replaced where it stood).
//   zUpMmToYupCm(text)        the OBJ rewritten (pure): v and vn lines turned, v scaled; everything else as it was
//   send(model, deps, opts)   model = a file in models3d -> {ok, assets, actor, file, collision, lods} | throws (the bridge's words)
// 3.236.0 (Forma idea 6 - Unreal export extras): a .glb (the 📏 Sketcher's → Unreal) is sent AS IT IS - it used to be read as OBJ
//   text and rewritten (a broken file); glTF is Y up in metres and Unreal's glTF import turns it itself. opts = {collision:
//   "convex" | "box" | "none", lods: 0 - 5} go to the bridge's import_mesh: Unreal makes the convex collision (its own
//   decomposition) and the LODs (its own reduction) on the imported Static Mesh.
//   importArgs(o)             the bridge's extra args, checked (pure)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

function fmt(n) { const r = Math.round(n * 1e6) / 1e6; return Object.is(r, -0) ? "0" : String(r); }
function zUpMmToYupCm(text) {
  return String(text || "").split(/\r?\n/).map((l) => {
    const m = /^(vn?)\s+(\S+)\s+(\S+)\s+(\S+)(.*)$/.exec(l);
    if (!m) return l;
    const x = +m[2], y = +m[3], z = +m[4];
    if (![x, y, z].every(Number.isFinite)) return l;
    const k = m[1] === "v" ? 0.1 : 1;
    return `${m[1]} ${fmt(x * k)} ${fmt(z * k)} ${fmt(-y * k)}${m[5]}`;
  }).join("\n");
}
const COLL = ["convex", "box", "none"];
function importArgs(o) {
  const x = o || {}, out = {};
  if (COLL.includes(x.collision)) out.collision = x.collision;
  const n = Math.round(+x.lods); if (Number.isFinite(n) && n > 0) out.lods = Math.min(5, n);
  return out;
}
async function send(model, deps, opts) {
  const d = deps || {};
  const src = (d.modelPath || require("./m3d").modelPath)(String(model || ""));
  if (!src) { const e = new Error(`no model "${model}" in the project's 3D models`); e.status = 400; throw e; }
  const name = path.basename(src).replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_]/g, "_").slice(0, 60) || "bitGen_mesh";
  const dir = d.dir || path.join(core.pDir("unreal"), "import");
  fs.mkdirSync(dir, { recursive: true });
  const glb = /\.glb$/i.test(src), gltf = /\.gltf$/i.test(src);
  const out = path.join(dir, name + (glb ? ".glb" : gltf ? ".gltf" : ".obj"));
  if (glb || gltf) fs.copyFileSync(src, out);                       // 3.236.0: glTF as it is (Unreal turns Y up / metres itself)
  else fs.writeFileSync(out, zUpMmToYupCm(fs.readFileSync(src, "utf8")));
  const call = d.call || require("./unreal").call;
  const r = await call("import_mesh", Object.assign({ file: out, name, folder: glb || gltf ? "Sketcher" : "SolidCraft", place: true }, importArgs(opts)), 300000);
  return { ok: true, assets: r.assets || [], actor: r.actor || "", file: out, collision: r.collision || "", lods: r.lods || 0 };
}

module.exports = { zUpMmToYupCm, send, importArgs };
