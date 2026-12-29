/* bitGen Studio — ext/pushpulldock/ppaero.js (3.544.0): THE AIRCRAFT of the Sketcher's ✈ Aerospace workspace - what it is and what its numbers are
 * (window.PPAero / require() - pure). Tim's words are in ppfoil.js.
 *
 *   PLANES / start(id)    ready-made aircraft to begin with;  clean(o) a saved one put right (every number inside its limits)
 *   surfaces(S)           its lifting surfaces cut into strips: wing, tail, canard, fin(s) - place, chord, twist, aerofoil, and which control sits there
 *   lattice(S)            a vortex lattice over them (horseshoe vortices), solved once; run(L, how) = its loads for an angle, a side angle, a roll rate
 *   The numbers people ask for (centre of gravity, stall, trim, strength …) are in ppaerocalc.js.
 *
 * Axes here: x to the back, y to the right-hand wing (the pilot's), z up; metres, kilograms, newtons. The Sketcher's: X = -y, Y = x, Z = z (nose to the front view).
 * The method: friction-free lattice + the aerofoils' own drag and stall by strip (ppfoil.js), a build-up for the body and the wheels, Munk's formula for the body's
 * pull on the nose. Good for ordinary aircraft below about half the speed of sound; an estimate, not a proof that something may fly. */
(function (root) {
  "use strict";
  const F = typeof module !== "undefined" && module.exports ? require("./ppfoil.js") : root.PPFoil, FM = typeof module !== "undefined" && module.exports ? require("./ppaeroform.js") : root.PPAeroForm;   // 3.552.0: a body after a drawing
  const RAD = Math.PI / 180, G0 = 9.80665, clamp = F.clamp, num = (v, d, a, b) => (Number.isFinite(+v) && v !== null && v !== "" ? clamp(+v, a, b) : d);

  /* ================================ what an aircraft is ================================ */
  const AIL = {
    plain: { name: "Plain", hint: "Both move by the same amount. Simple, but the wing that goes up drags more, so the nose swings away from the turn (adverse yaw)." },
    diff: { name: "Differential", hint: "The one going up moves further than the one going down. Less drag on the rising wing, so the nose swings away less." },
    frise: { name: "Frise", hint: "The nose of the aileron going up sticks out under the wing and drags there, on the wing that goes down. That pulls the nose into the turn." },
    flaperon: { name: "Flaperons", hint: "The ailerons also droop with the flaps: more lift for landing, a little less roll." },
    spoileron: { name: "Spoilerons", hint: "No ailerons: a plate opens on top of the wing that should go down. It kills lift and drags there, so the nose follows the turn." },
    elevon: { name: "Elevons", hint: "Ailerons and elevator in one, for flying wings: together they pitch, against each other they roll." },
  };
  const FLAP = {
    plain: { name: "Plain", up: 0.9, cd: 1.7, eta: 1, hint: "The back of the wing hinges down." },
    split: { name: "Split", up: 0.9, cd: 2.6, eta: 0.9, hint: "Only the underside opens. The same lift, much more drag - good for steep landings." },
    slotted: { name: "Slotted", up: 1.3, cd: 0.9, eta: 1.12, hint: "A gap lets fresh air over the flap: more lift, less drag." },
    fowler: { name: "Fowler", up: 1.5, cd: 0.75, eta: 1.35, hint: "Slides back as it goes down, so the wing gets bigger too. The most lift." },
  };
  const TAIL = { conv: "Tail low", t: "T-tail", cross: "Half way up the fin", v: "V-tail", none: "None" };
  const SHOCK = { spring: "Springy legs", oleo: "Oleo struts (gas and oil)" }, LINK = { straight: "Straight", trail: "Trailing link" };   // 3.550.0
  const GEAR = { tri: "Tricycle (nose wheel)", tail: "Tail wheel", none: "None" };
  // strength = the stress the spar may carry (bending), MPa; E = stiffness, GPa; rho = kg/m³
  const MATS = {
    balsa: { name: "Balsa", E: 3.4, s: 14, tau: 1.1, rho: 160 }, spruce: { name: "Spruce", E: 10, s: 45, tau: 6, rho: 430 }, ply: { name: "Birch plywood", E: 9, s: 50, tau: 9, rho: 680 },
    pla: { name: "3D print, PLA", E: 3.2, s: 40, tau: 20, rho: 1240 }, petg: { name: "3D print, PETG", E: 2, s: 35, tau: 18, rho: 1270 },
    al6061: { name: "Aluminium 6061-T6", E: 69, s: 276, tau: 160, rho: 2700 }, al2024: { name: "Aluminium 2024-T3", E: 73, s: 324, tau: 185, rho: 2780 }, al7075: { name: "Aluminium 7075-T6", E: 71.7, s: 503, tau: 290, rho: 2810 }, ti: { name: "Titanium Ti-6Al-4V", E: 113, s: 880, tau: 500, rho: 4430 }, steel: { name: "Steel 4130", E: 205, s: 435, tau: 250, rho: 7850 },
    glass: { name: "Glass fibre", E: 25, s: 250, tau: 40, rho: 1900 }, carbon: { name: "Carbon fibre", E: 110, s: 600, tau: 60, rho: 1600 }, carbonrod: { name: "Carbon fibre, pultruded", E: 130, s: 900, tau: 50, rho: 1580 },
  };
  // how clean the outside is: what the skin, the gaps and the cooling air cost more or less than on an ordinary aircraft built of sheet and round rivets
  const FINISH = { smooth: { name: "Smooth: flush rivets or composite, gaps sealed", skin: 1.06, gap: 0.12, cool: 0.03 }, normal: { name: "Ordinary", skin: 1.25, gap: 0.25, cool: 0.055 }, rough: { name: "Rough: fabric, struts, open joints", skin: 1.45, gap: 0.4, cool: 0.075 } };
  const CABIN = { bubble: "A bubble on top", cabin: "A closed cabin: windscreen, doors, roof" };
  const PROP = { cs: "Constant speed (its blades turn)", fixed: "Fixed blades" };
  const SPAR = { tube: "Round tube", box: "Box", ibeam: "I-beam", solid: "Solid bar" };

  const W = (o) => Object.assign({ foil: "naca2412", span: 1.5, root: 0.24, tip: 0.24, sweep: 0, dih: 0, dih2: 0, brk: 0.6, twist: 0, inc: 2, x: 0.3, pos: 1 }, o);
  const BASE = { v: 1, name: "Trainer", at: [0, 0, 0], show: true, speed: 12, height: 0, alpha: 1, load: 3.8, ballast: 0, auto: true,
    wing: W({}), ail: { on: true, type: "plain", from: 0.6, to: 0.97, c: 0.25, max: 20, ratio: 2, stick: 0, tab: 0 }, flap: { on: false, type: "plain", from: 0.12, to: 0.55, c: 0.28, max: 40, d: 0 },
    canard: { on: false, foil: "naca0012", span: 0.5, root: 0.12, tip: 0.1, sweep: 0, dih: 0, inc: 2, x: 0.05, z: 0, elev: true, c: 0.35, max: 25 },
    tail: { type: "conv", foil: "naca0009", span: 0.55, root: 0.16, tip: 0.13, sweep: 5, dih: 0, inc: 0, x: 1.0, all: false, c: 0.35, max: 25, d: 0, tab: true, tabc: 0.25, tabd: 0 },
    fin: { n: 1, foil: "naca0009", h: 0.2, root: 0.2, tip: 0.12, sweep: 25, x: 0.98, at: "body", c: 0.35, max: 25, d: 0, tab: false, tabc: 0.25, tabd: 0 },
    body: { len: 1.15, w: 0.1, h: 0.13, nose: 0.25, tail: 0.5, shape: 0.6, cabin: true, style: "bubble", form: "" },
    eng: { type: "nose", dia: 0.25, blades: 2, prop: "cs" }, finish: "normal", gear: { type: "tri", retract: false, up: 0, fair: false, nose: 0.12, main: 0.42, track: 0.3, wheel: 0.06, h: 0.09, shock: "spring", link: "straight", stroke: 0 },
    mass: { wing: 0.35, body: 0.3, tail: 0.08, eng: 0.25, engx: 0.03, gear: 0.1, fuel: 0.2, fuelx: 0.25, load: 0.1, loadx: 0.33 },
    spar: { mat: "spruce", shape: "solid", at: 0.3, w: 0.01, wall: 0.002, taper: 1, depth: 0.9 } };
  const mix = (a, b) => { const o = Array.isArray(a) ? a.slice() : Object.assign({}, a); Object.keys(b || {}).forEach((k) => { o[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && o[k] && typeof o[k] === "object" ? mix(o[k], b[k]) : b[k]; }); return o; };
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const PLANES = [
    { id: "trainer", icon: "🛩", name: "Model trainer, 1.5 m", hint: "High wing, a little dihedral, nose wheel: flies itself level", o: { wing: { foil: "clarky", dih: 3, dih2: 3 } } },
    { id: "light", icon: "🛩", name: "Light aircraft, four seats", hint: "11 m, high wing, slotted flaps, trim tab", o: { speed: 55, alpha: 1, height: 1000,
      wing: { foil: "naca2412", span: 11, root: 1.63, tip: 1.15, sweep: 0, dih: 1.7, dih2: 1.7, brk: 0.5, twist: -3, inc: 1.5, x: 1.9, pos: 1 }, ail: { type: "frise", from: 0.55, to: 0.96, c: 0.25, max: 20 }, flap: { on: true, type: "slotted", from: 0.1, to: 0.53, c: 0.3, max: 40 },
      tail: { foil: "naca0012", span: 3.4, root: 1.25, tip: 0.85, sweep: 6, x: 6.55, inc: -0.5, c: 0.4 }, fin: { foil: "naca0009", h: 1.5, root: 1.45, tip: 0.7, sweep: 35, x: 6.2, c: 0.38 }, body: { len: 7.9, w: 1.1, h: 1.3, nose: 0.2, tail: 0.55, shape: 0.7, style: "cabin" }, eng: { type: "nose", dia: 1.9, prop: "fixed" },
      gear: { type: "tri", nose: 0.95, main: 2.85, track: 2.5, wheel: 0.42, h: 0.65, fair: true }, mass: { wing: 190, body: 230, tail: 35, eng: 190, engx: 0.6, gear: 65, fuel: 110, fuelx: 2.4, load: 230, loadx: 2.45 }, spar: { mat: "al2024", shape: "ibeam", at: 0.3, w: 0.13, wall: 0.014, taper: 0.4 } } },
    // 3.549.0 (Tim: "i flew a tobago tb10 years ago, it would be good to get a model of that"): the published sizes, seats, tanks, control angles and balance limits (type
    // certificate EASA.A.378; areas from the yearbooks). Its own wing section (RA 16.3C3) is not published: the NACA one as thick, that carries it level with no angle on the body
    // 3.552.0 (Tim's three-view drawing): body, cowling, windows, fin and the tail's place are read off it; tail span and areas stay the published ones
    { id: "tb10", icon: "🏝", name: "Tobago TB10", hint: "Low wing, 180 hp, four or five seats, the whole tail moves", gross: 1150, o: { speed: 63, alpha: 1, height: 1000,
      wing: { foil: "naca4416", span: 9.76, root: 1.22, tip: 1.22, sweep: 0, dih: 4.5, dih2: 4.5, brk: 0.5, twist: 0, inc: 0, x: 2.02, pos: 0 }, ail: { type: "plain", from: 0.72, to: 0.97, c: 0.3, max: 15 }, flap: { on: true, type: "slotted", from: 0.12, to: 0.71, c: 0.34, max: 25.5 },
      tail: { foil: "naca0010", span: 3.2, root: 0.8, tip: 0.8, sweep: 0, x: 6.63, inc: 0, all: true, max: 17 }, fin: { foil: "naca0009", h: 1.57, root: 1.14, tip: 0.77, sweep: 29.5, x: 5.47, c: 0.4 }, body: { len: 7.21, w: 1.3, h: 1.25, nose: 0.2, tail: 0.55, shape: 0.75, style: "cabin", form: "tourer" }, eng: { type: "nose", dia: 1.88, blades: 2, prop: "cs" },
      gear: { type: "tri", nose: 0.85, main: 2.81, track: 2.33, wheel: 0.42, h: 0.52, fair: true, shock: "oleo", link: "trail", stroke: 0.17 }, mass: { wing: 190, body: 240, tail: 45, eng: 200, engx: 0.72, gear: 65, fuel: 110, fuelx: 2.325, load: 260, loadx: 2.8274 }, spar: { mat: "al2024", shape: "ibeam", at: 0.4, w: 0.13, wall: 0.0085, taper: 0.5 } } },
    { id: "glider", icon: "🕊", name: "Glider, 15 m", hint: "Long thin wing, T-tail, the wheel goes in", o: { speed: 27, alpha: 1, height: 1000,
      wing: { foil: "naca23012", span: 15, root: 0.95, tip: 0.42, sweep: 0, dih: 2, dih2: 4, brk: 0.6, twist: -1.5, inc: 3, x: 2.05, pos: 0.4 }, ail: { type: "diff", from: 0.58, to: 0.98, c: 0.2, max: 20, ratio: 2 }, flap: { on: true, type: "plain", from: 0.05, to: 0.56, c: 0.17, max: 15 },
      tail: { type: "t", foil: "naca0009", span: 2.7, root: 0.58, tip: 0.4, sweep: 3, x: 6.15, inc: -1, c: 0.3 }, fin: { h: 1.25, root: 0.95, tip: 0.65, sweep: 12, x: 5.85, c: 0.35 }, body: { len: 6.8, w: 0.62, h: 0.82, nose: 0.28, tail: 0.55, shape: 0.3 }, eng: { type: "none" },
      gear: { type: "tail", retract: true, up: 1, nose: 6.3, main: 2.05, track: 0, wheel: 0.34, h: 0.3 }, mass: { wing: 135, body: 95, tail: 18, eng: 0, engx: 0.5, gear: 15, fuel: 0, fuelx: 2, load: 95, loadx: 1.0 }, spar: { mat: "carbon", shape: "ibeam", at: 0.35, w: 0.075, wall: 0.009, taper: 0.4 } } },
    { id: "canard", icon: "🦆", name: "Canard, engine at the back", hint: "The small wing in front lifts too, and stalls first", o: { finish: "smooth", speed: 65, alpha: 2, height: 1000,
      wing: { foil: "naca2412", span: 8, root: 1.25, tip: 0.6, sweep: 22, dih: 0, dih2: 0, brk: 0.5, twist: -1, inc: 0.5, x: 2.75, pos: 0.35 }, ail: { type: "plain", from: 0.45, to: 0.9, c: 0.25, max: 20 }, canard: { on: true, foil: "naca4415", span: 3.5, root: 0.4, tip: 0.36, sweep: 0, inc: 2.5, x: 0.55, z: 0.12, elev: true, c: 0.3 },
      tail: { type: "none" }, fin: { n: 2, foil: "naca0009", h: 1, root: 0.62, tip: 0.35, sweep: 30, x: 4.35, at: "tips", c: 0.3 }, body: { len: 4.7, w: 0.75, h: 1, nose: 0.4, tail: 0.3, shape: 0.6 }, eng: { type: "rear", dia: 1.6 },
      gear: { type: "tri", retract: false, nose: 0.75, main: 3.3, track: 1.9, wheel: 0.34, h: 0.6, fair: true }, mass: { wing: 110, body: 120, tail: 22, eng: 125, engx: 4.2, gear: 40, fuel: 70, fuelx: 3, load: 160, loadx: 1.85 }, spar: { mat: "glass", shape: "ibeam", at: 0.3, w: 0.09, wall: 0.008, taper: 0.5 } } },
    { id: "fwing", icon: "🪃", name: "Flying wing, 1.6 m", hint: "No tail: a reflexed aerofoil, swept, elevons", o: { speed: 16, alpha: 4,
      wing: { foil: "naca23112", span: 1.6, root: 0.32, tip: 0.18, sweep: 24, dih: 1, dih2: 1, brk: 0.5, twist: -3, inc: 0, x: 0.1, pos: 0.5 }, ail: { type: "elevon", from: 0.4, to: 0.97, c: 0.22, max: 20 }, tail: { type: "none" }, fin: { n: 2, h: 0.15, root: 0.16, tip: 0.09, sweep: 30, x: 0.4, at: "tips", c: 0.3 },
      body: { len: 0.45, w: 0.09, h: 0.07, nose: 0.35, tail: 0.4, shape: 0.5, cabin: false }, eng: { type: "rear", dia: 0.2 }, gear: { type: "none" }, mass: { wing: 0.32, body: 0.12, tail: 0.03, eng: 0.12, engx: 0.42, gear: 0, fuel: 0.25, fuelx: 0.24, load: 0.12, loadx: 0.17 }, spar: { mat: "carbon", shape: "tube", at: 0.3, w: 0.008, wall: 0.0006 } } },
    { id: "jet", icon: "✈", name: "Business jet", hint: "Low swept wing, Fowler flaps, T-tail, wheels that go in", o: { finish: "smooth", speed: 125, alpha: 3, height: 3000,
      wing: { foil: "naca23012", span: 14, root: 2.9, tip: 1.05, sweep: 22, dih: 3, dih2: 3, brk: 0.4, twist: -3, inc: 1.5, x: 5.1, pos: 0 }, ail: { type: "diff", from: 0.68, to: 0.95, c: 0.24, max: 20, ratio: 1.5 }, flap: { on: true, type: "fowler", from: 0.12, to: 0.66, c: 0.26, max: 35 },
      tail: { type: "t", foil: "naca0009", span: 5, root: 1.45, tip: 0.8, sweep: 25, x: 13.3, inc: 0, c: 0.32 }, fin: { h: 2.1, root: 2.9, tip: 1.75, sweep: 40, x: 11.1, c: 0.3 }, body: { len: 14, w: 1.75, h: 1.9, nose: 0.22, tail: 0.4, shape: 0.5, press: 59 }, eng: { type: "jets", dia: 0.8 },
      gear: { type: "tri", retract: true, up: 0, nose: 1.9, main: 7.7, track: 3, wheel: 0.6, h: 0.75, shock: "oleo", stroke: 0.25 }, mass: { wing: 790, body: 1260, tail: 190, eng: 608, engx: 10, gear: 280, fuel: 1300, fuelx: 6.7, load: 500, loadx: 4.4 }, spar: { mat: "al2024", shape: "box", at: 0.35, w: 0.5, wall: 0.009, taper: 0.4 } } },
    // 3.568.0 (Tim: "can you make the a310 flyable in ms flightsim 2024"): sizes read off the drawing he had made (file ▸ examples), span, areas, sweep, weights, tanks, thrust and
    // limits as published (EASA.A.172; Airbus). Its wing section is not published: a NACA one of the same thickness. The straight wing here has the drawn one's area and middle
    { id: "a310", icon: "🛫", name: "A310 airliner", hint: "Two fans under a swept wing, Fowler flaps, slats, ten wheels", gross: 150000, o: { finish: "smooth", speed: 130, alpha: 3, height: 0, load: 2.5,
      wing: { foil: "naca2412", span: 43.9, root: 8.2, tip: 1.78, sweep: 28, dih: 6.5, dih2: 5.5, brk: 0.39, twist: -4, inc: 3, x: 14.07, pos: 0 }, ail: { type: "plain", from: 0.345, to: 0.43, c: 0.27, max: 25, mid: true, roll: true }, flap: { on: true, type: "fowler", from: 0.13, to: 0.84, c: 0.26, max: 40, slat: true },
      tail: { foil: "naca0010", span: 16.26, root: 5.27, tip: 2.42, sweep: 34, dih: 6, x: 38.28, inc: 0.7, c: 0.28, max: 25 }, fin: { foil: "naca0010", h: 8.1, root: 7.35, tip: 2.8, sweep: 40, x: 34.85, c: 0.3, max: 30 }, body: { len: 46.6, w: 5.64, h: 5.64, nose: 0.18, tail: 0.36, shape: 0.6, cabin: false, press: 57 }, eng: { type: "pods", dia: 2.9 },
      gear: { type: "tri", retract: true, up: 0, nose: 6.6, main: 22.2, track: 9.6, wheel: 1.16, h: 1.37, shock: "oleo", stroke: 0.42 }, mass: { wing: 21000, body: 33500, tail: 4200, eng: 13600, engx: 16.4, gear: 7700, fuel: 24000, fuelx: 20.6, load: 24000, loadx: 18.7 }, spar: { mat: "al2024", shape: "box", at: 0.38, w: 3.0, wall: 0.03, taper: 0.4 },
      limits: { vmo: 185.2, mmo: 0.84, vfe: 92.6, vle: 138.9, vref: 69.5, mlw: 123000, mzfw: 113000, cruise: [0.8, 10670], run: 2290, flaps: [[15, 107.9], [20, 100.3], [40, 92.6]] } } },
    { id: "bush", icon: "🏔", name: "Bush plane", hint: "Thick wing, big flaps, tail wheel: off the ground at walking pace", o: { finish: "rough", speed: 40, alpha: 3,
      wing: { foil: "naca4415", span: 10.8, root: 1.6, tip: 1.6, sweep: 0, dih: 1, dih2: 1, brk: 0.5, twist: -2, inc: 1, x: 1.75, pos: 1 }, ail: { type: "flaperon", from: 0.55, to: 0.98, c: 0.25, max: 20 }, flap: { on: true, type: "slotted", from: 0.08, to: 0.54, c: 0.3, max: 45 },
      tail: { foil: "naca0009", span: 3.3, root: 1.1, tip: 0.8, sweep: 8, x: 5.6, inc: -2, c: 0.45 }, fin: { h: 1.35, root: 1.2, tip: 0.6, sweep: 25, x: 5.5, c: 0.45 }, body: { len: 6.8, w: 0.85, h: 1.15, nose: 0.18, tail: 0.6, shape: 0.8, style: "cabin" }, eng: { type: "nose", dia: 2.1 },
      gear: { type: "tail", nose: 6.4, main: 1.6, track: 2.1, wheel: 0.7, h: 0.75 }, mass: { wing: 130, body: 150, tail: 22, eng: 150, engx: 0.5, gear: 45, fuel: 70, fuelx: 2.25, load: 180, loadx: 2.25 }, spar: { mat: "al6061", shape: "ibeam", at: 0.28, w: 0.12, wall: 0.0065, taper: 0.5 } } },
    { id: "aero", icon: "🎪", name: "Aerobatic, 7.5 m", hint: "Symmetrical aerofoil in the middle of the body: the same upside down", o: { finish: "smooth", speed: 70, alpha: 2.5, load: 6,
      wing: { foil: "naca0015", span: 7.5, root: 1.75, tip: 0.95, sweep: 0, dih: 0, dih2: 0, brk: 0.5, twist: 0, inc: 0, x: 1.75, pos: 0.5 }, ail: { type: "plain", from: 0.2, to: 0.98, c: 0.28, max: 25 }, tail: { foil: "naca0012", span: 2.7, root: 0.9, tip: 0.6, sweep: 6, x: 5.15, c: 0.5, max: 30 }, fin: { h: 1.15, root: 1.05, tip: 0.6, sweep: 15, x: 5.2, c: 0.55, max: 30 },
      body: { len: 6.2, w: 0.75, h: 0.95, nose: 0.18, tail: 0.55, shape: 0.5 }, eng: { type: "nose", dia: 1.95, blades: 3 }, gear: { type: "tail", nose: 5.9, main: 1.5, track: 1.7, wheel: 0.36, h: 0.65, fair: true }, mass: { wing: 120, body: 120, tail: 22, eng: 205, engx: 0.55, gear: 35, fuel: 50, fuelx: 1.8, load: 95, loadx: 3.1 }, spar: { mat: "carbon", shape: "box", at: 0.3, w: 0.09, wall: 0.008, taper: 0.5 } } },
  ];
  const PUB = PLANES.find((p) => p.id === "a310").o.limits, PRESS = { a310: 57, jet: 59 };   // 57 kPa = 8.3 psi, what airliners of its time have; its own is not in the type certificate's sheet
  const tankOk = (t) => { const a = num(t.from, 0.12, 0, 0.95), c = num(t.c0, 0.12, 0.02, 0.85); return { in: t.in, from: a, to: Math.max(a + 0.03, num(t.to, 0.45, 0.03, 1)), c0: c, c1: Math.max(c + 0.03, num(t.c1, 0.3, 0.05, 0.9)) }; };
  const PT = () => (typeof module !== "undefined" && module.exports ? require("./ppaeropaint.js") : root.PPAeroPaint);
  function clean(o) {
    if (!o || typeof o !== "object" || !o.wing) return null;
    o = copy(o); Object.keys(BASE).forEach((k) => { if (k !== "v" && typeof BASE[k] === "object" && (!o[k] || typeof o[k] !== "object")) delete o[k]; }); const S = mix(copy(BASE), o), big = 200, n = (g, k, a, b) => { g[k] = num(g[k], BASEOF(g, k), a, b); };
    const BASEOF = (g, k) => { for (const q of Object.keys(BASE)) if (S[q] === g) return BASE[q][k]; return BASE[k]; };
    const foil = (g, d) => { if (!F.get(g.foil)) g.foil = d; }, pick = (g, k, T, d) => { if (!Object.prototype.hasOwnProperty.call(T, g[k])) g[k] = d; }, bool = (g, k) => { g[k] = !!g[k]; };
    S.name = String(S.name || "Aircraft").slice(0, 60); S.at = [0, 1, 2].map((i) => num(S.at && S.at[i], 0, -1e4, 1e4)); S.show = S.show !== false; S.auto = S.auto !== false;
    if (S.foils && typeof S.foils === "object") Object.keys(S.foils).slice(0, 12).forEach((k) => { const f = S.foils[k]; if (/^dat:/.test(k) && f && ["ux", "uy", "lx", "ly"].every((q) => Array.isArray(f[q]) && f[q].length >= 3 && f[q].length < 400 && f[q].every(Number.isFinite))) { if (!F.own.has(k)) F.add(k, f); } else delete S.foils[k]; }); else delete S.foils;
    S.speed = num(S.speed, 12, 1, 400); S.height = num(S.height, 0, 0, 20000); S.alpha = num(S.alpha, 2, -20, 35); S.load = num(S.load, 3.8, -10, 15); S.ballast = num(S.ballast, 0, 0, 1e5);
    const w = S.wing; foil(w, "naca2412"); n(w, "span", 0.05, big); n(w, "root", 0.01, 40); n(w, "tip", 0.005, 40); n(w, "sweep", -45, 65); n(w, "dih", -30, 45); n(w, "dih2", -45, 80); n(w, "brk", 0.1, 0.95); n(w, "twist", -12, 12); n(w, "inc", -10, 15); n(w, "x", -5, big); n(w, "pos", 0, 1);
    const a = S.ail; bool(a, "on"); pick(a, "type", AIL, "plain"); n(a, "from", 0.05, 0.95); n(a, "to", 0.1, 1); if (a.to < a.from + 0.03) a.to = Math.min(1, a.from + 0.03); n(a, "c", 0.08, 0.5); n(a, "max", 1, 45); n(a, "ratio", 1, 5); n(a, "stick", -1, 1); n(a, "tab", -20, 20);
    // 3.555.0: tabs a mechanic bends on the ground, the tab along an all-moving tail, the seats. A Tobago from before gets them
    { const tb = S.kind === "tb10", o0 = (k) => o[k] || {}; [["ail", a], ["fin", S.fin]].forEach(([k, q]) => { if (o0(k).bend == null && !tb) delete q.bend; else q.bend = num(o0(k).bend, 0, -20, 20); }); S.tail.anti = num(o0("tail").anti, tb ? 0.13 : 0, 0, 0.35); const CB = typeof module !== "undefined" && module.exports ? require("./ppaerocabin.js") : root.PPAeroCabin; if (S.body.form) S.body.trim = CB && CB.LEATHER[o0("body").trim] ? o0("body").trim : "beige"; else delete S.body.trim; }
    const f = S.flap; bool(f, "on"); pick(f, "type", FLAP, "plain"); n(f, "from", 0, 0.9); n(f, "to", 0.05, 1); if (a.mid && !(a.on && f.on && a.from > f.from + 0.03 && a.to < f.to - 0.03)) delete a.mid; if (a.mid) a.mid = true; if (!a.roll) delete a.roll; else a.roll = true; if (S.ail.on && !a.mid && f.to > a.from) f.to = a.from; if (f.from > f.to - 0.03) f.from = Math.max(0, f.to - 0.03); n(f, "c", 0.08, 0.5); n(f, "max", 1, 60); n(f, "d", 0, 60); f.d = Math.min(f.d, f.max); if (f.slat) f.slat = true; else delete f.slat;
    const c = S.canard; bool(c, "on"); foil(c, "naca0012"); n(c, "span", 0.02, big); n(c, "root", 0.005, 20); n(c, "tip", 0.005, 20); n(c, "sweep", -45, 65); n(c, "dih", -30, 45); n(c, "inc", -10, 15); n(c, "x", -5, big); n(c, "z", -20, 20); bool(c, "elev"); n(c, "c", 0.08, 1); n(c, "max", 1, 45);
    const t = S.tail; pick(t, "type", TAIL, "conv"); foil(t, "naca0009"); n(t, "span", 0.02, big); n(t, "root", 0.005, 20); n(t, "tip", 0.005, 20); n(t, "sweep", -45, 65); n(t, "dih", -30, 60); n(t, "inc", -10, 10); n(t, "x", -5, big); bool(t, "all"); n(t, "c", 0.08, 0.6); n(t, "max", 1, 45); n(t, "d", -45, 45); t.d = clamp(t.d, -t.max, t.max); bool(t, "tab"); n(t, "tabc", 0.08, 0.6); n(t, "tabd", -25, 25);
    const v = S.fin; v.n = [0, 1, 2].includes(+v.n) ? +v.n : 1; foil(v, "naca0009"); n(v, "h", 0.01, 40); n(v, "root", 0.005, 30); n(v, "tip", 0.005, 30); n(v, "sweep", -30, 65); n(v, "x", -5, big); if (!["body", "tips", "tail"].includes(v.at)) v.at = "body"; n(v, "c", 0.08, 0.6); n(v, "max", 1, 45); n(v, "d", -45, 45); v.d = clamp(v.d, -v.max, v.max); bool(v, "tab"); n(v, "tabc", 0.08, 0.6); n(v, "tabd", -25, 25);
    const b = S.body; { const v = b.press == null ? PRESS[S.kind] || 0 : num(b.press, 0, 0, 100); if (v > 0 || PRESS[S.kind]) b.press = v; else delete b.press; }   // 3.576.0: the cabin's pressure over the air outside, kPa
    n(b, "len", 0.02, big); n(b, "w", 0.005, 20); n(b, "h", 0.005, 20); n(b, "nose", 0.02, 0.6); n(b, "tail", 0.05, 0.75); if (b.nose + b.tail > 0.95) b.tail = 0.95 - b.nose; n(b, "shape", 0, 1); bool(b, "cabin"); pick(b, "style", CABIN, "bubble"); pick(b, "form", FM.FORMS, "");
    const e = S.eng; if (!["nose", "rear", "jets", "pods", "wing", "none"].includes(e.type)) e.type = "none"; n(e, "dia", 0.01, 10); e.blades = Math.round(num(e.blades, 2, 2, 6)); pick(e, "prop", PROP, "cs"); pick(S, "finish", FINISH, "normal");
    const g = S.gear; pick(g, "type", GEAR, "none"); bool(g, "retract"); n(g, "up", 0, 1); if (!g.retract) g.up = 0; delete g.ext; bool(g, "fair"); n(g, "nose", -5, big); n(g, "main", -5, big); n(g, "track", 0, 40); n(g, "wheel", 0.005, 4); n(g, "h", 0.005, 10);
    // 3.550.0: what springs the wheels. An aircraft drawn before that keeps its springy legs, a Tobago gets what the real one has
    if (!Object.prototype.hasOwnProperty.call(SHOCK, (o.gear || {}).shock)) { const t = S.kind === "tb10"; g.shock = t ? "oleo" : "spring"; g.link = t ? "trail" : "straight"; } pick(g, "link", LINK, "straight"); g.stroke = num(g.stroke, 0, 0, 3); if (g.shock === "oleo") { if (!(g.stroke > 0)) g.stroke = +(0.3 * g.h).toFixed(4); g.stroke = clamp(g.stroke, 0.08 * g.h, 0.6 * g.h); }
    const m = S.mass; Object.keys(BASE.mass).forEach((k) => n(m, k, /x$/.test(k) ? -20 : 0, /x$/.test(k) ? big : 1e6));
    // 3.545.0: the loading sheet - who and what is on board, the tanks, the most it may weigh, how much of the fuel is used
    if (S.wb && typeof S.wb === "object" && Array.isArray(S.wb.items)) {
      const q = S.wb; S.wb = { items: q.items.slice(0, 14).filter((i) => i && typeof i === "object").map((i) => { const mx = num(i.max, 100, 0, 1e6); return { name: String(i.name || "Place").slice(0, 40), x: num(i.x, 0, -20, big), kg: num(i.kg, 0, 0, mx), max: mx, fuel: !!i.fuel, ...(i.fuel && i.tank && ["body", "wing", "tips"].includes(i.tank.in) ? { tank: tankOk(i.tank) } : {}) }; }), gross: num(q.gross, 0, 0, 1e7), used: num(q.used, 0, 0, 1), kind: q.kind === "battery" ? "battery" : "fuel" };
    } else delete S.wb;
    // 3.547.0: the instruments and what the hands hold (ppgauges.js), only when they were changed
    if (S.panel) { const G = typeof module !== "undefined" && module.exports ? require("./ppgauges.js") : root.PPGauges, stick = S.panel.stick, q = G ? G.clean(S.panel) : null; if (q) { S.panel = q; if (stick === "yoke" || stick === "stick") q.stick = stick; } else delete S.panel; }
    // 3.546.0: what it is built of (ppaerobuild.js), only when something on the Build or Engine page was changed
    if (S.build && typeof S.build === "object") { const q = S.build, id = (v, d) => (/^[a-z0-9]{0,14}$/.test(v == null ? "-" : String(v)) ? String(v) : d); S.build = { auto: q.auto !== false, skin: id(q.skin, "al2024"), t: num(q.t, 0.5, 0.01, 20), body: id(q.body, "al2024"), bt: num(q.bt, 0.6, 0.01, 20), ribs: num(q.ribs, 0.4, 0.02, 3), sys: num(q.sys, 0, 0, 1e5), engine: id(q.engine, ""), ...(q.sysx > 0 ? { sysx: num(q.sysx, 1, 0, big) } : {}), stall: num(q.stall, 23, 1, 90) }; } else delete S.build;
    S.lights = o.lights == null ? w.span >= 4 && S.eng.type !== "none" : !!o.lights;   // 3.553.0 (ppaerolight.js)
    // 3.551.0: the paint (ppaeropaint.js) and the liveries that were kept
    { const Q = PT(); if (Q) { S.paint = Q.clean(o.paint, S.kind, !!o.paint); const L = Q.cleanList(o.liveries, S.kind); if (L.length) S.liveries = L; else delete S.liveries; } }
    // 3.568.0: `drawn` = the drawing it belongs to is the aircraft (ppaerodrawn.js); `limits` = what its maker gives, where it is known (m/s, Mach): the highest speeds and the approach speed vref at the landing weight mlw
    if (S.drawn) S.drawn = true; else delete S.drawn;
    if (S.limits && typeof S.limits === "object") { const q = S.limits, L = {}; ["vmo", "vfe", "vle", "vref", "mlw", "mzfw", "run"].forEach((k) => { const v = q[k] == null && S.kind === "a310" ? PUB[k] : q[k]; if (v > 0) L[k] = num(v, 100, 5, /^m/.test(k) ? 1e6 : k === "run" ? 1e4 : 400); }); { const c = q.cruise || (S.kind === "a310" ? PUB.cruise : null); if (Array.isArray(c) && c.length === 2 && c.every(Number.isFinite)) L.cruise = [clamp(c[0], 0.1, 0.95), clamp(c[1], 0, 20000)]; }   // 3.576.0: the weight without fuel, the runway and the cruise (Mach, height) as published
      if (q.mmo > 0) L.mmo = num(q.mmo, 0.8, 0.1, 0.95); if (Array.isArray(q.flaps)) L.flaps = q.flaps.slice(0, 6).filter((f) => Array.isArray(f) && f.length >= 2 && f.every(Number.isFinite)).map((f) => f.slice(0, 3)); S.limits = L; } else delete S.limits;
    const s = S.spar; pick(s, "mat", MATS, "spruce"); pick(s, "shape", SPAR, "solid"); n(s, "at", 0.1, 0.7); n(s, "w", 0.0005, 3); n(s, "wall", 0.0001, 0.2); n(s, "taper", 0.1, 1); n(s, "depth", 0.2, 1);
    return S;
  }
  function start(id) { const p = PLANES.find((x) => x.id === id) || PLANES[0]; const S = mix(copy(BASE), copy(p.o)); S.name = p.name; S.kind = p.id; if (PT()) { S.paint = PT().start(p.id); const L = PT().kept(p.id); if (L.length) S.liveries = L; } return clean(S); }

  /* ================================ the lifting surfaces ================================ */
  const chordAt = (W0, e) => W0.root + (W0.tip - W0.root) * e;
  const area = (W0) => W0.span * (W0.root + W0.tip) / 2;
  const macOf = (W0) => { const t = W0.tip / W0.root; return 2 / 3 * W0.root * (1 + t + t * t) / (1 + t); };
  /** where the body's middle line is above the ground plane of the drawing: z = 0 is the body's middle */
  const wingZ = (S) => { const b = S.body, p = S.wing.pos; return (p - 0.5) * b.h * (p > 0.85 || p < 0.15 ? 0.94 : 0.8); };
  /** the wing's place at a share e of the half span: quarter-chord x, y, z, chord, twist, the slope of the panel there */
  function place(W0, e, z0, brk, dihA, dihB, twist, inc) {
    const h = W0.span / 2, c = chordAt(W0, e), b = brk == null ? 1 : brk, da = Math.tan(dihA * RAD), db = Math.tan((dihB == null ? dihA : dihB) * RAD);
    // the span stays what was typed (measured flat); the panels only rise or drop
    const y = e * h, z = z0 + (e <= b ? e * h * da : b * h * da + (e - b) * h * db), x = W0.x + W0.root / 4 + y * Math.tan(W0.sweep * RAD);
    return { x, y, z, c, tw: (inc || 0) + (twist || 0) * e, g: (e <= b ? dihA : dihB == null ? dihA : dihB) * RAD };
  }
  /** 3.555.0: the tab along an all-moving tail goes the same way as the tail, about half as far (type certificate A51EU: 0 to 15 degrees up with the tail all the way over) */
  const antiOf = (S) => (S.tail.all && S.tail.anti > 0 ? 0.47 * S.tail.d : 0);
  /** 3.568.0: is there a flap here? An airliner's aileron may sit in the middle of the flaps, behind the engine (ail.mid) */
  const flapAt = (S, m) => S.flap.on && m > S.flap.from && m < S.flap.to && !(S.ail.mid && m > S.ail.from && m < S.ail.to);
  const ROLL = [0.5, 0.8];   // ail.roll: plates on top of the outer wing that open on the side that goes down, with the aileron
  function deflections(S) {
    const a = S.ail, u = a.stick, m = a.max, big = Math.abs(u) * m, small = a.type === "diff" ? big / a.ratio : a.type === "frise" ? big / 1.3 : big, f = S.flap.on ? S.flap.d : 0;
    // stick to the right (+): the right aileron goes up (-), the left one down (+)
    let R = u >= 0 ? -big : small, L = u >= 0 ? small : -big, spR = 0, spL = 0; if (a.type === "flaperon") { R += f * 0.4; L += f * 0.4; }
    if (a.type === "elevon") { const e = S.tail.d; R += e; L += e; } if (a.type === "spoileron") { spR = u > 0 ? big : 0; spL = u < 0 ? big : 0; R = L = 0; }
    if (a.roll && a.type !== "spoileron") { spR = u > 0 ? big * 1.2 : 0; spL = u < 0 ? big * 1.2 : 0; }
    if (!a.on) R = L = spR = spL = 0; const z = (v) => (v === 0 ? 0 : v);
    return { ailR: z(R), ailL: z(L), spR, spL, flap: f, elev: S.tail.d, rud: S.fin.d };
  }
  /** all strips: {surf, side, e0, e1, a (inner place), b (outer place), foil, ctl {kind, c, d, tab {c, d}}} */
  function surfaces(S) {
    const out = [], D = deflections(S), w = S.wing, zw = wingZ(S), cut = (L, n) => { const Q = [...new Set(L.map((v) => +clamp(v, 0, 1).toFixed(4)))].sort((a, b) => a - b), R = [0]; for (let i = 1; i < Q.length; i++) { const d = Q[i] - Q[i - 1]; if (d < 0.004) continue; const k = Math.max(1, Math.round(d * n)); for (let j = 1; j <= k; j++) R.push(Q[i - 1] + d * j / k); } return R; };
    const B = [0, w.brk, 1]; if (S.ail.on) B.push(S.ail.from, S.ail.to); if (S.flap.on) B.push(S.flap.from, S.flap.to); if (S.ail.roll) B.push(...ROLL);
    const E = cut(B, 14), put = (surf, side, e0, e1, P, foil, ctl, q) => out.push(Object.assign({ surf, side, e0, e1, a: P(e0), b: P(e1 > 0.9999 ? e1 - 0.25 * (e1 - e0) : e1), foil, ctl }, q));   // the last vortex a quarter strip in from the tip (Hough): the lift ends softly there, as it does in air
    const PW = (sg) => (e) => { const p = place(w, e, zw, w.brk, w.dih, w.dih2, w.twist, w.inc); return Object.assign(p, { y: p.y * sg }); };
    for (const sg of [1, -1]) for (let i = 1; i < E.length; i++) {
      const m = (E[i] + E[i - 1]) / 2; let ctl = null;
      if (flapAt(S, m)) { ctl = { kind: "flap", c: S.flap.c, d: D.flap, type: S.flap.type }; if (S.ail.roll && m > ROLL[0] && m < ROLL[1]) ctl.rs = sg > 0 ? D.spR : D.spL; }
      else if (S.flap.on && m <= S.flap.from && m * w.span / 2 < S.body.w * 0.6) ctl = { kind: "flap", c: S.flap.c, d: D.flap * 0.8, type: S.flap.type, through: true };   // between the flaps is the body: it carries most of their lift across
      else if (S.ail.on && m > S.ail.from && m < S.ail.to) ctl = S.ail.type === "spoileron" ? { kind: "spoiler", c: 0.3, d: 0, sp: sg > 0 ? D.spR : D.spL } : { kind: "ail", c: S.ail.c, d: sg > 0 ? D.ailR : D.ailL, tab: S.ail.tab && sg > 0 ? { c: 0.2, d: S.ail.tab } : null };
      put("wing", sg, E[i - 1], E[i], PW(sg), w.foil, ctl);
    }
    const half = (surf, T, z0, ctl, dih, n, x) => { const Q = cut([0, 1], n), t = Object.assign({}, T, { x: x == null ? T.x : x }); for (const sg of [1, -1]) for (let i = 1; i < Q.length; i++) put(surf, sg, Q[i - 1], Q[i], (e) => { const p = place(t, e, z0, null, dih == null ? T.dih : dih, null, 0, T.inc + (ctl && ctl.all ? ctl.d : 0)); return Object.assign(p, { y: p.y * sg }); }, T.foil, ctl && !ctl.all ? ctl : null); };
    if (S.canard.on) { const c = S.canard; half("canard", c, c.z, c.elev ? (c.c >= 0.95 ? { kind: "elev", all: true, d: -D.elev } : { kind: "elev", c: c.c, d: -D.elev }) : null, null, 8); }
    const t = S.tail, tz = tailZ(S);
    if (t.type !== "none") half("tail", t, tz.z, t.all ? { kind: "elev", all: true, d: D.elev } : { kind: "elev", c: t.c, d: D.elev, tab: t.tab ? { c: t.tabc, d: t.tabd } : null }, t.type === "v" ? Math.max(20, t.dih || 35) : t.dih, 8, tz.x);
    if (t.type === "v") out.forEach((s) => { if (s.surf === "tail" && s.ctl && D.rud) s.ctl = Object.assign({}, s.ctl, { d: s.ctl.d + D.rud * s.side }); });
    finsOf(S).forEach((v, k) => { const Q = cut([0, 1], 6), f = S.fin, P = (e) => { const c = chordAt(f, e); return { x: v.x + f.root / 4 + e * f.h * Math.tan(f.sweep * RAD), y: v.y, z: v.z + e * f.h, c, tw: 0, g: Math.PI / 2 }; }; if (v.y === 0) { const lo = bodyAt(S, f.x + f.root * 0.4).mid; if (v.z - lo > 0.01 * f.h) out.push({ surf: "fin", side: 1, e0: 0, e1: 0, a: Object.assign(P(0), { z: lo }), b: P(0), foil: f.foil, ctl: null, fin: 0, hid: true }); }   // its foot in the body: the body carries the fin's load on, as it does the wing's
      for (let i = 1; i < Q.length; i++) put("fin", k ? -1 : 1, Q[i - 1], Q[i], P, f.foil, { kind: "rud", c: f.c, d: D.rud, tab: f.tab ? { c: f.tabc, d: f.tabd } : null }, { fin: k }); });
    return out;
  }
  function finsOf(S) {
    const f = S.fin; if (!f.n || S.tail.type === "v") return []; const top = finTop(S);
    if (f.at === "tips" && f.n === 2) { const w = S.wing, p = place(w, 1, wingZ(S), w.brk, w.dih, w.dih2, 0, 0); return [1, -1].map((s) => ({ x: p.x - w.tip / 4 + Math.max(0, w.tip - f.root), y: s * p.y, z: p.z })); }
    if (f.n === 2) { const T = S.tail, on = T.type !== "none", h = on ? T.span / 2 : S.body.w * 0.4, tz = tailZ(S); return [1, -1].map((s) => ({ x: f.x, y: s * h, z: on ? tz.z : top })); }
    return [{ x: f.x, y: 0, z: top }];
  }
  function tailZ(S) {
    const t = S.tail, f = S.fin, q0 = bodyAt(S, t.x + t.root * 0.4), low = FM.on(S) ? q0.top : q0.mid;
    if (t.type === "t" && f.n) { const e = 0.985; return { z: finTop(S) + f.h * e, x: Math.max(t.x, f.x + f.root / 4 + e * f.h * Math.tan(f.sweep * RAD) - chordAt(f, e) / 4) }; }
    if (t.type === "cross" && f.n) return { z: finTop(S) + f.h * 0.45, x: t.x }; return { z: low, x: t.x };
  }
  const finTop = (S) => topAt(S, S.fin.x + S.fin.root * (FM.on(S) ? 0.92 : 0.4)) - 0.02 * S.body.h;
  /** the body's cross-section at x: half width, bottom, top, middle (the tail tapers up a little) */
  function bodyAt(S, x) {
    if (FM.on(S)) return FM.bodyAt(S, x);
    const b = S.body, u = clamp(x / b.len, 0, 1); let k = 1, mid = 0; const p = 0.45 + 0.25 * b.shape;
    if (u < b.nose) k = Math.pow(1 - Math.pow(1 - u / b.nose, 2), p); else if (u > 1 - b.tail) { const q = (u - 1 + b.tail) / b.tail, e = S.eng.type === "rear" ? 0.4 : 0.12; k = 1 - (1 - e) * (q * q * (3 - 2 * q)); mid = (1 - k) * b.h * 0.28; }
    return { w: k * b.w / 2, h: k * b.h / 2, mid, top: mid + k * b.h / 2, bot: mid - k * b.h / 2, k };
  }

  /** 3.549.0: the closed cabin as it is drawn - the engine's cowling low in front, a sloping windscreen, the roof over the seats, the slim back of the body. For the picture and the
   *  pilot's eye only: the sums go on with bodyAt, which has the same length, width and height. null = no such cabin. All in metres; sill = under the windows, above the middle */
  function cabinOf(S) {
    if (FM.on(S)) return S.body.cabin ? FM.cabin(S) : null;
    const b = S.body, w = S.wing; if (!b.cabin || b.style !== "cabin") return null; const H = b.h / 2, Q = S.wb ? S.wb.items.filter((i) => !i.fuel && !/bag|cargo|lug/i.test(i.name)).map((i) => i.x).filter((x) => x > 0.1 * b.len && x < 0.7 * b.len) : [], x0 = Q.length ? Math.min(...Q) : clamp(S.mass.loadx * 0.94, 0.2 * b.len, 0.5 * b.len), x1 = Q.length > 1 ? Math.max(...Q) : x0 + 0.5 * b.h;
    const high = w.pos > 0.7, xr = clamp(high ? Math.min(x0 - 0.08 * b.h, w.x + 0.12 * w.root) : x0 - 0.1 * b.h, 0.18 * b.len, 0.6 * b.len), xb = Math.max(0.1 * b.len, xr - 0.58 * b.h), xe = clamp(x1 + 0.12 * b.h, xr + 0.35 * b.h, 0.72 * b.len), xt = Math.min(0.82 * b.len, xe + 0.72 * b.h); return { xb, xr, xe, xt, xm: Math.min(xe - 0.1 * b.h, x0 + 0.3 * b.h), sill: 0.2 * H, cowl: 0.42 * H, deck: bodyAt(S, b.len).top, H };
  }
  /** the body's upper edge at x, with that cabin */
  function topAt(S, x, K) {
    const q = bodyAt(S, x), k = K || cabinOf(S); if (!k || k.form) return q.top; const soft = (a, b, r) => { const h = clamp(0.5 + 0.5 * (b - a) / r, 0, 1); return b + (a - b) * h - r * h * (1 - h); }, S3 = (u) => u * u * (3 - 2 * u), hood = (v) => soft(q.top, k.cowl * (0.72 + 0.28 * clamp(v / k.xb, 0, 1)), 0.12 * k.H), roof = q.mid + q.h, back = () => Math.min(q.top, k.deck);   // straight to the end, as high as the body ends
    if (x <= k.xb) return hood(x); if (x < k.xr) { const u = (x - k.xb) / (k.xr - k.xb), h = hood(k.xb); return h + (roof - h) * (u + 0.35 * u * (1 - u)); }
    if (x <= k.xe) return roof; if (x < k.xt) return roof + (back(k.xt) - roof) * S3((x - k.xe) / (k.xt - k.xe)); return back(x);
  }

  /* ================================ the vortex lattice ================================ */
  /** speed of the air from one horseshoe vortex of strength 1 at P: bound part A -> B, both legs going straight back */
  function shoe(P, A, B, core, o) {
    let ax = P[0] - A[0], ay = P[1] - A[1], az = P[2] - A[2], bx = P[0] - B[0], by = P[1] - B[1], bz = P[2] - B[2], c2 = core * core;
    const K = 1 / (4 * Math.PI), la = Math.sqrt(ax * ax + ay * ay + az * az), lb = Math.sqrt(bx * bx + by * by + bz * bz); let u = 0, v = 0, w = 0;
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, cc = cx * cx + cy * cy + cz * cz, ex = B[0] - A[0], ey = B[1] - A[1], ez = B[2] - A[2], l2 = ex * ex + ey * ey + ez * ez;
    if (la > 1e-9 && lb > 1e-9) { const k = K / (cc + c2 * l2) * (ex * (ax / la - bx / lb) + ey * (ay / la - by / lb) + ez * (az / la - bz / lb)); u += k * cx; v += k * cy; w += k * cz; }
    // the legs: from the far back into A, and from B to the far back (direction +x)
    let d = ay * ay + az * az + c2; if (d > 1e-14 && la > 1e-9) { const k = K / d * (1 + ax / la); v += k * az; w -= k * ay; }
    d = by * by + bz * bz + c2; if (d > 1e-14 && lb > 1e-9) { const k = K / d * (1 + bx / lb); v -= k * bz; w += k * by; }
    o[0] = u; o[1] = v; o[2] = w;
  }
  const N1 = 4, N2 = 2, N3 = 1;                                          // panels: before the hinge, on the control surface, on its tab
  /** how much of its geometric effect a control still has at a big angle (the air lets go of it) */
  const effect = (d) => { const a = Math.abs(d); return a <= 12 ? 0.85 : a <= 40 ? 0.85 - 0.35 * (a - 12) / 28 : 0.5 - 0.1 * clamp((a - 40) / 20, 0, 1); };
  /** the lattice kept while only angles, loads or speeds change (its big matrix depends on the shape alone) */
  const kept = [];
  const shapeKey = (S) => JSON.stringify([S.wing.span, S.wing.root, S.wing.tip, S.wing.sweep, S.wing.dih, S.wing.dih2, S.wing.brk, S.wing.twist, S.wing.inc, S.wing.x, S.wing.pos, S.wing.foil, S.ail.on, S.ail.type, S.ail.from, S.ail.to, S.ail.c, !!S.ail.tab, !!S.ail.mid, !!S.ail.roll, S.flap.on, S.flap.from, S.flap.to, S.flap.c,
    S.canard.on && [S.canard.foil, S.canard.span, S.canard.root, S.canard.tip, S.canard.sweep, S.canard.dih, S.canard.inc, S.canard.x, S.canard.z, S.canard.elev, S.canard.c], S.tail.type !== "none" && [S.tail.type, S.tail.foil, S.tail.span, S.tail.root, S.tail.tip, S.tail.sweep, S.tail.dih, S.tail.inc, S.tail.x, S.tail.all, S.tail.c, S.tail.tab, S.tail.tabc],
    S.fin.n && [S.fin.n, S.fin.foil, S.fin.h, S.fin.root, S.fin.tip, S.fin.sweep, S.fin.x, S.fin.at, S.fin.c, S.fin.tab, S.fin.tabc], S.body, S.eng.type]);
  function lattice(S) {
    const key = shapeKey(S), was = kept.find((k) => k.key === key);
    if (was) { const N = surfaces(S), L = Object.assign({}, was.L, { S }); if (N.length === L.T.length) { L.T = L.T.map((t, i) => Object.assign({}, t, { ctl: N[i].ctl })); L.Q = L.Q.map((q) => { const t = N[q.s]; return Object.assign({}, q, { tw: (t.a.tw + t.b.tw) / 2 * RAD }); }); return L; } }
    const L = solveShape(S); kept.unshift({ key, L }); if (kept.length > 4) kept.pop(); return L;
  }
  function solveShape(S) {
    const T = surfaces(S), Q = [];
    T.forEach((s, si) => {
      s.i0 = Q.length; const cm = (s.a.c + s.b.c) / 2, foil = F.get(s.foil), hinge = s.ctl && s.ctl.c ? s.ctl.c : 0.3, tab = s.ctl && s.ctl.tab ? s.ctl.tab.c * hinge : hinge / 3;
      const cuts = []; for (let i = 0; i <= N1; i++) cuts.push((1 - hinge) * (1 - Math.cos(Math.PI / 2 * i / N1))); for (let i = 1; i <= N2; i++) cuts.push(1 - hinge + (hinge - tab) * i / N2); for (let i = 1; i <= N3; i++) cuts.push(1 - tab + tab * i / N3);
      const at = (p, u) => { const a = p.tw * RAD, dx = (u - 0.25) * p.c; return [p.x + dx * Math.cos(a), p.y, p.z - dx * Math.sin(a) * (s.surf === "fin" ? 0 : 1)]; };
      const dy = s.b.y - s.a.y, dz = s.b.z - s.a.z, L = Math.hypot(dy, dz) || 1e-9; s.len = L; s.c = cm; s.area = cm * L;
      // the strip's own up: across the span and across the wind; for the left wing the span runs the other way
      const sg = s.side < 0 && s.surf !== "fin" ? -1 : 1, up = [0, -sg * dz / L, sg * dy / L]; if (s.surf === "fin") { up[1] = -1; up[2] = 0; }
      s.up = up; s.swp = Math.atan2((s.b.x - s.a.x), L); s.mid = [(s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, (s.a.z + s.b.z) / 2];
      s.nc = cuts.length - 1; s.cuts = cuts; s.hinge = hinge; s.tabc = tab;
      for (let i = 0; i < s.nc; i++) {
        const u0 = cuts[i], u1 = cuts[i + 1], qv = u0 + (u1 - u0) / 4, qc = u0 + (u1 - u0) * 0.75, A = at(s.a, qv), B = at(s.b, qv), CA = at(s.a, qc), CB = at(s.b, qc);
        const swap = sg < 0; Q.push({ s: si, A: swap ? B : A, B: swap ? A : B, P: [0, 1, 2].map((k) => (CA[k] + CB[k]) / 2), u: qc, uv: qv, slope: foil.slope(qc), tw: (s.a.tw + s.b.tw) / 2 * RAD, k: u0 >= 1 - tab - 1e-9 ? 2 : u0 >= 1 - hinge - 1e-9 ? 1 : 0, du: u1 - u0 });
      }
    });
    const n = Q.length, M = new Float64Array(n * n), o = [0, 0, 0], core = Q.map((q) => 0.02 * T[q.s].c);
    // the wall of the body is not in the lattice: the wing runs straight through it, which is close to what the body does to the lift
    for (let i = 0; i < n; i++) { const P = Q[i].P, u = T[Q[i].s].up; for (let j = 0; j < n; j++) { shoe(P, Q[j].A, Q[j].B, Q[i].s === Q[j].s || T[Q[i].s].surf === T[Q[j].s].surf ? 1e-5 : core[j] * 3, o); M[i * n + j] = o[0] * nx(Q[i]) + o[1] * u[1] + o[2] * u[2]; } }
    const LU = F.lu(M, n);
    // far behind: what the wake does to itself (the drag that comes with lift)
    const m = T.length, TW = new Float64Array(m * m), far = T.map((s) => ({ a: s.side < 0 && s.surf !== "fin" ? [s.b.y, s.b.z] : [s.a.y, s.a.z], b: s.side < 0 && s.surf !== "fin" ? [s.a.y, s.a.z] : [s.b.y, s.b.z] }));
    for (let i = 0; i < m; i++) { const p = [T[i].mid[1], T[i].mid[2]], u = T[i].up; for (let j = 0; j < m; j++) { let v = 0, w = 0; const add = (q, g) => { const y = p[0] - q[0], z = p[1] - q[1], r = y * y + z * z + 1e-10; v += g * z / (2 * Math.PI * r); w -= g * y / (2 * Math.PI * r); }; add(far[j].a, 1); add(far[j].b, -1); TW[i * m + j] = v * u[1] + w * u[2]; } }
    const wg = S.wing; return { S, T, Q, n, m, LU, TW, sref: area(wg), mac: macOf(wg), span: wg.span };
  }
  // the panel's x-share of its normal: the angles (incidence, twist, camber) tilt it; taken up in the right side instead, so the matrix is one for all angles
  const nx = () => 0;
  const angleOf = (s, q, o) => {                                          // how the panel leans against the air, radians (nose up = +)
    let a = q.tw - Math.atan(q.slope); const c = s.ctl; if (!c || !c.c) return a; const d = o && o.ctl ? o.ctl(s) : null, dd = d && d.d != null ? d.d : c.d, td = d && d.t != null ? d.t : c.tab ? c.tab.d : 0, ty = c.type ? FLAP[c.type].eta : c.kind === "ail" ? 0.85 : 1;   // an aileron works less than the lattice says: the air slips through its gaps, and its cables give
   
    if (c.sp) return q.k >= 1 ? a - c.sp * RAD * 0.35 : a;                // an open spoiler: the air over the back of the wing is thrown off, as if the back edge went up
    if (q.k >= 1) a += dd * RAD * effect(dd) * ty - (c.rs || 0) * RAD * 0.35; if (q.k === 2 && td) a += td * RAD * 0.8; return a;
  };
  /** the lattice's answer: how = {alpha, beta (degrees), p (roll rate x half span / speed), ctl(strip) -> {d, t} other deflections, flat (no stall), cg} */
  function run(L, how) {
    const h = Object.assign({ alpha: 0, beta: 0, p: 0 }, how), a = h.alpha * RAD, b = h.beta * RAD, V = [Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b)], n = L.n, { T, Q, m } = L, rhs = new Float64Array(n), dec = new Float64Array(m), hs = L.span / 2;
    const base = Q.map((q) => { const s = T[q.s]; const vx = V[0], vy = V[1], wy = h.p / hs * (-(q.P[2])), wz = h.p / hs * q.P[1]; return -((vy + wy) * s.up[1] + (V[2] + wz) * s.up[2]) - vx * (angleOf(s, q, h)); });
    // p > 0 = the right wing goes down: the air meets it from below
    const sl = slatOf(L.S), pol = T.map((s) => { const c = Math.max(0.2, Math.cos(s.swp)), P0 = F.polar(s.foil, h.re ? h.re * s.c : 1e6); return { P: sl && s.surf === "wing" ? Object.assign({}, P0, { clmax: P0.clmax + sl }) : P0, up: upOf(s, h), c }; });
    let g = null, cl = new Float64Array(m), st = new Float64Array(m);
    const N = h.flat ? 1 : 60;
    for (let it = 0; it < N; it++) {
      for (let i = 0; i < n; i++) rhs[i] = base[i] + dec[Q[i].s];
      g = F.back(L.LU, rhs); let ch = 0;
      for (let k = 0; k < m; k++) { const s = T[k]; let G = 0; for (let i = s.i0; i < s.i0 + s.nc; i++) G += g[i]; cl[k] = 2 * G / s.c; }
      if (h.flat && !h.k) break;
      for (let k = 0; k < m; k++) { const { P, up, c } = pol[k], x = Math.asin(clamp(cl[k] / (2 * Math.PI) / c, -0.99, 0.99)) + dec[k], want = F.lift(P, x, up) * c, d = (cl[k] - want) / (2 * Math.PI), e = it < 8 ? 0.6 : it < 25 ? 0.35 : 0.2; dec[k] += e * d; ch = Math.max(ch, Math.abs(d)); st[k] = Math.abs(2 * Math.PI * Math.sin(x)) / Math.max(0.1, x >= 0 ? P.clmax + Math.max(0, up) : -P.clmin - Math.min(0, up)); }
      if (ch < 4e-4) break;
    }
    return { h, V, g, cl, st, dec, pol };
  }
  /** 3.568.0: slats - the wing's front edge slides forward and down with the first bit of flap and the air stays on the wing to a steeper angle: 0.4 x the longer chord more
   *  highest lift for the section (the design books' figure; the chord grows by about 15 %), nothing at the same angle */
  const SLAT = 0.46, slatOf = (S) => (S && S.flap.on && S.flap.slat ? SLAT * clamp(S.flap.d / Math.max(1, 0.3 * S.flap.max), 0, 1) : 0);
  /** 3.568.0: near the speed of sound a shock stands on the wing and costs drag: Korn's rule for where that begins, Lock's fourth power for how much (coefficient on the wing's area) */
  function wave(S, mach, cl) { const w = S.wing, k = Math.cos(w.sweep * RAD), t = F.get(w.foil).t, dd = 0.92 / k - t / (k * k) - Math.max(0, cl) / (10 * k * k * k), cr = dd - Math.cbrt(0.1 / 80); return mach > cr ? 20 * Math.pow(mach - cr, 4) : 0; }
  /** where the right one of two fans under the wing hangs: its front, its middle line, its length */
  function podAt(S) { const w = S.wing, d = S.eng.dia, L = 2.35 * d, p = place(w, clamp((S.body.w / 2 + 1.72 * d) / (w.span / 2), 0.15, 0.6), wingZ(S), w.brk, w.dih, w.dih2, 0, 0); return { x: p.x - 0.25 * p.c - 0.72 * L, y: p.y, z: p.z - 0.3 * d, L, wing: p }; }
  const isJet = (S) => S.eng.type === "jets" || S.eng.type === "pods";
  /** what the flap or control at a strip adds to its highest lift */
  function upOf(s, h) { const c = s.ctl; if (!c || !c.c) return 0; const o = h && h.ctl ? h.ctl(s) : null, d = o && o.d != null ? o.d : c.d, t = c.type ? FLAP[c.type] : { up: 0.8 }, k = clamp(Math.abs(d) / 45, 0, 1); return Math.sign(d) * t.up * Math.sin(Math.PI / 2 * k) * clamp(c.c / 0.28, 0.4, 1.25) * (c.type === "fowler" ? 1 + 0.6 * c.c * k : 1); }
  /** the air behind the wing and the body is slower: a tail in it works with about nine tenths of the pressure (the usual share; a T-tail is out of it) */
  const wake = (S, s) => (s.surf === "tail" ? { t: 1, cross: 0.95, v: 0.95 }[S.tail.type] || 0.9 : s.surf === "fin" ? (S.fin.at === "tips" && S.fin.n === 2 ? 1 : 0.92) : 1);
  /** the loads of a solution: coefficients on the wing's area, about the point cg */
  function loads(L, R, cg) {
    const { T, Q, m, S } = L, V = R.V, W1 = new Float64Array(m), strips = [], sref = L.sref; let X = 0, Y = 0, Z = 0, l = 0, M = 0, N = 0, Di = 0, Dp = 0, hinge = { elev: 0, rud: 0, ail: 0 };
    const G = new Float64Array(m); for (let k = 0; k < m; k++) { const s = T[k]; for (let i = s.i0; i < s.i0 + s.nc; i++) G[k] += R.g[i]; }
    for (let i = 0; i < m; i++) { let w = 0; for (let j = 0; j < m; j++) w += L.TW[i * m + j] * G[j]; W1[i] = w; }
    for (let k = 0; k < m; k++) {
      const s = T[k], eta = wake(S, s), q = { surf: s.surf, side: s.side, e: (s.e0 + s.e1) / 2, cl: R.cl[k], st: R.st[k], dcp: [] }; let fz = 0, fy = 0, fx = 0, mx = 0;
            for (let i = s.i0; i < s.i0 + s.nc; i++) {
        const p = Q[i], e = [p.B[0] - p.A[0], p.B[1] - p.A[1], p.B[2] - p.A[2]], g = R.g[i] * 2 * eta, mid = [0, 1, 2].map((c) => (p.A[c] + p.B[c]) / 2), wy = -R.h.p / (L.span / 2) * mid[2], wz = R.h.p / (L.span / 2) * mid[1], v1 = V[1] + wy, v2 = V[2] + wz;
        const f = [g * (v1 * e[2] - v2 * e[1]), g * (v2 * e[0] - V[0] * e[2]), g * (V[0] * e[1] - v1 * e[0])], r = [mid[0] - cg[0], mid[1], mid[2] - cg[1]];
        fx += f[0]; fy += f[1]; fz += f[2]; mx += (f[1] * s.up[1] + f[2] * s.up[2]) * mid[0]; l += r[1] * f[2] - r[2] * f[1]; M -= r[0] * f[2] - r[2] * f[0]; N += r[0] * f[1] - r[1] * f[0]; q.dcp.push(g / (p.du * s.c));
        if (s.ctl && s.ctl.c && p.k >= 1) { const K = s.ctl.kind === "elev" ? "elev" : s.ctl.kind === "rud" ? "rud" : s.ctl.kind === "ail" && s.side > 0 ? "ail" : null, arm = (p.uv - (1 - s.hinge)) * s.c; if (K) hinge[K] -= (g * s.len) * arm; }     // about the hinge: + = the air pushes the back edge down
      }
      X += fx; Y += fy; Z += fz; q.n = (fy * s.up[1] + fz * s.up[2]) / s.len;         // the lift along the span, per metre and per dynamic pressure
      const di = -G[k] * W1[k] * s.len; q.di = di; Di += di;                     // = 2 x Γ/2 x downwash (drag / dynamic pressure, m²)
      const P = R.pol[k].P, c1 = R.pol[k].c, up = R.pol[k].up, c2 = R.cl[k] / c1, d = s.ctl && s.ctl.c ? Math.abs(R.h.ctl && R.h.ctl(s) && R.h.ctl(s).d != null ? R.h.ctl(s).d : s.ctl.d) : 0;
      let cd = F.cdAt(P, c2 - up * clamp(c2 / ((P.clmax + Math.max(0, up)) || 1), 0, 1)); q.cdf = cd;
      if (d) cd += (s.ctl.type ? FLAP[s.ctl.type].cd : 1.7) * Math.pow(s.ctl.c, 1.38) * Math.pow(Math.sin(d * RAD), 2);
      if (s.ctl && s.ctl.kind === "ail" && S.ail.type === "frise" && s.ctl.d < 0) cd += 0.055 * clamp(-s.ctl.d / 20, 0, 1.3); if (s.ctl && s.ctl.sp) cd += 0.15 * Math.sin(s.ctl.sp * RAD);
      if (q.st > 1) { const x = Math.abs(c2) / (2 * Math.PI) + Math.abs(R.dec[k]); cd += 1.6 * Math.pow(Math.sin(clamp(x, 0, 1.2)), 2) * clamp((q.st - 1) / 0.35, 0, 1); }   // let go: the drag of a wide wake
      if (s.hid) cd = 0; q.cd = cd; const dp = cd * s.area * eta; Dp += dp; q.d = (di + dp) / s.len; N -= s.mid[1] * (di + dp);
      M += (s.mid[2] - cg[1]) * dp; q.xle = s.mid[0] - s.c / 4; q.mx = mx / s.len; q.x = s.mid[0]; q.y = s.mid[1]; q.z = s.mid[2]; q.c = s.c; q.len = s.len; strips.push(q);
    }
    // signs here: Cl > 0 = the right wing goes up, Cn > 0 = the nose goes left, Cm > 0 = the nose goes up
    const a = R.h.alpha * RAD, lift = Z * Math.cos(a) - X * Math.sin(a);
    return { CL: lift / sref, CZ: Z / sref, CY: Y / sref, CDi: Di / sref, CDp: Dp / sref, Cl: l / sref / L.span, Cm: M / sref / L.mac, Cn: N / sref / L.span, strips, hinge, W1 };
  }
  /** how many points a ring of the drawn body has */
  const ringOf = (S) => (FM.on(S) || cabinOf(S) ? 56 : 28);
  const api = { flapAt, ROLL, isJet, podAt, wave, slatOf, antiOf, FORMS: FM.FORMS, ringOf, PLANES, AIL, FLAP, TAIL, GEAR, SHOCK, LINK, MATS, SPAR, FINISH, PROP, CABIN, cabinOf, topAt, BASE, start, clean, mix, copy, RAD, G0, num, shoe, run, loads, lattice, surfaces, place, bodyAt, finsOf, tailZ, finTop, wingZ, deflections, area, macOf, chordAt, effect };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPAero = api;
})(typeof window !== "undefined" ? window : globalThis);
