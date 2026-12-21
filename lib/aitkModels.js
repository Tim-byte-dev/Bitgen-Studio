// bitGen Studio — lib/aitkModels.js (3.496.0): AI-TOOLKIT'S OWN MODEL TABLE, read from its source.
// Tim (21 Dec): "refine the lora creator and checkpoint creator - this has not worked yet". Our hand-written presets
// (lib/loraTrainPresets.json) drifted from ai-toolkit: "sd15" is not an arch it knows (it wants "sd1"), the Z-Image Turbo
// adapter path lost its file name, and the models Tim actually uses (FLUX.3 Klein, Krea 2, Qwen-Image 2.1, MiniMax H3,
// Ideogram 4.6) were missing. ai-toolkit's own trainer page builds a job from ONE table:
// extensions_built_in/diffusion_models/ui.tsx - each model's `defaults` = { "config.process[0].model.qtype": [picked,
// not picked], ... }. This file reads that table (a small parser for the TypeScript literals in it - no TypeScript
// needed), so a job is built exactly as ai-toolkit's own page would build it:
//   parseUiTsx(text)        -> [{name, label, group, gate, video, defaults: {path: value}}] (the picked values; undefined
//                              values = "remove the key")
//   applyDefaults(proc, d)  sets "config.process[0].x.y" / "datasets[x].k" keys on a process object
//   familyOf(arch)          the 🧩 Model manager family of a model trained on that arch
//   load(aitkDir)           the installed ai-toolkit's table (it matches that install), else the snapshot shipped with
//                           bitGen (lib/aitkModels.json - scripts/aitk-models-snapshot.js writes it from a checkout)
// Pure except load(). Tests: scripts/test-aitk496.js.
"use strict";
const fs = require("fs");
const path = require("path");

const UNDEF = Symbol("undefined");
/** identifiers ui.tsx uses as values (its own consts at the top of the file) */
const KNOWN_IDS = { defaultNameOrPath: "", defaultLinearRank: 32, true: true, false: false, null: null, undefined: UNDEF };

/** a TypeScript / JS object literal -> a value. Strings, numbers, booleans, null, undefined, arrays, objects (bare or quoted
 *  keys), comments, trailing commas. An identifier it does not know -> throws (the caller skips that key). */
function parseLiteral(src, ids) {
  const I = Object.assign({}, KNOWN_IDS, ids || {});
  let i = 0;
  const s = String(src);
  const ws = () => {
    for (;;) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (s.startsWith("//", i)) { while (i < s.length && s[i] !== "\n") i++; continue; }
      if (s.startsWith("/*", i)) { const e = s.indexOf("*/", i + 2); i = e < 0 ? s.length : e + 2; continue; }
      return;
    }
  };
  const fail = (why) => { const e = new Error(why + " at " + i); e.literal = true; throw e; };
  function str() {
    const q = s[i++]; let out = "";
    while (i < s.length && s[i] !== q) {
      if (s[i] === "\\") { const n = s[i + 1]; out += n === "n" ? "\n" : n === "t" ? "\t" : n; i += 2; continue; }
      if (q === "`" && s.startsWith("${", i)) fail("a template literal");
      out += s[i++];
    }
    if (s[i] !== q) fail("an unclosed string");
    i++;
    return out;
  }
  function ident() { const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i)); if (!m) fail("an unexpected character " + JSON.stringify(s[i])); i += m[0].length; return m[0]; }
  function value() {
    ws();
    const c = s[i];
    if (c === "{") return obj();
    if (c === "[") return arr();
    if (c === '"' || c === "'" || c === "`") return str();
    const n = /^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/.exec(s.slice(i));
    if (n) { i += n[0].length; return Number(n[0]); }
    const id = ident();
    if (Object.prototype.hasOwnProperty.call(I, id)) return I[id];
    fail("an unknown name " + id);
  }
  function arr() {
    i++; const out = [];
    for (;;) {
      ws();
      if (s[i] === "]") { i++; return out; }
      out.push(value()); ws();
      if (s[i] === ",") { i++; continue; }
      if (s[i] === "]") { i++; return out; }
      fail("a list without , or ]");
    }
  }
  function obj() {
    i++; const out = {};
    for (;;) {
      ws();
      if (s[i] === "}") { i++; return out; }
      const k = s[i] === '"' || s[i] === "'" ? str() : ident();
      ws();
      if (s[i] !== ":") fail("a key without :");
      i++;
      const v = value();
      if (v !== UNDEF) out[k] = v; else out[k] = UNDEF;
      ws();
      if (s[i] === ",") { i++; continue; }
      if (s[i] === "}") { i++; return out; }
      fail("an object without , or }");
    }
  }
  const v = value();
  return { value: v, end: i };
}

/** a quote at s[i] starts a JS string (not an apostrophe in JSX text like "model's") - by the character before it */
function opensString(s, i) {
  let j = i - 1;
  while (j >= 0 && /\s/.test(s[j])) j--;
  return j < 0 || "([{,:=?+!&|;".includes(s[j]) || /(^|[^\w$])(return|case|typeof)$/.test(s.slice(Math.max(0, j - 7), j + 1));
}

/** the text of the bracketed block that opens at s[at] ("{" or "[") - strings and comments skipped */
function block(s, at) {
  const open = s[at], close = open === "{" ? "}" : open === "[" ? "]" : ")";
  let depth = 0, i = at;
  while (i < s.length) {
    const c = s[i];
    if ((c === '"' || c === "'" || c === "`") && opensString(s, i)) { const q = c; i++; while (i < s.length && s[i] !== q) i += s[i] === "\\" ? 2 : 1; i++; continue; }
    if (s.startsWith("//", i) && s[i - 1] !== ":") { while (i < s.length && s[i] !== "\n") i++; continue; }
    if (s.startsWith("/*", i)) { const e = s.indexOf("*/", i + 2); i = e < 0 ? s.length : e + 2; continue; }
    if (c === "{" || c === "[" || c === "(") depth++;
    else if (c === "}" || c === "]" || c === ")") { depth--; if (depth === 0) return s.slice(at, i + 1); }
    i++;
  }
  return null;
}

/** a key's value in an object literal's text, as a string (the first `key:` at depth 1) - null when absent */
function field(objText, key) {
  let depth = 0;
  for (let i = 0; i < objText.length; i++) {
    const c = objText[i];
    if ((c === '"' || c === "'" || c === "`") && opensString(objText, i)) { const q = c; i++; while (i < objText.length && objText[i] !== q) i += objText[i] === "\\" ? 2 : 1; continue; }
    if (objText.startsWith("//", i) && objText[i - 1] !== ":") { while (i < objText.length && objText[i] !== "\n") i++; continue; }
    if (c === "{" || c === "[" || c === "(") { depth++; continue; }
    if (c === "}" || c === "]" || c === ")") { depth--; continue; }
    if (depth === 1 && objText.startsWith(key, i) && !/[\w$]/.test(objText[i - 1] || "") && /^\s*:/.test(objText.slice(i + key.length))) {
      let j = i + key.length; while (objText[j] !== ":") j++; j++;
      while (/\s/.test(objText[j])) j++;
      if ("{[".includes(objText[j])) return block(objText, j);
      const m = /^("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^,\n}]+)/.exec(objText.slice(j));
      return m ? m[1].trim() : null;
    }
  }
  return null;
}

/** ui.tsx -> its models: [{name, label, group, gate, video, defaults: {"config.process[0]....": picked value}, skipped: [keys]}] */
function parseUiTsx(text) {
  const s = String(text || "");
  const at = s.indexOf("AI_TOOLKIT_UI_MODELS");
  if (at < 0) return [];
  const lb = s.indexOf("[", s.indexOf("=", at));
  const list = lb < 0 ? null : block(s, lb);
  if (!list) return [];
  const out = [];
  // each top-level { ... } of the list
  for (let i = 1; i < list.length; i++) {
    if (list[i] !== "{") continue;
    const ob = block(list, i);
    if (!ob) break;
    i += ob.length - 1;
    const one = (k) => { const t = field(ob, k); if (t == null) return undefined; try { return parseLiteral(t).value; } catch { return undefined; } };
    const name = one("name");
    if (typeof name !== "string" || !name) continue;
    const defaults = {}, skipped = [];
    const dt = field(ob, "defaults");
    if (dt) {
      // key by key, so one value the parser does not know (a function, a spread) skips only that key
      let j = 1;
      while (j < dt.length) {
        const km = /^\s*(?:\/\/[^\n]*\n\s*)*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[\w$.[\]]+)\s*:/.exec(dt.slice(j));
        if (!km) break;
        const key = km[1].replace(/^["']|["']$/g, "");
        j += km[0].length;
        while (/\s/.test(dt[j])) j++;
        let vt;
        if ("{[".includes(dt[j])) vt = block(dt, j); else { const m = /^[^,\n}]+/.exec(dt.slice(j)); vt = m ? m[0] : ""; }
        j += (vt || "").length;
        const comma = dt.slice(j).search(/[,}]/);
        j += comma < 0 ? dt.length : comma + 1;
        try {
          const v = parseLiteral(vt).value;
          if (Array.isArray(v) && v.length >= 1) defaults[key] = v[0]; else skipped.push(key);
        } catch { skipped.push(key); }
      }
    }
    out.push({ name, label: String(one("label") || name), group: String(one("group") || "image"), gate: String(one("gateUrl") || ""),
      video: one("isVideoModel") === true || one("group") === "video", defaults, skipped,
      disable: (Array.isArray(one("disableSections")) ? one("disableSections") : []).filter((x) => typeof x === "string"),
      // 3.498.0: what ai-toolkit's page shows only for this model (model.layer_offloading = RAM layer offloading)
      extra: (Array.isArray(one("additionalSections")) ? one("additionalSections") : []).filter((x) => typeof x === "string") });
  }
  return out;
}

/** a "config.process[0].train.lr" / "config.process[0].datasets[x].num_frames" path -> ["train", "lr"] (relative to the process) */
function procPath(key) {
  const m = /^config\.process\[0\]\.(.+)$/.exec(String(key || ""));
  if (!m) return null;
  return m[1].split(".");
}
/** set the table's picked defaults on a process object (ai-toolkit's sd_trainer process); undefined = the key removed */
function applyDefaults(proc, defaults) {
  for (const [k, v] of Object.entries(defaults || {})) {
    const p = procPath(k);
    if (!p) continue;
    const ds = /^datasets\[(x|\d+)\]$/.exec(p[0]);
    const targets = ds ? (proc.datasets || []).filter((_, n) => ds[1] === "x" || +ds[1] === n) : [proc];
    const rest = ds ? p.slice(1) : p;
    for (const t of targets) {
      let o = t;
      for (let n = 0; n < rest.length - 1; n++) { if (!o[rest[n]] || typeof o[rest[n]] !== "object") o[rest[n]] = {}; o = o[rest[n]]; }
      const last = rest[rest.length - 1];
      if (v === UNDEF) delete o[last]; else o[last] = clone(v);
    }
  }
  return proc;
}
function clone(v) {
  if (v === UNDEF) return undefined;
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) if (x !== UNDEF) o[k] = clone(x); return o; }
  return v;
}
/** what ai-toolkit's page hides for a model, applied to the job: no quantize card = not quantized (SD 1.5 / SDXL), no
 *  timestep-type card = no timestep_type (ddpm models) */
function applyDisabled(proc, disable) {
  const d = disable || [];
  if (d.includes("model.quantize") && proc.model) for (const k of ["quantize", "qtype", "quantize_te", "qtype_te"]) delete proc.model[k];
  if (d.includes("train.timestep_type") && proc.train) delete proc.train.timestep_type;
  return proc;
}
/** the picked defaults as JSON (UNDEF -> null kept as a "remove" marker) - for the snapshot file */
function toJson(models) {
  return models.map((m) => Object.assign({}, m, { defaults: Object.fromEntries(Object.entries(m.defaults).map(([k, v]) => [k, v === UNDEF ? { $remove: true } : clone(v)])) }));
}
function fromJson(models) {
  return (models || []).map((m) => Object.assign({}, m, { defaults: Object.fromEntries(Object.entries(m.defaults || {}).map(([k, v]) => [k, v && v.$remove ? UNDEF : v])) }));
}

/** the arch a table entry trains ("zimage:turbo" -> zimage, "flex1" -> flux) - its model.arch default, else its name */
function archOf(m) {
  const a = String((m.defaults || {})["config.process[0].model.arch"] || m.name || "");
  const b = a.split(":")[0];
  return b === "flex1" ? "flux" : b === "sd15" ? "sd1" : b;
}
/** the 🧩 Model manager family (lib/modelCards.js FAMILIES) of a LoRA / model trained on an arch */
function familyOf(arch) {
  const a = String(arch || "").split(":")[0];
  const R = [[/^zimage|^zeta_chroma$/, "z-image"], [/^flux2/, "flux2"], [/^flux3$/, "flux3"], [/^(flux|flex\d?|flux_kontext)$/, "flux"],
    [/^krea/, "krea"], [/^qwen_image/, "qwen"], [/^ideogram/, "ideogram"], [/^anima$/, "anima"], [/^moss_image/, "moss"], [/^fibo/, "fibo"],
    [/^chroma/, "chroma"], [/^hidream/, "hidream"], [/^sd3/, "sd3"], [/^sdxl$/, "sdxl"], [/^(sd1|sd15)$/, "sd15"], [/^wan/, "wan"],
    [/^ltx/, "ltx"], [/^(minimax_h3|p_h3)/, "h3"], [/^ace_step/, "music"]];
  for (const [rx, f] of R) if (rx.test(a)) return f;
  return "other";
}
/** an LLM / audio / captioner entry is not a picture or video model the LoRA trainer can use */
function trainable(m) { return m && (m.group === "image" || m.group === "video") && !/^(qwen3\d|qwen25_omni|yue|ace_step)/.test(m.name); }

/* ---------------- live */
const SNAPSHOT = path.join(__dirname, "aitkModels.json");
let cache = { key: "", models: null, from: "" };
/** the table: the installed ai-toolkit's ui.tsx when it has one (matches that install), else the snapshot shipped with bitGen */
function load(aitkDir) {
  const f = aitkDir ? path.join(aitkDir, "extensions_built_in", "diffusion_models", "ui.tsx") : "";
  let st = null; try { st = f ? fs.statSync(f) : null; } catch { st = null; }
  const key = st ? f + ":" + st.mtimeMs : "snapshot";
  if (cache.key === key && cache.models) return cache;
  let models = null, from = "";
  if (st) { try { models = parseUiTsx(fs.readFileSync(f, "utf8")); from = "your ai-toolkit"; } catch { models = null; } }
  if (!models || !models.length) {
    try { const j = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8")); models = fromJson(j.models); from = "bitGen's copy of ai-toolkit " + (j.commit || "") + " (" + (j.date || "") + ")"; } catch { models = []; from = ""; }
  }
  cache = { key, models, from };
  return cache;
}

module.exports = { UNDEF, parseLiteral, block, field, parseUiTsx, procPath, applyDefaults, applyDisabled, clone, toJson, fromJson, archOf, familyOf, trainable, load, SNAPSHOT };
