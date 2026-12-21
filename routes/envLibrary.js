// bitGen Studio — routes/envLibrary.js (3.462.0, folders 3.463.0): 🌍 ENVIRONMENTS (lib/envLibrary.js). Mounted from routes/index.js (never server.js).
//   GET  /api/env                                   -> {ok, locations, assets, kinds, subs, classes, movable}
//   POST /api/env/location {id?, name, kind, description}          -> {…, location}   new (its kind's sub-locations) or changed
//   POST /api/env/sub {loc, id?, name, description, assets} | {loc, id, do: remove}
//   POST /api/env/asset {id?, name, cls, description}               -> {…, asset}
//   POST /api/env/do {do: remove-location, id} | {do: remove-asset, id} | {do: unmedia, loc, sub | asset, file} |
//                    {do: desc, loc, sub | asset, file, desc} | {do: look, loc, sub | asset, file} | {do: home, loc, name}   (a character's home)
//   POST /api/env/media  multipart: file, loc + sub | asset, desc   -> a picture / video in
//   GET  /api/env/file?loc=&sub=&file= | ?asset=&file= | ?npc=&file=   the picture / video (3.486.0: an NPC's too - POST /api/env/media npc=)
//   GET  /api/env/plan?loc=&sub=                                    -> ✨ build: {ok, prompt, refs, from} | {ok: false, why}
//   POST /api/env/adopt {loc, sub, output, desc, from}              -> the finished build into the sub-location
//   POST /api/env/lora {loc, id?, path, weight, kind, trigger, keywords, sub} | {loc, id, do: remove}   🧬 the location's LoRAs (3.464.0)
//   POST /api/env/dataset {loc, sub?}                               -> {ok, dir, count}   🗂 for ai-toolkit
"use strict";
function mount(app) {
  const fs = require("fs"), express = require("express");
  const upload = require("../lib/tempUpload").tempUpload({ fileSize: 400 * 1024 * 1024 });
  const E = () => require("../lib/envLibrary");
  const fail = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  const strip = (x) => { const { dir, ...j } = x; return j; };
  const all = (extra) => Object.assign({ ok: true, npcs: require("../lib/envOwners").npcs(), locations: E().locations().map(strip), assets: E().assets().map(strip), kinds: E().KINDS, subs: E().SUBS,
    classes: E().CLASSES, movable: [...E().MOVABLE], homes: homes() }, extra || {});
  // the characters and the location each one's home is (profile.home_location) - for 🏠 Home of
  // 3.484.0: + named_home = the location named for them ("Riley's house") while none is assigned - it is theirs for their shots
  const homes = () => { try { const L = E().locations(); return (require("../lib/characters").list() || []).map((p) => { const h = E().homeFor(p, L); return { name: p.name, home_location: String(p.home_location || ""), named_home: h && h.by === "name" ? h.loc.id : "" }; }); } catch (e) { return []; } };
  const J = express.json({ limit: "1mb" });
  const who = (b) => (b.npc ? { npc: String(b.npc), file: b.file } : b.asset ? { asset: String(b.asset), file: b.file } : { loc: String(b.loc || ""), sub: String(b.sub || ""), file: b.file });
  app.get("/api/env", (_req, res) => { try { res.json(all()); } catch (e) { fail(res, e); } });
  app.post("/api/env/location", J, (req, res) => { try { const l = E().saveLocation(req.body || {}); const assigned = E().autoAssign(l); res.json(all({ location: strip(l), assigned })); } catch (e) { fail(res, e); } });   // 3.484.0: named for a character -> theirs
  app.post("/api/env/sub", J, (req, res) => { try { const b = req.body || {}; E().saveSub(b.loc, b); res.json(all()); } catch (e) { fail(res, e); } });
  app.post("/api/env/npc", J, (req, res) => { try { const n = require("../lib/envOwners").saveNpc(req.body || {}); res.json(all({ npc: n })); } catch (e) { fail(res, e); } });   // 3.485.0: 👥
  app.post("/api/env/asset", J, (req, res) => { try { const a = E().saveAsset(req.body || {}); res.json(all({ asset: strip(a) })); } catch (e) { fail(res, e); } });
  app.post("/api/env/do", J, async (req, res) => {
    const b = req.body || {};
    try {
      if (b.do === "remove-location") E().removeLocation(b.id);
      else if (b.do === "remove-asset") E().removeAsset(b.id);
      else if (b.do === "unmedia") E().removeMedia(who(b), b.file);
      else if (b.do === "desc") E().setMedia(who(b), b.file, { desc: b.desc });
      else if (b.do === "look") await E().look(require("../lib/core"), who(b));
      else if (b.do === "home") E().setHome(b.loc, b.name);
      else if (b.do === "owner") require("../lib/envOwners").setOwner(String(b.loc || ""), b.owner);   // 3.485.0: 🌍 Belongs to
      else if (b.do === "remove-npc") require("../lib/envOwners").removeNpc(b.id);
      else if (b.do === "promote-npc") { const r = require("../lib/envOwners").promote(b.id); return res.json(all({ promoted: r })); }   // 3.486.0
      else throw Object.assign(new Error("do: remove-location | remove-asset | unmedia | desc | look | home | owner | remove-npc"), { status: 400 });
      res.json(all());
    } catch (e) { fail(res, e); }
  });
  app.post("/api/env/media", upload.single("file"), (req, res) => {
    const f = req.file, b = req.body || {};
    try { const m = E().addMedia(who(b), f && f.path, f && f.originalname, b.desc); res.json(all({ media: m })); }
    catch (e) { fail(res, e); } finally { if (f) fs.unlink(f.path, () => {}); }
  });
  app.get("/api/env/file", (req, res) => {
    try { const f = E().mediaPath(who(req.query || {})); if (!f || !fs.existsSync(f)) return res.status(404).json({ error: "no such picture" }); res.sendFile(f); }
    catch (e) { fail(res, e); }
  });
  app.get("/api/env/plan", (req, res) => {
    try { const l = E().locById(req.query.loc); if (!l) return res.status(404).json({ ok: false, error: "no such location" }); res.json(E().buildPlan(l, String(req.query.sub || ""), E().assets())); }
    catch (e) { fail(res, e); }
  });
  app.post("/api/env/adopt", J, (req, res) => { try { const b = req.body || {}; const m = E().adopt({ loc: b.loc, sub: b.sub }, b.output, b.desc, b.from); res.json(all({ media: m })); } catch (e) { fail(res, e); } });
  // 3.464.0 🧬 a location's LoRAs - {loc, id?, path, weight, kind, trigger, keywords, sub} | {loc, id, do: remove}
  app.post("/api/env/lora", J, (req, res) => { try { const b = req.body || {}; E().saveLocLora(b.loc, b); res.json(all()); } catch (e) { fail(res, e); } });
  app.post("/api/env/dataset", J, (req, res) => { try { const b = req.body || {}; res.json(E().dataset(b.loc, b.sub)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
