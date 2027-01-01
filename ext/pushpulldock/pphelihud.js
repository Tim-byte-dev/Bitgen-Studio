/* bitGen Studio — ext/pushpulldock/pphelihud.js (3.589.0): THE MARKINGS A FLYER READS WHILE HE LOOKS OUT, AND WHO ELSE IS IN THE AIR (window.PPHeliHud / require() - pure, plain ES5).
 * Tim (31 Dec, verbatim): "can we add iff , target lock, target aquiring to the front camera view. and altitude and airspeed,yaw and attitude and tilt markings like a real fighter
 * has (also to the hud)"
 * Copied as it is into the simulator, so no `document` here. One drawing for two places: map(v) says where a direction (east, north, up) falls on the picture, for the front camera
 * by its field of view, for the HUD by the angles of its glass. So horizon and ladder lie on the world outside.
 *   symbols(g, map, w, h, d, o)   speed, height, heading, horizon and pitch ladder, bank, slip, flight path (or the drift in a hover)
 *   targets(g, map, w, h, d, o)   the others that fly: circle = friend or civil, square = no answer, diamond = hostile; the one that is followed with its box and its numbers
 *   drill(t)                      practice targets that exist only on the screens: a friend, one that does not answer, two hostile ones, on their rounds. t = seconds since DRILL was pressed.
 *                                 Everything the simulator itself has in the air, other players too, is only ever CIVIL
 *   tracker() -> {step(others, cmd, dt, A)}   looking for one, following it, losing it
 *   glass(att) -> map for the HUD's picture of HW x HH degrees
 * For playing in a simulator: nothing is aimed and nothing is fired. */
(function (root) {
  "use strict";
  var D = Math.PI / 180, HW = 30, HH = 26, FAR = 15000;
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dotp(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function dir(az, el) { return [Math.sin(az * D) * Math.cos(el * D), Math.cos(az * D) * Math.cos(el * D), Math.sin(el * D)]; }
  function len(a) { return Math.sqrt(dotp(a, a)); }
  function sees(A, fx, fy, w, h) { return function (v) { var z = dotp(v, A.f); return z <= 0.02 * len(v) ? null : [w / 2 + dotp(v, A.r) / z * fx, h / 2 - dotp(v, A.u) / z * fy]; }; }
  /** a camera's picture: fv degrees from top to bottom */
  function lens(A, fv, w, h) { var k = h / 2 / Math.tan(fv * D / 2); return sees(A, k, k, w, h); }
  /** the HUD. q = {el, hw, hh}: where its glass stands seen from the eyes and half its size, in degrees. When it reaches up to the eyes' own height the markings lie on the world
   *  outside; one that sits lower shows HW x HH degrees round straight ahead, as a picture of it */
  function glass(B, w, h, q) { if (q && q.on) { var e = q.el * D, A = { f: [0, 1, 2].map(function (i) { return B.f[i] * Math.cos(e) + B.u[i] * Math.sin(e); }), r: B.r, u: [0, 1, 2].map(function (i) { return B.u[i] * Math.cos(e) - B.f[i] * Math.sin(e); }) }; return sees(A, w / 2 / Math.tan(q.hw * D), h / 2 / Math.tan(q.hh * D), w, h); } return sees(B, w / 2 / Math.tan(HW * D / 2), h / 2 / Math.tan(HH * D / 2), w, h); }
  function tx(g, t, x, y, s, c, al) { g.font = "bold " + Math.round(s) + "px Arial, Helvetica, sans-serif"; g.textAlign = al || "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = Math.max(2, s * 0.17); g.strokeStyle = "rgba(0,0,0,.6)"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }
  function path(g, P) { var i, on = false; g.beginPath(); for (i = 0; i < P.length; i++) { if (!P[i]) { on = false; continue; } if (on) g.lineTo(P[i][0], P[i][1]); else g.moveTo(P[i][0], P[i][1]); on = true; } g.stroke(); }
  /** every line twice: dark and wide under bright and thin, so it is read before any sky */
  function twice(g, c, w, f) { g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = w + 2.5; f(); g.strokeStyle = c; g.lineWidth = w; f(); }
  function pad3(n) { return ("00" + (Math.round(n) % 360 + 360) % 360).slice(-3); }

  /** o = {col, B: the body's own three directions, fv: degrees from top to bottom, az: the way the picture looks, head: a line of text at the top left} */
  function symbols(g, map, w, h, d, o) {
    var c = o.col, s = Math.max(11, h * 0.042), lw = Math.max(1.4, h * 0.0032), fv = o.fv, st = fv > 34 ? 10 : fv > 15 ? 5 : 2, e, i, k, P, n = map(o.B.f), mid = Math.asin(cl(dotp(o.A.f, [0, 0, 1]), -1, 1)) / D, az = o.az, x, y, a, L, turn = d.hdgt == null ? 0 : d.hdg - d.hdgt; g.save();
    // horizon and ladder: solid above it, broken below, each end bent towards it
    for (e = Math.ceil((mid - fv * 0.62) / st) * st; e <= mid + fv * 0.62; e += st) {
      if (e > 80 || e < -80) continue; k = 1 / Math.cos(e * D); a = (e ? [0.075, 0.2] : [0.075, 0.5]).map(function (q) { return q * fv * k; }); [-1, 1].forEach(function (m) {
        P = []; var N = e < 0 ? 9 : 6; for (i = 0; i <= N; i++) P.push(map(dir(az + m * (a[0] + (a[1] - a[0]) * i / N), e))); if (e < 0) { twice(g, c, lw, function () { for (var j = 0; j < N; j += 2) path(g, [P[j], P[j + 1]]); }); } else twice(g, c, e ? lw : lw * 1.5, function () { path(g, P); });
        if (e) { twice(g, c, lw, function () { path(g, [P[N], map(dir(az + m * a[1], e - (e > 0 ? 1 : -1) * fv * 0.022))]); }); L = map(dir(az + m * (a[1] + fv * 0.045 * k), e)); if (L && h > 200 && L[1] > h * 0.16 && L[1] < h * 0.86 && L[0] > w * 0.2 && L[0] < w * 0.8) tx(g, String(Math.abs(e)), L[0], L[1], s * 0.8, c); }
      });
    }
    if (n) twice(g, c, lw * 1.3, function () { var q = h * 0.018; path(g, [[n[0] - q * 3.2, n[1]], [n[0] - q * 1.6, n[1]], [n[0] - q * 0.8, n[1] + q], [n[0], n[1]], [n[0] + q * 0.8, n[1] + q], [n[0] + q * 1.6, n[1]], [n[0] + q * 3.2, n[1]]]); });
    // where it really goes; slower than that the drift is drawn as seen from above
    var sy = d.sy || 0, go = Math.sqrt(d.sx * d.sx + d.sz * d.sz + sy * sy); if (go > 25 && d.sz > 5) { P = map([0, 1, 2].map(function (q) { return o.B.f[q] * d.sz + o.B.r[q] * d.sx + o.B.u[q] * sy; })); if (P) twice(g, c, lw * 1.2, function () { var q = h * 0.016; g.beginPath(); g.arc(P[0], P[1], q, 0, 7); g.moveTo(P[0] - q, P[1]); g.lineTo(P[0] - q * 2.4, P[1]); g.moveTo(P[0] + q, P[1]); g.lineTo(P[0] + q * 2.4, P[1]); g.moveTo(P[0], P[1] - q); g.lineTo(P[0], P[1] - q * 2); g.stroke(); }); }
    else if (n && go > 0.7) twice(g, c, lw * 1.2, function () { var q = h * 0.011, X = n[0] + cl(d.sx, -25, 25) * q, Y = n[1] - cl(d.sz, -25, 25) * q; path(g, [n, [X, Y]]); g.beginPath(); g.arc(X, Y, h * 0.01, 0, 7); g.stroke(); });
    // speed left, height right
    y = h * 0.5; [[w * 0.115, String(Math.round(d.ias)), "KT", "GS " + Math.round(d.gs)], [w * 0.885, String(Math.round(d.alt)), "FT", "R " + (d.agl < 2500 ? Math.round(d.agl) : "---")]].forEach(function (q, j) {
      var bw = w * 0.17, bh = s * 1.75, X = q[0]; g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(X - bw / 2, y - bh / 2, bw, bh); twice(g, c, lw, function () { g.strokeRect(X - bw / 2, y - bh / 2, bw, bh); }); tx(g, q[1], X, y, Math.min(s * 1.35, bw * 0.3), c); tx(g, q[2], X, y - bh * 0.5 - s * 0.62, s * 0.72, c); tx(g, q[3], X, y + bh * 0.5 + s * 0.75, s * 0.85, j && d.agl < 50 && o.warn ? o.warn : c);
      // the little scale beside it turns with the value
      var one = j ? 100 : 10, v = j ? d.alt : d.ias, t, Y, edge = X + (j ? -1 : 1) * bw / 2, px = h * 0.032, f = Math.ceil(v / one - h * 0.2 / px); if (h > 260) twice(g, c, lw * 0.9, function () { for (t = f; t <= v / one + h * 0.2 / px; t++) { Y = y - (t - v / one) * px; if (Math.abs(Y - y) < bh * 0.62) continue; if (!j && t < 0) continue; g.beginPath(); g.moveTo(edge, Y); g.lineTo(edge + (j ? 1 : -1) * h * (t % 5 ? 0.014 : 0.028), Y); g.stroke(); } }); }); tx(g, (d.vs >= 0 ? "+" : "-") + Math.round(Math.abs(d.vs) / 10) * 10, w * 0.885, y + s * 2.75, s * 0.8, c); if (d.g) tx(g, d.g.toFixed(1) + " G", w * 0.115, y + s * 2.75, s * 0.8, c);
    // heading and how fast it yaws
    var ty = h * 0.075, half = w * 0.27, pd = half / 27; g.save(); g.beginPath(); g.rect(w / 2 - half, 0, half * 2, h * 0.16); g.clip(); twice(g, c, lw, function () { for (i = Math.ceil((d.hdg - 28) / 5) * 5; i <= d.hdg + 28; i += 5) { x = w / 2 + (i - d.hdg) * pd; g.beginPath(); g.moveTo(x, ty); g.lineTo(x, ty - h * (i % 10 ? 0.012 : 0.022)); g.stroke(); } }); for (i = Math.ceil((d.hdg - 30) / 10) * 10; i <= d.hdg + 30; i += 10) if (Math.abs(i - d.hdg) * pd > s * 1.7) tx(g, ("0" + ((i % 360 + 360) % 360) / 10).slice(-2), w / 2 + (i - d.hdg) * pd, ty - h * 0.043, s * 0.8, c); g.restore(); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(w / 2 - s * 1.35, ty - s * 1.75, s * 2.7, s * 1.35); tx(g, pad3(d.hdg), w / 2, ty - s * 1.05, s * 1.15, c); twice(g, c, lw, function () { path(g, [[w / 2 - s * 0.4, ty + s * 0.55], [w / 2, ty + s * 0.1], [w / 2 + s * 0.4, ty + s * 0.55]]); }); if (d.yaw && Math.abs(d.yaw) > 0.6) twice(g, c, lw * 2, function () { path(g, [[w / 2, ty + s * 0.8], [w / 2 + cl(d.yaw * pd, -half, half), ty + s * 0.8]]); });
    if (d.track && d.track.o) { var tb = Math.atan2(d.track.o.p[0], d.track.o.p[1]) / D + turn, off = ((tb - d.hdg + 540) % 360) - 180; x = w / 2 + cl(off, -27, 27) * pd; twice(g, c, lw * 1.2, function () { path(g, [[x, ty + s * 0.1], [x - s * 0.35, ty - s * 0.3], [x, ty - s * 0.7], [x + s * 0.35, ty - s * 0.3], [x, ty + s * 0.1]]); }); }
    // bank and slip
    var by = h * 0.5, R = h * 0.4, bk = d.bank / D; twice(g, c, lw, function () { [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60].forEach(function (q) { var t = q * D, l = q % 30 ? 0.016 : 0.028; g.beginPath(); g.moveTo(w / 2 + Math.sin(t) * R, by + Math.cos(t) * R); g.lineTo(w / 2 + Math.sin(t) * (R + h * l), by + Math.cos(t) * (R + h * l)); g.stroke(); }); var t = cl(bk, -65, 65) * D, X = w / 2 - Math.sin(t) * R, Y = by + Math.cos(t) * R, q = h * 0.016; g.beginPath(); g.moveTo(X, Y - 2); g.lineTo(X - q, Y - q * 1.7); g.lineTo(X + q, Y - q * 1.7); g.closePath(); g.stroke(); }); g.fillStyle = c; g.beginPath(); g.arc(w / 2 + cl(d.slip || 0, -1, 1) * h * 0.07, by + R + h * 0.052, h * 0.011, 0, 7); g.fill(); twice(g, c, lw, function () { [-1, 1].forEach(function (m) { path(g, [[w / 2 + m * h * 0.016, by + R + h * 0.036], [w / 2 + m * h * 0.016, by + R + h * 0.068]]); }); });
    tx(g, "PITCH " + (d.pitch < 0 ? "-" : "+") + Math.abs(d.pitch / D).toFixed(0) + "   BANK " + Math.abs(bk).toFixed(0) + (Math.abs(bk) < 0.5 ? "" : bk > 0 ? " R" : " L"), w * 0.03, h * 0.955, s * 0.72, c, "left"); if (o.head) tx(g, o.head, w * 0.03, h * 0.955 - s * 1.05, s * 0.8, c, "left"); g.restore();
  }

  /* ================================ who else is there ================================ */
  /** T.state: none, search (nobody there), acquire, lock, lost. others = [{id, name, side: "civil" | "friend" | "hostile" | "none", p: metres [east, north, up] from here, v: metres a second}]; A = the body's directions */
  function far(z) { return z < 950 ? Math.round(z / 10) * 10 + " M" : (z / 1000).toFixed(1) + " KM"; }
  function tracker() {
    var T = { id: null, state: "none", t: 0, o: null, rng: 0, clos: 0, iff: "" }; function off(o, A) { return Math.acos(cl(dotp(o.p, A.f) / (len(o.p) || 1), -1, 1)) / D; }
    function inReach(o, A) { var z = dotp(o.p, A.f), az = Math.atan2(dotp(o.p, A.r), z) / D, el = Math.asin(cl(dotp(o.p, A.u) / (len(o.p) || 1), -1, 1)) / D; return len(o.p) < FAR && Math.abs(az) < 110 && el > -80 && el < 35; }
    T.step = function (others, cmd, dt, A) {
      var L, i, o, r; T.t += dt; if (cmd && cmd.drop) { T.state = "none"; T.id = null; T.o = null; T.iff = ""; }
      if (cmd && cmd.next) { L = others.filter(function (q) { return inReach(q, A) && off(q, A) < 60; }).sort(function (a, b) { return off(a, A) - off(b, A) || a.id - b.id; }); i = -1; L.forEach(function (q, k) { if (q.id === T.id) i = k; }); T.seen = (T.seen || []).filter(function (id) { return L.some(function (q) { return q.id === id; }); }); if (T.id != null && T.seen.indexOf(T.id) < 0) T.seen.push(T.id); o = L.filter(function (q) { return T.seen.indexOf(q.id) < 0; })[0]; if (!o) { T.seen = T.id != null && L.length > 1 ? [T.id] : []; o = L.filter(function (q) { return T.seen.indexOf(q.id) < 0; })[0]; } T.t = 0; T.iff = ""; if (o) { T.id = o.id; T.state = "acquire"; T.rng = len(o.p); T.clos = 0; } else { T.state = "search"; T.id = null; T.o = null; } }
      if (T.id != null) { o = others.filter(function (q) { return q.id === T.id; })[0]; if (!o || !inReach(o, A)) { if (T.state !== "lost") { T.state = "lost"; T.t = 0; } if (o) T.o = o; } else { r = len(o.p); if (dt > 0) T.clos += ((T.rng - r) / dt - T.clos) * Math.min(1, dt * 2); T.rng = r; T.o = o; if (T.state === "lost") { T.state = "acquire"; T.t = 0; } if (T.t > 0.7) T.iff = IFF[o.side] || "UNKNOWN"; if (T.state === "acquire" && T.t > 1.4) { T.state = "lock"; T.t = 0; T.iff = IFF[o.side] || "UNKNOWN"; } } }
      if ((T.state === "lost" && T.t > 3) || (T.state === "search" && T.t > 2)) { T.state = "none"; T.id = null; T.o = null; T.iff = ""; } T.knew = T.knew || {}; if (T.iff && T.id != null) T.knew[T.id] = 1; others.forEach(function (q) { q.known = !!T.knew[q.id]; }); return T; };
    return T;
  }
  var ST = ["none", "search", "acquire", "lock", "lost"], IFF = { civil: "CIVIL", friend: "FRIEND", hostile: "HOSTILE", none: "UNKNOWN" }, RED = "#ff6a55";
  function answers(side) { return side === "civil" || side === "friend"; }
  /** each flies a circle of its own round a point east and north of where the drill began: [name, side, east, north, height, radius, metres a second, where on the circle it begins] */
  var PLAN = [["RAVEN 1", "friend", 250, 1500, 180, 420, 45, 0.4], ["TRACK 07", "none", -900, 2300, 420, 800, 95, 2.2], ["BANDIT 1", "hostile", 700, 3200, 520, 900, 120, 4.1], ["BANDIT 2", "hostile", -300, 5200, 900, 1500, 170, 5.4]];
  function drill(t) { return PLAN.map(function (q, i) { var a = q[7] + t * q[6] / q[5]; return { id: -1 - i, name: q[0], side: q[1], drill: true, p: [q[2] + Math.sin(a) * q[5], q[3] + Math.cos(a) * q[5], q[4] + 30 * Math.sin(t * 0.13 + i)] }; }); }

  function targets(g, map, w, h, d, o) {
    var c = o.col, amber = o.amber || c, s = Math.max(11, h * 0.042), lw = Math.max(1.4, h * 0.0034), T = d.track || { state: "none" }, now = d.time || 0; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    function shape(x, y, r, side) { g.beginPath(); if (answers(side)) g.arc(x, y, r, 0, 7); else if (side === "hostile") { g.moveTo(x, y - r * 1.3); g.lineTo(x + r * 1.3, y); g.lineTo(x, y + r * 1.3); g.lineTo(x - r * 1.3, y); g.closePath(); } else g.rect(x - r, y - r, 2 * r, 2 * r); g.stroke(); }
    function tint(side) { return answers(side) ? c : side === "hostile" && !o.mono ? RED : amber; }
    (d.others || []).forEach(function (q) { var P = map(q.p), z = len(q.p), me = T.id === q.id && T.state !== "none"; if (!P || z > FAR || P[0] < 0 || P[0] > w || P[1] < 0 || P[1] > h) return; if (!me) { var r = Math.max(h * 0.016, Math.min(h * 0.09, o.k / z * 7)); var sd = q.known ? q.side : q.drill ? "none" : "civil"; twice(g, tint(sd), lw * 0.9, function () { shape(P[0], P[1], r, sd); }); tx(g, far(z), P[0], P[1] + r + s * 0.6, s * 0.7, tint(sd)); } });
    if (T.state === "search") tx(g, "NO CONTACT", w / 2, h * 0.72, s * 1.1, amber); if (T.o && T.state !== "none") {
      var P = map(T.o.p), inside = P && P[0] > w * 0.03 && P[0] < w * 0.97 && P[1] > h * 0.03 && P[1] < h * 0.97, sd = T.iff ? T.o.side : "none", col = tint(sd), r = Math.max(h * 0.03, Math.min(h * 0.16, o.k / T.rng * 8)), blink = Math.floor(now * 6) % 2;
      if (inside && T.state === "acquire") { var k = Math.max(0, 1 - T.t / 1.4), R = Math.min(h * 0.3, r * (1 + 2.6 * k)), a = k * 1.2; twice(g, col, lw * 1.3, function () { for (var i = 0; i < 4; i++) { var t = a + i * Math.PI / 2 + Math.PI / 4, e = 0.42; path(g, [[P[0] + Math.cos(t - e) * R * 1.35, P[1] + Math.sin(t - e) * R * 1.35], [P[0] + Math.cos(t) * R * 1.41, P[1] + Math.sin(t) * R * 1.41], [P[0] + Math.cos(t + e) * R * 1.35, P[1] + Math.sin(t + e) * R * 1.35]]); } }); tx(g, "ACQUIRING", P[0], P[1] - R * 1.45 - s * 0.5, s * 0.85, col); }
      if (inside && T.state === "lock") { twice(g, col, lw * 1.5, function () { shape(P[0], P[1], r * 0.62, sd); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) { path(g, [[P[0] + e[0] * r * 0.55, P[1] + e[1] * r], [P[0] + e[0] * r, P[1] + e[1] * r], [P[0] + e[0] * r, P[1] + e[1] * r * 0.55]]); }); }); tx(g, "LOCK", P[0], P[1] - r - s * 0.7, s * 0.95, col); tx(g, T.iff, P[0], P[1] + r + s * 0.7, s * 0.85, col); }
      if (T.state === "lost" && blink) tx(g, "LOST", w / 2, h * 0.72, s * 1.2, amber);
      if (!inside && T.state !== "lost" && o.A) { // not on the picture: an arrow at the rim, and how far to turn
        var X = dotp(T.o.p, o.A.r), Y = -dotp(T.o.p, o.A.u), m = Math.sqrt(X * X + Y * Y) || 1, x = w / 2 + X / m * h * 0.33, y = h / 2 + Y / m * h * 0.33, q = h * 0.03, u = X / m, v = Y / m; twice(g, col, lw * 1.6, function () { path(g, [[x - u * q * 2.4, y - v * q * 2.4], [x, y]]); path(g, [[x - u * q - v * q * 0.7, y - v * q + u * q * 0.7], [x, y], [x - u * q + v * q * 0.7, y - v * q - u * q * 0.7]]); }); tx(g, Math.round(Math.acos(cl(dotp(T.o.p, o.A.f) / T.rng, -1, 1)) / D) + "\u00b0", x + u * s * 1.4, y + v * s * 1.1, s * 0.9, col); }
      if (T.state === "lock" || T.state === "acquire") { var L = [(T.state === "lock" ? "LOCK" : "ACQ") + (T.iff ? "  " + T.iff : "  IFF ..."), (T.iff && T.o.name) || "", far(T.rng) + "   " + Math.round((d.alt || 0) + T.o.p[2] / 0.3048) + " FT", (T.clos >= 0 ? "CLOSING " : "OPENING ") + Math.round(Math.abs(T.clos) * 1.943844) + " KT"].filter(Boolean); L.forEach(function (t, i) { tx(g, t, w * 0.97, h * 0.955 - (L.length - 1 - i) * s * 1.02, s * 0.76, col, "right"); }); }
    } g.restore();
  }
  /** the whole HUD on a clear page */
  function hud(g, w, h, d, B, q) { var on = q && q.on, map = glass(B, w, h, q), half = on ? q.hh : HH / 2, k = h / 2 / Math.tan(half * D), A = on ? { f: [0, 1, 2].map(function (i) { return B.f[i] + B.u[i] * Math.tan(q.el * D); }), r: B.r, u: B.u } : B, col = "#5dff9b"; g.clearRect(0, 0, w, h); g.globalAlpha = d.cover ? 1 : 1 - 0.85 * (1 - (1 - 0.1 * (d.dim || 0)) * (d.night ? 0.55 : 1)); if (!on) { h *= 0.92; k *= 0.92; map = glass(B, w, h); } symbols(g, map, w, h, d, { col: col, A: A, B: B, fv: half * 2, az: d.hdgt == null ? d.hdg : d.hdgt }); targets(g, map, w, h, d, { col: col, A: B, k: k, mono: true }); }
  var api = { HW: HW, HH: HH, FAR: FAR, ST: ST, dir: dir, drill: drill, IFF: IFF, lens: lens, glass: glass, symbols: symbols, targets: targets, tracker: tracker, hud: hud };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliHud = api;
})(typeof window !== "undefined" ? window : globalThis);
