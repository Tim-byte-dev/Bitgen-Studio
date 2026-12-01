#!/usr/bin/env node
/* bitGen Studio 3.82.0: paths as rows of their own, the black arrow, Path properties with 🧊 3D, a Rotate slider for text -
 * the wiring (pcpen.js, pctextplus.js, pconpath.js). Tim: "add a rotate slider in text properties ... when user is mouseover
 * a path change icon to black arrow. when user clicks the path open path properties. in path properties have 3d path
 * checkbox. create a new tab in layers for path layers. new paths will get their own layer with visibility options. a
 * button on the top of the paths tab will toggle all paths on/off." */
"use strict";
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const rd = (f) => fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock", f), "utf8");
const pen = rd("pcpen.js"), tp = rd("pctextplus.js"), op = rd("pconpath.js");
check("a new path (▣ New Path, the default op) is a saved path of its own - Path N - not a temporary Work Path", /if \(op !== "new" && info && \(info\.k === "work"/.test(pen) && /S\.paths\.push\(\{ id, name: "Path " \+ n, path: Q\.empty\(\) \}\); S\.ptarget = \{ k: "saved", id \}/.test(pen) && /"New Path \(a row of its own in Paths\)"/.test(pen));
check("each path row has its 👁; hidden paths are not drawn or picked; the top of the tab: 👁 Hide / Show all paths", /eye\.className = "pneye"/.test(pen) && /!hiddenOf\(c\)\);/.test(pen) && /id="pnAllB"/.test(pen) && /function setAllPaths\(show\)/.test(pen));
check("Show all paths also turns the top bar's ☐ Hide paths off", /E\.setPathsHidden\(false\)/.test(pen) && /E\.setPathsHidden = \(v\) => setHidden\(v\)/.test(tp));
check("the Move tool / No tool over a path = the black arrow (a cursor of its own, put back when it leaves)", /const ARROW = `url\("data:image\/svg\+xml/.test(pen) && /fill='black'/.test(pen) && /E\.stage\.addEventListener\("pointermove", pathHover\)/.test(pen));
check("a click on a path opens Properties with its 〰 Path block: name, Visible, 🧊 3D path (shape, turn, tilt, lens), what is on it", /openProps\(\);/.test(pen) && /E\.ui\.showTab\("pcProps"\)/.test(pen) && ["ppPName", "ppPVis", "ppP3D", "ppP3S"].every((id) => pen.includes(`id="${id}"`)) && ["ppP3T", "ppP3I", "ppP3L"].every((id) => pen.includes(`num("${id}"`)));
check("the path's 3D goes to every text / layer on it (E.path3d.set) and to what is put on it later (pconpath)", /for \(const L of on\) if \(E\.path3d && E\.path3d\.set\)/.test(pen) && (op.match(/E\.pathD3Of \? E\.pathD3Of\(c\.ref\)/g) || []).length === 2);
check("text Properties: a Rotate slider (t.rot, live, one undo step, double-click = 0)", /E\.ui\.slider\("ppTRot", "Rotate"/.test(tp) && /E\.ui\.bindSlider\(A, "ppTRot", "text: rotate"/.test(tp));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
