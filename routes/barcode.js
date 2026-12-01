// bitGen Studio — routes/barcode.js (3.103.0): the image editor's Insert ▸ Barcode / QR code (pcbarcode.js) asks for a QR
// code's modules here - the one QR encoder (lib/qrcode.js, tested by scripts/test-qrcode.js) stays on the server side.
// Mounted from routes/index.js.
//   GET /api/barcode/qr?text=…   {size, version, modules: ["0101…" one string per row]} (byte mode, level M, up to 213 bytes)
"use strict";
const qr = require("../lib/qrcode");

function mount(app) {
  app.get("/api/barcode/qr", (req, res) => {
    const text = String((req.query && req.query.text) || "");
    if (!text) return res.status(400).json({ error: "no text" });
    try { const q = qr.encode(text); res.json({ size: q.size, version: q.version, modules: q.modules.map((row) => row.map((v) => (v ? "1" : "0")).join("")) }); }
    catch (e) { res.status(400).json({ error: String((e && e.message) || e) }); }
  });
}
module.exports = { mount };
