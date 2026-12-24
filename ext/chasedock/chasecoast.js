/* bitGen Studio — ext/chasedock/chasecoast.js (3.537.0): POLICE CHASE's 🌴 SUNSET COAST (window.H3ChaseCoast) - bitGen's own seaside city at dusk: pastel hotels with
 * neon, glass towers, lit shop fronts, palms, people on the pavements, a beach with the sea round three sides and a skyline inland. Everything is drawn here, no files.
 *   THEME   its sky, fog and lights (chasetheme.js takes it as the setting "coast", the first one 🗺 Auto shows)
 *   plan(m, seed) (pure)   what stands where: [{type, x, y, rot, s, c, ...}] - bldg, palm, lamp, sign, plaza, person   (never on a road)
 *   paintGround(g, m, P, home, items, seed)   the streets' picture (P pixels a tile)
 *   build(T, m, items, city, world, glowTex) -> { tall: the group that is squashed for the views from above, tick(t, dt, k) }
 */
(function (root) {
  "use strict";
  var DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];
  var THEME = { name: "Sunset Coast", sky: ["#2b2360", "#ff8a5c"], fog: 0x9a5f7e, hemi: [0xffb8d0, 0x4a3a52, 0.75], moon: [0xffb076, 3.0], lamps: 0.2, wet: 1, envK: 0.75, sunAt: [-0.75, 13, 0.4],
                env: { top: 0x2c2a6e, mid: 0xc85a8c, low: 0xffa060, ground: 0x181420, sun: 0xffb060 }, glow: 0.8, street: 1 };
  var PASTEL = [0xf6d6c8, 0xf2b8c0, 0xbfe3dc, 0xf8e3b0, 0xcfd2f0, 0xf4f0e6, 0xf3c39a], NEON = [0xff2f92, 0x25d8ff, 0xff7a2a, 0x9a5cff, 0x38ffb0], WORDS = ["HOTEL", "SURF", "ARCADE", "DINER", "THE PALMS", "OCEAN BAR", "MOTEL", "CASSETTE", "CLUB 88", "TIGER BAY"];
  function rng(seed) { var a = (Number(seed) >>> 0) || 1; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function open(m, x, y) { return x >= 0 && y >= 0 && x < m.W && y < m.H && m.grid[y * m.W + x] === 1; }
  var STYLES = ["deco", "glass", "hotel", "brick"], FLOOR = 0.27, PAVE = 0.1;

  function plan(m, seed) {
    var R = rng((seed | 0) * 17 + 505), out = [], st = m.station;
    for (var y = 0; y < m.H; y++) for (var x = 0; x < m.W; x++) {
      if (open(m, x, y)) {
        if (!(Math.abs(x - st.x) <= 1 && Math.abs(y - st.y) <= 1) && R() < THEME.lamps) for (var d = 0; d < 4; d++) if (!open(m, x + DIRS[d][0], y + DIRS[d][1])) { out.push({ type: "lamp", x: x + DIRS[d][0] * 0.56, y: y + DIRS[d][1] * 0.56, rot: d, s: 1, c: 0 }); break; }
        continue;
      }
      var edge = x === 0 || y === 0 || x === m.W - 1 || y === m.H - 1, sides = [0, 1, 2, 3].filter(function (q) { return open(m, x + DIRS[q][0], y + DIRS[q][1]); });
      if (edge && y !== 0) { if ((x + y) % 2 === 0) out.push({ type: "palm", x: x + (R() - 0.5) * 0.2, y: y + (R() - 0.5) * 0.2, rot: 0, s: 0.95 + R() * 0.35, c: 0 }); continue; }
      if (!edge && sides.length >= 1 && R() < 0.1) {
        out.push({ type: "plaza", x: x, y: y, rot: 0, s: 1, c: Math.floor(R() * 2) }); for (var k = 0; k < 3; k++) out.push({ type: "palm", x: x + (k - 1) * 0.26, y: y + (R() - 0.5) * 0.5, rot: 0, s: 0.7 + R() * 0.35, c: 0 });
      } else {
        var r = R(), mid = 1 - Math.min(1, Math.hypot((x - st.x) / m.W, (y - st.y) / m.H) * 2), tower = R() < 0.1 + mid * 0.22, style = tower ? 1 + Math.floor(R() * 2) : r < 0.6 ? 0 : r < 0.85 ? 2 : 3;
        var b = { type: "bldg", x: x, y: y, rot: 0, s: 1, c: Math.floor(R() * PASTEL.length), style: style, floors: tower ? 8 + Math.floor(R() * 9) : 3 + Math.floor(R() * 3), neon: R() < (style === 0 ? 0.5 : 0.22) ? Math.floor(R() * NEON.length) : -1, sides: sides }; out.push(b);
        if (sides.length && R() < 0.3) out.push({ type: "sign", x: x, y: y, rot: sides[Math.floor(R() * sides.length)], s: 1, c: Math.floor(R() * NEON.length), word: Math.floor(R() * WORDS.length), blade: R() < 0.5, floors: b.floors });
      }
      sides.forEach(function (q) {
        if (R() < 0.16) out.push({ type: "palm", x: x + DIRS[q][0] * 0.44 + DIRS[q][1] * 0.42, y: y + DIRS[q][1] * 0.44 + DIRS[q][0] * 0.42, rot: 0, s: 0.75 + R() * 0.45, c: 0 });
        if (R() < 0.3) out.push({ type: "person", x: x, y: y, rot: q, s: 0.9 + R() * 0.2, c: Math.floor(R() * 8), at: R(), v: (R() < 0.5 ? -1 : 1) * (0.05 + R() * 0.07) });
      });
    }
    return out;
  }

  /* ================================ the streets' picture ================================ */
  function paintGround(g, m, P, home, items, seed) {
    var R = rng(seed * 7 + 3), plaza = {}, x, y, d, i; (items || []).forEach(function (it) { if (it.type === "plaza") plaza[it.x + "," + it.y] = it; });
    g.fillStyle = "#343742"; g.fillRect(0, 0, m.W * P, m.H * P);
    for (i = 0; i < m.W * m.H * 26; i++) { var v = 40 + Math.floor(R() * 26); g.fillStyle = "rgba(" + v + "," + (v + 1) + "," + (v + 6) + ",.8)"; g.fillRect(R() * m.W * P, R() * m.H * P, 1 + R() * 2, 1 + R() * 2); }
    for (i = 0; i < m.W * m.H / 5; i++) { g.strokeStyle = "rgba(10,10,14,.5)"; g.lineWidth = 1.2; g.beginPath(); var cx = R() * m.W * P, cy = R() * m.H * P; g.moveTo(cx, cy); for (var q = 0; q < 5; q++) { cx += (R() - 0.5) * P * 0.35; cy += (R() - 0.5) * P * 0.35; g.lineTo(cx, cy); } g.stroke(); }
    for (y = 0; y < m.H; y++) for (x = 0; x < m.W; x++) {
      var X = x * P, Y = y * P;
      if (!open(m, x, y)) {
        g.fillStyle = "#8f8390"; g.fillRect(X, Y, P, P); g.strokeStyle = "rgba(60,50,66,.55)"; g.lineWidth = 1; var n = 5; for (i = 0; i <= n; i++) { g.beginPath(); g.moveTo(X + i * P / n, Y); g.lineTo(X + i * P / n, Y + P); g.moveTo(X, Y + i * P / n); g.lineTo(X + P, Y + i * P / n); g.stroke(); }
        if (plaza[x + "," + y]) { g.fillStyle = "#3f6e3a"; g.fillRect(X + P * 0.14, Y + P * 0.14, P * 0.72, P * 0.72); for (i = 0; i < 120; i++) { g.fillStyle = ["#4c8044", "#356030", "#5c9450"][Math.floor(R() * 3)]; g.fillRect(X + P * (0.14 + R() * 0.71), Y + P * (0.14 + R() * 0.71), 2, 2); } }
        for (d = 0; d < 4; d++) if (open(m, x + DIRS[d][0], y + DIRS[d][1])) { g.fillStyle = "#c9bfc6"; var k = Math.max(2, P * 0.035); g.fillRect(d === 3 ? X + P - k : X, d === 2 ? Y + P - k : Y, d % 2 ? k : P, d % 2 ? P : k); }
        continue;
      }
      if (home[x + "," + y]) { g.fillStyle = "#39404e"; g.fillRect(X, Y, P, P); g.strokeStyle = "rgba(255,255,255,.12)"; g.strokeRect(X + 1, Y + 1, P - 2, P - 2); continue; }
      var o = [0, 1, 2, 3].map(function (q) { return open(m, x + DIRS[q][0], y + DIRS[q][1]); }), lr = o[1] && o[3] && !o[0] && !o[2], ud = o[0] && o[2] && !o[1] && !o[3], cross = +o[0] + +o[1] + +o[2] + +o[3] > 2;
      g.fillStyle = "#e8b83c"; var lw = Math.max(1.5, P * 0.022);
      if (lr || ud) for (i = 0; i < 3; i++) { if (lr) g.fillRect(X + (i + 0.2) * P / 3, Y + P / 2 - lw / 2, P / 5, lw); else g.fillRect(X + P / 2 - lw / 2, Y + (i + 0.2) * P / 3, lw, P / 5); }
      g.fillStyle = "rgba(230,230,236,.62)"; for (d = 0; d < 4; d++) if (!o[d]) { var e = P * 0.07; if (d === 0) g.fillRect(X, Y + e, P, lw * 0.8); if (d === 2) g.fillRect(X, Y + P - e, P, lw * 0.8); if (d === 1) g.fillRect(X + e, Y, lw * 0.8, P); if (d === 3) g.fillRect(X + P - e, Y, lw * 0.8, P); }
      if (cross && R() < 0.75) for (d = 0; d < 4; d++) if (o[d]) for (i = 0; i < 6; i++) { g.fillStyle = "rgba(236,236,240,.75)"; var a = (0.13 + i * 0.135) * P, w = P * 0.07, h = P * 0.15; if (d === 0) g.fillRect(X + a, Y + 2, w, h); if (d === 2) g.fillRect(X + a, Y + P - h - 2, w, h); if (d === 1) g.fillRect(X + 2, Y + a, h, w); if (d === 3) g.fillRect(X + P - h - 2, Y + a, h, w); }
      if (R() < 0.12) { g.fillStyle = "rgba(12,12,16,.7)"; g.beginPath(); g.arc(X + P * (0.3 + R() * 0.4), Y + P * (0.3 + R() * 0.4), P * 0.055, 0, 7); g.fill(); }
    }
  }

  /* ================================ the 3D pieces ================================ */
  var DOC = root.document, TEX = null;
  function canvas(w, h, fn) { var c = DOC.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); return c; }
  /** the walls: 3 bays x 4 floors a picture; [colours, lights] */
  function facade(style, lit) {
    return canvas(384, 384, function (g, W, H) {
      var R = rng(style * 91 + 7), fw = W / 3, fh = H / 4, r, q, i; g.fillStyle = lit ? "#000" : style === 1 ? "#5a6a86" : style === 3 ? "#c8a090" : "#ffffff"; g.fillRect(0, 0, W, H);
      if (!lit && style === 3) { g.strokeStyle = "rgba(120,80,70,.45)"; for (i = 0; i < H; i += 6) { g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); } }
      if (!lit && style !== 1) { var gr = g.createLinearGradient(0, 0, 0, H); for (r = 0; r < 4; r++) { gr.addColorStop(r / 4, "rgba(40,20,50,.16)"); gr.addColorStop(r / 4 + 0.06, "rgba(40,20,50,0)"); gr.addColorStop(r / 4 + 0.24, "rgba(40,20,50,.05)"); } g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      for (r = 0; r < 4; r++) for (q = 0; q < 3; q++) {
        var on = R() < (style === 1 ? 0.42 : 0.5), warm = ["#ffd08a", "#ffb868", "#fff0c8", "#9fd8ff", "#ff9ad0"][Math.floor(R() * R() * 5)], x = q * fw, y = r * fh, wx, wy, ww, wh;
        if (style === 1) { wx = x + 3; wy = y + 5; ww = fw - 6; wh = fh - 12; } else if (style === 2) { wx = x + 14; wy = y + 14; ww = fw - 28; wh = fh - 34; } else if (style === 0) { wx = x + 22; wy = y + 24; ww = fw - 44; wh = fh - 46; } else { wx = x + 34; wy = y + 20; ww = fw - 68; wh = fh - 40; }
        if (lit) { if (on) { g.fillStyle = warm; g.globalAlpha = 0.55 + R() * 0.45; g.fillRect(wx, wy, ww, wh); g.globalAlpha = 1; g.fillStyle = "rgba(0,0,0,.35)"; if (R() < 0.5) g.fillRect(wx, wy, ww * (0.2 + R() * 0.3), wh); g.fillStyle = "#000"; g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); } continue; }
        var sk = g.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, "#3a4468"); sk.addColorStop(1, "#1a2036"); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh); g.fillStyle = "rgba(255,255,255,.10)"; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww * 0.45, wy); g.lineTo(wx + ww * 0.7, wy); g.lineTo(wx + ww * 0.2, wy + wh); g.fill();
        g.strokeStyle = style === 1 ? "#aab6cc" : "rgba(255,255,255,.9)"; g.lineWidth = style === 1 ? 2 : 4; g.strokeRect(wx, wy, ww, wh); g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.stroke();
        if (style === 0) { g.fillStyle = "rgba(255,255,255,.95)"; g.fillRect(x, y + 8, fw, 8); g.fillStyle = "rgba(60,30,70,.28)"; g.fillRect(x, y + 16, fw, 6); }
        if (style === 2) { g.fillStyle = "#e6e2e8"; g.fillRect(x + 4, y + fh - 26, fw - 8, 7); g.strokeStyle = "rgba(90,80,100,.9)"; g.lineWidth = 2; for (i = x + 8; i < x + fw - 6; i += 9) { g.beginPath(); g.moveTo(i, y + fh - 44); g.lineTo(i, y + fh - 26); g.stroke(); } g.fillStyle = "rgba(230,230,240,.95)"; g.fillRect(x + 4, y + fh - 46, fw - 8, 3); g.fillStyle = "rgba(30,10,40,.4)"; g.fillRect(x, y + fh - 19, fw, 6); }
      }
    });
  }
  /** the ground floor: shop windows, doors, awnings */
  function shops(lit) {
    return canvas(1024, 128, function (g, W, H) {
      var R = rng(77), i, k; g.fillStyle = lit ? "#000" : "#3b3240"; g.fillRect(0, 0, W, H);
      for (i = 0; i < 8; i++) {
        var x = i * 128, col = ["#ffcf8a", "#9fe4ff", "#ff9ccc", "#fff0c0", "#ffb070", "#b8ffd8", "#ffd8a8", "#d0b8ff"][i];
        g.fillStyle = lit ? col : "#6a6478"; g.globalAlpha = lit ? 0.85 : 1; g.fillRect(x + 8, 40, 74, 70); g.fillRect(x + 90, 40, 28, 88); g.globalAlpha = 1;
        g.fillStyle = lit ? "rgba(0,0,0,.6)" : "rgba(20,14,30,.75)"; for (k = 0; k < 6; k++) g.fillRect(x + 12 + k * 11.5, 110 - 8 - R() * 34, 7, 42); g.fillRect(x + 43, 40, 3, 70);
        if (!lit) { var s = ["#e8486a", "#2aa6a0", "#f0a030", "#6a58c8", "#e86a3a", "#3a9a5a", "#d83a8a", "#3a78c8"][i]; for (k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "#f6eee6" : s; g.beginPath(); g.moveTo(x + 6 + k * 14, 14); g.lineTo(x + 20 + k * 14, 14); g.lineTo(x + 20 + k * 14, 36); g.arc(x + 13 + k * 14, 36, 7, 0, Math.PI); g.fill(); } }
        else { g.fillStyle = NEON.map(function (n) { return "#" + ("00000" + n.toString(16)).slice(-6); })[i % 5]; g.fillRect(x + 6, 4, 112, 4); }
      }
    });
  }
  function signs() {
    return canvas(1024, WORDS.length * 96, function (g) { g.textAlign = "center"; g.textBaseline = "middle"; WORDS.forEach(function (w, i) { var y = i * 96 + 48; g.font = (i % 3 === 1 ? "italic " : "") + "800 62px 'Trebuchet MS', 'Segoe UI', sans-serif"; g.shadowColor = "#fff"; g.shadowBlur = 16; g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 3; g.strokeRect(16, y - 40, 992, 80); g.fillStyle = "#fff"; if (g.letterSpacing != null) g.letterSpacing = "14px"; g.fillText(w, 512, y + 2, 940); g.shadowBlur = 0; }); });
  }
  /** gentle waves: a normal picture from summed sines (it repeats) */
  function waves() { return canvas(256, 256, function (g, W, H) { var im = g.createImageData(W, H), T2 = Math.PI * 2, wv = [[3, 1, 1], [-2, 5, 0.8], [7, 3, 0.45], [-9, 8, 0.35], [13, -6, 0.25], [4, 17, 0.2], [21, 9, 0.14]]; for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var dx = 0, dy = 0; wv.forEach(function (w, i) { var c = Math.cos((w[0] * x / W + w[1] * y / H) * T2 + i * 1.7) * w[2]; dx += c * w[0]; dy += c * w[1]; }); var k = 0.05, n = 1 / Math.sqrt(1 + (dx * dx + dy * dy) * k * k), q = (y * W + x) * 4; im.data[q] = 128 - dx * k * n * 127; im.data[q + 1] = 128 - dy * k * n * 127; im.data[q + 2] = 128 + n * 127; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); }); }
  function sandPic() { return canvas(256, 256, function (g) { var R = rng(5); g.fillStyle = "#b08c6c"; g.fillRect(0, 0, 256, 256); for (var i = 0; i < 5000; i++) { g.fillStyle = ["#bd987a", "#a27f60", "#967455", "#c8a486"][Math.floor(R() * 4)]; g.fillRect(R() * 256, R() * 256, 1.5, 1.5); } }); }
  function textures(T) {
    if (TEX) return TEX; var tx = function (c, srgb, rep) { var t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
    TEX = { map: STYLES.map(function (s, i) { return tx(facade(i, false), true, true); }), em: STYLES.map(function (s, i) { return tx(facade(i, true), true, true); }), shop: tx(shops(false), true, true), shopEm: tx(shops(true), true, true), sign: tx(signs(), true), wave: tx(waves(), false, true), sand: tx(sandPic(), true, true) }; return TEX;
  }
  /** many faces as one mesh: positions, normals, uv, colours */
  function Soup() { this.P = []; this.N = []; this.U = []; this.C = []; }
  Soup.prototype.quad = function (a, b, c, d, n, uv, col) { var v = [a, b, c, a, c, d], w = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; for (var i = 0; i < 6; i++) { this.P.push(v[i][0], v[i][1], v[i][2]); this.N.push(n[0], n[1], n[2]); this.U.push(uv[0] + (uv[2] - uv[0]) * w[i][0], uv[1] + (uv[3] - uv[1]) * w[i][1]); this.C.push(col[0], col[1], col[2]); } };
  /** a box's four walls (and its top); uvw(w) the picture's part for a wall w wide */
  Soup.prototype.box = function (x0, x1, y0, y1, z0, z1, uvw, col, top) {
    var W = uvw(x1 - x0), D = uvw(z1 - z0);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], W, col); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], W, col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], D, col); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], D, col);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [0, 0, 1, 1], top === true ? col : top);
  };
  Soup.prototype.mesh = function (T, mat) { var g = new T.BufferGeometry(), f = function (a, n) { return new T.BufferAttribute(new Float32Array(a), n); }; g.setAttribute("position", f(this.P, 3)); g.setAttribute("normal", f(this.N, 3)); g.setAttribute("uv", f(this.U, 2)); g.setAttribute("color", f(this.C, 3)); return new T.Mesh(g, mat); };
  var U1 = function () { return [0, 0, 1, 1]; };

  function palmGeo(T, merge) {
    var c = new T.CatmullRomCurve3([[0, 0, 0], [0.02, 0.3, 0], [0.06, 0.62, 0.01], [0.13, 0.95, 0.02]].map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), trunk = new T.TubeGeometry(c, 10, 0.022, 7, false), S = new Soup(), k, i; var top = [0.13, 0.95, 0.02];
    for (k = 0; k < 11; k++) {
      var a = k * 2.4, len = 0.34 + (k % 3) * 0.05, lift = k < 4 ? 0.16 : 0.06, prev = null, ca = Math.cos(a), sa = Math.sin(a);
      for (i = 0; i <= 6; i++) { var u = i / 6, r = u * len, h = top[1] + lift * Math.sin(u * 2.4) - u * u * (k < 4 ? 0.16 : 0.3), w = 0.052 * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI) + 0.004, p = [[top[0] + ca * r - sa * w, h - w * 0.55, top[2] + sa * r + ca * w], [top[0] + ca * r, h, top[2] + sa * r], [top[0] + ca * r + sa * w, h - w * 0.55, top[2] + sa * r - ca * w]], g = 0.55 + u * 0.6, col = [0.24 * g, 0.62 * g, 0.2 * g];
        if (prev) { S.quad(prev[0], prev[1], p[1], p[0], [-sa * 0.5, 0.86, ca * 0.5], [0, 0, 1, 1], col); S.quad(prev[1], prev[2], p[2], p[1], [sa * 0.5, 0.86, -ca * 0.5], [0, 0, 1, 1], col); } prev = p; }
    }
    return { trunk: trunk, leaves: S };
  }
  function sky(T) {
    var m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, sun: { value: new T.Vector3(-0.88, 0.1, 0.42).normalize() } }, vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec3 p; uniform float t; uniform vec3 sun; float h1(vec2 q){ q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); } float n1(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); } float fb(vec2 q){ return n1(q) * 0.5 + n1(q * 2.1) * 0.27 + n1(q * 4.3) * 0.15 + n1(q * 8.7) * 0.08; }"
        + "void main(){ vec3 d = normalize(p); float h = max(d.y, 0.0), s = max(dot(d, sun), 0.0); vec3 c = mix(vec3(1.05, 0.42, 0.22), vec3(0.80, 0.22, 0.34), smoothstep(0.0, 0.13, h)); c = mix(c, vec3(0.22, 0.12, 0.38), smoothstep(0.08, 0.42, h)); c = mix(c, vec3(0.03, 0.035, 0.13), smoothstep(0.35, 0.95, h)); c = c * 0.62 + vec3(1.1, 0.42, 0.12) * pow(s, 7.0) * 0.4 + vec3(1.5, 0.7, 0.25) * pow(s, 120.0) * 0.8; c += vec3(6.0, 3.0, 1.1) * smoothstep(0.9984, 0.9990, s);"
        + "vec2 q = d.xz / (d.y + 0.16) * 1.3 + vec2(t * 0.006, 0.0); float cl = smoothstep(0.48, 0.78, fb(q * vec2(0.8, 2.0))) * smoothstep(0.01, 0.12, d.y); vec3 cc = mix(vec3(0.22, 0.09, 0.24), vec3(1.15, 0.38, 0.27), pow(s * 0.5 + 0.5, 3.0)); c = mix(c, cc, cl * 0.72); if (h > 0.3) { vec2 g = floor(d.xz / (d.y + 0.4) * 160.0); c += vec3(step(0.9975, h1(g))) * smoothstep(0.35, 0.8, h) * 0.7 * (1.0 - cl); } if (d.y < 0.0) c = mix(c, vec3(0.32, 0.16, 0.26), smoothstep(0.0, -0.12, d.y)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
    var o = new T.Mesh(new T.SphereGeometry(140, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; o.onBeforeRender = function (r, s, cam) { o.position.setFromMatrixPosition(cam.matrixWorld); o.updateMatrixWorld(); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); }; return o;
  }

  function build(T, m, items, city, world, glowTex) {
    var X = textures(T), tall = new T.Group(), R = rng(m.W * 31 + items.length), col = new T.Color(), lin = function (hex, k) { col.setHex(hex); k = k || 1; return [col.r * k, col.g * k, col.b * k]; }; city.add(tall);
    var keep = function (mt) { mt.userData.shared = false; return mt; }, std = function (p) { return keep(new T.MeshStandardMaterial(p)); };
    var walls = STYLES.map(function () { return new Soup(); }), shop = new Soup(), roof = new Soup(), neon = new Soup(), sg = new Soup(), white = [1, 1, 1], DK = lin(0x2b2832), TOP = lin(0x353039);
    items.forEach(function (it) {
      if (it.type !== "bldg") return; var w = world(m, it.x, it.y), O = [0, 1, 2, 3].map(function (q) { return open(m, it.x + DIRS[q][0], it.y + DIRS[q][1]) ? 0.5 - PAVE : 0.5; }), x0 = w[0] - O[1], x1 = w[0] + O[3], z0 = w[1] - O[0], z1 = w[1] + O[2], y1 = FLOOR + it.floors * FLOOR, off = Math.floor(R() * 8), hash = Math.floor(R() * 12), tint = it.style === 1 ? lin([0xb8d0ff, 0xffd0e0, 0xc8fff0][it.c % 3]) : lin(PASTEL[it.c]);
      shop.box(x0, x1, 0, FLOOR, z0, z1, function (wd) { return [off / 8, 0, (off + Math.max(1, Math.round(wd * 2.4))) / 8, 1]; }, white);
      var uv = function (wd) { var a = hash % 3, b = Math.floor(hash / 3); return [a / 3, b / 4, (a + Math.max(1, Math.round(wd * 2.6))) / 3, (b + it.floors) / 4]; };
      if (it.floors > 9) { var hh = FLOOR + Math.round(it.floors * 0.62) * FLOOR; walls[it.style].box(x0, x1, FLOOR, hh, z0, z1, function (wd) { var q = uv(wd); return [q[0], q[1], q[2], q[1] + Math.round(it.floors * 0.62) / 4]; }, tint); roof.box(x0, x1, hh - 0.001, hh, z0, z1, U1, DK, TOP); x0 += 0.12; x1 -= 0.12; z0 += 0.12; z1 -= 0.12; walls[it.style].box(x0, x1, hh, y1, z0, z1, uv, tint); }
      else walls[it.style].box(x0, x1, FLOOR, y1, z0, z1, uv, tint);
      // the roof: a rim, a plant room, a tank or a pool
      var e = 0.03, rim = lin(it.style === 1 ? 0x4a4e5c : PASTEL[it.c], 0.5); roof.box(x0, x1, y1 - 0.001, y1, z0, z1, U1, DK, TOP); [[x0, x1, z0, z0 + e], [x0, x1, z1 - e, z1], [x0, x0 + e, z0, z1], [x1 - e, x1, z0, z1]].forEach(function (q) { roof.box(q[0], q[1], y1 - 0.02, y1 + 0.045, q[2], q[3], U1, rim, true); });
      var mx = (x0 + x1) / 2 + (R() - 0.5) * 0.2, mz = (z0 + z1) / 2 + (R() - 0.5) * 0.2; roof.box(mx - 0.1, mx + 0.08, y1, y1 + 0.1, mz - 0.07, mz + 0.07, U1, lin(0x55505c), lin(0x5e5966)); if (R() < 0.4) roof.box(mx + 0.13, mx + 0.2, y1, y1 + 0.05, mz - 0.18, mz - 0.1, U1, lin(0x8a8690), true); if (it.floors > 9) { roof.box(mx, mx + 0.012, y1, y1 + 0.55, mz, mz + 0.012, U1, lin(0x40404a), true); neon.box(mx - 0.008, mx + 0.02, y1 + 0.55, y1 + 0.575, mz - 0.008, mz + 0.02, U1, lin(0xff2020, 5), true); }
      if (it.neon >= 0) { var nc = lin(NEON[it.neon], 3.4), b = 0.012, ny = [y1 - 0.02].concat(it.style === 0 ? [FLOOR + 0.012] : []); ny.forEach(function (yy) { [[x0 - b, x1 + b, z0 - b, z0], [x0 - b, x1 + b, z1, z1 + b], [x0 - b, x0, z0, z1], [x1, x1 + b, z0, z1]].forEach(function (q) { neon.box(q[0], q[1], yy, yy + 0.016, q[2], q[3], U1, nc, true); }); });
        if (it.floors > 7) [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(function (q) { neon.box(q[0] - 0.008, q[0] + 0.008, y1 * 0.55, y1, q[1] - 0.008, q[1] + 0.008, U1, nc); }); }
    });
    // the signs: flat on the wall over the shop, or a blade standing out from it
    items.forEach(function (it) {
      if (it.type !== "sign") return; var w = world(m, it.x, it.y), d = DIRS[it.rot], f = 0.5 - PAVE + 0.02, n = [d[0], 0, d[1]], s = [-d[1], 0, d[0]], k = WORDS.length, v1 = 1 - it.word / k, v0 = v1 - 1 / k, c = lin(NEON[it.c], 3.2), at = function (a, y, o) { return [w[0] + n[0] * (f + o) + s[0] * a, y, w[1] + n[2] * (f + o) + s[2] * a]; }, y = FLOOR + 0.05;
      if (!it.blade) { var P4 = [at(0.34, y, 0), at(-0.34, y, 0), at(-0.34, y + 0.13, 0), at(0.34, y + 0.13, 0)]; if (s[0] * n[2] - s[2] * n[0] < 0) P4 = [P4[1], P4[0], P4[3], P4[2]]; sg.quad(P4[0], P4[1], P4[2], P4[3], n, [0, v0, 1, v1], c); return; }
      var h = Math.min(0.75, it.floors * FLOOR - 0.1), A = at(0.2, y, 0), B = at(0.2, y, 0.085), Ct = at(0.2, y + h, 0.085), D = at(0.2, y + h, 0); [[A, B, Ct, D, 1], [B, A, D, Ct, -1]].forEach(function (q) { var o = s.map(function (z) { return z * -q[4]; }), i = [0, 1, 2, 0, 2, 3], uv = q[4] > 0 ? [[1, v0], [1, v1], [0, v1], [0, v0]] : [[1, v0], [1, v1], [0, v1], [0, v0]]; i.forEach(function (j) { var z = q[j]; sg.P.push(z[0], z[1], z[2]); sg.N.push(o[0], 0, o[2]); sg.U.push(uv[j][0], uv[j][1]); sg.C.push(c[0], c[1], c[2]); }); });
    });
    var cast = function (o, s) { o.castShadow = s !== false; o.receiveShadow = true; return o; };
    walls.forEach(function (S, i) { if (S.P.length) tall.add(cast(S.mesh(T, std({ map: X.map[i], vertexColors: true, emissive: 0xffffff, emissiveMap: X.em[i], emissiveIntensity: i === 1 ? 1.0 : 1.25, roughness: i === 1 ? 0.16 : 0.78, metalness: i === 1 ? 0.75 : 0, envMapIntensity: i === 1 ? 1.5 : 0.7 })))); });
    tall.add(cast(shop.mesh(T, std({ map: X.shop, vertexColors: true, emissive: 0xffffff, emissiveMap: X.shopEm, emissiveIntensity: 1.5, roughness: 0.4 })))); tall.add(cast(roof.mesh(T, std({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.6 }))));
    if (neon.P.length) tall.add(neon.mesh(T, keep(new T.MeshBasicMaterial({ vertexColors: true })))); if (sg.P.length) { var sm = sg.mesh(T, keep(new T.MeshBasicMaterial({ map: X.sign, vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }))); sm.renderOrder = 2; tall.add(sm); }
    // the palms
    var pl = items.filter(function (i) { return i.type === "palm"; }), PG = palmGeo(T), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), beach = [], i, half = [m.W / 2, m.H / 2];
    for (i = 0; i < 46; i++) { var sd = i % 3, u = R(), far = 0.8 + R() * 3.2; beach.push(sd === 0 ? [-half[0] + u * m.W, half[1] + far] : [(sd === 1 ? -1 : 1) * (half[0] + far), -half[1] + u * m.H]); }
    var spots = pl.map(function (p) { var w = world(m, p.x, p.y); return [w[0], w[1], p.s]; }).concat(beach.slice(0, 22).map(function (b) { return [b[0], b[1], 1 + R() * 0.5]; })), leafMesh = PG.leaves.mesh(T, std({ vertexColors: true, side: T.DoubleSide, roughness: 0.7 }));
    [[PG.trunk, std({ color: 0x6b5344, roughness: 0.95 })], [leafMesh.geometry, leafMesh.material]].forEach(function (q) { var im = new T.InstancedMesh(q[0], q[1], spots.length); spots.forEach(function (s, j) { Q.setFromAxisAngle(Y, j * 2.1); M.compose(new T.Vector3(s[0], 0, s[1]), Q, new T.Vector3(s[2], s[2], s[2])); im.setMatrixAt(j, M); }); cast(im); city.add(im); });
    // the beach, its umbrellas and towels, the sea, a few boats
    var sandT = X.sand.clone(); sandT.repeat.set(24, 24); sandT.needsUpdate = true; var sand = new T.Mesh(new T.PlaneGeometry(m.W + 11, m.H + 5.5 + 40), std({ map: sandT, roughness: 1, envMapIntensity: 0.5 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -0.012, -17.25); sand.receiveShadow = true; city.add(sand);
    var wt = X.wave.clone(); wt.repeat.set(70, 70); wt.needsUpdate = true; var sea = new T.Mesh(new T.PlaneGeometry(320, 320), std({ color: 0x14617a, roughness: 0.16, metalness: 0.1, normalMap: wt, normalScale: new T.Vector2(0.55, 0.55), envMapIntensity: 1.2 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.03; city.add(sea);
    var foam = new T.Mesh(new T.PlaneGeometry(m.W + 11.7, 0.5), keep(new T.MeshBasicMaterial({ map: glowTex, color: 0xffd8d0, transparent: true, opacity: 0.4, depthWrite: false }))); foam.rotation.x = -Math.PI / 2; foam.position.set(0, -0.008, half[1] + 5.55); city.add(foam);
    var um = new Soup(), UC = [0xff4f7a, 0x2ad0c8, 0xffc23a, 0xffffff, 0x5a6cff]; beach.slice(22).forEach(function (b, j) { var c = lin(UC[j % 5]), c2 = lin(0xfff4ea), n = 8, r = 0.2, h = 0.26; um.box(b[0] - 0.006, b[0] + 0.006, 0, h, b[1] - 0.006, b[1] + 0.006, U1, lin(0xe8e0d8)); for (var k = 0; k < n; k++) { var a = k / n * 6.2832, a2 = (k + 1) / n * 6.2832; um.quad([b[0] + Math.cos(a2) * r, h - 0.05, b[1] + Math.sin(a2) * r], [b[0] + Math.cos(a) * r, h - 0.05, b[1] + Math.sin(a) * r], [b[0], h + 0.03, b[1]], [b[0], h + 0.03, b[1]], [0, 1, 0], [0, 0, 1, 1], k % 2 ? c : c2); } um.box(b[0] + 0.15, b[0] + 0.27, 0, 0.012, b[1] - 0.14, b[1] + 0.14, U1, c, true); });
    for (i = 0; i < 9; i++) { var bx = (R() - 0.5) * (m.W + 40), bz = half[1] + 9 + R() * 26, L = 0.5 + R() * 0.6; um.box(bx - L, bx + L, 0, 0.16, bz - 0.16, bz + 0.16, U1, lin(0xf4f4f8), true); um.box(bx - L * 0.4, bx + L * 0.3, 0.16, 0.32, bz - 0.12, bz + 0.12, U1, lin(0xdfe6f0), true); neon.box(bx - 0.02, bx + 0.02, 0.33, 0.37, bz - 0.02, bz + 0.02, U1, lin(0xfff0c0, 4), true); }
    city.add(cast(um.mesh(T, std({ vertexColors: true, side: T.DoubleSide, roughness: 0.7 }))));
    // the skyline inland, far enough to be a backdrop only
    var far2 = STYLES.map(function () { return new Soup(); }), ftop = new Soup(); for (i = 0; i < 90; i++) { var row = Math.floor(i / 30), fx = (i % 30 - 14.5) * 2.4 + (R() - 0.5), fz = -half[1] - 4 - row * 5 - R() * 3, fl = 6 + Math.floor(R() * (10 + row * 12)), wd = 0.6 + R() * 0.5, sy = 1 + Math.floor(R() * 2), hh2 = fl * FLOOR * 1.2; far2[sy].box(fx - wd, fx + wd, 0, hh2, fz - wd, fz + wd, function () { return [0, 0, Math.round(wd * 6) / 3, fl / 4]; }, lin(0xc8b8d8)); ftop.box(fx - wd, fx + wd, hh2 - 0.01, hh2, fz - wd, fz + wd, U1, DK, TOP); }
    far2.forEach(function (S, j) { if (S.P.length) city.add(S.mesh(T, std({ map: X.map[j], vertexColors: true, emissive: 0xffffff, emissiveMap: X.em[j], emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.5 }))); }); city.add(ftop.mesh(T, std({ vertexColors: true, roughness: 0.9 })));
    // the neon's light on the pavement under a sign
    var pm = NEON.map(function (n) { return keep(new T.MeshBasicMaterial({ map: glowTex, color: n, transparent: true, opacity: 0.26, depthWrite: false, blending: T.AdditiveBlending })); }); items.forEach(function (it) { if (it.type !== "sign") return; var w = world(m, it.x + DIRS[it.rot][0] * 0.62, it.y + DIRS[it.rot][1] * 0.62), p = new T.Mesh(new T.PlaneGeometry(1, 1), pm[it.c]); p.rotation.x = -Math.PI / 2; p.position.set(w[0], 0.011, w[1]); city.add(p); });
    // the people: a walk along their side of the block and back
    var who = items.filter(function (i) { return i.type === "person"; }), CL = [0xff6a5a, 0xf6f0e6, 0x3aa0d8, 0xffc845, 0x8a5cd8, 0x2ab88a, 0xf08ab8, 0x30343e], SK = [0xf0c8a0, 0xc88a60, 0x8a5a3c, 0xe0ac80], ped = null;
    if (who.length) { var leg = new T.BoxGeometry(0.014, 0.075, 0.018); leg.translate(0, -0.0375, 0); var mk = function (g, mt) { var im = new T.InstancedMesh(g, mt, who.length); im.castShadow = true; im.frustumCulled = false; city.add(im); return im; }, body = new T.CapsuleGeometry(0.021, 0.045, 3, 8); body.scale(1, 1, 0.7); var pants = std({ color: 0xffffff }), hd = mk(new T.SphereGeometry(0.0165, 10, 8), std({ color: 0xffffff, roughness: 0.7 }));
      ped = { b: mk(body, std({ color: 0xffffff, roughness: 0.8 })), h: hd, l: mk(leg, pants), r: mk(leg.clone(), pants) }; who.forEach(function (p, j) { ped.b.setColorAt(j, col.setHex(CL[p.c])); ped.h.setColorAt(j, col.setHex(SK[j % 4])); ped.l.setColorAt(j, col.setHex(CL[(p.c + 5) % 8]).multiplyScalar(0.6)); ped.r.setColorAt(j, col); }); }
    var V3 = new T.Vector3(), One = new T.Vector3(1, 1, 1), Q2 = new T.Quaternion(), XX = new T.Vector3(1, 0, 0), dome = sky(T); city.add(dome);
    return { tall: tall, sky: dome, sea: sea, people: who.length, tick: function (t, dt, k) {
      var s = tall.scale.y; tall.scale.y = dt > 0 ? s + (k - s) * Math.min(1, dt * 5) : k; dome.material.uniforms.t.value = t; sand.material.color.setScalar(k < 0.45 ? 0.5 : k < 0.9 ? 0.75 : 1); wt.offset.set(t * 0.012, t * 0.02); foam.material.opacity = 0.3 + Math.sin(t * 0.9) * 0.14; foam.position.z = half[1] + 5.5 + Math.sin(t * 0.9) * 0.12;
      if (ped) who.forEach(function (p, j) {
        var d = DIRS[p.rot], u = (p.at + t * Math.abs(p.v)) % 2, a = u < 1 ? u : 2 - u, fwd = (u < 1 ? 1 : -1), al = (a - 0.5) * 0.84, w = world(m, p.x + d[0] * 0.445 - d[1] * al, p.y + d[1] * 0.445 + d[0] * al), dir = [-d[1] * fwd, d[0] * fwd], st = Math.sin(t * 7 + j) * 0.55; Q.setFromAxisAngle(Y, Math.atan2(dir[0], dir[1]));
        M.compose(V3.set(w[0], 0.108 * p.s, w[1]), Q, One); ped.b.setMatrixAt(j, M); M.compose(V3.set(w[0], 0.168 * p.s, w[1]), Q, One); ped.h.setMatrixAt(j, M);
        [[ped.l, 1], [ped.r, -1]].forEach(function (q) { Q2.copy(Q).multiply(new T.Quaternion().setFromAxisAngle(XX, st * q[1])); M.compose(V3.set(w[0] + dir[1] * 0.009 * q[1], 0.075, w[1] - dir[0] * 0.009 * q[1]), Q2, One); q[0].setMatrixAt(j, M); });
      }), [ped.b, ped.h, ped.l, ped.r].forEach(function (im) { im.instanceMatrix.needsUpdate = true; });
    } };
  }
  var OUT = { THEME: THEME, STYLES: STYLES, WORDS: WORDS, NEON: NEON, PASTEL: PASTEL, plan: plan, paintGround: paintGround, build: build };
  if (typeof module !== "undefined" && module.exports) module.exports = OUT; else root.H3ChaseCoast = OUT;
})(typeof window !== "undefined" ? window : this);
