// bitGen Studio — the boards on the USB ports (3.256.0): the ESP32 / Arduino IDE's first piece in the 💻 Code docker
// (ext/codedock/cdboards.js). Mounted from routes/index.js (never server.js); the work is lib/boards.js.
//
//   GET  /api/boards                 {ports: [{path, vid, pid, maker, serialNumber, guess: {kind, name, note, chips?, fqbn?, driver?},
//                                    boards: [{name, fqbn}] (arduino-cli)}], tools: {serial, arduinoCli, esptool}}
//   POST /api/boards/identify        {port} -> {ok, chip, chipFull, revision, features, crystal, mac, flash, fqbn} | {ok: false, why, tail}
//   GET  /api/boards/status          {esptool, arduinoCli, install: {state, log, error}}
//   POST /api/boards/install-esptool {python?}
//   GET  /api/boards/profiles        3.262.0 {current, profiles: [{id, name, short, settings, ports {uart|native: {label, fqbn…}},
//                                    pins, templates}]} - the board picked for now (lib/boardProfiles.js)
"use strict";
const express = require("express");
const boards = require("../lib/boards");
const profiles = require("../lib/boardProfiles");
const core = require("../lib/core");

function mount(app) {
  const json = express.json({ limit: "1mb" });
  const wrap = (f) => async (req, res) => { try { res.json(await f(req.body || {}, req)); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } };
  app.get("/api/boards", wrap(() => boards.list()));
  app.post("/api/boards/identify", json, wrap((b) => boards.identify(String(b.port || ""))));
  app.get("/api/boards/status", wrap(() => boards.status()));
  app.get("/api/boards/profiles", wrap(() => ({ current: profiles.current(core.getConfig()), profiles: profiles.forPage() })));
  app.post("/api/boards/install-esptool", json, wrap((b) => boards.installEsptool(b)));
}

module.exports = { mount };
