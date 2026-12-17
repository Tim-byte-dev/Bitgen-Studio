/* 3.453.0 - a character's RefMods live in the CHARACTER'S OWN FOLDER (Tim, 18 Dec: "can we keep the refmods in the characters folder?").
 *
 *   characters/<id>/refmods/riley_2.safetensors          (+ its .json sidecar when the pack wrote one)
 *
 * How ComfyUI finds them (read from the sources, 18 Dec):
 *   - ComfyUI-MiniMaxH3Mod 54f93eb common.refmods_dir(): a mod is SAVED into the FIRST folder registered for "refmods"; nodes._find_mod_path
 *     / _list_mod_names LOAD from every registered folder, names relative to it ("<id>/refmods/riley_2"); a path that leaves the folder
 *     (a symlink / junction) is refused, so a link cannot do it.
 *   - ComfyUI utils/extra_config.py: each section of extra_model_paths.yaml, a value split on "\n" = several paths, in order;
 *     is_default (absent here) would put them first. It is read when ComfyUI starts.
 * So bitGen writes its own `bitgen_refmods:` section: refmods = ComfyUI's models/refmods FIRST (still where every extraction lands -
 * the RefMod library and Tim's own workflows unchanged), then bitGen's characters folder. When a character's extraction lands, bitGen
 * moves it into the character's folder and checks ComfyUI's RefMod loader lists it under its new name; if not (ComfyUI has not been
 * restarted since the section was added) it goes back to models/refmods and the answer says to restart ComfyUI once. */
"use strict";
const fs = require("fs");
const path = require("path");

const SECTION = "bitgen_refmods";
const LOADER = "MiniMaxH3RefModsLoader";
let deps = null;
const D = () => deps || (deps = { comfy: require("./comfy"), core: require("./core"), chars: require("./characters"), fetch: (...a) => fetch(...a) });
/** tests swap these */
function setDeps(d) { deps = Object.assign({}, D(), d || {}); }

const comfyAbs = () => { const d = (D().comfy.comfyCfg().dir || "").trim(); return d ? (path.isAbsolute(d) ? d : path.join(D().core.BASE, d)) : ""; };
/** the folder that holds ComfyUI's main.py (where extra_model_paths.yaml is read from) */
function comfyRoot() { const d = comfyAbs(); if (!d) return ""; for (const c of [path.join(d, "ComfyUI"), d]) if (fs.existsSync(path.join(c, "main.py"))) return c; return ""; }
/** ComfyUI's models/refmods - where the pack saves (bitGen's lib/refmods.modPath uses the configured dir the same way) */
//   - main.py's folder when found: ComfyUI's models_dir is <main.py's folder>/models, and the yaml's path must be that same string
//     (ComfyUI then keeps it first, not a second copy behind it)
const comfyRefmods = () => { const r = comfyRoot() || comfyAbs(); return r ? path.join(r, "models", "refmods") : ""; };
const charsRoot = () => D().chars.charsRoot();

/** the character's own RefMod folder, and its id (the folder's name under characters/) - "" when it is not under characters/ */
function ownDir(name, project) {
  const dir = D().chars.charDir(name, project), root = charsRoot();
  const rel = path.relative(root, dir);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || /__no_such__/.test(rel) || rel.includes(path.sep)) return { id: "", dir: "" };
  return { id: rel, dir: path.join(dir, "refmods") };
}
/** a mod name kept in a character's folder: "<id>/refmods/<base>" */
const relName = (id, base) => id + "/refmods/" + base;
const isInCharacter = (mod) => /^[^/]+\/refmods\/[^/]+$/.test(String(mod || ""));

/** where a mod name's .safetensors is (a character's folder or ComfyUI's models/refmods) */
function resolve(mod) {
  const m = String(mod || "").replace(/\\/g, "/");
  if (!m || m.split("/").includes("..")) return "";
  if (isInCharacter(m)) return path.join(charsRoot(), ...m.split("/")) + ".safetensors";
  const r = comfyRefmods(); return r ? path.join(r, ...m.split("/")) + ".safetensors" : "";
}

/* ---- extra_model_paths.yaml: bitGen's own `bitgen_refmods:` section, the rest of the file kept as it is ---- */
function sectionText() {
  const a = comfyRefmods(), b = charsRoot();
  // a block scalar, one path per line (ComfyUI's own example's form; backslashes literal) - models/refmods first: where RefMods are saved
  return `${SECTION}:\n  # bitGen: a character's RefMods are kept in its folder (characters/<id>/refmods); models/refmods stays first\n  refmods: |\n    ${a}\n    ${b}\n`;
}
/** writes / refreshes the section; {ok, file, changed} - changed = ComfyUI needs one restart to see characters' RefMods */
function ensureYaml() {
  const root = comfyRoot();
  if (!root || !comfyRefmods()) return { ok: false, error: "no local ComfyUI folder" };
  const file = path.join(root, "extra_model_paths.yaml");
  let text = ""; try { text = fs.readFileSync(file, "utf8"); } catch (e) { text = ""; }
  const want = sectionText();
  const re = new RegExp("^" + SECTION + ":[ \\t]*\\r?\\n(?:(?:[ \\t]+.*|[ \\t]*)(?:\\r?\\n|$))*", "m");
  const m = re.exec(text);
  if (m && m[0].replace(/\r/g, "").trimEnd() === want.trimEnd()) return { ok: true, file, changed: false };
  let next;
  if (m) next = text.slice(0, m.index) + want + text.slice(m.index + m[0].length);
  else next = text + (text && !text.endsWith("\n") ? "\n" : "") + (text ? "\n" : "") + want;
  fs.writeFileSync(file, next);
  return { ok: true, file, changed: true };
}

/** the names ComfyUI's RefMod loader offers now ([] when it cannot be asked) */
async function loaderNames(timeoutMs) {
  const url = D().comfy.comfyCfg().url;
  try {
    const r = await D().fetch(url + "/object_info/" + LOADER, { signal: AbortSignal.timeout(timeoutMs || 15000) });
    if (!r.ok) return null;
    const j = await r.json(), n = j && j[LOADER], inp = n && n.input && (n.input.required || {}).mod_1;
    const opts = Array.isArray(inp) ? (Array.isArray(inp[0]) ? inp[0] : (inp[1] && inp[1].options) || null) : null;
    return opts ? opts.map(String) : null;
  } catch (e) { return null; }
}

function moveFile(a, b) {
  fs.mkdirSync(path.dirname(b), { recursive: true });
  try { fs.renameSync(a, b); } catch (e) { fs.copyFileSync(a, b); fs.rmSync(a, { force: true }); }   // another drive
}

/**
 * A character's extraction has landed in models/refmods as `base`: move it (and its .json) into the character's folder; keep it there
 * only if ComfyUI's loader lists it under "<id>/refmods/<base>". -> {mod, path, kept, note}
 */
async function placeOwn(name, base, project, landed) {
  const from = landed || path.join(comfyRefmods(), base + ".safetensors");   // the file adopt found
  const own = ownDir(name, project);
  if (!own.dir) return { mod: base, path: from, kept: false, note: "kept in ComfyUI's models/refmods (the character's folder is not under bitGen's characters/)" };
  const y = (() => { try { return ensureYaml(); } catch (e) { return { ok: false, error: e.message }; } })();
  const to = path.join(own.dir, base + ".safetensors"), rel = relName(own.id, base);
  const pairs = [[from, to], [from.replace(/\.safetensors$/, ".json"), to.replace(/\.safetensors$/, ".json")]].filter(([a]) => fs.existsSync(a));
  for (const [a, b] of pairs) moveFile(a, b);
  const names = await loaderNames();
  if (names && names.includes(rel)) return { mod: rel, path: to, kept: true, note: "kept in " + own.id + "'s folder (characters/" + own.id + "/refmods)" };
  for (const [a, b] of pairs) { try { moveFile(b, a); } catch (e) { /* left where it is */ } }
  const why = !names ? "ComfyUI did not say which RefMods it can load" : "ComfyUI does not read characters' folders yet - restart ComfyUI once (⚙ Settings ▸ ComfyUI ▸ Restart) and the next RefMod is kept in the character's folder";
  return { mod: base, path: from, kept: false, note: "kept in ComfyUI's models/refmods - " + why, restart: !!(names && y.ok) };
}

/** the .safetensors in a character's own folder: [{name: "<id>/refmods/<base>", base, size}] */
function listOwn(name, project) {
  const own = ownDir(name, project); if (!own.dir) return [];
  let L = []; try { L = fs.readdirSync(own.dir); } catch (e) { return []; }
  return L.filter((f) => /\.safetensors$/i.test(f)).map((f) => { const base = f.replace(/\.safetensors$/i, ""); let size = 0; try { size = fs.statSync(path.join(own.dir, f)).size; } catch (e) { size = 0; } return { name: relName(own.id, base), base, size, folder: true }; });
}

module.exports = { SECTION, LOADER, setDeps, comfyRoot, comfyRefmods, ownDir, relName, isInCharacter, resolve, sectionText, ensureYaml, loaderNames, placeOwn, listOwn };
