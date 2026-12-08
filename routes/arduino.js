// bitGen Studio — the ESP32 / Arduino IDE, step 2 (3.261.0): arduino-cli, the cores, sketches, ✓ Verify. The work is lib/arduino.js;
// the page is ext/codedock/cdarduino.js. Mounted from routes/index.js (never server.js).
//   GET  /api/arduino/status           {cli, version, cores [{id, version, latest, name}], known, dir, job}
//   POST /api/arduino/install-cli      the job        POST /api/arduino/install-core {id}   the job
//   GET  /api/arduino/sketches         {dir, sketches [{name, changed}], templates}
//   POST /api/arduino/sketches         {name, template} -> the new sketch {name, dir, files}
//   GET  /api/arduino/sketch?name=     {name, dir, files [{name, text}]}     POST /api/arduino/sketch {name, files} -> {saved}
//   POST /api/arduino/compile          {name, fqbn, profile?} -> the job (its result {ok, problems, size, error, secs, missingCore})
//   POST /api/arduino/upload           3.263.0 {name, fqbn, port, profile?} -> the job (result + {stage, uploaded, hint, port})
//   GET  /api/arduino/job              the job {id, kind, state, lines, result, error}
"use strict";
const express = require("express");
const A = require("../lib/arduino");

function mount(app) {
  const json = express.json({ limit: "8mb" });
  const wrap = (f) => async (req, res) => { try { res.json(await f(req.body || {}, req)); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } };
  app.get("/api/arduino/status", wrap(() => A.status()));
  app.post("/api/arduino/install-cli", json, wrap(() => A.installCli()));
  app.post("/api/arduino/install-core", json, wrap((b) => A.installCore(String(b.id || ""))));
  app.get("/api/arduino/sketches", wrap(() => A.list()));
  app.post("/api/arduino/sketches", json, wrap((b) => A.create(String(b.name || ""), String(b.template || "blank"))));
  app.get("/api/arduino/sketch", wrap((_b, req) => A.read(String(req.query.name || ""))));
  app.post("/api/arduino/sketch", json, wrap((b) => A.write(String(b.name || ""), b.files)));
  app.post("/api/arduino/compile", json, wrap((b) => A.compile(String(b.name || ""), String(b.fqbn || ""), b.profile ? String(b.profile) : null)));
  app.post("/api/arduino/upload", json, wrap((b) => A.upload(String(b.name || ""), String(b.fqbn || ""), String(b.port || ""), b.profile ? String(b.profile) : null)));
  app.get("/api/arduino/job", wrap(() => A.job() || {}));
}

module.exports = { mount };
