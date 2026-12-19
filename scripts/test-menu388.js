#!/usr/bin/env node
/* bitGen Studio — 3.388.0 unit tests: ☰ THE MENU DOCKER, EDITABLE (static/menudock.js pure part) + kept where it was (lib/dockerStatus.js).
 * Tim (15 Dec): "make the menu editable, we could right click to remove with a context menu, and if right click in an empty space in the
 * docker it will give the full list of dockers in a context menu to add one to the docker. also make the icons and button colors editable
 * using theme edit" */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const M = require(path.join(ROOT, "static", "menudock.js"));
check("keys: dock:<id> / win:<id> / btn:<id>; anything else is not one", M.keyParts("dock:maildock").kind === "dock" && M.keyParts("win:help").id === "help" && M.keyParts("btn:tQ").kind === "btn" && M.keyParts("maildock") === null && M.keyParts("x:y") === null);
const src = { docks: { comfydock: "ComfyUI", codedock: "💻 Code", zzdock: "Zebra tools", calendardock: "📅 Calendar" }, wins: { negprompt: "Negative prompt", menudock: "☰", help: "📖 Help", fox: "🦊 Fox panel" }, btns: { tDG: "▣ Docker", tQ: "Queue", tDG_mine: "▣ Mine" } };
const c = M.catalog(src), k = c.map((x) => x.key);
check("catalog: the first ten first (those here), then the dockers, the buttons, the floating dockers - never the menu docker itself",
  k.join() === "dock:comfydock,win:negprompt,dock:calendardock,btn:tDG,dock:codedock,dock:zzdock,btn:tQ,btn:tDG_mine,win:help,win:fox", k);
const by = (key) => c.find((x) => x.key === key);
check("…bitGen's icon and name for the dockers it knows; else the icon the label begins with; else its first letter",
  by("dock:codedock").icon === "💻" && by("dock:codedock").title === "Code" && by("win:fox").icon === "🦊" && by("win:fox").title === "Fox panel" && by("dock:zzdock").icon === "Z" && by("dock:zzdock").title === "Zebra tools"
  && by("btn:tQ").icon === "⏳" && by("btn:tQ").title === "Queue" && by("btn:tDG_mine").icon === "▣" && by("btn:tDG_mine").title === "Mine", c);
check("every docker bitGen ships has a known icon + name (the extension dockers too)", fs.readdirSync(path.join(ROOT, "ext")).filter((d) => fs.existsSync(path.join(ROOT, "ext", d, "ext.json")) && /dock$/.test(d)).every((d) => M.KNOWN["dock:" + d]),
  fs.readdirSync(path.join(ROOT, "ext")).filter((d) => /dock$/.test(d) && !M.KNOWN["dock:" + d]));
const L0 = M.DEFAULT.slice();
check("removeKey takes one out, the rest in order", M.removeKey(L0, "dock:calendardock").join() === L0.filter((x) => x !== "dock:calendardock").join());
check("addKey adds at the bottom - never twice, never a bad key", M.addKey(L0, "dock:maildock").slice(-1)[0] === "dock:maildock" && M.addKey(L0, "dock:comfydock").length === L0.length && M.addKey(L0, "nonsense").length === L0.length);
check("moveKey: up / down one; not past either end", M.moveKey(L0, "win:negprompt", -1)[0] === "win:negprompt" && M.moveKey(L0, "dock:comfydock", -1).join() === L0.join() && M.moveKey(L0, "btn:tVoice", 1).join() === L0.join() && M.moveKey(L0, "dock:comfydock", 1)[1] === "dock:comfydock");
check("cleanList: drops repeats and bad keys (a list kept from before is read safely)", M.cleanList(["dock:a", "dock:a", 5, "zz", "win:b"]).join() === "dock:a,win:b" && M.cleanList(null).length === 0);
check("each button has an id of its own for theme edit (#md_<key>) and class mdbtn (+ mdon while lit)", M.idOf("dock:calendardock") === "md_dock_calendardock" && /class="mdbtn on mdon"/.test(M.itemHtml({ key: "dock:x", icon: "X", title: "X" }, true, "")) && /class="mdbtn"/.test(M.itemHtml({ key: "dock:x", icon: "X", title: "X" }, false, "")));
const S = rd("static", "menudock.js"), TE = rd("static", "themeedit.js");
check("theme edit can tell them apart: 'on' is one of its dynamic classes (ignored), 'mdon' is not - so a lit button gives button.mdbtn.mdon",
  /"on"/.test(/const DYNAMIC = new Set\(\[([^\]]*)\]/.exec(TE)[1]) && !/"mdon"/.test(/const DYNAMIC = new Set\(\[([^\]]*)\]/.exec(TE)[1]));
check("the lit look is a ring drawn over the button (::after, var(--md-lit)) - a background theme edit gives every button cannot hide it", /\.mdcol \.mdbtn\.mdon::after\{content:''/.test(S) && /--md-lit/.test(S));
check("right-click: a button's menu (▲ ▼ 🖌 ✕) or, on the empty space, every docker (✓ = in it) + ↺ the first ten; not while 🖌 edit mode is on",
  /function itemMenu\(key, x, y\)/.test(S) && /"Move up"/.test(S) && /"Move down"/.test(S) && /Style it in theme edit…/.test(S) && /Remove "\$\{it\.title\}"/.test(S)
  && /function addMenu\(x, y\)/.test(S) && /"Add a docker to the menu"/.test(S) && /"Back to the first ten"/.test(S) && /H3ThemeEdit\.isOn\(\)\) return;/.test(S) && /H3ThemeEdit\.pick\(b\)/.test(S));
check("the list is kept in this browser (h3.menudock.items); a floating menu is as tall as its buttons + an empty strip", /LSK = "h3\.menudock\.items"/.test(S) && /padding:6px 4px 22px/.test(S) && /function fit\(\)/.test(S));
const DS = require(path.join(ROOT, "lib", "dockerStatus.js"));
check("docker_status.json keeps floats.menudock (3.387.0 showed it once and it was gone after a restart)", DS.FLOATS.includes("menudock") && DS.merge(DS.defaults(), { floats: { menudock: { shown: true, x: 10, y: 20 } } }).floats.menudock.shown === true);
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
