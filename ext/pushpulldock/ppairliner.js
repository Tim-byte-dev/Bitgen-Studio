/* bitGen Studio — ext/pushpulldock/ppairliner.js (3.568.0): THE AIRLINER'S INSTRUMENTS (window.PPAirliner) - more instruments for ppgauges.js, drawn the same way.
 *
 * Tim (29 Dec, verbatim): "can you make the a310 flyable in ms flightsim 2024". His A310 has a drawn cockpit; these are the live pictures for its screens and dials
 * (where they are in the cockpit: ppaerodrawn.js SCR). Plain, older JavaScript without a page, because the flight simulator's export copies this file too.
 *   a3dials   two columns of engine dials: N1, exhaust temperature, N2, fuel flow, thrust. d.eng = [{n1, egt, n2, ff}] from the simulator; ▶ Fly knows N1, thrust and
 *             fuel flow of its jets, the other two are drawn as they usually go with N1
 *   a3sys     the aircraft from above: flaps, slats, wheels, fuel, weight on the trim
 * No maker's name, page or mark is copied. */
(function (root) {
  "use strict";
  var node = typeof module !== "undefined" && module.exports, G = node ? require("./ppgauges.js") : root.PPGauges, X = G.pieces, text = X.text, clamp = X.clamp, PI = Math.PI;
  var GREEN = "#38d15f", AMBER = "#f0a13a", RED = "#e2261c", CYAN = "#58c7ef", WHITE = "#f4f4f4";
  function engine(d, k) { var e = d.eng && d.eng[k]; if (e) return e; var n = d.engine ? d.rpm : 0; return { n1: n * 100, n2: n < 0.05 ? n * 200 : 50 + 52 * Math.pow(clamp((n - 0.2) / 0.8, 0, 1.05), 0.7), egt: n < 0.05 ? 15 : 380 + 480 * n * n, ff: (d.flow || 0) / 2 }; }
  var ROWS = [["N1", "%", 110, 101, 104, function (e) { return e.n1; }], ["EGT", "°C", 1000, 880, 925, function (e) { return e.egt; }], ["N2", "%", 115, 106, 110, function (e) { return e.n2; }], ["F.FLOW", "t/h", 12, 99, 99, function (e) { return e.ff / 1000; }], ["THRUST", "%", 110, 101, 105, null]];
  var KINDS = { a3dials: { name: "Airliner: engine dials", w: 180, h: 480 }, a3sys: { name: "Airliner: flaps, wheels, fuel", w: 300, h: 291 } }, R = {}, V = {};
  R.a3dials = function (g, i, d) {
    var w = i.w / 2, h = i.h / 5; g.save(); g.translate(i.x, i.y); g.fillStyle = "#526571"; g.fillRect(0, 0, i.w, i.h);
    ROWS.forEach(function (r, n) { for (var k = 0; k < 2; k++) { var v = r[5] ? r[5](engine(d, k)) : (d.power || 0) * 100, q = Math.min(w, h) / 2 - 3, A = function (x) { return -2.35 + 4.1 * clamp(x / r[2], 0, 1.02); }, a, j, c = v > r[4] ? RED : v > r[3] ? AMBER : GREEN; g.save(); g.translate(w * (k + 0.5), h * (n + 0.5)); g.fillStyle = "#07090b"; g.beginPath(); g.arc(0, 0, q, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = "#23282c"; g.stroke();
      for (j = 0; j <= 10; j++) { a = A(r[2] * j / 10); g.strokeStyle = WHITE; g.lineWidth = j % 5 ? 1.2 : 2.4; g.beginPath(); g.moveTo(Math.sin(a) * q * 0.8, -Math.cos(a) * q * 0.8); g.lineTo(Math.sin(a) * q * 0.94, -Math.cos(a) * q * 0.94); g.stroke(); } if (r[3] < r[2]) { g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, q * 0.9, A(r[4]) - PI / 2, A(r[2]) - PI / 2); g.stroke(); }
      a = A(v); g.strokeStyle = WHITE; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * q * 0.76, -Math.cos(a) * q * 0.76); g.stroke(); g.fillStyle = "#14181b"; g.fillRect(-q * 0.5, q * 0.3, q, q * 0.36); text(g, r[2] < 50 ? v.toFixed(1) : String(Math.round(v)), 0, q * 0.49, q * 0.34, c, "center", true); text(g, r[0], 0, -q * 0.34, q * 0.22, "#9fb0ba"); g.restore(); } }); g.restore();
  };
  R.a3sys = function (g, i, d) {
    var w = i.w, h = i.h, s = w / 300, L = function (t, v, y, c) { text(g, t, 14 * s, y * s, 13 * s, "#9fb0ba", "left"); text(g, v, w - 14 * s, y * s, 16 * s, c || GREEN, "right", true); }, f = d.flapmax ? d.flap / d.flapmax : 0, up = d.gear == null ? 1 : d.gear; g.save(); g.translate(i.x, i.y); g.fillStyle = "#07090b"; g.fillRect(0, 0, w, h); text(g, "FLAPS   WHEELS   FUEL", w / 2, 15 * s, 13 * s, WHITE, "center", true);
    g.save(); g.translate(w / 2, 92 * s); g.scale(s, s); g.strokeStyle = WHITE; g.lineWidth = 1.8; g.lineJoin = "round"; g.beginPath(); [[0, -62], [5, -52], [6, -18], [62, 18], [62, 24], [6, 8], [4, 38], [22, 50], [22, 55], [0, 50]].forEach(function (p, n) { if (n) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); [[-22, 55], [-22, 50], [-4, 38], [-6, 8], [-62, 24], [-62, 18], [-6, -18], [-5, -52], [0, -62]].forEach(function (p) { g.lineTo(p[0], p[1]); }); g.stroke();
    [-1, 1].forEach(function (q) { g.strokeStyle = f > 0.01 ? CYAN : "#3a454c"; g.lineWidth = 4; g.beginPath(); g.moveTo(q * 10, 12 + 9 * f); g.lineTo(q * 48, 22 + 9 * f); g.stroke(); g.strokeStyle = f > 0.1 ? CYAN : "#3a454c"; g.lineWidth = 3; g.beginPath(); g.moveTo(q * 12, -18 - 4 * Math.min(1, f * 2.6)); g.lineTo(q * 58, 12 - 4 * Math.min(1, f * 2.6)); g.stroke(); });
    [[0, -40], [-10, 2], [10, 2]].forEach(function (p) { g.fillStyle = up > 0.99 ? GREEN : up > 0.01 ? RED : "#2b3338"; g.beginPath(); g.moveTo(p[0] - 6, p[1] - 5); g.lineTo(p[0] + 6, p[1] - 5); g.lineTo(p[0], p[1] + 6); g.closePath(); g.fill(); }); g.restore();
    L("FLAPS", Math.round(d.flap || 0) + "°", 170, f > 0.01 ? CYAN : GREEN); L("SLATS", f > 0.3 ? "OUT" : f > 0.01 ? "MOVING" : "IN", 192, f > 0.01 ? CYAN : GREEN); L("WHEELS", d.gear == null ? "FIXED" : up > 0.99 ? "DOWN" : up > 0.01 ? "MOVING" : "UP", 214, up > 0.01 && up < 0.99 ? RED : GREEN); L("FUEL", Math.round(d.fuelkg || 0) + " kg", 236, d.fuel < 0.08 ? AMBER : GREEN); L("FUEL FLOW", ((d.flow || 0) / 1000).toFixed(1) + " t/h", 258); L("TRIM", (d.trim >= 0 ? "UP " : "DN ") + Math.round(Math.abs(d.trim || 0) * 100), 280); g.restore();
  };
  var it = function (k, x, y, w, h, u) { var q = { k: k, x: x, y: y, w: w, h: h }; if (G.KINDS[k].units) q.u = u || G.KINDS[k].u; return q; };
  G.add(KINDS, R, V);
  /* the board's drawing: which piece is on which screen of the cockpit */
  var FACES = [["pfdl", 0, 0, 300, 291], ["navl", 300, 0, 300, 291], ["pfdr", 600, 0, 300, 291], ["navr", 900, 0, 300, 291], ["engp", 0, 300, 300, 291], ["sysp", 300, 300, 300, 291], ["dials", 606, 300, 180, 480], ["asil", 800, 300, 120, 120], ["altl", 930, 300, 120, 120], ["hdgl", 800, 430, 120, 120], ["vsil", 930, 430, 120, 120], ["asir", 800, 560, 120, 120], ["altr", 930, 560, 120, 120], ["hdgr", 1060, 300, 120, 120], ["vsir", 1060, 430, 120, 120]].map(function (f) { return { id: f[0], x: f[1], y: f[2], w: f[3], h: f[4] }; });
  G.PITS.a310 = { faces: FACES };
  G.PANELS.a310 = { name: "The A310's own cockpit", h: 790, theme: "black", pit: "a310", items: function () { return [it("pfd", 0, 0, 300, 291), it("map", 300, 0, 300, 291), it("pfd", 600, 0, 300, 291), it("map", 900, 0, 300, 291), it("eng", 0, 300, 300, 291), it("a3sys", 300, 300, 300, 291), it("a3dials", 606, 300, 180, 480), it("asi", 800, 300, 120, 120), it("alt", 930, 300, 120, 120), it("hdg", 800, 430, 120, 120), it("vsi", 930, 430, 120, 120), it("asi", 800, 560, 120, 120), it("alt", 930, 560, 120, 120), it("hdg", 1060, 300, 120, 120), it("vsi", 1060, 430, 120, 120)]; } };
  var api = { FACES: FACES, engine: engine }; if (node) module.exports = api; if (root && typeof root === "object") root.PPAirliner = api;
})(typeof window !== "undefined" ? window : this);
