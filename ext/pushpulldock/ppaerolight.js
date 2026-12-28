/* bitGen Studio — ext/pushpulldock/ppaerolight.js (3.553.0): THE AIRCRAFT'S LIGHTS (window.PPAeroLight / require() - its first part pure).
 * Tim (26 Dec, verbatim): "add the nav lights and landing lights"
 *
 *   list(S)            [{id, kind, name, color, at, dir, half, r}] red left, green right, white at the back (each only seen from its own side, as the rules have it), white
 *                      strobes on the tips, a red beacon on top, landing lights in the wing's front edge; at and dir in the aircraft's axes (x back, y right, z up, metres)
 *   parts(out, S, t)   their glass and lamps as closed bodies (k "light"), from ppaerogeo.js
 *   level(kind, t)     how bright it is at the time t: the beacon and the strobes flash
 *   seen(light, d)     0 … 1 for somebody in the direction d from it
 *   cfg(S, pt)         the simulator's [LIGHTS] lines;   page: glow(T, S) -> {group, update(o)}  the shine and the landing lights' beam in ▶ Fly */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, rq = (n, g) => (node ? require("./" + n + ".js") : root[g]), P = () => rq("ppaero", "PPAero"), F = rq("ppfoil", "PPFoil"), RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const KINDS = { nav: "Position lights", strobe: "Strobes", beacon: "Red beacon", land: "Landing lights" }, RED = "#ff2418", GREEN = "#12d464", WHITE = "#f6f9ff", E0 = 0.9, E1 = 0.955;
  const fits = (S) => S.wing.span >= 4 && S.eng.type !== "none", on = (S) => !!S.lights, unit = (S) => clamp(S.wing.span / 9.76, 0.55, 1.6);
  const tipAt = (S, e, x, out) => { const w = S.wing, p = P().place(w, Math.abs(e), P().wingZ(S), w.brk, w.dih, w.dih2, w.twist, w.inc), a = (p.tw || 0) * RAD, z = F.get(w.foil).camber(x) * p.c, u = (x - 0.25) * p.c; return [p.x + u * Math.cos(a) + z * Math.sin(a), (e < 0 ? -1 : 1) * (p.y + (out || 0)), p.z - u * Math.sin(a) + z * Math.cos(a)]; };
  function list(S) {
    if (!on(S)) return []; const k = unit(S), w = S.wing, b = S.body, L = [], add = (id, kind, name, color, at, dir, half, r) => L.push({ id, kind, name, color, at, dir, half, r: r * k }), sw = 56 * RAD;
    [-1, 1].forEach((s) => { const n = s < 0 ? "left" : "right"; add("nav" + (s < 0 ? "L" : "R"), "nav", "Nav light, " + n, s < 0 ? RED : GREEN, tipAt(S, s, 0.13, 0.012 * k), [-Math.cos(sw), s * Math.sin(sw), 0], 55, 0.055); add("strobe" + (s < 0 ? "L" : "R"), "strobe", "Strobe, " + n, WHITE, tipAt(S, s, 0.13 + 0.13 * k / Math.max(0.3, w.tip), 0.008 * k), [0, s, 0], 100, 0.034); });
    const f = P().finsOf(S), mid = f.find((v) => v.y === 0), q = S.fin, tipX = (v) => v.x + q.root / 4 + q.h * Math.tan(q.sweep * RAD), end = P().bodyAt(S, b.len);
    if (S.eng.type === "rear" && f.length) f.forEach((v, i) => add("tail" + i, "nav", "Nav light, back" + (f.length > 1 ? (v.y < 0 ? ", left" : ", right") : ""), WHITE, [tipX(v) + 0.74 * q.tip, v.y, v.z + q.h * 0.985], [1, 0, 0], 70, 0.03)); else add("tail", "nav", "Nav light, back", WHITE, [b.len + 0.006 * k, 0, end.mid], [1, 0, 0], 70, 0.032);
    add("beacon", "beacon", "Beacon", RED, mid ? [tipX(mid), 0, mid.z + q.h + 0.02 * k + (S.tail.type === "t" ? 0.05 : 0)] : [0.5 * b.len, 0, P().topAt(S, 0.5 * b.len) + 0.02 * k], [0, 0, 1], 180, 0.052);
    const DR = S.drawn && rq("ppaerodrawn", "PPAeroDrawn"); [-1, 1].forEach((s) => [0.33, 0.67].forEach((u, i) => add("land" + (s < 0 ? "L" : "R") + (i + 1), "land", "Landing light, " + (s < 0 ? "left" : "right"), WHITE, tipAt(S, s * lerp(E0, E1, u), 0.004), [-Math.cos(3.5 * RAD), 0, -Math.sin(3.5 * RAD)], 26, 0.045))); return DR ? DR.lights(S, L) : L;
  }
  function parts(out, S, t) {
    const L = list(S); if (!L.length) return; const k = unit(S), w = S.wing, f = F.get(w.foil);
    L.filter((l) => l.kind !== "land").forEach((l) => { const e = t.make("light", l.name, l.color, { light: l.id }), a = l.kind === "nav" && l.id !== "tail" ? [1.35, 0.6, 0.62] : l.kind === "beacon" ? [1.05, 0.62, 0.95] : [1.1, 0.75, 0.75]; t.egg(e, l.at, l.r * a[0], l.r * a[1], l.r * a[2], 1.25); out.push(e); });
    [-1, 1].forEach((s) => { const n = s < 0 ? "left" : "right", g = t.make("light", "Landing light glass, " + n, "#c4ced5"), b = t.make("light", "Landing light, " + n, WHITE, { light: "land" + (s < 0 ? "L" : "R") }), X = 0.07, R = []; for (let i = 0; i <= 5; i++) { const e = s * lerp(E0, E1, i / 5), p = P().place(w, Math.abs(e), P().wingZ(S), w.brk, w.dih, w.dih2, w.twist, w.inc), q = Object.assign({}, p, { y: s * p.y, g: s * p.g }), d = 0.0035 * k / p.c, xs = Array.from({ length: 8 }, (_, j) => X * Math.pow(1 - j / 7, 2)), grow = (x) => d * Math.sqrt(Math.max(0, x / X)); R.push(xs.map((x) => t.at3(q, x - d * (1 - x / X), f.up(x) + grow(x))).concat(xs.slice(0, 7).reverse().map((x) => t.at3(q, x - d * (1 - x / X), f.lo(x) - grow(x))))); } t.loft(g, R); L.filter((l) => l.kind === "land" && (l.id[4] === "L") === (s < 0)).forEach((l) => t.egg(b, l.at, l.r * 0.5, l.r, l.r * 0.85, 1)); out.push(g, b); });
  }
  function level(kind, t) { if (kind === "strobe") { const u = t % 1.3; return u < 0.05 || (u > 0.17 && u < 0.22) ? 1 : 0; } if (kind === "beacon") { const u = (t % 1.15) / 1.15; return u < 0.28 ? Math.sin(u / 0.28 * Math.PI) : 0.03; } return 1; }
  function seen(l, d) { const n = Math.hypot(...d) || 1, a = Math.acos(clamp((d[0] * l.dir[0] + d[1] * l.dir[1] + d[2] * l.dir[2]) / n, -1, 1)) / RAD; return clamp((l.half + 8 - a) / 8, 0, 1); }
  /** the simulator's lines: Type 1 beacon, 2 strobe, 3 navigation, 5 landing; pt = a place in its feet from the datum */
  function cfg(S, pt) {
    const FX = { navL: "NavigationRed", navR: "NavigationGreen" }, T = { nav: 3, strobe: 2, beacon: 1, land: 5 }, turn = (l) => (l.kind === "land" ? "4, 0, 0" : l.id === "navL" || l.id === "strobeL" ? "0, 0, 90" : l.id === "navR" || l.id === "strobeR" ? "0, 0, -90" : /^tail/.test(l.id) ? "180, 0, 0" : "0, 0, 0");
    return list(S).filter((l) => l.kind !== "land" || l.id.endsWith("1")).map((l, i) => ["lightdef." + i, `Name:${l.id}#Type:${T[l.kind]}#Index:1#LocalPosition:${pt(l.at).replace(/\s/g, "")}#LocalRotation:${turn(l).replace(/\s/g, "")}#EffectFile:LIGHT_ASOBO_${FX[l.id] || { nav: "NavigationWhite", strobe: "StrobeSimple", beacon: "BeaconTop", land: "Landing" }[l.kind]}#PotentiometerIndex:1#EmMesh:""`]);
  }
  const CIRCUITS = [["CIRCUIT_LIGHT_NAV", "10, 15", "Nav_Lights"], ["CIRCUIT_LIGHT_STROBE", "15, 25", "Strobe_Lights"], ["CIRCUIT_LIGHT_BEACON", "10, 20", "Beacon"], ["CIRCUIT_LIGHT_LANDING", "60, 100", "Landing_Lights"]];
  const pure = { KINDS, fits, on, list, parts, level, seen, cfg, CIRCUITS }; if (node) { module.exports = pure; return; } root.PPAeroLight = pure; const doc = root.document; if (!doc) return;

  /* ================================ in ▶ Fly ================================ */
  function glow(T, S) {
    const L = list(S), G = new T.Group(), c = doc.createElement("canvas"); c.width = c.height = 128; { const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.09, "rgba(255,255,255,.85)"); r.addColorStop(0.22, "rgba(255,255,255,.26)"); r.addColorStop(0.5, "rgba(255,255,255,.06)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
    const tx = new T.CanvasTexture(c), Q = L.map((l) => { const m = new T.SpriteMaterial({ map: tx, color: l.color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }), s = new T.Sprite(m); s.frustumCulled = false; s.renderOrder = 5; G.add(s); return { l, s, m }; });
    const beams = ["L", "R"].filter((s) => L.some((l) => l.id === "land" + s + "1")).map((s) => { const b = new T.SpotLight(0xfff4de, 0, 900, 13 * RAD, 0.7, 1); G.add(b, b.target); return { b, l: L.find((q) => q.id === "land" + s + "1") }; }), v = new T.Vector3(), w = new T.Vector3(), I = new T.Matrix4(), size = S.wing.span;
    /** o = {W the aircraft's place, cam, t, dark 0-1, lit {nav, strobe, beacon, land}, inside} -> what the ground is lit with: {at, dir, power} */
    return { group: G, lights: Q, update(o) {
      I.copy(o.W).invert(); const eye = w.copy(o.cam.position).applyMatrix4(I).clone(), out = {}; Q.forEach((q) => { const l = q.l, a = o.lit[l.kind] ? level(l.kind, o.t) : 0, d = [eye.x - l.at[0], eye.y - l.at[1], eye.z - l.at[2]], n = Math.hypot(...d), k = a * seen(l, d); out[l.id] = a; q.s.visible = k > 0.01 && !(o.inside && n < 0.3 * size); if (!q.s.visible) return; const push = Math.min(l.kind === "land" ? 0.8 : l.kind === "beacon" ? 0.14 : 0.28, 0.3 * n) / n; q.s.position.copy(v.set(l.at[0] + d[0] * push, l.at[1] + d[1] * push, l.at[2] + d[2] * push).applyMatrix4(o.W)); const big = l.kind === "land" ? 2.1 : l.kind === "strobe" ? 2.6 : l.kind === "beacon" ? 1.6 : 1.35, r = big * lerp(0.35, 1, o.dark) * (0.1 * size * 0.55 + n * 0.018); q.s.scale.set(r, r, 1); q.m.opacity = k * lerp(l.kind === "land" ? 0.75 : 0.5, 1, o.dark); });
      const u = o.lit.land ? 1 : 0; beams.forEach(({ b, l }) => { b.intensity = 170 * u * lerp(0.15, 1, o.dark); b.position.set(l.at[0] - 0.12, l.at[1], l.at[2]).applyMatrix4(o.W); b.target.position.set(l.at[0] + l.dir[0] * 50, l.at[1] * 0.6, l.at[2] + l.dir[2] * 50).applyMatrix4(o.W); }); const m = beams.length ? beams[0].l : null; if (!m) return { power: 0, now: out }; const at = v.set(m.at[0], 0, m.at[2]).applyMatrix4(o.W).toArray(), dir = v.set(m.dir[0], 0, m.dir[2]).transformDirection(o.W).toArray(); return { at, dir, power: u * o.dark, now: out };
    }, dispose() { tx.dispose(); Q.forEach((q) => q.m.dispose()); beams.forEach(({ b }) => b.dispose && b.dispose()); } };
  }
  root.PPAeroLight.glow = glow;
})(typeof window !== "undefined" ? window : globalThis);
