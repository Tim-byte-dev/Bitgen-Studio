#!/usr/bin/env node
/* bitGen Studio 3.600.0 - THE TOBAGO WEARS THE BUTTERFLY (Tim, 1 Jan 2027: "the livery is different missing the logo but otherwise perfect"), and an update notice that offered him the version he had. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), P = (n) => require(path.join(ROOT, "ext", "pushpulldock", n + ".js")), A = P("ppaero"), PT = P("ppaeropaint");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const t = PT.start("tb10"), svg = fs.readFileSync(path.join(ROOT, "static", "logo-blue.svg"), "utf8"), mark = fs.readFileSync(path.join(ROOT, "static", "logo-mark.svg"), "utf8");
check("the Tobago starts with bitGen's butterfly on its fin", t.logo === "/static/logo-blue.svg" && t.where === "fin" && t.reg === "VH-BGP", t);
check("the picture is the logo itself, in the livery's blue", svg.replace(/#2331a3/g, "#e5e5e5") === mark && !/e5e5e5/.test(svg) && t.a === "#2331a3");
check("the orange livery and the other aircraft keep theirs: no logo", PT.kept("tb10")[0].paint.logo === "" && ["light", "trainer", "glider", "jet"].every((k) => PT.start(k).logo === ""));
check("a Tobago saved without a logo stays without; taking it off stays off", PT.clean(Object.assign({}, t, { logo: "" }), "tb10", true).logo === "");
const q = { L: 7.2, h: 1.25, w0: 1.5, w1: 3.6, sill: 0.2, top: () => 0.6, bot: () => -0.6, mid: () => 0, fin: { x0: 5.5, x1: 6.6, z0: 0.6, z1: 2.2, tx0: 6.3, tx1: 7.1 } }, n = (o) => PT.side(Object.assign({}, t, o), q).length, none = n({ logo: "" });
check("the two strokes on the fin give way to a logo there, and only there", n({}) === none - 2 && n({ where: "both" }) === none - 2 && n({ where: "side" }) === none && n({ where: "wing" }) === none, [none, n({}), n({ where: "side" })]);
const S = A.start("tb10"), file = JSON.stringify({ aero: A.clean(A.copy(S)) }); check("a saved Tobago is a few KB of numbers (no triangles in it)", file.length < 6000 && A.clean(JSON.parse(file).aero).paint.logo === t.logo, file.length);
/* the notice */
const src = fs.readFileSync(path.join(ROOT, "static", "startcheck.js"), "utf8"), i = src.indexOf("function lines()"), body = src.slice(i, src.indexOf("function openTab")), lines = (b) => new Function("S", body + "; return lines();")({ bitgen: b, comfy: null });
check("new commits under the number he has: no notice", lines({ newer: true, latest: "3.597.0", current: "3.597.0", behind: 1 }).length === 0);
check("a newer version: the notice, with both numbers", /3\.600\.0 \(you have 3\.597\.0\)/.test((lines({ newer: true, latest: "3.600.0", current: "3.597.0", behind: 9 })[0] || {}).text || ""));
check("a copy ahead of the tested version is still told; an unknown number too", lines({ newer: true, back: true, latest: "3.597.0", current: "3.599.0" }).length === 1 && lines({ newer: true, latest: "", current: "3.597.0", behind: 3 }).length === 1);
check("Settings says what it is", /newest version\. Small changes to it are on GitHub/.test(fs.readFileSync(path.join(ROOT, "static", "updater.js"), "utf8")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
