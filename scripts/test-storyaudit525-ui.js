#!/usr/bin/env node
/* bitGen Studio 3.525.0 in a REAL browser - THE STORYBOARD'S AUDIT (Tim: "please audit the story board"): words typed on a card and not saved yet
 * stay; the ticks follow their scenes; the pictures follow their scenes; a new take takes the old one's place on the Timeline; the writer's
 * progress, ⏹ and carrying on; Load / Save movie ask; the ⚙ for Ref scenes. The language model is stood in for at /api/screenplay (its server side:
 * test-storyaudit525-live.js). Against the running app (H3_URL). */
"use strict";
const fs = require("fs"), path = require("path"), { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, ""), ROOT = path.join(__dirname, ".."), P = "zz-story525", PD = path.join(ROOT, "projects", P);
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const api = async (u, b) => (await fetch(BASE + u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : undefined)).json();
const S = require(path.join(ROOT, "lib", "scenes.js")), SB = require(path.join(ROOT, "lib", "storyboard.js"));
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  fs.rmSync(PD, { recursive: true, force: true }); await api("/api/projects/new", { name: P }); await api("/api/projects/load", { name: P });
  for (const t of ["Mara walks in.", "Mara sits down.", "Mara reads a letter.", "Mara leaves."]) await api("/api/scenes/add", { text: t, raw: true });
  fs.mkdirSync(path.join(PD, "video"), { recursive: true });
  const film = (f, c, s) => ff("-f", "lavfi", "-i", `color=c=${c}:s=160x96:r=24:d=${s}`, "-f", "lavfi", "-i", `sine=duration=${s}`, "-shortest", path.join(PD, "video", f));
  film("scene1.mp4", "red", 2); film("scene2.mp4", "green", 2); film("scene_2_2.mp4", "blue", 3);
  const png = path.join(PD, "a.png"); ff("-f", "lavfi", "-i", "color=c=blue:s=64x36", "-frames:v", "1", png);
  { const st = S.load(P); SB.setFromFile(P, S.at(st, 3), png, "the letter", ""); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1200 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("sb.view", "list"); } catch (e) { /* fine */ } });
  const ev = (f, a) => p.evaluate(f, a), box = (n) => `#scList textarea[data-scedit="${n}"]`, sel = (n) => `#scList input[data-scsel="${n}"]`, wait = (f, a) => p.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false);
  const board = async () => (await api("/api/scenes")).list || [], yes = async (y) => { await p.waitForFunction(() => [...document.querySelectorAll("dialog[open]")].length > 0, null, { timeout: 8000 }); const t = await ev(() => document.querySelector("dialog[open]").textContent); await ev((ok) => { const B = [...document.querySelectorAll("dialog[open] button")].filter((x) => x.offsetParent); (ok ? B.find((x) => /^(ok|yes)/i.test(x.textContent.trim())) : B.find((x) => /cancel|no/i.test(x.textContent))).click(); }, y); return t; };
  try {
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.bgScenes && window.tlPlaceScene, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await wait(() => document.querySelectorAll("#scList .sccard[data-sc]").length === 4); await p.waitForTimeout(1500);

    // words not saved yet
    await p.click(box(1)); await p.fill(box(1), "Mara walks in, laughing."); await p.click(box(3)); await ev(() => { document.activeElement.blur(); return window.bgScenes.refresh(); }); await p.waitForTimeout(400);
    const a1 = await ev(() => [document.querySelector('textarea[data-scedit="1"]').value, !!document.querySelector('[data-scunsaved="1"]')]);
    check("words typed on a card and not saved stay when the board is painted again (they were gone), and the card says so", a1[0] === "Mara walks in, laughing." && a1[1], a1);
    await p.click('[data-scundraft="1"]'); await p.waitForTimeout(200); check("↺ puts the saved text back", await ev(() => document.querySelector('textarea[data-scedit="1"]').value) === "Mara walks in.");
    await p.fill(box(1), "Mara runs in."); await p.click('[data-scsave="1"]'); await wait(() => !document.querySelector('[data-scunsaved="1"]')); check("💾 saves it", /Mara runs in\./.test((await board())[0].prompt.join()) );

    // ticks and pictures follow their scenes
    await p.check(sel(3)); await wait(() => { const i = document.querySelector('[data-sbthumb="3"] img'); return !!i; });
    await p.click('[data-scins="1"]'); await wait(() => document.querySelectorAll("#scList .sccard[data-sc]").length === 5); await p.waitForTimeout(500);
    const t1 = await ev(() => [...document.querySelectorAll("#scList input[data-scsel]")].filter((x) => x.checked).map((x) => +x.dataset.scsel)), pics = await ev(() => [...document.querySelectorAll("[data-sbthumb]")].filter((x) => x.querySelector("img")).map((x) => +x.dataset.sbthumb));
    check("a scene put in before a ticked one: the tick stays on ITS scene (🗑 took the one beside it)", JSON.stringify(t1) === "[4]", t1);
    check("…and the storyboard picture stays on its scene", JSON.stringify(pics) === "[4]", pics);
    await p.click("#scDelSel"); await yes(true); await wait(() => document.querySelectorAll("#scList .sccard[data-sc]").length === 4); const L = await board();
    check("🗑 takes the scene that was ticked", !L.some((r) => /letter/.test(r.prompt.join())) && L.some((r) => /leaves/.test(r.prompt.join())), L.map((r) => r.prompt.join()));

    // a new take on the Timeline
    const put = async (n, out, takes) => { const st = S.load(P), r = S.at(st, n); Object.assign(r, { output: out, status: "rendered", takes, tl_pending: true, tl_start: (n - 1) * 2, tl_dur: out === "scene_2_2.mp4" ? 3 : 2, tl_from: "sequence" }); S.save(st, P); await ev(() => window.bgScenes.refresh()); await p.waitForTimeout(700); };
    await ev(() => { tl.video = []; tl.vlayers = []; tlSave(); renderTimeline(); });
    await put(1, "scene1.mp4"); await put(2, "scene2.mp4"); await ev(() => { const c = tl.vlayers[0].clips[0]; c.start = 5; c.opacity = 0.5; tlSave(); renderTimeline(); });
    await put(2, "scene_2_2.mp4", ["scene2.mp4"]);
    const T = await ev(() => ({ v: tl.video.map((c) => c.name), l: tl.vlayers.map((y) => y.clips.map((c) => [c.name, c.start, c.out, c.opacity])) }));
    check("↻: the new take stands where the scene's old one stood (it went on top, the old one's sound played on under it)", JSON.stringify(T) === '{"v":["scene1.mp4"],"l":[[["scene_2_2.mp4",5,3,0.5]]]}', T);

    // a scene changed since its take
    { const st = S.load(P); S.at(st, 1).edited = true; S.save(st, P); } await ev(() => window.bgScenes.refresh()); await p.waitForTimeout(300);
    check("a scene changed since its take says so on its card", await ev(() => /changed since this take/.test((document.querySelector('[data-scedited="1"]') || {}).textContent || "")));

    // the writer
    let calls = []; await p.route("**/api/screenplay", async (r) => { calls.push(r.request().postDataJSON()); await r.fulfill({ json: calls.length === 1 ? { error: "scene 3/4: the model did not answer", from: 3, n: 4, scenes_written: 2 } : { ok: true, stopped: 3, n: 4, from: 4 } }); });
    await ev(() => { window.WR = null; window.bgScenes.maybeScreenplay("create a screenplay about Mara").then((x) => { window.WR = x; }); });
    const q = await yes(true); await wait(() => window.WR !== null);
    check("a writer that fails at scene 3 asks to carry on from there - and does", /Write on from scene 3 of 4\?/.test(q) && calls.length === 2 && calls[1].from === 3 && calls[1].n === 4 && /Stopped - scenes 1 - 3/.test(await ev(() => window.WR)), [q, calls, await ev(() => window.WR)]);
    await p.unroute("**/api/screenplay"); calls = []; await p.route("**/api/screenplay", (r) => r.fulfill({ json: { error: "x" } })); let style = null; await p.route("**/api/scenes/style", async (r) => { style = r.request().postDataJSON().name; await r.continue(); });
    await api("/api/scenes/style", { name: "H3_Video_Ref" }); await ev(() => window.bgScenes.refresh()); await ev(() => window.bgScenes.maybeScreenplay("create a music video about Mara")); check("\"create a music video\" uses the native audio Workflow, not the retired chain", style === "MMH3_NativeAudio_MV", style);
    let stop = 0; await p.route("**/api/screenplay/stop", async (r) => { stop++; await r.fulfill({ json: { ok: true } }); }); await p.route((u) => u.pathname === "/api/scenes", async (r) => { const x = await r.fetch(), j = await x.json(); await r.fulfill({ json: { ...j, writing: { i: 5, n: 16, stopping: stop > 0 } } }); });
    await ev(() => window.bgScenes.refresh()); await wait(() => document.getElementById("scWriting").offsetParent !== null); const w1 = await ev(() => document.getElementById("scWritingT").textContent); await p.click("#scWritingStop"); await wait(() => /stops after it/.test(document.getElementById("scWritingT").textContent));
    check("\"writing scene 5 of 16\" with ⏹", w1 === "✍ writing scene 5 of 16…" && stop === 1, [w1, stop]); await p.unrouteAll({ behavior: "ignoreErrors" }); await ev(() => window.bgScenes.refresh()); check("…gone when it is done", await wait(() => document.getElementById("scWriting").offsetParent === null));

    // movies
    await p.fill("#mvName", "Mara one"); await p.click("#mvSave"); await wait(() => [...document.querySelectorAll("#mvSel option")].some((o) => /Mara one/.test(o.textContent)));
    await ev(() => { document.getElementById("mvSel").value = [...document.querySelectorAll("#mvSel option")].find((o) => /Mara one/.test(o.textContent)).value; }); await api("/api/scenes/add", { text: "A new one.", raw: true }); await ev(() => window.bgScenes.refresh()); await p.waitForTimeout(300);
    const n0 = (await board()).length; await p.click("#mvLoad"); await p.click("#mvLoadMovie"); const ask = await yes(false); await p.waitForTimeout(500);
    check("Load movie asks before it takes the board's place; No keeps the board", /takes the place of the 5 scenes/.test(ask) && (await board()).length === n0, ask);
    await p.click("#mvLoad"); await p.click("#mvLoadMovie"); await yes(true); await wait(() => document.querySelectorAll("#scList .sccard[data-sc]").length === 4); check("…Yes loads it", (await board()).length === 4);

    // the ⚙
    await ev(() => { const x = document.getElementById("vdSetRefTail"); x.checked = true; x.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(700);
    check("⚙ ▸ Ref scenes follow the end of the scene before: off at first, kept when ticked", (await api("/api/scenes/render-settings")).settings.ref_tail === true);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { await b.close(); try { await api("/api/projects/load", { name: "default" }); } catch { /* fine */ } fs.rmSync(PD, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
