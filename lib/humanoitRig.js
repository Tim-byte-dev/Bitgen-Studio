// bitGen Studio — lib/humanoitRig.js (3.531.0): 🧍 A HUMANOIT CHARACTER MADE READY FOR THE SKETCHER. Tim (24 Dec, verbatim): "can we add tgis to sketcher,
// https://github.com/azakhary/humanoit/tree/main".
// Humanoit's Export ▸ Game-ready GLB is a person in an A-pose with 52 bones (named for Mixamo, Godot or Unreal) and 51 facial shapes. The Sketcher poses
// characters whose bones stand straight in the world and are named as its pose, mirror and Mixamo tools know them (ppdazscene.js, dazmotion.js). convert()
// turns one into the other: every bone's rest turn is taken out (nothing moves: the skin's matrices take it over), the axes lie along the limbs, the bones
// get labels and limits, the pieces (body, eyes, hair, each garment) their names, and the facial shapes are listed for the 🎚 dials.
//   convert(buf) -> {glb, info: {bones, missing, pieces, faces: [names], height, triangles, profile, notes: []}}      throws {status 422} with what to export
//   idOf(jointName) -> the Sketcher's bone name | ""      faceLabel("mouthSmileLeft") -> "Mouth smile left"      faceGroup(name)      (all pure)
"use strict";
const F = () => require("../static/dazformula.js"), G = () => require("./glbMerge");
const bad = (m) => Object.assign(new Error(m), { status: 422 });
const WANT = "In Humanoit choose Export ▸ Game-ready GLB";

/* ---- the bones: [our name, label, twist-first order, limits of the left / middle one, Mixamo, Godot, Unreal] */
const B = [
  ["hip", "Hip", "YZX", { x: [-180, 180], y: [-180, 180], z: [-180, 180] }, "Hips", "Hips", "pelvis"], ["abdomen", "Waist", "YZX", { x: [-25, 45], y: [-25, 25], z: [-25, 25] }, "Spine", "Spine", "spine_01"],
  ["abdomen2", "Middle back", "YZX", { x: [-20, 35], y: [-20, 20], z: [-20, 20] }, "Spine1", "Chest", "spine_03"], ["chest", "Chest", "YZX", { x: [-20, 25], y: [-20, 20], z: [-15, 15] }, "Spine2", "UpperChest", "spine_05"],
  ["neck", "Neck", "YZX", { x: [-30, 40], y: [-40, 40], z: [-35, 35] }, "Neck", "Neck", "neck_01"], ["head", "Head", "YZX", { x: [-30, 30], y: [-50, 50], z: [-25, 25] }, "Head", "Head", "head"]];
const LIMB = [
  ["Collar", "shoulder blade", "XYZ", { x: [-30, 30], y: [-25, 20], z: [-15, 50] }, "Shoulder", "Shoulder", "clavicle"], ["Shldr", "upper arm", "XYZ", { x: [-90, 90], y: [-115, 50], z: [-50, 135] }, "Arm", "UpperArm", "upperarm"],
  ["ForeArm", "forearm", "XYZ", { x: [-90, 85], y: [-140, 10], z: [-25, 25] }, "ForeArm", "LowerArm", "lowerarm"], ["Hand", "hand", "XYZ", { x: [-30, 30], y: [-30, 30], z: [-80, 75] }, "Hand", "Hand", "hand"],
  ["Thigh", "thigh", "YZX", { x: [-120, 40], y: [-75, 75], z: [-25, 85] }, "UpLeg", "UpperLeg", "thigh"], ["Shin", "shin", "YZX", { x: [-10, 150], y: [-20, 20], z: [-10, 10] }, "Leg", "LowerLeg", "calf"],
  ["Foot", "foot", "XYZ", { x: [-45, 75], y: [-25, 25], z: [-30, 30] }, "Foot", "Foot", "foot"], ["Toe", "toes", "XYZ", { x: [-65, 45], y: [-15, 15], z: [-15, 15] }, "ToeBase", "Toes", "ball"]];
const FING = [["Thumb", "Thumb", "Thumb"], ["Index", "Index", "Index"], ["Mid", "Middle", "Middle"], ["Ring", "Ring", "Ring"], ["Pinky", "Pinky", "Little"]];
const flip = (l) => ({ x: l.x, y: [-l.y[1], -l.y[0]], z: [-l.z[1], -l.z[0]] });
const SPEC = new Map(), NAMES = new Map();
(function make() {
  const add = (id, label, order, lim, names) => { SPEC.set(id, { label, order, lim }); names.forEach((n) => NAMES.set(n.toLowerCase(), id)); };
  for (const [id, label, order, lim, m, g, u] of B) add(id, label, order, lim, [m, g, u]);
  for (const [S, s, W] of [["Left", "l", "Left "], ["Right", "r", "Right "]]) {
    for (const [k, label, order, lim, m, g, u] of LIMB) add(s + k, W + label, order, s === "l" ? lim : flip(lim), [S + m, S + g, u + "_" + s]);
    for (const [k, m, g] of FING) for (let i = 1; i <= 3; i++) {
      const lim = k === "Thumb" ? { x: [-40, 40], y: [-60, 60], z: [-60, 60] } : { x: [-15, 15], y: [-20, 20], z: [-95, 30] }, gp = (k === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"])[i - 1];
      add(s + k + i, W + { Thumb: "thumb", Index: "index finger", Mid: "middle finger", Ring: "ring finger", Pinky: "little finger" }[k] + " " + i, "XYZ", s === "l" ? lim : flip(lim), [S + "Hand" + m + i, S + g + gp, m.toLowerCase() + "_0" + i + "_" + s]);
    }
  }
})();
const CORE = ["hip", "head", "lShldr", "rShldr", "lForeArm", "rForeArm", "lThigh", "rThigh", "lShin", "rShin"];
const idOf = (name) => NAMES.get(String(name || "").replace(/^.*mixamorig\d*[:_]?/i, "").toLowerCase()) || "";

/* ---- the facial shapes */
const faceLabel = (n) => { const s = String(n || "").replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const faceGroup = (n) => { const s = String(n || ""); return /^(?:eye|blink)/i.test(s) ? "Eyes" : /^brow/i.test(s) ? "Brows" : /^(?:mouth|lip)/i.test(s) ? "Mouth" : /^(?:jaw|tongue)/i.test(s) ? "Jaw and tongue" : /^(?:cheek|nose)/i.test(s) ? "Cheeks and nose" : "Other"; };

/* ---- 4 x 4 matrices, column first as in glTF */
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], T = (p) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
function localOf(n) {
  if (Array.isArray(n.matrix) && n.matrix.length === 16) return n.matrix.slice();
  const t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
}
/** the smallest turn that lays our axis along a bone, as the Euler angles boneQuat() reads */
function orientAlong(axis, dir) {
  const l = Math.hypot(...dir); if (l < 1e-6) return [0, 0, 0];
  const d = dir.map((v) => v / l), a = axis, dot = a[0] * d[0] + a[1] * d[1] + a[2] * d[2]; if (dot > 0.99999) return [0, 0, 0];
  const c = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]], q = [c[0], c[1], c[2], 1 + dot], n = Math.hypot(...q); if (n < 1e-6) return [0, 0, 0];
  const e = F().eulerFrom("XYZ", q.map((v) => v / n)); return [e.x, e.y, e.z].map((v) => Math.round(v * 1000) / 1000);
}
/** what a mesh is, from its name (Humanoit's own: "Fitted body", "Left eye", "Eyelash cards", "Teeth") and its garment record */
function kindOf(name, extras) {
  const s = String(name || "").toLowerCase(), g = extras && extras.ultrahumanGarment; if (g) return "clothing";
  if (/fitted body|^body$/.test(s)) return "figure"; if (/teeth|tongue|gum|dent|mouth|throat|tooth/.test(s)) return "mouth"; if (/eye|iris|cornea|lash|tear/.test(s)) return "eyes";
  if (/hair|groom|strand|scalp|beard|brow|stubble|moustache|mustache|lock|braid|pony|bun\b/.test(s)) return "hair"; return "other";
}

function convert(buf) {
  const { json: J, bin } = G().parse(buf), nodes = J.nodes || [], req = J.extensionsRequired || [];
  if (req.some((x) => /draco|meshopt/i.test(x))) throw bad("this .glb is compressed (" + req.join(", ") + ") - " + WANT + " and bring that file in");
  const skins = J.skins || []; if (!skins.length) throw bad("this .glb has no skeleton - " + WANT + " (52 bones), not a still model");
  const joints = new Set(); skins.forEach((s) => (s.joints || []).forEach((j) => joints.add(j)));
  const idByNode = new Map(), used = new Set();
  for (const j of joints) { const id = idOf(nodes[j] && nodes[j].name); if (id && !used.has(id)) { used.add(id); idByNode.set(j, id); } }
  const gone = CORE.filter((id) => !used.has(id)); if (gone.length) throw bad(`the bones of this .glb are not ones the Sketcher can pose (${gone.map((g) => SPEC.get(g).label.toLowerCase()).join(", ")} not found) - ${WANT}`);
  /* ---- where everything stands now */
  const parent = new Map(); nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const W = new Array(nodes.length), world = (i) => { if (W[i]) return W[i]; const p = parent.get(i); W[i] = I(); return (W[i] = p == null ? localOf(nodes[i]) : mul(world(p), localOf(nodes[i]))); }; nodes.forEach((_n, i) => world(i));
  const pos = (j) => [W[j][12], W[j][13], W[j][14]], up = (j) => { let p = parent.get(j); while (p != null && !joints.has(p)) p = parent.get(p); return p == null ? null : p; };
  const underJoint = (i) => { const p = parent.get(i); return p != null && joints.has(p); }, jp = new Map([...joints].map((j) => [j, up(j)]));
  /* ---- the skins take over each bone's rest turn: T(p)^-1 x its world x the old inverse bind - the rest shape stays to the bit */
  const views = J.bufferViews = J.bufferViews || [], acc = J.accessors = J.accessors || [], extra = []; let len = bin.length + ((4 - (bin.length % 4)) % 4); const pad0 = Buffer.alloc(len - bin.length);
  const ibmOf = (s) => { const a = s.inverseBindMatrices == null ? null : acc[s.inverseBindMatrices], v = a && views[a.bufferView]; return (k) => { if (!v) return I(); const at = (v.byteOffset || 0) + (a.byteOffset || 0) + k * (v.byteStride || 64), m = []; for (let q = 0; q < 16; q++) m.push(bin.readFloatLE(at + q * 4)); return m; }; };
  for (const s of skins) {
    const get = ibmOf(s), out = Buffer.alloc(s.joints.length * 64);
    s.joints.forEach((j, k) => { const p = pos(j), m = mul(T([-p[0], -p[1], -p[2]]), mul(W[j], get(k))); m.forEach((v, q) => out.writeFloatLE(q % 4 === 3 ? (q === 15 ? 1 : 0) : v, k * 64 + q * 4)); });
    views.push({ buffer: 0, byteOffset: len, byteLength: out.length }); acc.push({ bufferView: views.length - 1, componentType: 5126, count: s.joints.length, type: "MAT4" }); s.inverseBindMatrices = acc.length - 1; extra.push(out); len += out.length;
  }
  /* ---- the bones straight, each under the bone above it; what hangs on a bone (nails, rings) stays where it was */
  nodes.forEach((n, i) => { if (n.children) { n.children = n.children.filter((c) => !joints.has(c)); if (!n.children.length) delete n.children; } if (!joints.has(i) && underJoint(i)) { const p = pos(parent.get(i)); n.matrix = mul(T([-p[0], -p[1], -p[2]]), W[i]); delete n.translation; delete n.rotation; delete n.scale; } });
  const scene = (J.scenes = J.scenes && J.scenes.length ? J.scenes : [{ nodes: [] }])[J.scene || 0]; J.scene = J.scene || 0; scene.nodes = (scene.nodes || []).filter((i) => !joints.has(i));
  for (const j of joints) {
    const n = nodes[j], p = pos(j), q = jp.get(j), o = q == null ? [0, 0, 0] : pos(q); delete n.matrix; delete n.rotation; delete n.scale; n.translation = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    if (q == null) scene.nodes.push(j); else (nodes[q].children = nodes[q].children || []).push(j);
  }
  /* ---- our bones: the axis that twists lies along the limb */
  const node = new Map([...idByNode].map(([j, id]) => [id, j])), next = { Collar: "Shldr", Shldr: "ForeArm", ForeArm: "Hand", Hand: "Mid1", Thigh: "Shin", Shin: "Foot" }, bones = {};
  for (const [id, sp] of SPEC) {
    if (!node.has(id)) continue; let par = jp.get(node.get(id)); while (par != null && !idByNode.has(par)) par = jp.get(par);
    const s = /^[lr][A-Z]/.test(id) ? id[0] : "", k = s ? id.slice(1) : id, m = /^(.*?)([123])$/.exec(k), nx = s && (next[k] ? s + next[k] : m && +m[2] < 3 ? s + m[1] + (+m[2] + 1) : ""), from = m && m[2] === "3" ? s + m[1] + "2" : id, to = m && m[2] === "3" ? id : nx;
    let orient = [0, 0, 0];
    if (to && node.has(to) && node.has(from)) { const a = pos(node.get(from)), b = pos(node.get(to)), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; orient = /^(Thigh|Shin)$/.test(k) ? orientAlong([0, 1, 0], d.map((v) => -v)) : orientAlong([1, 0, 0], s === "l" ? d : d.map((v) => -v)); }
    bones[id] = { name: nodes[node.get(id)].name, label: sp.label, order: sp.order, orient, lim: sp.lim, parent: par == null ? null : idByNode.get(par) };
  }
  /* ---- the pieces, by name; the body carries the bones */
  const count = (m) => (J.meshes[m].primitives || []).reduce((t, p) => t + (p.indices != null ? acc[p.indices].count : (acc[p.attributes.POSITION] || {}).count || 0) / 3, 0), meshes = nodes.map((n, i) => i).filter((i) => nodes[i].mesh != null);
  let body = meshes.find((i) => nodes[i].skin != null && kindOf(nodes[i].name || J.meshes[nodes[i].mesh].name, nodes[i].extras) === "figure"); if (body == null) body = meshes.filter((i) => nodes[i].skin != null).sort((a, b) => count(nodes[b].mesh) - count(nodes[a].mesh))[0];
  if (body == null) throw bad("nothing in this .glb is bound to its skeleton - " + WANT);
  const seen = new Map(), pieces = [];
  for (const i of meshes) {
    const n = nodes[i], ex = n.extras || J.meshes[n.mesh].extras || {}, raw = String(n.name || J.meshes[n.mesh].name || "part"); let kind = i === body ? "figure" : kindOf(raw, ex); if (kind === "figure" && i !== body) kind = "other";
    let name = kind === "figure" ? "Body" : kind === "other" && /nail|toe|finger/i.test(raw) ? "Nails" : String((ex.ultrahumanGarment && ex.ultrahumanGarment.name) || raw).replace(/[()_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "part";
    if (name !== "Nails") { const c = (seen.get(name + kind) || 0) + 1; seen.set(name + kind, c); if (c > 1) name += " " + c; }
    n.name = `${name} (${kind})`; if (!pieces.some((q) => q.name === name && q.kind === kind)) pieces.push({ name, kind });
  }
  const bm = J.meshes[nodes[body].mesh], tn = (m) => (m.extras && Array.isArray(m.extras.targetNames) ? m.extras.targetNames : []), faces = [...new Set(meshes.flatMap((i) => tn(J.meshes[nodes[i].mesh])))].filter((n) => !/^jcm:/.test(n));
  bm.extras = Object.assign({}, bm.extras, { daz: { note: "made in Humanoit", from: "humanoit", muscles: "none", model: { mods: {}, formulas: [] }, rest: {}, bones, faces: faces.map((n) => ({ n, label: faceLabel(n), group: faceGroup(n) })) } });
  const notes = []; if ((J.animations || []).length) { delete J.animations; notes.push("its own animation was left out - the 🎬 Motion tab plays Mixamo ones on it"); }
  if (!faces.length) notes.push("no facial shapes in it - the Game-ready GLB has 51");
  if (joints.size > 120) notes.push(`its full studio skeleton (${joints.size} bones) - the Game-ready GLB (52 bones) poses more cleanly`);
  /* ---- how tall, how many triangles */
  let lo = Infinity, hi = -Infinity; const a = acc[bm.primitives[0].attributes.POSITION]; if (a && a.min && a.max) { lo = a.min[1]; hi = a.max[1]; }
  (J.buffers = J.buffers && J.buffers.length ? J.buffers : [{}])[0].byteLength = len;
  return { glb: G().glb(J, Buffer.concat([bin, pad0, ...extra])), info: { bones: Object.keys(bones).length, missing: [...SPEC.keys()].filter((id) => !bones[id]), joints: joints.size, pieces, faces, height: isFinite(hi - lo) ? Math.round((hi - lo) * 1000) / 1000 : 0, triangles: Math.round(meshes.reduce((t, i) => t + count(nodes[i].mesh), 0)), notes } };
}
module.exports = { convert, idOf, faceLabel, faceGroup, kindOf, SPEC, WANT };
