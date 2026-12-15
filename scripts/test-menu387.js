#!/usr/bin/env node
/* bitGen Studio — 3.387.0 unit tests: ☰ THE MENU DOCKER (static/menudock.js) - its ten items and how each one's "showing" is read,
 * the icon-only button, the page loading it, and the 🎙 Voice button no longer staying lit after closing (static/voicechat.js).
 * Tim (15 Dec): "put comfui, negative,models,lora, unreal view,room,calendar,gpu,docker and voice dockers in the menu docker as icon only
 * with tooltip (name of docker). highlight the button when docker is enabled turn off highlight when docker is hidden/closed." */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const M = require(path.join(ROOT, "static", "menudock.js"));

check("ten items in Tim's order: ComfyUI, Negative, Models, LoRA, Unreal View, Room, Calendar, GPU, Docker, Voice",
  M.ITEMS.map((i) => i.id).join() === "comfy,neg,models,lora,unreal,room,calendar,gpu,docker,voice", M.ITEMS.map((i) => i.id));
check("each points at the real docker: bottom dockers by id, floating ones by SecFloat id, ▣ Docker / 🎙 Voice by their own buttons",
  M.ITEMS.find((i) => i.id === "comfy").dock === "comfydock" && M.ITEMS.find((i) => i.id === "unreal").dock === "ueviewdock" && M.ITEMS.find((i) => i.id === "room").dock === "roomdock"
  && M.ITEMS.find((i) => i.id === "calendar").dock === "calendardock" && M.ITEMS.find((i) => i.id === "neg").win === "negprompt" && M.ITEMS.find((i) => i.id === "models").win === "modelmgr"
  && M.ITEMS.find((i) => i.id === "lora").win === "loratrain" && M.ITEMS.find((i) => i.id === "gpu").win === "rgen" && M.ITEMS.find((i) => i.id === "gpu").needs === "remote"
  && M.ITEMS.find((i) => i.id === "docker").btn === "tDG" && M.ITEMS.find((i) => i.id === "voice").btn === "tVoice");
check("…and those ids exist in the app (the extension dockers, the SecFloat windows, the buttons)",
  ["comfydock", "ueviewdock", "roomdock", "calendardock"].every((d) => fs.existsSync(path.join(ROOT, "ext", d, "ext.json")))
  && /id: "negprompt"/.test(rd("static", "negprompt.js")) && /id: "modelmgr"/.test(rd("static", "modelmgr.js")) && /id: "loratrain"/.test(rd("static", "loratrain.js"))
  && /id: "rgen"/.test(rd("static", "remotedock.js")) && /"tDG"/.test(rd("static", "dockgroup.js")) && /b\.id = "tVoice"/.test(rd("static", "voicechat.js")));
// stateOf on stand-in elements
const el = (cls) => ({ classList: { contains: (c) => (cls || []).includes(c) } });
const get = (map) => (id) => map[id] || null;
const I = (id) => M.ITEMS.find((i) => i.id === id);
check("stateOf: a bottom docker shows unless .dockgone", M.stateOf(I("calendar"), get({ calendardock: el([]) })) === true && M.stateOf(I("calendar"), get({ calendardock: el(["dockgone"]) })) === false);
check("…a floating one (#sf-<id>) shows unless .sf-hidden", M.stateOf(I("neg"), get({ "sf-negprompt": el(["secfloat"]) })) === true && M.stateOf(I("neg"), get({ "sf-negprompt": el(["secfloat", "sf-hidden"]) })) === false);
check("…▣ Docker / 🎙 Voice: their button is .on", M.stateOf(I("voice"), get({ tVoice: el(["on"]) })) === true && M.stateOf(I("voice"), get({ tVoice: el([]) })) === false);
check("…not in this install = null (the button is dimmed)", M.stateOf(I("room"), get({})) === null);
const h = M.itemHtml(I("lora"), true, true), h0 = M.itemHtml(I("room"), false, false);
check("the button: icon only, the docker's name as its tooltip and label, lit = .on + aria-pressed; escaped",
  /^<button type="button" class="mdbtn on" data-md="lora" title="LoRA &amp; fine-tune trainer" aria-label="LoRA &amp; fine-tune trainer" aria-pressed="true">🎓<\/button>$/.test(h), h);
check("…a docker that is not here: dimmed (disabled) and says so", /disabled/.test(h0) && /\(not in this install\)/.test(h0) && /aria-pressed="false"/.test(h0), h0);
const S = rd("static", "menudock.js"), IX = rd("static", "index.html"), V = rd("static", "voicechat.js");
check("the page loads it (after the Voice / Docker scripts); it is a SecFloat docker 'menudock' with the ☰ statusbar button, slim, shown the first time",
  /<script src="\/static\/menudock\.js"><\/script>/.test(IX) && IX.indexOf("/static/menudock.js") > IX.indexOf("/static/voicechat.js") && /SecFloat\.add\(\{ id: ID, title: "☰", w: 54/.test(S) && /minW: 50/.test(S)
  && /sb\.id = "tMenu"/.test(S) && /h3\.menudock\.seen/.test(S) && /#sf-menudock\.secfloat\.df-float\{min-width:50px\}/.test(S));
check("it watches each docker's class (MutationObserver) and checks every 1.5 s; it comes back on top after opening one (H3FloatZ.raise)",
  /new MutationObserver/.test(S) && /attributeFilter: \["class"\]/.test(S) && /setInterval\(paint, 1500\)/.test(S) && /H3FloatZ\.raise\(m\)/.test(S));
check("🎙 Voice: its statusbar button goes dark when it closes (painted before paint()'s early return - the panel is removed first)",
  /function paint\(\) \{\n    \{ const b0 = \$\("tVoice"\); if \(b0\) b0\.classList\.toggle\("on", S\.open\); \}/.test(V));
check("server.js untouched by this feature", !/menudock/.test(rd("misc", "server.js")));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
