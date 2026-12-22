#!/usr/bin/env node
/* bitGen Studio 3.513.0 - the image editor's .bgi: a layer that points at another layer points at the same one after opening (pcbgi.js relink) */
"use strict";
const path = require("path"), P = require(path.join(__dirname, "..", "ext", "imageeditdock", "pcbgi.js"));
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
const map = new Map([[3, 9], [4, 11], [5, 3]]), r = (o) => P.relink(o, map);
let o = r({ vblend: { a: 3, b: 4, path: 5, steps: 3, A: [[3, 4]] } }); check("a blend: its ends and its path; numbers that are not links stay", o.vblend.a === 9 && o.vblend.b === 11 && o.vblend.path === 3 && o.vblend.steps === 3 && o.vblend.A[0][0] === 3, o);
o = r({ groundShadow: 3, styles: { puzzle: { src: 4, seed: 3 } }, repeat: { src: 5, path: { k: "shape", id: 3 }, o: { n: 4 } }, rotObj: { src: 3 }, text: { path: { kind: "curve", src: { k: "shape", id: 4 } }, size: 3 } });
check("ground shadow, puzzle, pattern (+ its path), rotated object, text on a shape", o.groundShadow === 9 && o.styles.puzzle.src === 11 && o.styles.puzzle.seed === 3 && o.repeat.src === 3 && o.repeat.path.id === 9 && o.repeat.o.n === 4 && o.rotObj.src === 9 && o.text.path.src.id === 11 && o.text.size === 3, o);
o = r({ body: { features: [{ id: "f1", type: "extrude", sketch: 3, dist: "3" }, { id: "f2", type: "loft", sketches: [4, "5"] }, { id: "f3", type: "combine", tool: { features: [{ type: "sweep", sketch: 5, path: "4" }], snap: { 5: { x: 5 } } } }], snap: { 3: { n: 3 }, 4: {} } } });
const f = o.body.features; check("a 3D body: every feature's sketches, the tool's too, and the kept outlines go along", f[0].sketch === 9 && f[0].dist === "3" && f[1].sketches[0] === 11 && f[1].sketches[1] === "3" && f[2].tool.features[0].sketch === 3 && f[2].tool.features[0].path === "11" && f[2].tool.snap[3].x === 5 && o.body.snap[9].n === 3 && o.body.snap[11] && !o.body.snap[4], o);
o = r({ body: { features: [{ sketch: 77 }], snap: { 77: { a: 1 } } }, groundShadow: 77 }); check("a link to a layer that is not in the file never becomes another layer's; the kept outline still fits it", o.groundShadow === "gone77" && o.body.features[0].sketch === "gone77" && o.body.snap.gone77.a === 1, o);
o = r({ id: 3, parent: 4, sketch: { points: [{ id: 3, x: 1 }], src: "file" }, smart: { src: "s3" }, name: "3" }); check("the layer's own id, its folder, a sketch's points, a smart object's source: left alone", o.id === 3 && o.parent === 4 && o.sketch.points[0].id === 3 && o.smart.src === "s3" && o.name === "3", o);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
