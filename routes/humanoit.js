// bitGen Studio — routes/humanoit.js (3.531.0): 🧍 Humanoit characters in the Sketcher (lib/humanoitAddon.js, lib/humanoitRig.js). Mounted from routes/index.js.
//   GET  /api/humanoit            {installed, items, running, url, note, characters: ["<name>_humanoit.glb"]}
//   POST /api/humanoit/start      {ok, url} (409 {needs: "humanoit"} not installed)      POST /api/humanoit/stop
//   GET  /api/humanoit/in         {ok, running, came: [{model, name, info} | {name, error}]} - what the editor exported since the last ask
//   POST /api/humanoit/import?name=   a Game-ready .glb (raw bytes) -> {ok, model, name, info}
"use strict";
const express = require("express");
function mount(app) {
  const A = () => require("../lib/humanoitAddon"), bad = (res, e) => res.status((e && e.status) || 500).json({ ok: false, needs: e && e.needs, error: String((e && e.message) || e) });
  const mine = () => { try { return require("../lib/m3d").listModels().map((m) => m.name).filter((n) => /_humanoit\.glb$/i.test(n)); } catch (e) { return []; } };
  app.get("/api/humanoit", (_req, res) => { try { res.json(Object.assign(A().status(), { characters: mine() })); } catch (e) { bad(res, e); } });
  app.post("/api/humanoit/start", async (_req, res) => { try { res.json(Object.assign({ ok: true }, await A().start())); } catch (e) { bad(res, e); } });
  app.post("/api/humanoit/stop", (_req, res) => { try { res.json({ ok: true, stopped: A().stop() }); } catch (e) { bad(res, e); } });
  app.get("/api/humanoit/in", (_req, res) => { try { res.json({ ok: true, came: A().take(), running: !!A().running() }); } catch (e) { bad(res, e); } });
  app.post("/api/humanoit/import", express.raw({ type: () => true, limit: "800mb" }), (req, res) => { try { res.json(Object.assign({ ok: true }, A().bring(req.body, String((req.query || {}).name || "Character")))); } catch (e) { bad(res, e); } });
}
module.exports = { mount };
