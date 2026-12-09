#!/usr/bin/env node
/* bitGen Studio 3.282.0 - 🖼 B3 of claude/PROPOSAL-ROOM-BOX.md: text / shape layers ON a face of the 📦 room box (pcboxlayers.js): the
 * face sizes, the lattice (the layer's box through the face's perspective: its corners where the box says, top up on a wall / away on
 * the floor / toward you on the ceiling, not mirrored on the right wall), and the wiring (pclivewarp's fit hook, Properties, refresh). */
"use strict";
const fs = require("fs"), path = require("path");
const BL = require("../ext/imageeditdock/pcboxlayers.js"), B = require("../ext/imageeditdock/pcroombox.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const W = 800, H = 600, cam = { fov: 62, tilt: -6, hc: 1.5 }, box = { turn: 12, x0: -2, z0: -1, L: 4.5, W: 7, H: 2.7 }, px = { x: 0, y: 0, w: 300, h: 100 };
const fz = ["floor", "ceiling", "back", "left", "right"].map((f) => BL.faceSize(box, f));
check("faceSize: floor / ceiling L x W, back L x H, the side walls W x H", JSON.stringify(fz) === JSON.stringify([[4.5, 7], [4.5, 7], [4.5, 2.7], [7, 2.7], [7, 2.7]]), fz);
const on = { face: "back", u: 0.5, v: 0.5, off: 0, w: 1.5 }, P = BL.lattice(box, cam, W, H, on, px);
const corner = (s, t) => { const q = B.onPx(box, cam, W, H, { face: "back", u: (0.5 * 4.5 + (s - 0.5) * 1.5) / 4.5, v: (0.5 * 2.7 + (0.5 - t) * 0.5) / 2.7, off: 0 }); return [q.x * W, q.y * H]; };
check("lattice: 13 x 13 points; its corners = the layer's corners on the back wall (1.5 m wide, 0.5 m high - its own 3 : 1)", P.length === 169 && [[0, 0, 0], [12, 1, 0], [156, 0, 1], [168, 1, 1]].every(([k, s, t]) => near(P[k][0], corner(s, t)[0], 1e-6) && near(P[k][1], corner(s, t)[1], 1e-6)), [P[0], corner(0, 0)]);
check("…its top is UP the wall (higher on the picture), its left on the left", P[0][1] < P[156][1] && P[0][0] < P[12][0]);
const F = BL.lattice(box, cam, W, H, { face: "floor", u: 0.5, v: 0.75, off: 0, w: 1 }, px), Cc = BL.lattice(box, cam, W, H, { face: "ceiling", u: 0.5, v: 0.75, off: 0, w: 1 }, px), R = BL.lattice(box, cam, W, H, { face: "right", u: 0.6, v: 0.5, off: 0, w: 1 }, px);
check("on the floor its top is AWAY (higher on the picture); on the ceiling toward you (read from below); on the right wall not mirrored (left on the left)", F[0][1] < F[156][1] && Cc[0][1] < Cc[156][1] && F[0][0] < F[12][0] && Cc[0][0] < Cc[12][0] && R[0][0] < R[12][0], [F[0], F[156], Cc[0], Cc[156], R[0], R[12]]);
check("…behind the lens = null (nothing drawn wrong)", BL.lattice(box, cam, W, H, { face: "left", u: 0.02, v: 0.5, off: 0, w: 0.5 }, px) === null);
const LW = read("ext", "imageeditdock", "pclivewarp.js"), BLs = read("ext", "imageeditdock", "pcboxlayers.js"), Lt = read("ext", "imageeditdock", "pclights.js"), IE = read("ext", "imageeditdock", "imageedit.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts;
check("wiring: pclivewarp's draw asks PCBoxLayers for the lattice (api.fit) with the layer's box as it is now - typed text stays on the face", /if \(api\.fit && h\.boxOn && o\.box\) api\.fit\(L, h, o\.box\)/.test(LW) && /LW\.fit = \(L, h, box\) =>/.test(BLs));
check("…Properties ▸ 📦 On the room box (face, Across / Up %, Width m, Off m), one undo step (setLayer); the box changing redraws them (refresh in pclights)", /id = "ppBoxOn"/.test(BLs) && /data-pbl="\$\{k\}"/.test(BLs) && /E\.setLayer\(A, on \?/.test(BLs) && (Lt.match(/E\.boxLayers\.refresh\(\)/g) || []).length === 3);
check("…installed after PCLights, in the dock after pcroombox.js", IE.indexOf("PCBoxLayers.install(E)") > IE.indexOf("PCLights.install(E)") && EX.indexOf("pcboxlayers.js") === EX.indexOf("pcroombox.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
