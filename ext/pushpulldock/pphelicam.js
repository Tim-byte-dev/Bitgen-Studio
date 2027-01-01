/* bitGen Studio — ext/pushpulldock/pphelicam.js (3.586.0): THE OUTSIDE CAMERAS OF A HELICOPTER YOU HAVE DRAWN (window.PPHeliCam / require() - pure, plain ES5).
 * Tim (31 Dec, verbatim): "do the external cameras work and can i change them to ir mode and maybe thermal mode?" / "can we try to build our own?" / "camera can use and mask views
 * accordong to it's fov"
 * This file is also copied as it is into the simulator, so nothing here needs `document` before wire() is called.
 *
 * The simulator has no way to put a picture of its world on a screen (its makers dropped it). What an instrument may use is the 3D picture of the ground that the big airliners
 * show behind their horizon: hills, the photograph of the land, airports; no houses, cars or people. Its eye can be placed and turned, so each camera of the drawing gets its own.
 *   LOOKS, KINDS, fov(cam, zoom)        what there is; every camera has its own field of view, three steps of zoom
 *   aim(kind, att) -> {f, r, u}         where a camera points: east, north, up; att = {hdg, pitch, bank} (degrees, radians up, radians right)
 *   dot(p, A, fov, w, h)                a place (metres east, north, up from the camera) on its picture, or null when the camera does not see it
 *   mask(tris, cam, fov, w, h)          what of the helicopter itself stands in the way: rows of [from, to, …]
 *   strip(kind, n, w, h)                where the buttons under the picture lie          heat(v) the thermal colours, 0 cold to 1 hot
 *   over(g, x, y, w, h, d)              what is written over the picture; others that fly glow in the heat picture
 *   wire(root, C, img…)                 in the simulator: asks for the picture and points it
 * Thermal is a look: high ground is drawn colder, water cold, aircraft hot. Nothing is measured. */
(function (root) {
  "use strict";
  function HUD() { return typeof module !== "undefined" && module.exports ? require("./pphelihud.js") : root.PPHeliHud; }
  var D = Math.PI / 180, KINDS = { front: { name: "FRONT", yaw: 0, pitch: -7, fov: [46, 18, 6] }, left: { name: "LEFT", yaw: -90, pitch: -12, fov: [72, 28, 10] }, right: { name: "RIGHT", yaw: 90, pitch: -12, fov: [72, 28, 10] }, rear: { name: "REAR", yaw: 180, pitch: -8, fov: [72, 28, 10] }, down: { name: "DOWN", yaw: 0, pitch: -90, fov: [84, 34, 12] } }, LOOKS = ["DAY", "IR", "THERMAL"];
  function fov(kind, zoom) { var q = KINDS[kind] || KINDS.front; return q.fov[Math.max(0, Math.min(2, Math.round(zoom) || 0))]; }
  /** the widest picture looks a little down, a zoomed one straight out: else the horizon would leave it */
  function tilt(q, zoom) { return q.pitch === -90 ? -90 : q.pitch * [1, 0.35, 0.1][Math.max(0, Math.min(2, Math.round(zoom) || 0))]; }
  /** a picture of the field of view f laid over a screen r times as wide for its height: what is left of f from top to bottom */
  function cut(f, r) { return r <= 1 ? f : 2 * Math.atan(Math.tan(f * D / 2) / r) / D; }
  function comb(a, k, b, m) { return [a[0] * k + b[0] * m, a[1] * k + b[1] * m, a[2] * k + b[2] * m]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dotp(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  /** a body's three directions turned by a camera's own yaw (right +) and pitch (up +) */
  function turned(B, yaw, pitch) { var y = yaw * D, p = pitch * D, flat = comb(B.f, Math.cos(y), B.r, Math.sin(y)), f = comb(flat, Math.cos(p), B.u, Math.sin(p)), r = comb(B.r, Math.cos(y), B.f, -Math.sin(y)); return { f: f, r: r, u: cross(r, f) }; }
  /** the helicopter's own three directions in the world */
  function frame(a) { var h = a.hdg * D, f = [Math.sin(h) * Math.cos(a.pitch), Math.cos(h) * Math.cos(a.pitch), Math.sin(a.pitch)], r0 = [Math.cos(h), -Math.sin(h), 0], u0 = cross(r0, f), B = { f: f, r: comb(r0, Math.cos(a.bank), u0, -Math.sin(a.bank)), u: comb(u0, Math.cos(a.bank), r0, Math.sin(a.bank)) }, n; return B; }
  /** to = {yaw, pitch}: the front camera follows a target, seen from the helicopter */
  function aim(kind, a, zoom, to) { var q = KINDS[kind] || KINDS.front; return to ? turned(frame(a), to.yaw, to.pitch) : turned(frame(a), q.yaw, tilt(q, zoom)); }
  /** where a place lies, seen from the helicopter: {yaw, pitch} in degrees */
  function bearing(p, a) { var B = frame(a), l = Math.sqrt(dotp(p, p)) || 1; return { yaw: Math.atan2(dotp(p, B.r), dotp(p, B.f)) / D, pitch: Math.asin(Math.max(-1, Math.min(1, dotp(p, B.u) / l))) / D }; }
  function dot(p, A, fv, w, h) { var z = dotp(p, A.f), k; if (z <= 0.05) return null; k = h / 2 / Math.tan(fv * D / 2); var x = w / 2 + dotp(p, A.r) / z * k, y = h / 2 - dotp(p, A.u) / z * k; return x < 0 || x > w || y < 0 || y > h ? null : { x: x, y: y, z: z, k: k / z }; }
  /** the same in the helicopter's own directions: [forward, right, up] */
  function own(k, zoom, to) { var q = KINDS[k] || KINDS.front, y = (to ? to.yaw : q.yaw) * D, p = (to ? to.pitch : tilt(q, zoom)) * D; return { f: [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)], r: [-Math.sin(y), Math.cos(y), 0], u: [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)] }; }
  function mask(tris, cam, fv, w, h) {
    var A = own(cam.k), k = h / 2 / Math.tan(fv * D / 2), row = [], y, x, n = new Uint8Array(w * h), near = 0.07;
    tris.forEach(function (t) {
      var P = t.map(function (p) { var v = [p[0] - cam.at[0], p[1] - cam.at[1], p[2] - cam.at[2]]; return [dotp(v, A.r), dotp(v, A.u), dotp(v, A.f)]; }), C = [], i, a, b, m, s; if (P[0][2] < near && P[1][2] < near && P[2][2] < near) return;
      for (i = 0; i < 3; i++) { a = P[i]; b = P[(i + 1) % 3]; if (a[2] >= near) C.push(a); if ((a[2] >= near) !== (b[2] >= near)) { m = (near - a[2]) / (b[2] - a[2]); C.push([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, near]); } }
      C = C.map(function (c) { return [w / 2 + c[0] / c[2] * k, h / 2 - c[1] / c[2] * k]; }); var lo = Math.max(0, Math.ceil(Math.min.apply(null, C.map(function (c) { return c[1]; })) - 0.5)), hi = Math.min(h - 1, Math.floor(Math.max.apply(null, C.map(function (c) { return c[1]; })) - 0.5));
      for (y = lo; y <= hi; y++) { s = []; for (i = 0; i < C.length; i++) { a = C[i]; b = C[(i + 1) % C.length]; if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) s.push(a[0] + (b[0] - a[0]) * (y + 0.5 - a[1]) / (b[1] - a[1])); } if (s.length < 2) continue; m = Math.max(0, Math.ceil(Math.min(s[0], s[1]) - 0.5)); i = Math.min(w - 1, Math.floor(Math.max(s[0], s[1]) - 0.5)); for (x = m; x <= i; x++) n[y * w + x] = 1; }
    });
    var all = 0; for (y = 0; y < h; y++) { var L = [], on = 0; for (x = 0; x <= w; x++) { var v = x < w ? n[y * w + x] : 0; if (v !== on) { L.push(x); on = v; } if (v) all++; } row.push(L); } return { w: w, h: h, fov: fv, share: all / w / h, rows: row };
  }
  function strip(kind, n, w, h) { var L = kind === "view" ? ["look0", "look1", "look2", "seek", "drop", "drill", "eyes"] : ["mapcam", "lookm", "seekm", "dropm", "drillm"], s = Math.max(0.12, Math.min(0.24, 0.036 * w / h + 0.08)), i, at = [], c = n > 1 ? 0.25 : 0, sides = []; for (i = 0; i < L.length; i++) at.push({ act: L[i], x: i / L.length, y: 1 - s, w: 1 / L.length, h: s }); for (i = 0; i < n - 1; i++) sides.push({ x: 1 - c, y: i * (1 - s) / (n - 1), w: c, h: (1 - s) / (n - 1) }); return { top: 1 - s, cells: at, main: { x: 0, y: 0, w: 1 - c, h: 1 - s }, sides: sides }; }
  /** which camera stands in place j of the column: all but the main one, in their order */
  function beside(j, now) { return j >= now ? j + 1 : j; }
  var IRON = [[0, 4, 2, 16], [0.18, 38, 10, 92], [0.38, 128, 16, 128], [0.56, 208, 56, 62], [0.72, 244, 126, 20], [0.86, 252, 206, 60], [1, 255, 252, 226]];
  function heat(v) { var i, a, b, k; v = Math.max(0, Math.min(1, v)); for (i = 1; i < IRON.length; i++) if (v <= IRON[i][0]) { a = IRON[i - 1]; b = IRON[i]; k = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(function (m) { return Math.round(a[m] + (b[m] - a[m]) * k); }); } return IRON[IRON.length - 1].slice(1); }
  function hex(c) { return "rgb(" + c.join(",") + ")"; }
  /** the colours of the ground by its height, as the simulator wants them: the first is the water, then from the lowest ground up */
  function ground(look, n) { var o = [], i, k, c; for (i = 0; i < n; i++) { k = i ? (i - 1) / (n - 2) : 0; if (look === 2) c = heat(i ? 0.6 - 0.36 * k : 0.14); else { c = Math.round(i ? 96 + 110 * k : 30); c = [c, c, c]; } o.push(c[0] + 256 * c[1] + 65536 * c[2]); } return o; }

  function tx(g, t, x, y, s, c, al) { g.font = "bold " + Math.round(s) + "px Arial, Helvetica, sans-serif"; g.textAlign = al || "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = Math.max(2, s * 0.16); g.strokeStyle = "rgba(0,0,0,.65)"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }
  /** what is written over a camera's picture. c = {k, zoom, look, mask, to}; d.others = who else flies, d.track = the one that is followed; small = one of the column */
  function over(g, x, y, w, h, d, c, seen, small) {
    var q = KINDS[c.k] || KINDS.front, fv = seen || fov(c.k, c.zoom), col = c.look === 2 ? "#ffffff" : c.look === 1 ? "#d9ffd9" : "#46f08a", s = Math.max(small ? 10 : 13, h * (small ? 0.1 : 0.045)), att = { hdg: d.hdgt == null ? d.hdg : d.hdgt, pitch: d.pitch, bank: d.bank }, A = aim(c.k, att, c.zoom, c.to), U = HUD(), m, k, i, j, L, sx, sy, cx = w / 2, cy = h / 2, map = U.lens(A, fv, w, h), px = h / 2 / Math.tan(fv * D / 2); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    // a practice target is nowhere but on the screens, so it is drawn here: a small aircraft in the right size for its distance
    if (c.look !== 2) (d.others || []).forEach(function (o) { var p = o.drill && map(o.p), z = Math.sqrt(dotp(o.p, o.p)), u = 7 * px / z; if (!p || u < 0.6 || z > 15000) return; g.fillStyle = g.strokeStyle = c.look ? "#8c8c8c" : "#2b323a"; g.lineWidth = Math.max(1, u * 0.22); g.beginPath(); g.moveTo(p[0] - u, p[1] + u * 0.1); g.lineTo(p[0], p[1] - u * 0.12); g.lineTo(p[0] + u, p[1] + u * 0.1); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] - u * 0.55); g.stroke(); g.beginPath(); g.arc(p[0], p[1], u * 0.24, 0, 7); g.fill(); });
    if (c.look) (d.others || []).forEach(function (o) { var p = map(o.p), l = Math.sqrt(dotp(o.p, o.p)), r = Math.max(3, 5 * px / l); if (!p || l > 15000 || p[0] < -r || p[0] > w + r || p[1] < -r || p[1] > h + r) return; m = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 2.4); m.addColorStop(0, c.look === 2 ? hex(heat(1)) : "#ffffff"); m.addColorStop(0.35, c.look === 2 ? hex(heat(0.8)) : "rgba(255,255,255,.8)"); m.addColorStop(1, "rgba(120,20,80,0)"); g.fillStyle = m; g.beginPath(); g.arc(p[0], p[1], r * 2.4, 0, 7); g.fill(); });
    if (c.mask && c.mask.share > 0.002 && !c.to) { m = c.mask; k = h / m.h * Math.tan(m.fov * D / 2) / Math.tan(fv * D / 2); var down = px * Math.tan((tilt(q, 0) - tilt(q, c.zoom)) * D); g.fillStyle = c.look === 2 ? hex(heat(0.3)) : c.look === 1 ? "#3b3b3b" : "#20262b"; for (i = 0; i < m.h; i++) { L = m.rows[i]; if (!L.length) continue; sy = cy - down + (i - m.h / 2) * k; if (sy > h || sy + k < 0) continue; for (j = 0; j < L.length; j += 2) { sx = cx + (L[j] - m.w / 2) * k; g.fillRect(sx, sy, (L[j + 1] - L[j]) * k, k + 1); } } }
    var head = q.name + (c.look ? " " + LOOKS[c.look] : "") + (c.zoom ? "  " + (fov(c.k, 0) / fov(c.k, c.zoom)).toFixed(0) + "x" : ""); if (small) { U.targets(g, map, w, h, { others: d.others }, { col: col, amber: "#ffc04a", k: px }); tx(g, q.name, w * 0.05, s * 0.85, s, col); }
    else { if (c.k === "front") U.symbols(g, map, w, h, d, { col: col, A: A, B: frame(att), fv: fv, az: c.to ? Math.atan2(A.f[0], A.f[1]) / D : att.hdg, head: head + (c.to ? "  TRACK" : ""), warn: "#ffc04a" });
      else { tx(g, head, w * 0.03, h * 0.05, s, col); if (c.k !== "down") tx(g, ("00" + Math.round((d.hdg + q.yaw + 720) % 360) % 360).slice(-3), cx, h * 0.05, s * 1.15, "#7fe7ff", "center"); tx(g, Math.round(d.ias) + " KT", w * 0.03, h * 0.95, s, col); tx(g, Math.round(d.alt) + " FT", cx, h * 0.95, s, col, "center"); tx(g, "R " + (d.agl < 2500 ? Math.round(d.agl) : "----"), w * 0.97, h * 0.95, s, d.agl < 50 ? "#ffc04a" : col, "right"); }
      U.targets(g, map, w, h, d, { col: col, amber: "#ffc04a", A: A, k: px }); }
    g.restore();
  }
  /** what the map shows of it: the piece of land the camera looks at */
  function wedge(g, cx, cy, R, d) { var c = d.cam, q = c && KINDS[c.k], to = c && c.to; if (!q) return; g.save(); g.fillStyle = "rgba(127,231,255,.16)"; g.strokeStyle = "rgba(127,231,255,.55)"; g.lineWidth = 1.5; g.beginPath(); if (c.k === "down") g.arc(cx, cy, R * 0.1, 0, 7); else { var half = Math.atan(Math.tan(fov(c.k, c.zoom) * D / 2) * (c.aspect || 1.2)), a = (to ? to.yaw : q.yaw) * D - Math.PI / 2; g.moveTo(cx, cy); g.arc(cx, cy, R * 0.98, a - half, a + half); g.closePath(); } g.fill(); g.stroke(); g.restore(); }

  /* ================================ in the simulator ================================ */
  /** who else flies there, for any page that asks: the cameras' and the HUD's (3.594.0, Tim: "we could also have it highlight real aircraft and threats where they actually are") -> {start(), see(d)} */
  function air(me) {
    var T = null, born = 0, U = HUD(); me = me || { busy: false, air: [], n: 0, t: 0 };
    function start() { if (T || typeof RegisterViewListener !== "function") return; try { T = RegisterViewListener("JS_LISTENER_AIR_TRAFFIC", function () { me.radar = true; }); } catch (e) { T = null; } }
    /** the others that fly, as metres east, north and up from here. All of them are civil: they are other people's */
    function traffic(d) { if (!me.radar || me.busy || !(d.lat || d.lon) || me.n % 15) return; me.busy = true; var done = function () { me.busy = false; }; try { T.call("GET_AIR_TRAFFIC").then(function (A) { me.air = (A || []).map(function (q, i) { return { id: q.uId == null ? i + 1 : q.uId, name: String(q.name || "").slice(0, 14), side: "civil", lat: q.lat, lon: q.lon, alt: q.alt }; }); done(); }).catch(done); } catch (e) { done(); } }
    function rel(d, la, lo, al) { return [(lo - d.lon) * 111320 * Math.cos(d.lat * D), (la - d.lat) * 110574, al - d.altm]; }
    function see(d) {
      me.n++; if (me.n > 60) start(); traffic(d); var now = d.time, O = me.air.map(function (q) { return { id: q.id, name: q.name, side: q.side, p: rel(d, q.lat, q.lon, q.alt) }; }).filter(function (q) { var r = Math.sqrt(dotp(q.p, q.p)); return r > 25 && r < 15000; });
      if (d.drill > 0) { if (!born) { born = now; me.home = [d.lat, d.lon, d.altm]; } var h = rel(d, me.home[0], me.home[1], me.home[2]); O = O.concat(U.drill(now - born).map(function (q) { q.p = [q.p[0] + h[0], q.p[1] + h[1], q.p[2] + h[2]]; return q; })); } else born = 0; return O;
    }
    return { start: start, see: see, me: me };
  }
  /** host = the instrument's element; C.cams = [{k, at: [forward, right, up] metres from the helicopter's own zero point, mask}], C.pics = [{k, at: [x, y, w, h] of the screen}] in a
   *  page of C.w x C.h. Each camera asks for a picture of the ground of its own; the main one a fine picture, those in the column small ones.
   *  -> {step(d): called with every new set of values}. If the pictures do not come, nothing is laid over the drawn horizon. */
  function wire(host, C, id) {
    var doc = host.ownerDocument || document, U = HUD(), me = { busy: false, air: [], n: 0, t: 0 }, sky = air(me), B = [], L = null, seek = null, drop = null, tr = U.tracker(), was = 0, cams = C.cams.map(function (c, i) { return { c: c, id: id + "-" + i, uid: null, src: "", flags: 0, last: {} }; });
    function call() { try { var r = Coherent.call.apply(Coherent, arguments); if (r && r.catch) r.catch(function () { /* an older simulator does not know it */ }); } catch (e) { /* the drawn horizon stays */ } }
    function tell(n, v) { try { SimVar.SetSimVarValue("L:BITGEN_" + n, "number", v); } catch (e) { /* the HUD goes without */ } }
    function box(par, r) { var b = doc.createElement("div"), i = doc.createElement("img"); b.style.position = "absolute"; b.style.overflow = "hidden"; b.style.left = r.x * 100 + "%"; b.style.top = r.y * 100 + "%"; b.style.width = r.w * 100 + "%"; b.style.height = r.h * 100 + "%"; i.style.position = "absolute"; i.style.top = "0"; i.style.height = "100%"; b.appendChild(i); par.appendChild(b); return { b: b, i: i, r: r }; }
    C.pics.forEach(function (q) { var S = strip(q.k, cams.length, q.at[2], q.at[3]), b = doc.createElement("div"), o = doc.createElement("canvas"), s = b.style, H = Math.round(q.at[3] * S.top); s.position = "absolute"; s.overflow = "hidden"; s.left = q.at[0] / C.w * 100 + "%"; s.top = q.at[1] / C.h * 100 + "%"; s.width = q.at[2] / C.w * 100 + "%"; s.height = H / C.h * 100 + "%"; s.display = "none"; var up = function (r) { return { x: r.x, y: r.y / S.top, w: r.w, h: r.h / S.top }; }, m = box(b, up(S.main)), side = S.sides.map(function (r) { return box(b, up(r)); }); o.width = q.at[2]; o.height = H; o.style.position = "absolute"; o.style.left = o.style.top = "0"; o.style.width = o.style.height = "100%"; b.appendChild(o); host.appendChild(b); B.push({ q: q, b: b, m: m, side: side, o: o }); });
    function ready() { var b = null, a; try { b = window.parent && window.parent.document.body; } catch (e) { b = null; } a = b && b.getAttribute && b.getAttribute("gamestate"); return a ? a === "ingame" || a === "briefing" : me.n > 60; }
    function flags(look) { return look === 0 || (look === 1 && me.grey) ? 6 : 4; } // 4 = the ground in 3D, 2 = with the photograph of the land; without it the heights have colours of our own
    function start() {
      if (me.on || typeof RegisterViewListener !== "function" || !ready()) return; me.on = true; try { B[0].m.i.style.filter = "grayscale(1)"; me.grey = !!B[0].m.i.style.filter; } catch (e) { me.grey = false; }
      L = RegisterViewListener("JS_LISTENER_MAPS", function () { L.on("MapBinded", function (binder, uid) { cams.forEach(function (q) { if (!binder || binder.friendlyName !== q.id) return; q.uid = uid; q.last = {}; call("SHOW_MAP", uid, true); }); }); L.on("MapUpdated", function (uid, src) { cams.forEach(function (q) { if (uid === q.uid) q.src = src; }); }); cams.forEach(function (q) { q.flags = 6; L.trigger("JS_BIND_BINGMAP", q.id, 6); }); });
      sky.start();
    }
    function radar(d) {
      var now = d.time, dt = me.t ? Math.max(0, Math.min(0.5, now - me.t)) : 0, O = sky.see(d), cmd = {}; me.t = now;
      if (seek !== null && d.seek !== seek) cmd.next = true; if (drop !== null && d.drop !== drop) cmd.drop = true; seek = d.seek; drop = d.drop; var A = frame({ hdg: d.hdgt, pitch: d.pitch, bank: d.bank }); tr.step(O, cmd, dt, A); d.others = O; d.track = tr; var st = U.ST.indexOf(tr.state); if (st || was) { tell("T_ST", st); tell("T_T", tr.t); tell("T_ID", tr.id == null ? 0 : tr.id); if (tr.o) { tell("T_E", tr.o.p[0]); tell("T_N", tr.o.p[1]); tell("T_U", tr.o.p[2]); tell("T_SD", ["none", "civil", "friend", "hostile"].indexOf(tr.o.side)); } tell("T_IFF", tr.iff ? 1 : 0); tell("T_RNG", tr.rng); tell("T_CLOS", tr.clos); tell("SND_SEEK", st === 2 ? 1 : 0); tell("SND_ON", st === 3 ? 1 : 0); } was = st;
    }
    function point(q, d, main) {
      var c = q.c, zoom = main ? d.zoomc : 0, f = fov(c.k, zoom), g0 = Math.round((d.alt - d.agl) / 400) * 400, V = q.uid, z = q.last, to = main && d.cam.to, A, big = main ? 1 : 0, key; if (V == null) return;
      if (z.look !== d.look || z.big !== big) { if (q.flags !== flags(d.look)) { q.flags = flags(d.look); L.trigger("JS_BIND_BINGMAP", q.id, q.flags); } call("SET_MAP_RESOLUTION", V, big ? 896 : 288, big ? 704 : 224); call("SET_MAP_CLEAR_COLOR", V, d.look === 2 ? 0x1a0408 : d.look === 1 ? 0x141414 : 0xd8b48c); if (d.look) call("SET_MAP_HEIGHT_COLORS", V, ground(d.look, 24)); z.g0 = null; z.key = ""; }
      if (z.g0 !== g0 && d.look) { call("SET_MAP_ALTITUDE_RANGE", V, g0 - 800, g0 + 5000); z.g0 = g0; } key = f + "|" + (to ? to.yaw.toFixed(2) + "|" + to.pitch.toFixed(2) : "") + "|" + (me.n % 180 < 2 ? me.n : 0);
      if (z.key !== key) { // the eye: from the helicopter's own place and attitude, moved and turned to where the drawing has this camera. x left, y up, z forward, all seen from the camera
        A = own(c.k, zoom, to); var w = KINDS[c.k]; call("SET_3D_MAP_CAMERA_FOV", V, f); call("SET_3D_MAP_CAMERA_TRANSFORM", V, { __Type: "JS_3DMapCameraTransform", lla: null, altitudeRef: null, offset: { __Type: "Vec3", x: -dotp(c.at, A.r), y: dotp(c.at, A.u), z: dotp(c.at, A.f) }, pbh: { __Type: "PitchBankHeading", pitchDegree: to ? -to.pitch : -tilt(w, zoom), bankDegree: 0, headingDegree: ((to ? to.yaw : w.yaw) + 360) % 360 }, pbhRef: 1 }); }
      z.look = d.look; z.big = big; z.key = key;
    }
    function lay(q, cam, look, ar) { var r = ar / (896 / 704), wide = Math.max(1, 1 / r) * 100, st = q.i.style; if (q.i.getAttribute("src") !== cam.src) q.i.src = cam.src; st.filter = look === 1 && me.grey ? "grayscale(1) contrast(1.5) brightness(1.1)" : ""; if (r > 1) { st.width = "100%"; st.left = "0"; st.height = r * 100 + "%"; st.top = (1 - r) * 50 + "%"; } else { st.width = wide + "%"; st.left = (100 - wide) / 2 + "%"; st.height = "100%"; st.top = "0"; } return r; }
    return { me: me, track: tr, step: function (d) {
      start(); radar(d); var now = Math.max(0, Math.min(cams.length - 1, d.camn)), c = cams[now].c, eyes = !(d.eyes > 0); d.cam = { k: c.k, zoom: d.zoomc, look: d.look, mask: c.mask, aspect: 1.2, to: c.k === "front" && tr.state === "lock" ? bearing(tr.o.p, { hdg: d.hdgt, pitch: d.pitch, bank: d.bank }) : null }; d.live = !!cams[now].src;
      cams.forEach(function (q, i) { var show = i === now || eyes; if (q.uid != null && q.show !== show) { q.show = show; call("SHOW_MAP", q.uid, show); } if (show) point(q, d, i === now); });
      B.forEach(function (q) { var on = d.live && (q.q.k === "view" || d.mapcam > 0), g, W = q.o.width, H = q.o.height; if (q.on !== on) { q.on = on; q.b.style.display = on ? "block" : "none"; } if (!on) return; g = q.o.getContext("2d"); g.clearRect(0, 0, W, H); var R = q.m.r, r = lay(q.m, cams[now], d.look, R.w * W / (R.h * H)); over(g, 0, 0, R.w * W, R.h * H, d, d.cam, cut(fov(c.k, d.zoomc), r));
        q.side.forEach(function (z, j) { var i = beside(j, now), k = cams[i], y = z.r, x = y.x * W, t = y.y * H, w = y.w * W, h = y.h * H, live = eyes && k.src; z.b.style.display = live ? "block" : "none"; if (live) over(g, x, t, w, h, d, { k: k.c.k, zoom: 0, look: d.look, mask: k.c.mask }, cut(fov(k.c.k, 0), lay(z, k, d.look, w / h)), true); else { g.fillStyle = "#04070b"; g.fillRect(x, t, w, h); tx(g, KINDS[k.c.k].name, x + w / 2, t + h / 2, h * 0.13, "#5c7480", "center"); } g.strokeStyle = "#1d2a33"; g.lineWidth = 2; g.strokeRect(x, t, w, h); }); q.o.style.opacity = me.n % 2 ? "0.999" : "1"; });
    } };
  }
  var api = { KINDS: KINDS, LOOKS: LOOKS, fov: fov, tilt: tilt, cut: cut, aim: aim, frame: frame, bearing: bearing, beside: beside, own: own, dot: dot, mask: mask, strip: strip, heat: heat, ground: ground, over: over, wedge: wedge, air: air, wire: wire };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliCam = api;
})(typeof window !== "undefined" ? window : globalThis);
