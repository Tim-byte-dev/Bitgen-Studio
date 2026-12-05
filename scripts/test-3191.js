// 3.191.0 🧪 the testers' checklist: lib/testerChecks (list / mark / logText on a scratch folder), misc/test-items.json
// (every release up to this version has items), the route, static/testerbar.js's wiring. Pure - no server.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };
const TC = require("../lib/testerChecks");

const base = fs.mkdtempSync(path.join(os.tmpdir(), "t3191-"));
fs.mkdirSync(path.join(base, "misc"));
fs.writeFileSync(path.join(base, "misc", "test-items.json"), JSON.stringify({ versions: {
  "3.2.0": [{ id: "a", text: "A works", where: "here" }, { id: "b", text: "B works" }],
  "3.10.0": [{ id: "c", text: "C works" }], "9.0.0": [{ id: "z", text: "later" }], "bad": [{ id: "x", text: "x" }] } }));
const o = { base };
let L = TC.list("3.10.0", o);
t(L.items.map((i) => i.version + i.id).join() === "3.10.0c,3.2.0a,3.2.0b" && L.open === 3, "up to this version, newest first, all open " + JSON.stringify(L.items.map((i) => i.version + i.id)));
t(TC.cmp("3.10.0", "3.9.9") === 1 && TC.cmp("3.2.0", "3.2.0") === 0, "versions compared by number");
let r = TC.mark({ version: "3.2.0", id: "a", state: "works" }, o);
t(r.ok && r.item.state === "works", "✓ saved");
r = TC.mark({ version: "3.2.0", id: "b", state: "broken", note: " " }, o);
t(r.error && /say what is wrong/.test(r.error), "✗ needs words");
r = TC.mark({ version: "3.2.0", id: "b", state: "broken", note: "the  button\ndoes nothing" }, o);
t(r.ok && r.item.note === "the button does nothing", "✗ saved with the problem");
t(TC.mark({ version: "3.2.0", id: "nope", state: "works" }, o).error && TC.mark({ version: "3.2.0", id: "a", state: "maybe" }, o).error, "unknown item / state refused");
L = TC.list("3.10.0", o);
t(L.open === 1 && L.works === 1 && L.broken === 1 && L.items.find((i) => i.id === "c").state === "open", "the unanswered one stays open");
const log = fs.readFileSync(path.join(base, "logs", "tester-log.txt"), "utf8");
t(/\| 3\.2\.0 \| a \| ✓ WORKS \| A works/.test(log) && /\| 3\.2\.0 \| b \| ✗ BROKEN \| B works \| problem: the button does nothing/.test(log), "the log: working + broken lines");
TC.mark({ version: "3.2.0", id: "a", state: "open" }, o);
L = TC.list("3.10.0", o);
t(L.items.find((i) => i.id === "a").state === "open" && /↺ OPEN again/.test(fs.readFileSync(path.join(base, "logs", "tester-log.txt"), "utf8")), "↺ opens it again (logged)");
const lt = TC.logText("3.10.0", o);
t(/2 open/.test(lt) && /✗ 3\.2\.0 b: B works - problem: the button does nothing/.test(lt) && /· 3\.10\.0 c: C works \(open\)/.test(lt) && /Answers, in order:/.test(lt), "the log text: a summary on top, then the answers");
fs.rmSync(base, { recursive: true, force: true });

// the shipped list
const ver = require("../package.json").version;
const cat = TC.catalog();
t(Object.keys(cat).length >= 5 && Object.values(cat).every((a) => a.length > 0), "misc/test-items.json: every listed release has items");
t(cat["3.191.0"] && cat["3.190.0"] && cat["3.189.0"], "the newest releases are listed");
const all = Object.entries(cat).flatMap(([v, a]) => a.map((i) => v + "#" + i.id));
t(new Set(all).size === all.length, "item ids unique per release");
t(TC.list(ver).items.length > 0, "this version has a checklist");

// the wiring
const IX = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
t(/require\("\.\/testerChecks"\)\.mount\(app\)/.test(IX) && !/testerChecks/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")), "mounted from routes/index.js, not server.js");
const TB = fs.readFileSync(path.join(ROOT, "static", "testerbar.js"), "utf8");
t(/\/api\/tester\/items/.test(TB) && /\/api\/tester\/mark/.test(TB) && /Save ✗/.test(TB) && /\/api\/tester\/log\?download=1/.test(TB) && /" open"/.test(TB), "the tester box: the list, ✗'s flyout, the log, the open count");
t(/^\/logs\/$/m.test(fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8")), "logs/ is not committed");

console.log(`test-3191: ${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
