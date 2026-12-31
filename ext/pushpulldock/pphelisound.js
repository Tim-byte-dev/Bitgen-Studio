/* bitGen Studio — ext/pushpulldock/pphelisound.js (3.585.0): THE SOUND OF A HELICOPTER YOU HAVE DRAWN (window.PPHeliSound / require() - pure).
 * Tim (31 Dec, verbatim): "can we add the sound , clickable switches and smart tint?"
 *
 * Nothing is recorded or taken from anywhere: each sound is worked out from the machine's own figures - the main rotor's blades going by (blades x turns), the tail fan's note,
 * the engines' whine, gearbox, air. The simulator plays plain .wav files when its sound.xml says so (WwiseData="false"); loud and high follow its own values by curves.
 *   list(S)            -> [{file, event, group, view, loop, on, vol, pitch, pos, far}]   every sound and when it is heard; S = what ppheli.js sums() gives
 *   make(S, file)      -> Float32Array at RATE, one voice; loops close without a step
 *   wav(samples)       -> the bytes of a .wav file (16 bit)
 *   xml(S)             -> the simulator's sound.xml
 *   at(points, x)      a curve's value (0 between points it is a straight line)                 Tested in scripts/test-heli584.js, played by ppheliwin.js 🔊 */
(function (root) {
  "use strict";
  const RATE = 32000, TAU = 2 * Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r = (v, n) => +(+v).toFixed(n == null ? 3 : n);
  const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }; };
  const at = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, b] = P[i - 1], [c, d] = P[i]; return b + (d - b) * (x - a) / (c - a || 1); } return P[P.length - 1][1]; };
  /** a two-pole filter, run in place: kind low / high / band */
  function filt(x, kind, f, q) { const w = TAU * clamp(f, 10, RATE * 0.45) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * (q || 0.707)), b = kind === "low" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === "high" ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al], a0 = 1 + al, a1 = -2 * c, a2 = 1 - al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = (b[0] * v + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; }
  /** noise through filters that closes on itself: made longer, its tail laid over its start */
  function noise(n, seed, chain) { const m = Math.min(n, Math.round(RATE * 0.35)), R = rnd(seed), x = new Float32Array(n + m); for (let i = 0; i < x.length; i++) x[i] = R(); chain.forEach((c) => filt(x, c[0], c[1], c[2])); const o = x.slice(0, n); for (let i = 0; i < m; i++) { const k = i / m; o[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); } return o; }
  /** a tone that fits a whole number of times into the loop */
  function tone(o, f, amp, ph) { const n = o.length, k = Math.max(1, Math.round(f * n / RATE)); for (let i = 0; i < n; i++) o[i] += amp * Math.sin(TAU * k * i / n + (ph || 0)); return o; }
  const add = (o, x, k) => { for (let i = 0; i < o.length; i++) o[i] += x[i] * k; return o; }, level = (o, peak) => { let m = 0; for (let i = 0; i < o.length; i++) m = Math.max(m, Math.abs(o[i])); if (m) for (let i = 0; i < o.length; i++) o[i] *= peak / m; return o; }, soft = (o, k) => { for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k); return o; };
  /** laid round and round the loop: f(seconds since it began) starts at each of the times */
  function strokes(n, times, len, f) { const o = new Float32Array(n), L = Math.round(len * RATE); times.forEach(([t, a, seed]) => { const i0 = Math.round(t * n), R = rnd(seed || 7); for (let i = 0; i < L; i++) o[(i0 + i) % n] += a * f(i / RATE, R); }); return o; }

  /* the machine's own notes, at full turns */
  const notes = (S) => { const rev = S.rpm / 60, T = S.tail; return { rev, pass: rev * S.blades, fanRev: T ? T.rpm / 60 : 0, fan: T ? T.rpm / 60 * T.n : 0, gear: clamp(rev * S.blades * 19.7, 380, 900), gas: clamp(2600 * Math.pow(700 / Math.max(80, S.kw / (S.engines || 1)), 0.25), 1800, 4200) }; };
  const loops = (rev, sec) => Math.max(1, Math.round(rev * sec));
  const MAKE = {
    rotor_out(S) { const N = notes(S), k = loops(N.rev, 2.4), n = Math.round(k / N.rev * RATE), b = S.blades, t = Array.from({ length: k * b }, (_, i) => [i / (k * b), 0.82 + 0.18 * Math.sin(i % b * 2.4 + 1), 11 + i % b]), f = clamp(N.pass * 2.1, 34, 90), o = strokes(n, t, 0.9 / N.pass, (x) => Math.exp(-x * N.pass * 3.6) * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 3.1 * x + 0.5)) * Math.min(1, x * 220)), w = level(noise(n, 21, [["band", 520, 0.5], ["low", 1900]]), 1); for (let i = 0; i < n; i++) { const p = (i / n * k * b) % 1; w[i] *= 0.1 + 0.9 * Math.min(1, p * 14) * Math.exp(-p * 4.2); } add(o, w, 2.1); [1, 2, 3].forEach((h) => tone(o, N.pass * h, 0.28 / h, h)); return level(soft(o, 1.1), 0.86); },
    rotor_slap(S) { const N = notes(S), k = loops(N.rev, 1.6), n = Math.round(k / N.rev * RATE), b = S.blades, t = Array.from({ length: k * b }, (_, i) => [i / (k * b), 0.75 + 0.25 * Math.cos(i % b * 1.7), 40 + i % b]), o = strokes(n, t, 0.05, (x, R) => Math.exp(-x * 95) * (0.7 * Math.sin(TAU * 155 * x) + 0.5 * Math.sin(TAU * 390 * x + 0.6) + 0.35 * R()) * Math.min(1, x * 900)); return level(filt(o, "low", 1900), 0.85); },
    rotor_in(S) { const N = notes(S), k = loops(N.rev, 2.4), n = Math.round(k / N.rev * RATE), o = new Float32Array(n); [1, 2, 3, 4, 6].forEach((h, i) => tone(o, N.pass * h, [0.62, 0.42, 0.2, 0.12, 0.07][i], i * 1.3)); tone(o, N.rev, 0.12); tone(o, N.gear, 0.085); tone(o, N.gear * 2, 0.035, 1); tone(o, N.gear + N.rev * 2, 0.04, 2); add(o, noise(n, 5, [["low", 230], ["low", 230]]), 1.5); add(o, level(noise(n, 6, [["band", 480, 0.5], ["low", 1300]]), 1), 0.8); for (let i = 0; i < n; i++) o[i] *= 0.68 + 0.32 * Math.cos(TAU * i / n * k * S.blades); return level(soft(o, 0.9), 0.8); },
    fan(S) { const N = notes(S), f = N.fanRev || 40, k = loops(f, 2), n = Math.round(k / f * RATE), o = new Float32Array(n), B = N.fan || 500; tone(o, B, 0.6); tone(o, B * 2, 0.24, 1); tone(o, B * 3, 0.1, 2); [-3, -2, -1, 1, 2, 3].forEach((q, i) => tone(o, B + q * f, [0.1, 0.13, 0.2, 0.18, 0.12, 0.09][i], i)); add(o, noise(n, 31, [["band", clamp(B * 1.4, 500, 5000), 0.8]]), 0.9); return level(soft(o, 0.8), 0.78); },
    turbine_out(S) { const N = notes(S), n = Math.round(2.6 * RATE), o = new Float32Array(n), g = N.gas; tone(o, g, 0.2); tone(o, g * 1.004, 0.15, 1); tone(o, g * 1.51, 0.13, 2); tone(o, g * 0.5, 0.1, 3); tone(o, g * 2.02, 0.06, 1); add(o, noise(n, 77, [["high", 700], ["low", 9000]]), 0.42); add(o, noise(n, 78, [["low", 260]]), 1.1); return level(o, 0.78); },
    turbine_in(S) { const N = notes(S), n = Math.round(2.6 * RATE), o = new Float32Array(n), g = N.gas; tone(o, g, 0.06); tone(o, g * 1.004, 0.045, 1); tone(o, g * 0.5, 0.025, 2); add(o, noise(n, 79, [["low", 900], ["low", 1400]]), 0.7); return level(o, 0.6); },
    wind() { const n = Math.round(3.2 * RATE), o = noise(n, 91, [["low", 750], ["high", 60]]), q = noise(n, 92, [["band", 1700, 0.8]]); for (let i = 0; i < n; i++) o[i] = o[i] * (0.85 + 0.15 * Math.sin(TAU * 2 * i / n)) + q[i] * 0.22 * (0.7 + 0.3 * Math.sin(TAU * 3 * i / n + 1)); return level(o, 0.75); },
    roll() { const n = Math.round(2 * RATE), o = noise(n, 95, [["low", 190]]); add(o, noise(n, 96, [["band", 520, 0.7]]), 0.25); return level(o, 0.7); },
    gear_motor() { const n = Math.round(1.5 * RATE), o = new Float32Array(n); [208, 416, 624, 1310].forEach((f, i) => tone(o, f, [0.5, 0.3, 0.16, 0.12][i], i)); add(o, noise(n, 51, [["band", 900, 0.6]]), 0.35); for (let i = 0; i < n; i++) o[i] *= 0.88 + 0.12 * Math.sin(TAU * 21 * i / n * 1.5); return level(soft(o, 1), 0.55); },
    servo() { const n = Math.round(1.2 * RATE), o = new Float32Array(n); tone(o, 380, 0.3); tone(o, 760, 0.16, 1); tone(o, 2150, 0.07, 2); add(o, noise(n, 52, [["band", 1500, 0.9]]), 0.2); return level(o, 0.4); },
    lock() { return hit(0.34, (t, R) => Math.exp(-t * 24) * Math.sin(TAU * (92 - 60 * t) * t) + 0.5 * Math.exp(-t * 90) * R() + 0.3 * Math.exp(-Math.abs(t - 0.055) * 120) * Math.sin(TAU * 640 * t), 0.85, 61, 2600); },
    tap() { return hit(0.09, (t, R) => Math.exp(-t * 170) * (0.7 * Math.sin(TAU * 1750 * t) + 0.5 * R()) + (t > 0.034 ? 0.45 * Math.exp(-(t - 0.034) * 260) * Math.sin(TAU * 2350 * t) : 0), 0.6, 62, 7000); },
    touch() { return hit(0.5, (t, R) => Math.exp(-t * 16) * Math.sin(TAU * 58 * t) + 0.45 * Math.exp(-t * 30) * R() + 0.16 * Math.exp(-t * 13) * Math.sin(TAU * (1250 - 700 * t) * t), 0.8, 63, 3200); },
    seek() { const n = Math.round(0.32 * RATE), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / RATE; o[i] = t < 0.09 ? Math.sin(TAU * 1180 * t) * Math.min(1, t * 400) * Math.min(1, (0.09 - t) * 400) : 0; } return level(o, 0.5); },
    locked() { return hit(0.42, (t) => Math.min(1, t * 300) * (0.7 * Math.sin(TAU * (t < 0.14 ? 1180 : 1570) * t) + 0.12 * Math.sin(TAU * 3140 * t)), 0.5, 64, 6000); },
    horn() { const n = Math.round(0.8 * RATE), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / RATE, g = t < 0.4 ? 1 : 0, e = g * Math.min(1, t * 200) * Math.min(1, (0.4 - t) * 200); o[i] = e * (0.6 * Math.sin(TAU * 760 * t) + 0.3 * Math.sin(TAU * 1520 * t) + 0.12 * Math.sin(TAU * 2280 * t)); } return level(o, 0.5); },
  };
  const hit = (sec, f, peak, seed, lp) => { const n = Math.round(sec * RATE), R = rnd(seed), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / RATE; o[i] = f(t, R) * Math.min(1, (sec - t) * 60); } return level(filt(o, "low", lp), peak); };

  /** when each is heard. on / vol / pitch: [variable, unit, …]; "L:" = one of our own (0 or 1), set by the helicopter's tick (ppheli.js) */
  function list(S) {
    const NR = "A:ROTOR RPM PCT:1", TR = "A:ROTOR RPM PCT:2", GAS = "A:TURB ENG N1:1", P = "percent", turn = [[0, 0.03], [5, 0.05], [100, 1], [115, 1.15]], up = S.mast ? r(S.mast[2] - S.cg[2], 2) : 1.5, back = S.tail ? r(S.mast[0] - S.tail.o[0], 2) : 0, tz = S.tail ? r(S.tail.o[2] - S.cg[2], 2) : 0, L = [];
    const loop = (file, event, view, on, vol, pitch, more) => L.push(Object.assign({ file, event, view, loop: true, on, vol, pitch }, more)), once = (file, event, view, on, more) => L.push(Object.assign({ file, event, view, loop: false, on }, more));
    loop("rotor_out", "custom_sound_01", "Outside", [NR, P, 2], [NR, P, [[0, 0], [15, 22], [60, 62], [100, 100]]], [NR, P, turn], { pos: [0, up, 0], far: 140 });
    loop("rotor_slap", "custom_sound_02", "Outside", [NR, P, 40], ["A:ROTOR COLLECTIVE BLADE PITCH PCT", P, [[0, 0], [30, 10], [60, 55], [100, 100]]], [NR, P, turn], { pos: [0, up, 0], far: 220 });
    loop("rotor_in", "custom_sound_03", "Inside", [NR, P, 2], [NR, P, [[0, 0], [15, 20], [60, 60], [100, 92]]], [NR, P, turn], { pos: [0, up, 0] });
    if (S.tail) loop("fan", "custom_sound_04", "Outside", [TR, P, 5], [TR, P, [[0, 0], [30, 9], [100, 34]]], [TR, P, turn], { pos: [0, tz, back], far: 60 });
    loop("turbine_out", "custom_sound_05", "Outside", [GAS, P, 3], [GAS, P, [[0, 0], [20, 18], [62, 34], [100, 50]]], [GAS, P, [[0, 0.1], [20, 0.35], [62, 0.74], [100, 1], [110, 1.08]]], { pos: [0, up * 0.7, -0.6], far: 70 });
    loop("turbine_in", "custom_sound_06", "Inside", [GAS, P, 3], [GAS, P, [[0, 0], [20, 16], [62, 30], [100, 46]]], [GAS, P, [[0, 0.1], [20, 0.35], [62, 0.74], [100, 1], [110, 1.08]]], { pos: [0, up * 0.7, -0.6] });
    loop("wind", "custom_sound_07", "Inside", ["A:AIRSPEED INDICATED", "knots", 15], ["A:AIRSPEED INDICATED", "knots", [[15, 0], [60, 24], [120, 58], [180, 95]]], ["A:AIRSPEED INDICATED", "knots", [[15, 0.75], [120, 1.05], [180, 1.25]]]);
    loop("gear_motor", "custom_sound_08", "", ["L:BITGEN_SND_GEAR", "number", 0.5], ["L:BITGEN_SND_GEAR", "number", [[0, 0], [1, 60]]], null, { pos: [0, -0.5, 0], far: 15 });
    loop("servo", "custom_sound_09", "", ["L:BITGEN_SND_SERVO", "number", 0.5], ["L:BITGEN_SND_SERVO", "number", [[0, 0], [1, 28]]], null, { pos: [0, 0, 0.5], far: 10 });
    once("lock", "custom_sound_10", "", ["L:BITGEN_SND_LOCK", "number", 0.5], { pos: [0, -0.5, 0], far: 15 });
    once("tap", "custom_sound_11", "Inside", ["L:BITGEN_SND_TAP", "number", 0.5]);
    loop("horn", "custom_warning_cockpit_sound_01", "Inside", ["L:BITGEN_SND_HORN", "number", 0.5], ["L:BITGEN_SND_HORN", "number", [[0, 0], [1, 75]]], null);
    loop("seek", "custom_sound_12", "Inside", ["L:BITGEN_SND_SEEK", "number", 0.5], ["L:BITGEN_SND_SEEK", "number", [[0, 0], [1, 45]]], null); once("locked", "custom_warning_cockpit_sound_02", "Inside", ["L:BITGEN_SND_ON", "number", 0.5]);
    loop("roll", "GROUND_ROLL", "", null, ["A:GROUND VELOCITY", "knots", [[0, 0], [3, 8], [40, 70]]], ["A:GROUND VELOCITY", "knots", [[0, 0.6], [40, 1.1]]], { group: "GroundSounds" });
    ["LEFT", "RIGHT", "CENTER"].forEach((s) => once("touch", s + "_TOUCHDOWN", "", null, { group: "GroundSounds" })); return L;
  }
  function xml(S) {
    const v = (q) => { const m = /^([AL]):([^:]+)(?::(\d+))?$/.exec(q[0]); return m[1] === "L" ? `LocalVar="${m[2]}"` : `SimVar="${m[2]}" Units="${q[1]}" Index="${m[3] || 0}"`; }, curve = (n, q) => (q ? `<${n} ${v(q)}>${q[2].map(([a, b]) => `<Point SimValue="${a}" Output="${b}"/>`).join("")}</${n}>` : "");
    const one = (s) => `\t\t<Sound WwiseData="false" WwiseEvent="${s.event}" FileName="bitgen_${s.file}"${s.on ? " " + v(s.on) : ""} Continuous="${s.loop}"${s.view ? ` ViewPoint="${s.view}"` : ""}${s.pos ? ` PositionX="${s.pos[0]}" PositionY="${r(s.pos[1], 2)}" PositionZ="${r(s.pos[2], 2)}"` : ""}${s.far && s.view !== "Inside" ? ` FullScaleDistance="${s.far}"` : ""}${s.loop ? ' FadeOutType="1" FadeOutTime="0.25"' : ""}>${s.on ? `<Range LowerBound="${s.on[2]}"/>` : ""}${curve("VolumeCurve", s.vol)}${curve("PitchCurve", s.pitch)}</Sound>\n`;
    const L = list(S), part = (g) => L.filter((s) => (s.group || "SimVarSounds") === g).map(one).join(""); return `<?xml version="1.0" encoding="utf-8"?>\n<!-- made by bitGen Studio: plain .wav files worked out from this helicopter's own figures -->\n<SoundInfo Version="1.0">\n\t<GroundSounds>\n${part("GroundSounds")}\t</GroundSounds>\n\t<SimVarSounds>\n${part("SimVarSounds")}\t</SimVarSounds>\n</SoundInfo>\n`;
  }
  const make = (S, file) => MAKE[file](S), files = (S) => [...new Set(list(S).map((s) => s.file))];
  function wav(x) { const n = x.length, b = new Uint8Array(44 + n * 2), d = new DataView(b.buffer), s = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); }; s(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); s(36, "data"); d.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.round(clamp(x[i], -1, 1) * 32767), true); return b; }
  const api = { RATE, notes, list, files, make, wav, xml, at }; if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliSound = api;
})(typeof window !== "undefined" ? window : globalThis);
