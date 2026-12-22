#!/usr/bin/env node
/* bitGen Studio 3.501.0 in a REAL browser: ✍ THE WRITER'S PLACE ON A SCENE CARD. Tim (22 Dec): the movies idea - "the writer picking each
 * scene's place itself". A library location (made through 🌍 Environments' routes) and a throwaway board; the writer's save (lib/scenePlace.js
 * savePlaced - its shot named "Kevins house - Kitchen") sets scene 1 there: the card's 🌍 dropdown shows "✍ … (the writer's)" and the
 * kitchen picture; Tim picks the Lounge with the mouse - it is his now (no ✍), and the writer's next save does not move it back.
 * Adapted from test-place466-ui (3.466.0 in a REAL browser: 🌍 A STORYBOARD SCENE IS SET IN A PLACE FROM THE LIBRARY. Tim (19 Dec, the aim): "build a full
 * movie with a self writing story with a little guidance" - picked: StoryBoard scenes pick a 🌍 library location / part; the screenplay
 * writer is told the parts and what is in them.
 *   A library location (Kevins house, its Kitchen with a picture and a fridge) made through 🌍 Environments' own routes; a board with two
 *   scenes. On scene 1's card, the 🌍 dropdown: Kevins house - Kitchen -> the card shows "🌍 Kevins house - Kitchen" among its pictures and
 *   the note says so; the Lounge (no picture yet) on scene 2; scene 1 back to "🌍 place…" -> its place picture goes. Against the running
 *   app (H3_URL). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const BASE = URL_.replace(/\/$/, "");
const ROOT = path.join(__dirname, "..");
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a3c10000000049454e44ae426082", "hex");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, b) => { const r = await fetch(BASE + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : undefined); return r.json(); };

(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const PRJ = "zz-movies501", LOC = "Kevins house 501 " + process.pid;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pl466-")), pic = path.join(tmp, "kitchen.png"); fs.writeFileSync(pic, PNG);
  let locId = "";
  await api("/api/projects/new", { name: PRJ }); await api("/api/projects/load", { name: PRJ });
  await api("/api/scenes/add", { text: "Kevin opens the fridge at night" });
  await api("/api/scenes/add", { text: "Kevin sits down on the lounge" });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  await p.addInitScript(() => { try { localStorage.setItem("sb.view", "list"); } catch (e) { /* fine */ } });   // the List view's cards
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const SP = require(path.join(ROOT, "lib", "scenePlace.js")), S = require(path.join(ROOT, "lib", "scenes.js"));
  const writerSays = (n, said) => { const st = S.load(PRJ); const r = S.at(st, n); r.place_said = said; return SP.savePlaced(st, PRJ); };
  try {
    const made = await api("/api/env/location", { name: LOC, kind: "house", description: "a weatherboard house in the hills" });
    const loc = made.location; locId = loc.id;
    const kit = loc.subs.find((s) => s.name === "Kitchen"), lng = loc.subs.find((s) => s.name === "Lounge");
    const fd = new FormData(); fd.append("loc", loc.id); fd.append("sub", kit.id); fd.append("desc", "the kitchen at night");
    fd.append("file", new Blob([PNG], { type: "image/png" }), "kitchen.png");
    await (await fetch(BASE + "/api/env/media", { method: "POST", body: fd })).json();
    const w = writerSays(1, LOC + " - Kitchen");
    check("the writer's save: scene 1 set in the kitchen by the writer (said)", (w.place_notes || []).some((t) => /scene 1 is set in .* - Kitchen.*the writer's choice/.test(t)), w.place_notes);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await p.waitForFunction(() => document.querySelectorAll("#scList .sccard[data-sc]").length >= 2, null, { timeout: 20000 });
    await p.waitForFunction((id) => [...document.querySelectorAll('select[data-scplace="1"] option')].some((o) => o.value.startsWith(id + "|")), locId, { timeout: 20000 });
    const c1 = await ev(() => { const s = document.querySelector('select[data-scplace="1"]'); return { text: s.options[s.selectedIndex].textContent, pics: [...document.querySelectorAll('[data-screfs="1"] img')].map((i) => i.title) }; });
    check("scene 1's card: the 🌍 dropdown says \"✍ … - Kitchen (the writer's)\"; the kitchen picture among its pictures", /^✍ .* - Kitchen \(the writer's\)$/.test(c1.text) && c1.pics.some((t) => /🌍 /.test(t)), c1);
    await p.selectOption('select[data-scplace="1"]', locId + "|" + lng.id);
    await p.waitForFunction(() => { const s = document.querySelector('select[data-scplace="1"]'); return s && / - Lounge/.test(s.options[s.selectedIndex].textContent); }, null, { timeout: 15000 }).catch(() => null);
    const c2 = await ev(() => { const s = document.querySelector('select[data-scplace="1"]'); return s.options[s.selectedIndex].textContent; });
    const s1 = (((await api("/api/scenes")).list || []).find((x) => x.n === 1)) || {};
    check("you pick the Lounge: it is yours (no ✍; saved without the writer's mark)", !/✍/.test(c2) && / - Lounge/.test(c2) && s1.place && s1.place.sub === lng.id && !s1.place.by, { c2, place: s1.place });
    writerSays(1, LOC + " - Kitchen");
    const s1b = (((await api("/api/scenes")).list || []).find((x) => x.n === 1)) || {};
    check("…the writer's next save names the kitchen again - your Lounge stays", s1b.place && s1b.place.sub === lng.id && !s1b.place.by, s1b.place);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    await b.close();
    if (locId) try { await api("/api/env/do", { do: "remove-location", id: locId }); } catch { /* fine */ }
    try { await api("/api/projects/load", { name: "default" }); } catch { /* fine */ }
    try { fs.rmSync(path.join(ROOT, "projects", PRJ), { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
