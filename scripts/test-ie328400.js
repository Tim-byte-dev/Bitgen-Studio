#!/usr/bin/env node
/* bitGen Studio 3.284.0 - 🚪 B4 of claude/PROPOSAL-ROOM-BOX.md: doors / windows cut in the 📦 room box's walls (pcopenings.js): tidy
 * (a door on the floor, inside the wall), a drag / a click, sizes in metres, nothing placed on them (snapPoint / snapBox - the shortest
 * way off), on the picture (corners, which one is under the pointer), SAM 3's window mask -> openings, a light mirrored in the glass,
 * daylight in through the glass (the sky near the window; the sun's patch where the window's shape lands), and the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const O = require("../ext/imageeditdock/pcopenings.js"), B = require("../ext/imageeditdock/pcroombox.js"), C = require("../ext/imageeditdock/pclightcam.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const W = 800, H = 600, cam = { fov: 62, tilt: -6, hc: 1.5 }, box = { turn: 12, x0: -2, z0: -1, L: 4.5, W: 7, H: 2.7 };

// tidy / make / a drag
const d = O.make(box, "back", "door", 0.3, 0.6), w = O.make(box, "back", "window", 0.7, 0.5), md = O.sizeM(box, d), mw = O.sizeM(box, w);
check("make: a standard door 0.9 x 2.05 m standing ON the floor (under the click), a window 1.2 x 1.2 m centred on the click; ids", md.w === 0.9 && md.h === 2.05 && md.sill === 0 && near((d.u0 + d.u1) / 2, 0.3, 1e-3) && mw.w === 1.2 && mw.h === 1.2 && near((w.v0 + w.v1) / 2, 0.5, 1e-3) && d.id && w.id && d.id !== w.id && d.glass === false && w.glass === true, { d, w, md, mw });
const t1 = O.tidy(box, { face: "back", kind: "window", u0: 0.95, u1: 1.3, v0: 0.9, v1: 0.2 }), t2 = O.tidy(box, { face: "floor", kind: "window", u0: 0, u1: 1, v0: 0, v1: 1 }), t3 = O.tidy(box, { face: "left", kind: "door", u0: 0.4, u1: 0.5, v0: 0.3, v1: 0.9 });
check("tidy: corners in any order -> u0 < u1, v0 < v1, pushed back inside the wall (its size kept); not on the floor / ceiling; a door drops to the floor", t1 && t1.u1 === 1 && near(t1.u1 - t1.u0, 0.35, 1e-4) && t1.v0 === 0.2 && t1.v1 === 0.9 && t2 === null && t3.v0 === 0 && near(t3.v1, 0.6, 1e-4), { t1, t2, t3 });
const g1 = O.fromDrag(box, "right", "window", { u: 0.5, v: 0.3 }, { u: 0.7, v: 0.8 }), g2 = O.fromDrag(box, "right", "window", { u: 0.5, v: 0.3 }, { u: 0.51, v: 0.31 });
check("fromDrag: the dragged rectangle; a click (under 0.2 m) = a standard window at the release point", g1.u0 === 0.5 && g1.u1 === 0.7 && g1.v0 === 0.3 && g1.v1 === 0.8 && g1.src === "drawn" && O.sizeM(box, g2).w === 1.2, { g1, g2 });
const s1 = O.setM(box, w, "w", 2), s2 = O.setM(box, w, "sill", 0.5), s3 = O.setM(box, d, "h", 2.4), mv = O.moveBy(box, d, 0.1, 0.3), cn = O.cornerTo(box, w, 2, 0.9, 0.9);
check("setM: W about its middle, Sill moves it up (height kept), a door's H from the floor; moveBy keeps a door on the floor; a corner dragged = the opposite one stays", near(O.sizeM(box, s1).w, 2, 0.01) && near((s1.u0 + s1.u1) / 2, (w.u0 + w.u1) / 2, 1e-4) && O.sizeM(box, s2).sill === 0.5 && O.sizeM(box, s2).h === 1.2 && O.sizeM(box, s3).h === 2.4 && s3.v0 === 0 && mv.v0 === 0 && near(mv.u0, d.u0 + 0.1, 1e-4) && cn.u0 === w.u0 && cn.v0 === w.v0 && cn.u1 === 0.9 && cn.v1 === 0.9, { s1, s2, s3, mv, cn });

// nothing goes on them
const ops = [d, w], fu = 4.5, fv = 2.7;
const inW = { face: "back", u: (w.u0 + w.u1) / 2 + 0.01, v: (w.v0 + w.v1) / 2 + 0.05, off: 0.08 }, sp = O.snapPoint(box, ops, inW), out1 = { face: "back", u: 0.95, v: 0.5 };
const gapOK = (q, o) => q.u * fu <= o.u0 * fu - 0.049 || q.u * fu >= o.u1 * fu + 0.049 || q.v * fv <= o.v0 * fv - 0.049 || q.v * fv >= o.v1 * fv + 0.049;
check("snapPoint: a wall light inside a window is pushed just off it (5 cm clear) the SHORTEST way; its face / offset kept; one already clear = the same object", sp !== inW && gapOK(sp, w) && sp.face === "back" && sp.off === 0.08 && Math.hypot((sp.u - inW.u) * fu, (sp.v - inW.v) * fv) < 0.7 && O.snapPoint(box, ops, out1) === out1 && O.snapPoint(box, ops, { face: "ceiling", u: 0.3, v: 0.5 }).face === "ceiling", { sp, w });
const sb = O.snapBox(box, ops, { face: "back", u: (d.u0 + d.u1) / 2, v: 0.5, w: 1 }, 0.5, 0.25), sbm = [sb.u * fu, sb.v * fv];
check("snapBox: a 1 x 0.5 m sign on the door is pushed until none of it overlaps (its half-size + 5 cm)", !(sbm[0] + 0.5 > d.u0 * fu - 0.049 && sbm[0] - 0.5 < d.u1 * fu + 0.049 && sbm[1] + 0.25 > d.v0 * fv - 0.049 && sbm[1] - 0.25 < d.v1 * fv + 0.049) && sb.w === 1, { sb, d });

// on the picture
const Cw = O.cornersPx(box, cam, W, H, w), bk = B.faces(box, cam, W, H).grids.find((g) => g.face === "back");
const inside = (p, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
check("cornersPx: the window's corners on the picture, inside the back wall's grid; bottom below top", Cw && Cw.every((p) => inside(p, bk.pts)) && Cw[0][1] > Cw[3][1] && Cw[1][0] > Cw[0][0], { Cw, bk: bk.pts });
const mid = [(Cw[0][0] + Cw[2][0]) / 2, (Cw[0][1] + Cw[2][1]) / 2], h1 = O.hit(box, cam, W, H, ops, mid[0], mid[1]), h2 = O.hit(box, cam, W, H, ops, (bk.pts[0][0] * 0.9 + bk.pts[1][0] * 0.1), bk.pts[0][1] - 0.01);
check("hit: the middle of the window on the picture = it (index 1) on the back wall; elsewhere on the wall = -1 with its u / v", h1 && h1.i === 1 && h1.face === "back" && h2 && h2.i === -1 && h2.face === "back", { h1, h2 });

// SAM 3's windows -> openings
const gw = 200, gh = 150, M = new Float32Array(gw * gh), ws = [O.tidy(box, { face: "back", kind: "window", u0: 0.55, u1: 0.85, v0: 0.35, v1: 0.75 }), O.tidy(box, { face: "left", kind: "window", u0: 0.55, u1: 0.75, v0: 0, v1: 0.8 })];
for (const o of ws) { const q = O.cornersPx(box, cam, W, H, o); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (inside([(i + 0.5) / gw, (j + 0.5) / gh], q)) M[j * gw + i] = 1; }
for (let k = 0; k < 4; k++) M[(5 + k) * gw + 190] = 1;   // a few stray pixels
const fm = O.fromMask(box, cam, W, H, M, gw, gh);
const fb = fm.find((o) => o.face === "back"), fl = fm.find((o) => o.face === "left");
check("fromMask: each patch laid on its wall (stray pixels left out): the back wall's window within 6 cm; from SAM", fm.length === 2 && fb && fb.kind === "window" && fb.src === "sam" && fb.glass && near(fb.u0 * 4.5, 0.55 * 4.5, 0.06) && near(fb.u1 * 4.5, 0.85 * 4.5, 0.06) && near(fb.v0 * 2.7, 0.35 * 2.7, 0.06) && near(fb.v1 * 2.7, 0.75 * 2.7, 0.06), fm);
check("…the left wall's floor-to-2.2 m patch is a glass DOOR", fl && fl.kind === "door" && fl.v0 === 0 && fl.glass === true && near(fl.v1 * 2.7, 0.8 * 2.7, 0.08), fl);

// a light in the glass
const b0 = { turn: 0, x0: -2, z0: -1, L: 4, W: 6, H: 2.7 }, Pm = O.mirror(b0, { face: "back" }, [0.5, 2.4, 3]);
check("mirror: a light 2 m in front of the back wall (z 5) shows 2 m behind it (z 7) - same x, same height", near(Pm[0], 0.5, 1e-9) && near(Pm[1], 2.4, 1e-9) && near(Pm[2], 7, 1e-9), Pm);

// daylight
const cam0 = { fov: 70, tilt: -10, hc: 1.5 }, win = O.tidy(b0, { face: "back", kind: "window", u0: 0.35, u1: 0.65, v0: 0.33, v1: 0.78 }), Gw = 160, Gh = 120;
const run = (o, list) => { const F = new Float32Array(Gw * Gh * 3); const r = O.daylight(F, Gw, Gh, cam0, W, H, b0, list, o); return { F, r }; };
const sky = { I: 6, rgb: [1, 1, 1] }, A = run({ sky, k: 1 }, [win]), Sf = O.surfaces(B.norm(b0), cam0, W, H, Gw, Gh);
const cellAt = (Pw) => { const K = C.camera({ fov: cam0.fov, tilt: cam0.tilt, W, H }), p = C.project(K, C.toCam(K, Pw, cam0.hc)); return Math.floor(p[1] * Gh) * Gw + Math.floor(p[0] * Gw); };
const nearC = cellAt([0, 0, 4.2]), farC = cellAt([0, 0, 2.5]);
check("daylight (sky): the floor near the window gets more than the floor far from it; the glass itself and its own wall get none", A.r.cells > 100 && A.F[nearC * 3] > A.F[farC * 3] * 1.8 && A.F[nearC * 3] > 0.05 && A.F[cellAt([0, 1.5, 5]) * 3] === 0 && A.F[cellAt([1.5, 1.2, 5]) * 3] === 0, { cells: A.r.cells, near: A.F[nearC * 3], far: A.F[farC * 3] });
check("…none without glass (a door / glass off), none at k 0", run({ sky, k: 1 }, [Object.assign({}, win, { glass: false })]).r.cells === 0 && run({ sky, k: 0 }, [win]).r.cells === 0);
const S = C.sunDir(40, 180);   // the sun BEHIND the back wall, 40° up: its light comes in through the window toward the camera
const Bn = run({ sun: { S, I: 1.5, rgb: [1, 0.9, 0.8] }, k: 1 }, [win]);
const wc = [0, 1.5, 5], foot = [wc[0] - S[0] * wc[1] / S[1], 0, wc[2] - S[2] * wc[1] / S[1]], fc = cellAt(foot), side = cellAt([1.6, 0, foot[2]]);
check("daylight (sun): the window's patch lands on the floor where the sun's line through the window's middle meets it (lit, sun-coloured); beside it unlit", Bn.r.sun > 20 && Bn.F[fc * 3] > 0.5 && Bn.F[fc * 3 + 2] < Bn.F[fc * 3] && Bn.F[side * 3] === 0, { sun: Bn.r.sun, foot, at: Bn.F[fc * 3], side: Bn.F[side * 3] });
const Sfront = C.sunDir(40, 0), Cn = run({ sun: { S: Sfront, I: 1.5, rgb: [1, 1, 1] }, k: 1 }, [win]);
check("…the sun on the camera's side (behind you) does not come in through a window in the back wall", Cn.r.cells === 0, Cn.r);

// the wiring
const Lt = read("ext", "imageeditdock", "pclights.js"), BLs = read("ext", "imageeditdock", "pcboxlayers.js"), IE = read("ext", "imageeditdock", "imageedit.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts, OPs = read("ext", "imageeditdock", "pcopenings.js");
check("wiring: pclights placeOn pushes a light off them (every placement passes there); pcboxlayers' fit + place keep text / shapes off them", /if \(OPS\.length\) \{ const s2 = OP\(\)\.snapPoint\(bx, OPS, L\.on\)/.test(Lt) && /O\.snapBox\(P\.box, ops, on, wm \/ 2, wm \* ar \/ 2\)/.test(BLs) && /, on = offOpenings\(P, on0, ar\)/.test(BLs) && /offOpenings\(R\.adj\.params, h\.boxOn/.test(BLs));
check("…run() adds the daylight after the sun (cached with the box + openings), the sun's walls only without glass; the glass mirrors the lights (drawGlassGhosts)", /daylightIn\(C\.map\.f, P, opts, W, H, gw, gh, blk(, sSrc)?\);/.test(Lt) && /P\.box \? \[P\.box\.turn, P\.box\.x0, P\.box\.z0, P\.box\.L, P\.box\.W, P\.box\.H\] : 0, P\.openings \|\| 0\]/.test(Lt) && /if \(walls\.length && !roomOf\(P\)\) n \+= C\.sunWalls\(/.test(Lt) && /if \(room\) drawGlassGhosts\(/.test(Lt) && /OP\(\)\.mirror\(room\.box, op, Pw\)/.test(Lt));
check("…✨ Fit grids seeds them from the 🪟 window surfaces (drawn ones kept); the 📦 tool's press / drag / release / Del go to E.openings; its bar + the overlay", /OP\(\)\.fromMask\(box, \{ fov: r\.fov, tilt: r\.tilt, hc: r\.hc \}/.test(Lt) && /filter\(\(o\) => o\.src !== "sam"\)/.test(Lt) && /E\.openings\.down\(fx, fy\)\) \{ drag = \{ k: "op" \}/.test(Lt) && /if \(drag\.k === "op"\) \{ if \(E\.openings\) E\.openings\.move/.test(Lt) && /E\.openings\.up\(\)/.test(Lt) && /E\.openings\.key\(e\)/.test(Lt) && /E\.openings\.optionsHtml\(\)/.test(Lt) && /E\.openings\.bind\(o\)/.test(Lt) && /E\.openings\.draw\(g, px\)/.test(Lt) && /E\.openings = \{ down, move, up, key, draw, optionsHtml, bind/.test(OPs));
check("…🪟 Daylight on the light tools' bar with glass openings; Properties ▸ 📦 says how many; installed after PCBoxLayers, in the dock right after pcboxlayers.js", /data-lt="\$\{id\}"/.test(Lt) && /n\("daylight", "🪟 Daylight"/.test(Lt) && /data-ltb-ops/.test(Lt) && IE.indexOf("PCOpenings.install(E)") > IE.indexOf("PCBoxLayers.install(E)") && EX.indexOf("pcopenings.js") === EX.indexOf("pcboxlayers.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
