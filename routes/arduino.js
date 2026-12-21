// bitGen Studio — the ESP32 / Arduino IDE, step 2 (3.261.0): arduino-cli, the cores, sketches, ✓ Verify. The work is lib/arduino.js;
// the page is ext/codedock/cdarduino.js. Mounted from routes/index.js (never server.js).
//   GET  /api/arduino/status           {cli, version, cores [{id, version, latest, name}], known, dir, job}
//   POST /api/arduino/install-cli      the job        POST /api/arduino/install-core {id}   the job
//   GET  /api/arduino/sketches         {dir, sketches [{name, changed}], templates}
//   POST /api/arduino/sketches         {name, template} -> the new sketch {name, dir, files}
//   GET  /api/arduino/sketch?name=     {name, dir, files [{name, text, ask?}]}     POST /api/arduino/sketch {name, files} -> {saved, asks}
//   GET  /api/arduino/netports         3.269.0 {ports [{address, label, name}]} (arduino-cli's network discovery)
//   POST /api/arduino/upload-ota       3.269.0 {name, fqbn, host, password?, profile?} -> the job (📡 espota; password "" = the sketch's OTA_PASS)
//   POST /api/arduino/sketch/remove    3.268.0 {name, file} -> {removed} (never the .ino); ask = "fill in WIFI_SSID, …" (lib/arduino.js askOf)
//   POST /api/arduino/compile          {name, fqbn, profile?} -> the job (its result {ok, problems, size, error, secs, missingCore})
//   POST /api/arduino/upload           3.263.0 {name, fqbn, port, profile?} -> the job (result + {stage, uploaded, hint, port})
//   3.264.0 GET /api/arduino/libs (installed) · GET libs/search?q= · GET libs/provides?h=Foo.h · POST libs/install {name, version?} (job)
//           POST libs/uninstall {name} (job) · POST libs/example {lib, example, name?} -> the new sketch
//           POST /api/arduino/ai {mode fix | write, name, fqbn, profile, problems, log, ask} -> the job (result {files, why, libraries})
//   3.483.0 GET /api/arduino/wiring?name= {name, wiring, errors} · POST /api/arduino/wiring {name, wiring} (null = none)
//   3.493.0 GET /api/arduino/nodes?name= {name, nodes} · POST /api/arduino/nodes {name, nodes} (null = none) - 🧩 the node graph
//           POST /api/arduino/ai/new {ask, fqbn, profile} -> the job (result {mode "new", name, files, wiring, why, libraries})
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
  // 3.269.0 (B5b): 📡 upload over Wi-Fi (lib/arduinoOta.js - the ESP32 core's espota; the boards found on the network)
  const OTA = () => require("../lib/arduinoOta");
  app.get("/api/arduino/netports", wrap(() => OTA().netPorts()));
  app.post("/api/arduino/upload-ota", json, wrap((b) => OTA().upload(String(b.name || ""), String(b.fqbn || ""), String(b.host || "").trim(), b.password != null ? String(b.password) : "", b.profile ? String(b.profile) : null)));
  app.post("/api/arduino/sketch/remove", json, wrap((b) => A.removeFile(String(b.name || ""), String(b.file || ""))));   // 3.268.0: 🗑 a file of the sketch
  app.post("/api/arduino/compile", json, wrap((b) => A.compile(String(b.name || ""), String(b.fqbn || ""), b.profile ? String(b.profile) : null)));
  app.post("/api/arduino/upload", json, wrap((b) => A.upload(String(b.name || ""), String(b.fqbn || ""), String(b.port || ""), b.profile ? String(b.profile) : null)));
  // 3.264.0 (B4): 📚 libraries (lib/arduinoLibs.js) + ✨ the LLM writes / fixes the sketch (lib/arduinoAi.js)
  const L = () => require("../lib/arduinoLibs"), AI = () => require("../lib/arduinoAi");
  app.get("/api/arduino/libs", wrap(() => L().installed()));
  app.get("/api/arduino/libs/search", wrap((_b, req) => L().search(String(req.query.q || ""))));
  app.get("/api/arduino/libs/provides", wrap((_b, req) => L().provides(String(req.query.h || ""))));
  app.post("/api/arduino/libs/install", json, wrap((b) => L().install(String(b.name || ""), b.version ? String(b.version) : "")));
  app.post("/api/arduino/libs/uninstall", json, wrap((b) => L().uninstall(String(b.name || ""))));
  app.post("/api/arduino/libs/example", json, wrap((b) => L().exampleToSketch(String(b.lib || ""), String(b.example || ""), b.name ? String(b.name) : "")));
  app.post("/api/arduino/ai", json, wrap((b) => {
    const o = { fqbn: b.fqbn ? String(b.fqbn) : "", profile: b.profile ? String(b.profile) : null, problems: Array.isArray(b.problems) ? b.problems.slice(0, 40) : [], log: String(b.log || "").slice(-4000), ask: String(b.ask || "") };
    return b.mode === "write" ? AI().write(String(b.name || ""), o) : AI().fix(String(b.name || ""), o);
  }));
  // 3.483.0: 🔌 a sketch's wiring (lib/arduinoWiring.js - wiring.json in its folder) + ✨ a new project from a description
  const WR = () => require("../lib/arduinoWiring");
  app.get("/api/arduino/wiring", wrap((_b, req) => WR().read(String(req.query.name || ""))));
  app.post("/api/arduino/wiring", json, wrap((b) => WR().write(String(b.name || ""), b.wiring)));
  // 3.493.0: 🧩 a sketch's nodes (lib/arduinoNodes.js - nodes.json in its folder)
  app.get("/api/arduino/nodes", wrap((_b, req) => require("../lib/arduinoNodes").read(String(req.query.name || ""))));
  app.post("/api/arduino/nodes", json, wrap((b) => require("../lib/arduinoNodes").write(String(b.name || ""), b.nodes)));
  app.post("/api/arduino/ai/new", json, wrap((b) => AI().newProject({ ask: String(b.ask || ""), fqbn: b.fqbn ? String(b.fqbn) : "", profile: b.profile ? String(b.profile) : null })));
  app.get("/api/arduino/job", wrap(() => A.job() || {}));
}

module.exports = { mount };
