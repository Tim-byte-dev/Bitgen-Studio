#!/usr/bin/env node
// bitGen Studio 3.28.0 - 🦴 a Daz character's JOINTS dragged with IK in the Sketcher (ext/pushpulldock/ppdazjoints.js).
// Tim: "is possible to show the joints on daz models and allow me to move the joints but keep ik so it moves naturally with the
// skeleton. if it can be done alt+j will toggle the joints on a daz asset".
//   chainFor on a Genesis-like skeleton (what turns when a hand / foot / head / finger / the chest is dragged; Shift = longer),
//   hidden (the face rig, twist bones), autoPins (the feet), clampCh (Daz limits, twist-only), fromTo, planeHit;
//   fk() checked against REAL three.js bones (the bundled r186 - rest turns, Daz orientations, a scaled / turned parent);
//   solve(): reaches, stays inside the limits (an elbow bends one way only), leaves twist bones alone, stretches toward what it
//   cannot reach - and three.js bones set to its answer put the joint on the target.
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const J = require(path.join(ROOT, "ext", "pushpulldock", "ppdazjoints.js"));
const F = require(path.join(ROOT, "static", "dazformula.js"));
let P = 0, FL = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { FL++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 600))); } };
let seed = 32800; Math.random = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // the same numbers every run
const near = (a, b, e) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < (e || 1e-4);

/* ---------------- a Genesis-like skeleton */
const G = {};
const add = (id, parent, extra) => { G[id] = Object.assign({ name: id, parent: parent || null, order: "XYZ" }, extra || {}); };
add("Genesis9"); add("hip", "Genesis9"); add("pelvis", "hip"); add("abdomenLower", "hip"); add("abdomenUpper", "abdomenLower"); add("chestLower", "abdomenUpper"); add("chestUpper", "chestLower");
add("neckLower", "chestUpper"); add("neckUpper", "neckLower"); add("head", "neckUpper"); add("lEye", "head"); add("upperFaceRig", "head"); add("lBrowInner", "upperFaceRig");
for (const s of ["l", "r"]) {
  add(s + "Pectoral", "chestUpper"); add(s + "Collar", "chestUpper"); add(s + "ShldrBend", s + "Collar"); add(s + "ShldrTwist", s + "ShldrBend"); add(s + "ForearmBend", s + "ShldrTwist");
  add(s + "ForearmTwist", s + "ForearmBend"); add(s + "Hand", s + "ForearmTwist"); add(s + "Carpal1", s + "Hand"); add(s + "Index1", s + "Carpal1"); add(s + "Index2", s + "Index1"); add(s + "Index3", s + "Index2"); add(s + "Thumb1", s + "Hand");
  add(s + "ThighBend", "pelvis"); add(s + "ThighTwist", s + "ThighBend"); add(s + "Shin", s + "ThighTwist"); add(s + "Foot", s + "Shin"); add(s + "Toe", s + "Foot");
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check("hipsOf: the root (no parent) and the hips", eq(J.hipsOf(G), { root: "Genesis9", hips: "hip" }));
check("chainFor hand: collar, shoulder, forearm (bend + twist) - up to the chest where the arms and neck branch",
  eq(J.chainFor(G, "lHand"), ["lCollar", "lShldrBend", "lShldrTwist", "lForearmBend", "lForearmTwist"]), J.chainFor(G, "lHand"));
check("chainFor foot: thigh (bend + twist) and shin - up to the pelvis", eq(J.chainFor(G, "lFoot"), ["lThighBend", "lThighTwist", "lShin"]), J.chainFor(G, "lFoot"));
check("chainFor head: the two neck bones", eq(J.chainFor(G, "head"), ["neckLower", "neckUpper"]));
check("chainFor a fingertip: only that finger and its carpal (the hand branches)", eq(J.chainFor(G, "lIndex3"), ["lCarpal1", "lIndex1", "lIndex2"]), J.chainFor(G, "lIndex3"));
check("chainFor the upper chest: the spine down to the hips", eq(J.chainFor(G, "chestUpper"), ["abdomenLower", "abdomenUpper", "chestLower"]));
const lg = J.chainFor(G, "lHand", { long: true });
check("Shift (long): the hand's reach goes one branch further - the chest helps (at most 8 bones)", lg.length === 8 && lg.includes("chestUpper") && lg[lg.length - 1] === "lForearmTwist", lg);
check("chainFor the hips: nothing (the hips MOVE the body); never the root", eq(J.chainFor(G, "hip"), []) && !J.chainFor(G, "lHand", { long: true }).includes("Genesis9"));
check("chainFor pelvis (its parent is the hips): the hips turn", eq(J.chainFor(G, "pelvis"), ["hip"]));
const hid = J.hidden(G);
check("hidden: the face rig under the head and every twist bone; the head, hands, fingers shown", ["lEye", "upperFaceRig", "lBrowInner", "lShldrTwist", "rThighTwist"].every((x) => hid.has(x)) && !hid.has("head") && !hid.has("lHand") && !hid.has("lIndex2"));
check("autoPins: the feet (not the toes)", eq(J.autoPins(G).sort(), ["lFoot", "rFoot"]));
check("autoPins: hooves too (an animal)", eq(J.autoPins({ r: {}, lFrontHoof: { parent: "r" }, lHindHoof: { parent: "r" } }).sort(), ["lFrontHoof", "lHindHoof"]));

/* ---------------- small pieces */
check("clampCh: wrapped to -180..180, held in the limits, a twist bone only on its twist axis",
  eq(J.clampCh({ order: "XYZ", lim: { z: [0, 150] } }, { x: 370, y: -10, z: -20 }), { x: 10, y: -10, z: 0 }) && eq(J.clampCh({ order: "YZX", twistOnly: true }, { x: 5, y: 30, z: 7 }), { x: 0, y: 30, z: 0 }));
const q = J.fromTo([1, 0, 0], [0, 1, 0]), q30 = J.fromTo([1, 0, 0], [0, 1, 0], 30);
check("fromTo: x -> y is 90° about z; capped at 30°", near(F.qrot(q, [1, 0, 0]), [0, 1, 0]) && Math.abs(2 * Math.acos(q30[3]) * 180 / Math.PI - 30) < 1e-6);
check("planeHit: a ray onto the plane facing it; parallel = null", near(J.planeHit({ o: [0, 0, 5], d: [0, 0, -1] }, [1, 2, 0], [0, 0, 1]), [0, 0, 0]) && J.planeHit({ o: [0, 0, 5], d: [1, 0, 0] }, [0, 0, 0], [0, 0, 1]) === null);

/* ---------------- fk against real three.js bones */
const ctx = { console }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "static", "vendor", "three-m3d.min.js"), "utf8") + ";this.H3THREE=H3THREE;", ctx);
const T = ctx.H3THREE;
check("three.js (the bundled r186) loads in Node", T && T.REVISION === "186" && typeof T.Bone === "function", T && T.REVISION);
// a parent turned + scaled like the Sketcher's (Y-up model inside a Z-up group), then a 3-bone arm with rest turns and Daz orientations
const outer = new T.Group(); outer.position.set(1, 2, 0); outer.rotation.set(0, 0, 0.6); outer.scale.setScalar(0.01);
const inner = new T.Group(); inner.rotation.x = Math.PI / 2; outer.add(inner);
const arm = [
  { id: "shldr", b: { order: "XYZ", orient: [0, 0, 10] }, off: [18, 140, 0], rest: new T.Quaternion().setFromEuler(new T.Euler(0.1, 0.2, -0.3)) },
  { id: "forearm", b: { order: "XZY", orient: [5, 0, 0] }, off: [28, 0, 0], rest: new T.Quaternion().setFromEuler(new T.Euler(0, -0.15, 0.05)) },
  { id: "hand", b: { order: "YZX" }, off: [24, 0, 0], rest: new T.Quaternion() }];
const bones = arm.map((a) => { const bn = new T.Bone(); bn.position.fromArray(a.off); return bn; });
inner.add(bones[0]); bones[0].add(bones[1]); bones[1].add(bones[2]);
const tip = new T.Bone(); tip.position.set(8, 0, 0); bones[2].add(tip);
function setThree(chs) { arm.forEach((a, i) => { const lq = F.boneQuat(a.b, chs[i]); bones[i].quaternion.copy(a.rest).multiply(new T.Quaternion(lq[0], lq[1], lq[2], lq[3])); }); outer.updateMatrixWorld(true); }
function baseOf() { outer.updateMatrixWorld(true); const p = new T.Vector3(), qq = new T.Quaternion(), s = new T.Vector3(); inner.matrixWorld.decompose(p, qq, s); return { p: p.toArray(), q: [qq.x, qq.y, qq.z, qqw(qq)], s: s.x }; }
const qqw = (x) => x.w;
const chainOf = (chs) => arm.map((a, i) => ({ id: a.id, b: a.b, off: a.off, rest: [a.rest.x, a.rest.y, a.rest.z, a.rest.w], ch: chs[i] }));
let fkOk = true, worst = 0;
for (let k = 0; k < 25; k++) {
  const chs = arm.map(() => ({ x: Math.random() * 120 - 60, y: Math.random() * 120 - 60, z: Math.random() * 120 - 60 }));
  setThree(chs);
  const f = J.fk(baseOf(), chainOf(chs), { off: [8, 0, 0] }, F), w = tip.getWorldPosition(new T.Vector3()).toArray();
  const d = Math.hypot(f.E[0] - w[0], f.E[1] - w[1], f.E[2] - w[2]); worst = Math.max(worst, d); if (d > 1e-6) fkOk = false;
  const wp = bones[1].getWorldPosition(new T.Vector3()).toArray(); if (!near(f.P[1], wp, 1e-6)) fkOk = false;
}
check("fk = three.js: 25 random poses (rest turns, Daz orientations and rotation orders, a turned + 1/100-scaled parent) - the same joint places", fkOk, worst);

/* ---------------- solve */
const zero = arm.map(() => ({ x: 0, y: 0, z: 0 }));
setThree(zero);
const start = tip.getWorldPosition(new T.Vector3()).toArray();
// a target the arm CAN reach: where its tip is in another pose (shoulder, elbow, wrist turned)
const tPose = [{ x: 20, y: -35, z: 25 }, { x: 0, y: 40, z: 30 }, { x: 10, y: 0, z: -20 }];
const target = J.fk(baseOf(), chainOf(tPose), { off: [8, 0, 0] }, F).E;
const away = Math.hypot(target[0] - start[0], target[1] - start[1], target[2] - start[2]);
const res = J.solve({ base: baseOf(), chain: chainOf(zero), end: { off: [8, 0, 0] }, target }, F);
setThree(res.ch);
const got = tip.getWorldPosition(new T.Vector3()).toArray();
check("solve: the dragged joint reaches a target " + Math.round(away * 100) + " cm away (under 1 mm), and three.js bones set to the answer put it there",
  away > 0.1 && res.err < 0.001 && Math.hypot(got[0] - target[0], got[1] - target[1], got[2] - target[2]) < 0.001, { err: res.err, it: res.it, got, target });
// limits: an elbow that bends one way only
const lim = [{ x: [-90, 90], y: [-90, 90], z: [-90, 90] }, { x: [0, 0], y: [0, 0], z: [0, 140] }, {}];
arm.forEach((a, i) => { a.b = Object.assign({}, a.b, { lim: lim[i] }); });
let inside = true, tries = 0, reached = 0;
const rnd = (L) => { const o = {}; for (const ax of ["x", "y", "z"]) { const r = L[ax] || [-90, 90]; o[ax] = r[0] + Math.random() * (r[1] - r[0]); } return o; };
for (let k = 0; k < 20; k++) {
  const tg = J.fk(baseOf(), chainOf(lim.map((L) => rnd(Object.keys(L).length ? L : { x: [-60, 60], y: [-60, 60], z: [-60, 60] }))), { off: [8, 0, 0] }, F).E;   // a pose inside the limits
  const r2 = J.solve({ base: baseOf(), chain: chainOf(zero), end: { off: [8, 0, 0] }, target: tg }, F); tries++;
  r2.ch.forEach((c, i) => { for (const ax of ["x", "y", "z"]) { const L = lim[i][ax]; if (L && (c[ax] < L[0] - 1e-6 || c[ax] > L[1] + 1e-6)) inside = false; } });
  if (r2.err < 0.005) reached++;
}
check("solve with Daz limits: every answer stays inside them (the elbow only bends its own way, 0..140° on one axis)", inside, { tries });
check("…and targets from poses inside those limits are reached (" + reached + " of 20, within 5 mm)", reached >= 18, reached);
// a twist bone is left alone
const tw = chainOf(zero); tw[1].b = Object.assign({}, tw[1].b, { twistOnly: true });
const r3 = J.solve({ base: baseOf(), chain: tw, end: { off: [8, 0, 0] }, target }, F);
check("solve: a twist bone (twistOnly) is not turned by the IK", eq(r3.ch[1], { x: 0, y: 0, z: 0 }), r3.ch[1]);
// out of reach: it stretches toward it
arm.forEach((a) => { a.b = Object.assign({}, a.b, { lim: {} }); });
const far = [start[0] + 3, start[1], start[2]];
const r4 = J.solve({ base: baseOf(), chain: chainOf(zero), end: { off: [8, 0, 0] }, target: far }, F);
setThree(r4.ch);
const sh = bones[0].getWorldPosition(new T.Vector3()).toArray(), e4 = tip.getWorldPosition(new T.Vector3()).toArray();
const dirT = [far[0] - sh[0], far[1] - sh[1], far[2] - sh[2]], dirE = [e4[0] - sh[0], e4[1] - sh[1], e4[2] - sh[2]];
const cosA = (dirT[0] * dirE[0] + dirT[1] * dirE[1] + dirT[2] * dirE[2]) / Math.hypot(...dirT) / Math.hypot(...dirE);
check("solve: a target out of reach - the arm stretches straight toward it (pointing within 3°)", cosA > Math.cos(3 * Math.PI / 180) && r4.err > 2, { cosA, err: r4.err });
// a target equal to where it is: nothing changes
const r5 = J.solve({ base: baseOf(), chain: chainOf(zero), end: { off: [8, 0, 0] }, target: start }, F);
check("solve: already there - no bone turns", r5.it === 0 && r5.ch.every((c) => !c.x && !c.y && !c.z));

console.log("\nRESULT: " + P + " passed, " + FL + " failed");
process.exit(FL ? 1 : 0);
