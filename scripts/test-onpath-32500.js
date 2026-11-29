#!/usr/bin/env node
// bitGen Studio 3.25.0 - ↝ ON A PATH, the pure parts: pconpath.js slide (start / end moved together, held in range),
// pcrepeat.js project (the nearest point of a path - its % along) + one copy sits at its START, pctext.js patOf / pathPlaces
// (a text as a pattern along its path: Number, From / To, Size first -> last).
// Tim: "allow user to select text right click add text to path then click the path, do the same with layers , in properties
// of text or layer that has been added to a path add the pattern properties, if user clicks an object and drages on the path
// move the object along the path , make the new start position when user releases the drag"
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
const OP = require(path.join(ROOT, "ext/imageeditdock/pconpath.js"));
const R = require(path.join(ROOT, "ext/imageeditdock/pcrepeat.js"));
const T = require(path.join(ROOT, "ext/imageeditdock/pctext.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 500))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

/* slide */
check("slide: start and end move together", JSON.stringify(OP.slide(10, 40, 20, 0, 100)) === JSON.stringify({ start: 30, end: 60 }));
check("slide: the start follows the pointer to the end of the path (the end held at 100 - one copy's end never blocks it)", JSON.stringify(OP.slide(0, 100, 50, 0, 100)) === JSON.stringify({ start: 50, end: 100 }));
check("slide: held at the start too", JSON.stringify(OP.slide(10, 30, -50, 0, 100)) === JSON.stringify({ start: 0, end: 0 }));
check("slide: a text's range -100..100", OP.slide(0, 100, -150, -100, 100).start === -100);

/* project */
const L = [{ pts: [[0, 0], [100, 0], [100, 100]] }];
const pr = R.project(L, 50, 10);
check("project: the nearest point of the path - its arc length, % and distance", near(pr.s, 50) && near(pr.T, 200) && near(pr.pct, 25) && near(pr.d, 10), pr);
check("project: on the second segment", near(R.project(L, 120, 60).pct, 80));
check("project: two sub-paths count one after another", near(R.project([{ pts: [[0, 0], [100, 0]] }, { pts: [[0, 50], [100, 50]] }], 50, 52).pct, 75));
check("project: no path -> null", R.project([], 0, 0) === null);

/* one copy sits at its start */
const one = R.along([{ pts: [[0, 0], [200, 0]] }], R.clean({ count: 1, start: 30, end: 100, type: "topath" }));
check("one copy of a pattern sits at its START (it used to sit half way between start and end)", one.length === 1 && near(one[0].x, 60), one);

/* a text as a pattern along its path */
check("patOf: made safe (none -> null)", T.patOf({}) === null && JSON.stringify(T.patOf({ pat: { count: 999, end: 500, scale0: 0 } })) === JSON.stringify({ count: 200, end: 100, scale0: 1, scale1: 100 }));
const t = { str: "AB", size: 20, x: 0, y: 0, align: "left", path: { kind: "curve", pts: [[0, 0], [200, 0]], offset: 10, pat: { count: 3, end: 50, scale0: 100, scale1: 200 } } };
const pp = T.pathPlaces(t, null);
check("pathPlaces: the text 3 times (6 letters), each copy starting at 10 %, 30 %, 50 %", pp.chars.join("") === "ABABAB" && pp.places.length === 6
  && near(pp.places[0].x - pp.places[0].w / 2, 20, 1) && near(pp.places[2].x - pp.places[2].w / 2, 60, 1) && near(pp.places[4].x - pp.places[4].w / 2, 100, 1), pp.places.map((p) => [Math.round(p.x), p.w]));
check("pathPlaces: Size 100 % -> 200 % - the letters grow copy by copy (wider, and their transform scaled)", near(pp.places[4].w, pp.places[0].w * 2, 1e-6) && near(pp.places[4].m[0], 2, 1e-6) && near(pp.places[0].m[0], 1, 1e-6));
const plain = T.pathPlaces(Object.assign({}, t, { path: Object.assign({}, t.path, { pat: { count: 1 } }) }), null);
check("pathPlaces: Number 1, 100 % - the text once, as before", plain.chars.join("") === "AB" && plain.places.length === 2);
check("box / hit follow the copies (the last copy's letters are hit)", T.hit(t, pp.places[5].x, pp.places[5].y - 10, null) && !T.hit(t, 190, -60, null));

console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
