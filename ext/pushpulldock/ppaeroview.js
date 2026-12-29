/* bitGen Studio — ext/pushpulldock/ppaeroview.js (3.544.0): THE AIRCRAFT IN THE SKETCHER'S VIEW (window.PPAeroView / require()). Tim's words are in ppfoil.js.
 *
 *   attach(V) -> {show(S, B), look(mode, X, W, B), wind(on), box(), group}
 *     the aircraft (ppaerogeo.js), coloured plain / by the air's pressure / by the spar's stress; the markers: centre of gravity, centre of pressure, neutral
 *     point, the weakest spot; 3.545.0: what is on board as boxes and the limits of the balance as a green bar under it (q.load), pitch(degrees) = the nose moves; arrows for lift, weight and drag; the wind tunnel's smoke, running while it is open; the propeller turning in it
 * Pure (tested): shade(part) smooth corners, sharp edges · pressures(X) the pressure at any place of a wing · ramps cpColor / useColor */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, P = node ? require("./ppaero.js") : root.PPAero, F = node ? require("./ppfoil.js") : root.PPFoil, C = node ? require("./ppaerocalc.js") : root.PPAeroCalc, GE = node ? require("./ppaerogeo.js") : root.PPAeroGeo;
  const RAD = Math.PI / 180, clamp = F.clamp, mixc = (a, b, k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const NEUTRAL = hex("#c9c7c1"), SUCK = hex("#1f5fbf"), PUSH = hex("#c8352b"), CALM = hex("#d9d6cd"), AMBER = hex("#e8a21c"), RED = hex("#c3171c");
  /** pressure coefficient -> colour: suction blue, still air grey, pressure red */
  const cpColor = (cp) => (cp < 0 ? mixc(NEUTRAL, SUCK, clamp(-cp / 1.6, 0, 1)) : mixc(NEUTRAL, PUSH, clamp(cp, 0, 1)));
  /** share of what the spar may carry -> colour: pale, amber at two thirds, red at the limit */
  const useColor = (u) => (u < 0.66 ? mixc(CALM, AMBER, clamp(u / 0.66, 0, 1)) : mixc(AMBER, RED, clamp((u - 0.66) / 0.34, 0, 1)));
  /** a part as loose triangles with its normals: smooth where the surface bends gently, sharp at edges */
  function shade(p, deg) { if (p.nrm) { const n = p.idx.length, P3 = new Float32Array(n * 3), N3 = new Float32Array(p.nrm); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P3[i * 3 + k] = p.pos[p.idx[i] * 3 + k]; return { pos: P3, nrm: N3, ref: null }; }
    const n = p.idx.length / 3, FN = new Float32Array(n * 3), by = Array.from({ length: p.pos.length / 3 }, () => []), cos = Math.cos((deg || 42) * RAD), q = p.pos;
    for (let i = 0; i < n; i++) { const a = p.idx[i * 3] * 3, b = p.idx[i * 3 + 1] * 3, c = p.idx[i * 3 + 2] * 3, ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], vx = q[c] - q[a], vy = q[c + 1] - q[a + 1], vz = q[c + 2] - q[a + 2]; FN[i * 3] = uy * vz - uz * vy; FN[i * 3 + 1] = uz * vx - ux * vz; FN[i * 3 + 2] = ux * vy - uy * vx; for (let k = 0; k < 3; k++) by[p.idx[i * 3 + k]].push(i); }
    const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = Math.hypot(FN[i * 3], FN[i * 3 + 1], FN[i * 3 + 2]) || 1e-30;
    const pos = new Float32Array(n * 9), nrm = new Float32Array(n * 9), ref = p.ref ? new Array(n * 3) : null;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const v = p.idx[i * 3 + k], o = (i * 3 + k) * 3; let x = 0, y = 0, z = 0; for (const j of by[v]) { if ((FN[i * 3] * FN[j * 3] + FN[i * 3 + 1] * FN[j * 3 + 1] + FN[i * 3 + 2] * FN[j * 3 + 2]) / (L[i] * L[j]) >= cos) { x += FN[j * 3]; y += FN[j * 3 + 1]; z += FN[j * 3 + 2]; } }
      const l = Math.hypot(x, y, z) || 1; pos[o] = q[v * 3]; pos[o + 1] = q[v * 3 + 1]; pos[o + 2] = q[v * 3 + 2]; nrm[o] = x / l; nrm[o + 1] = y / l; nrm[o + 2] = z / l; if (ref) ref[i * 3 + k] = p.ref[v];
    }
    return { pos, nrm, ref };
  }
  /** the pressure over every strip: the section's own flow at the lift the strip has there -> cp(surf, side, e, x, up) */
  function pressures(X) {
    const by = {}, { L, R } = X.now; L.T.forEach((s, k) => {
      if (s.hid) return; const c = s.ctl && s.ctl.c ? s.ctl : null, d = c ? c.d * P.effect(c.d) : 0, fl = F.flow(s.foil, d ? { c: c.c, d } : null), cs = Math.max(0.2, Math.cos(s.swp)), st = R.st[k], a = fl.alphaOf(clamp(R.cl[k] / cs, -3.2, 3.2)), cp = fl.cp(a), n = cp.length, U = [], B = [];
      for (let i = 0; i < n; i++) (i < n / 2 ? B : U).push([c && d && fl.P[i][0] > 1 - c.c ? fl.xm[i] : fl.xm[i], cp[i]]); B.reverse(); const pack = (Q) => ({ x: Q.map((q) => q[0]), c: Q.map((q) => q[1]) });
      const key = s.surf + "|" + s.side + (s.surf === "fin" ? "" : ""); (by[key] = by[key] || []).push({ e: (s.e0 + s.e1) / 2, up: pack(U), lo: pack(B), st });
    });
    Object.values(by).forEach((Q) => Q.sort((a, b) => a.e - b.e));
    const one = (q, x, up) => { const T = up > 0 ? q.up : q.lo; let v = F.interp(T.x, T.c, x); if (q.st > 1 && up > 0) v = v + (Math.max(-0.7, F.interp(T.x, T.c, 0.5)) - v) * clamp((q.st - 1) / 0.5, 0, 1); return v; };
    return (surf, side, e, x, up) => { const Q = by[surf + "|" + side]; if (!Q) return 0; let i = 0; while (i < Q.length - 1 && Q[i + 1].e < e) i++; const a = Q[i], b = Q[Math.min(i + 1, Q.length - 1)], k = b === a ? 0 : clamp((e - a.e) / (b.e - a.e), 0, 1); return one(a, x, up) * (1 - k) + one(b, x, up) * k; };
  }
  const pure = { shade, pressures, cpColor, useColor };
  if (node) { module.exports = pure; return; }

  /* ================================ the view ================================ */
  function attach(V) {
    const T = V.T, G = new T.Group(), body = new T.Group(), over = new T.Group(), smoke = new T.Group(); G.name = "pp-aero"; [body, over, smoke].forEach((g) => G.add(g)); V.scene.add(G); V.hideOnShot = (V.hideOnShot || []).concat([over, smoke]);
    const A = { S: null, B: null, on: false, raf: 0, t: 0, mode: "plain", tilt: null };
    const clear = (g) => { while (g.children.length) { const c = g.children.pop(); if (c.userData.held) continue; c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.keep) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); } };
    const lin = (c) => { const k = new T.Color(); if (k.setRGB.length >= 4 && T.SRGBColorSpace) k.setRGB(c[0], c[1], c[2], T.SRGBColorSpace); else { k.setRGB(c[0], c[1], c[2]); if (k.convertSRGBToLinear) k.convertSRGBToLinear(); } return [k.r, k.g, k.b]; };
    /** 3.551.0: the painted aircraft (ppaeropaint.js) */
    function painted(S, B) { const PT = root.PPAeroPaint, own = PT.own(S, B), was = A.dress; A.dress = PT.dress(T, S, own, { R: V.R, N: 2048, done: () => V.draw() }); if (was) root.setTimeout(() => was.mat.dispose(), 0); B.parts.forEach((p) => { const w = A.dress.of(p); add(p, null, { m: w.m, uv: w.uv, open: true }); }); inside(S, B); }
    /** 3.555.0: what is seen through the open windows (ppaerocabin.js), kept until the cabin changes */
    function inside(S, B) {
      const C = root.PPAeroCabin; if (!C || !C.on(S)) return; const key = JSON.stringify([S.body, S.panel || 0, S.wing.x, S.kind]), W = GE.toWorld(S, B.up); let I = A.inn; if (!I || I.key !== key) { const PG = root.PPGauges, pan = S.panel ? PG.clean(S.panel) : PG.standard(S), K = root.PPAeroRig.cockpit(S, pan), by = new Map(); if (I) { I.geo.forEach((q) => q.g.dispose()); if (I.tex) I.tex.dispose(); } C.build(S, K).concat(K.parts).forEach((p) => { const s = shade(p), q = by.get(p.color) || { P: [], N: [] }; q.P.push(s.pos); q.N.push(s.nrm); by.set(p.color, q); }); I = A.inn = { key, geo: [] };
        by.forEach((q, c) => { const n = q.P.reduce((a, v) => a + v.length, 0), P2 = new Float32Array(n), N2 = new Float32Array(n); let o = 0; q.P.forEach((v, i) => { for (let j = 0; j < v.length; j += 3) { const N = q.N[i]; P2[o + j] = -v[j + 1]; P2[o + j + 1] = v[j]; P2[o + j + 2] = v[j + 2]; N2[o + j] = -N[j + 1]; N2[o + j + 1] = N[j]; N2[o + j + 2] = N[j + 2]; } o += v.length; }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P2, 3)); g.setAttribute("normal", new T.BufferAttribute(N2, 3)); I.geo.push({ g, m: new T.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0, side: T.DoubleSide }) }); });
        const c = root.document.createElement("canvas"); c.width = 1200; c.height = pan.h; try { PG.draw(c.getContext("2d"), pan, Object.assign(root.PPAeroPanel.demo(S, 4), { in3d: !!pan.pit })); } catch (e) { /* dark ones then */ } I.tex = new T.CanvasTexture(c); if (T.SRGBColorSpace) I.tex.colorSpace = T.SRGBColorSpace; const m = new T.MeshBasicMaterial({ map: I.tex, side: T.DoubleSide }); root.PPAeroRig.screens(K, pan).forEach((f) => { const g = new T.BufferGeometry(), P2 = []; for (let j = 0; j < 12; j += 3) P2.push(-f.pos[j + 1], f.pos[j], f.pos[j + 2]); g.setAttribute("position", new T.Float32BufferAttribute(P2, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(f.uv.map((v, i) => (i % 2 ? 1 - v : v)), 2)); g.setIndex(f.idx); I.geo.push({ g, m }); }); }
      const at = W([0, 0, 0]), H = new T.Group(); H.position.set(...at); I.geo.forEach((q) => { const o = new T.Mesh(q.g, q.m); o.raycast = () => {}; o.userData.aero = "Cabin"; o.receiveShadow = true; H.add(o); }); H.userData.held = true; body.add(H);
    }
    function add(p, colour, q) {
      let s = shade(p); if (p.name === "Body" && q && q.open) { s = root.PPAeroForm.cutout(A.S, p, { pos: s.pos, nrm: s.nrm, uv: q.uv }); q = Object.assign({}, q, { uv: s.uv }); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(s.pos, 3)); g.setAttribute("normal", new T.BufferAttribute(s.nrm, 3));
      const al = q && q.alpha != null ? q.alpha : p.alpha, m = q && q.m ? q.m : new T.MeshStandardMaterial({ color: colour ? 0xffffff : p.color, vertexColors: !!colour, roughness: p.k === "eng" ? 0.45 : 0.62, metalness: 0, transparent: al < 1, opacity: al, depthWrite: al >= 1, side: T.DoubleSide });
      if (colour) { const c = new Float32Array(s.pos.length); for (let i = 0; i < s.pos.length / 3; i++) { const k = lin(colour(s.ref ? s.ref[i] : null, i, s)); c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; } g.setAttribute("color", new T.BufferAttribute(c, 3)); }
      if (q && q.uv) g.setAttribute("uv", new T.BufferAttribute(q.uv, 2));
      const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.aero = p.name; o.raycast = () => {}; if (p.spin) { const h = new T.Group(); h.position.set(...p.spin.at); g.translate(-p.spin.at[0], -p.spin.at[1], -p.spin.at[2]); h.add(o); h.userData.spin = true; body.add(h); } else body.add(o); return o;
    }
    /* ---- markers, always seen through the skin */
    const cv = (n, f) => { const c = root.document.createElement("canvas"); c.width = n; c.height = n; f(c.getContext("2d"), n); const t = new T.CanvasTexture(c); if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; return t; };
    function sprite(p, size, tex, dx, dy, aspect) { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false })); s.position.set(...p); s.scale.set(size * (aspect || 1), size, 1); if (dx != null) s.center.set(dx, dy); s.renderOrder = 20; s.raycast = () => {}; over.add(s); return s; }
    const DOT = { cg: (g, n) => { const r = n / 2 - 3, c = n / 2; g.fillStyle = "#fff"; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); g.fillStyle = "#111"; [[0, 0.5], [1, 1.5]].forEach(([a, b]) => { g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a * Math.PI, b * Math.PI); g.fill(); }); g.lineWidth = 4; g.strokeStyle = "#111"; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); },
      cp: (g, n) => { const c = n / 2; g.fillStyle = "#1f5fbf"; g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.arc(c, c, c - 5, 0, 7); g.fill(); g.stroke(); }, np: (g, n) => { const c = n / 2; g.fillStyle = "#2f8f4e"; g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.moveTo(c, 4); g.lineTo(n - 4, c); g.lineTo(c, n - 4); g.lineTo(4, c); g.closePath(); g.fill(); g.stroke(); },
      hot: (g, n) => { const c = n / 2; g.strokeStyle = "#fff"; g.lineWidth = 11; g.beginPath(); g.arc(c, c, c - 8, 0, 7); g.stroke(); g.strokeStyle = "#c3171c"; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 8, 0, 7); g.stroke(); } };
    function label(p, text, dx, dy) { const c = root.document.createElement("canvas"), g0 = c.getContext("2d"); g0.font = "600 26px system-ui, sans-serif"; const w = Math.ceil(g0.measureText(text).width) + 20; c.width = w; c.height = 38; const g = c.getContext("2d"); g.font = "600 26px system-ui, sans-serif"; g.fillStyle = "#14120fdd"; g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, 38, 8); else g.rect(0, 0, w, 38); g.fill(); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 10, 20); const t = new T.CanvasTexture(c); if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; const s = sprite(p, 0.019, t, dx, dy, w / 38); s.userData.text = text; return s; }
    function arrow(p, d, len, color, r) {
      const g = new T.Group(), m = () => new T.MeshBasicMaterial({ color, depthTest: false, transparent: true }), L = Math.max(1e-6, Math.abs(len)), head = Math.min(L * 0.4, r * 7), a = new T.Mesh(new T.CylinderGeometry(r, r, L - head, 10), m()), b = new T.Mesh(new T.ConeGeometry(r * 2.8, head, 14), m()); a.position.y = (L - head) / 2; b.position.y = L - head / 2; g.add(a, b); g.position.set(...p); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d).multiplyScalar(len < 0 ? -1 : 1).normalize()); [a, b].forEach((o) => { o.renderOrder = 18; o.raycast = () => {}; }); over.add(g); return g;
    }
    function show(S, B) { over.visible = true; A.S = S; A.B = B || (S ? GE.build(S) : null); }
    /** mode: plain | pressure | stress;  q = {markers, arrows, smoke, tilt} */
    function look(mode, X, st, q) {
      clear(body); clear(over); clear(smoke); G.rotation.set(0, 0, 0); G.position.set(0, 0, 0); A.tilt = null; A.bent = null;
      // 3.576.0: an aircraft that is a drawing of yours: the drawing itself takes the colours (ppaerotint.js), and stands aside for them
      const TI = root.PPAeroTint, own = !!(A.S && !A.S.show && TI && TI.on(A.S) && (mode !== "plain" || (q && (q.markers || q.load || q.arrows || q.smoke)))); if (V.away && own !== !!V.isAway) V.away(own);
      G.visible = !!(A.S && (A.S.show || own)); if (!G.visible) { V.draw(); return; }
      const S = A.S, B = A.B, W = GE.toWorld(S, B.up), span = S.wing.span, L = Math.max(span, S.body.len);
      if (own) { const u = mode === "stress" && st ? (A.useOf && A.useOf.st === st ? A.useOf : (A.useOf = Object.assign((e) => F.interp(st.st.map((r) => r.e), st.st.map((r) => r.use), e), { st }))) : null; body.add(TI.mesh(T, S, q && q.load ? "plain" : mode === "stress" && !st ? "plain" : mode === "pressure" && !X && !(q && q.was) ? "plain" : mode, X, u, q && q.body, q && q.load ? 0.3 : 1)); }
      else if (mode === "pressure" && X) { const cp = pressures(X), vel = C.velocity(X), o = [0, 0, 0], q0 = { }; B.parts.forEach((p) => { if (p.ref) { const f = p.k === "ctl" && /Spoiler/.test(p.name); add(p, (r) => (f ? PUSH : cpColor(cp(r[0], r[1], r[2], clamp(r[3], 0.004, 0.99), r[4])))); } else if (p.name === "Body") add(p, (r, i, s) => { const x = s.pos[i * 3 + 1] - S.at[1], y = -(s.pos[i * 3] - S.at[0]), z = s.pos[i * 3 + 2] - S.at[2] - B.up, k = Math.round(x * 1e4) + "_" + Math.round(y * 1e4) + "_" + Math.round(z * 1e4); if (!q0[k]) { const u = P.bodyAt(S, x), g = 1.06; vel(x, y * g, u.mid + (z - u.mid) * g, o); const a = Math.hypot(...o); q0[k] = cpColor(clamp(1 - a * a, -1.2, 1) * 0.8); } return q0[k]; }); else add(p); }); }
      else if (mode === "stress" && st) { const Y = st.st.map((r) => r.e), U = st.st.map((r) => r.use), use = (e) => F.interp(Y, U, e); B.parts.forEach((p) => (p.k === "wing" || ((p.k === "ctl" || p.k === "flap" || p.k === "tab") && p.ref && p.ref[0][0] === "wing") ? add(p, (r) => mixc(CALM, useColor(use(r[2])), 0.75), { alpha: 0.42 }) : add(p, null, { alpha: 0.35 }))); const foil = F.get(S.wing.foil); add(GE.spar(S, C.section, foil.up(S.spar.at) - foil.lo(S.spar.at)), (r) => useColor(use(r[2]))); }
      else if (S.paint && S.paint.on && root.PPAeroPaint && !(q && q.load)) painted(S, B);
      else B.parts.forEach((p) => add(p, null, q && q.load && (p.k === "body" || p.k === "wing") ? { alpha: 0.32 } : { open: !(q && q.load) })); if (!(mode === "pressure" && X) && !(mode === "stress" && st) && !(q && q.load) && !(S.paint && S.paint.on) && !own) inside(S, B);
      const at = (x, z) => W([x, 0, z]), wz = P.wingZ(S);
      if (X && q && q.markers) {
        const c = at(X.cg, X.w.z); sprite(c, 0.03, cv(64, DOT.cg)); label(c, "Centre of gravity", 0.5, 2.1);
        const np = at(X.np, X.w.z); sprite(np, 0.026, cv(64, DOT.np)); label(np, "Neutral point", -0.12, -0.35);
        if (X.cp != null && X.cp > -0.5 * L && X.cp < 1.5 * L) { const p = at(X.cp, wz); sprite(p, 0.026, cv(64, DOT.cp)); label(p, "Centre of pressure", 1.08, -0.6); }
      }
      if (X && q && q.arrows) {
        const r = 0.0045 * L, a = S.alpha * RAD, up = [0, -Math.sin(a), Math.cos(a)], back = [0, Math.cos(a), Math.sin(a)], cpx = X.cp != null && X.cp > -0.5 * L && X.cp < 1.5 * L ? X.cp : X.np, k = 0.3 * L, n = clamp(X.n, -2.2, 2.2); if (Math.abs(n) > 0.02) arrow(at(cpx, wz), up, k * n, "#1f5fbf", r); arrow(at(X.cg, X.w.z), up.map((v) => -v), k, "#111111", r); const d = clamp(X.drag / X.w.N, 0, 1.2); if (d > 0.003) arrow(at(cpx, wz), back, Math.max(k * d * 2, 0.03 * L), "#c8352b", r); }
      if (q && q.load) load3(q.load, W, L);
      if (st && mode === "stress") { const w = S.wing; [1, -1].forEach((s) => { const p = P.place(w, st.worst.e, wz, w.brk, w.dih, w.dih2, w.twist, w.inc), h = W([p.x + (S.spar.at - 0.25) * p.c, s * p.y, p.z]); sprite(h, 0.04, cv(64, DOT.hot)); if (s > 0) label(h, "Weakest here", 0.5, -1.1); }); }
      if (X && q && q.smoke) wind3(X, W, L);
      if (q && q.tilt) { const rise = 0.16 * L; lean(S.alpha, W([X ? X.cg : S.wing.x, 0, 0]), rise); A.tilt = { rise }; }
      V.draw();
    }
    /** 3.576.0: the wings at n times the weight (K = PPAeroTests.breaks), fold = degrees they have folded where they broke */
    function bend(K, n, fold) {
      if (!A.S || !A.B || !root.PPAeroTint) return; const S = A.S, o = root.PPAeroGeo.toWorld(S, A.B.up)([0, 0, 0]), v = { x: o[0], y: o[1], z: o[2] }; if (!A.bent) { A.bent = []; body.traverse((m) => { if (m.isMesh && m.geometry && m.geometry.attributes.position && !m.parent.userData.spin) { const base = m.userData.base || m.geometry.attributes.position.array.slice(), H = root.PPAeroTint.hang(base, S, K, v); if (H.I.length) A.bent.push([m, base, H]); } }); }
      A.bent.forEach(([m, base, H]) => { const p = m.geometry.attributes.position; root.PPAeroTint.bend(p.array, base, S, K, n, fold, H); p.needsUpdate = true; }); over.visible = !(n > 1 || fold); V.draw();
    }
    /** the nose up by so many degrees, about a point */
    function lean(deg, c, rise) { const a = -deg * RAD, s = Math.sin(a), k = Math.cos(a); G.rotation.x = a; G.position.set(0, c[1] - (c[1] * k - c[2] * s), c[2] - (c[1] * s + c[2] * k) + (rise || 0)); }
    function pitch(deg, X) { if (deg == null || !A.S || !A.B) { G.rotation.set(0, 0, 0); G.position.set(0, 0, 0); } else lean(deg, GE.toWorld(A.S, A.B.up)([X.cg, 0, X.w.z]), 0); V.draw(); }
    /** what is on board: a box for each place, as big as its weight; under the aircraft the bar the balance must stay over */
    function load3(Q, W, L) {
      const S = A.S, b = S.body, seen = []; const boxOf = (c, s, col) => { const g = new T.BoxGeometry(s[0], s[1], s[2]), m = new T.Mesh(g, new T.MeshStandardMaterial({ color: col, roughness: 0.6 })); m.position.set(c[0], c[1], c[2]); m.raycast = () => {}; over.add(m); const e = new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color: 0x14120f })); e.position.copy(m.position); e.raycast = () => {}; over.add(e); return m; };
      Q.wb.items.forEach((i) => { if (i.fuel && i.tank && i.tank.in !== "body" && i.kg > 0) { const fill = i.kg / (i.max || 1) * (Q.wb.kind === "fuel" ? 1 - Q.wb.used : 1), p = P.place(S.wing, i.tank.in === "tips" ? 1 : (i.tank.from + i.tank.to) / 2, P.wingZ(S), S.wing.brk, S.wing.dih, S.wing.dih2, 0, 0); if (i.tank.in === "wing" && fill > 0.001) GE.tank(S, i.tank, fill).forEach((t) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(t.pos, 3)); g.setIndex(t.idx); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: "#3f7fd0", roughness: 0.4, side: T.DoubleSide })); m.raycast = () => {}; m.userData.tank = i.name; over.add(m); }); label(W([i.x, p.y, p.z]), i.name, 0.5, -0.8); return; } const kg = i.fuel && Q.wb.kind === "fuel" ? i.kg * (1 - Q.wb.used) : i.kg; if (!(kg > 0)) return; const u = P.bodyAt(S, i.x), w = Math.min(Math.cbrt(kg / 500), 1.5 * Math.max(u.w, 0.2 * b.w)), h = Math.min(w, 1.5 * Math.max(u.h, 0.2 * b.h)), l = kg / 500 / (w * h), n = seen.filter((x) => Math.abs(x - i.x) < 0.5 * w).length; seen.push(i.x); boxOf(W([i.x, 0, u.mid - u.h * 0.3 + h * 0.5 * (n ? 1.6 : 0.4)]), [w, Math.min(l, 1.6 * w), h], i.fuel ? "#3f7fd0" : "#e08a2e"); label(W([i.x, 0, u.mid + b.h * 0.8]), i.name, 0.5, -0.2 - 1.15 * ((seen.length - 1) % 4)); });
      const z = -b.h * 0.5 - Math.max(0.12 * b.h, S.gear.type === "none" ? 0.1 * b.h : 0.3 * S.gear.h), y = 0.35 * b.w, ok = Q.inside, mid = (Q.fwd + Q.aft) / 2, bar = boxOf(W([mid, 0, z]), [2 * y, Q.aft - Q.fwd, 0.05 * b.h], "#2f9e57"); bar.userData.limits = [Q.fwd, Q.aft];
      const c = W([Q.w.x, 0, Q.w.z]), f = W([Q.w.x, 0, z]), g = new T.BufferGeometry().setFromPoints([new T.Vector3(...c), new T.Vector3(...f)]), ln = new T.Line(g, new T.LineBasicMaterial({ color: ok ? 0x2f9e57 : 0xd64545, depthTest: false, transparent: true })); ln.renderOrder = 19; ln.raycast = () => {}; over.add(ln); sprite(c, 0.03, cv(64, DOT.cg)); sprite(f, 0.022, cv(64, ok ? DOT.np : DOT.hot)); label(f, ok ? "Balanced" : Q.where === "front" ? "Nose heavy" : "Tail heavy", 0.5, 2.2);
    }
    /* ---- the smoke: ribbons a few pixels wide, running with the air */
    const VERT = "attribute vec3 tan; attribute float side; attribute float s; attribute float turb; attribute vec3 col; uniform vec2 res; uniform float time; uniform float px; uniform float amp; varying float vs; varying vec3 vc; varying float vside;"
      + "void main(){ vec3 p = position; float w = turb * amp; if (w > 0.0) { p.x += w * 0.6 * sin(s * 61.0 - time * 7.0 + position.x * 40.0); p.z += w * sin(s * 47.0 - time * 9.0 + position.x * 23.0) + w * 0.5 * sin(s * 113.0 - time * 13.0); }"
      + "vec4 a = projectionMatrix * modelViewMatrix * vec4(p, 1.0); vec4 b = projectionMatrix * modelViewMatrix * vec4(p + tan, 1.0); vec2 d = (b.xy / b.w - a.xy / a.w) * res; float l = length(d); d = l > 1e-5 ? d / l : vec2(1.0, 0.0); a.xy += vec2(-d.y, d.x) * side * px / res * a.w; gl_Position = a; vs = s; vc = col; vside = side; }";
    const FRAG = "uniform float time; varying float vs; varying vec3 vc; varying float vside; void main(){ float f = fract(vs * 5.0 - time * 0.55); float d = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.45, 1.0, f)); float e = smoothstep(0.0, 0.05, vs) * (1.0 - smoothstep(0.88, 1.0, vs)); gl_FragColor = vec4(vc, (0.16 + 0.6 * d) * e * (1.0 - 0.5 * abs(vside))); }";
    function wind3(X, W, L) {
      const S = A.S, vel = C.velocity(X), h = S.wing.span / 2, x0 = -0.35 * S.body.len - 0.25 * L * 0.5, len = S.body.len * 1.55 + 0.5 * L * 0.6, zw = P.wingZ(S), c = S.wing.root, a = Math.tan(S.alpha * RAD), lines = [], back = S.wing.x - x0;
      const lift = (y) => (Math.abs(y) / h > 1 ? 1 : Math.abs(y) / h) * h * Math.tan(S.wing.dih * RAD);
      // the rake: across the span at three heights, and a comb through the middle
      for (let i = -10; i <= 10; i++) { const y = (i + 0.003) / 10 * h * 1.12; [0.04, 0.34].forEach((z) => lines.push([x0, y, zw + lift(y) + z * c - back * a * 0.94])); }
      for (let i = -5; i <= 7; i++) lines.push([x0, 0.2 * S.body.w + 1e-3, i * S.body.h * 0.3 - back * a * 0.94]);
      const strips = X.now.L.T.map((s, k) => ({ s, st: X.now.R.st[k] })).filter((q) => q.st > 1.02 && q.s.surf !== "fin"), P0 = [], TA = [], SI = [], SS = [], TU = [], CO = [], IX = [], N = 84;
      lines.forEach((p0) => {
        const Q = C.streamline(X, vel, p0, len, N), b = P0.length / 3, w = Q.map((q) => W(q)); let tu = 0;
        Q.forEach((q, i) => {
          if (strips.length) { let g = 0; for (const t of strips) { const m = t.s.mid, dx = q[0] - m[0]; if (dx > -0.1 * t.s.c && Math.abs(q[1] - m[1]) < t.s.len && Math.abs(q[2] - m[2] + dx * 0.15) < 0.55 * t.s.c) g = Math.max(g, clamp((t.st - 1) * 1.6, 0, 1)); } tu = Math.max(tu * 0.995, g); }
          const n = w[Math.min(i + 1, w.length - 1)], m = w[Math.max(i - 1, 0)], tn = [0, 1, 2].map((k) => (n[k] - m[k]) * 0.5), v = clamp((q[3] - 1) / 0.22, -1, 1), col = lin(v > 0 ? mixc([0.93, 0.94, 0.95], SUCK, v) : mixc([0.93, 0.94, 0.95], PUSH, -v)), grow = clamp(i / N * 1.6, 0.15, 1);
          for (const sd of [-1, 1]) { P0.push(...w[i]); TA.push(...tn); SI.push(sd); SS.push(i / N); TU.push(tu * grow); CO.push(...col); }
          if (i) { const e = b + i * 2; IX.push(e - 2, e - 1, e, e - 1, e + 1, e); }
        });
      });
      const g = new T.BufferGeometry(), F32 = (v, n) => new T.BufferAttribute(new Float32Array(v), n); g.setAttribute("position", F32(P0, 3)); g.setAttribute("tan", F32(TA, 3)); g.setAttribute("side", F32(SI, 1)); g.setAttribute("s", F32(SS, 1)); g.setAttribute("turb", F32(TU, 1)); g.setAttribute("col", F32(CO, 3)); g.setIndex(IX);
      const m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time: { value: A.t }, res: { value: new T.Vector2(800, 600) }, px: { value: 1.7 * (root.devicePixelRatio || 1) }, amp: { value: 0.16 * c } } }), o = new T.Mesh(g, m); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 6;
      const v2 = new T.Vector2(); o.onBeforeRender = (R) => { R.getDrawingBufferSize(v2); m.uniforms.res.value.copy(v2); m.uniforms.time.value = A.t; }; smoke.add(o); A.lines = lines.length;
    }
    /** the wind running (30 pictures a second, only while the view is on the screen) */
    function wind(on) {
      A.on = !!on; if (A.raf || !on) return; let last = 0; const step = (t) => { if (!A.on) { A.raf = 0; return; } A.raf = root.requestAnimationFrame(step); if (t - last < 32 || root.document.hidden || !V.canvas.offsetParent) return; const dt = Math.min(0.1, (t - last) / 1000); last = t; A.t += dt; body.children.forEach((c) => { if (c.userData.spin) c.rotation.y += dt * 14; }); V.draw(); }; A.raf = root.requestAnimationFrame(step);
    }
    function box() { if (!A.S || !(A.S.show || V.isAway) || !A.B) return null; const b = A.B.box, up = A.tilt ? A.tilt.rise : 0; return { min: [b.min[0], b.min[1], b.min[2] + up], max: [b.max[0], b.max[1], b.max[2] + up] }; }
    return Object.assign(A, { show, look, bend, pitch, wind, box, group: G, body, over, smoke });
  }
  root.PPAeroView = Object.assign({ attach }, pure);
})(typeof window !== "undefined" ? window : globalThis);
