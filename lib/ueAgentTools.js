/* bitGen Studio — lib/ueAgentTools.js (3.154.0): 🎮 THE CHAT'S LLM WORKS IN UNREAL ENGINE 5.8 through the bitGen Bridge plugin
 * (ue/bitGenBridge, 1.6.0+; lib/unreal.js call). Tim (verbatim): "i would like the llm to be able to write apps, and show
 * blueprints for unreal engine. i would like to be able to add models, blueprints, physics, soft body physics using the llm to
 * ue5.8" - he picked "bitGen Bridge + Python": ready-made tools + Unreal Python the LLM writes, run only after a yes.
 *
 *   TOOLS (lib/llmAgent.js, when the prompt docker's 🎮 is on - context.ue):
 *     risk "ue_read"  ue_status, ue_assets, ue_actors                         - read the editor
 *     risk "ue"       ue_place, ue_blueprint, ue_physics, ue_constraint, ue_soft_body - change the open level / make assets;
 *                     ue_simulate (3.156.0) - ▶ Simulate in Editor on / off (bridge 1.7.0; the 🎮 Unreal View docker shows it)
 *     risk "ue_exec"  ue_python - the code is SHOWN on the page (agentTools.ask kind "ue_python") and runs only after a yes
 *   clean.*(args)    the checks (pure - scripts/test-ue315400.js); each tool sends the bridge command of the same idea.
 *   runPython(code)  the 💻 Code docker's ▶ Run in Unreal (the click is the yes) -> {output, result}
 * Units are Unreal's: centimetres, Z up; rotations [roll, pitch, yaw] degrees (as the bridge's other commands).
 */
"use strict";
const UE = () => require("./unreal");

const bad = (m, status) => { const e = new Error(m); e.status = status || 400; return e; };
const num = (v, d) => (v == null || v === "" || !Number.isFinite(+v) ? d : +v);
const vec = (v, d) => { if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { v = v.split(/[ ,]+/).filter(Boolean); } } return Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(+x)) ? v.map(Number) : d; };
const bool = (v, d) => (v == null || v === "" ? d : v === true || v === "true" || v === 1 || v === "1" || v === "yes");
const assetPath = (p) => { const s = String(p || "").trim(); if (!/^\/[A-Za-z0-9_\-/. ]+$/.test(s) || s.includes("..")) throw bad("an asset path like /Game/Props/SM_Chair (from ue_assets)"); return s; };
const label = (s, what) => { const t = String(s || "").trim().slice(0, 80); if (!t) throw bad("say which " + (what || "actor") + " (its label in the level - ue_actors lists them)"); return t; };
const ident = (s, d) => (String(s || d || "").replace(/[^A-Za-z0-9_]/g, "_").replace(/^_+/, "").slice(0, 60) || d);
const arr = (v) => { if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { v = []; } } return Array.isArray(v) ? v : []; };
const KINDS = ["meshes", "skeletal", "blueprints", "materials", "flesh", "sounds", "all"];
const COMP = ["StaticMesh", "SkeletalMesh", "Box", "Sphere", "Capsule", "PointLight", "SpotLight", "Camera", "Audio", "Scene", "Arrow", "Text"];
const JOINTS = ["hinge", "ball", "fixed", "slider"];

const clean = {
  assets(a) { const kind = KINDS.includes(String(a.kind || "").toLowerCase()) ? String(a.kind).toLowerCase() : "meshes"; return { kind, query: String(a.query || a.q || "").slice(0, 80), limit: Math.max(1, Math.min(300, Math.round(num(a.limit, 80)))) }; },
  actors(a) { return { query: String(a.query || a.q || "").slice(0, 80), limit: Math.max(1, Math.min(300, Math.round(num(a.limit, 120)))) }; },
  physics(p) {   // the physics part of place / physics: only what was given
    const o = {}; if (p.simulate != null) o.simulate = bool(p.simulate, true); if (p.mass != null) o.mass = Math.max(0.001, num(p.mass, 1));
    if (p.gravity != null) o.gravity = bool(p.gravity, true); for (const k of ["linear_damping", "angular_damping"]) if (p[k] != null) o[k] = Math.max(0, num(p[k], 0));
    for (const k of ["friction", "restitution"]) if (p[k] != null) o[k] = Math.max(0, Math.min(k === "friction" ? 10 : 1, num(p[k], 0.5)));
    return o;
  },
  place(a) {
    const o = { asset: assetPath(a.asset || a.path), label: String(a.label || a.name || "").slice(0, 80), loc: vec(a.loc || a.location, [0, 0, 0]), rot: vec(a.rot || a.rotation, [0, 0, 0]), scale: vec(a.scale, [1, 1, 1]) };
    const ph = clean.physics(a); if (Object.keys(ph).length) o.physics = ph; return o;
  },
  blueprint(a) {
    const name = ident(a.name, ""); if (!name) throw bad("give the Blueprint a name (BP_Something)");
    const comps = arr(a.components).slice(0, 24).map((c, i) => {
      const type = COMP.find((t) => t.toLowerCase() === String(c.type || "StaticMesh").replace(/Component$/i, "").toLowerCase()); if (!type) throw bad("component " + (i + 1) + ": a type of " + COMP.join(", "));
      const o = { type, name: ident(c.name, type + (i + 1)), loc: vec(c.loc || c.location, [0, 0, 0]), rot: vec(c.rot || c.rotation, [0, 0, 0]), scale: vec(c.scale, [1, 1, 1]) };
      if (c.mesh) o.mesh = assetPath(c.mesh); if (c.material) o.material = assetPath(c.material); if (c.parent) o.parent = ident(c.parent, "");
      const ph = clean.physics(c); if (Object.keys(ph).length) o.physics = ph; return o;
    });
    const vars = arr(a.variables || a.vars).slice(0, 40).map((v) => ({ name: ident(v.name, "Var"), type: ["bool", "int", "float", "string", "vector", "rotator", "name", "text"].includes(String(v.type || "float").toLowerCase()) ? String(v.type || "float").toLowerCase() : "float", value: v.value == null ? "" : String(v.value).slice(0, 200) }));
    const o = { name, folder: "/Game/bitGen/" + (ident(a.folder, "Blueprints") || "Blueprints"), parent: String(a.parent || "Actor").replace(/[^A-Za-z0-9_/.]/g, "").slice(0, 120) || "Actor", components: comps, variables: vars };
    if (a.spawn_at || a.place) o.spawn = { loc: vec(a.spawn_at || (a.place && a.place.loc) || a.place, [0, 0, 0]), rot: vec(a.spawn_rot || (a.place && a.place.rot), [0, 0, 0]) };
    return o;
  },
  physicsTool(a) { const o = Object.assign({ actor: label(a.actor || a.label) }, clean.physics(a)); if (Object.keys(o).length < 2) throw bad("say what to set: simulate, mass, gravity, linear_damping, angular_damping, friction, restitution"); return o; },
  constraint(a) {
    const kind = JOINTS.includes(String(a.kind || a.type || "hinge").toLowerCase()) ? String(a.kind || a.type || "hinge").toLowerCase() : null; if (!kind) throw bad("kind: " + JOINTS.join(" / "));
    const o = { a: label(a.a || a.actor1, "first actor"), b: String(a.b || a.actor2 || "").slice(0, 80), kind, limit: Math.max(0, Math.min(180, num(a.limit, kind === "slider" ? 0 : 45))), axis: ["x", "y", "z"].includes(String(a.axis || "z").toLowerCase()) ? String(a.axis || "z").toLowerCase() : "z", label: String(a.label || "").slice(0, 80) };
    if (a.loc || a.location) o.loc = vec(a.loc || a.location, null); return o;
  },
  softBody(a) { const o = { label: String(a.label || a.name || "SoftBody").slice(0, 80), loc: vec(a.loc || a.location, [0, 0, 0]), rot: vec(a.rot, [0, 0, 0]) }; if (a.asset) o.asset = assetPath(a.asset); if (a.actor) o.actor = label(a.actor); return o; },
  python(a) { const code = String(a.code || a.content || a.script || "").replace(/\r\n/g, "\n"); if (!code.trim()) throw bad("give the Unreal Python to run"); if (code.length > 40000) throw bad("40000 characters of Python at most"); return { code }; },
};

/** the bridge's answer for one command (a clear error when the editor or an older bridge cannot do it) */
async function bridge(cmd, args, ms) {
  try { return await UE().call(cmd, args, ms || 60000); }
  catch (e) {
    if (/unknown command/.test(String(e.message || ""))) throw bad("the Unreal bridge in your project is older than 1.6.0 - update the bitGen Bridge plugin (Settings ▸ 3D ▸ Unreal Engine ▸ install the plugin again) and restart the editor", 422);
    throw e;
  }
}
const strip = (j) => { const o = Object.assign({}, j); delete o.ok; return o; };
async function runPython(code, ms) { return strip(await bridge("exec_python", clean.python({ code }), ms || 120000)); }

const TOOLS = {
  ue_status: { risk: "ue_read", about: "is the Unreal Editor open with the bitGen Bridge? - its project, level, engine and bridge version", args: {},
    async run() { return strip(await bridge("ping", {}, 8000)); } },
  ue_assets: { risk: "ue_read", about: "list assets in the Unreal project (kind: meshes / skeletal / blueprints / materials / flesh / sounds / all; query = part of the name)", args: { kind: "meshes | skeletal | blueprints | materials | flesh | sounds | all", query: "part of the name (optional)" },
    async run(a) { return strip(await bridge("assets", clean.assets(a))); } },
  ue_actors: { risk: "ue_read", about: "list the actors in the open level (label, class, location) - query = part of the label", args: { query: "part of the label (optional)" },
    async run(a) { return strip(await bridge("actors", clean.actors(a))); } },
  ue_place: { risk: "ue", about: "place an asset (a Static Mesh or a Blueprint) in the open level; optional physics: simulate, mass (kg), gravity, linear_damping, angular_damping, friction, restitution", args: { asset: "its path from ue_assets", label: "a label for the actor", loc: "[x, y, z] cm", rot: "[roll, pitch, yaw] (optional)", scale: "[x, y, z] (optional)", simulate: "true = falls / collides (optional)", mass: "kg (optional)" },
    async run(a) { return strip(await bridge("spawn", clean.place(a))); } },
  ue_blueprint: { risk: "ue", about: "make a Blueprint class asset: parent (Actor / Pawn / Character), components (JSON list: {type: StaticMesh / SkeletalMesh / Box / Sphere / Capsule / PointLight / SpotLight / Camera / Audio / Scene / Arrow / Text, name, mesh, material, loc, rot, scale, parent, simulate, mass}), variables ({name, type bool / int / float / string / vector / rotator / name / text, value}); spawn_at [x, y, z] places one. Its node graph cannot be wired from here - show it as a ```blueprint block (the Code docker draws it and gives Unreal's paste text)", args: { name: "BP_Name", parent: "Actor | Pawn | Character", components: "[{...}]", variables: "[{...}] (optional)", spawn_at: "[x, y, z] (optional)" },
    async run(a) { return strip(await bridge("make_blueprint", clean.blueprint(a), 120000)); } },
  ue_physics: { risk: "ue", about: "set an actor's physics: simulate (true / false), mass kg, gravity, linear_damping, angular_damping, friction, restitution (a physical material is made for those two)", args: { actor: "its label (ue_actors)", simulate: "true / false", mass: "kg (optional)", gravity: "true / false (optional)", friction: "0-10 (optional)", restitution: "0-1 bounciness (optional)" },
    async run(a) { return strip(await bridge("set_physics", clean.physicsTool(a))); } },
  ue_constraint: { risk: "ue", about: "join two actors with a physics constraint: kind hinge (swings round axis, ± limit degrees) / ball / fixed / slider (moves along axis, limit cm, 0 = free); b empty = fixed to the world", args: { a: "the first actor's label", b: "the second actor's label (optional)", kind: "hinge | ball | fixed | slider", axis: "x | y | z", limit: "degrees (cm for a slider)" },
    async run(a) { return strip(await bridge("add_constraint", clean.constraint(a))); } },
  ue_soft_body: { risk: "ue", about: "a SOFT BODY (Chaos Flesh - Unreal's deformable solids; the Chaos Flesh plugin must be on): a Chaos deformable solid actor with a Flesh asset (asset = its path from ue_assets kind flesh). Making the Flesh asset (a tetrahedral mesh from a Dataflow) is done in Unreal - say so if there is none", args: { asset: "a Flesh asset path", label: "a label", loc: "[x, y, z] cm" },
    async run(a) { return strip(await bridge("soft_body", clean.softBody(a), 120000)); } },
  // 3.156.0: physics run / stopped in the editor (bridge 1.7.0) - the 🎮 Unreal View docker beside the chat shows it moving
  ue_simulate: { risk: "ue", about: "start (on true) or stop (on false) Simulate in Editor - the physics of the open level runs (things fall, joints swing) and the 🎮 Unreal View docker beside the chat shows it live; stop it before changing the level again", args: { on: "true = start, false = stop" },
    async run(a) { const on = a.on != null ? a.on : a.simulate != null ? a.simulate : true; const r = await require("./ueView").simulate(on === true || on === "true" || on === 1 || on === "1" || on === "yes"); return Object.assign(r, { label: r.simulating ? "physics running (Simulate)" : "Simulate stopped" }); } },
  ue_python: { risk: "ue_exec", about: "run Unreal Python in the editor (import unreal; set result = ... to return a value; print() output comes back) - ONLY when no other ue_ tool can do it. The user sees the code and must say yes", args: { code: "the Python" },
    async run(a, ctx) {
      const { code } = clean.python(a);
      const r = ctx.ask ? await ctx.ask({ kind: "ue_python", code }) : { ok: false, why: "nobody to ask" };
      if (!r.ok) throw bad("not run - " + (r.why || "the user said no"));
      if (ctx.stopped && ctx.stopped()) throw bad("not run - it was stopped");   // 3.605.0
      const out = await runPython(code);
      (ctx.ueDone = ctx.ueDone || []).push("ran Unreal Python (" + code.split("\n").length + " lines)");
      return out;
    } },
};
/** what the model reads back */
function resultText(name, out) {
  if (name === "ue_python") return `TOOL RESULT ue_python: the user said yes - it ran.` + (out.output ? `\nOUTPUT:\n${String(out.output).slice(0, 4000)}` : "") + (out.result != null && out.result !== "None" ? `\nresult = ${String(out.result).slice(0, 2000)}` : "");
  return `TOOL RESULT ${name}:\n` + JSON.stringify(out).slice(0, 5000);
}
/** the model's instructions for these tools (added to llmAgent's systemNote) */
function note() {
  return "\nUNREAL ENGINE 5.8: the ue_ tools work in the user's open Unreal Editor through the bitGen Bridge plugin. Units are centimetres, Z is up, "
    + "rotations are [roll, pitch, yaw] degrees. Look before you change: ue_status if unsure it is open, ue_assets / ue_actors for real paths and labels - never invent a path. "
    + "Prefer the ready-made tools (ue_place, ue_blueprint, ue_physics, ue_constraint, ue_soft_body; ue_simulate to run the physics - the user watches it in the 🎮 Unreal View docker); ue_python only for what they cannot do - the user sees that code and "
    + "says yes or no; if no, do not try it again. A Blueprint's node graph cannot be wired by a tool: after ue_blueprint, show the graph as a ```blueprint block "
    + "(the format in the CODE notes) so the user can paste it into the Blueprint editor. Say in a few lines what you did in Unreal.";
}

module.exports = { TOOLS, clean, bridge, runPython, resultText, note, KINDS, COMP, JOINTS };
