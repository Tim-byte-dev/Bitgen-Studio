#!/usr/bin/env node
/* bitGen Studio 3.247.0 - your settings, theme and layout kept in settings\kept (lib/settingsKeep.js, routes/settingsKeep.js,
 * static/settingskeep.js): save / status / boot (a cleared storage gets it back) / freeze on 🧯 Reset / arm (the files and the storage
 * back, once) / keep the fresh layout, in a scratch install folder; the page script's signature; the wiring. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const K = require("../lib/settingsKeep"), P = require("../static/settingskeep.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const base = fs.mkdtempSync(path.join(os.tmpdir(), "kept-"));
try {
  fs.writeFileSync(path.join(base, "package.json"), JSON.stringify({ version: "9.9.9" }));
  fs.writeFileSync(path.join(base, "docker_status.json"), '{"docks":{"a":1}}'); fs.writeFileSync(path.join(base, "basic.cfg"), '{"x":1}');
  check("nothing kept yet: status empty, boot gives no storage, arm refused", !K.status(base).saved && !K.boot(base, false).storage && (() => { try { K.arm(base); return false; } catch (e) { return e.status === 404; } })());
  const r = K.save(base, { "h3.theme": "dark", "kx.fg": "\"#ff0000\"", big: "x".repeat(3 * 1024 * 1024) });
  const kept = JSON.parse(fs.readFileSync(path.join(base, "settings", "kept", "browser-storage.json"), "utf8"));
  check("save: the storage kept (a value over 2 MB left out), the layout files copied, when + the version", r.keys === 2 && kept["h3.theme"] === "dark" && !kept.big && r.files.join() === "docker_status.json,basic.cfg" && K.status(base).version === "9.9.9" && !!K.status(base).saved, r);
  check("an empty storage never replaces a kept one", K.save(base, {}).skipped === "empty" && K.status(base).keys === 2);
  check("boot with the mark (have) = no storage sent; without it (cleared) = the kept storage", !K.boot(base, true).storage && K.boot(base, false).storage["h3.theme"] === "dark");
  // 🧯 Reset: frozen
  fs.writeFileSync(path.join(base, "docker_status.json"), '{"docks":{}}');
  K.freeze(base);
  check("after a reset the kept copy is FROZEN: saves refused, boot sends nothing", K.save(base, { "h3.theme": "light" }).frozen === true && !K.boot(base, false).storage && JSON.parse(fs.readFileSync(path.join(base, "settings", "kept", "browser-storage.json"), "utf8"))["h3.theme"] === "dark");
  K.arm(base);
  const b = K.boot(base, false);
  check("↺ Load my last settings (armed): the next start puts the layout files back, hands over the storage, unfreezes - once", b.restore === true && b.storage["h3.theme"] === "dark" && fs.readFileSync(path.join(base, "docker_status.json"), "utf8") === '{"docks":{"a":1}}' && !K.status(base).frozen && !K.status(base).armed && !K.boot(base, true).restore, b);
  K.freeze(base); K.keepFresh(base);
  check("✓ Keep the fresh layout: unfrozen - the next save replaces the kept one", !K.status(base).frozen && K.save(base, { "h3.theme": "light" }).keys === 1 && JSON.parse(fs.readFileSync(path.join(base, "settings", "kept", "browser-storage.json"), "utf8"))["h3.theme"] === "light");
  check("clean: junk in -> strings only, keys cut at 300", K.clean(null).keys === 0 && K.clean({ a: 1, b: null })["storage"].a === "1" && K.clean({ a: 1, b: null }).storage.b === "" && Object.keys(K.clean({ ["k".repeat(400)]: "v" }).storage)[0].length === 300);
} finally { fs.rmSync(base, { recursive: true, force: true }); }
check("page: sig changes when a value changes, ignores its own mark", P.sig({ a: "1" }) !== P.sig({ a: "2" }) && P.sig({ a: "1" }) === P.sig({ a: "1", "h3.kept": "123" }) && P.sig({}) === "0:0");
const IX = read("static", "index.html"), RI = read("routes", "index.js"), RR = read("routes", "layoutRescue.js"), SL = read("static", "safelayout.js"), GI = read(".gitignore");
check("wiring: settingskeep.js right after safelayout.js in the head; the route mounted before the json parser (routes/index.js, not server.js); a reset freezes; safelayout tells wasReset; settings\\ never in the repo",
  IX.indexOf('<script src="/static/settingskeep.js">') > IX.indexOf('<script src="/static/safelayout.js">') && IX.indexOf('<script src="/static/settingskeep.js">') < IX.indexOf('<script src="/static/themes.js">')
  && RI.indexOf('require("./settingsKeep").mount(app)') > 0 && RI.indexOf('require("./settingsKeep").mount(app)') < RI.indexOf("app.use(express.json());") && !/settingsKeep/.test(read("misc", "server.js"))
  && /settingsKeep"\)\.freeze\(core\.BASE\)/.test(RR) && /wasReset: was \|\| ""/.test(SL) && /^\/settings\/$/m.test(GI));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
