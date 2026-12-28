/* pclights.js — 💡 THE LIGHTS TOOL (3.251.0 - L1 of claude/PROPOSAL-LIGHTS-TOOL.md), window.PCLights.
 *
 * Tim (verbatim): "add a lights tool in the left toolbox, in the lights group add sun - sun properties will have height, horizon,
 * time of day etc. exterior lights like streetlight, lamp posts, stadium lighting, interior lighting like hanging lights, down
 * lights, wall lights, tube lights, all will have color temperature, lumens direction(that can be controlled interactively) to
 * light a 2d picture" + his answers: L1 -> L4 in order, Image ▸ ✨ Relight becomes this tool, fixtures by right-click on a light.
 *
 *   The 💡 group in the tool column (F9; right-click = the list): ☀ Sun, Streetlight, Lamp post, Stadium light, Hanging light,
 *   Downlight, Wall light, Tube light, Bulb. A click on the picture puts one there (the Sun: its marker - left / right = the
 *   horizon, up / down = its height); drag a light to move it, its round handle to aim it (spots, walls, the stadium) or to
 *   stretch it (a tube's other end); right-click a light: Glow / Draw the fixture (L2) / Invisible, Delete. The top bar: Kelvin,
 *   lumens, height, reach, cone of the picked light (the Sun: height, horizon, time of day, by time, sky); the picture's shape
 *   (⚡ Quick / ✨ AI depth - pcdepth.js), dim, shine, shadows; ✓ Apply / ✕ Discard. Leaving the tool applies.
 *   The result is a "💡 Lighting" layer that keeps its lights (L.lighting): pick it with a light tool to change them later.
 *   The maths is pcrelight.js's (depth -> normals -> light, shadows marched over the depth) with typed emitters: a point, a cone
 *   (spot / wall = a half-space), a line (a tube - samples along it) and the sun (one direction + a sky fill).
 * Pure (Node: scripts/test-ie325100.js): kelvinRGB(k), lumensI(lm), PRESETS, TOOLS, sunState(sun), emitters(L, w, h, D, zs, M),
 *   lightMap2(D, N, w, h, lights, sun, o), glow(lights, w, h).
 * 3.275.0 (S2 of claude/PROPOSAL-LIGHT-SURFACES.md): the light layer's 📷 CAMERA (params.camera = what was typed: fov, tilt, hc,
 *   hceil, dist {x, y, m}) and ✨ FIT GRIDS (pclightcam.js solve: the AI depth + the SAM surfaces -> params.camfit (the tilt,
 *   heights, eye - typed or estimated), params.grids [{kind floor | ceiling | wall, pts}], the ceiling grid = the 📐 light plane,
 *   the reflections' Eye from it). The grids show on the picture (their corners dragged), the horizon line dragged = the tilt.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const R = () => root.PCRelight || (isNode ? require("./pcrelight.js") : null);
  const MS = () => root.PCMesh || (isNode ? require("./pcmesh.js") : null);   // 3.271.0: the light plane's homography
  const CAM = () => root.PCLightCam || (isNode ? require("./pclightcam.js") : null);   // 3.275.0: 📷 the camera + ✨ fit grids (S2)
  const RB = () => root.PCRoomBox || (isNode ? require("./pcroombox.js") : null);   // 3.279.0: 📦 the room box (B1 of claude/PROPOSAL-ROOM-BOX.md)
  const OP = () => root.PCOpenings || (isNode ? require("./pcopenings.js") : null);   // 3.284.0: 🚪 doors / windows in the box (B4)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  /** a colour temperature (K, 1000-40000) -> [r, g, b] 0..255 (Tanner Helland's fit) */
  function kelvinRGB(k) {
    const t = clamp(+k || 6500, 1000, 40000) / 100;
    const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    return [r, g, b].map((v) => Math.round(clamp(v, 0, 255)));
  }
  /** 3.271.0: a light's colour as a camera white-balanced for `wb` K sees it (0..255, the brightest channel 255); no wb = as before */
  function wbRGB(k, wb) {
    const c = kelvinRGB(k); if (!wb) return c;
    const w = kelvinRGB(wb), r = c.map((v, i) => v / Math.max(1, w[i])), m = Math.max(...r) || 1;
    return r.map((v) => Math.round(clamp(v / m, 0, 1) * 255));
  }
  /** lumens -> the light's strength (relative - a picture has no real scale): 1000 lm = 1, x 4 lumens = x 2 */
  const lumensI = (lm) => clamp(Math.sqrt(Math.max(0, +lm || 0) / 1000), 0, 6);
  // type: point | spot (cone + aim) | wall (a half-space spot) | line (a tube: x2, y2) | sun. aim = [dx, dy] on the picture (+ tilt
  // into the scene), cone = degrees, height / reach = % of the picture (as Relight's)
  const PRESETS = {
    sun: { type: "sun", label: "☀ Sun", kelvin: 5600, lumens: 2500, height: 40, horizon: -35, time: 15, byTime: false, sky: 40 },
    street: { type: "spot", label: "Streetlight", kelvin: 4000, lumens: 12000, height: 70, reach: 90, cone: 120, aim: [0, 1], tilt: 0.25 },
    lamppost: { type: "point", label: "Lamp post", kelvin: 3000, lumens: 3500, height: 55, reach: 65 },
    stadium: { type: "spot", label: "Stadium light", kelvin: 5700, lumens: 60000, height: 95, reach: 150, cone: 50, aim: [0.4, 1], tilt: 0.5 },
    hanging: { type: "point", label: "Hanging light", kelvin: 2700, lumens: 900, height: 25, reach: 45 },
    down: { type: "spot", label: "Downlight", kelvin: 3000, lumens: 700, height: 30, reach: 55, cone: 70, aim: [0, 1], tilt: 0.15 },
    wall: { type: "wall", label: "Wall light", kelvin: 2700, lumens: 450, height: 12, reach: 45, cone: 170, aim: [0, -1], tilt: 0 },
    tube: { type: "line", label: "Tube light", kelvin: 4000, lumens: 2200, height: 20, reach: 60, len: 0.18 },
    bulb: { type: "point", label: "Bulb", kelvin: 2700, lumens: 800, height: 35, reach: 70 },
    // 3.270.0 (L5): a sign's backlight - it lights FROM a layer (text, a shape, a cut-out): Halo (reverse-channel letters - the wall
    // behind them glows), Lightbox (the face glows from inside) or Edge-lit / neon (the outline glows); spread = how far the light
    // reaches past the shape, standoff = how far off the wall the letters stand (Halo), tube = the neon's width
    // 3.286.0 (Tim: "it should backlight the text, 3d layer, layer, shape above it and reflect below it"): a warm 3000 K halo (a
    // reverse-channel sign's LEDs) and its REFLECTION under it (reflect % / reflectLen % of the sign's height - a glossy wall / floor)
    sign: { type: "sign", label: "🪧 Sign backlight", kelvin: 3000, lumens: 3000, mode: "halo", spread: 40, standoff: 30, tube: 30, reflect: 30, reflectLen: 60 },
  };
  const TOOLS = Object.keys(PRESETS).map((k) => ["light_" + k, PRESETS[k].label.replace(/^(☀|🪧) /, "") + " Tool" + (k === "sun" ? " (☀ height, horizon, time of day)" : k === "sign" ? " (🪧 halo, lightbox, neon)" : "")]);
  /** the sun -> {dir (toward the sun: x right, y down, z at the viewer), rgb 0..1, I, sky rgb, skyI, el, az} */
  function sunState(s0) {
    const s = Object.assign({}, PRESETS.sun, s0 || {});
    let el = clamp(+s.height, 0, 90), az = clamp(+s.horizon, -180, 180);
    if (s.byDate && CAM()) { const so = CAM().solar(s.lat == null ? -27.5 : +s.lat, s.day == null ? 172 : +s.day, clamp(+s.time, 0, 24)); el = clamp(so.el, 0, 90); az = CAM().azOf(so.bearing, s.facing == null ? 0 : +s.facing); s.byTime = true; }   // 3.278.0 (L6): a place + a date (the colour follows the height as by time)
    else if (s.byTime) { const t = clamp(+s.time, 0, 24); el = Math.max(0, Math.sin(Math.PI * (t - 6) / 12)) * 70; az = clamp((t - 12) * 15, -100, 100); }
    const e = el * Math.PI / 180, a = az * Math.PI / 180, day = smooth(0, 8, el);
    const dir = [Math.sin(a) * Math.cos(e), -Math.sin(e), Math.cos(a) * Math.cos(e) * 0.6 + 0.15]; const l = Math.hypot(...dir) || 1;
    const k = s.byTime ? 1900 + 3700 * smooth(0, 40, el) : clamp(+s.kelvin || 5600, 1000, 40000), c = kelvinRGB(k);
    const sky = [0.62 + 0.38 * (1 - smooth(5, 35, el)), 0.72, 1.0].map((v, i) => i === 0 ? v : v * (0.55 + 0.45 * smooth(0, 25, el)));
    return { dir: dir.map((v) => v / l), rgb: c.map((v) => v / 255), I: lumensI(s.lumens) * day, sky, skyI: clamp(+s.sky, 0, 100) / 100 * 0.4 * (0.25 + 0.75 * day), el, az, kelvin: k };
  }
  /** one light -> the emitters the maths walks (a tube = 7 points along it) */
  function emitters(L, w, h, D, zs, M, wb) {
    if (L.type === "sign") return [];   // 3.270.0: a sign lights from its layer's shape (signMaps / signApply), not from a point
    const c = wbRGB(L.kelvin, wb), I = lumensI(L.lumens), Rr = Math.max(1, clamp(L.reach == null ? 70 : +L.reach, 5, 200) / 100 * M);
    const at = (fx, fy) => { const x = clamp(fx, 0, 1) * (w - 1), y = clamp(fy, 0, 1) * (h - 1); return [x, y, D[Math.round(y) * w + Math.round(x)] * zs + clamp(L.height == null ? 35 : +L.height, 0, 100) / 100 * 0.8 * M + 1]; };
    const base = { r: c[0] / 255, g: c[1] / 255, b: c[2] / 255, R: Rr };
    if (L.type === "line") {
      const a = at(L.x, L.y), b = at(L.x2 == null ? L.x + (L.len || 0.18) : L.x2, L.y2 == null ? L.y : L.y2), out = [];
      for (let i = 0; i < 7; i++) { const t = i / 6; out.push(Object.assign({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, I: I / 7 * 2.2 }, base)); }
      return out;
    }
    const p = at(L.x, L.y), e = Object.assign({ x: p[0], y: p[1], z: p[2], I }, base);
    if (L.type === "spot" || L.type === "wall") {
      const ax = (L.aim || [0, 1])[0], ay = (L.aim || [0, 1])[1];
      let d = [ax, ay, -clamp(+L.tilt || 0, 0, 3)];
      if (L.tx != null && L.ty != null) {   // 3.271.0: a TARGET (the white dot): it points from where it is at that spot of the scene
        const tx = clamp(+L.tx, 0, 1) * (w - 1), ty = clamp(+L.ty, 0, 1) * (h - 1), tz = D[Math.round(ty) * w + Math.round(tx)] * zs;
        const dxy = Math.hypot(tx - p[0], ty - p[1]);   // the depth is a guess (from brightness, or AI): the cone stays within ~27° of the picture, never points back at the light's own surface
        if (dxy > 0.5) d = [tx - p[0], ty - p[1], clamp(tz - p[2], -0.5 * dxy, 0.5 * dxy)];
      }
      const dl = Math.hypot(...d) || 1;
      const half = clamp(+L.cone || 60, 5, 179) / 2 * Math.PI / 180;
      e.dir = d.map((v) => v / dl); e.cosOut = Math.cos(half); e.cosIn = Math.cos(half * 0.7);
    }
    return [e];
  }
  function blur(a, w, h, r) { return R().blurF(a, w, h, r); }
  /** the light on a w x h grid: {f (multiplier rgb), s (shine rgb)} - pcrelight's lightMap with typed emitters and the sun */
  function lightMap2(D, N, w, h, lights, sun, o) {
    const n = w * h, f = new Float32Array(n * 3), s = new Float32Array(n * 3), M = Math.max(w, h), zs = (clamp(+o.shape, 0, 100) / 100) * 0.35 * M;
    const base = 1 - clamp(+o.dim || 0, 0, 100) / 100 * 0.85, shine = clamp(+o.shine || 0, 0, 100) / 100;
    f.fill(base);
    const eps = 0.012 * M, STEPS = 16, K = new Float32Array(n), Sh = new Float32Array(n), lit = new Float32Array(n);
    // 3.254.0: layers in FRONT (o.front = {low, edge, card}): a card standing off the scene - a ray passing BEHIND it (under its low
    // side) is not blocked; lights stand on the scene (o.Dbase), not on the card; a light behind the card rims its edge
    const DF = clamp(+o.diffuse || 0, 0, 100) / 100, SPILL = DF * 0.15;   // 3.272.0: Diffusion
    const FR = o.front || null, LO = FR ? FR.low : null, DB = o.Dbase || D, RIM = clamp(o.rim == null ? 100 : +o.rim, 0, 300) / 100;   // 3.255.0: Rim strength
    const add = (soft, r, g, b) => { for (let j = 0, i3 = 0; j < n; j++, i3 += 3) { const k = K[j] * soft[j], sp = Sh[j] * soft[j]; if (!k && !sp) continue; f[i3] += r * k; f[i3 + 1] += g * k; f[i3 + 2] += b * k; s[i3] += r * sp; s[i3 + 1] += g * sp; s[i3 + 2] += b * sp; } };
    for (const L of lights || []) {
      if (L.hidden) continue;
      const softR = Math.max(1, M * (0.006 + 0.045 * clamp(L.soft == null ? 20 : +L.soft, 0, 100) / 100));   // 3.252.0: a bigger light = softer shadows
      for (const E of emitters(L, w, h, DB, zs, M, o.wb)) {
        K.fill(0); Sh.fill(0); lit.fill(1);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const j = y * w + x, pz = D[j] * zs, i3 = j * 3, nx = N[i3], ny = N[i3 + 1], nz = N[i3 + 2];
          let vx = E.x - x, vy = E.y - y, vz = E.z - pz; const dist = Math.hypot(vx, vy, vz) || 1;
          vx /= dist; vy /= dist; vz /= dist;
          const ndl = nx * vx + ny * vy + nz * vz; if (ndl <= 0) continue;
          let cone = 1;
          if (E.dir) { const ca = -(vx * E.dir[0] + vy * E.dir[1] + vz * E.dir[2]); cone = ca >= E.cosIn ? 1 : ca <= E.cosOut ? 0 : (ca - E.cosOut) / (E.cosIn - E.cosOut); if (SPILL && ca > 0 && cone < SPILL * ca) cone = SPILL * ca; if (!cone) continue; }   // 3.272.0: a diffuser spills a little past the cone
          const att = 1 / (1 + (dist / E.R) * (dist / E.R)), I = E.I * att * cone;
          K[j] = I * ndl * 1.6;
          if (shine) { const hz = vz + 1, hl = Math.hypot(vx, vy, hz) || 1, ndh = Math.max(0, (nx * vx + ny * vy + nz * hz) / hl); Sh[j] = Math.pow(ndh, 32) * I * shine * 0.6; }
          if (o.shadows) {
            let occ = 0; const ex = E.x - x, ey = E.y - y, ez = E.z - pz;
            for (let k = 1; k <= STEPS && occ < 1; k++) { const t = k / (STEPS + 1) * 0.9, qx = Math.round(x + ex * t), qy = Math.round(y + ey * t); if (qx < 0 || qy < 0 || qx >= w || qy >= h) break; const q = qy * w + qx, rz = pz + ez * t, over = D[q] * zs - rz; if (over > 0 && !(LO && rz < LO[q] * zs)) occ += clamp(over / eps, 0, 1) * 0.5; }
            lit[j] = 1 - clamp(occ, 0, 1);
          }
        }
        if (L.pk != null && o.planeMask) { const PM = o.planeMask; for (let j = 0; j < n; j++) if (PM[j]) { K[j] *= 1 - PM[j]; Sh[j] *= 1 - PM[j]; } }   // 3.271.0: a light IN the plane does not light the plane
        add(o.shadows ? blur(lit, w, h, softR) : lit, E.r, E.g, E.b);
        if (FR) for (let j = 0, i3 = 0; j < n; j++, i3 += 3) {   // behind a front layer (lower than its card there): a rim of light round its edge
          const ed = FR.edge[j]; if (!ed || E.z >= D[j] * zs) continue; const x = j % w, y = (j - x) / w, dd = Math.hypot(E.x - x, E.y - y), k = ed * E.I / (1 + (dd / E.R) * (dd / E.R)) * 0.7 * RIM;
          s[i3] += E.r * k; s[i3 + 1] += E.g * k; s[i3 + 2] += E.b * k;
        }
      }
    }
    if (sun && sun.on !== false) {
      const S0 = sunState(sun), d = S0.dir, run = Math.hypot(d[0], d[1]) || 1e-6, reach = 0.6 * M;
      if (o.wb) S0.rgb = wbRGB(S0.kelvin, o.wb).map((v) => v / 255);   // 3.271.0
      K.fill(0); Sh.fill(0); lit.fill(1);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const j = y * w + x, i3 = j * 3, nx = N[i3], ny = N[i3 + 1], nz = N[i3 + 2], pz = D[j] * zs;
        f[i3] += S0.sky[0] * S0.skyI * (0.5 + 0.5 * nz); f[i3 + 1] += S0.sky[1] * S0.skyI * (0.5 + 0.5 * nz); f[i3 + 2] += S0.sky[2] * S0.skyI * (0.5 + 0.5 * nz);
        const ndl = nx * d[0] + ny * d[1] + nz * d[2]; if (ndl <= 0 || !S0.I) continue;
        K[j] = S0.I * ndl * 1.25;
        if (shine) { const hz = d[2] + 1, hl = Math.hypot(d[0], d[1], hz) || 1; Sh[j] = Math.pow(Math.max(0, (nx * d[0] + ny * d[1] + nz * hz) / hl), 32) * S0.I * shine * 0.6; }
        if (o.shadows) {   // toward the sun across the picture: a low sun = long shadows
          let occ = 0;
          for (let k = 1; k <= STEPS && occ < 1; k++) { const t = k / STEPS * reach, qx = Math.round(x + d[0] / run * t), qy = Math.round(y + d[1] / run * t); if (qx < 0 || qy < 0 || qx >= w || qy >= h) break; const q = qy * w + qx, rz = pz + d[2] / run * t, over = D[q] * zs - rz; if (over > 0 && !(LO && rz < LO[q] * zs)) occ += clamp(over / eps, 0, 1) * 0.5; }
          lit[j] = 1 - clamp(occ, 0, 1);
        }
      }
      add(o.shadows ? blur(lit, w, h, Math.max(1, M * (0.004 + 0.04 * clamp(sun.soft == null ? 15 : +sun.soft, 0, 100) / 100))) : lit, S0.rgb[0], S0.rgb[1], S0.rgb[2]);
      if (FR && S0.I && d[2] < 0.35) { const k0 = S0.I * clamp(0.35 - d[2], 0, 1) * 0.45 * RIM; for (let j = 0, i3 = 0; j < n; j++, i3 += 3) { const ed = FR.edge[j]; if (!ed) continue; s[i3] += S0.rgb[0] * k0 * ed; s[i3 + 1] += S0.rgb[1] * k0 * ed; s[i3 + 2] += S0.rgb[2] * k0 * ed; } }   // 3.254.0: the sun behind a front layer = a rim
    }
    const BO = clamp(+o.bounce || 0, 0, 100) / 100;   // 3.271.0: BOUNCE - the light that lands bounces off what it lands on (in its colour) as a soft fill round it
    if ((BO > 0 || DF > 0) && o.albedo) {
      const TT = [0, 1, 2].map((c) => { const T = new Float32Array(n); for (let j = 0; j < n; j++) T[j] = Math.max(0, f[j * 3 + c] - base) * o.albedo[j * 4 + c] / 255; return T; });   // the light that landed, x the colour of what it landed on
      const FA = o.front && o.front.alpha;
      for (let c = 0; c < 3; c++) {
        if (BO > 0) { const B = blur(TT[c], w, h, Math.max(1, M * 0.05)); for (let j = 0; j < n; j++) f[j * 3 + c] += B[j] * BO * 1.5 * (FA ? 1 - 0.85 * FA[j] : 1); }   // a layer IN FRONT does not catch the bounce of the wall lit behind it
        if (DF > 0) {   // 3.272.0: DIFFUSION - the room's inter-reflection: what landed anywhere comes back from walls, floor and ceiling as a wide fill + an even one (more lights = a brighter room)
          let sum = 0; for (let j = 0; j < n; j++) sum += TT[c][j];
          const mean = sum / n, B2 = blur(TT[c], w, h, Math.max(1, M * 0.2));
          for (let j = 0; j < n; j++) { const x = (0.5 * B2[j] + 0.5 * mean) * DF * 6; f[j * 3 + c] += x / (1 + x / 1.5); }   // rolls off (a room's fill never whites it out)
        }
      }
    }
    const V = o.env;   // 3.253.0 (L3): an HDRI - light from all round (into f) + its reflection on what is glossy (into s)
    if (V && V.env && V.irr) {
      const k = clamp(+V.strength || 0, 0, 400) / 100 * Math.pow(2, clamp(+V.exposure || 0, -8, 8)), gl = clamp(+V.gloss || 0, 0, 100) / 100, rot = +V.rot || 0, mk = V.mask, c = [0, 0, 0], d = [0, 0, 0];
      const Rr = gl > 0 ? [new Float32Array(n), new Float32Array(n), new Float32Array(n)] : null;   // the reflection, softened before it is added
      if (k) for (let j = 0, i3 = 0; j < n; j++, i3 += 3) {
        const nx = N[i3], ny = N[i3 + 1], nz = N[i3 + 2]; d[0] = nx; d[1] = ny; d[2] = nz;
        sampleEq(V.irr, d, rot, c); f[i3] += c[0] * k; f[i3 + 1] += c[1] * k; f[i3 + 2] += c[2] * k;
        const m = gl * (mk ? mk[j] : 1); if (m <= 0) continue;
        d[0] = 2 * nz * nx; d[1] = 2 * nz * ny; d[2] = 2 * nz * nz - 1;   // the view (0,0,1) mirrored about the normal
        sampleEq(V.env, d, rot, c);
        const fr = (0.25 + 0.35 * Math.pow(1 - clamp(nz, 0, 1), 2)) * m * k * 0.45;   // a little more at grazing angles, as glass and paint do
        Rr[0][j] = Math.min(c[0], 3) * fr; Rr[1][j] = Math.min(c[1], 3) * fr; Rr[2][j] = Math.min(c[2], 3) * fr;
      }
      if (k && Rr) {   // a quick depth's normals are rough at edges: soften so glossy parts show the HDRI, not specks
        const rb = Math.max(1, M * 0.008), sm = Rr.map((a) => blur(a, w, h, rb));
        for (let j = 0, i3 = 0; j < n; j++, i3 += 3) { const m = mk ? mk[j] : 1; if (m <= 0) continue; s[i3] += sm[0][j]; s[i3 + 1] += sm[1][j]; s[i3 + 2] += sm[2][j]; }
      }
    }
    return { f, s };
  }
  /** the soft glow round each light that shows it (show "glow" - the default; "invisible" = none) -> [{x, y, r, rgb, a}] in 0..1 */
  function glow(lights, wb) {
    return (lights || []).filter((L) => !L.hidden && L.type !== "sun" && L.type !== "sign" && (L.show || "glow") !== "invisible").map((L) => ({ x: L.x, y: L.y, pu: L.pu == null ? null : L.pu, pv: L.pv == null ? null : L.pv, wg: L.wg || null, hang: hangs(L), kind: L.kind, x2: L.type === "line" ? (L.x2 == null ? L.x + (L.len || 0.18) : L.x2) : null, y2: L.type === "line" ? (L.y2 == null ? L.y : L.y2) : null, r: 0.012 + 0.018 * Math.min(1.5, lumensI(L.lumens)), rgb: wbRGB(L.kelvin, wb), a: clamp(0.35 + 0.25 * lumensI(L.lumens), 0, 0.95) }));
  }
  /** 3.252.0 (L2 - right-click ▸ Draw the fixture): simple shapes for a light's fixture, in picture pixels -> [{t: line | rect |
   *  ellipse | poly, pts | x y w h, fill, stroke, lw, emit (the lit part, in the light's colour)}]; s = the fixture's size */
  function fixtureShapes(L, W, H) {
    const M = Math.max(W, H), s = M * 0.028 * clamp(L.size == null ? 1 : +L.size, 0.2, 5), x = L.x * W, y = L.y * H, out = [], dark = "#2b2f36", mid = "#5a606b";
    const pole = (x0, y0) => out.push({ t: "line", pts: [[x0, y0], [x0, Math.min(H, y0 + (H - y0))]], stroke: dark, lw: s * 0.18 });
    switch (L.kind) {
      case "street": pole(x - s * 1.6, y); out.push({ t: "line", pts: [[x - s * 1.6, y], [x - s * 1.6, y - s * 0.4], [x - s * 0.4, y - s * 0.4]], stroke: dark, lw: s * 0.16 }, { t: "poly", pts: [[x - s * 0.7, y - s * 0.55], [x + s * 0.7, y - s * 0.55], [x + s * 0.45, y], [x - s * 0.45, y]], fill: mid }, { t: "rect", x: x - s * 0.4, y: y - s * 0.08, w: s * 0.8, h: s * 0.16, emit: true }); break;
      case "lamppost": pole(x, y + s * 0.6); out.push({ t: "poly", pts: [[x - s * 0.45, y - s * 0.7], [x + s * 0.45, y - s * 0.7], [x + s * 0.3, y + s * 0.6], [x - s * 0.3, y + s * 0.6]], fill: dark }, { t: "rect", x: x - s * 0.28, y: y - s * 0.45, w: s * 0.56, h: s * 0.9, emit: true }); break;
      case "stadium": pole(x, y + s); out.push({ t: "rect", x: x - s * 1.4, y: y - s * 0.9, w: s * 2.8, h: s * 1.8, fill: dark });
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) out.push({ t: "ellipse", x: x - s * 1.05 + c * s * 0.7, y: y - s * 0.45 + r * s * 0.9, w: s * 0.5, h: s * 0.5, emit: true }); break;
      case "hanging": out.push({ t: "line", pts: [[x, 0], [x, y - s * 0.5]], stroke: dark, lw: s * 0.06 }, { t: "poly", pts: [[x - s * 0.25, y - s * 0.5], [x + s * 0.25, y - s * 0.5], [x + s * 0.8, y + s * 0.2], [x - s * 0.8, y + s * 0.2]], fill: mid }, { t: "ellipse", x, y: y + s * 0.22, w: s * 1.1, h: s * 0.28, emit: true }); break;
      case "down": out.push({ t: "rect", x: x - s * 0.6, y: y - s * 0.2, w: s * 1.2, h: s * 0.3, fill: mid }, { t: "ellipse", x, y: y + s * 0.1, w: s * 0.9, h: s * 0.22, emit: true }); break;
      case "wall": out.push({ t: "rect", x: x - s * 0.3, y: y - s * 0.6, w: s * 0.6, h: s * 1.2, fill: dark }, { t: "poly", pts: [[x - s * 0.55, y - s * 0.2], [x + s * 0.55, y - s * 0.2], [x + s * 0.35, y + s * 0.35], [x - s * 0.35, y + s * 0.35]], fill: mid, emit: true }); break;
      case "tube": { const x2 = (L.x2 == null ? L.x + (L.len || 0.18) : L.x2) * W, y2 = (L.y2 == null ? L.y : L.y2) * H; out.push({ t: "line", pts: [[x, y], [x2, y2]], stroke: mid, lw: s * 0.55 }, { t: "line", pts: [[x, y], [x2, y2]], stroke: "emit", lw: s * 0.3, emit: true }); break; }
      default: out.push({ t: "rect", x: x - s * 0.18, y: y + s * 0.3, w: s * 0.36, h: s * 0.35, fill: mid }, { t: "ellipse", x, y, w: s * 0.8, h: s * 0.9, emit: true });
    }
    return out;
  }
  /** 3.252.0 (Tim: "allow light to ... edit it's position in 3d"): the move gizmo of a light at (cx, cy) - X right, Y down, Z (height:
   *  out of the picture, toward you) drawn down-left as 3D programs do; r = its arm length (screen px x px) -> {x: [..], y: [..], z: [..]} */
  function gizmo(cx, cy, r) { return { x: [cx + r, cy], y: [cx, cy - r], z: [cx - r * 0.72, cy + r * 0.72] }; }
  /* ---------------- 3.253.0 (L3): HDRI environments - light from all round, and a reflection on what is shiny ----------------
   * An environment is an equirectangular picture {w, h, rgb (linear floats)}: u across = all the way round, v down = up..down.
   * Directions use the picture's axes: x right, y down, z toward the viewer - so the middle of the HDRI is what the camera
   * looks into (-z) and its left / right edges are behind the camera (+z), which is what lights the faces we see. */
  /** Radiance .hdr (RGBE) -> {w, h, rgb}; flat and new-style run-length scanlines; only the usual "-Y h +X w" layout */
  function parseHDR(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let p = 0, line = "";
    const readLine = () => { let s = ""; while (p < b.length && b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
    line = readLine(); if (!/^#\?(RADIANCE|RGBE)/.test(line)) throw new Error("not a Radiance .hdr file");
    for (;;) { if (p >= b.length) throw new Error("the .hdr header has no end"); line = readLine(); if (line === "") break; if (/^FORMAT=/.test(line) && !/32-bit_rle_rgbe/.test(line)) throw new Error("only RGBE .hdr files"); }
    const m = /^-Y (\d+) \+X (\d+)/.exec(readLine()); if (!m) throw new Error("only top-down .hdr files (-Y h +X w)");
    const h = +m[1], w = +m[2], rgb = new Float32Array(w * h * 3), row = new Uint8Array(w * 4);
    for (let y = 0; y < h; y++) {
      if (w >= 8 && w < 32768 && b[p] === 2 && b[p + 1] === 2 && ((b[p + 2] << 8) | b[p + 3]) === w) {
        p += 4;
        for (let c = 0; c < 4; c++) for (let x = 0; x < w;) {
          let n = b[p++];
          if (n > 128) { n -= 128; const v = b[p++]; while (n-- > 0 && x < w) row[(x++) * 4 + c] = v; }
          else while (n-- > 0 && x < w) row[(x++) * 4 + c] = b[p++];
        }
      } else { for (let x = 0; x < w * 4; x++) row[x] = b[p++]; }
      if (p > b.length) throw new Error("the .hdr file is cut short");
      for (let x = 0; x < w; x++) {
        const e = row[x * 4 + 3], o = (y * w + x) * 3; if (!e) continue;
        const k = Math.pow(2, e - 136); rgb[o] = row[x * 4] * k; rgb[o + 1] = row[x * 4 + 1] * k; rgb[o + 2] = row[x * 4 + 2] * k;
      }
    }
    return { w, h, rgb };
  }
  /** an ordinary picture (rgba, sRGB) used as an environment -> {w, h, rgb} linear */
  function envFromPixels(px, w, h) {
    const rgb = new Float32Array(w * h * 3);
    for (let j = 0; j < w * h; j++) for (let k = 0; k < 3; k++) rgb[j * 3 + k] = Math.pow(px[j * 4 + k] / 255, 2.2);
    return { w, h, rgb };
  }
  /** box-average down to W x H (the lighting needs only the broad shape of the room / sky) */
  function shrinkEnv(E, W, H) {
    const rgb = new Float32Array(W * H * 3), cnt = new Float32Array(W * H);
    for (let y = 0; y < E.h; y++) { const Y = Math.min(H - 1, Math.floor(y * H / E.h)); for (let x = 0; x < E.w; x++) { const X = Math.min(W - 1, Math.floor(x * W / E.w)), j = Y * W + X, i = (y * E.w + x) * 3; rgb[j * 3] += E.rgb[i]; rgb[j * 3 + 1] += E.rgb[i + 1]; rgb[j * 3 + 2] += E.rgb[i + 2]; cnt[j]++; } }
    for (let j = 0; j < W * H; j++) if (cnt[j]) for (let k = 0; k < 3; k++) rgb[j * 3 + k] /= cnt[j];
    return { w: W, h: H, rgb };
  }
  /** the direction of texel centre (u, v) in 0..1 */
  function envDir(u, v) { const th = v * Math.PI, ph = (u - 0.5) * 2 * Math.PI, s = Math.sin(th); return [s * Math.sin(ph), -Math.cos(th), -s * Math.cos(ph)]; }
  /** HDR files come at any brightness: scale so the average (over the sphere) is `target` - Exposure then goes from there */
  function normEnv(E, target) {
    let sum = 0, wsum = 0;
    for (let y = 0; y < E.h; y++) { const s = Math.sin((y + 0.5) / E.h * Math.PI); for (let x = 0; x < E.w; x++) { const i = (y * E.w + x) * 3; sum += (0.2126 * E.rgb[i] + 0.7152 * E.rgb[i + 1] + 0.0722 * E.rgb[i + 2]) * s; wsum += s; } }
    const avg = wsum ? sum / wsum : 0, k = avg > 1e-9 ? (target == null ? 0.5 : target) / avg : 1, rgb = new Float32Array(E.rgb.length);
    for (let i = 0; i < rgb.length; i++) rgb[i] = E.rgb[i] * k;
    return { w: E.w, h: E.h, rgb };
  }
  /** what a matte surface facing each way receives: the cosine-weighted sum over the sphere / pi (a uniform env of 1 gives 1) */
  function irradiance(E, W, H) {
    W = W || 32; H = H || 16;
    const n = E.w * E.h, dir = new Float32Array(n * 3), L = new Float32Array(n * 3), out = new Float32Array(W * H * 3);
    for (let y = 0; y < E.h; y++) for (let x = 0; x < E.w; x++) {
      const j = y * E.w + x, d = envDir((x + 0.5) / E.w, (y + 0.5) / E.h), dw = (2 * Math.PI / E.w) * (Math.PI / E.h) * Math.sin((y + 0.5) / E.h * Math.PI) / Math.PI;
      dir[j * 3] = d[0]; dir[j * 3 + 1] = d[1]; dir[j * 3 + 2] = d[2]; for (let k = 0; k < 3; k++) L[j * 3 + k] = E.rgb[j * 3 + k] * dw;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nn = envDir((x + 0.5) / W, (y + 0.5) / H), o = (y * W + x) * 3;
      let r = 0, g = 0, bb = 0;
      for (let j = 0; j < n; j++) { const c = nn[0] * dir[j * 3] + nn[1] * dir[j * 3 + 1] + nn[2] * dir[j * 3 + 2]; if (c <= 0) continue; r += L[j * 3] * c; g += L[j * 3 + 1] * c; bb += L[j * 3 + 2] * c; }
      out[o] = r; out[o + 1] = g; out[o + 2] = bb;
    }
    return { w: W, h: H, rgb: out };
  }
  /** look a direction up in an env (bilinear, wrapping round); rot = turn the HDRI (degrees) */
  function sampleEq(E, d, rot, out) {
    out = out || [0, 0, 0];
    let u = 0.5 + Math.atan2(d[0], -d[2]) / (2 * Math.PI) + (rot || 0) / 360; u -= Math.floor(u);
    const v = Math.acos(clamp(-d[1], -1, 1)) / Math.PI, fx = u * E.w - 0.5, fy = clamp(v * E.h - 0.5, 0, E.h - 1);
    const x0 = Math.floor(fx), tx = fx - x0, xa = ((x0 % E.w) + E.w) % E.w, xb = (xa + 1) % E.w, y0 = Math.floor(fy), y1 = Math.min(E.h - 1, y0 + 1), ty = fy - y0;
    for (let k = 0; k < 3; k++) out[k] = (E.rgb[(y0 * E.w + xa) * 3 + k] * (1 - tx) + E.rgb[(y0 * E.w + xb) * 3 + k] * tx) * (1 - ty) + (E.rgb[(y1 * E.w + xa) * 3 + k] * (1 - tx) + E.rgb[(y1 * E.w + xb) * 3 + k] * tx) * ty;
    return out;
  }
  /** built-in environments, so there is something to try without a file */
  const ENVS = { studio: "💡 Studio (two softboxes)", sunset: "🌇 Sunset", overcast: "☁ Overcast sky", night: "🌃 Night street" };
  function envPreset(name, W, H) {
    W = W || 64; H = H || 32; const rgb = new Float32Array(W * H * 3);
    const put = (x, y, r, g, b) => { const o = (y * W + x) * 3; rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W, v = (y + 0.5) / H, up = 1 - 2 * v;   // up: 1 overhead .. -1 under
      const near = (cu, cv, ru, rv) => { let du = Math.abs(u - cu); du = Math.min(du, 1 - du); return du < ru && Math.abs(v - cv) < rv; };
      if (name === "studio") { const box = near(0.13, 0.33, 0.07, 0.12) || near(0.87, 0.33, 0.07, 0.12), top = v < 0.12; put(x, y, ...(box ? [9, 9, 8.6] : top ? [2.2, 2.2, 2.2] : up < 0 ? [0.06, 0.06, 0.06] : [0.12, 0.12, 0.13])); }
      else if (name === "sunset") { if (near(0.32, 0.47, 0.025, 0.03)) put(x, y, 60, 30, 9); else if (up >= 0) { const t = Math.pow(1 - up, 3); put(x, y, 0.25 + 1.6 * t, 0.35 + 0.7 * t, 0.8 - 0.5 * t); } else put(x, y, 0.12, 0.08, 0.06); }
      else if (name === "overcast") { if (up >= 0) put(x, y, 0.75 + 0.35 * up, 0.78 + 0.35 * up, 0.85 + 0.35 * up); else put(x, y, 0.22, 0.22, 0.2); }
      else { const lamp = [0.1, 0.35, 0.6, 0.85].some((cu) => near(cu, 0.4, 0.015, 0.03)); if (lamp) put(x, y, 30, 18, 6); else if (up >= 0) put(x, y, 0.02, 0.03, 0.07); else put(x, y, 0.05, 0.04, 0.035); }
    }
    return { w: W, h: H, rgb };
  }
  /** the gloss mask (0..255, any size) on the light grid -> Float32 0..1 */
  function maskGrid(M, gw, gh) {
    const out = new Float32Array(gw * gh);
    for (let y = 0; y < gh; y++) { const Y = Math.min(M.h - 1, Math.floor((y + 0.5) * M.h / gh)); for (let x = 0; x < gw; x++) out[y * gw + x] = M.data[Y * M.w + Math.min(M.w - 1, Math.floor((x + 0.5) * M.w / gw))] / 255; }
    return out;
  }
  /** a selection (Uint8 0..255, w x h) shrunk to at most `max` a side, to keep with the layer */
  function maskFromSel(sel, w, h, max) {
    const k = Math.min(1, (max || 256) / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), data = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {   // the average over the cell, so a soft edge stays soft
      const x0 = Math.floor(x * w / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / W)), y0 = Math.floor(y * h / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / H));
      let s = 0, c = 0; for (let yy = y0; yy < y1; yy += Math.max(1, (y1 - y0) >> 2)) for (let xx = x0; xx < x1; xx += Math.max(1, (x1 - x0) >> 2)) { s += sel[yy * w + xx]; c++; }
      data[y * W + x] = c ? Math.round(s / c) : 0;
    }
    return { w: W, h: H, data };
  }
  const b64 = { to: (u8) => (typeof Buffer !== "undefined" ? Buffer.from(u8).toString("base64") : root.btoa(Array.from(u8, (c) => String.fromCharCode(c)).join(""))), from: (s) => (typeof Buffer !== "undefined" ? new Uint8Array(Buffer.from(s, "base64")) : Uint8Array.from(root.atob(s), (c) => c.charCodeAt(0))) };
  const packMaskB64 = (u8) => b64.to(u8), unpackMaskB64 = (s) => b64.from(s);
  /** what a 💡 Lighting layer keeps of its HDRI (small: 64 x 32 floats + the mask), and back */
  function packEnv(V) {
    if (!V || !V.env) return null;
    return { name: V.name, rot: V.rot, exposure: V.exposure, strength: V.strength, gloss: V.gloss, from: V.from, w: V.env.w, h: V.env.h, rgb: Array.from(V.env.rgb, (v) => Math.round(v * 1000) / 1000), mask: V.mask ? { w: V.mask.w, h: V.mask.h, b64: b64.to(V.mask.data) } : null };
  }
  function unpackEnv(P) {
    if (!P || !P.rgb) return null;
    const env = { w: P.w, h: P.h, rgb: Float32Array.from(P.rgb) };
    return { name: P.name, rot: +P.rot || 0, exposure: +P.exposure || 0, strength: P.strength == null ? 60 : +P.strength, gloss: P.gloss == null ? 30 : +P.gloss, from: P.from || "all", env, irr: irradiance(env), mask: P.mask ? { w: P.mask.w, h: P.mask.h, data: b64.from(P.mask.b64) } : null };
  }
  /** a ready-to-light env from any source picture: shrink, even out the brightness, work out the irradiance */
  function makeEnv(src, name, keep) {
    const env = normEnv(shrinkEnv(src, 64, 32), 0.5);
    return Object.assign({ rot: 0, exposure: 0, strength: 60, gloss: 30, from: "all", mask: null }, keep || {}, { name, env, irr: irradiance(env) });
  }
  /* ---------------- 3.271.0: the 📐 LIGHT PLANE (Tim: "something like a viewpoint grid for lights so they can be moved further
   * away but stay on the plane (like a ceiling) . downlights should appear flat") ----------------
   * plane = {pts: [[x, y] x 4] in 0..1 of the picture - near-left, near-right, far-right, far-left (u across, v away), show}.
   * A light on it keeps (pu, pv); its place on the picture, its size (k = how big things are there / at the middle of the near edge),
   * its reach / height (x k) and its flat glow (the plane's local axes) all come from them. u / v may go past 0..1 (further away). */
  const PLANE0 = [[0.02, 0.03], [0.98, 0.03], [0.68, 0.3], [0.32, 0.3]];
  const UNITQ = [[0, 0], [1, 0], [1, 1], [0, 1]];
  function planeOf(plane) {
    if (!plane || !Array.isArray(plane.pts) || plane.pts.length !== 4) return null;
    const m = MS(), Hm = m && m.homography(UNITQ, plane.pts); if (!Hm) return null;
    const Hi = m.invertH(Hm); if (!Hi) return null;
    const pl = { Hm, Hi, pts: plane.pts, sg: Math.sign(Hm[6] * 0.5 + Hm[7] * 0.5 + Hm[8]) || 1, ref: [0.5, 0] };
    // 3.272.0: the size reference = where the plane meets the picture's top (a ceiling) or bottom (a floor) middle - the nearest of it
    // you SEE - not its near edge, which may be dragged far off the picture
    let best = 0; for (const y of [0.02, 0.98]) { const uv = toPlane(pl, 0.5, y); if (uv) { const s0 = planeJ(pl, uv[0], uv[1]).s; if (s0 > best) { best = s0; pl.ref = uv; } } }
    const J0 = planeJ(pl, pl.ref[0], pl.ref[1]); pl.s0 = J0.s; pl.a0 = Math.hypot(J0.ju[0], J0.ju[1]); return pl;
  }
  /** the plane at (u, v): {x, y} on the picture (0..1), ju / jv = how far x, y move per unit of u / v (in W / H units when given),
   *  s = the local size (sqrt |det|), k = s / s0 (1 where it meets the picture's top / bottom middle, smaller further away) */
  function planeJ(pl, u, v, W, H) {
    const A = MS().applyH, e = 1e-3, p = A(pl.Hm, u, v), a = A(pl.Hm, u + e, v), b = A(pl.Hm, u, v + e), sx = W || 1, sy = H || 1;
    const ju = [(a[0] - p[0]) / e * sx, (a[1] - p[1]) / e * sy], jv = [(b[0] - p[0]) / e * sx, (b[1] - p[1]) / e * sy], s = Math.sqrt(Math.abs(ju[0] * jv[1] - ju[1] * jv[0]));
    const a0 = pl.a0 ? pl.a0 * sx : 0;   // 3.272.0: k from the ACROSS scale (it shrinks as 1 / distance, as a light's reach and drop do; the area scale shrinks faster on a ceiling)
    return { x: p[0], y: p[1], ju, jv, s, k: a0 ? Math.hypot(ju[0], ju[1] * sy / sx) / a0 : 1 };
  }
  /** a point on the picture (0..1) -> [u, v] on the plane, or null past its horizon (the far side of where it vanishes) */
  function toPlane(pl, x, y) {
    const m = MS(), uv = m.applyH(pl.Hi, x, y), w = pl.Hm[6] * uv[0] + pl.Hm[7] * uv[1] + pl.Hm[8];
    if (!Number.isFinite(uv[0]) || !Number.isFinite(uv[1]) || Math.sign(w) !== pl.sg || uv[1] < -3 || uv[1] > 12 || Math.abs(uv[0]) > 12) return null;
    return uv;
  }
  /** the lights as the maths uses them: one on the plane gets its place from (pu, pv) and its reach / height scaled by k */
  /** 3.280.0 (B2): a light hanging OFF its face (a pendant below the ceiling, a lamp above the floor) - drawn round, not flat on it */
  const hangs = (L) => !!(L && L.on && +L.on.off > (L.on.face === "ceiling" || L.on.face === "floor" ? 0.05 : 0.2));
  function planeLights(lights, plane) {
    const pl = planeOf(plane);
    return (lights || []).map((q) => {
      if (!pl || q.pu == null || q.pv == null) return q;
      const J = planeJ(pl, q.pu, q.pv), k = clamp(J.k * (q.on && q.zk ? +q.zk : 1), 0.05, 4);   // 3.280.0: a light on the 📦 box keeps its own place (its offset), nearer = bigger
      return Object.assign({}, q, { x: q.on ? q.x : J.x, y: q.on ? q.y : J.y, reach: (q.reach == null ? 70 : +q.reach) * k, height: (q.height == null ? 35 : +q.height) * k, soft: (q.soft == null ? 20 : +q.soft) * k, pk: k });
    });
  }
  /** where the plane's own surface is on a w x h grid (1 = the ceiling itself, fading out just past its far edge): a light set INTO
   *  it does not light it (a downlight throws its light down - its glow on the ceiling is drawn flat instead) */
  function planeMask(plane, w, h) {
    const pl = planeOf(plane), out = new Float32Array(w * h); if (!pl) return out;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const uv = toPlane(pl, (x + 0.5) / w, (y + 0.5) / h); if (uv) out[y * w + x] = 1 - smooth(1, 1.06, uv[1]); }
    return out;
  }
  /** 3.272.0: the plane's horizon (where it vanishes = eye level for a level ceiling) at x (0..1) -> y (0..1); no plane = the middle */
  function horizonY(pl, x) {
    if (!pl) return 0.5;
    const H = pl.Hm, vu = [H[0], H[3], H[6]], vv = [H[1], H[4], H[7]], l = [vu[1] * vv[2] - vu[2] * vv[1], vu[2] * vv[0] - vu[0] * vv[2], vu[0] * vv[1] - vu[1] * vv[0]];
    if (Math.abs(l[1]) < 1e-9) return 0.5;
    return -(l[0] * x + l[2]) / l[1];
  }
  /** a light at (x, y) mirrored in a glossy FLOOR (parallel to its ceiling): same x, as far below eye level as eye-level-to-it x r,
   *  r = (1 + e) / (1 - e), e = the eye height / the room height (0..0.95) -> {y, r} or null (it is below eye level: no floor mirror) */
  function mirrorY(pl, x, y, eye) {
    const yh = horizonY(pl, x), e = clamp(eye == null ? 0.55 : +eye, 0, 0.95), r = (1 + e) / (1 - e);
    if (!(y < yh)) return null;
    return { y: yh + (yh - y) * r, r, yh };
  }
  /* ---------------- 3.273.0: 🧱 SURFACES (S1 of claude/PROPOSAL-LIGHT-SURFACES.md - Tim: "grids so user can select floors, walls,
   * windows and furniture, maybe using sam3 we can do it automatically") ----------------
   * params.surfaces = [{kind, mask: {w, h, b64} (0..255, <= 512 a side), gloss 0..100}]; ✨ Find surfaces asks SAM 3 for each kind's
   * words. S1 uses them for the REFLECTIONS: a glossy floor mirrors the lights only where it IS floor (not on a rug or a sofa),
   * dark windows mirror the room faintly (Tim: "yes, reflect the room"). */
  const SURF_KINDS = {
    floor: { label: "🟫 Floor", words: "floor", gloss: 70 },
    rug: { label: "🧶 Rug", words: "rug, carpet", gloss: 0 },   // 3.277.0 (S3): its own kind - flat on the floor (never a light blocker)
    wall: { label: "⬜ Wall", words: "wall", gloss: 10 },
    ceiling: { label: "⬛ Ceiling", words: "ceiling", gloss: 5 },
    window: { label: "🪟 Window", words: "window, glass door", gloss: 85 },
    furniture: { label: "🛋 Furniture", words: "sofa, chair, table, cabinet", gloss: 0 },
    object: { label: "🌳 Objects", words: "car, tree, person, bench, fence", gloss: 0 },   // 3.278.0 (L6): outdoors - what stands in the sun's way
  };
  /** the gloss of the surfaces of the given kinds on a w x h grid (0..1: where they are x their gloss) - or null when there are none */
  function glossMap(surfaces, w, h, kinds) {
    const order = Object.keys(SURF_KINDS), list = (surfaces || []).filter((q) => q && q.mask && q.mask.b64 && (!kinds || kinds.includes(q.kind))).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)); if (!list.length) return null;
    const out = new Float32Array(w * h);   // in the kinds' order, each OVER the ones before: a rug (furniture) lies on the floor - its gloss wins there
    for (const q of list) { const m = maskGrid({ w: q.mask.w, h: q.mask.h, data: b64.from(q.mask.b64) }, w, h), g = clamp(q.gloss == null ? (SURF_KINDS[q.kind] || {}).gloss || 0 : +q.gloss, 0, 100) / 100; for (let j = 0; j < out.length; j++) out[j] = out[j] * (1 - m[j]) + m[j] * g; }
    return out;
  }
  /** where a light shows in the dark glass of a window on the far wall: mirrored behind the glass = further away, so toward the far
   *  vanishing point (the plane's away direction; none = the middle at eye level) and smaller -> {x, y, s} (0..1) */
  function windowGhost(pl, x, y) {
    let vx = 0.5, vy = horizonY(pl, 0.5);
    if (pl) { const H = pl.Hm, w = H[7]; if (Math.abs(w) > 1e-9) { vx = H[1] / w; vy = H[4] / w; } }
    const s = 0.45; return { x: vx + (x - vx) * s, y: vy + (y - vy) * s, s };
  }
  /** grid lines of the plane (n x n cells, plus `ext` cells past the far edge) -> [[[x, y], [x, y]]] in 0..1 */
  function planeGrid(pl, n, ext) {
    const A = MS().applyH, out = [], N = n || 8, X = ext == null ? 2 : ext, vMax = 1 + X / N;
    for (let i = 0; i <= N; i++) { const u = i / N; out.push([A(pl.Hm, u, 0), A(pl.Hm, u, vMax)]); }
    for (let j = 0; j <= N + X; j++) { const v = j / N; out.push([A(pl.Hm, 0, v), A(pl.Hm, 1, v)]); }
    return out;
  }
  /** 3.271.0: a spot's cone drawn at its target: {cx, cy (the target), r (outer radius), ri (where it is at full strength), a, b (the
   *  two sides from the light)} in picture px - the ellipse is flattened (a floor seen at an angle) */
  function coneShape(L, W, H) {
    const x = L.x * W, y = L.y * H, tx = (L.tx == null ? L.x : L.tx) * W, ty = (L.ty == null ? L.y + 0.2 : L.ty) * H, d = Math.hypot(tx - x, ty - y) || 1;
    const half = clamp(+L.cone || 60, 5, 179) / 2 * Math.PI / 180, r = Math.min(d * Math.tan(Math.min(half, 1.45)), Math.max(W, H)), ri = Math.min(d * Math.tan(Math.min(half * 0.7, 1.45)), Math.max(W, H));
    return { x, y, cx: tx, cy: ty, r, ri, flat: 0.42, a: [tx - r, ty], b: [tx + r, ty] };
  }
  /* ---------------- 3.270.0 (L5 of claude/PROPOSAL-LIGHTS-TOOL.md): 🪧 a sign's backlight ----------------
   * Tim: "backlight for a sign". A sign light belongs to a LAYER (L.layer = its id) - it follows the layer wherever it moves. */
  const SIGN_MODES = { halo: "Halo (lit wall behind it)", lightbox: "Lightbox (the face glows)", neon: "Edge-lit / neon (the outline glows)" };
  /** a sign light's colour 0..255: its own colour (L.color, "#rrggbb") when it has one, else its Kelvin */
  const signRGB = (L) => { const m = /^#?([0-9a-f]{6})$/i.exec(String((L && L.color) || "")); if (!m) return kelvinRGB(L && L.kelvin); const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** the sign's light on the light grid. A = its layer's alpha (0..1, w x h), N = the scene's normals (or null = a flat wall),
   *  L = the sign light -> {wall (light falling on the wall round it), edge (the outline band, inside the shape), bloom (the glow past
   *  its edge)}, each Float32 w x h. Halo: the letters' backs light the wall - more where more of the sign is near, and the light
   *  comes FROM the letters (across the wall) and from the stand-off (out of the wall), so a rough wall (its normals) catches it the
   *  way a real one does; a bigger stand-off = a wider, softer halo. */
  function signMaps(A, w, h, N, L) {
    const n = w * h, mode = SIGN_MODES[L && L.mode] ? L.mode : "halo", bx = signBox(A, w, h);
    const M = bx ? Math.max(2, Math.min((bx.x1 - bx.x0) * w, (bx.y1 - bx.y0) * h)) : 2;   // sizes follow the sign (a line of text: its height), not the picture
    const sp = clamp(L.spread == null ? 40 : +L.spread, 0, 100) / 100, so = clamp(L.standoff == null ? 30 : +L.standoff, 0, 100) / 100, tb = clamp(L.tube == null ? 30 : +L.tube, 0, 100) / 100;
    const wall = new Float32Array(n), edge = new Float32Array(n), bloom = new Float32Array(n);
    const peak1 = (F) => { let m = 0; for (let j = 0; j < n; j++) if (F[j] > m) m = F[j]; if (m > 1e-6) for (let j = 0; j < n; j++) F[j] /= m; return F; };
    if (mode === "halo") {
      // 3.286.0: two scales - a bright rim hugging the outline (the LEDs a few cm off the wall) + a soft spill past it (the spread); one
      // wide blur alone filled the gaps between letters with a blotchy wash
      const B1 = blur(A, w, h, Math.max(1, M * (0.025 + 0.12 * so))), B2 = blur(A, w, h, Math.max(1, M * (0.1 + 0.3 * so + 0.35 * sp))), Hb = new Float32Array(n), zc = 0.25 + 1.2 * so;
      for (let j = 0; j < n; j++) Hb[j] = Math.min(1, B1[j] * 1.1 + B2[j] * 0.75);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const j = y * w + x, v = Hb[j]; if (v <= 1e-4) continue;
        const gx = Hb[y * w + Math.min(w - 1, x + 1)] - Hb[y * w + Math.max(0, x - 1)], gy = Hb[Math.min(h - 1, y + 1) * w + x] - Hb[Math.max(0, y - 1) * w + x], gl = Math.hypot(gx, gy);
        const dx = gl > 1e-6 ? gx / gl : 0, dy = gl > 1e-6 ? gy / gl : 0, ll = Math.hypot(dx, dy, zc), flat = zc / ll;
        let rel = 1;
        if (N) { const i3 = j * 3, sh = (N[i3] * dx + N[i3 + 1] * dy + N[i3 + 2] * zc) / ll; rel = clamp(sh / flat, 0, 2.5); }
        wall[j] = Math.min(1.6, v * 2.2) * (0.25 + 0.75 * rel);
      }
    } else if (mode === "lightbox") {
      const B = blur(A, w, h, Math.max(1, M * (0.04 + 0.4 * sp)));
      for (let j = 0; j < n; j++) { bloom[j] = clamp(B[j] * 2, 0, 1) * (1 - A[j]); wall[j] = bloom[j] * 0.6; }
    } else {
      const Bf = blur(A, w, h, Math.max(1, M * (0.02 + 0.1 * tb)));
      for (let j = 0; j < n; j++) edge[j] = A[j] > 0.05 ? clamp(A[j] * (1 - Bf[j]) * 3, 0, 1) : 0;
      const G = peak1(blur(edge, w, h, Math.max(1, M * (0.06 + 0.6 * sp))));
      for (let j = 0; j < n; j++) { bloom[j] = G[j] * 0.9 * (1 - A[j]); wall[j] = bloom[j] * 0.7; }
    }
    return { mode, wall, edge, bloom };
  }
  /** the sign's light on the full-size picture: px (rgba, W x H, changed in place), a (the sign's alpha 0..255, one a pixel - or
   *  its rgba: step 4), maps from signMaps on a gw x gh grid, rgb 0..255, k = strength (lumensI x 0.6). The maps are soft, the
   *  sign's own edge is sharp: everything on the wall is x (1 - a), everything on the face x a, at full size. */
  /** 3.296.0 (Tim: "allow backlight sign light to be moved"): the sign's light moved off its centre by (ox, oy) (shares of the picture)
   *  - its glow on the wall (the halo, the spill, the bloom) spills further toward it, still from the letters; a neon's tube stays */
  function signShift(maps, gw, gh, ox, oy) {
    const dx = Math.round((+ox || 0) * gw), dy = Math.round((+oy || 0) * gh); if (!dx && !dy) return maps;
    // smeared from the letters toward the light (a step a grid cell, fading the further they reach) - a straight shift left a detached ghost of the letters
    const sh = (F) => {
      const O = Float32Array.from(F);
      const NK = Math.max(8, Math.min(96, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)))));   // a step a cell - fewer left stripes
      for (let k = 1; k <= NK; k++) {
        const t = k / NK, ox2 = Math.round(dx * t), oy2 = Math.round(dy * t), w = 1 - 0.55 * t;
        for (let y = 0; y < gh; y++) { const sy = y - oy2; if (sy < 0 || sy >= gh) continue; for (let x = 0; x < gw; x++) { const sx = x - ox2; if (sx < 0 || sx >= gw) continue; const v = F[sy * gw + sx] * w, j = y * gw + x; if (v > O[j]) O[j] = v; } }
      }
      return O;
    };
    return Object.assign({}, maps, { wall: sh(maps.wall), bloom: sh(maps.bloom) });
  }
  function signApply(px, W, H, a, step, maps, gw, gh, rgb, k) {
    const { mode, wall, edge, bloom } = maps, cr = rgb[0], cg = rgb[1], cb = rgb[2], st = step || 1;
    for (let y = 0; y < H; y++) {
      const fy = clamp((y + 0.5) * gh / H - 0.5, 0, gh - 1), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = clamp((x + 0.5) * gw / W - 0.5, 0, gw - 1), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
        const i00 = y0 * gw + x0, i01 = y0 * gw + x1, i10 = y1 * gw + x0, i11 = y1 * gw + x1;
        const up = (F) => (F[i00] * (1 - tx) + F[i01] * tx) * (1 - ty) + (F[i10] * (1 - tx) + F[i11] * tx) * ty;
        const j = y * W + x, o = j * 4, al = a[j * st + (st === 4 ? 3 : 0)] / 255, out = 1 - al;
        let r = px[o], g = px[o + 1], b = px[o + 2];
        const wl = up(wall) * k * out;
        if (mode === "halo") { const f = 1 - 0.6 * al; r = r * f; g = g * f; b = b * f; }   // the letters' faces: backlit = in their own shadow
        else if (mode === "lightbox" && al > 0) { const f = 1 + 0.5 * k; r = r * (1 - al) + al * (r * f + cr * 0.25 * k); g = g * (1 - al) + al * (g * f + cg * 0.25 * k); b = b * (1 - al) + al * (b * f + cb * 0.25 * k); }
        else if (mode === "neon" && al > 0) { const e = up(edge) * al * k; r += cr * e * 1.1 + 255 * e * 0.35; g += cg * e * 1.1 + 255 * e * 0.35; b += cb * e * 1.1 + 255 * e * 0.35; }
        if (wl > 0) { r += r * wl * cr / 255 * 0.8 + cr * wl * 0.15; g += g * wl * cg / 255 * 0.8 + cg * wl * 0.15; b += b * wl * cb / 255 * 0.8 + cb * wl * 0.15; }   // the wall's own colour x the light's, + a little glow in the air
        if (mode !== "halo") { const bl = up(bloom) * k * out; if (bl > 0) { r += cr * bl * 0.55; g += cg * bl * 0.55; b += cb * bl * 0.55; } }
        px[o] = r > 255 ? 255 : r; px[o + 1] = g > 255 ? 255 : g; px[o + 2] = b > 255 ? 255 : b;
      }
    }
    return px;
  }
  /** the sign's box on the grid (alpha > 0.1) in 0..1 of the picture -> {cx, cy, x0, y0, x1, y1} or null (an empty layer) */
  function signBox(A, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A[y * w + x] > 0.1) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    return { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h, cx: (x0 + x1 + 1) / 2 / w, cy: (y0 + y1 + 1) / 2 / h };
  }
  /** 3.254.0 / 3.255.0: the scene with layers in FRONT -> {D (the combined height field), Dbase (the scene alone, where lights
   *  stand), front {low, edge, alpha}}. Dbg = the scene's depth 0..1; layers = [{fa (alpha 0..1), Df (its own shape 0..1), z (its
   *  distance 0..100, 50 = 0.3 x the picture's size in front)}] bottom to top - each a card standing off the scene, 0.05 thick (a
   *  light lower than a card and under it is BEHIND it); ro = {width, feather} of the rim band (0..100: 30 / 0 = the 3.254 look) */
  function frontScene(Dbg, layers, w, h, shape, ro) {
    const n = w * h, M = Math.max(w, h), zs = Math.max(0.01 * M, (clamp(+shape, 0, 100) / 100) * 0.35 * M), o = ro || {};
    const width = clamp(o.width == null ? 30 : +o.width, 0, 100), feather = clamp(+o.feather || 0, 0, 100), rr = Math.max(0.5, M * 0.006 * Math.pow(width / 30, 1.5));   // 30 = the 3.254 look, 100 = 6 x as wide
    const Dc = new Float32Array(n), Db = new Float32Array(n), low = new Float32Array(n), edge = new Float32Array(n), all = new Float32Array(n);
    for (let j = 0; j < n; j++) { Db[j] = Dbg[j] * 0.7; Dc[j] = Db[j]; low[j] = Db[j]; }
    for (const Lf of layers || []) {
      const fa = Lf.fa, Df = Lf.Df, card = M * (0.05 + 0.5 * clamp(Lf.z == null ? 50 : +Lf.z, 0, 100) / 100), fb = R().blurF(Float32Array.from(fa), w, h, rr);
      for (let j = 0; j < n; j++) {
        const a = fa[j]; if (!a) continue;
        Dc[j] = Dc[j] * (1 - a) + ((card + 0.06 * M * (Df ? Df[j] : 0)) / zs) * a; if (a > 0.5) low[j] = (card - 0.05 * M) / zs;
        edge[j] = edge[j] * (1 - a) + (a > 0.05 ? clamp(a * (1 - fb[j]) * 3, 0, 1) : 0); all[j] = all[j] + a - all[j] * a;
      }
    }
    if (feather > 0) {   // Feather: the band blurred (kept inside the layers), its peak kept
      let m0 = 0; for (let j = 0; j < n; j++) m0 = Math.max(m0, edge[j]);
      const sm = R().blurF(edge, w, h, Math.max(0.5, M * 0.025 * feather / 100)); let m1 = 0; for (let j = 0; j < n; j++) { sm[j] *= all[j]; m1 = Math.max(m1, sm[j]); }
      const k = m1 > 1e-6 ? m0 / m1 : 1; for (let j = 0; j < n; j++) edge[j] = Math.min(1, sm[j] * k);
    }
    return { D: Dc, Dbase: Db, front: { low, edge, alpha: all } };
  }
  const pure = { hangs, SURF_KINDS, glossMap, windowGhost, horizonY, mirrorY, wbRGB, PLANE0, planeOf, planeJ, toPlane, planeLights, planeMask, planeGrid, coneShape, SIGN_MODES, signRGB, signMaps, signApply, signShift, signBox, frontScene, kelvinRGB, lumensI, PRESETS, TOOLS, sunState, emitters, lightMap2, glow, fixtureShapes, gizmo, parseHDR, envFromPixels, shrinkEnv, envDir, normEnv, irradiance, sampleEq, ENVS, envPreset, maskGrid, maskFromSel, packEnv, unpackEnv, makeEnv };

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, D = root.PCDoc, RL = R();
    if (!RL || !E.tools || !E.overlayHooks) return;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.lights." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.lights." + k, JSON.stringify(v)); } catch (e) { /* fine */ } } };
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    const isLT = (t) => /^light_/.test(t || "");
    const isLL = (L) => !!(L && L.type === "adjust" && L.adj && L.adj.kind === "lights");   // 3.254.0: a live 💡 light layer
    const preset = (t) => PRESETS[String(t || "").replace(/^light_/, "")] || PRESETS.bulb;
    const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
    let st = null, drag = null;
    const gridOf = (W, H, max) => { const k = Math.min(1, max / Math.max(W, H)); return { gw: Math.max(2, Math.round(W * k)), gh: Math.max(2, Math.round(H * k)) }; };
    const small = (c, gw, gh) => { const t = doc.createElement("canvas"); t.width = gw; t.height = gh; const g = ctx(t); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, gw, gh); return g.getImageData(0, 0, gw, gh).data; };
    const shrink = (px, W, H, gw, gh) => { const o = new Uint8ClampedArray(gw * gh * 4); for (let y = 0; y < gh; y++) { const sy = Math.min(H - 1, Math.floor((y + 0.5) * H / gh)); for (let x = 0; x < gw; x++) { const sx = Math.min(W - 1, Math.floor((x + 0.5) * W / gw)), a = (sy * W + sx) * 4, b = (y * gw + x) * 4; o[b] = px[a]; o[b + 1] = px[a + 1]; o[b + 2] = px[a + 2]; o[b + 3] = px[a + 3]; } } return o; };
    const hash = (u8) => { const v = new Uint32Array(u8.buffer, u8.byteOffset, u8.byteLength >> 2); let h = 2166136261 ^ v.length; for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v[i], 16777619); return h >>> 0; };
    /* ---- the light layer renders itself (pcdoc calls env.lights) ---- */
    const CACHE = new WeakMap(), ENVC = new WeakMap(), AIC = new WeakMap();
    let envIds = 0;
    function envOf(P) {                         // the layer's HDRI, unpacked once per stored copy
      if (!P.env) return null; let V = ENVC.get(P.env); if (!V) { V = unpackEnv(P.env); V.id = ++envIds; V.sid = hash(new TextEncoder().encode(JSON.stringify(P.env) + "      ")); ENVC.set(P.env, V); } return V;
    }
    function envOn(V, gw, gh) {
      if (!V) return null; let mask = null;
      if (V.from === "sel" && V.mask) { const key = gw + "x" + gh; if (!V.mgrid || V.mgrid.key !== key || V.mgrid.src !== V.mask) V.mgrid = { key, src: V.mask, m: maskGrid(V.mask, gw, gh) }; mask = V.mgrid.m; }
      return { env: V.env, irr: V.irr, rot: V.rot, exposure: V.exposure, strength: V.strength, gloss: V.from === "none" ? 0 : V.gloss, mask };
    }
    function aiOf(P, gw, gh) {
      if (!P.ai || !P.ai.b64) return null; let A = AIC.get(P.ai); if (!A) { const b = unpackMaskB64(P.ai.b64), F = new Float32Array(b.length); for (let i = 0; i < b.length; i++) F[i] = b[i] / 255; A = { D: F, w: P.ai.w, h: P.ai.h }; AIC.set(P.ai, A); }
      return RL.resample(A.D, A.w, A.h, gw, gh);
    }
    /** 3.271.0: a light on the 📐 plane is drawn IN the plane (a downlight's glow flat on the ceiling, smaller further away): the
     *  canvas set to the plane's local axes there, scaled so the near edge's middle keeps the old WIDTH */
    /** 3.276.0: on a WALL grid the canvas is set in METRES (the grid is a wall's length x the room's height, not a square): x 1 = 1 m
     *  along the wall, y 1 = 1 m up - a disc drawn there is round on the wall, foreshortened as the wall is */
    function inWall(g, w, u, v, X, Y, W, H) { const J = planeJ(w.pl, u, v, W, H); g.setTransform(J.ju[0] / w.mu, J.ju[1] / w.mu, J.jv[0] / w.mv, J.jv[1] / w.mv, X, Y); }
    function inPlane(g, pl, u, v, X, Y, W, H) { const J = planeJ(pl, u, v, W, H), s0 = acrossOf(pl, W, H); g.setTransform(J.ju[0] / s0, J.ju[1] / s0, J.jv[0] / s0, J.jv[1] / s0, X, Y); }
    /** the plane's "across" scale at the near edge's middle (px a unit): a disc there keeps its width and loses its height (seen at an angle) */
    const acrossOf = (pl, W, H) => Math.hypot(...planeJ(pl, pl.ref[0], pl.ref[1], W, H).ju) || 1;
    /** 3.272.0: the lights' REFLECTION in a glossy floor - each glow mirrored below eye level (mirrorY), streaked down (a polished
     *  floor is not a mirror), only below eye level (faded in over 4 % of the height); a light on the plane mirrors its flat glow */
    /** 3.273.0: a gloss map (0..1, w x h) as a canvas of the picture's size, to cut a reflection to it (destination-in) */
    function glossCanvas(G, gw, gh, W, H) {
      const t = doc.createElement("canvas"); t.width = gw; t.height = gh; const tg = t.getContext("2d"), id = tg.createImageData(gw, gh);
      for (let j = 0; j < G.length; j++) { id.data[j * 4 + 3] = Math.round(clamp(G[j], 0, 1) * 255); }
      tg.putImageData(id, 0, 0); const c = doc.createElement("canvas"); c.width = W; c.height = H; const cg = c.getContext("2d"); cg.imageSmoothingQuality = "high"; cg.drawImage(t, 0, 0, W, H); return c;
    }
    /** 3.284.0 (B4): the box, its camera and its glass openings (null without) */
    function roomOf(P) { const O = OP(), bx = boxOf(P); if (!O || !bx || !P.camfit) return null; const ops = O.list(P).filter((q) => q.glass); return ops.length ? { box: bx, cam: camNow(P), ops } : null; }
    /** 3.284.0 (B4): each light mirrored in each glass opening's wall (where a mirror puts it), seen only through the opening */
    function drawGlassGhosts(g, W, H, lights, o, room) {
      const k = clamp(+o.reflect || 0, 0, 100) / 100, C3 = CAM(), K = C3.camera({ fov: room.cam.fov, tilt: room.cam.tilt, W, H }), hc = room.cam.hc;
      const Wc = doc.createElement("canvas"); Wc.width = W; Wc.height = H; const wg = Wc.getContext("2d"); let any = false;
      for (const op of room.ops) {
        const Cp = OP().cornersPx(room.box, room.cam, W, H, op); if (!Cp) continue;
        wg.save(); wg.beginPath(); Cp.forEach((q, i) => (i ? wg.lineTo(q[0] * W, q[1] * H) : wg.moveTo(q[0] * W, q[1] * H))); wg.closePath(); wg.clip(); wg.globalCompositeOperation = "lighter";
        for (const L of lights) {
          const q = glow([L], o.wb)[0]; if (!q || q.x2 != null) continue;
          let Pw = L.on ? RB().onPoint(room.box, L.on) : null;
          if (!Pw) { const h = RB().faceAt(room.box, room.cam, W, H, L.x, L.y); if (!h) continue; const v = [h.P[0], h.P[1] - hc, h.P[2]], l = Math.hypot(...v) || 1, back = Math.min(0.3, l * 0.5); Pw = [h.P[0] - v[0] / l * back, h.P[1] - v[1] / l * back, h.P[2] - v[2] / l * back]; }   // a free light: just in front of what it is on
          const M = OP().mirror(room.box, op, Pw), a = C3.toCam(K, Pw, hc), b = C3.toCam(K, M, hc); if (!(a[2] > 0.05) || !(b[2] > 0.05)) continue;
          const p = C3.project(K, b), s = clamp(a[2] / b[2], 0.05, 1), rr = q.r * Math.max(W, H) * 1.2 * s, X = p[0] * W, Y = p[1] * H;
          const gr = wg.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, `rgba(255,255,250,${Math.min(1, q.a * k * 1.6)})`); gr.addColorStop(0.35, `rgba(${q.rgb.join(",")},${Math.min(1, q.a * k * 0.8)})`); gr.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
          wg.fillStyle = gr; wg.fillRect(X - rr, Y - rr, 2 * rr, 2 * rr); any = true;
        }
        wg.restore();
      }
      if (any) { g.save(); g.globalCompositeOperation = "lighter"; g.drawImage(Wc, 0, 0); g.restore(); }
      return any;
    }
    function drawReflect(g, W, H, lights, o, pl, surfaces, room) {
      const k = clamp(+o.reflect || 0, 0, 100) / 100, eye = (o.eye == null ? 55 : +o.eye) / 100, R = doc.createElement("canvas"); R.width = W; R.height = H; const rg = R.getContext("2d"); rg.globalCompositeOperation = "lighter";
      const gw = Math.min(W, 384), gh = Math.max(2, Math.round(H * gw / W));
      if (room) drawGlassGhosts(g, W, H, lights, o, room);   // 3.284.0 (B4): the openings' glass mirrors the room exactly - SAM's window mask's guess not needed
      const GF = surfaces && surfaces.length ? glossMap(surfaces, gw, gh, ["floor", "furniture", "wall", "ceiling"]) : null, GW = !room && surfaces && surfaces.length ? glossMap(surfaces, gw, gh, ["window"]) : null;
      if (GW) {   // 3.273.0: dark windows mirror the room - each light faintly in the glass, further away (windowGhost)
        const Wc = doc.createElement("canvas"); Wc.width = W; Wc.height = H; const wg = Wc.getContext("2d"); wg.globalCompositeOperation = "lighter";
        for (const q of glow(lights, o.wb)) {
          if (q.x2 != null) continue; const p = windowGhost(pl, q.x, q.y), rr = q.r * Math.max(W, H) * 1.2 * p.s, X = p.x * W, Y = p.y * H;
          const gr = wg.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, `rgba(255,255,250,${Math.min(1, q.a * k * 1.6)})`); gr.addColorStop(0.35, `rgba(${q.rgb.join(",")},${Math.min(1, q.a * k * 0.8)})`); gr.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
          wg.fillStyle = gr; wg.fillRect(X - rr, Y - rr, 2 * rr, 2 * rr);
        }
        wg.globalCompositeOperation = "destination-in"; wg.drawImage(glossCanvas(GW, gw, gh, W, H), 0, 0);
        g.save(); g.globalCompositeOperation = "lighter"; g.drawImage(Wc, 0, 0); g.restore();
      }
      let any = false;
      for (const q of glow(lights, o.wb)) {
        if (q.x2 != null) continue;
        const m = mirrorY(pl, q.x, q.y, eye); if (!m || m.y > 1.1) continue;
        const M = Math.max(W, H), rr = q.r * M * 1.6, X = q.x * W, Y = m.y * H, st = 1.8;   // a little wider than the glow, streaked 1.8 x down
        if (pl && q.pu != null) { const J = planeJ(pl, q.pu, q.pv, W, H), s0 = acrossOf(pl, W, H); rg.setTransform(J.ju[0] / s0, -J.ju[1] / s0 * m.r * st, J.jv[0] / s0, -J.jv[1] / s0 * m.r * st, X, Y); }
        else rg.setTransform(1, 0, 0, st, X, Y);
        const gr = rg.createRadialGradient(0, 0, 0, 0, 0, rr); gr.addColorStop(0, `rgba(255,255,250,${Math.min(1, q.a * k * 2.2)})`); gr.addColorStop(0.3, `rgba(${q.rgb.join(",")},${Math.min(1, q.a * k * 1.2)})`); gr.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
        rg.fillStyle = gr; rg.fillRect(-rr, -rr, 2 * rr, 2 * rr); any = true;
      }
      if (!any) return;
      rg.setTransform(1, 0, 0, 1, 0, 0); rg.globalCompositeOperation = "destination-in";
      const yh = horizonY(pl, 0.5) * H, lg = rg.createLinearGradient(0, yh, 0, yh + 0.04 * H); lg.addColorStop(0, "rgba(0,0,0,0)"); lg.addColorStop(1, "rgba(0,0,0,1)"); rg.fillStyle = lg; rg.fillRect(0, 0, W, H);
      if (surfaces && surfaces.length) { if (GF) rg.drawImage(glossCanvas(GF, gw, gh, W, H), 0, 0); else rg.clearRect(0, 0, W, H); }   // 3.273.0: only on what IS glossy (the floor, not its rug) - with surfaces and none glossy here: none
      g.save(); g.globalCompositeOperation = "lighter"; g.drawImage(R, 0, 0); g.restore();
    }
    function drawGlow(g, W, H, lights, wb, pl, wp) {
      g.save(); g.globalCompositeOperation = "lighter";
      const T0 = g.getTransform ? g.getTransform() : null;
      for (const q of glow(lights, wb)) {
        const wpl = q.wg && wp ? wp(q.wg) : null;   // 3.276.0: a wall light on a wall grid - flat on its wall
        if (((pl && q.pu != null) || wpl) && q.x2 == null && !q.hang) {   // flat: drawn at the origin in the plane's frame (3.280.0: not a pendant hanging off it)
          const M = Math.max(W, H), rr = wpl ? q.r * 8 : q.r * M, halo = rr * 2.4;   // on a wall: metres (q.r 0.03 = a 0.24 m glow)
          if (wpl) inWall(g, wpl, q.wg.u, q.wg.v, q.x * W, q.y * H, W, H); else inPlane(g, pl, q.pu, q.pv, q.x * W, q.y * H, W, H);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, halo); gr.addColorStop(0, `rgba(${q.rgb.join(",")},${q.a * 0.55})`); gr.addColorStop(0.35, `rgba(${q.rgb.join(",")},${q.a * 0.18})`); gr.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
          g.fillStyle = gr; g.fillRect(-halo, -halo, 2 * halo, 2 * halo);
          const c2 = g.createRadialGradient(0, 0, 0, 0, 0, rr * 0.45); c2.addColorStop(0, `rgba(255,255,250,${Math.min(1, q.a * 1.2)})`); c2.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
          g.fillStyle = c2; g.fillRect(-rr, -rr, 2 * rr, 2 * rr);
          if (T0) g.setTransform(T0); else g.setTransform(1, 0, 0, 1, 0, 0);
          continue;
        }
        const M = Math.max(W, H), rr = q.r * M, pts = q.x2 == null ? [[q.x, q.y]] : [0, 0.25, 0.5, 0.75, 1].map((t) => [q.x + (q.x2 - q.x) * t, q.y + (q.y2 - q.y) * t]);
        for (const [x, y] of pts) {   // 3.252.0: a wide halo in the light's colour + a tight white-hot core
          const k = q.x2 == null ? 1 : 2, halo = rr * 2.4, gr = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, halo);
          gr.addColorStop(0, `rgba(${q.rgb.join(",")},${q.a * 0.55 / k})`); gr.addColorStop(0.35, `rgba(${q.rgb.join(",")},${q.a * 0.18 / k})`); gr.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
          g.fillStyle = gr; g.fillRect(x * W - halo, y * H - halo, 2 * halo, 2 * halo);
          const c2 = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, rr * 0.45); c2.addColorStop(0, `rgba(255,255,250,${Math.min(1, q.a * 1.2) / k})`); c2.addColorStop(1, `rgba(${q.rgb.join(",")},0)`);
          g.fillStyle = c2; g.fillRect(x * W - rr, y * H - rr, 2 * rr, 2 * rr);
        }
      }
      g.restore();
    }
    function drawFixtures(g, W, H, lights, wb, pl, wp) {   // 3.252.0: right-click ▸ Draw the fixture
      for (const L of lights) {
        if (L.show !== "fixture" || L.hidden) continue;
        const lit = `rgb(${wbRGB(L.kelvin, wb).map((v) => Math.round(v * 0.25 + 191)).join(",")})`, wpl = L.wg && wp ? wp(L.wg) : null;
        if (hangs(L) && L.ax != null && L.on.face === "ceiling") { g.save(); g.beginPath(); g.moveTo(L.ax * W, L.ay * H); g.lineTo(L.x * W, L.y * H); g.lineWidth = Math.max(1, Math.max(W, H) * 0.0015); g.strokeStyle = "#2b2b2e"; g.stroke(); g.restore(); }   // 3.280.0: a pendant's cord from the ceiling
        if (((pl && L.pu != null) || wpl) && L.type !== "line" && !hangs(L)) {   // 3.271.0: on the 📐 plane - flush with it, as a downlight in a ceiling is: a trim ring + its lit lens (3.276.0: a wall light on its wall)
          const s = (wpl ? 0.22 : Math.max(W, H) * 0.028) * clamp(L.size == null ? 1 : +L.size, 0.2, 5);   // on a wall: a 0.14 m trim ring
          g.save(); if (wpl) inWall(g, wpl, L.wg.u, L.wg.v, L.x * W, L.y * H, W, H); else inPlane(g, pl, L.pu, L.pv, L.x * W, L.y * H, W, H);
          g.beginPath(); g.arc(0, 0, s * 0.62, 0, Math.PI * 2); g.fillStyle = "#c9ccd1"; g.fill();
          g.beginPath(); g.arc(0, 0, s * 0.45, 0, Math.PI * 2); g.fillStyle = "#3a3d43"; g.fill();
          g.beginPath(); g.arc(0, 0, s * 0.36, 0, Math.PI * 2); g.fillStyle = lit; g.fill();
          g.restore(); continue;
        }
        for (const q of fixtureShapes(L, W, H)) {
          g.save(); g.beginPath();
          if (q.t === "line") { q.pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.lineCap = "round"; g.lineWidth = q.lw; g.strokeStyle = q.emit ? lit : q.stroke; g.stroke(); }
          else { if (q.t === "rect") g.rect(q.x, q.y, q.w, q.h); else if (q.t === "ellipse") g.ellipse(q.x, q.y, q.w / 2, q.h / 2, 0, 0, Math.PI * 2); else q.pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = q.emit ? lit : q.fill; g.fill(); }
          g.restore();
        }
      }
    }
    /** 3.270.0 (L5): the sign lights' layers, each drawn ALONE (its look - text, a shape, a picture with see-through round it):
     *  from the layers in front when it is one of them, else rendered on its own. -> {list: [{L, id, A (grid alpha), full (its
     *  rgba W x H), gkey}], key}. signAt keeps where each sign is (its box) for the markers - not part of the document. */
    const signAt = new Map(), surfTint = new Map();
    let signBusy = 0;
    function signsOf(P, fronts, W, H, gw, gh) {
      const out = { list: [], key: "" }, qs = (P.lights || []).filter((q) => q.type === "sign" && !q.hidden && q.layer != null);
      if (!qs.length || signBusy) return out;
      signBusy++;
      try {
        for (const q of qs) {
          const SL = S.layers.find((x) => String(x.id) === String(q.layer));
          if (!SL || !D.shown(S.layers, SL)) { signAt.delete(String(q.layer)); out.key += "|-"; continue; }
          const fr = (Array.isArray(fronts) ? fronts : []).find((f) => String(f.id) === String(q.layer));
          let cv = fr ? fr.canvas : D.renderLayer({ w: S.w, h: S.h, layers: S.layers }, E.docEnv ? E.docEnv() : { newCanvas: (w, h) => { const c = doc.createElement("canvas"); c.width = w; c.height = h; return c; }, srcFor: (x) => x.canvas, compositeOf: () => "source-over" }, SL);
          if (!cv) continue;
          if (cv.width !== W || cv.height !== H) { const t = doc.createElement("canvas"); t.width = W; t.height = H; t.getContext("2d").drawImage(cv, 0, 0, W, H); cv = t; }
          const sm = small(cv, gw, gh), A = new Float32Array(gw * gh); for (let j = 0; j < A.length; j++) A[j] = sm[j * 4 + 3] / 255;
          const full = ctx(cv).getImageData(0, 0, W, H).data, gkey = String(hash(sm)), box = signBox(A, gw, gh);
          if (box) signAt.set(String(q.layer), box); else signAt.delete(String(q.layer));
          out.list.push({ L: q, id: String(q.layer), A, full, gkey }); out.key += "|" + gkey + JSON.stringify([q.mode, q.kelvin, q.color, q.lumens, q.spread, q.standoff, q.tube, q.reflect, q.reflectLen, q.ox || 0, q.oy || 0]);   // its look + its settings
        }
      } finally { signBusy--; }
      return out;
    }
    /** env.lights: the picture under (or, set to All layers, the whole stack with what is in front) lit by the layer's lights */
    function run(L, rgba, below, fronts, W, H) {
      const P = L.adj.params || {}, fast = !!(st && st.L === L && st.fast), { gw, gh } = gridOf(W, H, fast ? 256 : 512);
      let C = CACHE.get(L); if (!C) CACHE.set(L, (C = {}));
      const opts = Object.assign({ depth: "quick", dim: 25, shine: 20, shape: 60, shadows: true, rim: 100, rimWidth: 30, rimFeather: 0 }, P.opts || {});
      if (fronts && !Array.isArray(fronts)) fronts = [{ id: null, canvas: fronts }];
      const sSrc = below ? small(below, gw, gh) : shrink(rgba, W, H, gw, gh), sFr = (fronts || []).map((f) => ({ id: f.id, px: small(f.canvas, gw, gh), canvas: f.canvas })), V = envOf(P);
      const fz = P.front || {}, fai = P.frontAi || {};
      const LT = planeLights((P.lights || []).filter((q) => q.type !== "sign"), P.plane), PL = planeOf(P.plane);   // 3.271.0: lights on the 📐 plane placed + sized by it
      const pkey = JSON.stringify(P.blockers || 0) + JSON.stringify([LT, P.sun, opts, V ? [V.sid || V.id, V.rot, V.exposure, V.strength, V.gloss, V.from] : 0, P.ai ? P.ai.b64.length + ":" + P.ai.w : 0, sFr.map((f) => [f.id, fz[f.id], fai[f.id] ? fai[f.id].b64.length : 0]), gw, gh, P.camfit ? [P.camfit.fov, P.camfit.tilt, P.camfit.hc, P.camfit.hceil] : 0, (P.grids || []).filter((g) => g.kind === "wall").map((g) => [g.n, g.d, g.s]), (P.surfaces || []).map((q) => [q.kind, q.mask && q.mask.b64.length]), P.box ? [P.box.turn, P.box.x0, P.box.z0, P.box.L, P.box.W, P.box.H] : 0, P.openings || 0]);
      const dkey = hash(sSrc) + ":" + sFr.map((f) => hash(f.px)).join(",");
      if (C.pkey !== pkey || C.dkey !== dkey) {
        const Dbg = (opts.depth === "ai" && aiOf(P, gw, gh)) || RL.quickDepth(sSrc, gw, gh);
        let Dg = Dbg, extra = {}; C.alpha = null;
        if (sFr.length) {
          const n = gw * gh, layers = sFr.map((f) => {
            const fa = new Float32Array(n); for (let j = 0; j < n; j++) fa[j] = f.px[j * 4 + 3] / 255;
            const own = fai[f.id] ? aiOf({ ai: fai[f.id] }, gw, gh) : null;   // ✨ its own AI shape, or one from its brightness
            return { fa, Df: own || RL.quickDepth(f.px, gw, gh), z: fz[f.id] };
          });
          const F = frontScene(Dbg, layers, gw, gh, opts.shape, { width: opts.rimWidth, feather: opts.rimFeather }); Dg = F.D; extra = { Dbase: F.Dbase, front: F.front, rim: opts.rim }; C.alpha = F.front.alpha;
          C.Dbase = F.Dbase;
        } else C.Dbase = null;
        const N = RL.normals(Dg, gw, gh, opts.shape);
        C.map = lightMap2(Dg, N, gw, gh, LT, P.sun || null, Object.assign({}, opts, { env: envOn(V, gw, gh), albedo: opts.bounce || opts.diffuse ? sSrc : null, planeMask: PL && LT.some((q) => q.pk != null) ? planeMask(P.plane, gw, gh) : null }, extra));
        const f0 = opts.rt && P.camfit && !boxOf(P) ? Float32Array.from(C.map.f) : null;   // 3.563.0: what the fitted grids add (wall washes, shadows on the ground) goes onto the traced light too
        const blk = allBlockers(P, W, H, gw, gh);   // 3.277.0 (S3): the furniture stands in the light's way   // 3.295.0 (L6 part 2): + the 🧱 drawn blockers
        washWalls(C.map.f, P, LT, opts, W, H, gw, gh, blk);   // 3.276.0: downlights' scallops + sconces on the wall grids, in metres
        shadeFloor(C.map.f, P, LT, opts, W, H, gw, gh, blk);
        sun3d(C.map.f, P, opts, W, H, gw, gh, blk);   // 3.278.0 (L6): the sun's shadows on the ground + on the walls facing it
        daylightIn(C.map.f, P, opts, W, H, gw, gh, blk, sSrc);   // 3.284.0 (B4 / L7): daylight in through the 🪟 windows - the sky's + the sun's patch (3.292.0: + its bounce)
        C.Dg = Dg; C.N = N; C.pkey = pkey; C.dkey = dkey; C.out = null; C.gw = gw; C.gh = gh; C.opts = opts; C.blk = blk; C.sSrc = sSrc; C.f0 = f0; C.zs = clamp(+opts.shape, 0, 100) / 100 * 0.35 * Math.max(gw, gh);
      }
      const traced = opts.rt ? rtMap(L, P, C, LT, V, W, H, fast) : null;   // 3.563.0: ✨ ray traced - the map followed as real light, once it is there
      const SG = signsOf(P, fronts, W, H, gw, gh), inH = hash(rgba), okey = pkey + dkey + (traced ? "rt" : "") + SG.key + JSON.stringify((P.surfaces || []).map((q) => [q.kind, q.gloss, q.mask && q.mask.b64.length])) + JSON.stringify((P.dapples || []).map((q) => [q.id, q.tree || 0, q.strength, q.count, q.size, q.feather, q.shade, q.shafts, q.mask && q.mask.b64.length]));   // 3.273.0: + the surfaces   // 3.293.0: + the 🌳 regions
      if (C.out && C.inH === inH && C.okey === okey) return new Uint8ClampedArray(C.out);
      const px = RL.relightPixels(rgba, W, H, traced ? { f: traced, s: C.map.s } : C.map, gw, gh), lights = LT.filter((q) => !q.hidden);
      const HID = (P.dapples && P.dapples.length) || roomOf(P) ? frontHide(fronts, W, H) : null;   // 3.294.0: the layers in front hide the beam / the dappled light
      C.beams = beamIn(px, P, opts, W, H, HID);   // 3.292.0 (L7 rest): the sun's beam + its dust through the 🪟 windows
      C.dapples = dappleIn(px, P, opts, W, H, HID, fronts);   // 3.293.0 (L8): 🌳 dappled light through trees in the regions drawn
      if (SG.list.length) {   // 3.270.0 (L5): each sign's backlight, sharp at its own edge
        C.signs = C.signs || {};
        for (const q of SG.list) {
          const mk = q.gkey + JSON.stringify([q.L.mode, q.L.spread, q.L.standoff, q.L.tube, C.pkey]);
          let SC = C.signs[q.id]; if (!SC || SC.mk !== mk) SC = C.signs[q.id] = { mk, maps: signMaps(q.A, gw, gh, C.N || null, q.L) };
          signApply(px, W, H, q.full, 4, signShift(SC.maps, gw, gh, q.L.ox, q.L.oy), gw, gh, signRGB(q.L), lumensI(q.L.lumens) * 0.6);   // 3.296.0: the light moved off the sign (its glow with it)
        }
        for (const q of SG.list) signReflect(px, W, H, q, C.signs[q.id].maps, gw, gh);   // 3.286.0: each lit sign mirrored under it (after all of them are lit)
      }
      if (lights.some((q) => (q.show || "glow") !== "invisible")) {
        const c = doc.createElement("canvas"); c.width = W; c.height = H; const g = ctx(c), id = g.createImageData(W, H); id.data.set(px); g.putImageData(id, 0, 0);
        const behind = [], inFront = [];   // a light behind a front layer (lower than it where it is): its glow / fixture hidden by the layers in front
        const M = Math.max(gw, gh), zs = Math.max(0.01 * M, (clamp(+opts.shape, 0, 100) / 100) * 0.35 * M);
        for (const q of lights) {
          let back = false;
          if (C.alpha && C.Dbase) { const e = emitters(q, gw, gh, C.Dbase, zs, M, opts.wb)[0], j = Math.round(clamp(e.y, 0, gh - 1)) * gw + Math.round(clamp(e.x, 0, gw - 1)); back = C.alpha[j] > 0.5 && e.z < C.Dg[j] * zs; }
          (back ? behind : inFront).push(q);
        }
        if (opts.reflect > 0) drawReflect(g, W, H, inFront, opts, PL, P.surfaces, roomOf(P));   // 3.272.0: the lights mirrored in a glossy floor
        const WP = (wg) => { const gr = (P.grids || [])[wg.i], pl = wallPl(gr); return pl ? { pl, mu: Math.abs(gr.s[1] - gr.s[0]) || 1, mv: (P.camfit && P.camfit.hceil) || 2.7 } : null; };   // 3.276.0: wall lights on a wall grid (its size in metres)
        drawGlow(g, W, H, inFront, opts.wb, PL, WP); drawFixtures(g, W, H, inFront, opts.wb, PL, WP);
        if (behind.length) { const t = doc.createElement("canvas"); t.width = W; t.height = H; const tg = t.getContext("2d"); drawGlow(tg, W, H, behind, opts.wb, PL, WP); drawFixtures(tg, W, H, behind, opts.wb, PL, WP); tg.globalCompositeOperation = "destination-out"; for (const f of sFr) tg.drawImage(f.canvas, 0, 0); g.drawImage(t, 0, 0); }
        px.set(g.getImageData(0, 0, W, H).data);
      }
      C.out = px; C.inH = inH; C.okey = okey;
      return new Uint8ClampedArray(px);
    }
    /* ---- 3.563.0 (Tim, 28 Dec: "can we add raytracing idea to lighting in image editor too?"): ✨ RAY TRACED (pclightrt.js) ---- */
    const RT = () => (root.PCLightRT && root.H3RayTrace ? root.PCLightRT : null);
    /** the traced map for this layer as it is now, or null: then the quick light shows, and the tracing is asked for (not while something is dragged) */
    function rtMap(L, P, C, LT, V, W, H, fast) {
      const X = RT(); if (!X || fast) return null; const hs = (t) => hash(new TextEncoder().encode(t + "|1      ")).toString(36), pk = hs(C.pkey), key = hs(C.pkey + "|" + C.dkey), f = X.mapOf(P, key, C.gw, C.gh); if (f) return f;
      if (W !== S.w || H !== S.h || !S.layers.includes(L)) return null;   // a thumbnail, a picture of another size: the quick light
      const quick = C.map.f, A = { D: C.Dg, Dbase: C.Dbase, alpha: C.alpha, N: C.N, gw: C.gw, gh: C.gh, zs: C.zs, f0: C.f0, sSrc: C.sSrc, blk: C.blk, dkey: C.dkey, opts: C.opts };
      X.ask(L, key, () => rtJob(P, A, LT, V, W, H, quick), (Q) => { const N = L.adj && L.adj.params; if (!N || !(N.opts || {}).rt || !S.layers.includes(L)) return; Q.p = pk; N.rt = Q; const CC = CACHE.get(L); if (CC) CC.out = null; if (E.refresh) E.refresh(); rtShow(L); },
        { rays: C.opts.rt, onState: (what, p, why) => { rtShow(L, what, p); if (why && E.refresh) E.refresh(); if (why) say("✨ the light could not be ray traced (" + why + ") - the quick light stays"); } });
      const b = X.busy(L); return b && b.what === "failed" && P.rt && P.rt.p === pk ? X.mapOf(P, P.rt.key, C.gw, C.gh) : null;   // a computer that cannot trace shows the light the picture was saved with
    }
    /** what the tracer gets: the same lamps, sun and HDRI the quick way uses, in the relief or in the 📦 room */
    function rtJob(P, A, LT, V, W, H, quick) {
      const X = RT(), { gw, gh, opts } = A, M = Math.max(gw, gh), sun = P.sun && P.sun.on !== false ? sunState(P.sun) : null, srgb = sun ? (opts.wb ? wbRGB(sun.kelvin, opts.wb).map((v) => v / 255) : sun.rgb) : null, on = LT.filter((q) => !q.hidden);
      const J = { gw, gh, W, H, N: A.N, src: A.sSrc, albedo: X.albedoOf(A.sSrc, gw, gh), quick, base: 1 - clamp(+opts.dim || 0, 0, 100) / 100 * 0.85, lights: [], windows: [], sun: null, env: null };
      const hk = V && V.env ? clamp(+V.strength || 0, 0, 400) / 100 * Math.pow(2, clamp(+V.exposure || 0, -8, 8)) : 0, c = [0, 0, 0], hdri = (d) => { sampleEq(V.env, d, +V.rot || 0, c); return [c[0] * hk, c[1] * hk, c[2] * hk]; };
      if (boxOf(P) && P.camfit && CAM()) {
        const C3 = CAM(), RBx = RB(), cam = camNow(P), room = roomOf(P), ops = room ? room.ops : [], K = C3.camOf(cam, W, H), k = clamp(opts.daylight == null ? 100 : +opts.daylight, 0, 300) / 100, furn = surfMask(P, ["furniture", "object"], gw, gh);
        Object.assign(J, { kind: "room", cam, box: P.box, ops, furn, block: opts.shadows === false ? null : A.blk, open: !!hk || (!!sun && !ops.length) });
        const R0 = X.roomPixels(cam, P.box, W, H, gw, gh, furn, ops, 160), put = (x, y, h) => { const i = clamp(Math.round(y * R0.my), 0, R0.my) * (R0.mx + 1) + clamp(Math.round(x * R0.mx), 0, R0.mx), d = R0.rayW(x, y), t = (R0.t[i] || 3) * (1 - 0.6 * clamp(h == null ? 35 : +h, 3, 100) / 100); return [d[0] * t, Math.max(0.05, R0.hc + d[1] * t), d[2] * t]; };   // a free lamp: on its line of sight, off what is behind it
        for (const q of on) {
          if (q.type === "sign" || q.type === "sun") continue; let cl = q.type === "line" ? [] : wgLights(P, [q], opts.wb);
          if (!cl.length) {
            const rgb = wbRGB(q.kelvin, opts.wb).map((v) => v / 255), I = lumensI(q.lumens), Rm = Math.max(0.6, (q.reach == null ? 70 : +q.reach) / 55 * (P.camfit.hceil || 2.7)), a = put(q.x, q.y, q.height), lamp = (Q, kk) => ({ P: [Q[0], Q[1], -Q[2]], dir: null, half: null, k: I * 1.6 * kk, R: Rm, size: 0.02 + 0.18 * clamp(q.soft == null ? 20 : +q.soft, 0, 100) / 100, rgb });
            if (q.type === "line") { const b = put(q.x2 == null ? q.x + (q.len || 0.18) : q.x2, q.y2 == null ? q.y : q.y2, q.height); for (let i = 0; i < 7; i++) J.lights.push(lamp(a.map((v, j) => v + (b[j] - v) * i / 6), 2.2 / 7)); continue; }
            if (q.type !== "spot" && q.type !== "wall") { J.lights.push(lamp(a, 1)); continue; }
            const T = q.tx != null && q.ty != null ? put(q.tx, q.ty, 3) : [a[0] + (q.aim || [0, 1])[0], a[1] - (q.aim || [0, 1])[1], a[2] + clamp(+q.tilt || 0, 0, 3)], v = T.map((x, i) => x - a[i]), l = Math.hypot(...v) || 1; cl = [C3.coneLight(a, v.map((x) => x / l), clamp(+q.cone || 60, 5, 176) / 2 * Math.PI / 180, I, Rm, rgb)];
          }
          J.lights.push(...X.roomLights(cl, q.soft));
        }
        if (sun && sun.I > 0) { const d = C3.sunDir(sun.el, sun.az); J.sun = { dir: [d[0], d[1], -d[2]], I: sun.I * 1.2 * (ops.length ? k : 1), rgb: srgb, soft: P.sun.soft }; }
        if (ops.length && k) for (const q of ops) { const [fu, fv] = OP().faceM(P.box, q.face), n = RBx.inward(P.box, q.face), p = RBx.onPoint(P.box, { face: q.face, u: (q.u0 + q.u1) / 2, v: (q.v0 + q.v1) / 2 }, 0.02), kk = opts.wb ? wbRGB(7500, opts.wb) : kelvinRGB(7500); J.windows.push({ P: [p[0], p[1], -p[2]], n: [n[0], n[1], -n[2]], w: (q.u1 - q.u0) * fu, h: (q.v1 - q.v0) * fv, I: 6 * 0.7 * k * (sun ? 0.6 + clamp(+P.sun.sky || 0, 0, 100) / 100 : 1), rgb: kk.map((v) => v / 255) }); }
        if (hk) J.env = (d) => hdri([d[0], -d[1], d[2]]); else if (sun && !ops.length) J.env = (d) => (d[1] > 0 ? sun.sky.map((v) => v * sun.skyI) : [0, 0, 0]);
      } else {
        const D0 = X.calm(A.alpha ? A.Dbase : A.D, gw, gh); J.N = RL.normals(A.alpha ? X.calm(A.D, gw, gh) : D0, gw, gh, opts.shape); Object.assign(J, { kind: "relief", D: D0, zs: A.zs, extra: A.f0 ? quick.map((v, i) => v - A.f0[i]) : null, card: A.alpha ? { D: A.D, alpha: A.alpha } : null });
        for (const q of on) J.lights.push(...X.reliefLights(emitters(q, gw, gh, A.Dbase || A.D, A.zs, M, opts.wb), q.soft, gw, gh));
        if (sun && sun.I > 0) J.sun = { dir: [sun.dir[0], -sun.dir[1], sun.dir[2]], I: sun.I * 1.25, rgb: srgb, soft: P.sun.soft };
        const sky = sun ? sun.sky.map((v) => v * sun.skyI) : null; if (hk || sky) J.env = (d) => { const h = hk ? hdri([d[0], -d[1], d[2]]) : [0, 0, 0]; return sky && d[2] > 0 ? h.map((v, i) => v + sky[i]) : h; };
      }
      J.shape = JSON.stringify([J.kind, A.dkey, opts.depth, opts.shape, opts.rimWidth, P.ai ? P.ai.b64.length : 0, P.front || 0, gw, gh, J.kind === "room" ? [J.cam, J.box, J.ops, J.open, opts.shadows, (P.surfaces || []).map((q) => [q.kind, q.mask && q.mask.b64.length]), P.blockers || 0] : 0]);
      return J;
    }
    /** the ✨ part of the bar says how far it is */
    function rtShow(L, what, p) { const el = doc.querySelector('[data-rt="state"]'); if (!el || !st || st.L !== L) return; el.textContent = rtWords(L, what, p); }
    function rtWords(L, what, p) { const X = RT(); if (!X || !L) return ""; const b = what ? { what, p } : X.busy(L); if (b && b.what === "tracing") return `${Math.round(b.p * 100)} %`; if (b && b.what === "waiting") return "…"; if (b && b.what === "failed") return "⚠ quick light"; const Q = L.adj && L.adj.params && L.adj.params.rt; return Q ? `✓ ${Q.n} rays, ${Q.s} s` : ""; }
    function rtSet(v) {
      if (!begin()) return; if (!v) delete st.opts.rt; else st.opts.rt = v; if (!v && st.L) { if (RT()) RT().stop(st.L); if (st.L.adj.params) delete st.L.adj.params.rt; }
      if (st.L) sync(v ? "✨ ray traced light" : "💡 quick light", true); E.renderOptions();
    }
    E.lightsTraced = { set: rtSet, job: rtJob, words: rtWords };
    /** 3.286.0 (Tim: "... and reflect below it"): the lit sign - its letters and their glow - mirrored under its bottom edge, fading
     *  away (pcreflect.js mirrorPixels): a glossy wall / floor under a backlit sign. L.reflect % (0 = none), L.reflectLen % of its height */
    function signReflect(px, W, H, q, maps, gw, gh) {
      const k = clamp(q.L.reflect == null ? 0 : +q.L.reflect, 0, 100) / 100, RF = root.PCReflect; if (!k || !RF || !RF.mirrorPixels) return 0;
      const b = signAt.get(q.id); if (!b) return 0;
      const glow = maps.mode === "halo" ? maps.wall : maps.bloom, at = (x, y) => { const gx = clamp(Math.floor(x * gw / W), 0, gw - 1), gy = clamp(Math.floor(y * gh / H), 0, gh - 1); return glow[gy * gw + gx]; };
      const hh = (b.y1 - b.y0) * H, mx = 0.15 * (b.x1 - b.x0) * W;
      return RF.mirrorPixels(px, W, H, { x0: b.x0 * W - mx, x1: b.x1 * W + mx, y0: b.y0 * H, y1: b.y1 * H }, { opacity: k, length: clamp(q.L.reflectLen == null ? 60 : +q.L.reflectLen, 5, 300), gap: Math.round(hh * 0.04) },
        (x, y) => Math.min(1, q.full[(y * W + x) * 4 + 3] / 255 + at(x, y) * 0.9));
    }
    E.lightsRun = run;
    /* ---- the Move tool moves a light layer's lights; the session ---- */
    E.adjMoves = (A) => isLL(A);
    E.adjShift = (L, dx, dy) => {
      if (!isLL(L)) return; const P = L.adj.params || {}, mv = (q) => { q.x += dx / S.w; q.y += dy / S.h; if (q.x2 != null) { q.x2 += dx / S.w; q.y2 += dy / S.h; } };
      (P.lights || []).forEach(mv); if (st && st.L === L) st.lights.forEach(mv);
    };
    const layersLL = () => S.layers.filter(isLL);
    // 3.273.0: merged ONTO the layer's params - a light edit used to drop what Properties set (front distances, ✨ AI shapes, surfaces)
    function params() { const P = Object.assign({}, st.L && st.L.adj && st.L.adj.params ? st.L.adj.params : {}, { lights: clone(st.lights), sun: clone(st.sun), opts: Object.assign({}, st.opts), env: st.envP, scope: st.scope, ai: st.ai }); if (st.plane) P.plane = clone(st.plane); else delete P.plane; return P; }
    function load(L, keepSel) {
      const P = (L && L.adj.params) || {}, V = P.env ? unpackEnv(P.env) : null;
      const sel = keepSel && st ? st.sel : -1;
      // 3.271.0: a NEW light layer starts with a camera white balance (📷 WB 4000 K - warm lamps stay warm, not orange) and Bounce 40;
      // an older layer keeps its look (no WB, no bounce) until they are set on it
      const kept = Object.assign({}, store.get("opts", {})); if (L) { delete kept.wb; delete kept.bounce; delete kept.diffuse; delete kept.reflect; delete kept.eye; }
      st = { L, lights: clone(P.lights || []), sun: clone(P.sun || null), opts: Object.assign({ depth: "quick", dim: 25, shine: 20, shape: 60, shadows: true }, L ? {} : { wb: 4000, bounce: 40, diffuse: 70, reflect: 35, eye: 55 }, kept, P.opts || {}), env: V, envP: P.env || null, scope: P.scope || "all", ai: P.ai || null, plane: clone(P.plane || null), sel: 0, fast: false, lastP: L ? L.adj.params : null };
      st.sel = sel >= 0 && sel < st.lights.length ? sel : st.lights.length ? 0 : -1;
      if (boxOf(P) && P.camfit && st.lights.some((q) => !q.on && (q.pu != null || q.wg))) { st.lights.forEach((q) => toOn(q, P)); placeOn(st.lights, P); }   // 3.280.0: a 3.279 box's lights onto it (kept at the next change)
      return st;
    }
    /** the old (3.251 - 3.253) baked 💡 Lighting layer becomes a live one; the baked copy is hidden */
    function convert(A) {
      const k = A.lighting || {}, L = E.makeLayer("💡 Lighting", S.w, S.h, "adjust");
      L.adj = { kind: "lights", params: { lights: k.lights || [], sun: k.sun || null, opts: k.opts || {}, env: k.env || null, scope: "below" } };
      E.structOp("💡 a live light layer", () => { A.visible = false; S.layers = D.insert(S.layers, L, A.id, false); S.active = S.layers.indexOf(L); });
      say("💡 the lights are on a live 💡 Lighting layer now - the old baked copy is hidden below it");
      return L;
    }
    function begin() {
      if (st && st.L && !S.layers.includes(st.L)) st = null;
      if (st) { if (st.L && st.L.adj.params !== st.lastP) load(st.L, true); return st; }
      if (!S.w) return null;
      const A = E.layer(); let L = isLL(A) ? A : null;
      if (!L && A && A.type === "pixel" && A.lighting) L = convert(A);
      if (!L) { const all = layersLL(); L = all.length ? all[all.length - 1] : null; }
      return load(L);
    }
    /** a change: written into the layer (made on the first change), one undo step when final */
    function sync(label, final) {
      if (!st) return;
      if (!st.L) {
        const L = E.makeLayer("💡 Lighting", S.w, S.h, "adjust"); L.adj = { kind: "lights", params: params() };
        E.addLayer(L, "💡 new light layer"); st.L = L; st.lastP = L.adj.params; if (E.renderLayersPanel) E.renderLayersPanel(); return;
      }
      const P = params(); E.liveSet(st.L, (x) => { x.adj.params = P; }); st.lastP = P;
      if (final) { E.commitLive(label || "💡 lights"); st.lastP = st.L.adj.params; }
      E.drawOverlay();
    }
    function newLayer() {   // ＋ another light layer (empty until a light goes in)
      st = load(null); say("💡 click the picture to put a light on a NEW light layer"); E.renderOptions(); E.drawOverlay();
    }
    function done() { if (!st) return; E.commitLive(); const n = st.lights.length; st.sel = -1; drag = null; E.drawOverlay(); if (n) say(`💡 ${n} light${n === 1 ? "" : "s"} on the live 💡 Lighting layer - pick it with a light tool to change them, the Move tool moves them`); }
    function setEnv(src, name) {
      if (!begin()) return null;
      if (!src) { st.env = null; st.envP = null; sync("🌐 no HDRI", true); E.renderOptions(); return null; }
      const keep = st.env ? { rot: st.env.rot, exposure: st.env.exposure, strength: st.env.strength, gloss: st.env.gloss, from: st.env.from, mask: st.env.mask } : null;
      if (typeof src === "string") { name = name || ENVS[src] || src; src = envPreset(src); }
      st.env = makeEnv(src, name || "HDRI", keep); st.envP = packEnv(st.env); sync("🌐 " + st.env.name, true); E.renderOptions();
      return st.env;
    }
    const envChanged = (final) => { st.envP = packEnv(st.env); sync("🌐 HDRI", final); };
    function glossFrom(v) {
      if (!st || !st.env) return false;
      if (v === "sel") {
        if (!(S.sel && S.selCount)) { say("🌐 select the shiny parts first (any selection tool), then choose Gloss on ▸ the selection"); st.env.from = "all"; E.renderOptions(); return false; }
        st.env.mask = maskFromSel(S.sel, S.w, S.h, 256);
      }
      st.env.from = v; envChanged(true); E.renderOptions(); return true;
    }
    async function loadEnvFile(file) {
      try {
        let src;
        if (/\.hdr$/i.test(file.name)) src = parseHDR(new Uint8Array(await file.arrayBuffer()));
        else {
          const bm = await win.createImageBitmap(file), k = Math.min(1, 512 / Math.max(bm.width, bm.height)), c = doc.createElement("canvas"); c.width = Math.max(2, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
          const g = ctx(c); g.drawImage(bm, 0, 0, c.width, c.height); src = envFromPixels(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
        }
        setEnv(src, "📂 " + file.name); say(`🌐 ${file.name} lights the picture - Turn° spins it, Gloss sets what reflects it`);
      } catch (e) { say("🌐 " + e.message); E.renderOptions(); }
    }
    function setScope(v) { if (!begin()) return; st.scope = v === "below" ? "below" : "all"; sync("💡 light " + (st.scope === "all" ? "all layers" : "layers below"), true); E.renderOptions(); if (E.renderLayersPanel) E.renderLayersPanel(); }
    /** what the light stands on: the picture under the light layer (layers above it hidden for All layers) */
    function sceneUnder() {
      const L = st && st.L; if (!L) return E.flatten();
      const i = S.layers.indexOf(L), hid = S.layers.filter((x, k) => k >= i && x.visible !== false);
      hid.forEach((x) => { x.visible = false; }); try { return E.flatten(); } finally { hid.forEach((x) => { x.visible = true; }); }
    }
    async function setDepth(mode) {
      if (!begin()) return false;
      if (mode !== "ai") { st.opts.depth = "quick"; sync("💡 quick shape", true); E.renderOptions(); return true; }
      if (!st.ai) {
        say("💡 finding the shape of the picture…");
        let r = null; try { r = E.depth ? await E.depth.ai(sceneUnder(), "💡 Lights - the shape of the picture, so the light falls on it as it would") : null; } catch (e) { say("💡 " + e.message + " - ⚡ Quick instead"); }
        if (!st) return false;
        if (!r) { st.opts.depth = "quick"; E.renderOptions(); return false; }
        const { gw, gh } = gridOf(r.w, r.h, 256), D2 = RL.resample(r.D, r.w, r.h, gw, gh), b = new Uint8Array(gw * gh); for (let i = 0; i < b.length; i++) b[i] = Math.round(clamp(D2[i], 0, 1) * 255);
        st.ai = { w: gw, h: gh, b64: packMaskB64(b) };
      }
      st.opts.depth = "ai"; sync("💡 AI shape", true); E.renderOptions(); return true;
    }
    /* the canvas: hits */
    const tol = () => 12 / (S.zoom || 1);
    const sunXY = (s) => { const q = sunState(s); return [clamp(0.5 + q.az / 200, 0.03, 0.97) * S.w, clamp(1 - q.el / 90, 0.03, 0.97) * S.h * 0.5]; };
    const aimXY = (L) => {
      if (L.tx != null && L.ty != null) return [L.tx * S.w, L.ty * S.h];   // 3.271.0: the white dot = its TARGET
      const a = L.aim || [0, 1], l = Math.hypot(a[0], a[1]) || 1, d = 72 / (S.zoom || 1);   /* 3.252.0: past the 3D gizmo's arms */ return [L.x * S.w + a[0] / l * d, L.y * S.h + a[1] / l * d];
    };
    /* 3.271.0: the 📐 light plane of the session */
    const PLn = () => (st && st.plane ? planeOf(st.plane) : null);
    const planeShown = () => !!(st && st.plane && st.plane.show !== false);
    /* ---- 3.275.0: 📷 the camera + ✨ fit grids (S2 of claude/PROPOSAL-LIGHT-SURFACES.md; the maths: pclightcam.js) ---- */
    const LP = () => (st && st.L && st.L.adj && st.L.adj.params) || {};
    const gridsOn = () => S.lightGridShow !== false;
    /** 3.278.0: the construction (markers, cones, grids, horizon, dome) shows only while the light layer is the active layer (or no
     *  light layer exists yet - the first light makes one) */
    const lightShown = () => !!st && (!st.L || E.layer() === st.L);
    let camPick = null;   // 📏 armed: the next click on the picture (a light tool on this layer) is the point
    /** the layer's AI depth + its SAM surfaces + what was typed -> {camfit, grids, plane?, lights?, opts?} to merge into its params */
    function fitCore(Q) {
      const C = CAM(); if (!C) return null;
      let D = null, gw, gh;
      if (Q.ai && Q.ai.b64) { const b = unpackMaskB64(Q.ai.b64); D = new Float32Array(b.length); for (let i = 0; i < b.length; i++) D[i] = b[i] / 255; gw = Q.ai.w; gh = Q.ai.h; }
      else ({ gw, gh } = gridOf(S.w, S.h, 256));
      const mk = (kinds) => {
        const ks = [].concat(kinds), list = (Q.surfaces || []).filter((q) => q && ks.includes(q.kind) && q.mask && q.mask.b64); if (!list.length) return null;
        const out = new Float32Array(gw * gh); for (const q of list) { const m = maskGrid({ w: q.mask.w, h: q.mask.h, data: b64.from(q.mask.b64) }, gw, gh); for (let j = 0; j < out.length; j++) if (m[j] > out[j]) out[j] = m[j]; }
        return out;
      };
      const r = C.solve({ W: S.w, H: S.h, gw, gh, D, masks: { floor: mk(["floor", "rug"]), ceiling: mk("ceiling"), wall: mk("wall") }, set: Q.camera || {}, ground: true });
      let grids = r.grids.map((g) => { const o = { kind: g.kind, pts: g.pts }; for (const k of ["n", "d", "s", "from"]) if (g[k] != null) o[k] = g[k]; return o; });
      // 3.279.0: 📦 indoors the fit BUILDS the room box - its faces are the grids (one source of truth); outdoors the grids stay as they are
      let box = RB() ? RB().fromFit(r) : null; const BF = box ? RB().faces(box, { fov: r.fov, tilt: r.tilt, hc: r.hc }, S.w, S.h) : null;
      if (BF) grids = BF.grids; else box = null;
      const out = { camfit: { fov: r.fov, focal: r.focal, tilt: r.tilt, hc: r.hc, hceil: r.hceil, eye: r.eye, horizon: r.horizon, est: r.est, from: Object.assign({}, r.from, box ? { box: "✨ fit" } : {}), check: r.check, walls: grids.filter((g) => g.kind === "wall").length, notes: r.notes, depth: !!D }, grids, box };
      const ce = grids.find((g) => g.kind === "ceiling");
      if (ce) {   // the ceiling's grid IS the 📐 light plane - its lights stay where they are on the picture
        const plane = { pts: clone(ce.pts), show: Q.plane ? Q.plane.show !== false : true }, pl = planeOf(plane);
        out.plane = plane;
        if (pl) out.lights = (Q.lights || []).map((L) => { if (L.pu == null) return L; const q = Object.assign({}, L), uv = toPlane(pl, L.x, L.y); if (uv) { q.pu = uv[0]; q.pv = uv[1]; } else { delete q.pu; delete q.pv; } return q; });
      }
      const nw = grids.map((g, i) => Object.assign({ i }, g)).filter((g) => g.kind === "wall");   // 3.276.0: wall lights stay on their wall (the nearest like it), where they are on the picture
      if ((out.lights || Q.lights || []).some((L) => L.wg)) out.lights = (out.lights || Q.lights || []).map((L) => {
        if (!L.wg) return L; const old = (Q.grids || [])[L.wg.i], q = Object.assign({}, L);
        const w = old && old.n ? nw.filter((g) => g.n[0] * old.n[0] + g.n[1] * old.n[1] > 0.9).sort((a, b) => Math.abs(a.d - old.d) - Math.abs(b.d - old.d))[0] : null;
        const pl = w ? planeOf({ pts: w.pts }) : null, uv = pl ? toPlane(pl, L.x, L.y) : null;
        if (uv) { q.wg = { i: w.i, u: uv[0], v: uv[1] }; if (w.face) q.wg.face = w.face; } else delete q.wg; return q;
      });
      if (box && OP()) {   // 3.284.0 (B4): SAM 3's 🪟 windows -> openings on the box's walls (the drawn ones kept)
        const wm = mk("window"), got = wm ? OP().fromMask(box, { fov: r.fov, tilt: r.tilt, hc: r.hc }, S.w, S.h, wm, gw, gh) : [];
        if (got.length || (Q.openings || []).length) out.openings = OP().list({ box, openings: Q.openings || [] }).filter((o) => o.src !== "sam").concat(got);
      }
      if (box) { const Pn = { box, camfit: out.camfit, grids, plane: out.plane || (ce ? { pts: ce.pts } : null), openings: out.openings || Q.openings }, LS = clone(out.lights || Q.lights || []); LS.forEach((L) => toOn(L, Pn)); placeOn(LS, Pn); out.lights = LS; }   // 3.280.0 (B2): lights on the box, by their place in the room
      if (r.from.hc || !r.est.hc || !r.est.hceil) out.opts = Object.assign({}, Q.opts, { eye: Math.round(clamp(r.eye * 100, 5, 95)) });   // the reflections' Eye = camera / ceiling (not from the two defaults alone)
      return out;
    }
    const r1 = (v) => Math.round(+v * 10) / 10, r2 = (v) => Math.round(+v * 100) / 100;   // what is shown: 0.1°, cm
    const camSay = (cf) => `${cf.from && cf.from.box ? "📦 " : ""}📷 tilt ${r1(cf.tilt)}°${cf.est && cf.est.tilt ? " (≈ " + ((cf.from || {}).tilt || "estimated") + ")" : ""} · camera ${cf.est && cf.est.hc ? "≈ " : ""}${r2(cf.hc)} m · ceiling ${cf.est && cf.est.hceil ? "≈ " : ""}${r2(cf.hceil)} m · eye ${Math.round(cf.eye * 100)} %${cf.est && cf.est.fov && (cf.from || {}).fov ? " · lens ≈ " + Math.round(cf.fov) + "° (" + cf.from.fov + ")" : ""} · ${cf.walls} wall${cf.walls === 1 ? "" : "s"}${(cf.from || {}).walls ? " (from " + cf.from.walls + ")" : ""}${(cf.from || {}).turn != null ? " · the room turned " + Math.round(cf.from.turn) + "°" : ""}${cf.check != null ? " · 📏 " + r2(cf.check) + " m" : ""}${cf.notes && cf.notes.length ? " - " + cf.notes[0] : ""}`;
    /** ✨ Fit grids: SAM 3's surfaces (asked for when there are none) + the ✨ AI depth (asked for once, kept on the layer) -> the grids */
    async function fitGrids(A) {
      if (!CAM() || !isLL(A)) return false;
      if (!((A.adj.params || {}).surfaces || []).length && E.segRequest) { say("📷 first the room's surfaces (✨ SAM 3)…"); try { await findSurfaces(A); } catch (e) { /* said */ } }
      let ai = (A.adj.params || {}).ai || null;
      if (!ai && E.depth) {
        say("📷 the depth of the picture (✨ AI depth)…");
        let r = null; try { r = await E.depth.ai(pictureUnder(A), "📷 the light layer's grids - how the floor, walls and ceiling lie"); } catch (e) { say("📷 " + e.message); }
        if (r) { const { gw, gh } = gridOf(r.w, r.h, 256), D2 = RL.resample(r.D, r.w, r.h, gw, gh), b = new Uint8Array(gw * gh); for (let i = 0; i < b.length; i++) b[i] = Math.round(clamp(D2[i], 0, 1) * 255); ai = { w: gw, h: gh, b64: packMaskB64(b) }; }
      }
      if (!S.layers.includes(A)) return false;
      let fit = null;
      setP(A, (Q) => { if (ai) Q.ai = ai; fit = fitCore(Q); return Object.assign(Q, fit || {}); }, "📷 ✨ fit grids");
      if (st && st.L === A) load(A, true);
      S.lightGridShow = true; if (E.boxLayers) E.boxLayers.refresh();
      if (fit) say(camSay(fit.camfit) + (fit.box ? " - " + boxSay(fit.box) + ": drag its corners onto the room's corners (the camera re-solves)" : fit.plane ? " - the ceiling's grid is the 📐 light plane" : ""));
      E.drawOverlay(); return !!fit;
    }
    /** a camera value typed (null = estimate it again); fitted already = fitted again with it (one undo step) */
    function setCamera(A, key, v, o) {
      if (!isLL(A)) return;
      const P0 = A.adj.params || {};
      if (P0.box && P0.box.src !== "fit" && P0.camfit && RB()) return boxCamera(A, key, v, o);   // 3.279.0: 📦 an edited / drawn box keeps itself - the camera fits round it
      setP(A, (Q) => {
        const cam = Object.assign({}, Q.camera);
        if (v == null || v === "") delete cam[key];
        else if (key === "dist") { cam.dist = Object.assign({}, cam.dist, v); if (cam.dist.m == null) delete cam.dist.m; }
        else cam[key] = v;
        Q.camera = cam;
        if (Q.camfit && !Q.ai && !(Q.surfaces || []).length) {   // 3.281.0: a 👁 camera with nothing to fit to (no depth, no surfaces): what is typed IS the camera
          const C = CAM(), cf = Q.camfit, v2 = (k) => (cam[k] != null ? +cam[k] : +cf[k]), fov = v2("fov"), tilt = v2("tilt"), hc = v2("hc"), hceil = Math.max(hc + 0.05, v2("hceil")), K = C.camera({ fov, tilt, W: S.w, H: S.h });
          Q.camfit = Object.assign({}, cf, { fov, focal: Math.round(C.fovToFocal(fov) * 1000) / 1000, tilt, hc, hceil, eye: Math.round(hc / hceil * 1000) / 1000, horizon: Math.round(C.horizonOf(K) * 1000) / 1000, est: { fov: cam.fov == null, tilt: cam.tilt == null, hc: cam.hc == null, hceil: cam.hceil == null } });
          return Q;
        }
        return Q.camfit ? Object.assign(Q, fitCore(Q) || {}) : Q;
      }, "📷 " + ({ fov: "lens", tilt: "tilt", hc: "camera height", hceil: "ceiling height", dist: "distance" }[key] || key));
      if (st && st.L === A) load(A, true);
      const P = A.adj.params || {};
      if (key === "dist" && v && v.x != null && !(P.camera.dist || {}).m) say("📏 the point is set - type its distance from the camera (m) in ⚙ Properties ▸ 📷 Camera");
      else if (P.camfit) say(camSay(P.camfit));
      E.drawOverlay();
    }
    /* ---- 3.279.0: 📦 THE ROOM BOX (B1 of claude/PROPOSAL-ROOM-BOX.md; the maths: pcroombox.js) - one box = the floor, ceiling and walls
       (its faces ARE params.grids, its ceiling IS the 📐 light plane, its height IS camfit.hceil); its corners dragged re-solve the box +
       the camera, it stays square; L / W / H / turn typed in ⚙ Properties ▸ 📦 Room box. A light keeps its place in the room. ---- */
    let boxPick = null;   // 📦 armed: {id, pts} - the next two clicks on the floor (a light tool on this layer) = the back wall's foot
    const boxOf = (P) => (P && P.box && RB() ? P.box : null);
    const camNow = (P) => { const cf = P.camfit || {}, cam = P.camera || {}, D = CAM().DEFAULTS; return { fov: cf.fov != null ? +cf.fov : cam.fov != null ? +cam.fov : D.fov, tilt: cf.tilt != null ? +cf.tilt : cam.tilt != null ? +cam.tilt : 0, hc: cf.hc != null ? +cf.hc : cam.hc != null ? +cam.hc : D.hc }; };
    const boxSay = (b) => `📦 ${r2(b.L)} × ${r2(b.W)} × ${r2(b.H)} m`;
    /* ---- 3.280.0 (B2 of claude/PROPOSAL-ROOM-BOX.md): LIGHTS ON THE BOX + AN OFFSET - L.on = {face: floor | ceiling | back | left | right,
       u, v (shares of the whole face), off (m into the room)} is the truth; x / y (the light, its offset in), ax / ay (where it is fixed),
       pu / pv (a ceiling light on the 📐 plane), wg (a wall light on its wall grid) and zk are worked out from it, so everything that
       read them (glows, fixtures, washes, reflections, the 2D light) keeps working. A pendant hangs `off` below the ceiling, a sconce
       sits `off` from its wall, a floor lamp `off` above the floor. ---- */
    const ON_DEF = { down: ["ceiling", 0], hanging: ["ceiling", 0.6], bulb: ["ceiling", 0.4], wall: ["wall", 0.08] };
    function placeOn(LS, P) {
      const B = RB(), bx = boxOf(P); if (!bx || !P.camfit) return;
      const cam = camNow(P), pl = P.plane ? planeOf(P.plane) : null, R4 = (v) => Math.round(v * 1e4) / 1e4, OPS = OP() ? OP().list(P) : [];
      for (const L of LS) {
        if (!L.on) continue;
        if (OPS.length) { const s2 = OP().snapPoint(bx, OPS, L.on); if (s2 !== L.on) L.on = s2; }   // 3.284.0 (B4): nothing goes on a door / window - pushed just off it
        const q = B.onPx(bx, cam, S.w, S.h, L.on); if (!q) continue;
        const dx = q.x - L.x, dy = q.y - L.y; if (L.tx != null) { L.tx = R4(L.tx + dx); L.ty = R4(L.ty + dy); } if (L.x2 != null) { L.x2 += dx; L.y2 += dy; }
        L.x = R4(q.x); L.y = R4(q.y); L.ax = R4(q.ax); L.ay = R4(q.ay); L.zk = Math.round(q.az / q.z * 1000) / 1000;
        delete L.pu; delete L.pv; delete L.wg;
        if (L.on.face === "ceiling") { const uv = pl ? toPlane(pl, q.ax, q.ay) : null; if (uv) { L.pu = uv[0]; L.pv = uv[1]; } }
        else if (L.on.face !== "floor") { const i = (P.grids || []).findIndex((g) => g.face === L.on.face), wp = i >= 0 ? wallPl(P.grids[i]) : null, uv = wp ? toPlane(wp, q.ax, q.ay) : null; if (uv) L.wg = { i, face: L.on.face, u: R4(uv[0]), v: R4(uv[1]) }; }
      }
    }
    /** a light without `on` (3.271 - 3.279: on the 📐 plane by pu / pv, on a wall grid by wg) -> on, from where it is on the picture with
     *  the box + camera it was placed with (a wall light then sits 8 cm off its wall, as it lit before) */
    function toOn(L, P) {
      const B = RB(), bx = boxOf(P); if (!bx || L.on || !P.camfit) return false;
      const cam = camNow(P); let face = null, off = 0;
      if (L.pu != null) face = "ceiling";
      else if (L.wg) { const g = (P.grids || [])[L.wg.i]; face = L.wg.face || (g && g.face) || null; off = 0.08; }
      if (!face) return false;
      const h = B.hitOn(bx, cam, S.w, S.h, face, 0, L.x, L.y); if (!h) return false;
      L.on = { face, u: clamp(h.u, -0.5, 1.5), v: clamp(h.v, -0.5, 1.5), off }; return true;
    }
    /** a picked light put on a face of the box ("" = off it - a free 2D light), or its offset changed */
    function setOn(L, face, off) {
      const P = LP(), bx = boxOf(P); if (!L || !bx || !P.camfit) return false;
      if (face === "") { delete L.on; delete L.pu; delete L.pv; delete L.wg; delete L.ax; delete L.ay; delete L.zk; return true; }
      const f = face || (L.on && L.on.face), o0 = off != null ? Math.max(0, +off) : L.on ? +L.on.off || 0 : (ON_DEF[L.kind] || [0, 0])[1];
      const o = off == null && L.on && f !== L.on.face && (f === "ceiling" || f === "floor") !== (L.on.face === "ceiling" || L.on.face === "floor") ? (f === "ceiling" ? 0 : f === "floor" ? 0.8 : 0.08) : o0;
      if (!f) return false;
      if (L.on && L.on.face === f) { L.on = Object.assign({}, L.on, { off: Math.round(o * 1000) / 1000 }); placeOn([L], P); return true; }   // the offset alone: fixed where it is, it hangs further / nearer
      const h = RB().hitOn(bx, camNow(P), S.w, S.h, f, o, L.x, L.y), inside = h && h.u >= 0 && h.u <= 1 && h.v >= 0 && h.v <= 1;
      L.on = { face: f, u: inside ? h.u : L.on && L.on.face === f ? L.on.u : 0.5, v: inside ? h.v : L.on && L.on.face === f ? L.on.v : 0.5, off: Math.round(o * 1000) / 1000 };
      placeOn([L], P); return true;
    }
    /** the box + the camera -> onto params Q: camfit (the camera, hceil = H), grids (its faces), plane (its ceiling), the Eye; `lights` (a
     *  working copy - st.lights, or Q's cloned) keep their place in the room: on the ceiling by (pu, pv), on a wall by wg. null = the
     *  box is out of view (its back wall behind the lens) */
    function boxOnto(Q, box, cam, lights) {
      const B = RB(), C = CAM(), F = B.faces(box, cam, S.w, S.h); if (!F) return null;
      const oldG = Q.grids || [], oldB = Q.box || null, cf0 = Q.camfit || {}, typed = Q.camera || {}, K = C.camera({ fov: cam.fov, tilt: cam.tilt, W: S.w, H: S.h });
      const LS = lights || (Q.lights = clone(Q.lights || [])), ceO = oldG.find((g) => g.kind === "ceiling"), ceN = F.grids.find((g) => g.kind === "ceiling"), plN = F.plane ? planeOf(F.plane) : null;
      const put = (L, pl, u, v) => { const J = planeJ(pl, u, v), dx = J.x - L.x, dy = J.y - L.y; if (L.tx != null) { L.tx += dx; L.ty += dy; } if (L.x2 != null) { L.x2 += dx; L.y2 += dy; } L.x = J.x; L.y = J.y; };
      if (oldB) for (const L of LS) toOn(L, Q);   // 3.280.0: the old lights onto the (old) box first - then they follow it by their share
      for (const L of LS) {
        if (L.on) continue;   // 3.280.0: placed below, from the new box
        if (L.pu != null && L.pv != null) {
          if (!plN) { delete L.pu; delete L.pv; continue; }
          const uv = oldB && ceO && ceO.map && ceN ? B.carry(ceO, oldB, ceN, box, L.pu, L.pv) : toPlane(plN, L.x, L.y); if (!uv) { delete L.pu; delete L.pv; continue; }
          L.pu = uv[0]; L.pv = uv[1]; put(L, plN, L.pu, L.pv);
        } else if (L.wg) {
          const g0 = oldG[L.wg.i], face = L.wg.face || (g0 && g0.face), ni = face ? F.grids.findIndex((g) => g.face === face) : g0 && g0.n ? F.grids.findIndex((g) => g.kind === "wall" && g.n[0] * g0.n[0] + g.n[1] * g0.n[1] > 0.9) : -1;
          if (ni < 0) { delete L.wg; continue; }
          const gN = F.grids[ni], pl = planeOf({ pts: gN.pts }), uv = oldB && g0 && g0.map ? B.carry(g0, oldB, gN, box, L.wg.u, L.wg.v) : pl ? toPlane(pl, L.x, L.y) : null;
          if (!uv || !pl) { delete L.wg; continue; }
          L.wg = { i: ni, face: gN.face, u: Math.round(uv[0] * 1e4) / 1e4, v: Math.round(uv[1] * 1e4) / 1e4 }; put(L, pl, L.wg.u, L.wg.v);
        }
      }
      const lk = box.lock || {};
      Q.box = box; Q.grids = F.grids;
      if (F.plane) Q.plane = { pts: F.plane.pts, show: Q.plane ? Q.plane.show !== false : true }; else delete Q.plane;
      Q.camfit = Object.assign({}, cf0, { fov: Math.round(cam.fov * 1000) / 1000, focal: Math.round(C.fovToFocal(cam.fov) * 1000) / 1000, tilt: Math.round(cam.tilt * 1000) / 1000, hc: Math.round(cam.hc * 1000) / 1000, hceil: box.H, eye: Math.round(cam.hc / box.H * 1000) / 1000, horizon: Math.round(C.horizonOf(K) * 1000) / 1000, walls: F.grids.filter((g) => g.kind === "wall").length,
        est: { fov: typed.fov == null, tilt: typed.tilt == null, hc: typed.hc == null && (cf0.est ? cf0.est.hc !== false : true), hceil: typed.hceil == null && lk.H == null && (cf0.est ? cf0.est.hceil !== false : true) },
        from: Object.assign({}, cf0.from, { box: { fit: "✨ fit", drawn: "drawn", edited: "edited" }[box.src] || "📦" }, typed.fov == null ? { fov: "📦 the box" } : {}, typed.tilt == null ? { tilt: "📦 the box" } : {}) });
      Q.opts = Object.assign({}, Q.opts, { eye: Math.round(clamp(cam.hc / box.H * 100, 5, 95)) });   // the reflections' Eye = camera / room
      if (!oldB) for (const L of LS) toOn(L, Q);   // 3.280.0: a first box (drawn / fitted): the lights onto it where they are
      placeOn(LS, Q);
      return Q;
    }
    /** a box change from Properties / a typed camera value / the draw (one undo step) */
    function setBox(A, f, label) {
      let ok = true;
      setP(A, (Q) => { const r = f(Q); if (!r) { ok = false; return Q; } const nq = boxOnto(Q, r.box, r.cam); if (!nq) { ok = false; return Q; } return nq; }, label);
      if (st && st.L === A) load(A, true);
      const P = A.adj.params || {};
      if (E.boxLayers) E.boxLayers.refresh();   // 3.282.0: text / shapes on the box follow it
      if (!ok) say("📦 that puts the box out of view (its back wall behind the camera) - unchanged");
      else if (P.box && P.camfit) say(boxSay(P.box) + " · " + camSay(P.camfit));
      E.drawOverlay(); E.renderOptions(); return ok;
    }
    /** the corners in view where they are now (a typed lens / tilt keeps them there - the box re-solves round the new camera) */
    const holdCorners = (b, cam) => RB().held(b, cam, S.w, S.h, -1);
    function boxCamera(A, key, v, o) {
      const P0 = A.adj.params || {}, cam0 = camNow(P0), b0 = P0.box;
      const typed = Object.assign({}, P0.camera); if (v == null || v === "") delete typed[key]; else if (key === "dist") { typed.dist = Object.assign({}, typed.dist, v); if (typed.dist.m == null) delete typed.dist.m; } else typed[key] = v;
      return setBox(A, (Q) => {
        Q.camera = typed; let box = Object.assign({}, b0), cam = Object.assign({}, cam0);
        if (v == null || v === "") return { box, cam };   // forgotten: estimated from here on (nothing moves)
        if (key === "fov" || key === "tilt") {   // the lens / tilt typed: the corners stay where they are on the picture, the box fits round it
          cam[key] = +v; const fr = ["fov", "tilt"].filter((k) => typed[k] != null || (o && o.keepLens)), r = RB().solve(b0, cam, S.w, S.h, holdCorners(b0, cam0), { freeze: fr });   // 3.281.0: the horizon dragged keeps the lens (it lands where it is dropped)
          return { box: Object.assign(r.box, { src: "edited" }), cam: r.cam };
        }
        if (key === "hc") { const k = +v / cam0.hc; if (!(k > 0)) return null; box = RB().scale(b0, k); cam.hc = +v; return { box, cam }; }   // the picture kept: the whole room scales
        if (key === "hceil") { if (typed.hc != null) { box.H = Math.max(cam.hc + 0.1, +v); box.lock = Object.assign({}, box.lock, { H: box.H }); return { box, cam }; } const k = +v / b0.H; if (!(k > 0)) return null; box = RB().scale(b0, k); cam.hc = Math.round(cam0.hc * k * 1000) / 1000; return { box, cam }; }
        if (key === "dist" && typed.dist && typed.dist.m != null && typed.dist.x != null) {   // 📏 the point's distance: where its ray meets the box -> the room scaled to it
          const r = boxRay(Q, typed.dist.x, typed.dist.y); if (!r) return { box, cam };
          if (typed.hc != null || typed.hceil != null) { Q.camfit = Object.assign({}, Q.camfit, { check: Math.round(r * 1000) / 1000 }); return { box, cam }; }
          const k = typed.dist.m / r; box = RB().scale(b0, k); cam.hc = Math.round(cam0.hc * k * 1000) / 1000; Q.camfit = Object.assign({}, Q.camfit, { check: typed.dist.m }); return { box, cam };
        }
        return { box, cam };
      }, "📷 " + ({ fov: "lens", tilt: "tilt", hc: "camera height", hceil: "ceiling height", dist: "distance" }[key] || key));
    }
    /** how far the camera is from where (x, y) (0..1) meets the box's faces (m), or null */
    function boxRay(Q, x, y) {
      const C = CAM(), cam = camNow(Q), K = C.camera({ fov: cam.fov, tilt: cam.tilt, W: S.w, H: S.h }), b = Q.box; let best = null;
      const keep = (P) => { if (!P) return; const d = Math.hypot(P[0], P[1] - cam.hc, P[2]); if (best == null || d < best) best = d; };
      for (const g of Q.grids || []) {
        if (g.kind === "floor" || g.kind === "ceiling") { const P = C.onLevel(K, cam.hc, x, y, g.kind === "floor" ? 0 : b.H); if (P) { const l = RB().local(b, P); if (l[0] >= b.x0 - 0.01 && l[0] <= b.x0 + b.L + 0.01 && l[1] >= b.z0 - 0.01 && l[1] <= b.z0 + b.W + 0.01) keep(P); } }
        else if (g.kind === "wall" && g.n) { const o = C.onWall(K, cam.hc, b.H, g, x, y); if (o && o.u >= -0.01 && o.u <= 1.01 && o.v >= -0.01 && o.v <= 1.01) keep(o.P); }
      }
      return best;
    }
    /** ⚙ Properties ▸ 📦: L / W / H / turn typed (kept by the re-solve - empty = free again) */
    function setBoxDim(A, key, v) {
      const P0 = A.adj.params || {}; if (!boxOf(P0)) return false;
      return setBox(A, () => {
        const b = Object.assign({}, P0.box, { src: "edited" }), lock = Object.assign({}, b.lock), cam = camNow(P0);
        if (v == null || v === "") { delete lock[key]; b.lock = lock; if (!Object.keys(lock).length) delete b.lock; return { box: b, cam }; }
        const x = +v; if (!Number.isFinite(x)) return null;
        if (key === "turn") {   // turned round the middle of its back wall (where you see it)
          const B = RB(), z1 = b.z0 + b.W, c = B.world(b, b.x0 + b.L / 2, z1, 0), nb = Object.assign({}, b, { turn: x }), l = B.local(nb, c);
          return { box: Object.assign(nb, { x0: Math.round((l[0] - b.L / 2) * 1000) / 1000, z0: Math.round((l[1] - b.W) * 1000) / 1000 }), cam };
        }
        const m = Math.max(RB().MIN[key] || 0.3, x);
        if (key === "L") b.L = m;   // its left side stays
        if (key === "W") { const z1 = b.z0 + b.W; b.W = m; b.z0 = Math.round((z1 - m) * 1000) / 1000; }   // its back wall stays (the side you see)
        if (key === "H") b.H = Math.max(m, cam.hc + 0.1);
        lock[key] = b[key]; b.lock = lock; return { box: b, cam };
      }, "📦 " + ({ L: "length", W: "width", H: "height", turn: "turn" }[key] || key));
    }
    /** 📦 Draw: arms the two clicks */
    function boxDraw(A) {
      if (!isLL(A) || !RB()) return; boxPick = { id: A.id, pts: [] }; S.lightGridShow = true;
      say("📦 click the FLOOR where the back wall meets it: its left end, then its right end - the box stands on that line (then drag its corners onto the room's)"); E.drawOverlay();
    }
    function boxClick(fx, fy) {
      const A = st.L; boxPick.pts.push([fx / S.w, fy / S.h]);
      if (boxPick.pts.length < 2) { say("📦 now the right end of the back wall's foot"); E.drawOverlay(); return; }
      const [p1, p2] = boxPick.pts; boxPick = null;
      const P0 = A.adj.params || {}, cam = camNow(P0), Hr = (P0.camera || {}).hceil != null ? +P0.camera.hceil : (P0.camfit || {}).hceil || CAM().DEFAULTS.hceil;
      const box = RB().fromFloor(cam, S.w, S.h, p1, p2, Hr);
      if (!box) { say("📦 both clicks must be on the FLOOR, below the horizon and apart (the back wall's foot) - 📦 Draw again"); E.drawOverlay(); return; }
      setBox(A, () => ({ box, cam }), "📦 draw the room box");
    }
    /** a corner dragged: the box + the camera re-solved from where the corners are at the start of the drag (Shift = the camera stays) */
    function boxDragTo(fx, fy) {
      const B = RB(), d = drag, typed = (d.P0.camera || {}), r = B.dragSolve(d.box0, d.cam0, S.w, S.h, d.c, fx / S.w, fy / S.h, d.shift, ["fov", "tilt"].filter((k) => typed[k] != null));
      const Q = boxOnto(Object.assign({}, st.L.adj.params), Object.assign(r.box, { src: "edited" }), r.cam, st.lights); if (!Q) return;
      E.liveSet(st.L, (x) => { x.adj.params = Q; }); st.lastP = st.L.adj.params; st.plane = Q.plane ? clone(Q.plane) : null; st.opts.eye = Q.opts.eye; d.moved = true; sync(null, false); if (E.boxLayers) E.boxLayers.refresh();
    }
    /** dragging the horizon (the tilt) or a grid's corner */
    function camDrag(fx, fy) {
      if (drag.k === "hz") { drag.hy = clamp(fy / S.h, 0.01, 0.99); E.drawOverlay(); return; }
      const G = clone(LP().grids || []); if (!G[drag.g] || !st.L) return;
      G[drag.g].pts[drag.c] = [Math.round(fx / S.w * 1e4) / 1e4, Math.round(fy / S.h * 1e4) / 1e4];
      E.liveSet(st.L, (x) => { x.adj.params = Object.assign({}, x.adj.params, { grids: G }); }); st.lastP = st.L.adj.params; E.drawOverlay();
    }
    /* ---- 3.276.0 (S2 part 2): light ON the walls - scallops from the ceiling lights, wall lights flat on a wall grid ---- */
    const wallsOf = (P) => (P.grids || []).map((g, i) => Object.assign({ i }, g)).filter((g) => g.kind === "wall" && g.n && g.s);
    /** how much of each grid cell IS wall: the wall surfaces (SAM / ＋ selection as) less windows and furniture; none = null (all) */
    function washMask(P, gw, gh) {
      const S2 = (P.surfaces || []).filter((q) => q && q.mask && q.mask.b64); if (!S2.some((q) => q.kind === "wall")) return null;
      const on = (kinds) => { const o = new Float32Array(gw * gh); for (const q of S2) if (kinds.includes(q.kind)) { const m = maskGrid({ w: q.mask.w, h: q.mask.h, data: b64.from(q.mask.b64) }, gw, gh); for (let j = 0; j < o.length; j++) if (m[j] > o[j]) o[j] = m[j]; } return o; };
      const wl = on(["wall"]), off = on(["window", "furniture"]); for (let j = 0; j < wl.length; j++) wl[j] *= 1 - off[j];
      return wl;
    }
    /** the cone lights that wash the walls: each light on the 📐 ceiling plane (its cone toward its target, or down; a bulb / pendant
     *  = a wide one) and each wall light on a wall grid (a cone up and one down, along its wall) */
    function wgLights(P, LT, wb) {
      const C = CAM(), cf = P.camfit; if (!C || !cf) return [];
      const K = C.camOf(cf, S.w, S.h), walls = wallsOf(P), out = [];
      for (const q of LT) {
        if (q.hidden || q.type === "sun" || q.type === "line" || q.type === "sign") continue;
        const I = lumensI(q.lumens), rgb = wbRGB(q.kelvin, wb).map((v) => v / 255), R = Math.max(0.6, (q.reach == null ? 70 : +q.reach) / (q.pk || 1) / 55 * cf.hceil);
        if (q.on && boxOf(P) && RB()) {   // 3.280.0 (B2): where it really is in the room - its offset included
          const P0 = RB().onPoint(P.box, q.on), f = q.on.face, D80 = 80 * Math.PI / 180;
          if (f === "floor") { out.push(C.coneLight(P0, [0, 1, 0], D80, I * 0.6, R, rgb), C.coneLight(P0, [0, -1, 0], D80, I * 0.4, R, rgb)); continue; }   // a floor lamp's shade: up and down
          if (f === "ceiling") {
            let dir = [0, -1, 0]; if (q.tx != null && q.ty != null) { const T = C.onLevel(K, cf.hc, q.tx, q.ty, 0); if (T) { const v = [T[0] - P0[0], T[1] - P0[1], T[2] - P0[2]], l = Math.hypot(...v) || 1; dir = v.map((x) => x / l); } }
            out.push(C.coneLight(P0, dir, q.type === "spot" || q.type === "wall" ? clamp(+q.cone || 60, 5, 170) / 2 * Math.PI / 180 : D80, I, R, rgb));
            if (hangs(q)) out.push(C.coneLight(P0, [0, 1, 0], 70 * Math.PI / 180, I * 0.35, R, rgb));   // a pendant lights the walls above it too
            continue;
          }
          const h30 = 30 * Math.PI / 180; out.push(C.coneLight(P0, [0, 1, 0], h30, I * 0.5, R, rgb), C.coneLight(P0, [0, -1, 0], h30, I * 0.5, R, rgb)); continue;   // a wall light: up and down its wall
        }
        if (q.wg) {
          const w = walls.find((g) => g.i === q.wg.i); if (!w) continue;
          const A = C.wallAt(w, q.wg.u, q.wg.v, cf.hceil), P0 = [A[0] - w.n[0] * 0.08, A[1], A[2] - w.n[1] * 0.08], h30 = 30 * Math.PI / 180;
          out.push(C.coneLight(P0, [0, 1, 0], h30, I * 0.5, R, rgb), C.coneLight(P0, [0, -1, 0], h30, I * 0.5, R, rgb));
          continue;
        }
        if (q.pk == null && (P.blockers || []).length && !q.on && !q.wg) {   // 3.296.0: with 🧱 drawn blockers a free lamp stands in 3D - on its line of sight at H m (q.mh, 2.5)
          const P1 = C.onLevel(K, cf.hc, q.x, q.y, clamp(q.mh == null ? 2.5 : +q.mh, 0.1, 60)); if (!P1) continue;
          let dir = [0, -1, 0]; if (q.tx != null && q.ty != null) { const T = C.onLevel(K, cf.hc, q.tx, q.ty, 0); if (T) { const v = [T[0] - P1[0], T[1] - P1[1], T[2] - P1[2]], l = Math.hypot(...v) || 1; dir = v.map((x) => x / l); } }
          out.push(C.coneLight(P1, dir, q.type === "spot" || q.type === "wall" ? clamp(+q.cone || 60, 5, 170) / 2 * Math.PI / 180 : 80 * Math.PI / 180, I, R, rgb)); continue;
        }
        if (q.pk == null) continue;   // only lights placed on the ceiling plane have a place in the room
        const P0 = C.onLevel(K, cf.hc, q.x, q.y, cf.hceil - 0.02); if (!P0) continue;
        let dir = [0, -1, 0];
        if (q.tx != null && q.ty != null) { const T = C.onLevel(K, cf.hc, q.tx, q.ty, 0); if (T) { const v = [T[0] - P0[0], T[1] - P0[1], T[2] - P0[2]], l = Math.hypot(...v) || 1; dir = v.map((x) => x / l); } }
        const half = q.type === "spot" || q.type === "wall" ? clamp(+q.cone || 60, 5, 170) / 2 * Math.PI / 180 : 80 * Math.PI / 180;
        out.push(C.coneLight(P0, dir, half, I, R, rgb));
      }
      return out;
    }
    function washWalls(F, P, LT, opts, W, H, gw, gh, blk) {
      const k = clamp(opts.wash == null ? 70 : +opts.wash, 0, 200) / 100 * 1.4, walls = wallsOf(P);
      if (!k || !P.camfit || !walls.length || !CAM()) return 0;
      const cl = wgLights(P, LT, opts.wb); if (!cl.length) return 0;
      return CAM().wallWash(F, gw, gh, P.camfit, W, H, walls, cl, k, washMask(P, gw, gh), blk);
    }
    /* 3.277.0 (S3 of claude/PROPOSAL-LIGHT-SURFACES.md): FURNITURE BLOCKS THE LIGHT - the 🛋 furniture surfaces stand on the floor where
       they meet it (the fitted floor plane, metres): a top-down height map; the floor behind them from a light is darkened (their own
       outline, soft by the light's size), and the wall wash behind them too */
    const surfMask = (P, kinds, gw, gh) => { const L2 = (P.surfaces || []).filter((q) => q && kinds.includes(q.kind) && q.mask && q.mask.b64); if (!L2.length) return null; const o = new Float32Array(gw * gh); for (const q of L2) { const m = maskGrid({ w: q.mask.w, h: q.mask.h, data: b64.from(q.mask.b64) }, gw, gh); for (let j = 0; j < o.length; j++) if (m[j] > o[j]) o[j] = m[j]; } return o; };
    const BLK = new Map();
    function furnBlockers(P, W, H, gw, gh) {
      if (!P.camfit || !CAM()) return null;
      const fs2 = (P.surfaces || []).filter((q) => q && (q.kind === "furniture" || q.kind === "object") && q.mask && q.mask.b64); if (!fs2.length) return null;
      const key = JSON.stringify([P.camfit.fov, P.camfit.tilt, P.camfit.hc, P.camfit.hceil, fs2.map((q) => q.mask.b64.length + ":" + q.mask.b64.slice(0, 40)), W, H, gw, gh]);
      if (BLK.has(key)) return BLK.get(key);
      const B = CAM().blockers(P.camfit, W, H, surfMask(P, ["furniture", "object"], gw, gh), gw, gh, { thick: 0.6 });
      BLK.set(key, B); if (BLK.size > 8) BLK.delete(BLK.keys().next().value); return B;
    }
    /** 3.278.0 (L6): with the fitted room the sun is a direction in it - what stands on the ground throws its shadow exactly away from it,
     *  the walls facing it catch it */
    function sun3d(F, P, opts, W, H, gw, gh, blk) {
      const sun = P.sun, C = CAM(); if (!sun || sun.on === false || !P.camfit || !C) return 0;
      const S0 = sunState(sun); if (!S0.I) return 0;
      const S = C.sunDir(S0.el, S0.az), rgb = (opts.wb ? wbRGB(S0.kelvin, opts.wb) : kelvinRGB(S0.kelvin)).map((v) => v / 255);
      const k = clamp(opts.fshadow == null ? 85 : +opts.fshadow, 0, 150) / 100;
      let n = 0;
      if (blk && opts.shadows !== false) n += C.sunShade(F, gw, gh, P.camfit, W, H, S, S0.I * 1.25, rgb, blk, k, surfMask(P, ["floor", "rug"], gw, gh));
      const walls = wallsOf(P); if (walls.length && !roomOf(P)) n += C.sunWalls(F, gw, gh, P.camfit, W, H, walls, S, S0.I * 0.6, rgb, clamp(opts.wash == null ? 70 : +opts.wash, 0, 200) / 100, washMask(P, gw, gh), opts.shadows !== false ? blk : null);
      return n;
    }
    /** 3.284.0 (B4 / L7 of claude/PROPOSAL-LIGHTS-TOOL.md): DAYLIGHT IN THROUGH THE WINDOWS of the 📦 box - each glass opening a soft
     *  area light from the sky (all day), and with the ☀ sun on its patch thrown into the room along the sun's direction (pcopenings
     *  daylight). 🪟 Daylight (opts.daylight, 100) sets how much; the sun's walls then come only through the windows (sun3d) */
    function daylightIn(F, P, opts, W, H, gw, gh, blk, alb) {
      const room = roomOf(P); if (!room) return 0;
      const k = clamp(opts.daylight == null ? 100 : +opts.daylight, 0, 300) / 100; if (!k) return 0;
      const s0 = P.sun && P.sun.on !== false ? sunState(P.sun) : null, C3 = CAM(), rgbOf = (K) => (opts.wb ? wbRGB(K, opts.wb) : kelvinRGB(K)).map((v) => v / 255);
      const sky = { I: 6 * (s0 ? 0.6 + clamp(+P.sun.sky || 0, 0, 100) / 100 : 1), rgb: rgbOf(7500) }, sun = s0 && s0.I > 0 ? { S: C3.sunDir(s0.el, s0.az), I: s0.I * 1.2, rgb: rgbOf(s0.kelvin) } : null;
      return OP().daylight(F, gw, gh, room.cam, W, H, room.box, room.ops, { sky, sun, k, B: blk && opts.shadows !== false ? blk : null, bounce: clamp(opts.dayBounce == null ? 60 : +opts.dayBounce, 0, 200) / 100, alb: alb || null }).cells;
    }
    /** 3.293.0 (L8 of claude/PROPOSAL-LIGHTS-TOOL.md): 🌳 DAPPLED LIGHT THROUGH TREES - each region of params.dapples (drawn as a
     *  selection) shaded and lit by soft spots stretched along the ☀ sun's shadow direction, + shafts (pcdapple.js apply). The sun's
     *  colour (📷 WB) and strength when it is on; 5200 K overhead light without it. -> spots drawn */
    const DMASK = new Map();
    /** the bar's 🌳 part: ＋ selection always; the picked region's settings when there are any */
    function dapBar() {
      const L2 = LP().dapples || [], DP = root.PCDapple; let h = `<span class="sep"></span><button class="ghost" data-lt="dapAdd" title="🌳 Dappled light through trees: select where the light comes through the leaves (lasso, brush select …), then this">🌳 ＋ selection</button>`;
      if (!L2.length || !DP) return h;
      if (!(st.dap >= 0 && st.dap < L2.length)) st.dap = L2.length - 1;
      const D = DP.tidy(L2[st.dap]), f = (k, lab, step, tip) => `<label title="${tip}">${lab} <input type="number" data-lt="dap_${k}" value="${D[k]}" min="${DP.RANGE[k][0]}" max="${DP.RANGE[k][1]}" step="${step}" style="width:58px"></label>`;
      if (L2.length > 1) h += `<select data-lt="dapPick" title="Which 🌳 region">${L2.map((_, i) => `<option value="${i}"${i === st.dap ? " selected" : ""}>🌳 ${i + 1}</option>`).join("")}</select>`;
      return h + f("strength", "Strength", 5, "How bright the spots of sunlight are") + f("count", "Particles", 10, "How many spots of light come through the leaves") + f("size", "Size %", 0.1, "Each spot's size (% of the picture's width)")
        + f("feather", "Feather", 5, "How soft each spot's edge is") + f("shade", "Shade", 5, "How dark it is under the leaves (between the spots)") + f("shafts", "Shafts", 5, "Shafts of light through the canopy toward the sun (0 = none)")
        + `<label title="🍃 Leaves: a tree layer - the spots fall where its leaves let light through (its holes, or the bright sky seen between them), laid over the region like a stencil (— = scattered)">🍃 <select data-lt="dapTree"><option value="">—</option>${S.layers.filter((x) => x.type !== "adjust" && !isLL(x)).map((x) => `<option value="${esc(String(x.id))}"${String(L2[st.dap].tree || "") === String(x.id) ? " selected" : ""}>${esc(x.name || "layer")}</option>`).join("")}</select></label>`
        + `<button class="ghost" data-lt="dapDel" title="Remove this 🌳 region">🗑</button>`;
    }
    /* ---- 3.295.0 (L6 part 2 of claude/PROPOSAL-LIGHTS-TOOL.md): 🧱 DRAWN SUN BLOCKERS - boxes / walls / houses drawn on the ground
       (pcblockers.js), stamped into the furniture's ground height grid so the ☀ sun's shadows (sun3d), the window daylight and the floor
       shading all see them; a see-through wireframe while the light tools are on */
    const BKm = () => root.PCBlockers || null;
    function allBlockers(P, W, H, gw, gh) { const B0 = furnBlockers(P, W, H, gw, gh), K = BKm(); return K && P.camfit && (P.blockers || []).length ? K.stamp(P.blockers, B0) : B0; }
    let blkArm = null;   // "box" | "wall" | "house": the next press on the ground draws one
    /** the ground (y 0) under a point of the picture -> [x, z] (m) or null (above the horizon / no camera) */
    function groundAt(fx, fy) { const cf = LP().camfit, C = CAM(); if (!cf || !C) return null; const g = C.onLevel(C.camOf(cf, S.w, S.h), cf.hc, fx / S.w, fy / S.h, 0); return g ? [Math.round(g[0] * 100) / 100, Math.round(g[2] * 100) / 100] : null; }
    function blkStart(kind) {
      if (!begin() || !BKm()) return false; if (!st.L) { sync("💡 new light layer"); if (!st.L) return false; }
      ensureCam(st.L); blkArm = kind; S.lightGridShow = true; E.drawOverlay(); E.renderOptions();
      say(`${BKm().KINDS[kind].label}: press on the GROUND and drag its ${kind === "wall" ? "line" : "corners"} (a click = a standard one there) - it stands in the sun's way, never shows in the picture`); return true;
    }
    function blkSet(k, v) { if (!st || !st.L) return; const i = st.blk; setP(st.L, (Q) => { const L2 = (Q.blockers || []).slice(); if (!L2[i]) return Q; L2[i] = Object.assign({}, L2[i], { [k]: v }); return Object.assign(Q, { blockers: L2 }); }, "🧱 " + k); E.drawOverlay(); }
    function blkDel() { if (!st || !st.L) return; const i = st.blk; setP(st.L, (Q) => Object.assign(Q, { blockers: (Q.blockers || []).filter((_, j) => j !== i) }), "🧱 a blocker removed"); st.blk = Math.max(0, i - 1); E.renderOptions(); E.drawOverlay(); }
    /** 3.296.0: the picked blocker's handles on the canvas -> [{part, x, y}] (px) */
    function blkPx() {
      const P = LP(), cf = P.camfit, C = CAM(), q = (P.blockers || [])[st.blk]; if (!q || !cf || !C || !BKm()) return [];
      const K = C.camOf(cf, S.w, S.h), pj = (w) => { const c = C.toCam(K, w, cf.hc); if (!(c[2] > 1e-3)) return null; const p = C.project(K, c); return [p[0] * S.w, p[1] * S.h]; }, H2 = BKm().handles(q), out = [];
      H2.corners.forEach((w, c) => { const p = pj(w); if (p) out.push({ part: "c" + c, x: p[0], y: p[1] }); });
      for (const part of ["centre", "top"]) { const p = pj(H2[part]); if (p) out.push({ part, x: p[0], y: p[1] }); }
      return out;
    }
    function blkHit(fx, fy) {
      const P = LP(); if (!((P.blockers || []).length) || !P.camfit) return false;
      const t = 10 / (S.zoom || 1), hp = blkPx().find((q) => Math.hypot(q.x - fx, q.y - fy) <= t); if (!hp) return false;
      const q0 = clone(P.blockers[st.blk]), H2 = blkPx(), c = H2.find((q) => q.part === "centre"), tp = H2.find((q) => q.part === "top");
      const full = (+q0.h || 0) + (q0.kind === "house" ? +q0.ridge || 0 : 0), ppm = c && tp ? Math.max(1e-3, (c.y - tp.y) / Math.max(0.1, full)) : 20;
      drag = { k: "blkE", part: hp.part, q0, g0: groundAt(fx, fy), y0: fy, ppm, full }; st.fast = true; E.drawOverlay(); return true;
    }
    function blkDrag(fx, fy) {
      const P = LP(), i = st.blk; if (!(P.blockers || [])[i]) return;
      let q;
      if (drag.part === "top") q = BKm().edit(drag.q0, "top", null, drag.full + (drag.y0 - fy) / drag.ppm);
      else { const g = groundAt(fx, fy); if (!g) return; q = drag.part === "centre" ? (drag.g0 ? BKm().edit(drag.q0, "centre", [g[0] - drag.g0[0], g[1] - drag.g0[1]]) : null) : BKm().edit(drag.q0, drag.part, g); }
      if (!q) return; drag.moved = true;
      E.liveSet(st.L, (x) => { const L2 = (x.adj.params.blockers || []).slice(); L2[i] = q; x.adj.params = Object.assign({}, x.adj.params, { blockers: L2 }); });
      sync(null, false); E.drawOverlay();
    }
    /** the bar's 🧱 part */
    function blkBar() {
      const K = BKm(); if (!K) return "";
      const L2 = LP().blockers || [];
      let h = `<span class="sep"></span>` + ["box", "wall", "house"].map((k) => `<button class="${blkArm === k ? "" : "ghost"}" data-lt="blkArm_${k}" title="${K.KINDS[k].label}: drawn on the ground (drag its ${k === "wall" ? "line" : "corners"}; a click = a standard one) - it throws the ☀ sun's shadow and stops the light, never shows in the picture">＋ ${K.KINDS[k].label}</button>`).join("");
      if (!L2.length) return h;
      if (!(st.blk >= 0 && st.blk < L2.length)) st.blk = L2.length - 1;
      const q = L2[st.blk];
      if (L2.length > 1) h += `<select data-lt="blkPick" title="Which 🧱 blocker">${L2.map((x, i) => `<option value="${i}"${i === st.blk ? " selected" : ""}>${K.KINDS[x.kind] ? K.KINDS[x.kind].label.split(" ")[0] : "🧱"} ${i + 1}</option>`).join("")}</select>`;
      h += `<label title="Its height (m)">H m <input type="number" data-lt="blk_h" value="${q.h}" min="0.1" max="200" step="0.1" style="width:52px"></label>`;
      if (q.kind === "house") h += `<label title="The roof's ridge above the walls (m) - 0 = a flat roof">Ridge m <input type="number" data-lt="blk_ridge" value="${q.ridge || 0}" min="0" max="50" step="0.1" style="width:52px"></label>`;
      return h + `<button class="ghost" data-lt="blkDel" title="Remove this blocker">🗑</button>`;
    }
    /** 3.294.0: the layers standing in front of the light layer (all their alpha, W x H 0..255) - null without any */
    function frontHide(fronts, W, H) {
      const L2 = (fronts || []).filter((f) => f && f.canvas); if (!L2.length) return null;
      const out = new Uint8Array(W * H);
      for (const f of L2) { let d; try { d = f.canvas.getContext("2d").getImageData(0, 0, W, H).data; } catch (e) { continue; } for (let j = 0, i = 3; j < out.length; j++, i += 4) if (d[i] > out[j]) out[j] = d[i]; }
      return out;
    }
    /** 3.294.0: a 🍃 Leaves layer's gaps (pcdapple gapsOf) - from its picture in front (fronts) or its own canvas below; kept by a hash of
     *  a small copy, so painting the tree changes them */
    const GAPS = new Map();
    function treeGaps(id, fronts, W, H) {
      const f = (fronts || []).find((x) => String(x.id) === String(id)), L = S.layers.find((x) => String(x.id) === String(id));
      let src = f ? f.canvas : L && L.canvas ? L.canvas : null; if (!src || !root.PCDapple) return null;
      const k = Math.min(1, 240 / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)), c = doc.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"); try { g.drawImage(src, f ? 0 : +(L.x || 0) * k, f ? 0 : +(L.y || 0) * k, (src.width || W) * k, (src.height || H) * k); } catch (e) { return null; }
      const d = g.getImageData(0, 0, w, h).data, key = id + ":" + hash(d);
      if (GAPS.has(key)) return GAPS.get(key);
      const G = root.PCDapple.gapsOf(d, w, h); GAPS.set(key, G); if (GAPS.size > 8) GAPS.delete(GAPS.keys().next().value); return G;
    }
    function dappleIn(px, P, opts, W, H, hide, fronts) {
      const DP = root.PCDapple, list = P.dapples || []; if (!DP || !list.length) return 0;
      const s0 = P.sun && P.sun.on !== false ? sunState(P.sun) : null;
      const sun = s0 ? { el: Math.max(5, s0.el), az: s0.az, rgb: opts.wb ? wbRGB(s0.kelvin, opts.wb) : kelvinRGB(s0.kelvin), I: clamp(s0.I, 0.15, 1.5) } : { el: 70, az: 20, rgb: opts.wb ? wbRGB(5200, opts.wb) : kelvinRGB(5200), I: 1 };
      let n = 0;
      for (const q of list) {
        if (!q || !q.mask || !q.mask.b64) continue;
        let M = DMASK.get(q.mask.b64); if (!M) { M = { w: q.mask.w, h: q.mask.h, data: unpackMaskB64(q.mask.b64) }; DMASK.set(q.mask.b64, M); if (DMASK.size > 12) DMASK.delete(DMASK.keys().next().value); }
        const G = q.tree ? treeGaps(q.tree, fronts, W, H) : null;   // 3.294.0: 🍃 the spots where the tree's leaves let light through
        n += DP.apply(px, W, H, Object.assign(DP.tidy(q), { M, id: q.id, G }), sun, doc, hide);
      }
      return n;
    }
    /** 3.293.0: ＋ a 🌳 region from the selection (any selection tool - lasso, brush select …) on the light layer; dapSet changes the
     *  picked one's setting (one undo step); dapDel removes it */
    function dapAdd() {
      if (!begin() || !st.L) { say("🌳 open the light tools on a 💡 Lighting layer first"); return false; }
      if (!(S.sel && S.selCount)) { say("🌳 select where the light comes through the trees first (the lasso or the brush select), then 🌳 ＋ selection"); return false; }
      const m = maskFromSel(S.sel, S.w, S.h, 256), id = "dp" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      setP(st.L, (Q) => Object.assign(Q, { dapples: (Q.dapples || []).concat([Object.assign({ id }, root.PCDapple ? root.PCDapple.DEFAULTS : {}, { mask: { w: m.w, h: m.h, b64: packMaskB64(m.data) } })]) }), "🌳 dappled light");
      st.dap = (LP().dapples || []).length - 1; E.renderOptions();
      say("🌳 dappled light in the selection - Particles (how many spots), Size, Feather, Shade under the leaves, Shafts toward the sun; the ☀ sun's angle stretches the spots"); return true;
    }
    function dapSet(k, v) { if (!st || !st.L) return; const i = st.dap; setP(st.L, (Q) => { const L2 = (Q.dapples || []).slice(); if (!L2[i]) return Q; L2[i] = Object.assign({}, L2[i], { [k]: v }); return Object.assign(Q, { dapples: L2 }); }, "🌳 " + k); }
    function dapDel() { if (!st || !st.L) return; const i = st.dap; setP(st.L, (Q) => Object.assign(Q, { dapples: (Q.dapples || []).filter((_, j) => j !== i) }), "🌳 no dappled light"); st.dap = Math.max(0, i - 1); E.renderOptions(); }
    /** 3.292.0 (L7 rest of claude/PROPOSAL-LIGHTS-TOOL.md): THE SUN'S BEAM in the air between each sunlit 🪟 window and its patch - a
     *  soft haze (the opening's outline at 28 steps along the light, each faint, added: brighter where you look along it) blurred by
     *  Feather, + its dust: specks lit in the beam (✨ Particles, the same ones each time). Screen-blended over the lit picture.
     *  opts.beam % (0 = none), opts.dust (specks per window), opts.beamSoft (px) -> how many beams */
    /** 3.296.0: how far off the camera the 🛋 furniture / objects stand, per cell (gw x gh; Infinity where there is none): each column
     *  of their mask at the distance of its foot on the floor (cached per mask + camera) */
    const FDC = new Map();
    function furnDepth(P, W, H) {
      if (!P.camfit || !CAM()) return null;
      const fs2 = (P.surfaces || []).filter((q) => q && (q.kind === "furniture" || q.kind === "object") && q.mask && q.mask.b64); if (!fs2.length) return null;
      const { gw, gh } = gridOf(W, H, 256), cf = P.camfit, key = JSON.stringify([cf.fov, cf.tilt, cf.hc, fs2.map((q) => q.mask.b64.length + ":" + q.mask.b64.slice(0, 40)), gw, gh]);
      if (FDC.has(key)) return FDC.get(key);
      const M = surfMask(P, ["furniture", "object"], gw, gh), C = CAM(), K = C.camOf(cf, W, H), D2 = new Float32Array(gw * gh).fill(Infinity);
      if (M) for (let i = 0; i < gw; i++) for (let j = gh - 1; j >= 0; j--) {
        if (!(M[j * gw + i] > 0.5)) continue; let j0 = j; while (j0 > 0 && M[(j0 - 1) * gw + i] > 0.5) j0--;
        const G = C.onLevel(K, cf.hc, (i + 0.5) / gw, Math.min(1, (j + 1) / gh), 0), z = G ? C.toCam(K, G, cf.hc)[2] : Infinity;
        for (let jj = j0; jj <= j; jj++) D2[jj * gw + i] = z; j = j0;
      }
      const out = { gw, gh, D: D2 }; FDC.set(key, out); if (FDC.size > 6) FDC.delete(FDC.keys().next().value); return out;
    }
    function beamIn(px, P, opts, W, H, hide) {
      const room = roomOf(P), kb = clamp(opts.beam == null ? 50 : +opts.beam, 0, 200) / 100, nd = Math.round(clamp(opts.dust == null ? 300 : +opts.dust, 0, 3000));
      if (!room || (!kb && !nd) || !P.sun || P.sun.on === false) return 0;
      const s0 = sunState(P.sun); if (!(s0.I > 0) || !(s0.el > 0)) return 0;
      const B = OP().beams(room.box, room.ops, CAM().sunDir(s0.el, s0.az)); if (!B.length) return 0;
      const kd = clamp(opts.daylight == null ? 100 : +opts.daylight, 0, 300) / 100; if (!kd) return 0;
      const rgb = (opts.wb ? wbRGB(s0.kelvin, opts.wb) : kelvinRGB(s0.kelvin)).map((v) => Math.round(v)), soft = clamp(opts.beamSoft == null ? 8 : +opts.beamSoft, 0, 80) * Math.max(W, H) / 1000;
      const c = doc.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
      const I = Math.min(1.5, s0.I) * kd, NS = 28, FD = furnDepth(P, W, H), fdAt = (x, y) => FD.D[Math.min(FD.gh - 1, Math.floor(y * FD.gh / H)) * FD.gw + Math.min(FD.gw - 1, Math.floor(x * FD.gw / W))];
      for (const bm of B) {
        g.globalCompositeOperation = "source-over"; g.filter = "none"; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "lighter";   // 3.296.0: each beam on its own (its own depth behind the furniture)
        const zs = [];
        if (kb > 0) {
          if (soft > 0.5) g.filter = "blur(" + soft.toFixed(1) + "px)";
          for (const sl of OP().slices(room.cam, W, H, bm, NS)) {
            zs.push(sl.pts.reduce((a, q) => a + q[2], 0) / 4);
            const a = clamp(kb * I * 1.1 / NS * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, sl.s * 1.15))), 0, 1);   // eases in from the glass, out at the patch
            g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(4)})`; g.beginPath(); sl.pts.forEach((q, i) => (i ? g.lineTo(q[0] * W, q[1] * H) : g.moveTo(q[0] * W, q[1] * H))); g.closePath(); g.fill();
          }
          g.filter = "none";
        }
        if (nd) {
          const n = Math.round(nd * clamp(0.5 + 0.5 * kb, 0.3, 1.5));
 for (const d of OP().dust(room.cam, W, H, bm, n, bm.op.id)) {
            if (FD && fdAt(d[0] * W, d[1] * H) < d[2]) continue;   // 3.296.0: a speck behind the furniture is hidden by it
            const r = clamp(0.012 * Math.max(W, H) / 100 / Math.max(0.3, d[2]) * 4, 0.6, 3.5), x = d[0] * W, y = d[1] * H, a = clamp(d[3] * I * 0.9, 0, 1);
            const gr = g.createRadialGradient(x, y, 0, x, y, r * 2); gr.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`); gr.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
            g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
          }
        }
        if (!zs.length) { const m = OP().slices(room.cam, W, H, bm, 3); for (const sl of m) zs.push(sl.pts.reduce((a, q) => a + q[2], 0) / 4); }
        const zb = zs.length ? zs.slice().sort((a, b2) => a - b2)[zs.length >> 1] : Infinity;   // the beam's middle distance
        const b = g.getImageData(0, 0, W, H).data;
        for (let i = 0; i < px.length; i += 4) {
          const h = hide ? 1 - hide[i >> 2] / 255 : 1; if (!h) continue;   // 3.294.0: not over the layers in front
          if (FD) { const j = i >> 2; if (fdAt(j % W, (j / W) | 0) < zb) continue; }   // 3.296.0: nor over the furniture standing nearer than the beam
          for (let k = 0; k < 3; k++) { const v = b[i + k] * h; if (v) px[i + k] = 255 - ((255 - px[i + k]) * (255 - v)) / 255; }
        }
      }
      return B.length;
    }
    /** the sky dome on the canvas: a half sphere standing on the fitted floor in the picture's perspective -> {K, C (its centre), r} */
    function dome() {
      const P = LP(), cf = P.camfit, C3 = CAM(); if (!cf || !C3) return null;
      const K = C3.camOf(cf, S.w, S.h), yh = C3.horizonOf(K), c = C3.onLevel(K, cf.hc, 0.5, clamp(yh + (1 - yh) * 0.55, 0, 0.98), 0); if (!c) return null;
      return { K, cf, C: c, r: Math.max(0.3, 0.32 * Math.hypot(c[0], c[2])) };
    }
    const dpt = (d, w) => CAM().project(d.K, CAM().toCam(d.K, w, d.cf.hc));
    function domeSun(d) { const s0 = sunState(st.sun), Sd = CAM().sunDir(s0.el, s0.az); return [d.C[0] + Sd[0] * d.r, d.C[1] + Sd[1] * d.r, d.C[2] + Sd[2] * d.r]; }
    /** a point on the canvas -> the sun's el / az on the dome (the ray met by the sphere; outside it = on the horizon toward the point) */
    function domeAt(d, fx, fy) {
      const C3 = CAM(), R = C3.ray(d.K, fx / S.w, fy / S.h), D = [R[0], R[1] * d.K.up[1] + R[2] * d.K.up[2], R[1] * d.K.fw[1] + R[2] * d.K.fw[2]], O = [0, d.cf.hc, 0];
      const oc = [O[0] - d.C[0], O[1] - d.C[1], O[2] - d.C[2]], a = D[0] * D[0] + D[1] * D[1] + D[2] * D[2], b = 2 * (oc[0] * D[0] + oc[1] * D[1] + oc[2] * D[2]), c = oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2] - d.r * d.r, disc = b * b - 4 * a * c;
      let Pp = null;
      if (disc >= 0) { for (const t of [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)]) { const q = [O[0] + D[0] * t, O[1] + D[1] * t, O[2] + D[2] * t]; if (t > 0 && q[1] >= d.C[1] - 1e-6) { Pp = q; break; } } }
      if (!Pp) { const g = C3.onLevel(d.K, d.cf.hc, fx / S.w, fy / S.h, d.C[1]); const v = g ? [g[0] - d.C[0], 0, g[2] - d.C[2]] : [D[0], 0, D[2]], l = Math.hypot(v[0], v[2]) || 1; Pp = [d.C[0] + v[0] / l * d.r, d.C[1], d.C[2] + v[2] / l * d.r]; }
      return C3.elAz([(Pp[0] - d.C[0]) / d.r, (Pp[1] - d.C[1]) / d.r, (Pp[2] - d.C[2]) / d.r]);
    }
    function shadeFloor(F, P, LT, opts, W, H, gw, gh, blk) {
      const k = clamp(opts.fshadow == null ? 85 : +opts.fshadow, 0, 150) / 100;
      if (!blk || !k || opts.shadows === false) return 0;
      const cl = wgLights(P, LT, opts.wb); if (!cl.length) return 0;
      return CAM().floorShade(F, gw, gh, P.camfit, W, H, cl, blk, k, surfMask(P, ["floor", "rug"], gw, gh), 0.12);
    }
    /** a wall grid as a plane (for placing / drawing on it) */
    const WPC = new Map();
    function wallPl(g) { if (!g || !g.pts) return null; const key = JSON.stringify(g.pts); let pl = WPC.get(key); if (pl === undefined) { pl = planeOf({ pts: g.pts }); WPC.set(key, pl); if (WPC.size > 30) WPC.delete(WPC.keys().next().value); } return pl; }
    /** the wall grid under (x, y) (0..1) -> {i, u, v} or null */
    function wallHit(x, y) {
      for (const g of wallsOf(LP())) { const pl = wallPl(g), uv = pl ? toPlane(pl, x, y) : null; if (uv && uv[0] >= 0 && uv[0] <= 1 && uv[1] >= 0 && uv[1] <= 1) return { i: g.i, face: g.face, u: Math.round(uv[0] * 1e4) / 1e4, v: Math.round(uv[1] * 1e4) / 1e4 }; }
      return null;
    }
    function camDragEnd(was) {
      if (!st.L) return;
      if (was.k === "gc") { E.commitLive("📷 a grid's corner"); st.lastP = st.L.adj.params; E.drawOverlay(); return; }
      if (was.hy == null) { E.drawOverlay(); return; }
      const cf = LP().camfit || {}, C = CAM();
      setCamera(st.L, "tilt", Math.round(C.tiltAt(C.camera({ fov: cf.fov, W: S.w, H: S.h }), was.hy) * 10) / 10, { keepLens: true });
      E.renderOptions();
    }
    /** put a light where (fx, fy) is - on the plane (pu, pv) when it is on it; its target moves with it, its drop scaled by the
     *  plane's size there (a light pushed further away keeps aiming the same way, its cone smaller) */
    function placeAt(L, fx, fy) {
      if (L.on && boxOf(LP()) && LP().camfit) {   // 3.280.0 (B2): on the box - it slides over its face, its offset kept
        const h = RB().hitOn(LP().box, camNow(LP()), S.w, S.h, L.on.face, +L.on.off || 0, clamp(fx / S.w, -0.5, 1.5), clamp(fy / S.h, -0.5, 1.5)); if (!h) return false;
        L.on = Object.assign({}, L.on, { u: clamp(h.u, 0, 1), v: clamp(h.v, 0, 1) }); placeOn([L], LP()); return true;
      }
      const x0 = L.x, y0 = L.y, wgp = L.wg ? wallPl((LP().grids || [])[L.wg.i]) : null, pl = !wgp && L.pu != null ? PLn() : null; let nx = clamp(fx / S.w, -0.5, 1.5), ny = clamp(fy / S.h, -0.5, 1.5), k = 1;
      if (wgp) {   // 3.276.0: a wall light slides along its wall (kept on its grid)
        const uv = toPlane(wgp, nx, ny); if (!uv) return false;
        const u = clamp(uv[0], 0, 1), v = clamp(uv[1], 0, 1), J = planeJ(wgp, u, v); L.wg = Object.assign({}, L.wg, { u: Math.round(u * 1e4) / 1e4, v: Math.round(v * 1e4) / 1e4 }); nx = J.x; ny = J.y;
      } else if (pl) {
        const uv = toPlane(pl, nx, ny); if (!uv) return false;
        const k0 = planeJ(pl, L.pu, L.pv).k, J = planeJ(pl, uv[0], uv[1]); L.pu = uv[0]; L.pv = uv[1]; nx = J.x; ny = J.y; k = k0 > 1e-6 ? J.k / k0 : 1;
      } else { nx = clamp(nx, 0, 1); ny = clamp(ny, 0, 1); }
      if (L.tx != null) { L.tx = nx + (L.tx - x0) * k; L.ty = ny + (L.ty - y0) * k; }
      if (L.x2 != null) { L.x2 = clamp(L.x2 + nx - x0, 0, 1); L.y2 = clamp(L.y2 + ny - y0, 0, 1); }
      L.x = nx; L.y = ny; return true;
    }
    /** the plane changed (a corner dragged): its lights follow it */
    function replane() { const pl = PLn(); if (!pl) return; for (const L of st.lights) if (L.pu != null) { const J = planeJ(pl, L.pu, L.pv), dx = J.x - L.x, dy = J.y - L.y; if (L.tx != null) { L.tx += dx; L.ty += dy; } L.x = J.x; L.y = J.y; } }
    function setPlane(on) {
      if (!begin()) return;
      if (on === "remove") { for (const L of st.lights) { delete L.pu; delete L.pv; } st.plane = null; sync("📐 no light plane", true); E.renderOptions(); return; }
      if (!st.plane) { st.plane = { pts: clone(PLANE0), show: true }; say("📐 a light plane (a ceiling): drag its four corners onto the ceiling's corners / lines - lights put on it stay on it, smaller and flatter further away"); }
      else st.plane.show = on == null ? st.plane.show === false : !!on;
      sync("📐 light plane", true); E.renderOptions();
    }
    function onPlane(L, on) {   // right-click ▸ 📐 On the plane
      const pl = PLn(); if (!pl) return;
      if (on) { const uv = toPlane(pl, L.x, L.y); if (!uv) { say("📐 that light is past the plane's horizon"); return; } L.pu = uv[0]; L.pv = uv[1]; } else { delete L.pu; delete L.pv; }
      sync(on ? "📐 on the plane" : "📐 off the plane", true);
    }
    const endXY = (L) => [(L.x2 == null ? L.x + (L.len || 0.18) : L.x2) * S.w, (L.y2 == null ? L.y : L.y2) * S.h];
    /** 3.270.0: where a sign light's marker is - the middle of its layer (as last drawn), else where it was put */
    const signXY = (L) => { const b = signAt.get(String(L.layer)); return b ? [(b.cx + (+L.ox || 0)) * S.w, (b.cy + (+L.oy || 0)) * S.h] : [L.x * S.w, L.y * S.h]; };   // 3.296.0: + its offset (the light moved off the sign)
    function hitAt(x, y) {
      if (!st) return null; const t = tol();
      const dm = st.sun && st.sun.on !== false && lightShown() ? dome() : null;   // 3.278.0 (L6): the sun on its sky dome
      if (dm) { const p0 = dpt(dm, domeSun(dm)); if (p0 && Math.hypot(p0[0] * S.w - x, p0[1] * S.h - y) <= t * 1.4) return { k: "dome" }; }
      else if (st.sun && st.sun.on !== false && Math.hypot(...sunXY(st.sun).map((v, i) => v - [x, y][i])) <= t * 1.4) return { k: "sun" };
      const BX = boxOf(LP());
      if (BX && gridsOn() && LP().camfit) { const P = RB().cornersPx(BX, camNow(LP()), S.w, S.h); for (let c = 7; c >= 0; c--) { const q = P[c]; if (q && Math.hypot(q[0] * S.w - x, q[1] * S.h - y) <= t * 1.1) return { k: "bc", c }; } }   // 3.279.0: 📦 the box's corners
      if (planeShown() && !BX) for (let c = 0; c < 4; c++) { const q = st.plane.pts[c]; if (Math.hypot(q[0] * S.w - x, q[1] * S.h - y) <= t) return { k: "pc", c }; }   // 3.271.0: the plane's corners
      if (gridsOn() && !BX) { const G = LP().grids || []; for (let g = 0; g < G.length; g++) { if (G[g].kind === "ceiling" && st.plane) continue; for (let c = 0; c < 4; c++) { const q = G[g].pts[c]; if (Math.hypot(q[0] * S.w - x, q[1] * S.h - y) <= t) return { k: "gc", g, c }; } } }   // 3.275.0: a fitted grid's corner
      for (let i = st.lights.length - 1; i >= 0; i--) {
        const L = st.lights[i];
        if (L.type === "sign") { const [sx, sy] = signXY(L); if (Math.hypot(sx - x, sy - y) <= t * 1.2) return { k: "light", i }; continue; }
        if (i === st.sel && L.type !== "line") { const G = gizmo(L.x * S.w, L.y * S.h, 40 / (S.zoom || 1)); for (const a of ["x", "y", "z"]) if (Math.hypot(G[a][0] - x, G[a][1] - y) <= t * 0.8) return { k: "g" + a, i }; }   // the picked light's gizmo first
        if ((L.type === "spot" || L.type === "wall") && Math.hypot(aimXY(L)[0] - x, aimXY(L)[1] - y) <= t * 0.8) return { k: "aim", i };
        if (L.type === "line" && Math.hypot(endXY(L)[0] - x, endXY(L)[1] - y) <= t) return { k: "end", i };
        if (Math.hypot(L.x * S.w - x, L.y * S.h - y) <= t) return { k: "light", i };
      }
      const cf = LP().camfit; if (gridsOn() && cf && cf.horizon != null && Math.abs(cf.horizon * S.h - y) <= t * 0.6) return { k: "hz" };   // 3.275.0: the horizon line - dragged = the camera's tilt
      return null;
    }
    const sunFrom = (x, y) => { st.sun.horizon = Math.round(clamp((x / S.w - 0.5) * 200, -180, 180)); st.sun.height = Math.round(clamp((1 - y / (S.h * 0.5)) * 90, 0, 90)); st.sun.byTime = false; };
    /** 3.270.0 (L5): the 🪧 tool's click - the layer under it is the sign (a light on it, or the one it has picked) */
    /** 3.286.0 (Tim: "the backlight tool doesn't work"): the click had to land ON a letter's pixels - inside a C, between the strokes
     *  of an A or on the wall next to them it found the background ("fills the picture") and nothing happened. Now: the layer under the
     *  pointer when it has see-through round it (text, a shape, a 3D layer, a cut-out); else the topmost such layer whose drawn box holds
     *  the point; else the active (selected) layer when it is one */
    function inkBox(L) {   // what a layer draws: its box (a 96 px look) + whether it fills the picture
      const c = L && L.canvas; if (!c || !c.width) return null;
      const k = Math.min(1, 96 / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k)), t = doc.createElement("canvas"); t.width = w; t.height = h;
      const g = ctx(t); g.drawImage(c, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1, full = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3]; if (a > 250) full++; if (a > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      const b = x1 < 0 ? null : { x0: x0 / k, y0: y0 / k, x1: (x1 + 1) / k, y1: (y1 + 1) / k, full: full > 0.97 * w * h };
      return b;
    }
    const signable = (L) => !!(L && !isLL(L) && L.type !== "group" && L.type !== "adjust" && !L.control && D.shown(S.layers, L) && inkBox(L) && !inkBox(L).full);
    function signLayerAt(fx, fy) {
      const i = E.layerAt ? E.layerAt(Math.round(fx), Math.round(fy)) : -1, under = i >= 0 ? S.layers[i] : null;
      if (signable(under)) return under;
      const pad = 6 / (S.zoom || 1), A = E.layer();
      if (signable(A)) { const b = inkBox(A); if (fx >= b.x0 - pad && fx <= b.x1 + pad && fy >= b.y0 - pad && fy <= b.y1 + pad) return A; }
      for (let k = S.layers.length - 1; k >= 0; k--) { const L = S.layers[k]; if (!signable(L)) continue; const b = inkBox(L); if (fx >= b.x0 - pad && fx <= b.x1 + pad && fy >= b.y0 - pad && fy <= b.y1 + pad) return L; }
      return signable(A) ? A : under;
    }
    function signDown(fx, fy, P) {
      const SL = signLayerAt(fx, fy), i = SL ? S.layers.indexOf(SL) : -1;
      if (!SL || isLL(SL)) { say("🪧 click a sign - a text, shape or picture layer with see-through round it - to backlight it"); return true; }
      const k = st.lights.findIndex((q) => q.type === "sign" && String(q.layer) === String(SL.id));
      if (k >= 0) { st.sel = k; E.renderOptions(); E.drawOverlay(); return true; }
      if (SL.canvas) {   // a layer that fills the picture is a background, not a sign
        const t = doc.createElement("canvas"); t.width = 48; t.height = 48; const g = ctx(t); g.drawImage(SL.canvas, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data;
        let full = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 250) full++;
        if (full > 0.97 * 48 * 48) { say(`🪧 "${SL.name}" fills the picture - a sign needs see-through round it (text, a shape, a cut-out)`); return true; }
      }
      const L = Object.assign({}, P, { x: fx / S.w, y: fy / S.h, layer: SL.id, name: SL.name, kind: "sign" }); delete L.label;
      st.lights.push(L); st.sel = st.lights.length - 1; drag = null;
      sync("🪧 a sign backlight", true); E.renderOptions();
      const li = st.L ? S.layers.indexOf(st.L) : -1;
      say(`🪧 "${SL.name}" is backlit (${SIGN_MODES.halo.replace(/ \(.*/, "")}) - Mode on the top bar or right-click it: Halo / Lightbox / Edge-lit; it follows the layer when it moves`
        + (st.scope === "below" && li >= 0 && i > li ? ` · the light layer lights only the layers below - for a Lightbox / neon face put "${SL.name}" below it or set Light ▸ all layers` : ""));
      return true;
    }
    /* ---- 3.281.0 (Tim: "put the perspective grid box, viewpoint, perspective plane tools in 1 group on the left toolbar"): the room's
       construction as TOOLS of their own (the light layer's; they add no light): 📦 the room box (no box: two clicks on the back wall's
       foot; a box: drag its corners, L / W / H / Turn on the top bar), 👁 the viewpoint (a click / drag puts the horizon there = the tilt;
       lens, tilt, camera and ceiling height on the top bar), 📐 a free perspective plane (made by the first click, its corners dragged). */
    const CT = { light_box: "📦 Room box", light_view: "👁 Viewpoint", light_plane: "📐 Perspective plane" };
    function boxFree(A) {
      setP(A, (Q) => { delete Q.box; Q.camfit = Object.assign({}, Q.camfit, { from: Object.assign({}, (Q.camfit || {}).from, { box: null }) }); return Q; }, "⬚ free grids");
      if (st && st.L === A) load(A, true); say("⬚ the box is gone - its floor, ceiling and walls stay as free grids: drag any corner on its own"); E.drawOverlay(); E.renderOptions();
    }
    /** a camera of its own (the 👁 tool before any fit): what was typed, else lens 60°, level, 1.6 m, a 2.7 m room */
    function ensureCam(A) {
      if ((A.adj.params || {}).camfit) return;
      setP(A, (Q) => { const c = camNow(Q), C = CAM(), cam = Q.camera || {}, hceil = cam.hceil != null ? +cam.hceil : C.DEFAULTS.hceil, K = C.camera({ fov: c.fov, tilt: c.tilt, W: S.w, H: S.h }); Q.camfit = { fov: c.fov, focal: Math.round(C.fovToFocal(c.fov) * 1000) / 1000, tilt: c.tilt, hc: c.hc, hceil, eye: Math.round(c.hc / hceil * 1000) / 1000, horizon: Math.round(C.horizonOf(K) * 1000) / 1000, est: { fov: cam.fov == null, tilt: cam.tilt == null, hc: cam.hc == null, hceil: cam.hceil == null }, from: { view: "👁" }, walls: 0, notes: [] }; return Q; }, "👁 a viewpoint");
      if (st && st.L === A) load(A, true);
    }
    function ctDown(fx, fy) {
      if (!st.L) { sync("💡 new light layer"); if (!st.L) return; }   // the construction belongs to a 💡 Lighting layer - made now (no light in it yet)
      const A = st.L, P = LP();
      if (S.tool === "light_box") {
        if (boxOf(P)) { if (E.openings && E.openings.down(fx, fy)) { drag = { k: "op" }; return; } say("📦 drag a corner of the box onto the room's corner (Shift keeps the camera) - L / W / H / Turn on the top bar; 🚪 Door / 🪟 Window draw an opening on a wall"); return; }   // 3.284.0 (B4): an opening picked / moved / drawn
        boxDraw(A); boxClick(fx, fy); return;
      }
      if (S.tool === "light_view") { ensureCam(A); S.lightGridShow = true; drag = { k: "hz", hy: clamp(fy / S.h, 0.01, 0.99) }; E.drawOverlay(); return; }
      if (S.tool === "light_plane") {
        if (boxOf(P)) { say("📐 the box's ceiling is its light plane - ⬚ Free grids (top bar of the 📦 tool) to move each plane on its own"); return; }
        if (!st.plane) setPlane(); else if (st.plane.show === false) setPlane(true); else say("📐 drag the plane's four corners onto the ceiling's corners / lines");
      }
    }
    const tool = (id) => ({
      id, name: CT[id] || "💡 " + preset(id).label, cursor: "crosshair",
      down(e, fx, fy) {
        if (!begin()) return false;
        if (!lightShown()) { const i = S.layers.indexOf(st.L); if (i >= 0) { S.active = i; if (E.renderLayersPanel) E.renderLayersPanel(); E.refresh && E.refresh(); } say("💡 the light layer is picked again - its lights, grids and cones show (click another layer to hide them)"); E.renderOptions(); E.drawOverlay(); return true; }   // 3.278.0: hidden while another layer is active
        if (boxPick && st.L && String(st.L.id) === String(boxPick.id)) { boxClick(fx, fy); return true; }   // 3.279.0: 📦 drawn
        if (camPick != null && st.L && String(st.L.id) === String(camPick)) { const A = st.L; camPick = null; setCamera(A, "dist", { x: Math.round(fx / S.w * 1e4) / 1e4, y: Math.round(fy / S.h * 1e4) / 1e4 }); E.renderOptions(); return true; }   // 3.275.0: 📏 the point
        if (!blkArm && st.L && blkHit(fx, fy)) return true;   // 3.296.0: the picked 🧱 blocker's corners / centre / top dragged
        if (blkArm && st.L) { const g0 = groundAt(fx, fy); if (!g0) { say("🧱 press on the ground (below the horizon)"); return true; } drag = { k: "blk", kind: blkArm, a: g0, b: g0 }; E.drawOverlay(); return true; }   // 3.295.0
        const h = hitAt(fx, fy);
        if (h) { if (h.i != null) st.sel = h.i; const L0 = st.lights[h.i] || {}; drag = Object.assign({ x0: fx, y0: fy, lx: L0.x, ly: L0.y, ox0: +L0.ox || 0, oy0: +L0.oy || 0, h0: +L0.height || 0, off0: L0.on ? +L0.on.off || 0 : 0 }, h);
          if (h.k === "bc") { const P0 = LP(); Object.assign(drag, { P0, box0: clone(P0.box), cam0: camNow(P0), shift: !!(e && e.shiftKey) }); }   /* 3.279.0 */ st.fast = true; E.renderOptions(); E.drawOverlay(); return true; }
        if (CT[S.tool]) { ctDown(fx, fy); E.renderOptions(); return true; }   // 3.281.0: 📦 / 👁 / 📐 add no light
        const P = preset(S.tool);
        if (P.type === "sign") return signDown(fx, fy, P);
        if (P.type === "sun") { st.sun = Object.assign({}, PRESETS.sun, st.sun || {}, { on: true }); const dm = dome(); if (dm) { const ea = domeAt(dm, fx, fy); st.sun.height = Math.round(clamp(ea.el, 0, 90)); st.sun.horizon = Math.round(ea.az); st.sun.byTime = false; st.sun.byDate = false; drag = { k: "dome" }; } else { sunFrom(fx, fy); drag = { k: "sun" }; } }
        else {
          const L = Object.assign({}, P, { x: fx / S.w, y: fy / S.h, show: "glow" }); delete L.label; L.kind = S.tool.replace(/^light_/, ""); if (L.type === "line") { L.x2 = clamp(L.x + L.len, 0, 1); L.y2 = L.y; }
          const BXn = boxOf(LP()), OD = ON_DEF[L.kind];   // 3.280.0 (B2): with a 📦 box a ceiling / wall light goes ON it (a pendant 0.6 m below the ceiling, a sconce 8 cm off its wall)
          if (BXn && OD && LP().camfit && gridsOn()) {
            const cam = camNow(LP()), h = OD[0] === "wall" ? RB().faceAt(BXn, cam, S.w, S.h, L.x, L.y, ["back", "left", "right"]) : RB().hitOn(BXn, cam, S.w, S.h, "ceiling", OD[1], L.x, L.y);
            if (h && h.u >= 0 && h.u <= 1 && h.v >= 0 && h.v <= 1) { L.on = { face: h.face, u: h.u, v: h.v, off: OD[1] }; placeOn([L], LP()); }
          }
          const wg = !L.on && L.type === "wall" && gridsOn() ? wallHit(L.x, L.y) : null;   // 3.276.0: a wall light clicked onto a wall grid sits ON that wall
          if (wg) { L.wg = wg; L.height = Math.min(+L.height || 0, 6); }
          let k = 1; const pl = !wg && !L.on && planeShown() ? PLn() : null, uv = pl ? toPlane(pl, L.x, L.y) : null;   // 3.271.0: on the 📐 plane when it is shown
          if (uv) { L.pu = uv[0]; L.pv = uv[1]; k = clamp(planeJ(pl, uv[0], uv[1]).k, 0.1, 2); L.height = Math.min(+L.height || 0, 4); }   // flush with the plane (a ceiling light sits IN it - it throws its light down, not onto the ceiling round it)
          if (L.on && L.on.face === "ceiling" && L.type === "spot") { const f = RB().onPx(BXn, camNow(LP()), S.w, S.h, { face: "floor", u: L.on.u, v: L.on.v, off: 0 }); if (f) { L.tx = Math.round(f.x * 1e4) / 1e4; L.ty = Math.round(f.y * 1e4) / 1e4; } }   // 3.280.0: straight down onto the floor below it
          else if (L.type === "spot" || L.type === "wall") {
            const a = L.aim || [0, 1], l = Math.hypot(a[0], a[1]) || 1; let dd = (L.type === "wall" ? 0.12 : 0.28) * k;
            if (uv && L.kind === "down") { const yh = horizonY(pl, L.x), e = clamp((st.opts.eye == null ? 55 : +st.opts.eye) / 100, 0.05, 0.95); if (L.y < yh) dd = (yh - L.y) / (1 - e); }   // 3.272.0: exactly the floor under it (the plane's eye level + the eye height)
            L.tx = clamp(L.x + a[0] / l * dd * S.h / S.w, -0.5, 1.5); L.ty = clamp(L.y + a[1] / l * dd, -0.5, 1.5);
          }   // 3.271.0: a target (the white dot) - straight down from a downlight
          st.lights.push(L); st.sel = st.lights.length - 1; drag = { k: L.type === "line" ? "end" : "light", i: st.sel };
        }
        st.fast = true; sync("💡 a light", false); E.renderOptions(); return true;
      },
      move(e, fx, fy) {
        if (!st || !drag) return; const L = st.lights[drag.i];
        if (drag.k === "op") { if (E.openings) E.openings.move(fx, fy); return; }   // 3.284.0 (B4)
        if (drag.k === "blk") { const g1 = groundAt(fx, fy); if (g1) drag.b = g1; E.drawOverlay(); return; }   // 3.295.0
        if (drag.k === "blkE") { blkDrag(fx, fy); return; }   // 3.296.0
        if (drag.k === "hz" || drag.k === "gc") { camDrag(fx, fy); return; }   // 3.275.0
        if (drag.k === "bc") { if (Math.hypot(fx - drag.x0, fy - drag.y0) > 1 || drag.moved) boxDragTo(fx, fy); return; }   // 3.279.0: 📦 a corner re-solves the box + the camera
        if (drag.k === "dome") { const dm = dome(); if (dm) { const ea = domeAt(dm, fx, fy); st.sun.height = Math.round(clamp(ea.el, 0, 90)); st.sun.horizon = Math.round(ea.az); st.sun.byTime = false; st.sun.byDate = false; } }   // 3.278.0 (L6)
        else if (drag.k === "sun") sunFrom(fx, fy);
        else if (drag.k === "light" && L && L.type === "sign") {   // 3.296.0: the sign's light moves off it - its glow follows (the sign stays; the Move tool moves both)
          const dx = (fx - drag.x0) / S.w, dy = (fy - drag.y0) / S.h; L.ox = Math.round(clamp(drag.ox0 + dx, -0.5, 0.5) * 1e4) / 1e4; L.oy = Math.round(clamp(drag.oy0 + dy, -0.5, 0.5) * 1e4) / 1e4; L.x = drag.lx + dx; L.y = drag.ly + dy;
          if (!drag.told) { drag.told = 1; say("🪧 the sign's light moves - its glow on the wall follows it (↺ on the bar puts it back behind the sign)"); }
        }
        else if (drag.k === "light" && L) placeAt(L, fx, fy);   // 3.271.0: on the plane = along it (further away = smaller); its target comes along
        else if ((drag.k === "gx" || drag.k === "gy") && L) { if (drag.k === "gx") placeAt(L, (fx / S.w - (drag.x0 - drag.lx * S.w) / S.w) * S.w, L.y * S.h); else placeAt(L, L.x * S.w, (fy / S.h - (drag.y0 - drag.ly * S.h) / S.h) * S.h); }
        else if (drag.k === "pc" && st.plane) { st.plane.pts[drag.c] = [Math.round(fx / S.w * 10000) / 10000, Math.round(fy / S.h * 10000) / 10000]; replane(); }
        else if (drag.k === "gz" && L && L.on && boxOf(LP())) { const d = ((fy - drag.y0) - (fx - drag.x0)) / Math.SQRT2 / (S.zoom || 1); L.on = Object.assign({}, L.on, { off: Math.round(clamp(drag.off0 + d * 0.01, 0, 4) * 100) / 100 }); placeOn([L], LP()); if (!drag.told) { drag.told = 1; say("📦 the blue arrow sets how far the light stands off its " + L.on.face + " (Off on the top bar)"); } }   // 3.280.0
        else if (drag.k === "gz" && L) { const d = ((fy - drag.y0) - (fx - drag.x0)) / Math.SQRT2 / (S.zoom || 1); L.height = Math.round(clamp(drag.h0 + d * 0.25, 0, 100)); }   // toward the viewer (down-left) = higher / nearer
        else if (drag.k === "aim" && L) { const a = [fx - L.x * S.w, fy - L.y * S.h]; if (Math.hypot(...a) > 2) { L.aim = a.map((v) => Math.round(v / Math.hypot(...a) * 1000) / 1000); L.tx = Math.round(fx / S.w * 10000) / 10000; L.ty = Math.round(fy / S.h * 10000) / 10000; } }   // 3.271.0: the white dot = where it points
        else if (drag.k === "end" && L) { L.x2 = clamp(fx / S.w, 0, 1); L.y2 = clamp(fy / S.h, 0, 1); }
        sync(null, false);
      },
      up() { const was = drag; drag = null; if (st && was && (was.k === "hz" || was.k === "gc")) { st.fast = false; camDragEnd(was); return; }
        if (st && was && was.k === "blkE") { st.fast = false; if (was.moved) sync(was.part === "top" ? "🧱 its height" : was.part === "centre" ? "🧱 moved" : "🧱 resized", true); E.renderOptions(); E.drawOverlay(); return; }   // 3.296.0
        if (st && was && was.k === "blk") { blkArm = null; const q = BKm().make(was.kind, was.a, was.b); setP(st.L, (Q) => Object.assign(Q, { blockers: (Q.blockers || []).concat([q]) }), "🧱 " + BKm().KINDS[q.kind].label.split(" ").slice(1).join(" ").toLowerCase()); st.blk = (LP().blockers || []).length - 1; E.renderOptions(); E.drawOverlay(); say(`${BKm().KINDS[q.kind].label} on the ground - H m${q.kind === "house" ? " / Ridge m" : ""} on the bar; with the ☀ sun on it throws its shadow`); return; }   // 3.295.0
        if (st && was && was.k === "op") { st.fast = false; if (E.openings) E.openings.up(); E.drawOverlay(); return; }   // 3.284.0 (B4)
        if (st && was && was.k === "bc") { st.fast = false; if (was.moved) { sync("📦 a box corner", true); const P = LP(); if (P.box && P.camfit) say(boxSay(P.box) + " · " + camSay(P.camfit) + (was.shift ? "" : " - Shift-drag keeps the camera")); } E.renderOptions(); E.drawOverlay(); return; }   /* 3.279.0 */ if (st) { st.fast = false; sync(was && (was.k === "sun" || was.k === "dome") ? "☀ the sun" : was && was.k === "pc" ? "📐 the light plane" : was && was.k === "aim" ? "💡 aim a light" : "💡 move a light", true); E.renderOptions(); } },
      key(e) {
        if (S.tool === "light_box" && E.openings && E.openings.key(e)) return true;   // 3.284.0 (B4): Del / Esc on an opening
        if (e.key === "Escape" && boxPick) { boxPick = null; say("📦 no box drawn"); E.drawOverlay(); return true; }   // 3.279.0
        if ((e.key === "Escape" || e.key === "Enter") && st) { done(); E.renderOptions(); return true; }
        if ((e.key === "Delete" || e.key === "Backspace") && st && st.sel >= 0) { st.lights.splice(st.sel, 1); st.sel = st.lights.length - 1; sync("💡 delete a light", true); E.renderOptions(); return true; }
        return false;
      },
      options: () => optionsHtml(),
      bindOptions: (o) => bind(o),
    });
    for (const [id] of TOOLS) E.tools[id] = tool(id);
    for (const id of Object.keys(CT)) E.tools[id] = tool(id);   // 3.281.0
    /* the top bar */
    function optionsHtml() {
      if (!begin()) return `<span style="color:var(--pc-dim)">💡 open a picture first</span>`;
      const L = st.lights[st.sel], n = (id, label, v, min, max, step, tip) => `<label title="${tip || label}">${label} <input type="number" data-lt="${id}" min="${min}" max="${max}" step="${step || 1}" value="${v}" style="width:${max >= 1000 ? 60 : 46}px"></label>`;
      let h = "";   /* the tool's name is on the left of the bar already */
      if (CT[S.tool]) return ctOptions(n);   // 3.281.0
      const T = preset(S.tool).type;
      if (L && L.type === "sign") {   // 3.270.0 (L5)
        const nm = (S.layers.find((x) => String(x.id) === String(L.layer)) || {}).name || L.name || "(gone)";
        h += `<span title="The layer this light is on - it follows it">🪧 ${String(nm).replace(/[<>&"]/g, "")}</span>`
          + `<label title="How the sign is lit">Mode <select data-lt="mode">${Object.entries(SIGN_MODES).map(([k, v]) => `<option value="${k}"${(L.mode || "halo") === k ? " selected" : ""}>${v}</option>`).join("")}</select></label>`
          + n("kelvin", "K", L.kelvin, 1500, 12000, 100, "Colour temperature: 2700 warm, 4000 neutral, 6500 cool white - or pick a colour")
          + `<label title="Its own colour (neon red, blue…) instead of the Kelvin">🎨 <input type="color" data-lt="color" value="${/^#[0-9a-f]{6}$/i.test(L.color || "") ? L.color : "#" + kelvinRGB(L.kelvin).map((v) => v.toString(16).padStart(2, "0")).join("")}"></label>`
          + (L.color ? `<button class="ghost" data-lt="colorK" title="Back to the Kelvin colour">K</button>` : "")
          + n("lumens", "lm", L.lumens, 0, 40000, 50, "How bright")
          + n("spread", "Spread", L.spread == null ? 40 : L.spread, 0, 100, 1, "How far the light reaches past the sign (its feather)")
          + ((L.mode || "halo") === "halo" ? n("standoff", "Stand-off", L.standoff == null ? 30 : L.standoff, 0, 100, 1, "How far off the wall the letters stand: further = a wider, softer halo") : "")
          + (L.mode === "neon" ? n("tube", "Tube", L.tube == null ? 30 : L.tube, 0, 100, 1, "How wide the glowing outline is") : "")
          + ((L.ox || L.oy) ? `<button class="ghost" data-lt="signCentre" title="Put the light back behind the sign's middle">↺ centre</button>` : "")   // 3.296.0
          + n("signRefl", "Reflect %", L.reflect == null ? 0 : L.reflect, 0, 100, 5, "The lit sign mirrored under it - a glossy wall or floor (0 = none)")   // 3.286.0
          + ((L.reflect || 0) > 0 ? n("signReflLen", "Length %", L.reflectLen == null ? 60 : L.reflectLen, 5, 300, 5, "How far its reflection reaches, as % of the sign's height") : "")
          + `<button class="ghost" data-lt="del" title="Delete this light (Del)">🗑</button>`;
      } else if (T === "sign") h += `<span style="color:var(--pc-dim)">🪧 click a sign - a text, shape or picture layer with see-through round it - to backlight it</span>`;
      else if (T === "sun" || (!L && st.sun)) {
        const s = Object.assign({}, PRESETS.sun, st.sun || {});
        h += n("height", "Height°", s.height, 0, 90, 1, "How high the sun is (0 = on the horizon, 90 = overhead) - or drag its ☀ marker up / down")
          + n("horizon", "Horizon°", s.horizon, -180, 180, 5, "Where it comes from: -90 left, 0 behind you (front light), 90 right, 180 behind the subject - or drag its marker left / right")
          + n("time", "Time", s.time, 0, 24, 0.25, "Time of day (hours) - with ☀ by time it sets the height, the direction and the colour")
          + `<label title="The time of day moves the sun and warms it at dawn / dusk"><input type="checkbox" data-lt="byTime"${s.byTime ? " checked" : ""}> by time</label>`
          + n("kelvin", "K", s.kelvin, 1500, 12000, 100, "Colour temperature (K) when not by time") + n("lumens", "Strength", s.lumens, 0, 40000, 100, "How strong the sun is") + n("sky", "Sky", s.sky, 0, 100, 5, "The blue (or golden) fill from the sky")
          + (LP().camfit ? `<label title="☀ by a place and a date: your latitude, the day, the time above and the way the camera faces - the sun's height and direction as they really are"><input type="checkbox" data-lt="byDate"${s.byDate ? " checked" : ""}> by date</label>`
            + (s.byDate ? n("lat", "Lat°", s.lat == null ? -27.5 : s.lat, -90, 90, 0.5, "Latitude (south below 0 - Brisbane -27.5, Sydney -33.9, London 51.5)") + n("day", "Day", s.day == null ? 172 : s.day, 1, 366, 1, "The day of the year (1 = 1 January, 172 = 21 June, 355 = 21 December)") + n("facing", "Facing°", s.facing == null ? 0 : s.facing, 0, 359, 5, "Which way the camera looks (a compass bearing: 0 north, 90 east, 180 south, 270 west)") : "") : "")
          + `<button class="ghost" data-lt="sunOff" title="No sun">${st.sun && st.sun.on !== false ? "☀ off" : "☀ on"}</button>`;
      } else if (L) {
        h += (L.kind && "light_" + L.kind === S.tool ? "" : `<span>${(PRESETS[L.kind] || {}).label || L.type}</span>`) + n("kelvin", "K", L.kelvin, 1500, 12000, 100, "Colour temperature: 2700 warm bulb, 4000 neutral, 5600 daylight, 6500+ cool")
          + n("lumens", "lm", L.lumens, 0, 200000, 50, "Lumens - how bright (relative: twice as bright = 4 x the lumens)") + n("height", "Z (height)", L.height, 0, 100, 1, "How far in front of the picture it is - or drag its blue arrow (down-left = nearer you). Lower than a layer in front = behind it")
          + ((LP().blockers || []).length && LP().camfit && !L.on && !L.wg && L.pk == null && L.type !== "line" ? n("mh", "H m", L.mh == null ? 2.5 : L.mh, 0.1, 60, 0.1, "How high the lamp is above the ground (m) - with 🧱 blockers drawn it stands there in 3D, and a blocker between it and the ground throws its shadow") : "")   // 3.296.0
          + (boxOf(LP()) && LP().camfit && L.type !== "line" ? (() => {   // 3.280.0 (B2): on a face of the 📦 box + how far off it
            const fs = (LP().grids || []).map((g) => g.face).filter(Boolean), nm = { ceiling: "⬆ ceiling", floor: "⬇ floor", back: "▮ back wall", left: "◧ left wall", right: "◨ right wall" };
            return `<label title="📦 What the light is fixed to in the room box - it slides over that face and keeps its place in the room when the box changes; — = a free light on the picture">On <select data-lt="onFace"><option value=""${L.on ? "" : " selected"}>—</option>${fs.map((f) => `<option value="${f}"${L.on && L.on.face === f ? " selected" : ""}>${nm[f] || f}</option>`).join("")}</select></label>`
              + (L.on ? n("onOff", "Off m", L.on.off, 0, 4, 0.05, "How far it stands off its face into the room (m): a pendant 0.6 below the ceiling, a sconce 0.08 off its wall, a floor lamp's height - or drag its blue arrow") : "");
          })() : "")
          + n("reach", "Reach", L.reach, 5, 200, 1, "How far its light goes")
          + n("px", "X%", Math.round(L.x * 1000) / 10, 0, 100, 0.5, "Across the picture (or drag its red arrow)") + n("py", "Y%", Math.round(L.y * 1000) / 10, 0, 100, 0.5, "Down the picture (or drag its green arrow)")
          + n("soft", "Soft", L.soft == null ? 20 : L.soft, 0, 100, 5, "How big the light is: bigger = softer shadows")
          + (L.type === "spot" || L.type === "wall" ? n("cone", "Cone°", L.cone, 5, 179, 1, "How wide its beam is - aim it with its round handle") + n("tilt", "Tilt", L.tilt || 0, 0, 3, 0.05, "How much it points into the scene") : "")
          + `<button class="ghost" data-lt="del" title="Delete this light (Del)">🗑</button>`;
      } else h += `<span style="color:var(--pc-dim)">click the picture to put a ${preset(S.tool).label.toLowerCase()} there</span>`;
      h += `<span class="sep"></span><label title="What the light layer lights: every layer (the ones above it stand in front - lit with their own shape, casting shadows, hiding lights behind them) or only the layers below it">Light <select data-lt="scope"><option value="all"${st.scope !== "below" ? " selected" : ""}>all layers</option><option value="below"${st.scope === "below" ? " selected" : ""}>layers below</option></select></label>`
        + `<label title="The picture's shape the light follows">Shape <select data-lt="depth"><option value="quick"${st.opts.depth !== "ai" ? " selected" : ""}>⚡ Quick</option><option value="ai"${st.opts.depth === "ai" ? " selected" : ""}>✨ AI depth</option></select></label>`
        + n("dim", "Dim", st.opts.dim, 0, 100, 5, "Darken the picture's own light (a night scene)") + n("shine", "Shine", st.opts.shine, 0, 100, 5, "Highlights on what faces a light")
        + `<label><input type="checkbox" data-lt="shadows"${st.opts.shadows ? " checked" : ""}> Shadows</label>`
        + (RT() ? `<label title="✨ The lamps followed as real light, on the graphics card, no AI: soft shadows, light bouncing off what it lands on in its colour, daylight filling a 📦 room from its windows. While you drag a light the quick light shows; a moment after you stop it is traced again. More rays = less grain, more time">✨ Ray traced <select data-lt="rt"><option value="">off</option>${Object.entries(RT().QUALITY).map(([k, q]) => `<option value="${k}"${st.opts.rt === k ? " selected" : ""}>${q.t}</option>`).join("")}</select></label><span data-rt="state" style="color:var(--pc-dim);min-width:1em">${st.opts.rt ? rtWords(st.L) : ""}</span>` : "")
        + n("wb", "📷 WB", st.opts.wb == null ? 6500 : st.opts.wb, 2000, 10000, 100, "The camera's white balance (K): lamps warmer than it look warm, cooler look blue - 4000 keeps 2700-3000 K lamps warm but not orange (6500 = as before)")
        + n("bounce", "Bounce", st.opts.bounce == null ? 0 : st.opts.bounce, 0, 100, 5, "Light bouncing off what it lands on (in its colour) - a soft fill round the lit areas, as a real room has")
        + n("diffuse", "Diffuse", st.opts.diffuse == null ? 0 : st.opts.diffuse, 0, 100, 5, "Diffusion: the whole room lit by its walls, floor and ceiling reflecting the light (more lights = a brighter room), and a little light past each cone (a diffuser lens)")
        + n("reflect", "Reflect", st.opts.reflect == null ? 0 : st.opts.reflect, 0, 100, 5, "The lights mirrored in a glossy floor (polished wood, tiles): below eye level, where the room's perspective puts them - set the 📐 plane on the ceiling for the right place")
        + (wallsOf(LP()).length && LP().camfit ? n("wash", "Wash", st.opts.wash == null ? 70 : st.opts.wash, 0, 200, 5, "Light on the walls: a ceiling light near a wall washes it in a scallop (its cone meeting the wall - from the ✨ fitted grids, in metres); a wall light on a wall grid throws a wash up and down it") : "")
        + (roomOf(LP()) && st.sun && st.sun.on !== false ? n("beam", "✨ Beam", st.opts.beam == null ? 50 : st.opts.beam, 0, 200, 5, "The sun's beam in the air between each 🪟 window and its patch on the floor - a soft haze, brighter where you look along it (0 = none)")
          + n("dust", "Particles", st.opts.dust == null ? 300 : st.opts.dust, 0, 3000, 50, "Dust specks lit in the beam (per window)")
          + n("beamSoft", "Feather", st.opts.beamSoft == null ? 8 : st.opts.beamSoft, 0, 80, 1, "How soft the beam's edges are")
          + n("dayBounce", "↺ Patch", st.opts.dayBounce == null ? 60 : st.opts.dayBounce, 0, 200, 5, "The sun's patch bouncing back into the room: a soft fill on the walls and ceiling near it, in the floor's colour (0 = none)") : "")   // 3.292.0 (L7 rest)
        + (roomOf(LP()) ? n("daylight", "🪟 Daylight", st.opts.daylight == null ? 100 : st.opts.daylight, 0, 300, 5, "Daylight in through the 📦 box's 🪟 windows: the sky's soft light near each window, and with the ☀ sun on its patch on the floor / walls (0 = night)") : "")   // 3.284.0 (B4 / L7)
        + ((LP().surfaces || []).some((q) => q.kind === "furniture") && LP().camfit ? n("fshadow", "🛋 Shadow", st.opts.fshadow == null ? 85 : st.opts.fshadow, 0, 150, 5, "The furniture's shadows on the floor (and the wall wash behind it): each piece stands where it meets the floor (✨ fitted grids, 🧱 Surfaces ▸ Furniture) and blocks the ceiling and wall lights - with Shadows on") : "")
        + (st.opts.reflect > 0 ? n("eye", "Eye", st.opts.eye == null ? 55 : st.opts.eye, 5, 95, 1, "The camera's height as % of the room's height (55 = eye level in a 2.7 m room): it decides how far below eye level a light's reflection is") : "")
        + dapBar()   // 3.293.0 (L8)
        + blkBar()   // 3.295.0 (L6 part 2)
        + `<span class="sep"></span><button class="ghost" data-lt="findSurf" title="🧱 ✨ Find the room's surfaces with Segment Anything (SAM 3): floor, rug, walls, ceiling, windows, furniture, objects - for reflections, wall washes and shadows (also in ⚙ Properties of the 💡 Lighting layer)">🧱 ✨ Surfaces</button><button class="ghost" data-lt="fitGrids" title="📐 ✨ Fit grids: the floor, ceiling and walls as perspective grids from the surfaces + the ✨ AI depth (+ 📷 Camera in ⚙ Properties)">📐 ✨ Fit grids</button>`
        + (boxOf(LP()) ? `<span class="sep"></span><button class="${gridsOn() ? "" : "ghost"}" data-lt="boxShow" title="📦 The room box: its floor, ceiling and walls (the front hidden) - drag a corner onto the room's corner: the box and the camera re-solve (Shift-drag keeps the camera); L / W / H in ⚙ Properties ▸ 📦 Room box. Click to hide / show it">📦 ${gridsOn() ? "Hide box" : "Show box"}</button>`   // 3.279.0: the box replaces the 📐 plane (its ceiling IS the plane)
          : `<span class="sep"></span><button class="ghost" data-lt="boxDraw" title="📦 A room box: click the floor where the back wall meets it (its left end, then its right end) - its floor, ceiling and walls become the grids the lights stand on (✨ Fit grids builds one by itself indoors)">📦 Box</button>`
            + `<button class="${st.plane ? "" : "ghost"}" data-lt="plane" title="📐 A free light plane (a ceiling that is not part of a box): a perspective grid - lights put on it stay on it, smaller and flatter further away; drag its four corners onto the ceiling. Click again to hide / show it">📐 ${st.plane ? (st.plane.show === false ? "Show plane" : "Hide plane") : "Plane"}</button>${st.plane ? `<button class="ghost" data-lt="planeX" title="Remove the light plane (its lights stay where they are)">✕</button>` : ""}`)
        + `<span class="sep"></span><label title="An HDRI: light from all round, as a 3D program lights with one - and its reflection on what is glossy">🌐 <select data-lt="env"><option value="">no HDRI</option>${Object.entries(ENVS).map(([k, v]) => `<option value="${k}"${st.env && st.env.name === v ? " selected" : ""}>${v}</option>`).join("")}${st.env && !Object.values(ENVS).includes(st.env.name) ? `<option value="cur" selected>${String(st.env.name).replace(/[<>&"]/g, "")}</option>` : ""}<option value="file">📂 a file (.hdr, .jpg, .png)…</option></select></label>`
        + (st.env ? n("envRot", "Turn°", st.env.rot, -180, 180, 5, "Spin the HDRI round you: where its bright parts come from")
          + n("envExp", "Exp", st.env.exposure, -6, 6, 0.25, "Exposure in stops: +1 = twice as bright")
          + n("envStr", "Amount", st.env.strength, 0, 400, 5, "How much of the HDRI's light the picture gets")
          + n("gloss", "Gloss", st.env.gloss, 0, 100, 5, "How strongly shiny surfaces reflect the HDRI")
          + `<label title="What is shiny: nothing, everything, or only what is selected now (paint, glass, metal, wet road…)">on <select data-lt="glossFrom"><option value="none"${st.env.from === "none" ? " selected" : ""}>nothing</option><option value="all"${st.env.from === "all" ? " selected" : ""}>everything</option><option value="sel"${st.env.from === "sel" ? " selected" : ""}>the selection</option></select></label>` : "")
        + (E.aiFinish ? E.aiFinish.barHtml() : "")   // 3.298.0 (L4): ✨ AI finish (pcaifinish.js)
        + `<span class="sep"></span><button class="ghost" data-lt="newLayer" title="Put the next lights on a NEW light layer">＋ layer</button><button data-lt="done" title="Done (Enter / Esc) - the lights stay live on their 💡 Lighting layer">✓ Done</button>`;
      return h;
    }
    /** 3.281.0: the 📦 / 👁 / 📐 tools' top bar - the room's settings, no light settings */
    function ctOptions(n) {
      const P = LP(), b = boxOf(P), cf = P.camfit, cam = P.camera || {}, sep = `<span class="sep"></span>`, dim = (t) => `<span style="color:var(--pc-dim)">${t}</span>`;
      const fit = sep + `<button class="ghost" data-lt="findSurf" title="🧱 ✨ Find the room's surfaces with Segment Anything (SAM 3)">🧱 ✨ Surfaces</button><button class="ghost" data-lt="fitGrids" title="📐 ✨ Fit grids: the floor, ceiling and walls from the surfaces + the ✨ AI depth - indoors one 📦 box">📐 ✨ Fit grids</button>`;
      let h = "";
      if (S.tool === "light_box") {
        if (b) h += n("boxL", "L m", r2(b.L), 0.3, 200, 0.05, "Length: across, along the back wall (m) - kept when typed") + n("boxW", "W m", r2(b.W), 0.3, 200, 0.05, "Width: front (behind you) to the back wall (m) - the back wall stays") + n("boxH", "H m", r2(b.H), 0.5, 50, 0.05, "Height: floor to ceiling (m)") + n("boxTurn", "Turn°", r1(b.turn), -180, 180, 0.5, "How the room is turned to the camera")
          + sep + `<button class="${gridsOn() ? "" : "ghost"}" data-lt="boxShow" title="Hide / show the box">📦 ${gridsOn() ? "Hide box" : "Show box"}</button><button class="ghost" data-lt="boxDraw" title="Draw it again: two clicks on the floor where the back wall meets it">📦 Draw again</button><button class="ghost" data-lt="boxFree" title="Take the box away: its faces stay as free grids (each corner on its own)">⬚ Free grids</button>` + (E.openings && E.openings.state().pick >= 0 ? "" : dim(" drag a corner onto the room's (Shift keeps the camera)")) + (E.openings ? E.openings.optionsHtml() : "");   // 3.284.0 (B4): 🚪 / 🪟
        else h += dim(boxPick ? "📦 now the RIGHT end of the back wall's foot" : "📦 click the FLOOR where the back wall meets it: its left end, then its right end - or ✨ Fit grids builds the box");
        return h + fit + sep + `<button data-lt="done" title="Done (Enter / Esc)">✓ Done</button>`;
      }
      if (S.tool === "light_view") {
        const ph = (k, d) => (cf && cf[k] != null ? (k === "tilt" ? r1(cf[k]) : r2(cf[k])) : d), val = (k) => (cam[k] == null ? "" : cam[k]);
        const f = (k, label, min, max, step, tip, d) => `<label title="${tip}">${label} <input type="number" data-lt="cam_${k}" min="${min}" max="${max}" step="${step}" value="${val(k)}" placeholder="≈ ${ph(k, d)}" style="width:52px"></label>`;
        h += f("fov", "Lens°", 5, 170, 1, "The lens: its field of view across the picture (°) - empty = estimated", 60) + f("tilt", "Tilt°", -80, 80, 0.5, "How far the camera looks up (+) / down (-) - or click / drag on the picture: the horizon goes there", 0)
          + f("hc", "Camera m", 0.05, 500, 0.05, "The camera's height above the floor / ground (m)", 1.6) + f("hceil", "Ceiling m", 0.5, 50, 0.05, "Indoors: the ceiling's height (m)", 2.7)
          + sep + dim(cf ? esc(camSay(cf)) : "👁 click or drag on the picture: the horizon (eye level) goes there");
        return h + fit + sep + `<button data-lt="done" title="Done (Enter / Esc)">✓ Done</button>`;
      }
      if (b) h += dim("📐 the 📦 box's ceiling is the light plane - ⬚ Free grids on the 📦 tool frees each plane");
      else h += `<button class="${st.plane ? "" : "ghost"}" data-lt="plane" title="📐 A free perspective plane (a ceiling): lights put on it stay on it, smaller and flatter further away">📐 ${st.plane ? (st.plane.show === false ? "Show plane" : "Hide plane") : "Plane"}</button>${st.plane ? `<button class="ghost" data-lt="planeX" title="Remove the plane (its lights stay where they are)">✕</button>` + dim(" drag its four corners onto the ceiling's") : dim(" click the picture: a plane to drag onto the ceiling")}`;
      return h + sep + `<button data-lt="done" title="Done (Enter / Esc)">✓ Done</button>`;
    }
    function bind(o) {
      if (!st) return;
      if (E.aiFinish) E.aiFinish.bind(o);   // 3.298.0 (L4)
      o.querySelectorAll("[data-lt]").forEach((el) => {
        const k = el.dataset.lt;
        if (k === "done") { el.onclick = () => { done(); E.renderOptions(); }; return; }
        if (k === "newLayer") { el.onclick = () => newLayer(); return; }
        if (k === "del") { el.onclick = () => { st.lights.splice(st.sel, 1); st.sel = st.lights.length - 1; sync("💡 delete a light", true); E.renderOptions(); }; return; }
        if (k === "sunOff") { el.onclick = () => { if (st.sun && st.sun.on !== false) st.sun.on = false; else st.sun = Object.assign({}, PRESETS.sun, st.sun || {}, { on: true }); sync("☀ the sun", true); E.renderOptions(); }; return; }
        if (k === "depth") { el.onchange = () => setDepth(el.value); return; }
        if (k === "rt") { el.onchange = () => rtSet(el.value); return; }   // 3.563.0
        if (k === "scope") { el.onchange = () => setScope(el.value); return; }
        if (k === "env") { el.onchange = () => { const v = el.value; if (v === "cur") return; if (v === "file") { const f = doc.createElement("input"); f.type = "file"; f.accept = ".hdr,image/*"; f.style.display = "none"; doc.body.appendChild(f); f.onchange = () => { if (f.files && f.files[0]) loadEnvFile(f.files[0]); else E.renderOptions(); f.remove(); }; f.click(); return; } setEnv(v || null); }; return; }
        if (k === "glossFrom") { el.onchange = () => glossFrom(el.value); return; }
        if (k === "plane") { el.onclick = () => setPlane(); return; }
        if (k === "boxFree") { el.onclick = () => { if (st.L) boxFree(st.L); }; return; }   // 3.281.0
        if (k === "signCentre") { el.onclick = () => { const L = st.lights[st.sel]; if (!L) return; L.x -= +L.ox || 0; L.y -= +L.oy || 0; L.ox = 0; L.oy = 0; sync("🪧 the light behind the sign", true); E.renderOptions(); E.drawOverlay(); }; return; }   // 3.296.0
        if (k === "signRefl" || k === "signReflLen") { el.onkeydown = (ev) => ev.stopPropagation(); const put = (final) => { const L = st.lights[st.sel], v = +el.value; if (!L || !Number.isFinite(v)) return; L[k === "signRefl" ? "reflect" : "reflectLen"] = v; sync("🪧 reflection", final); if (final && k === "signRefl") E.renderOptions(); }; el.oninput = () => put(false); el.onchange = () => put(true); return; }   // 3.286.0 (not "reflect": that is the floor's Reflect)
        if (k === "dapAdd") { el.onclick = () => dapAdd(); return; }   // 3.293.0 (L8)
        if (k === "dapDel") { el.onclick = () => dapDel(); return; }
        if (/^blkArm_/.test(k)) { el.onclick = () => blkStart(k.slice(7)); return; }   // 3.295.0 (L6 part 2)
        if (k === "blkDel") { el.onclick = () => blkDel(); return; }
        if (k === "blkPick") { el.onchange = () => { st.blk = +el.value; E.renderOptions(); E.drawOverlay(); }; return; }
        if (/^blk_/.test(k)) { el.onkeydown = (ev) => ev.stopPropagation(); el.onchange = () => { const v = +el.value; if (Number.isFinite(v)) blkSet(k.slice(4), v); }; return; }
        if (k === "dapTree") { el.onchange = () => dapSet("tree", el.value || null); return; }   // 3.294.0
        if (k === "dapPick") { el.onchange = () => { st.dap = +el.value; E.renderOptions(); }; return; }
        if (/^dap_/.test(k)) { el.onkeydown = (ev) => ev.stopPropagation(); el.onchange = () => { const v = +el.value; if (Number.isFinite(v)) dapSet(k.slice(4), v); }; return; }
        if (k === "beam" || k === "dust" || k === "beamSoft" || k === "dayBounce") { el.onkeydown = (ev) => ev.stopPropagation(); const put = (final) => { const v = +el.value; if (!Number.isFinite(v)) return; st.opts[k] = v; sync(k === "dayBounce" ? "↺ patch bounce" : "✨ beam", final); }; el.oninput = () => put(false); el.onchange = () => put(true); return; }   // 3.292.0 (L7 rest)
        if (k === "mh") { el.onkeydown = (ev) => ev.stopPropagation(); el.onchange = () => { const L = st.lights[st.sel], v = +el.value; if (!L || !Number.isFinite(v)) return; L.mh = clamp(v, 0.1, 60); sync("💡 the lamp's height", true); }; return; }   // 3.296.0
        if (k === "daylight") { el.onkeydown = (ev) => ev.stopPropagation(); const put = (final) => { const v = +el.value; if (!Number.isFinite(v)) return; st.opts.daylight = v; sync("🪟 daylight", final); }; el.oninput = () => put(false); el.onchange = () => put(true); return; }   // 3.284.0 (B4)
        if (/^box(L|W|H|Turn)$/.test(k)) { el.onkeydown = (ev) => ev.stopPropagation(); el.onchange = () => { if (st.L) setBoxDim(st.L, k === "boxTurn" ? "turn" : k.slice(3), el.value === "" ? null : +el.value); }; return; }
        if (/^cam_/.test(k)) { el.onkeydown = (ev) => ev.stopPropagation(); el.onchange = () => { if (!st.L) return; const v = el.value === "" ? null : +el.value; if (v != null && !Number.isFinite(v)) return; ensureCam(st.L); setCamera(st.L, k.slice(4), v); E.renderOptions(); }; return; }
        if (k === "boxShow") { el.onclick = () => { S.lightGridShow = !gridsOn(); E.renderOptions(); E.drawOverlay(); }; return; }   // 3.279.0
        if (k === "boxDraw") { el.onclick = () => { if (!st.L) { say("💡 put a light first - that makes the 💡 Lighting layer the box belongs to"); return; } boxDraw(st.L); }; return; }
        if (k === "findSurf" || k === "fitGrids") { el.onclick = () => { if (!st.L) { say("💡 put a light first - that makes the 💡 Lighting layer the surfaces / grids belong to"); return; } (k === "findSurf" ? findSurfaces(st.L) : fitGrids(st.L)).then(() => { E.renderOptions(); E.drawOverlay(); }); }; return; }
        if (k === "planeX") { el.onclick = () => setPlane("remove"); return; }
        if (k === "mode") { el.onchange = () => { const L = st.lights[st.sel]; if (!L) return; L.mode = SIGN_MODES[el.value] ? el.value : "halo"; sync("🪧 " + L.mode, true); E.renderOptions(); }; return; }
        if (k === "color") { const put = (final) => { const L = st.lights[st.sel]; if (!L) return; L.color = el.value; sync("🪧 colour", final); if (final) E.renderOptions(); }; el.oninput = () => put(false); el.onchange = () => put(true); return; }
        if (k === "onFace") { el.onchange = () => { const L = st.lights[st.sel]; if (L && setOn(L, el.value)) { sync(el.value ? "📦 on the " + el.value : "📦 off the box", true); E.renderOptions(); } }; return; }   // 3.280.0
        if (k === "onOff") { el.onkeydown = (ev) => ev.stopPropagation(); const put = (final) => { const L = st.lights[st.sel], v = +el.value; if (!L || !L.on || !Number.isFinite(v)) return; setOn(L, L.on.face, v); sync("📦 offset", final); }; el.oninput = () => put(false); el.onchange = () => put(true); return; }
        if (k === "colorK") { el.onclick = () => { const L = st.lights[st.sel]; if (!L) return; delete L.color; sync("🪧 Kelvin colour", true); E.renderOptions(); }; return; }
        el.onkeydown = (ev) => ev.stopPropagation();
        const set = (final) => {
          const v = el.type === "checkbox" ? el.checked : +el.value; if (el.type !== "checkbox" && !Number.isFinite(v)) return;
          if (["dim", "shine", "shadows", "wb", "bounce", "diffuse", "reflect", "eye", "wash", "fshadow"].includes(k)) { st.opts[k] = v; store.set("opts", Object.assign({}, st.opts, { depth: "quick" })); }
          else if (st.env && ["envRot", "envExp", "envStr", "gloss"].includes(k)) { st.env[{ envRot: "rot", envExp: "exposure", envStr: "strength", gloss: "gloss" }[k]] = v; envChanged(final); return; }
          else if (preset(S.tool).type === "sun" || (!st.lights[st.sel] && st.sun)) { st.sun = Object.assign({}, PRESETS.sun, st.sun || {}, { on: true }); st.sun[k] = v; }
          else if (st.lights[st.sel] && (k === "px" || k === "py")) st.lights[st.sel][k === "px" ? "x" : "y"] = clamp(v / 100, 0, 1);
          else if (st.lights[st.sel]) st.lights[st.sel][k] = v;
          sync("💡 " + k, final); if (final && (k === "reflect" || k === "byDate")) E.renderOptions();   // the Eye field shows with a reflection
        };
        el.oninput = () => set(false); el.onchange = () => set(true);
      });
      if (E.openings && S.tool === "light_box") E.openings.bind(o);   // 3.284.0 (B4): 🚪 / 🪟 on the 📦 tool's bar
    }
    /* right-click a light: how it shows (Tim: "give the option, right click on light source") */
    stage().addEventListener("contextmenu", (e) => {
      if (!isLT(S.tool) || !st) return; const p = E.pos(e), h = hitAt(p[0], p[1]); if (!h || h.i == null) return;
      e.preventDefault(); e.stopPropagation();
      const L = st.lights[h.i], m = doc.createElement("div"); m.className = "kxmenu pcltmenu"; m.style.cssText = `position:fixed;left:${e.clientX}px;top:${e.clientY}px;z-index:9999`;
      const item = (t, fn, on) => { const d = doc.createElement("div"); d.className = "mi" + (on ? " on" : ""); d.textContent = (on ? "✓ " : "") + t; d.onclick = () => { m.remove(); fn(); }; m.appendChild(d); };
      const show = (v) => () => { L.show = v; sync("💡 " + v, true); };
      if (L.type === "sign") {   // 3.270.0: a sign has no bulb to show - how it is lit instead
        Object.entries(SIGN_MODES).forEach(([k, v]) => item(v, () => { L.mode = k; st.sel = h.i; sync("🪧 " + k, true); E.renderOptions(); }, (L.mode || "halo") === k));
        item("🗑 Delete", () => { st.lights.splice(h.i, 1); st.sel = st.lights.length - 1; sync("💡 delete a light", true); E.renderOptions(); });
        doc.body.appendChild(m); const off2 = (ev) => { if (!m.contains(ev.target)) { m.remove(); doc.removeEventListener("pointerdown", off2, true); } }; doc.addEventListener("pointerdown", off2, true);
        return;
      }
      if (st.plane && !boxOf(LP()) && L.type !== "sun") item("📐 On the light plane", () => onPlane(L, L.pu == null), L.pu != null);   // 3.271.0
      item("Glow (a soft bloom where it is)", show("glow"), (L.show || "glow") === "glow"); item("Draw the fixture", show("fixture"), L.show === "fixture"); item("Invisible (only its light)", show("invisible"), L.show === "invisible");
      item("🗑 Delete", () => { st.lights.splice(h.i, 1); st.sel = st.lights.length - 1; sync("💡 delete a light", true); E.renderOptions(); });
      doc.body.appendChild(m); const off = (ev) => { if (!m.contains(ev.target)) { m.remove(); doc.removeEventListener("pointerdown", off, true); } }; doc.addEventListener("pointerdown", off, true);
    }, true);
    function stage() { return E.stage || doc.getElementById("ieStage"); }
    /* the overlay: the markers (the picture itself is the live layer) */
    E.overlayHooks.push((g, px) => {
      if (!st || !isLT(S.tool)) return;
      if (st.L && (!S.layers.includes(st.L))) { st = null; return; }
      if (!lightShown()) return;   // 3.278.0 (Tim: "when user clicks away from a lighting layer hide all the construction geometry until user clicks light layer again")
      if (st.L && st.L.adj.params !== st.lastP && !drag) load(st.L, true);   // undo / redo changed it
      g.save();
      const r = 8 * px;
      if (S.lightSurfShow && st.L && (st.L.adj.params || {}).surfaces) {   // 3.273.0: the 🧱 surfaces tinted
        const TINT = { floor: [200, 120, 40], rug: [230, 200, 60], object: [80, 200, 90], wall: [80, 160, 255], ceiling: [160, 160, 160], window: [40, 220, 220], furniture: [220, 80, 200] };
        for (const q of st.L.adj.params.surfaces) {
          if (!q.mask) continue; let c = surfTint.get(q.mask.b64 + q.kind);
          if (!c) { const d = b64.from(q.mask.b64), t = doc.createElement("canvas"); t.width = q.mask.w; t.height = q.mask.h; const tg = t.getContext("2d"), id = tg.createImageData(q.mask.w, q.mask.h), col = TINT[q.kind] || [255, 255, 0]; for (let j = 0; j < d.length; j++) { id.data[j * 4] = col[0]; id.data[j * 4 + 1] = col[1]; id.data[j * 4 + 2] = col[2]; id.data[j * 4 + 3] = Math.round(d[j] * 0.38); } tg.putImageData(id, 0, 0); c = t; surfTint.set(q.mask.b64 + q.kind, c); if (surfTint.size > 40) surfTint.delete(surfTint.keys().next().value); }
          g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, S.w, S.h);
        }
      }
      if (planeShown()) {   // 3.271.0: the 📐 light plane - a perspective grid, its four corners to drag
        const pl = PLn();
        if (pl) {
          g.lineWidth = 1 * px; g.strokeStyle = "rgba(120,200,255,0.55)"; g.setLineDash([]);
          for (const [a, b] of planeGrid(pl, 8, 3)) { g.beginPath(); g.moveTo(a[0] * S.w, a[1] * S.h); g.lineTo(b[0] * S.w, b[1] * S.h); g.stroke(); }
          g.lineWidth = 2 * px; g.strokeStyle = "rgba(120,200,255,0.95)"; g.beginPath(); st.plane.pts.forEach((q, c) => (c ? g.lineTo(q[0] * S.w, q[1] * S.h) : g.moveTo(q[0] * S.w, q[1] * S.h))); g.closePath(); g.stroke();
          if (!boxOf(LP())) st.plane.pts.forEach((q) => { g.fillStyle = "#78c8ff"; g.fillRect(q[0] * S.w - 5 * px, q[1] * S.h - 5 * px, 10 * px, 10 * px); g.strokeStyle = "#000"; g.lineWidth = 1 * px; g.strokeRect(q[0] * S.w - 5 * px, q[1] * S.h - 5 * px, 10 * px, 10 * px); });
        }
      }
      const LPp = LP(), C3 = CAM();
      if (C3 && gridsOn() && (LPp.grids || []).length) {   // 3.275.0: the fitted grids (the ceiling's is the 📐 plane, drawn above)
        const COL = { floor: "230,160,80", wall: "110,225,150", ceiling: "120,200,255" };
        for (const G of LPp.grids) {
          if (G.kind === "ceiling" && st.plane) continue;
          const c = COL[G.kind] || "255,255,0";
          g.lineWidth = 1 * px; g.strokeStyle = `rgba(${c},0.5)`; g.setLineDash([]);
          for (const [a, b] of C3.gridOf(G.pts, G.kind === "wall" ? 6 : 8)) { g.beginPath(); g.moveTo(a[0] * S.w, a[1] * S.h); g.lineTo(b[0] * S.w, b[1] * S.h); g.stroke(); }
          g.lineWidth = 2 * px; g.strokeStyle = `rgba(${c},0.95)`; g.beginPath(); G.pts.forEach((q, k) => (k ? g.lineTo(q[0] * S.w, q[1] * S.h) : g.moveTo(q[0] * S.w, q[1] * S.h))); g.closePath(); g.stroke();
          if (!LPp.box) G.pts.forEach((q) => { g.fillStyle = `rgb(${c})`; g.fillRect(q[0] * S.w - 4 * px, q[1] * S.h - 4 * px, 8 * px, 8 * px); });
        }
      }
      const BXo = boxOf(LPp);
      if (C3 && gridsOn() && BXo && LPp.camfit) {   // 3.279.0: 📦 the room box - its corners are the handles (dragged = the box + the camera re-solved)
        const P = RB().cornersPx(BXo, camNow(LPp), S.w, S.h), dc = drag && drag.k === "bc" ? drag.c : -1;
        P.forEach((q, c) => { if (!q) return; const x = q[0] * S.w, y = q[1] * S.h, r = (c === dc ? 7 : 6) * px; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c < 4 ? "#f0a050" : "#78c8ff"; g.fill(); g.lineWidth = (c === dc ? 2.5 : 1.5) * px; g.strokeStyle = c === dc ? "#fff" : "#000"; g.stroke(); });
        const tl = P[7] || P[6] || P[3] || P[2];
        if (tl) { g.font = `${11 * px}px sans-serif`; g.fillStyle = "rgba(255,255,255,0.95)"; g.strokeStyle = "rgba(0,0,0,0.7)"; g.lineWidth = 3 * px; const tx = clamp(tl[0] * S.w + 8 * px, 4 * px, S.w - 150 * px), ty = clamp(tl[1] * S.h - 8 * px, 14 * px, S.h - 4 * px), lab = boxSay(BXo) + " - drag a corner"; g.strokeText(lab, tx, ty); g.fillText(lab, tx, ty); }
      }
      if (C3 && gridsOn() && BXo && LPp.camfit && E.openings) E.openings.draw(g, px);   // 3.284.0 (B4): 🚪 / 🪟 on the walls
      if (C3 && LPp.camfit && BKm() && ((LPp.blockers || []).length || (drag && drag.k === "blk"))) {   // 3.295.0: 🧱 the blockers' wireframes (the picked one solid)
        const cf = LPp.camfit, K = C3.camOf(cf, S.w, S.h), pj = (P) => { const c = C3.toCam(K, P, cf.hc); return c[2] > 1e-3 ? C3.project(K, c) : null; };
        const list = (LPp.blockers || []).slice(); if (drag && drag.k === "blk") list.push(BKm().make(drag.kind, drag.a, drag.b, "draft"));
        list.forEach((q, i) => {
          const on = q.id === "draft" || i === st.blk; g.save(); g.strokeStyle = on ? "rgba(255,170,80,0.95)" : "rgba(255,170,80,0.55)"; g.lineWidth = (on ? 2 : 1.2) * px; if (!on) g.setLineDash([5 * px, 4 * px]);
          g.beginPath(); for (const [A, B] of BKm().edges(q)) { const a = pj(A), b = pj(B); if (!a || !b) continue; g.moveTo(a[0] * S.w, a[1] * S.h); g.lineTo(b[0] * S.w, b[1] * S.h); } g.stroke(); g.restore();
        });
        if (!(drag && drag.k === "blk")) for (const hp of blkPx()) {   // 3.296.0: the picked one's handles - corners (resize), ● centre (move), ▲ top (height)
          g.save(); g.fillStyle = hp.part === "top" ? "#78c8ff" : hp.part === "centre" ? "#ffd27a" : "#f0a050"; g.strokeStyle = "rgba(0,0,0,0.7)"; g.lineWidth = 1.5 * px; const r = 5.5 * px; g.beginPath();
          if (hp.part === "top") { g.moveTo(hp.x, hp.y - r * 1.2); g.lineTo(hp.x + r, hp.y + r * 0.8); g.lineTo(hp.x - r, hp.y + r * 0.8); g.closePath(); } else if (hp.part === "centre") g.arc(hp.x, hp.y, r, 0, Math.PI * 2); else g.rect(hp.x - r, hp.y - r, 2 * r, 2 * r);
          g.fill(); g.stroke(); g.restore();
        }
      }
      if (boxPick && st.L && String(st.L.id) === String(boxPick.id)) for (const q of boxPick.pts) { const x = q[0] * S.w, y = q[1] * S.h; g.strokeStyle = "#f0a050"; g.lineWidth = 2 * px; g.beginPath(); g.moveTo(x - 9 * px, y); g.lineTo(x + 9 * px, y); g.moveTo(x, y - 9 * px); g.lineTo(x, y + 9 * px); g.stroke(); }   // 📦 the first click
      if (C3 && gridsOn() && LPp.camfit) {   // 3.277.0 (S3): the furniture as it stands in the light's way - each column's card, faint
        const g0 = gridOf(S.w, S.h, 256), B = furnBlockers(LPp, S.w, S.h, g0.gw, g0.gh);
        if (B) {
          const K = C3.camOf(LPp.camfit, S.w, S.h); g.lineWidth = 1 * px; g.strokeStyle = "rgba(220,80,200,0.35)";
          for (let k2 = 0; k2 < B.slabs.length; k2 += 2) { const q = B.slabs[k2], a = C3.project(K, C3.toCam(K, [q.x, 0, q.z], LPp.camfit.hc)), b2 = C3.project(K, C3.toCam(K, [q.x, q.h, q.z], LPp.camfit.hc)); if (a && b2) { g.beginPath(); g.moveTo(a[0] * S.w, a[1] * S.h); g.lineTo(b2[0] * S.w, b2[1] * S.h); g.stroke(); } }
        }
      }
      const CF = LPp.camfit;
      if (C3 && gridsOn() && CF && CF.horizon != null) {   // the horizon: dashed - dragged = the tilt
        const hz = drag && drag.k === "hz" && drag.hy != null, y = (hz ? drag.hy : CF.horizon) * S.h, tl = hz ? Math.round(C3.tiltAt(C3.camera({ fov: CF.fov, W: S.w, H: S.h }), drag.hy) * 10) / 10 : r1(CF.tilt);
        g.setLineDash([8 * px, 6 * px]); g.lineWidth = 1.5 * px; g.strokeStyle = "rgba(255,215,90,0.9)"; g.beginPath(); g.moveTo(0, y); g.lineTo(S.w, y); g.stroke(); g.setLineDash([]);
        g.font = `${11 * px}px sans-serif`; g.fillStyle = "rgba(255,215,90,0.95)"; g.fillText(`horizon · tilt ${tl}°${CF.est && CF.est.tilt && !hz ? " (≈)" : ""} - drag it`, 6 * px, y - 4 * px);
      }
      const DP = (LPp.camera || {}).dist;
      if (DP && DP.x != null) { const x = DP.x * S.w, y = DP.y * S.h; g.strokeStyle = "#ffd75a"; g.lineWidth = 2 * px; g.beginPath(); g.moveTo(x - 9 * px, y); g.lineTo(x + 9 * px, y); g.moveTo(x, y - 9 * px); g.lineTo(x, y + 9 * px); g.stroke(); g.font = `${11 * px}px sans-serif`; g.fillStyle = "#ffd75a"; g.fillText("📏 " + (DP.m != null ? DP.m + " m" : "?"), x + 8 * px, y - 8 * px); }
      st.lights.forEach((L, i) => {
        if (L.type === "sign") {   // 3.270.0: its layer's box, dashed, and a marker in its middle
          const b = signAt.get(String(L.layer)), [x, y] = signXY(L), c = `rgb(${signRGB(L).join(",")})`;
          if (b) { g.setLineDash([5 * px, 4 * px]); g.lineWidth = (i === st.sel ? 2 : 1.2) * px; g.strokeStyle = c; g.strokeRect(b.x0 * S.w, b.y0 * S.h, (b.x1 - b.x0) * S.w, (b.y1 - b.y0) * S.h); g.setLineDash([]); }
          g.beginPath(); g.roundRect ? g.roundRect(x - 11 * px, y - 7 * px, 22 * px, 14 * px, 3 * px) : g.rect(x - 11 * px, y - 7 * px, 22 * px, 14 * px); g.fillStyle = c; g.globalAlpha = 0.95; g.fill(); g.globalAlpha = 1;
          g.lineWidth = (i === st.sel ? 3 : 1.5) * px; g.strokeStyle = i === st.sel ? "#fff" : "#000"; g.stroke();
          g.font = `${9 * px}px sans-serif`; g.fillStyle = "#000"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText({ halo: "H", lightbox: "L", neon: "N" }[L.mode || "halo"] || "H", x, y + 0.5 * px); g.textAlign = "start"; g.textBaseline = "alphabetic";
          return;
        }
        const x = L.x * S.w, y = L.y * S.h, c = `rgb(${kelvinRGB(L.kelvin).join(",")})`;
        g.lineWidth = 1.5 * px; g.strokeStyle = "#000";
        if (L.type === "spot" || L.type === "wall") {
          const [ax, ay] = aimXY(L);
          if (L.tx != null) {   // 3.271.0: the cone to its target - the outer edge (where it fades out) and, dashed, where it is at full strength
            const K = coneShape(L, S.w, S.h); g.save();
            g.beginPath(); g.moveTo(x, y); g.lineTo(K.a[0], K.a[1]); g.ellipse(K.cx, K.cy, K.r, K.r * K.flat, 0, Math.PI, 0, true); g.lineTo(x, y); g.closePath();
            g.fillStyle = c; g.globalAlpha = i === st.sel ? 0.16 : 0.08; g.fill(); g.globalAlpha = i === st.sel ? 0.9 : 0.5; g.strokeStyle = c; g.lineWidth = 1.2 * px; g.stroke();
            g.beginPath(); g.ellipse(K.cx, K.cy, K.r, K.r * K.flat, 0, 0, Math.PI * 2); g.stroke();
            g.setLineDash([4 * px, 3 * px]); g.beginPath(); g.ellipse(K.cx, K.cy, K.ri, K.ri * K.flat, 0, 0, Math.PI * 2); g.stroke(); g.restore();
          }
          g.setLineDash([4 * px, 3 * px]); g.beginPath(); g.moveTo(x, y); g.lineTo(ax, ay); g.strokeStyle = "#fff"; g.lineWidth = 1.5 * px; g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(ax, ay, 5 * px, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#000"; g.stroke();
        }
        if (L.type === "line") { const [ex, ey] = endXY(L); g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.lineWidth = 4 * px; g.strokeStyle = c; g.stroke(); g.lineWidth = 1.5 * px; g.beginPath(); g.arc(ex, ey, 5 * px, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#000"; g.stroke(); }
        if (hangs(L) && L.ax != null) { g.save(); g.beginPath(); g.moveTo(L.ax * S.w, L.ay * S.h); g.lineTo(x, y); g.lineWidth = 3 * px; g.strokeStyle = "rgba(0,0,0,0.6)"; g.stroke(); g.setLineDash([4 * px, 3 * px]); g.lineWidth = 1.4 * px; g.strokeStyle = "#fff"; g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(L.ax * S.w, L.ay * S.h, 3 * px, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 1 * px; g.strokeStyle = "#000"; g.stroke(); g.font = `${10 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "rgba(0,0,0,0.7)"; const tx = L.ax * S.w + 6 * px, ty = (L.ay * S.h + y) / 2; g.strokeText(`↕ ${r2(L.on.off)} m`, tx, ty); g.fillStyle = "#fff"; g.fillText(`↕ ${r2(L.on.off)} m`, tx, ty); g.restore(); }   // 3.280.0: how far it hangs off its face
        if (L.pu != null && planeShown() && !hangs(L)) { const pl = PLn(); if (pl) { const J = planeJ(pl, L.pu, L.pv, S.w, S.h), s0 = acrossOf(pl, S.w, S.h); g.save(); g.transform(J.ju[0] / s0, J.ju[1] / s0, J.jv[0] / s0, J.jv[1] / s0, x, y); g.beginPath(); g.arc(0, 0, 0.03 * Math.max(S.w, S.h), 0, Math.PI * 2); g.strokeStyle = "#78c8ff"; g.lineWidth = 1.5 * px; g.stroke(); g.restore(); } }   // 3.271.0: on the plane - its flat footprint
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.globalAlpha = L.show === "invisible" ? 0.45 : 0.95; g.fill(); g.globalAlpha = 1;
        g.lineWidth = (i === st.sel ? 3 : 1.5) * px; g.strokeStyle = i === st.sel ? "#fff" : "#000"; g.stroke();
        if (i === st.sel && L.type !== "line") {    // 3.252.0: move it in 3D - X red, Y green, Z (height, toward you) blue
          const G = gizmo(x, y, 40 * px);
          [["x", "#e5534b"], ["y", "#3fb950"], ["z", "#4c8dff"]].forEach(([a, colr]) => { const [tx, ty] = G[a]; g.strokeStyle = colr; g.fillStyle = colr; g.lineWidth = 2.2 * px; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.beginPath(); g.arc(tx, ty, 5 * px, 0, Math.PI * 2); g.fill(); });
          g.font = `${11 * px}px sans-serif`; g.fillStyle = "#4c8dff"; g.fillText("Z " + Math.round(+L.height || 0), G.z[0] - 34 * px, G.z[1] + 14 * px);
        }
      });
      const dm = st.sun && st.sun.on !== false ? dome() : null;
      if (dm) {   // 3.278.0 (L6): the sky dome - the horizon ring, 30° / 60° rings, four meridians, the sun on it, its shadow's way on the ground
        const C3 = CAM(), ring = (el, n) => { const pts = []; for (let k = 0; k <= n; k++) { const a = k / n * 2 * Math.PI, ce = Math.cos(el * Math.PI / 180); pts.push(dpt(dm, [dm.C[0] + Math.sin(a) * ce * dm.r, dm.C[1] + Math.sin(el * Math.PI / 180) * dm.r, dm.C[2] - Math.cos(a) * ce * dm.r])); } return pts; };
        const line = (pts) => { g.beginPath(); let on = false; for (const q of pts) { if (!q) { on = false; continue; } if (on) g.lineTo(q[0] * S.w, q[1] * S.h); else { g.moveTo(q[0] * S.w, q[1] * S.h); on = true; } } g.stroke(); };
        g.setLineDash([]); g.lineWidth = 1.2 * px; g.strokeStyle = "rgba(255,210,80,0.55)"; line(ring(0, 64)); g.strokeStyle = "rgba(255,210,80,0.3)"; line(ring(30, 48)); line(ring(60, 32));
        for (const az of [0, 90, 180, 270]) { const pts = []; for (let k = 0; k <= 16; k++) { const e = k / 16 * Math.PI / 2, a = az * Math.PI / 180; pts.push(dpt(dm, [dm.C[0] + Math.sin(a) * Math.cos(e) * dm.r, dm.C[1] + Math.sin(e) * dm.r, dm.C[2] - Math.cos(a) * Math.cos(e) * dm.r])); } line(pts); }
        const sp = domeSun(dm), p0 = dpt(dm, sp), pc = dpt(dm, dm.C), s0 = sunState(st.sun), Sd = C3.sunDir(s0.el, s0.az), ls = Math.hypot(Sd[0], Sd[2]) || 1, pe = dpt(dm, [dm.C[0] - Sd[0] / ls * dm.r * 1.3, dm.C[1], dm.C[2] - Sd[2] / ls * dm.r * 1.3]);
        if (p0 && pc) { g.setLineDash([5 * px, 4 * px]); g.strokeStyle = "rgba(255,215,90,0.9)"; g.beginPath(); g.moveTo(p0[0] * S.w, p0[1] * S.h); g.lineTo(pc[0] * S.w, pc[1] * S.h); g.stroke(); g.setLineDash([]); }
        if (pc && pe) { g.strokeStyle = "rgba(40,40,60,0.85)"; g.lineWidth = 3 * px; g.beginPath(); g.moveTo(pc[0] * S.w, pc[1] * S.h); g.lineTo(pe[0] * S.w, pe[1] * S.h); g.stroke(); g.lineWidth = 1.2 * px; }   // where the shadows fall
        if (p0) { const sx = p0[0] * S.w, sy = p0[1] * S.h; g.strokeStyle = "#ffcf40"; g.lineWidth = 2 * px; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(sx + Math.cos(a) * 12 * px, sy + Math.sin(a) * 12 * px); g.lineTo(sx + Math.cos(a) * 17 * px, sy + Math.sin(a) * 17 * px); g.stroke(); } g.beginPath(); g.arc(sx, sy, 9 * px, 0, Math.PI * 2); g.fillStyle = "#ffd75a"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1.5 * px; g.stroke(); g.font = `${11 * px}px sans-serif`; g.fillStyle = "#ffd75a"; g.fillText(`☀ ${Math.round(s0.el)}° · ${Math.round(s0.az)}°`, sx + 14 * px, sy - 10 * px); }
      } else if (st.sun && st.sun.on !== false) {
        const [sx, sy] = sunXY(st.sun); g.strokeStyle = "#ffcf40"; g.lineWidth = 2 * px;
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(sx + Math.cos(a) * 12 * px, sy + Math.sin(a) * 12 * px); g.lineTo(sx + Math.cos(a) * 17 * px, sy + Math.sin(a) * 17 * px); g.stroke(); }
        g.beginPath(); g.arc(sx, sy, 9 * px, 0, Math.PI * 2); g.fillStyle = "#ffd75a"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1.5 * px; g.stroke();
      }
      g.restore();
    });
    /* Properties for a light layer (pcui.js asks): what it lights, the rim's strength / width / feather (3.255.0), each layer in
       front: its distance + ✨ its own AI shape */
    const esc = (t) => String(t == null ? "" : t).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
    function frontsOf(A) {
      const node = D.findNode(D.toTree(S.layers), A.id); if (!node) return [];
      return node.list.slice(node.i + 1).filter((n) => !n.L.clip).map((n) => n.L);
    }
    function propsHtml(A) {
      const P = A.adj.params || {}, o = Object.assign({ rim: 100, rimWidth: 30, rimFeather: 0 }, P.opts || {}), n = (P.lights || []).length, all = P.scope !== "below", fr = all ? frontsOf(A) : [];
      const sl = (attr, key, label, v, min, max, tip) => `<label class="pcltsl" title="${tip}" style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="min-width:74px">${label}</span><input type="range" ${attr}="${key}" min="${min}" max="${max}" step="1" value="${v}" style="flex:1"><b style="min-width:28px;text-align:right">${v}</b></label>`;
      let h = `<div class="pcltprops"><div style="margin-bottom:6px">💡 ${n} light${n === 1 ? "" : "s"}${P.sun && P.sun.on !== false ? " · ☀ sun" : ""}${P.env ? " · 🌐 " + esc(P.env.name || "HDRI") : ""}</div>`
        + `<label title="All layers: the layers above this one stand in front - lit with their own shape, casting shadows, hiding lights behind them">Light <select data-ltp="scope"><option value="all"${all ? " selected" : ""}>all layers (those above stand in front)</option><option value="below"${!all ? " selected" : ""}>only the layers below</option></select></label>`;
      if (all) {
        h += `<div style="margin-top:8px"><b>Rim</b> <span style="color:var(--pc-dim)">- the light round the edge of a layer in front, from a light or the sun behind it</span></div>`
          + sl("data-ltp-o", "rim", "Strength", o.rim, 0, 300, "How bright the rim is (100 = as before, 0 = none)")
          + sl("data-ltp-o", "rimWidth", "Width", o.rimWidth, 0, 100, "How far in from the edge the rim reaches")
          + sl("data-ltp-o", "rimFeather", "Feather", o.rimFeather, 0, 100, "How soft the rim's inner side is");
        h += `<div style="margin-top:8px"><b>In front</b> <span style="color:var(--pc-dim)">- how far each layer above stands off the scene (50 = as before; a light lower than that is behind it)</span></div>`;
        h += fr.length ? fr.map((L) => `<div style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="min-width:74px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(L.name)}">${esc(L.name)}</span><input type="range" data-ltp-z="${esc(L.id)}" min="0" max="100" step="1" value="${(P.front || {})[L.id] == null ? 50 : P.front[L.id]}" style="flex:1"><b style="min-width:28px;text-align:right">${(P.front || {})[L.id] == null ? 50 : P.front[L.id]}</b><button class="ghost" data-ltp-ai="${esc(L.id)}" title="${(P.frontAi || {})[L.id] ? "Its ✨ AI shape is on - click to go back to the quick shape (from its brightness)" : "✨ Find its real shape with AI depth (the light then wraps round it)"}">${(P.frontAi || {})[L.id] ? "✨✓" : "✨"}</button></div>`).join("")
          : `<div style="color:var(--pc-dim)">nothing above this layer - move layers above it to stand them in front</div>`;
      }
      const sf = P.surfaces || [];   // 3.273.0: 🧱 surfaces
      h += `<div style="margin-top:8px"><b>🧱 Surfaces</b> <span style="color:var(--pc-dim)">- what is floor, rug, wall, ceiling, window or furniture: reflections land only on what is glossy (a floor, not its rug); dark windows mirror the room; furniture blocks the light (its shadows, with the ✨ fitted grids)</span></div>`
        + (sf.length ? sf.map((q, i) => `<div style="display:flex;align-items:center;gap:6px;margin:3px 0"><select data-ltp-sk="${i}" style="min-width:96px">${Object.entries(SURF_KINDS).map(([k, v]) => `<option value="${k}"${q.kind === k ? " selected" : ""}>${v.label}</option>`).join("")}</select><span style="min-width:34px">gloss</span><input type="range" data-ltp-sg="${i}" min="0" max="100" step="1" value="${q.gloss == null ? 0 : q.gloss}" style="flex:1"><b style="min-width:24px;text-align:right">${q.gloss == null ? 0 : q.gloss}</b><button class="ghost" data-ltp-sx="${i}" title="Remove this surface">✕</button></div>`).join("") : `<div style="color:var(--pc-dim)">none yet</div>`)
        + `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><button data-ltp="findSurf" title="✨ Segment Anything (SAM 3) finds the floor, walls, ceiling, windows and furniture in the picture under this layer">✨ Find surfaces</button><label title="Tint the surfaces on the picture (while a light tool is on)"><input type="checkbox" data-ltp="showSurf"${S.lightSurfShow ? " checked" : ""}> 👁 show</label><button class="ghost" data-ltp="selSurf" title="The current selection as a surface (fix or add what ✨ missed)">＋ selection as</button><select data-ltp="selKind">${Object.entries(SURF_KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></div>`;
      const CM = CAM();
      if (CM) {   // 3.275.0: 📷 Camera + ✨ Fit grids
        const cam = P.camera || {}, cf = P.camfit || null, ph = (k, u) => (cf && cf[k] != null ? `≈ ${k === "tilt" ? r1(cf[k]) : r2(cf[k])}${u}` : "");
        const fld = (k, label, val, hint, step, tip, w) => `<label title="${tip}" style="display:inline-flex;align-items:center;gap:4px;margin:2px 2px 2px 0">${label} <input type="number" data-ltc="${k}" step="${step}" value="${val == null ? "" : val}" placeholder="${hint}" style="width:${w || 58}px"></label>`;
        h += `<div style="margin-top:8px"><b>📷 Camera</b> <span style="color:var(--pc-dim)">- how the photo was taken: an empty box is estimated (≈) from the floor, the ceiling and the ✨ AI depth; type what you know (indoors the ceiling height, outdoors the camera height + tilt)</span></div>`
          + `<div style="display:flex;flex-wrap:wrap;align-items:center;column-gap:6px">`
          + fld("fov", "Lens", cam.fov, cf ? `≈ ${Math.round(cf.fov)}` : "60", 1, "The lens: its field of view across the picture (°) - or its focal length in the next box", 48) + "°"
          + fld("focal", "", cam.fov != null ? Math.round(CM.fovToFocal(cam.fov)) : "", cf ? `≈ ${Math.round(cf.focal)}` : "31", 1, "The focal length, 35 mm equivalent (mm) - a phone's main camera is about 24 - 26", 44) + "mm"
          + fld("tilt", "Tilt", cam.tilt, ph("tilt", "°"), 0.5, "How far the camera looks up (+) or down (-), in degrees - or drag the horizon line on the picture", 52) + "°"
          + fld("hc", "Camera", cam.hc, ph("hc", ""), 0.05, "The camera's height above the floor / ground (m)") + "m"
          + fld("hceil", "Ceiling", cam.hceil, ph("hceil", ""), 0.05, "Indoors: the ceiling's height above the floor (m) - empty outdoors") + "m"
          + `</div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:2px">`
          + `<button class="ghost" data-ltc="pick" title="📏 Click a point on the picture (the far wall, a door…), then type its distance from the camera">📏 ${cam.dist && cam.dist.x != null ? "point ✓" : "pick a point"}</button>`
          + fld("dist", "distance", cam.dist && cam.dist.m != null ? cam.dist.m : "", cf && cf.check != null ? `≈ ${r2(cf.check)}` : "", 0.1, "The point's distance from the camera (m): with no height typed it sets the size of everything; with one it is a check (the fit's own distance shows)", 54) + "m"
          + (cam.dist ? `<button class="ghost" data-ltc="distX" title="Forget the point">✕</button>` : "")
          + `</div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px"><button data-ltc="fit" title="✨ Fit grids: the floor, ceiling and walls (the ✨ SAM 3 surfaces + the ✨ AI depth) become perspective grids - the ceiling's is the 📐 light plane; the tilt, heights and the reflections' Eye come from them where not typed">✨ Fit grids</button><label title="Show the grids and the horizon on the picture (while a light tool is on)"><input type="checkbox" data-ltc="showGrids"${S.lightGridShow !== false ? " checked" : ""}> 👁 grids</label></div>`
          + (cf ? `<div data-ltc-say style="color:var(--pc-dim);margin-top:3px">${esc(camSay(cf))}</div>` : "");
        if (RB()) {   // 3.279.0: 📦 Room box (B1) - the room settings live here, not on the long top bar
          const b = boxOf(P), lk = (b && b.lock) || {}, bf = (k, label, val, tip, step, w) => `<label title="${tip}" style="display:inline-flex;align-items:center;gap:4px;margin:2px 2px 2px 0">${label} <input type="number" data-ltb="${k}" step="${step}" value="${val}" style="width:${w || 56}px${lk[k] != null ? ";font-weight:bold" : ""}"></label>`;
          h += `<div style="margin-top:8px"><b>📦 Room box</b> <span style="color:var(--pc-dim)">- one box is the floor, the ceiling and the walls (the front hidden): drag its corners onto the room's corners - the box and the camera re-solve and it stays square (Shift-drag keeps the camera); a typed size is kept (bold)</span></div>`;
          if (b) h += `<div style="display:flex;flex-wrap:wrap;align-items:center;column-gap:6px">`
            + bf("L", "L", r2(b.L), "Length: across, along the back wall (m) - its left side stays", 0.05) + "m"
            + bf("W", "W", r2(b.W), "Width: from the front (behind you) to the back wall (m) - the back wall stays", 0.05) + "m"
            + bf("H", "H", r2(b.H), "Height: floor to ceiling (m) = the 📷 ceiling height", 0.05) + "m"
            + bf("turn", "Turn", r1(b.turn), "How the room is turned to the camera (°): 0 = its back wall square on", 0.5, 50) + "°"
            + `</div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px"><button class="ghost" data-ltb="draw" title="Draw the box again: click the floor where the back wall meets it, its left end then its right end">📦 Draw again</button><button class="ghost" data-ltb="free" title="Take the box away: its floor, ceiling and walls stay as free grids (each corner moves on its own - for a room that is not a box)">⬚ Free grids</button><span style="color:var(--pc-dim)">${esc(boxSay(b))} · ${{ fit: "from ✨ Fit grids", drawn: "drawn", edited: "edited" }[b.src] || ""}</span></div>`
            + (() => { const O = OP() ? OP().list(P) : [], nd = O.filter((o) => o.kind === "door").length, nw = O.length - nd; return `<div data-ltb-ops style="color:var(--pc-dim);margin-top:3px">🚪 ${O.length ? [nd ? nd + " door" + (nd === 1 ? "" : "s") : "", nw ? nw + " window" + (nw === 1 ? "" : "s") : ""].filter(Boolean).join(", ") + " - nothing goes on them, daylight comes in through the glass" : "no doors or windows"} · the 📦 tool's 🚪 Door / 🪟 Window draw them on a wall${(P.surfaces || []).some((q) => q.kind === "window") ? " (✨ Fit grids takes them from the 🪟 window surfaces)" : ""}</div>`; })();   // 3.284.0 (B4)
          else h += `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:2px"><button data-ltb="draw" title="Click the floor where the back wall meets it (its left end, then its right end) - the box stands on that line; ✨ Fit grids builds one by itself indoors">📦 Draw a box</button>${(P.grids || []).length ? `<span style="color:var(--pc-dim)">the grids now are free (each corner on its own) - ✨ Fit grids or 📦 Draw makes them one box</span>` : ""}</div>`;
        }
      }
      return h + `<div style="margin-top:8px"><button data-ltp="edit" title="The 💡 light tools (F9): move, aim, add lights">✏ Edit the lights (F9)</button></div><div style="color:var(--pc-dim);margin-top:4px">The Move tool moves all its lights; the layer's mask and opacity limit where it lights.</div></div>`;
    }
    const setP = (A, f, label, live) => { if (live) E.liveSet(A, (x) => { x.adj.params = f(Object.assign({}, x.adj.params)); }); else E.setLayer(A, label, (x) => { x.adj.params = f(Object.assign({}, x.adj.params)); }); };
    function propsBind(box, A) {
      const sc = box.querySelector('[data-ltp="scope"]'), ed = box.querySelector('[data-ltp="edit"]');
      if (sc) sc.onchange = () => { setP(A, (P) => Object.assign(P, { scope: sc.value === "below" ? "below" : "all" }), "💡 light " + sc.value); if (st && st.L === A) st.scope = sc.value; };
      if (ed) ed.onclick = () => { st = null; const i = S.layers.indexOf(A); if (i >= 0) S.active = i; E.setTool("light_bulb"); };
      box.querySelectorAll("[data-ltp-o]").forEach((el) => {
        const k = el.dataset.ltpO, out = el.parentNode.querySelector("b");
        el.onkeydown = (ev) => ev.stopPropagation();
        el.oninput = () => { out.textContent = el.value; setP(A, (P) => Object.assign(P, { opts: Object.assign({}, P.opts, { [k]: +el.value }) }), null, true); };
        el.onchange = () => E.commitLive("💡 rim " + k.replace(/^rim/, "").toLowerCase());
      });
      box.querySelectorAll("[data-ltp-z]").forEach((el) => {
        const id = el.dataset.ltpZ, out = el.parentNode.querySelector("b");
        el.onkeydown = (ev) => ev.stopPropagation();
        el.oninput = () => { out.textContent = el.value; setP(A, (P) => Object.assign(P, { front: Object.assign({}, P.front, { [id]: +el.value }) }), null, true); };
        el.onchange = () => E.commitLive("💡 distance in front");
      });
      box.querySelectorAll("[data-ltp-ai]").forEach((el) => { el.onclick = () => frontAi(A, el.dataset.ltpAi); });
      const fs = box.querySelector('[data-ltp="findSurf"]'), ss = box.querySelector('[data-ltp="selSurf"]'), sk = box.querySelector('[data-ltp="selKind"]');   // 3.273.0
      if (fs) fs.onclick = () => findSurfaces(A);
      const sh = box.querySelector('[data-ltp="showSurf"]'); if (sh) sh.onchange = () => { S.lightSurfShow = sh.checked; if (sh.checked && !isLT(S.tool)) { st = null; const i = S.layers.indexOf(A); if (i >= 0) S.active = i; E.setTool(store.get("tool", "light_down")); } E.drawOverlay(); };
      if (ss) ss.onclick = () => surfaceFromSel(A, sk ? sk.value : "floor");
      const surfSet = (i, f, label, live) => setP(A, (Q) => { const L2 = (Q.surfaces || []).map((x) => Object.assign({}, x)); if (L2[i]) f(L2, i); return Object.assign(Q, { surfaces: L2.filter(Boolean) }); }, label, live);
      box.querySelectorAll("[data-ltp-sk]").forEach((el) => { el.onchange = () => surfSet(+el.dataset.ltpSk, (L2, i) => { L2[i].kind = el.value; }, "🧱 surface kind"); });
      box.querySelectorAll("[data-ltp-sx]").forEach((el) => { el.onclick = () => surfSet(+el.dataset.ltpSx, (L2, i) => { L2[i] = null; }, "🧱 remove a surface"); });
      box.querySelectorAll("[data-ltp-sg]").forEach((el) => {
        const out = el.parentNode.querySelector("b"); el.onkeydown = (ev) => ev.stopPropagation();
        el.oninput = () => { out.textContent = el.value; surfSet(+el.dataset.ltpSg, (L2, i) => { L2[i].gloss = +el.value; }, null, true); };
        el.onchange = () => E.commitLive("🧱 gloss");
      });
      const toLights = () => { st = null; const i = S.layers.indexOf(A); if (i >= 0) S.active = i; if (!isLT(S.tool)) E.setTool(store.get("tool", "light_down")); else { begin(); E.renderOptions(); } };
      box.querySelectorAll("[data-ltb]").forEach((el) => {   // 3.279.0: 📦 Room box
        const k = el.dataset.ltb;
        if (k === "draw") { el.onclick = () => { toLights(); boxDraw(A); }; return; }
        if (k === "free") { el.onclick = () => boxFree(A); return; }
        el.onkeydown = (ev) => ev.stopPropagation();
        el.onchange = () => setBoxDim(A, k, el.value === "" ? null : +el.value);
      });
      box.querySelectorAll("[data-ltc]").forEach((el) => {   // 3.275.0: 📷 Camera
        const k = el.dataset.ltc;
        if (k === "fit") { el.onclick = () => fitGrids(A); return; }
        if (k === "showGrids") { el.onchange = () => { S.lightGridShow = el.checked; if (el.checked) toLights(); E.drawOverlay(); }; return; }
        if (k === "pick") { el.onclick = () => { camPick = A.id; S.lightGridShow = true; toLights(); E.drawOverlay(); say("📏 click the point on the picture (the far wall, a door…) - then type its distance from the camera"); }; return; }
        if (k === "distX") { el.onclick = () => setCamera(A, "dist", null); return; }
        el.onkeydown = (ev) => ev.stopPropagation();
        el.onchange = () => {
          const v = el.value === "" ? null : +el.value; if (v != null && !Number.isFinite(v)) return;
          if (k === "focal") return setCamera(A, "fov", v == null || v <= 0 ? null : Math.round(CAM().focalToFov(v) * 10) / 10);
          if (k === "dist") return setCamera(A, "dist", (A.adj.params.camera || {}).dist || v != null ? { m: v } : null);
          setCamera(A, k, v);
        };
      });
    }
    /** 3.273.0: the picture under a light layer (it and the layers above hidden) */
    function pictureUnder(A) {
      const i = S.layers.indexOf(A), hid = S.layers.filter((x, k) => k >= i && x.visible !== false);
      hid.forEach((x) => { x.visible = false; }); try { return E.flatten(); } finally { hid.forEach((x) => { x.visible = true; }); }
    }
    /** SAM's mask PNGs (255 = the thing) -> one packed mask (<= 512 a side) */
    async function packMasks(masks) {
      const k = Math.min(1, 512 / Math.max(S.w, S.h)), gw = Math.max(1, Math.round(S.w * k)), gh = Math.max(1, Math.round(S.h * k)), u = new Uint8Array(gw * gh);
      const c = doc.createElement("canvas"); c.width = gw; c.height = gh; const g = ctx(c);
      for (const m of masks) { const im = await E.imgOf(m.url); g.clearRect(0, 0, gw, gh); g.drawImage(im, 0, 0, gw, gh); const d = g.getImageData(0, 0, gw, gh).data; for (let j = 0; j < u.length; j++) { const v = d[j * 4]; if (v > u[j]) u[j] = v; } }
      return { w: gw, h: gh, b64: packMaskB64(u) };
    }
    /** ✨ Find surfaces: SAM 3 reads each kind's words in the picture under the light layer (one at a time; the busy pill shows) */
    async function findSurfaces(A) {
      if (!E.segRequest) { say("🧱 Segment Anything is not available here - Select ▸ Segment Anything Settings… installs it"); return false; }
      const src = pictureUnder(A);
      const go = async () => {
        const out = [];
        for (const [kind, K] of Object.entries(SURF_KINDS)) {
          say(`🧱 finding the ${K.label.replace(/^\S+ /, "").toLowerCase()}…`);
          const j = await E.segRequest("text", { prompt: K.words, instances: false, refine: true }, src); if (!j) return null;
          if (j.masks && j.masks.length) out.push({ kind, gloss: K.gloss, mask: await packMasks(j.masks) });
        }
        return out;
      };
      let got = null; try { got = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("🧱 Finding the room's surfaces (SAM 3)", go) : go()); } catch (e) { say("🧱 " + e.message); return false; }
      if (!got) return false;
      setP(A, (Q) => Object.assign(Q, { surfaces: got }), "🧱 surfaces");
      say(got.length ? `🧱 found ${got.map((q) => SURF_KINDS[q.kind].label).join(", ")} - reflections now land only on what is glossy; fix one with ＋ selection as, or its gloss` : "🧱 nothing found - try ＋ selection as");
      return got.length > 0;
    }
    /** ＋ the selection as a surface of a kind (replaces that kind's) */
    function surfaceFromSel(A, kind) {
      if (!(S.sel && S.selCount)) { say("🧱 select the floor (or the wall, the window…) first, then ＋ selection as"); return false; }
      const m = maskFromSel(S.sel, S.w, S.h, 512), K = SURF_KINDS[kind] || SURF_KINDS.floor;
      setP(A, (Q) => Object.assign(Q, { surfaces: (Q.surfaces || []).filter((x) => x.kind !== kind).concat([{ kind, gloss: K.gloss, mask: { w: m.w, h: m.h, b64: packMaskB64(m.data) } }]) }), "🧱 " + K.label);
      say(`🧱 the selection is the ${K.label.replace(/^\S+ /, "").toLowerCase()} now`); return true;
    }
    /** ✨ a layer in front gets its own AI depth (rendered alone), kept small in the light layer; a second click takes it off */
    async function frontAi(A, id) {
      const P = A.adj.params || {};
      if ((P.frontAi || {})[id]) { setP(A, (Q) => { const f = Object.assign({}, Q.frontAi); delete f[id]; return Object.assign(Q, { frontAi: f }); }, "💡 quick shape in front"); return true; }
      const L = S.layers.find((x) => String(x.id) === String(id)); if (!L || !E.depth) { say("✨ AI depth is not available here"); return false; }
      id = L.id; const keep = new Set([id].concat(D.descendants(S.layers, id).map((x) => x.id))); for (let p = L.parent; p; p = (S.layers.find((x) => x.id === p) || {}).parent) keep.add(p);
      const hid = S.layers.filter((x) => !keep.has(x.id) && x.visible !== false); hid.forEach((x) => { x.visible = false; });
      let pic; try { pic = E.flatten(); } finally { hid.forEach((x) => { x.visible = true; }); }
      say(`✨ finding the shape of "${L.name}"…`);
      let r = null; try { r = await E.depth.ai(pic, `💡 Lights - the shape of "${L.name}", so the light wraps round it`); } catch (e) { say("✨ " + e.message); }
      if (!r) return false;
      const { gw, gh } = gridOf(r.w, r.h, 256), D2 = RL.resample(r.D, r.w, r.h, gw, gh), b = new Uint8Array(gw * gh); for (let i = 0; i < b.length; i++) b[i] = Math.round(clamp(D2[i], 0, 1) * 255);
      setP(A, (Q) => Object.assign(Q, { frontAi: Object.assign({}, Q.frontAi, { [id]: { w: gw, h: gh, b64: packMaskB64(b) } }) }), `✨ the shape of ${L.name}`);
      say(`✨ "${L.name}" has its own shape now - the light wraps round it`); return true;
    }
    /** 3.255.0: a PSD has no light layer: its look baked into pixels - Layers below: the picture under it lit (in its place); All
     *  layers: the whole picture lit (pcpsd puts it on top of its list) */
    function bake(L) {
      if (!isLL(L)) return null;
      if ((L.adj.params || {}).scope === "below") {
        const i = S.layers.indexOf(L), anc = new Set(); for (let p = L.parent; p; p = (S.layers.find((x) => x.id === p) || {}).parent) anc.add(p);
        const hid = S.layers.filter((x, k) => k > i && !anc.has(x.id) && x.visible !== false); hid.forEach((x) => { x.visible = false; });
        try { return E.flatten(); } finally { hid.forEach((x) => { x.visible = true; }); }
      }
      return E.flatten();
    }
    /* leaving the tool ends the session (everything is on the layer already); Image ▸ ✨ Relight opens it */
    const setBase = E.setTool;
    E.setTool = function (t) { const was = S.tool; if (isLT(was) && !isLT(t) && st) { E.commitLive(); st = null; } const r = setBase.apply(this, arguments); if (isLT(t) && S.w) { begin(); E.renderOptions(); } return r; };
    /* 3.271.0 (Tim: "a lighting layer will automatically show the grid when clicked and all the lights in the layer will remain
       editable individually"): a click on a light layer in Layers opens the light tools on it (the last one used), its grid shown */
    const rowBase = E.onLayerRowClick;
    E.onLayerRowClick = (Ly) => {
      if (rowBase) { try { rowBase(Ly); } catch (e) { /* the other listener */ } }
      if (!isLL(Ly)) return;
      if (!isLT(S.tool)) { st = null; E.setTool(store.get("tool", "light_down")); }
      else { st = null; begin(); E.renderOptions(); E.drawOverlay(); }
    };
    const toolBase = E.setTool;
    E.setTool = function (t) { if (isLT(t)) store.set("tool", t); return toolBase.apply(this, arguments); };
    /** 3.284.0 (B4): pcopenings' changes - the openings written into the layer (live while dragging, one undo step when final); the lights
     *  on a wall pushed off them, the text / shapes on the box redrawn */
    function openingsSet(L2, label, final) {
      if (!st || !st.L) return false;
      E.liveSet(st.L, (x) => { x.adj.params = Object.assign({}, x.adj.params, { openings: L2 }); });
      if (boxOf(LP()) && LP().camfit) placeOn(st.lights, LP());
      sync(label, !!final); if (E.boxLayers) E.boxLayers.refresh(); return true;
    }
    /** surfaces' masks (the most of each cell) on a grid <= 256 a side -> {m, w, h} */
    function maskOf(list) {
      const { gw, gh } = gridOf(S.w, S.h, 256), m = new Float32Array(gw * gh);
      for (const q of list || []) { if (!q || !q.mask || !q.mask.b64) continue; const g = maskGrid({ w: q.mask.w, h: q.mask.h, data: b64.from(q.mask.b64) }, gw, gh); for (let j = 0; j < m.length; j++) if (g[j] > m[j]) m[j] = g[j]; }
      return { m, w: gw, h: gh };
    }
    E.lights = { signXY, blkStart, blkSet, blkDel, groundAt, blkPx, furnDepth, dapAdd, dapSet, dapDel, openingsSet, maskOf, boxDraw, setBoxDim, boxState: () => boxPick, setOn: (L, f, o) => { const r = setOn(L, f, o); if (r) sync("📦 on the box", true); return r; }, washFrom: (A) => { const P = (A && A.adj && A.adj.params) || {}; return wgLights(P, planeLights((P.lights || []).filter((q) => q.type !== "sign"), P.plane), (P.opts || {}).wb).map((c) => c.P); }, begin, done, apply: done, discard: () => { st = null; drag = null; E.drawOverlay(); }, state: () => st, setDepth, setEnv, glossFrom, loadEnvFile, setScope, newLayer, hitAt, sunXY, aimXY, endXY, propsHtml, propsBind, frontAi, bake, frontsOf, findSurfaces, surfaceFromSel, fitGrids, setCamera, camPick: () => camPick, washInfo: (A) => { const P = (A && A.adj && A.adj.params) || {}, LT = planeLights((P.lights || []).filter((q) => q.type !== "sign"), P.plane), g = gridOf(S.w, S.h, 256), F = new Float32Array(g.gw * g.gh * 3); return { walls: wallsOf(P).length, lights: wgLights(P, LT, (P.opts || {}).wb).length, cells: washWalls(F, P, LT, Object.assign({}, P.opts), S.w, S.h, g.gw, g.gh), masked: !!washMask(P, g.gw, g.gh), blockers: (() => { const B = furnBlockers(P, S.w, S.h, g.gw, g.gh); return B ? B.n : 0; })(), shaded: (() => { const B = furnBlockers(P, S.w, S.h, g.gw, g.gh), F2 = new Float32Array(g.gw * g.gh * 3).fill(1); return shadeFloor(F2, P, LT, Object.assign({}, P.opts), S.w, S.h, g.gw, g.gh, B); })() }; }, setPlane, onPlane, planeOf: () => PLn(), isLayer: isLL, recompute: () => E.renderSoon && E.renderSoon() };
  }
  const PCLights = Object.assign({ install }, pure);
  if (isNode) module.exports = PCLights;
  else root.PCLights = PCLights;
})(typeof window !== "undefined" ? window : globalThis);
