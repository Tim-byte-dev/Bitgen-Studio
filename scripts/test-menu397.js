#!/usr/bin/env node
/* bitGen Studio 3.397.0 units: ☰ THE MENU DOCKER AS A COLUMN + ITS DOCKERS' STATUSBAR BUTTONS AWAY (static/menudock.js awayIds,
 * static/dockfloat.js cleanState + colTo, static/dgdock.js regrid / colName, lib/dockerStatus.js floatRec). Tim (15 Dec, verbatim):
 * "the icon only menu docker should be able to dock between any vertical dockers or at the start(first vertical docker or end(last vertical
 * docker).if a button for a docker is in the menu docker then remove that button from the statusbar. i think this will make everything neater" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MD = require(path.join(ROOT, "static", "menudock.js")), DF = require(path.join(ROOT, "static", "dockfloat.js")), DS = require(path.join(ROOT, "lib", "dockerStatus.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

const refs = { "dock:comfydock": "tComfy", "btn:tVoice": "tVoice", "win:negprompt": null, "btn:tDG": "tDG" };
check("awayIds: while the menu shows, its items' statusbar buttons (none for one without a button)", MD.awayIds(["dock:comfydock", "btn:tVoice", "win:negprompt", "btn:tDG"], refs, true).join() === "tComfy,tVoice,tDG");
check("awayIds: the menu closed -> none away (every docker stays reachable)", MD.awayIds(["dock:comfydock", "btn:tVoice"], refs, false).length === 0);
check("awayIds: never ☰ itself, never twice", MD.awayIds(["btn:tMenu", "btn:tVoice", "btn:tVoice"], { "btn:tMenu": "tMenu", "btn:tVoice": "tVoice" }, true).join() === "tVoice");
const c1 = DF.cleanState({ mode: "col", before: "refsdock", shown: true, x: 5 });
check("dockfloat cleanState keeps a column: mode col + before, no to / side", c1.mode === "col" && c1.before === "refsdock" && c1.to === "" && c1.side === "" && c1.shown === true, c1);
check("…the last column = before \"\"; a bad before refused", DF.cleanState({ mode: "col" }).before === "" && DF.cleanState({ mode: "col", before: "../x" }).before === "");
check("…other modes unchanged (dock with to, a dock without to floats)", DF.cleanState({ mode: "dock", to: "ldock", side: "top" }).mode === "dock" && DF.cleanState({ mode: "dock" }).mode === "float");
const f = DS.normalize ? DS.normalize({ floats: { menudock: { mode: "col", before: "qdock", shown: true } } }) : null;
const rec = f ? f.floats.menudock : null;
check("docker_status.json keeps floats.menudock {mode col, before} (the server no longer floats it at the next start)", !!rec && rec.mode === "col" && rec.before === "qdock" && rec.shown, rec || Object.keys(DS));
const md = rd("static", "menudock.js"), dfl = rd("static", "dockfloat.js"), dg = rd("static", "dgdock.js");
check("the menu docker asks for a column (cols, its width) - other floating dockers do not (3.502.0: Basic Settings may too, sizeable)", /cols: true, colW: 50/.test(md) && /spec\.cols/.test(dfl) && !/cols: true/.test(rd("static", "quickchat.js")) && (rd("static", "secfloat.js").replace(/cols: !!spec\.cols/, "").match(/cols: true/g) || []).length === 1 && /id: "basic"[^\n]*cols: true[^\n]*colResize: true/.test(rd("static", "secfloat.js")));
check("dockfloat: a seam of #app (H3DGDock.seams / seamAt) is a drop zone -> colTo; taken out = out of #app + the grid again", /H3DGDock\.seamAt\(m\.clientX, root\.H3DGDock\.seams\(\), 14\)/.test(dfl) && /d\.zone\.col && colTo\(/.test(dfl) && /classList\.remove\("df-col"\)[\s\S]{0,120}colRegrid\(\)/.test(dfl));
check("dgdock: a .df-col is a column track of its own width (and hidden when the menu is closed)", /df-col"\)\) return \{ kind: "dgcol", hidden: off \|\| k\.classList\.contains\("sf-hidden"\), w: \+k\.dataset\.w \|\| 50 \}/.test(dg) && /dg-col"\) \|\| k\.classList\.contains\("df-col"\)/.test(dg));
check("the statusbar: .mdaway hides a button; ☰ (tMenu) is never one", /#statusbar \.mdaway\{display:none!important\}/.test(md) && /b !== "tMenu"/.test(md));
check("misc/server.js untouched", !/menudock|df-col/.test(rd("misc", "server.js")));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
