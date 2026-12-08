// bitGen Studio — 🖥 the Serial Monitor (3.263.0, the ESP32 / Arduino IDE step 3). The work is lib/serialMon.js; the page is
// ext/codedock/cdmonitor.js. Mounted from routes/index.js (never server.js).
//   GET  /api/serial/state            {open, port, baud, seq, error, paused, bauds}
//   POST /api/serial/open             {port, baud}         POST /api/serial/close
//   GET  /api/serial/read?since=<n>   {…state, lines [{n, t, text}], partial}
//   POST /api/serial/send             {text, eol}          POST /api/serial/reset      POST /api/serial/clear
"use strict";
const express = require("express");
const M = require("../lib/serialMon");

function mount(app) {
  const json = express.json({ limit: "256kb" });
  const wrap = (f) => async (req, res) => { try { res.json(await f(req.body || {}, req)); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } };
  app.get("/api/serial/state", wrap(() => Object.assign(M.state(), { bauds: M.BAUDS })));
  app.post("/api/serial/open", json, wrap((b) => M.open({ port: String(b.port || ""), baud: +b.baud || 115200 })));
  app.post("/api/serial/close", json, wrap(() => M.close(false)));
  app.get("/api/serial/read", wrap((_b, req) => M.read(+req.query.since || 0)));
  app.post("/api/serial/send", json, wrap((b) => M.send(String(b.text == null ? "" : b.text), b.eol == null ? "\n" : String(b.eol))));
  app.post("/api/serial/reset", json, wrap(() => M.reset()));
  app.post("/api/serial/clear", json, wrap(() => M.clear()));
}

module.exports = { mount };
