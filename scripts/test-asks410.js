#!/usr/bin/env node
/* bitGen Studio — 3.410.0: NO NATIVE prompt() / confirm() in the page or a docker (Tim's standing rule).
 * window.prompt() does nothing in the desktop app (Electron - 2.87.0); a native confirm() leaves the window without the keyboard
 * (2.91.1). Every docker asks through static/asks.js (H3Ask.ok / H3Ask.text -> index.html's appConfirm / askText). The only native
 * calls left are FALLBACKS that run when the in-page dialog is not there (listed below). Plus asks.js itself. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// fallbacks: a FileDialog / askText / appConfirm is tried first, the native one only when the page has none
const ALLOWED = [
  ["static/floatpanels.js", /return Promise\.resolve\(root\.prompt\(label, value\)\);/],
  ["static/loratrain.js", /Promise\.resolve\(window\.prompt\(/],
  ["static/refmodmgr.js", /Promise\.resolve\(root\.prompt\(/],
  ["static/mmpaths.js", /var t = root\.prompt\(title, start \|\| ""\);/],
  ["static/modelmgr.js", /var t = window\.prompt\(title, start\);/],
  ["static/recyclebin.js", /return Promise\.resolve\(window\.confirm\(msg\)\);/],
  ["ext/pushpulldock/ppdazimport.js", /const t = root\.prompt \? root\.prompt\(title, start \|\| ""\) : "";/],
  ["static/dockgroup.js", /Promise\.resolve\(root\.confirm\(t\)\)/],
  ["static/dockreset.js", /Promise\.resolve\(root\.confirm\(/],
  ["static/loratrain.js", /Promise\.resolve\(confirm\(/],
  ["static/comfyupdate.js", /Promise\.resolve\(window\.confirm\(ask\)\)/],
  ["static/quickchat.js", /root\.prompt \? root\.prompt\(q, /],
];
const files = fs.readdirSync(path.join(ROOT, "static")).filter((f) => /\.js$/.test(f)).map((f) => "static/" + f)
  .concat(fs.readdirSync(path.join(ROOT, "ext")).flatMap((d) => { try { return fs.readdirSync(path.join(ROOT, "ext", d)).filter((f) => /\.js$/.test(f)).map((f) => "ext/" + d + "/" + f); } catch { return []; } }));
const CALL = /(?:\b(?:window|root|win|self|w|W)\.|(?<![\w$.]))(prompt|confirm)\(/g;   // 3.414.0: + w. / W. (a document's defaultView)
const bad = [];
for (const f of files) {
  if (f === "static/asks.js") continue;
  const lines = rd(f).split("\n");
  lines.forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
    const code = l.replace(/\/\/.*$/, "");
    let m; CALL.lastIndex = 0;
    while ((m = CALL.exec(code))) {
      const before = code.slice(0, m.index);
      if (/function\s+$/.test(before) || /\b(?:async\s+)?function\s+\w*\s*$/.test(before)) continue;                   // a local function named so
      if (/(?:const|let|var)\s+\w+\s*=\s*$/.test(before)) continue;
      if (ALLOWED.some(([af, re]) => af === f && re.test(l))) continue;
      if (/appConfirm|askText|H3Panels\.ask|FileDialog/.test(l.slice(0, m.index + 1))) continue;   // the in-page one first, the native only when the page has none
      // a module's own helper called prompt / confirm (pcaifinish prompt(how, note), mannequinlife prompt(sex, view), selftest confirm(r, ok))
      if (/function (prompt|confirm)\(/.test(rd(f)) && !/(window|root|win)\./.test(m[0])) continue;
      bad.push(f + ":" + (i + 1) + "  " + t.slice(0, 120));
    }
  });
}
check("no native prompt() / confirm() left in static/ or a docker - each asks through H3Ask (fallbacks excepted)", bad.length === 0, bad);
const IX = rd("static/index.html");
const at = IX.indexOf('<script src="/static/asks.js"></script>');
check("index.html loads static/asks.js early (right after the settings are kept, before the rest of the page)", at > 0 && at < IX.indexOf('<script src="/static/themes.js"></script>'));
check("appConfirm / askText are the in-page dialogs H3Ask reaches", /function appConfirm\(msg, title\) \{ return noteDlg\(msg, title \|\| "Are you sure\?", true\); \}/.test(IX) && /function askText\(title, label, value = "", choices = null\)/.test(IX));

// asks.js itself (a fake window)
const g = {};
new Function("window", "globalThis", rd("static/asks.js"))(g, g);
(async () => {
  check("H3Ask with no dialog at all answers the safe way: ok = false, text = null", (await g.H3Ask.ok("x")) === false && (await g.H3Ask.text("t", "l")) === null);
  const seen = [];
  g.appConfirm = (m, t) => { seen.push(["c", m, t]); return Promise.resolve(true); };
  g.askText = (t, l, v) => { seen.push(["t", t, l, v]); return Promise.resolve("typed"); };
  const a = await g.H3Ask.ok("Delete it?", "Delete"), b = await g.H3Ask.ok("Sure?"), c = await g.H3Ask.text("📏 Guideline", "at (px)", 12);
  check("H3Ask.ok -> appConfirm(text, title) (title 'Are you sure?' when none); H3Ask.text -> askText(title, label, value as text)",
    a === true && b === true && c === "typed" && JSON.stringify(seen) === JSON.stringify([["c", "Delete it?", "Delete"], ["c", "Sure?", "Are you sure?"], ["t", "📏 Guideline", "at (px)", "12"]]), seen);
  // the converted places still say the same thing
  const want = [["ext/timelinedock/colourpanel.js", "Auto colour every clip"], ["ext/timelinedock/captions.js", "Remove every caption?"], ["ext/timelinedock/tlgrid.js", "type x to remove it"],
    ["ext/webdock/webdock.js", "has changes that are not saved - leave them?"], ["static/updater.js", "from GitHub?"], ["static/phonedock.js", "Name this phone"],
    ["ext/imageeditdock/pcpuzzle.js", "Name this puzzle preset"], ["ext/codedock/codedock.js", "/ = straight in it"], ["static/addons.js", "Download for "]];
  check("the converted places ask through H3Ask with their own words", want.every(([f, w]) => rd(f).includes(w) && /H3Ask\.(ok|text)\(/.test(rd(f))), want.filter(([f, w]) => !rd(f).includes(w) || !/H3Ask/.test(rd(f))));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
