#!/usr/bin/env node
/* bitGen Studio 3.466.0 in a REAL browser: 🌍 A STORYBOARD SCENE IS SET IN A PLACE FROM THE LIBRARY. Tim (19 Dec, the aim): "build a full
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
  const PRJ = "zz-place466", LOC = "Kevins house 466 " + process.pid;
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
  try {
    // the place, made through 🌍 Environments' routes: Kevins house (a house = its parts), the Kitchen's picture + its fridge
    const made = await api("/api/env/location", { name: LOC, kind: "house", description: "a weatherboard house in the hills" });
    const loc = made.location; locId = loc.id;
    const kit = loc.subs.find((s) => s.name === "Kitchen"), lng = loc.subs.find((s) => s.name === "Lounge");
    const fd = new FormData(); fd.append("loc", loc.id); fd.append("sub", kit.id); fd.append("desc", "the kitchen at night, the fridge door open");
    fd.append("file", new Blob([PNG], { type: "image/png" }), "kitchen.png");
    const up = await (await fetch(BASE + "/api/env/media", { method: "POST", body: fd })).json();
    check("the fixture: a library location with a kitchen picture, and a board with two scenes", !!(loc && kit && lng && up && up.media), { loc: !!loc, up });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await p.waitForFunction(() => document.querySelectorAll("#scList .sccard[data-sc]").length >= 2, null, { timeout: 20000 });
    await p.waitForFunction((id) => [...document.querySelectorAll('select[data-scplace="1"] option')].some((o) => o.value.startsWith(id + "|")), locId, { timeout: 20000 });
    const opts = await ev((id) => [...document.querySelectorAll('select[data-scplace="1"] option')].map((o) => [o.value, o.textContent]).filter(([v]) => v === "" || v.startsWith(id + "|")), locId);
    check("scene 1's card has the 🌍 dropdown: \"🌍 place…\", the house (anywhere in it), each part - the ones with no picture say so",
      opts[0][1] === "🌍 place…" && opts.some(([v, t]) => v === locId + "|" && /\(anywhere in it\)$/.test(t)) && opts.some(([v, t]) => v === locId + "|" + kit.id && t === LOC + " - Kitchen")
      && opts.some(([v, t]) => v === locId + "|" + lng.id && / - Lounge \(no picture yet\)$/.test(t)), opts);
    // pick the Kitchen, as you pick it
    await p.selectOption('select[data-scplace="1"]', locId + "|" + kit.id);
    await p.waitForFunction(() => [...document.querySelectorAll('[data-screfs="1"] img')].some((i) => /^Scene 1 picture: 🌍 /.test(i.title)), null, { timeout: 15000 }).catch(() => null);
    const card1 = await ev(() => ({ pics: [...document.querySelectorAll('[data-screfs="1"] img')].map((i) => i.title), sel: (document.querySelector('select[data-scplace="1"]') || {}).value, note: (document.getElementById("scNotes") || {}).textContent || "" }));
    check("Kitchen picked: the card shows \"🌍 Kevins house - Kitchen\" among scene 1's pictures, the dropdown keeps it, the note says it rides the scene",
      card1.pics.some((t) => t === `Scene 1 picture: 🌍 ${LOC} - Kitchen`.slice(0, 16 + 60)) && card1.sel === locId + "|" + kit.id && /scene 1 is set in .* - Kitchen - its picture rides this scene/.test(card1.note), card1);
    const s1 = (((await api("/api/scenes")).list || []).find((x) => x.n === 1)) || {};
    check("…saved on the board: scene 1's place + its picture", s1.place && s1.place.sub === kit.id && (s1.refs || []).length === 1 && s1.refs[0].file === s1.place.file, { place: s1.place, refs: s1.refs });
    // the Lounge (no picture yet) on scene 2
    await p.selectOption('select[data-scplace="2"]', locId + "|" + lng.id);
    await p.waitForFunction(() => /Lounge has no picture yet/.test((document.getElementById("scNotes") || {}).textContent || ""), null, { timeout: 15000 }).catch(() => null);
    const n2 = await ev(() => ({ note: (document.getElementById("scNotes") || {}).textContent || "", pics: document.querySelectorAll('[data-screfs="2"] img').length, sel: (document.querySelector('select[data-scplace="2"]') || {}).value }));
    check("the Lounge on scene 2 (no picture yet): the place is set, the note says to add a picture in 🌍 Environments", /Lounge has no picture yet \(add one in 🌍 Environments/.test(n2.note) && n2.pics === 0 && n2.sel === locId + "|" + lng.id, n2);
    // scene 1 back to no place
    await p.selectOption('select[data-scplace="1"]', "");
    await p.waitForFunction(() => document.querySelectorAll('[data-screfs="1"] img').length === 0, null, { timeout: 15000 }).catch(() => null);
    const s1b = (((await api("/api/scenes")).list || []).find((x) => x.n === 1)) || {};
    check("scene 1 back to \"🌍 place…\": its place and its place picture go", !s1b.place && !(s1b.refs || []).length && (await ev(() => document.querySelectorAll('[data-screfs="1"] img').length)) === 0, s1b);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally {
    await b.close();
    if (locId) try { await api("/api/env/do", { do: "remove-location", id: locId }); } catch { /* fine */ }
    await new Promise((r) => setTimeout(r, 800));
    try { await api("/api/projects/load", { name: "default" }); } catch { /* fine */ }
    try { fs.rmSync(path.join(ROOT, "projects", PRJ), { recursive: true, force: true }); } catch { /* fine */ }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
