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
  function aim(kind, a, zoom) { var h = a.hdg * D, f = [Math.sin(h) * Math.cos(a.pitch), Math.cos(h) * Math.cos(a.pitch), Math.sin(a.pitch)], r0 = [Math.cos(h), -Math.sin(h), 0], u0 = cross(r0, f), B = { f: f, r: comb(r0, Math.cos(a.bank), u0, -Math.sin(a.bank)), u: comb(u0, Math.cos(a.bank), r0, Math.sin(a.bank)) }, q = KINDS[kind] || KINDS.front; return turned(B, q.yaw, tilt(q, zoom)); }
  function dot(p, A, fv, w, h) { var z = dotp(p, A.f), k; if (z <= 0.05) return null; k = h / 2 / Math.tan(fv * D / 2); var x = w / 2 + dotp(p, A.r) / z * k, y = h / 2 - dotp(p, A.u) / z * k; return x < 0 || x > w || y < 0 || y > h ? null : { x: x, y: y, z: z, k: k / z }; }
  /** the same in the helicopter's own directions: [forward, right, up] */
  function own(k, zoom) { var q = KINDS[k] || KINDS.front, y = q.yaw * D, p = tilt(q, zoom) * D; return { f: [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)], r: [-Math.sin(y), Math.cos(y), 0], u: [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)] }; }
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
  function strip(kind, n, w, h) { var L = [], i, s = Math.max(0.12, Math.min(0.24, 0.036 * w / h + 0.08)), at = []; if (kind === "view") { for (i = 0; i < n; i++) L.push("cam" + i); for (i = 0; i < 3; i++) L.push("look" + i); } else L = ["mapcam", "cam", "look"]; for (i = 0; i < L.length; i++) at.push({ act: L[i], x: i / L.length, y: 1 - s, w: 1 / L.length, h: s }); return { top: 1 - s, cells: at }; }
  var IRON = [[0, 4, 2, 16], [0.18, 38, 10, 92], [0.38, 128, 16, 128], [0.56, 208, 56, 62], [0.72, 244, 126, 20], [0.86, 252, 206, 60], [1, 255, 252, 226]];
  function heat(v) { var i, a, b, k; v = Math.max(0, Math.min(1, v)); for (i = 1; i < IRON.length; i++) if (v <= IRON[i][0]) { a = IRON[i - 1]; b = IRON[i]; k = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(function (m) { return Math.round(a[m] + (b[m] - a[m]) * k); }); } return IRON[IRON.length - 1].slice(1); }
  function hex(c) { return "rgb(" + c.join(",") + ")"; }
  /** the colours of the ground by its height, as the simulator wants them: the first is the water, then from the lowest ground up */
  function ground(look, n) { var o = [], i, k, c; for (i = 0; i < n; i++) { k = i ? (i - 1) / (n - 2) : 0; if (look === 2) c = heat(i ? 0.6 - 0.36 * k : 0.14); else { c = Math.round(i ? 96 + 110 * k : 30); c = [c, c, c]; } o.push(c[0] + 256 * c[1] + 65536 * c[2]); } return o; }

  function tx(g, t, x, y, s, c, al) { g.font = "bold " + Math.round(s) + "px Arial, Helvetica, sans-serif"; g.textAlign = al || "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = Math.max(2, s * 0.16); g.strokeStyle = "rgba(0,0,0,.65)"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }
  /** d.cam = {k, zoom, look, mask, others: [{p: [east, north, up], …}]}; everything that flies and that this camera sees, what the helicopter itself hides, and the words */
  function over(g, x, y, w, h, d, seen) {
    var c = d.cam, q = KINDS[c.k] || KINDS.front, fv = seen || fov(c.k, c.zoom), col = c.look === 2 ? "#ffffff" : c.look === 1 ? "#d9ffd9" : "#46f08a", s = Math.max(13, h * 0.05), A = aim(c.k, { hdg: d.hdgt == null ? d.hdg : d.hdgt, pitch: d.pitch, bank: d.bank }, c.zoom), i, p, r, m, k, L, j, sx, sy, cx = x + w / 2, cy = y + h / 2; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    (c.others || []).forEach(function (o) { p = dot(o.p, A, fv, w, h); if (!p || p.z > 15000) return; r = Math.max(3, 5 * p.k); if (c.look) { m = g.createRadialGradient(x + p.x, y + p.y, 0, x + p.x, y + p.y, r * 2.4); m.addColorStop(0, c.look === 2 ? hex(heat(1)) : "#ffffff"); m.addColorStop(0.35, c.look === 2 ? hex(heat(0.8)) : "rgba(255,255,255,.8)"); m.addColorStop(1, "rgba(120,20,80,0)"); g.fillStyle = m; g.beginPath(); g.arc(x + p.x, y + p.y, r * 2.4, 0, 7); g.fill(); } else { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(x + p.x, y + p.y, Math.max(8, r * 1.5), 0, 7); g.stroke(); } tx(g, (p.z / 1000).toFixed(1) + " KM", x + p.x, y + p.y + Math.max(10, r * 1.6) + s * 0.6, s * 0.72, col, "center"); });
    if (c.mask && c.mask.share > 0.002) { m = c.mask; k = h / m.h * Math.tan(m.fov * D / 2) / Math.tan(fv * D / 2); var down = h / 2 / Math.tan(fv * D / 2) * Math.tan((tilt(q, 0) - tilt(q, c.zoom)) * D); g.fillStyle = c.look === 2 ? hex(heat(0.3)) : c.look === 1 ? "#3b3b3b" : "#20262b"; for (i = 0; i < m.h; i++) { L = m.rows[i]; if (!L.length) continue; sy = cy - down + (i - m.h / 2) * k; if (sy > y + h || sy + k < y) continue; for (j = 0; j < L.length; j += 2) { sx = cx + (L[j] - m.w / 2) * k; g.fillRect(sx, sy, (L[j + 1] - L[j]) * k, k + 1); } } }
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) { var X = cx + e[0] * w * 0.47, Y = cy + e[1] * h * 0.46; g.moveTo(X - e[0] * h * 0.07, Y); g.lineTo(X, Y); g.lineTo(X, Y - e[1] * h * 0.07); }); g.moveTo(cx - h * 0.05, cy); g.lineTo(cx - h * 0.018, cy); g.moveTo(cx + h * 0.018, cy); g.lineTo(cx + h * 0.05, cy); g.stroke();
    tx(g, q.name + (c.look ? "  " + LOOKS[c.look] : ""), x + w * 0.05, y + h * 0.09, s, col); if (c.k !== "down") tx(g, ("00" + Math.round((d.hdg + q.yaw + 720) % 360) % 360).slice(-3), cx, y + h * 0.09, s * 1.15, "#7fe7ff", "center"); tx(g, "ZOOM " + (fov(c.k, 0) / fov(c.k, c.zoom)).toFixed(0) + "x", x + w * 0.95, y + h * 0.09, s, col, "right"); tx(g, Math.round(d.gs) + " KT", x + w * 0.05, y + h * 0.91, s, col); tx(g, "RADAR " + (d.agl < 2500 ? Math.round(d.agl) : "----") + " FT", x + w * 0.95, y + h * 0.91, s, d.agl < 50 ? "#ffc04a" : col, "right"); g.restore();
  }
  /** what the map shows of it: the piece of land the camera looks at */
  function wedge(g, cx, cy, R, d) { var c = d.cam, q = c && KINDS[c.k]; if (!q) return; g.save(); g.fillStyle = "rgba(127,231,255,.16)"; g.strokeStyle = "rgba(127,231,255,.55)"; g.lineWidth = 1.5; g.beginPath(); if (c.k === "down") g.arc(cx, cy, R * 0.1, 0, 7); else { var half = Math.atan(Math.tan(fov(c.k, c.zoom) * D / 2) * (c.aspect || 1.2)), a = q.yaw * D - Math.PI / 2; g.moveTo(cx, cy); g.arc(cx, cy, R * 0.98, a - half, a + half); g.closePath(); } g.fill(); g.stroke(); g.restore(); }

  /* ================================ in the simulator ================================ */
  /** host = the instrument's element; C.cams = [{k, at: [forward, right, up] metres from the helicopter's own zero point, mask}], C.pics = [{at: [x, y, w, h]}] in a page of C.w x C.h.
   *  -> {step(d): called with every new set of values}. If the ground picture does not come, nothing is laid over the drawn horizon. */
  function wire(host, C, id) {
    var doc = host.ownerDocument || document, me = { src: "", uid: null, busy: false, others: [], n: 0 }, B = [], last = {}, L = null, T = null;
    function call() { try { var r = Coherent.call.apply(Coherent, arguments); if (r && r.catch) r.catch(function () { /* an older simulator does not know it */ }); } catch (e) { /* the drawn horizon stays */ } }
    C.pics.forEach(function (q) { var b = doc.createElement("div"), i = doc.createElement("img"), o = doc.createElement("canvas"), s = b.style; s.position = "absolute"; s.overflow = "hidden"; s.left = q.at[0] / C.w * 100 + "%"; s.top = q.at[1] / C.h * 100 + "%"; s.width = q.at[2] / C.w * 100 + "%"; s.height = q.at[3] / C.h * 100 + "%"; s.display = "none"; i.style.position = "absolute"; i.style.top = "0"; i.style.height = "100%"; o.width = q.at[2]; o.height = q.at[3]; o.style.position = "absolute"; o.style.left = o.style.top = "0"; o.style.width = o.style.height = "100%"; b.appendChild(i); b.appendChild(o); host.appendChild(b); B.push({ q: q, b: b, i: i, o: o }); });
    var big = C.pics.slice().sort(function (a, b) { return b.at[2] * b.at[3] - a.at[2] * a.at[3]; })[0], RW = Math.min(1024, big.at[2]), RH = Math.round(RW * big.at[3] / big.at[2]);
    function ready() { var b = null, a; try { b = window.parent && window.parent.document.body; } catch (e) { b = null; } a = b && b.getAttribute && b.getAttribute("gamestate"); return a ? a === "ingame" || a === "briefing" : me.n > 60; }
    function flags(look) { return look === 0 || (look === 1 && me.grey) ? 6 : 4; } // 4 = the ground in 3D, 2 = with the photograph of the land; without it the heights have colours of our own
    function start() {
      if (me.on || typeof RegisterViewListener !== "function" || !ready()) return; me.on = true; try { B[0].i.style.filter = "grayscale(1)"; me.grey = !!B[0].i.style.filter; } catch (e) { me.grey = false; }
      L = RegisterViewListener("JS_LISTENER_MAPS", function () { L.on("MapBinded", function (binder, uid) { if (!binder || binder.friendlyName !== id) return; me.uid = uid; last = {}; call("SHOW_MAP", uid, true); }); L.on("MapUpdated", function (uid, src) { if (uid !== me.uid) return; me.src = src; B.forEach(function (q) { if (q.i.getAttribute("src") !== src) q.i.src = src; }); }); me.flags = 6; L.trigger("JS_BIND_BINGMAP", id, 6); });
      T = RegisterViewListener("JS_LISTENER_AIR_TRAFFIC", function () { me.air = true; });
    }
    /** the others that fly, as metres east, north and up from here */
    function traffic(d) { if (!me.air || me.busy || !(d.lat || d.lon) || me.n % 15) return; me.busy = true; var done = function () { me.busy = false; }; try { T.call("GET_AIR_TRAFFIC").then(function (A) { me.others = (A || []).map(function (q) { return { p: [(q.lon - d.lon) * 111320 * Math.cos(d.lat * D), (q.lat - d.lat) * 110574, q.alt - d.altm] }; }).filter(function (q) { var r = Math.sqrt(dotp(q.p, q.p)); return r > 25 && r < 15000; }); done(); }).catch(done); } catch (e) { done(); } }
    function point(d) {
      var c = C.cams[d.camn] || C.cams[0], q = KINDS[c.k], f = fov(c.k, d.zoomc), g0 = Math.round((d.alt - d.agl) / 400) * 400, U = me.uid; if (last.look !== d.look) { if (me.flags !== flags(d.look)) { me.flags = flags(d.look); L.trigger("JS_BIND_BINGMAP", id, me.flags); } call("SET_MAP_RESOLUTION", U, RW, RH); call("SET_MAP_CLEAR_COLOR", U, d.look === 2 ? 0x1a0408 : d.look === 1 ? 0x141414 : 0xd8b48c); B.forEach(function (w) { w.i.style.filter = d.look === 1 && me.grey ? "grayscale(1) contrast(1.5) brightness(1.1)" : ""; }); if (d.look) call("SET_MAP_HEIGHT_COLORS", U, ground(d.look, 24)); last.g0 = null; }
      if (last.g0 !== g0 && d.look) { call("SET_MAP_ALTITUDE_RANGE", U, g0 - 800, g0 + 5000); last.g0 = g0; }
      if (last.look !== d.look || last.k !== c.k || last.f !== f || me.n % 90 === 0) { // the eye: from the helicopter's own place and attitude, moved and turned to where the drawing has this camera. x left, y up, z forward, all seen from the camera
        var A = own(c.k, d.zoomc); call("SET_3D_MAP_CAMERA_FOV", U, f); call("SET_3D_MAP_CAMERA_TRANSFORM", U, { __Type: "JS_3DMapCameraTransform", lla: null, altitudeRef: null, offset: { __Type: "Vec3", x: -dotp(c.at, A.r), y: dotp(c.at, A.u), z: dotp(c.at, A.f) }, pbh: { __Type: "PitchBankHeading", pitchDegree: -tilt(q, d.zoomc), bankDegree: 0, headingDegree: (q.yaw + 360) % 360 }, pbhRef: 1 }); }
      last.look = d.look; last.k = c.k; last.f = f;
    }
    return { me: me, step: function (d) {
      me.n++; start(); if (me.uid != null) { point(d); traffic(d); } d.cam = { k: (C.cams[d.camn] || C.cams[0]).k, zoom: d.zoomc, look: d.look, mask: (C.cams[d.camn] || C.cams[0]).mask, others: me.others }; d.live = !!me.src;
      B.forEach(function (q) { var on = d.live && (q.q.k === "view" || d.mapcam > 0), r = q.q.at[2] / q.q.at[3] / (RW / RH), wide = Math.max(1, 1 / r) * 100, g; if (q.on !== on) { q.on = on; q.b.style.display = on ? "block" : "none"; } if (!on) return; q.i.style.width = wide + "%"; q.i.style.left = (100 - wide) / 2 + "%"; if (r > 1) { q.i.style.width = "100%"; q.i.style.left = "0"; q.i.style.height = r * 100 + "%"; q.i.style.top = (1 - r) * 50 + "%"; } g = q.o.getContext("2d"); g.clearRect(0, 0, q.o.width, q.o.height); over(g, 0, 0, q.o.width, q.o.height, d, cut(fov(d.cam.k, d.zoomc), r)); q.o.style.opacity = me.n % 2 ? "0.999" : "1"; });
    } };
  }
  var api = { KINDS: KINDS, LOOKS: LOOKS, fov: fov, tilt: tilt, cut: cut, aim: aim, own: own, dot: dot, mask: mask, strip: strip, heat: heat, ground: ground, over: over, wedge: wedge, wire: wire };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliCam = api;
})(typeof window !== "undefined" ? window : globalThis);
