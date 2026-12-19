// routes/characterLoras.js — 3.423.0: 🧬 LoRAs for a character and its things (lib/characterLoras.js). Mounted from routes/index.js.
// Tim (16 Dec): "allow me to add loras for the character, location , assets, pets, interests"
//   GET  /api/characters/loras?name=   -> {ok, name, loras: [...], items: [{for, item}] (its lines that can have one)}
//   POST /api/characters/loras {name, do: add | update | remove, id?, for, item, path, weight, kind, trigger} -> the same
//   GET  /api/characters/loras/shot?name=&kind=&prompt=  -> what a shot would take {loras, triggers, used} (the editor's 🔍 Try)
//   POST /api/characters/loras/train {name, for, item}  -> 🎓 a LoRA trainer job from their dataset / a thing's pictures (3.425.0); GET
//        also returns {training (linked jobs + state; a finished one added to loras by itself), sources (what can be trained from)}
"use strict";
function mount(app) {
  const express = require("express");
  const L = () => require("../lib/characterLoras");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  const who = (name, project) => {
    const p = require("../lib/characters").readProfile(String(name || ""), project || undefined);
    if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
    return { p, dir: require("../lib/characterMind").mindDir(p.name, project || undefined) };
  };
  const all = (p, dir, project) => {
    let items = [];
    try { items = require("../lib/characterNotes").notes(p.name, project).notes.filter((n) => L().FOR.includes(n.file) && n.lines).flatMap((n) => n.lines.filter((l) => l.text).map((l) => ({ for: n.file, item: l.text }))); } catch (e) { items = []; }
    // 3.425.0: 🎓 a finished training job's LoRA goes into the list by itself (lib/characterTrain.js sync); what can be trained from
    let training = [], sources = [];
    try { const T = require("../lib/characterTrain"); training = T.sync(p.name, project).training; sources = T.sources(p.name, project); } catch (e) { training = []; }
    // 3.451.2 (Tim's log: "'lora_name': Value not in list … flux_2_klein_9B/ccc_klein_9B_1.safetensors"): each LoRA's model family (it rides
    // only on renders of that family - 3.450.2) and whether ComfyUI's LoRA list has that file (found: false = re-pick it; null = no list here)
    let cards = [], lorasKnown = null;
    try { const d = require("../lib/modelCards").list(); cards = (d.models || []).concat(d.loras || []); if ((d.loras || []).length) lorasKnown = new Set(d.loras.map((x) => String(x.name || "").replace(/\\/g, "/").toLowerCase())); } catch (e) { cards = []; }
    const F = require("../lib/famFilter"), MC = require("../lib/modelCards");
    const loras = L().list(dir).map((l) => { const pth = String(l.path || "").replace(/\\/g, "/").toLowerCase(), fam = F.info("loras", l.path, cards).family;
      const found = lorasKnown ? [...lorasKnown].some((n) => n === pth || n.endsWith("/" + pth) || pth.endsWith("/" + n)) : null;
      return Object.assign({}, l, { family: fam || "", familyLabel: fam && MC.FAMILIES[fam] ? MC.FAMILIES[fam].label : "", found }); });
    return { ok: true, name: p.name, loras, items, training, sources };
  };
  app.get("/api/characters/loras", (req, res) => { try { const { p, dir } = who(req.query.name, req.query.project); res.json(all(p, dir, req.query.project)); } catch (e) { send(res, e); } });
  app.post("/api/characters/loras", express.json(), (req, res) => {
    const b = req.body || {};
    try {
      const { p, dir } = who(b.name, b.project), e = { for: b.for, item: b.item, path: b.path, weight: b.weight, kind: b.kind, trigger: b.trigger, cat: b.cat, keywords: b.keywords };   // 3.464.0: + a situation's category, keywords
      for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];   // an update changes only what was sent
      if (b.do === "add") L().add(dir, e); else if (b.do === "update") L().update(dir, String(b.id || ""), e); else if (b.do === "remove") L().remove(dir, String(b.id || ""));
      else throw Object.assign(new Error("do: add | update | remove"), { status: 400 });
      res.json(all(p, dir, b.project));
    } catch (e) { send(res, e); }
  });
  // 3.425.0: 🎓 a 🎓 LoRA trainer job from their dataset or a thing's pictures -> {job, trigger, images, warn}
  app.post("/api/characters/loras/train", express.json(), (req, res) => {
    const b = req.body || {};
    try { const r = require("../lib/characterTrain").make(String(b.name || ""), { for: b.for, item: b.item }, b.project || undefined); res.json(r); } catch (e) { send(res, e); }
  });
  app.get("/api/characters/loras/shot", (req, res) => { try { const q = req.query || {}; who(q.name, q.project); res.json(Object.assign({ ok: true }, L().ofShot(String(q.name), String(q.prompt || ""), q.kind === "video" ? "video" : "image", q.project || undefined))); } catch (e) { send(res, e); } });
}
module.exports = { mount };
