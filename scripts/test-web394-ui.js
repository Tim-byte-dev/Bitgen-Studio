#!/usr/bin/env node
/* bitGen Studio 3.394.0 against the RUNNING app (+ a real browser): 🌐 "CAN SEARCH THE WEB" IN THE CHARACTER EDITOR. Tim (15 Dec, verbatim):
 * "can you add a checkbox into the character editor to allow a character to access the internet then use the default". Two characters of the
 * test's own: an assistant (opens TICKED - Sam's default) and an ordinary one (opens unticked). Clicked: tick the ordinary one ▸ Save ->
 * profile web true; untick the assistant ▸ Save -> web false; ＋ new opens unticked. Both removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const SAM = "UI394 Sam", JO = "UI394 Jo";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js"));
  Ch.writeProfile(Object.assign(Ch.blank(SAM), { name: SAM, type: "person", assistant: true, persona: "an assistant" }));
  Ch.writeProfile(Object.assign(Ch.blank(JO), { name: JO, type: "person", persona: "a pirate" }));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const open = async (n) => {
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((x) => !!document.querySelector(`#chList .chcard[data-name="${x}"]`), n, { timeout: 8000 });
    await ev((x) => document.querySelector(`#chList .chcard[data-name="${x}"]`).click(), n);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    await p.waitForTimeout(300);
  };
  const save = async () => { await p.click("#chSave"); await p.waitForFunction(() => !document.getElementById("chDlg").open, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await open(JO);
    const r0 = await ev(() => { const c = document.getElementById("chWeb"), row = document.getElementById("chWebRow"); return { checked: c.checked, visible: !!(row.offsetWidth && row.offsetHeight), text: row.textContent.trim(), tab: !!row.closest("#chTabProfile") }; });
    check("the editor's Profile tab shows \"🌐 Can search the web (Settings ▸ General ▸ 🌐 Web search)\" - unticked for an ordinary character", !r0.checked && r0.visible && r0.tab && /Can search the web \(Settings ▸ General ▸ 🌐 Web search\)/.test(r0.text), r0);
    await p.check("#chWeb"); await save();
    check("tick ▸ Save: the character's profile has web: true", Ch.readProfile(JO).web === true && Ch.readProfile(JO).persona === "a pirate", Ch.readProfile(JO));
    await open(JO);
    check("…opened again: ticked", await ev(() => document.getElementById("chWeb").checked));
    await ev(() => document.getElementById("chDlg").close());
    await open(SAM);
    check("an assistant (like Sam) opens ticked - the web is on for her by default", await ev(() => document.getElementById("chWeb").checked));
    await p.uncheck("#chWeb"); await save();
    check("untick ▸ Save: web: false - she stops searching", Ch.readProfile(SAM).web === false && Ch.readProfile(SAM).assistant === true, Ch.readProfile(SAM));
    await ev(() => { const b2 = document.getElementById("chNew") || document.querySelector("[data-chnew], #chAdd"); if (b2) b2.click(); });
    await p.waitForTimeout(400);
    const nw = await ev(() => document.getElementById("chDlg").open ? document.getElementById("chWeb").checked : null);
    check("＋ a new character starts unticked", nw === false, nw);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev(() => { try { document.getElementById("chDlg").close(); } catch (e) { /* */ } }); } catch (e) { /* the page went */ }
  for (const n of [SAM, JO]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
