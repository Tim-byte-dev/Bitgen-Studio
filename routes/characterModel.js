// bitGen Studio — routes/characterModel.js (3.426.0): 🎨 a character's own model (lib/characterModel.js) - the character editor's 🧬 tab.
//   GET  /api/characters/model?name=   -> {model {image_style, image_model, video_style, note}, styles {image, video}, fit {family, ok, why}}
//   POST /api/characters/model {name, image_style, image_model, video_style, note}   -> the same (saved; a blank field = the prompt
//        docker's / Basic Settings', as before)
"use strict";
const express = require("express");

function send(res, e) { res.status(e.status || 500).json({ ok: false, error: String(e.message || e) }); }
function mount(app) {
  const CM = () => require("../lib/characterModel");
  const view = (name, project, o) => {
    const { p, dir } = CM().dirOf(name, project), m = o ? CM().save(dir, o) : CM().read(dir);
    return { ok: true, name: p.name, model: m, styles: CM().styleLists(), fit: CM().fit(m), lora_fit: loraFit(m) };
  };
  // 3.498.0: their 👤 character LoRA against their picture / video styles - it rides (and replaces their pictures) only on its own family
  const loraFit = (m) => {
    if (!m.char_lora) return { text: "", warn: false };
    try {
      const F = require("../lib/famFilter"), MC = require("../lib/modelCards");
      let cards = []; try { const d = MC.list(); cards = (d.models || []).concat(d.loras || []); } catch (e) { cards = []; }
      const fam = F.info("loras", m.char_lora, cards).family, lab = fam && MC.FAMILIES[fam] ? MC.FAMILIES[fam].label : fam || "";
      const fitsOf = (id, k) => { const st = id ? CM().styleOf(id, k) : null; if (!st) return null; const fams = F.rule(st, k).families; return !fams.length || !fam || fam === "other" ? null : fams.includes(fam); };
      const fi = fitsOf(m.image_style, "image"), fv = fitsOf(m.video_style, "video");
      const parts = [];
      if (fi === false) parts.push("their picture style is another family - pictures keep their face / body pictures");
      if (fv === false) parts.push("their video style is another family - videos keep their face picture");
      return { text: (lab ? "LoRA family: " + lab + (parts.length ? " · " : " - it rides their pictures and videos of that family") : "") + parts.join(" · "), warn: parts.length > 0 };
    } catch (e) { return { text: "", warn: false }; }
  };
  app.get("/api/characters/model", (req, res) => { try { res.json(view(String(req.query.name || ""), req.query.project || undefined)); } catch (e) { send(res, e); } });
  // 3.465.0: GET /api/characters/model/effective?name=&kind=image&dock=<style id>&ovr=0|1 -> {ok, style_id, theirs}   the style a shot of theirs
  //   renders with (lib/characterModel.js effective) - the page asks it before deciding whether to send the reference pictures
  app.get("/api/characters/model/effective", (req, res) => {
    const q = req.query || {}, kind = q.kind === "video" ? "video" : "image";
    try { res.json(Object.assign({ ok: true }, CM().effective(String(q.name || "").slice(0, 120), kind, String(q.dock || "").slice(0, 120), q.ovr === "1" || q.ovr === "true", q.project || undefined))); } catch (e) { send(res, e); }
  });
  app.post("/api/characters/model", express.json(), (req, res) => {
    const b = req.body || {}, o = {};
    for (const k of CM().FIELDS) if (k in b) o[k] = b[k];
    try { res.json(view(String(b.name || ""), b.project || undefined, o)); } catch (e) { send(res, e); }
  });
  // 3.452.2 (Tim: "could you put a dropdown with all the character refmods under video model dropdown in models/loras in character editor")
  //   GET  /api/characters/refmods?name=   -> {ok, name, current, mods: [{name, own, size}], dir}   every mod in ComfyUI's models/refmods
  //        (its subfolders too; the name without .safetensors, as the 🧬 adopt stores it) - this character's own first (bitgen_<its name>…)
  //   POST /api/characters/refmods {name, mod}  -> its RefMod set ("" = none) - H3_Video_Ref renders of it ride that mod
  const RM = () => require("../lib/refmods"), fs = require("fs"), path = require("path");
  const modsDir = () => { try { const core = require("../lib/core"), d = require("../lib/comfy").comfyCfg().dir; return d ? path.join(path.isAbsolute(d) ? d : path.join(core.BASE, d), "models", "refmods") : ""; } catch (e) { return ""; } };
  const allMods = (dir) => { const out = []; const walk = (d, rel) => { let L = []; try { L = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of L) { if (e.isDirectory()) { if (rel.split("/").length < 3) walk(path.join(d, e.name), rel ? rel + "/" + e.name : e.name); } else if (/\.safetensors$/i.test(e.name)) { let sz = 0; try { sz = fs.statSync(path.join(d, e.name)).size; } catch (er) { sz = 0; } out.push({ name: (rel ? rel + "/" : "") + e.name.replace(/\.safetensors$/i, ""), size: sz }); } } };
    if (dir) walk(dir, ""); return out; };
  app.get("/api/characters/refmods", (req, res) => {
    try {
      const C = require("../lib/characters"), p = C.readProfile(String(req.query.name || ""), req.query.project || undefined);
      if (!p) throw Object.assign(new Error("no character " + req.query.name), { status: 404 });
      const dir = modsDir(), num = (m) => RM().modNumber(p.name, m);
      // 3.452.3: theirs = <name>_<n> (newest first) or the old bitgen_<name>
      // 3.453.0: theirs kept in their own folder (characters/<id>/refmods - lib/refmodStore.js) listed too, as "<id>/refmods/<name>"
      const mods = require("../lib/refmodStore").listOwn(p.name, req.query.project || undefined).map((m) => Object.assign(m, { own: true }))
        .concat(allMods(dir).map((m) => Object.assign(m, { own: RM().isOwn(p.name, m.name) })))
        .sort((a, b) => (b.own - a.own) || (num(b.name) - num(a.name)) || a.name.localeCompare(b.name));
      if (p.refmod && !mods.some((m) => m.name === p.refmod)) mods.unshift({ name: p.refmod, own: true, size: 0, missing: true });   // set but not in the folder (another ComfyUI?)
      res.json({ ok: true, name: p.name, current: p.refmod || "", mods, dir });
    } catch (e) { send(res, e); }
  });
  // 3.453.0: bitGen's `bitgen_refmods:` section in ComfyUI's extra_model_paths.yaml, so a ComfyUI started from now on reads characters'
  // own RefMod folders (lib/refmodStore.js - written once, kept as it is after that)
  setImmediate(() => { try { require("../lib/refmodStore").ensureYaml(); } catch (e) { /* no local ComfyUI */ } });
  app.post("/api/characters/refmods", express.json(), (req, res) => {
    const b = req.body || {};
    try {
      const C = require("../lib/characters"), p = C.readProfile(String(b.name || ""), b.project || undefined);
      if (!p) throw Object.assign(new Error("no character " + b.name), { status: 404 });
      const mod = String(b.mod || "").trim().slice(0, 200);
      if (mod && (/\.\.|^[\\/]|[<>:"|?*]/.test(mod))) throw Object.assign(new Error("not a RefMod name: " + mod), { status: 400 });
      p.refmod = mod;   // "" = none (the profile keeps the field)
      C.writeProfile(p, b.project || undefined);
      res.json({ ok: true, name: p.name, current: p.refmod || "" });
    } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
