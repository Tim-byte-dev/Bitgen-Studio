#!/usr/bin/env node
/* bitGen Studio 3.336.0 against the RUNNING app (+ a real browser): ⤓ IMPORT a character zip from the original bitGen. The
 * character bar's ⤓ IMPORT and its .zip picker; a zip made here (the old bitGen's layout - character.chr, bio.gen, .info files,
 * history/, knowledge/) picked through the real file input -> the character's card in the list, its persona / backstory /
 * appearance in the edit dialog, the note saying what came in, the busy pill; the same zip again -> "already a character" asks,
 * Cancel keeps it, OK replaces it (persona updated); a zip that is not a character -> said so. Cleans up after itself.
 * No Playwright = SKIP. Tim (verbatim): "add import option for the existing character zips". */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const Z = require("../lib/zipWrite");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const NAME = "Quill Importtest";
const chrOf = (persona) => ({ chr: 1, exportedBy: "Tester", folder: "quill", firstName: "Quill", lastName: "Importtest", persona, greeting: "Hi.", appearance: "Tall, grey coat, round glasses." });
const zipOf = (persona) => Z.zip(Object.entries({ "quill/character.chr": JSON.stringify(chrOf(persona)), "quill/bio.gen": "Quill grew up by a canal and mends clocks.", "quill/instructions.gen": "You are Quill.",
  "quill/interests.info": "clocks | the canal | 2026-07-27\n", "quill/history/index": "day | 2026-07-27 | 2026-07-27.hist\n", "quill/history/2026-07-27.hist": "[1 pm] You: hi\n[1 pm] Quill: Hello.\n",
  "quill/knowledge/quill.kind": "a1\tok\tclocks\tclock\n" }).map(([name, d]) => ({ name, data: Buffer.from(d), deflate: true })));
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  const del = () => ev((n) => fetch("/api/characters/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}), NAME);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharImport && window.bgCharacters && document.getElementById("chImport"), null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await del();
    await ev(() => { const d = document.getElementById("videodock"); if (d && d.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("videodock", "tVD"); });
    const btn = await ev(() => { const x = document.getElementById("chImport"), i = document.getElementById("chImportFile"); return { text: x.textContent.trim(), accept: i.accept, multiple: i.multiple, hidden: i.style.display === "none" }; });
    check("the character bar: ⤓ IMPORT and its hidden .zip picker (several at once)", /IMPORT/.test(btn.text) && /\.zip/.test(btn.accept) && btn.multiple && btn.hidden, btn);
    // the busy pill: every import runs as an H3Busy task (the pill itself shows once a task is slower than its short delay)
    await ev(() => { window.__tasks = []; const t = H3Busy.task; H3Busy.task = (w, f) => { window.__tasks.push(w); return t(w, f); }; });
    const clear = () => ev(() => { document.getElementById("chImportFile").value = ""; });   // as the ⤓ button does before its picker
    const note = (src) => p.waitForFunction((src) => { const d = document.getElementById("notedlg"); return d && d.open && new RegExp(src).test(document.getElementById("note_body").textContent); }, src, { timeout: 15000 })
      .then(() => ev(() => document.getElementById("note_body").textContent));
    await p.setInputFiles("#chImportFile", { name: "quill.zip", mimeType: "application/zip", buffer: zipOf("Quill is patient and exact.") });
    await p.waitForFunction((n) => !!document.querySelector('#chList .chcard[data-name="' + n + '"]'), NAME, { timeout: 15000 });
    const said = await note("imported");
    await ev(() => document.getElementById("note_ok").click());
    const prof = await ev(async (n) => (await (await fetch("/api/characters")).json()).characters.find((c) => c.name === n), NAME);
    check("picked through the real file input: the character's card in the cast list, and a note says what came in", !!prof && /⤓ imported Quill Importtest - 7 files/.test(said), { prof: !!prof, said });
    check("…persona, backstory (bio.gen) and appearance filled; where it came from kept (bitgen)", prof && prof.persona === "Quill is patient and exact." && /mends clocks/.test(prof.backstory) && /round glasses/.test(prof.notes) && prof.bitgen && prof.bitgen.from === "quill" && prof.bitgen.history === 1, prof);
    const tasks = await ev(() => window.__tasks);
    check("…it ran as a busy-pill task (⤓ Importing quill.zip)", tasks.includes("⤓ Importing quill.zip"), tasks);
    const none = await ev(async () => (await H3CharImport.importFiles([new File([new Uint8Array([0])], "x.txt")])).length);
    await note("pick \\.zip"); await ev(() => document.getElementById("note_ok").click());
    check("a file that is not a .zip is not sent (and it says so)", none === 0);
    // the same name again: asked; Cancel keeps it
    await clear();
    await p.setInputFiles("#chImportFile", { name: "quill.zip", mimeType: "application/zip", buffer: zipOf("Quill, the second version.") });
    const ask = await note("already a character");
    check("the same name again: asked first (already a character - Replace?)", /pictures, voices and clothing stay/.test(ask), ask);
    await ev(() => document.getElementById("note_cancel").click());
    const kept = await note("not imported"); await ev(() => document.getElementById("note_ok").click());
    let pr = await ev(async (n) => (await (await fetch("/api/characters")).json()).characters.find((c) => c.name === n), NAME);
    check("…Cancel = the one already there kept (said so)", pr.persona === "Quill is patient and exact." && /kept the one already there/.test(kept), { persona: pr.persona, kept });
    await clear();
    await p.setInputFiles("#chImportFile", { name: "quill.zip", mimeType: "application/zip", buffer: zipOf("Quill, the second version.") });
    await note("already a character"); await ev(() => document.getElementById("note_ok").click());
    const upd = await note("updated"); await ev(() => document.getElementById("note_ok").click());
    pr = await ev(async (n) => (await (await fetch("/api/characters")).json()).characters.find((c) => c.name === n), NAME);
    check("…OK = replaced (the persona updated, the same character, the note says updated)", pr.persona === "Quill, the second version." && pr.id === prof.id && /Quill Importtest \(updated\)/.test(upd), { pr, upd });
    const bad = await ev(async () => { const fd = new FormData(); fd.append("zip", new Blob([new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])]), "empty.zip"); const r = await fetch("/api/characters/import", { method: "POST", body: fd }); return { s: r.status, j: await r.json() }; });
    check("a zip that is not a character: refused with the reason (400)", bad.s === 400 && /not a bitGen character zip/.test(bad.j.error), bad);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
  try { await del(); } catch (e) { /* fine */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
