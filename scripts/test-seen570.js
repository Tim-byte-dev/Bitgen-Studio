#!/usr/bin/env node
/* bitGen Studio 3.570.0: a photo names ONLY WHAT THE CAMERA SEES of a building. Tim, 29 Dec: "is there a way to prompt the image editor with only what's visible to the use, like looking at the
 * house view, it is putting random unwanted furniture that is not in the drawings into the generated image" - the prompt listed the toilets and basins behind the walls. And the section cuts a building. */
"use strict";
const path = require("path"), R0 = path.join(__dirname, ".."), E = (f) => require(path.join(R0, "ext", "pushpulldock", f)); let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const R = E("ppreal.js");
const A = { ext: "mat:brick_brown", rooms: [{ id: 1, name: "Kitchen", closed: true, floor: "mat:tile_grey" }, { id: 2, name: "Bath", closed: true, floor: "mat:marble" }, { id: 3, name: "Room 3", closed: true }],
  ops: [{ id: 10, kind: "door", style: "panel", open: 0 }, { id: 11, kind: "door", style: "single", open: 0 }, { id: 12, kind: "window", style: "slider" }, { id: 13, kind: "door", style: "single", open: 60 }, { id: 14, kind: "opening" }],
  roofs: [{ id: 20, type: "hips" }], items: [{ id: 30, type: "toilet" }, { id: 31, type: "washer" }, { id: 32, type: "post" }, { id: 33, type: "joinery" }, { id: 34, type: "joinery" }], lights: [{ id: 40 }] };
const S = (o, c, x) => Object.assign({ n: new Map(Object.entries(o)), cols: new Map(Object.entries(c || {})), all: 100000 }, x || {}), W = (seen) => R.sceneWords(A, [], { seen }), L = (seen) => R.leadFor(W(seen));
const front = L(S({ "wall": 40000, "op:10": 9000, "op:11:frame": 300, "op:11": 2000, "op:12:glass": 3000, "roof:20": 20000, "item:32": 900, "item:30": 4 }, { "mat:brick_brown": 40000 }));
check("from the front lawn: a building from the outside, its closed garage door, door, window, roof and the post", /photograph of a building seen from the outside, with a closed garage door, a closed door, a window, a hipped roof and a post\./.test(front), front);
check("… not one word of what is behind the walls (toilet, washing machine, joinery, rooms, the light, the open door inside)", !/toilet|wash|joiner|room|light fitting|open door|marble|tile/i.test(front), front);
check("… the doors are shut, the glass is dark", /All the doors are shut\. The window glass is dark and reflects the sky\./.test(front)); check("… only the materials in view", /Real materials: [a-z_ ]*brick[a-z_ ]* and glass\./i.test(front), front);
check("a few stray pixels are not \"seen\"", !/toilet/.test(front)); check("nothing it must not draw is named", !/\b(no|without|not) (furniture|toilet)/i.test(front) && /Show only what is in the render and add nothing else/.test(front));
const inn = L(S({ "wall:1": 40000, "room:1:floor": 20000, "op:14": 300, "op:13": 4000, "item:33": 5000, "item:34": 900, "room:2:floor": 2000, "light:40": 200 }, { "mat:tile_grey": 20000 }, { inside: A.rooms[0] }));
check("standing in the kitchen: the inside of a home, that room, the room one looks into, what stands there", /the inside of a home, standing in the kitchen with a view into the bath, with an open door, an open doorway, 2 joineries and a light fitting/.test(inn), inn); check("… no roof, no outside", !/roof|outside|garage|brick/.test(inn), inn);
const cut = L(S({ "wall:1": 40000, "room:1:floor": 20000, "room:2:floor": 9000, "item:30": 900, "roof:20:gutter": 900 }, {}, { cut: true })); check("cut open by ✂ Section: an architect's section model with its rooms and what is in them", /a building cut open like an architect's section model showing its kitchen and bath, with a toilet\./.test(cut), cut);
check("no look at the picture (no building drawn yet): as before, the whole model", /a building with 3 rooms with walls and floors/.test(R.leadFor(R.sceneWords(A, [], {}))));
// the section of a building: ranges and levels come from its pieces (pure parts of ppsection.js)
const SX = E("ppsection.js"); const lev = SX.levelsAlong([{ n: [0, 0, 1], p: [0, 0, 0] }, { n: [0, 0, -1], p: [0, 0, 2.7] }, { n: [1, 0, 0], p: [4, 0, 0] }], [0, 0, 1], [-0.4, 4.8]); check("the slider's levels are the floor and the ceiling", lev.includes(0) && lev.includes(2.7) && !lev.includes(4), lev);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
