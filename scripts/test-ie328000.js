#!/usr/bin/env node
/* bitGen Studio 3.280.0 - 💡 B2 of claude/PROPOSAL-ROOM-BOX.md: lights ON a face of the 📦 room box + an OFFSET (pcroombox.js onPoint /
 * onFrom / hitOn / faceAt / onPx / inward; pclights.js hangs, planeLights keeping an on-light's own place, the wiring: placeOn / toOn /
 * setOn, the wash from the light's real point, a pendant's cord, the top bar's On / Off m, the blue arrow = the offset). */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcroombox.js"), C = require("../ext/imageeditdock/pclightcam.js"), PL = require("../ext/imageeditdock/pclights.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const W = 800, H = 600, cam = { fov: 62, tilt: -6, hc: 1.5 }, box = { turn: 12, x0: -2, z0: -1, L: 4.5, W: 7, H: 2.7 };
const A = B.axes(12), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const pend = { face: "ceiling", u: 0.4, v: 0.7, off: 0.6 }, Pp = B.onPoint(box, pend), lp = B.local(box, Pp);
check("onPoint: a pendant 0.6 m below the ceiling = 2.1 m up, at 40 % across and 70 % back of the room", near(Pp[1], 2.1, 1e-9) && near(lp[0], -2 + 0.4 * 4.5, 1e-9) && near(lp[1], -1 + 0.7 * 7, 1e-9), lp);
check("inward normals point into the room: floor up, ceiling down, back toward the camera, the side walls inward", dot(B.inward(box, "floor"), [0, 1, 0]) === 1 && dot(B.inward(box, "ceiling"), [0, 1, 0]) === -1 && near(dot(B.inward(box, "back"), [A.n[0], 0, A.n[1]]), -1, 1e-12) && near(dot(B.inward(box, "left"), [A.u[0], 0, A.u[1]]), 1, 1e-12) && near(dot(B.inward(box, "right"), [A.u[0], 0, A.u[1]]), -1, 1e-12));
check("onFrom: every face round trip (share across, share along, the offset)", B.FACES.every((f) => { const o = { face: f, u: 0.3, v: 0.6, off: 0.1 }, q = B.onFrom(box, f, B.onPoint(box, o)); return near(q.u, 0.3, 1e-4) && near(q.v, 0.6, 1e-4) && near(q.off, 0.1, 1e-3); }));
const px = B.onPx(box, cam, W, H, pend);
check("onPx: the pendant on the picture BELOW where it is fixed (its cord), a little nearer the lens", px && px.y > px.ay + 0.1 && near(px.x, px.ax, 0.01) && px.z > 0 && px.az > 0, px);
const h1 = B.hitOn(box, cam, W, H, "ceiling", 0.6, px.x, px.y);
check("hitOn: the pointer at the pendant meets the ceiling's plane 0.6 m down exactly there (so a drag slides it at its height)", h1 && near(h1.u, 0.4, 1e-4) && near(h1.v, 0.7, 1e-4), h1);
const fa = B.faceAt(box, cam, W, H, px.ax, px.ay), fw = B.faceAt(box, cam, W, H, 0.05, 0.5, ["back", "left", "right"]);
check("faceAt: the first face the ray meets (the ceiling above the pendant; the left wall at the picture's left edge)", fa && fa.face === "ceiling" && near(fa.u, 0.4, 1e-3) && fw && fw.face === "left", [fa && fa.face, fw && fw.face]);
const box2 = Object.assign({}, box, { H: 3.2, L: 5 }), P2 = B.onPoint(box2, pend);
check("the box taller / wider: the pendant stays 0.6 m below ITS ceiling, at the same share of the room", near(P2[1], 2.6, 1e-9) && near(B.local(box2, P2)[0], -2 + 0.4 * 5, 1e-9));
const sc = B.onPoint(box, { face: "left", u: 0.5, v: 0.6, off: 0.08 }), ls = B.local(box, sc);
check("a sconce 8 cm off the left wall, 60 % up it", near(ls[0], -2 + 0.08, 1e-9) && near(ls[2], 1.62, 1e-9) && near(ls[1], 2.5, 1e-9), ls);

check("hangs(): off its ceiling / floor by more than 5 cm, off a wall by more than 20 cm; a downlight in its ceiling and a sconce on its wall do not", PL.hangs({ on: pend }) && PL.hangs({ on: { face: "floor", off: 0.9 } }) && !PL.hangs({ on: { face: "ceiling", off: 0 } }) && !PL.hangs({ on: { face: "left", off: 0.08 } }) && !PL.hangs({}));
const pl = { pts: [[0.1, 0.1], [0.9, 0.1], [0.7, 0.3], [0.3, 0.3]] }, q0 = PL.planeLights([{ x: 0.5, y: 0.4, pu: 0.5, pv: 0.5, reach: 50, on: pend, zk: 0.9 }], pl)[0], q1 = PL.planeLights([{ x: 0.5, y: 0.4, pu: 0.5, pv: 0.5, reach: 50 }], pl)[0];
check("planeLights: a light on the box keeps its own place (the pendant's, below the ceiling) and its size x zk; a plane light goes to its pu / pv as before", q0.x === 0.5 && q0.y === 0.4 && near(q0.pk, q1.pk * 0.9, 1e-9) && q1.y !== 0.4, [q0.y, q1.y, q0.pk, q1.pk]);

const L = read("ext", "imageeditdock", "pclights.js");
check("pclights: L.on is the truth - placeOn derives x / y, ax / ay, pu / pv (ceiling), wg (wall) and zk; toOn moves a 3.271 - 3.279 light onto the box; setOn", /function placeOn\(LS, P\)/.test(L) && /function toOn\(L, P\)/.test(L) && /function setOn\(L, face, off\)/.test(L) && /L\.zk = /.test(L));
check("…the box changing / a refit / an old layer loaded: the lights onto the box and placed by their share", /if \(oldB\) for \(const L of LS\) toOn\(L, Q\)/.test(L) && /placeOn\(LS, Q\)/.test(L) && /LS\.forEach\(\(L\) => toOn\(L, Pn\)\); placeOn\(LS, Pn\)/.test(L) && /st\.lights\.forEach\(\(q\) => toOn\(q, P\)\); placeOn\(st\.lights, P\)/.test(L));
check("…a new ceiling / wall light goes ON the box (ON_DEF: a pendant 0.6 m down, a bulb 0.4, a sconce 0.08); a downlight aims at the floor straight below", /hanging: \["ceiling", 0\.6\]/.test(L) && /wall: \["wall", 0\.08\]/.test(L) && /face: "floor", u: L\.on\.u, v: L\.on\.v/.test(L));
check("…the wash from where the light really is (onPoint, its offset in): a floor lamp up + down, a pendant also up", /RB\(\)\.onPoint\(P\.box, q\.on\)/.test(L) && /if \(hangs\(q\)\) out\.push/.test(L));
check("…dragged it slides over its face at its offset (hitOn); the blue arrow = the offset; the top bar's On + Off m", /RB\(\)\.hitOn\(LP\(\)\.box, camNow\(LP\(\)\), S\.w, S\.h, L\.on\.face, \+L\.on\.off/.test(L) && /drag\.off0 \+ d \* 0\.01/.test(L) && /data-lt="onFace"/.test(L) && /n\("onOff", "Off m"/.test(L));
check("…a pendant is drawn round (not flat on the ceiling), with its cord as a fixture and a dashed ↕ line in the overlay", /&& !q\.hang\)/.test(L) && /a pendant's cord from the ceiling/.test(L) && /↕ \$\{r2\(L\.on\.off\)\} m/.test(L));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
