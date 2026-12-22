#!/usr/bin/env node
/* bitGen Studio 3.499.0 in a REAL browser. Tim (22 Dec): "code should only load code files (.bgc). it is loading music files on default. let
 * the characters look through the reference pictures, if they like something they ask, can i have (reference picture) and user can agree or
 * disagree, if user agrees add to assets or wardrobe if it is clothing automatically for that character".
 *   💻 the browser's old Code list (a song on top, a sketch under it): at start only the sketch - kept in the project as a .bgc, the old list
 *      gone; a song reply never reaches the docker, a code reply does (a .bgc); 🗑 takes its .bgc out.
 *   🖼 a picture added to the reference docker with the mouse; a character asks for the dress in it (its reply is a stand-in - the server's
 *      talk -> ask is test-refwant499 with a real talk); ✓ Yes, it's yours -> the REAL /api/characters/refwant: 👗 wardrobe + the picture;
 *      a second ask ✗ No -> remembered; the cards keep their answers when the chat paints again. Everything made is removed. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const api = async (u, body, method) => (await fetch(URL_ + u.replace(/^\//, ""), body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const NAME = "UI499 Riley", PIC = "ui499dress_" + process.pid + ".png";
const F = "```";

(async () => {
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), RW = require(path.join(ROOT, "lib", "refWants.js"));
  try { C.remove(NAME); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", bitgen: { speaksAs: "Riley" } }));
  const dir = M.mindDir(NAME);
  const before = new Set(((await api("/api/codedock/answers")).answers || []).map((a) => a.name));
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "ui499-")), png = path.join(T, PIC);
  fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGM8oaHBQApgIkn1qIZRDUNKAwCMLQE4ZidSiAAAAABJRU5ErkJggg==", "base64"));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  // the browser's OLD Code list (before 3.499.0): a song answer on top, a sketch under it
  await p.addInitScript((old) => { try { if (!sessionStorage.getItem("ui499")) { sessionStorage.setItem("ui499", "1"); localStorage.setItem("h3.codedock", JSON.stringify(old)); } } catch (e) { /* */ } }, [
    { at: Date.now() - 1000, title: "UI499 my song", files: [{ name: "file1.music", lang: "music", kind: "file", text: "[verse]\nla la\n" }] },
    { at: Date.now() - 60000, title: "UI499 a blink sketch", files: [{ name: "blink.ino", lang: "cpp", kind: "file", text: "void setup(){}\nvoid loop(){}\n" }] }]);
  let wantN = 0, talkReply = null;
  await p.route("**/api/quick/talk", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(talkReply) }));
  const made = [];
  const xOut = async () => { await ev(() => { for (const f of window.__hid || []) f.style.display = ""; });
    for (let k = 0; k < 8; k++) { const i = await ev(() => refs.findIndex((r) => r.file && /^ui499dress_/.test(r.file.name))); if (i < 0) return; await p.locator("#tray .slot:not(.add) .x").nth(i).scrollIntoViewIfNeeded(); await p.locator("#tray .slot:not(.add) .x").nth(i).click(); await p.waitForTimeout(400); } };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CodeDock && window.H3QuickPrompt && window.H3RefWant && window.H3RefKeep && window.H3RefKeep.state().ready, null, { timeout: 90000 });
    await ev(() => { const d = document.getElementById("codedock"); if (d.classList.contains("dockgone")) toggleDockGone("codedock"); if (d.classList.contains("collapsed")) toggleCollapse("codedock"); });
    await p.waitForFunction(() => [...document.querySelectorAll("#cdAnswers option")].some((o) => /UI499 a blink sketch/.test(o.textContent)), null, { timeout: 10000 }).catch(() => {});
    const s0 = await ev(() => ({ opts: [...document.querySelectorAll("#cdAnswers option")].map((o) => o.textContent), old: localStorage.getItem("h3.codedock"), tabs: document.getElementById("cdTabs").textContent }));
    const k0 = ((await api("/api/codedock/answers")).answers || []).filter((a) => /^UI499/.test(a.title));
    k0.forEach((a) => made.push(a.name));
    check("💻 at start: the sketch only (the song on top of the old list is not loaded); the old browser list is gone",
      s0.opts.some((o) => /UI499 a blink sketch/.test(o)) && !s0.opts.some((o) => /UI499 my song/.test(o)) && s0.old === null && /blink\.ino/.test(s0.tabs) && !/\.music/.test(s0.tabs), s0);
    check("…kept in the project as a .bgc (GET /api/codedock/answers) - the song was not", k0.length === 1 && /\.bgc$/.test(k0[0].name) && k0[0].title === "UI499 a blink sketch", k0);
    const n0 = await ev(() => document.querySelectorAll("#cdAnswers option").length);
    await ev((t) => chatApplyReply({ reply: t }), `Here's a song for you:\n${F}music\n[verse]\nCity lights\n[chorus]\nOh oh\n${F}\nStyle: synth-pop`);
    await p.waitForTimeout(400);
    check("a chat reply with a song (```music): the Code docker does not take it", (await ev(() => document.querySelectorAll("#cdAnswers option").length)) === n0 && !(await ev(() => /\.music/.test(document.getElementById("cdTabs").textContent))));
    await ev((t) => chatApplyReply({ reply: t }), `UI499 hello script:\n${F}python\nprint("hello")\n${F}`);
    await p.waitForTimeout(900);
    const k1 = ((await api("/api/codedock/answers")).answers || []).filter((a) => /^UI499 hello/.test(a.title));
    k1.forEach((a) => made.push(a.name));
    check("a code reply: the newest answer (script.py) and a .bgc in the project", (await ev(() => document.getElementById("cdTabs").textContent)).includes("script.py") && k1.length === 1, k1);
    await p.locator("#cdClear").click(); await p.waitForTimeout(800);
    const k2 = ((await api("/api/codedock/answers")).answers || []).map((a) => a.name);
    check("🗑 that answer: off the list and its .bgc gone (the sketch stays)", k1.length && !k2.includes(k1[0].name) && k2.includes(k0[0] && k0[0].name) && !(await ev(() => document.getElementById("cdTabs").textContent)).includes("script.py"), k2);

    // 🖼 a picture into the reference docker with the mouse
    await xOut();   // pictures an earlier run left
    await ev(() => { window.__hid = []; for (const f of document.querySelectorAll(".secfloat, .pf-float")) if (f.style.display !== "none") { window.__hid.push(f); f.style.display = "none"; } if (window.FileDialog) window.FileDialog.enabled = false; document.getElementById("tray").scrollIntoView(); });
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.locator("#tray .slot.add").click()]);
    await fc.setFiles(png); await p.waitForTimeout(500);
    const box = p.locator("#tray .slot:not(.add)").last().locator("input.refdesc");
    await box.fill("a red silk slip dress on a hanger"); await box.press("Tab");
    const core = require(path.join(ROOT, "lib", "core.js")), RD = require(path.join(ROOT, "lib", "refDocker.js"));
    let ref = null; for (let i = 0; i < 20 && !ref; i++) { ref = RD.list(core, (await api("/api/projects")).current).find((r) => r.file === PIC || r.file.startsWith(PIC.replace(/\.png$/, ""))); if (!ref) await p.waitForTimeout(600); }
    check("the picture is in the reference docker (the project's reference/images)", !!ref, ref);
    await ev(() => { for (const f of window.__hid || []) f.style.display = ""; });
    if (!ref) throw new Error("no reference picture");
    // the character's ask (its talk -> ask is tested with a real talk in test-refwant499); its reply comes as the stand-in's answer
    const askFor = (thing, kind) => { const rec = RW.ask(dir, { n: ref.n, file: ref.file, thing, kind }, Object.assign({}, ref, { look: "a red silk slip dress on a hanger" }));
      wantN++; return { ok: true, name: NAME, speaks: "Riley", reply: wantN === 1 ? "Oh, that red dress! Can I have it?" : "And could I have a scarf like that?", llm: "x.gguf", suggestions: [], want: { id: rec.id, n: rec.n, file: rec.file, thing: rec.thing, kind: rec.kind, url: "/projrefs/images/" + encodeURIComponent(rec.file) } }; };
    talkReply = askFor("red silk dress", "wear");
    await ev(() => { if (!H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(true); }); await p.waitForTimeout(500);
    await ev(async () => { await H3QuickPrompt.fillWho(true); });
    await p.locator("#qpWho").click(); await p.waitForSelector("#qpWhoPop", { timeout: 4000 });
    await p.locator(`#qpWhoPop [data-who="${NAME}"]`).click();
    await p.waitForFunction((n) => H3QuickPrompt.state().who === n, NAME, { timeout: 6000 });
    await p.fill("#qpText", "look at the picture I added"); await p.press("#qpText", "Enter");
    await p.waitForSelector("#qpLog .rwcard", { timeout: 8000 });
    const c1 = await ev(() => { const c = document.querySelector("#qpLog .rwcard"); return { t: c.textContent, img: c.querySelector("img").getAttribute("src"), ok: !!c.querySelector(".rwyes"), no: !!c.querySelector(".rwno") }; });
    check("🖼 her reply comes with the card: her picture of it, \"Riley asks: can I have the red silk dress?\", ✓ Yes, it's yours / ✗ No",
      /^Riley asks: can I have the red silk dress\?/.test(c1.t.trim()) && /into 👗 wardrobe/.test(c1.t) && c1.img === "/projrefs/images/" + encodeURIComponent(ref.file) && c1.ok && c1.no, c1);
    await p.locator("#qpLog .rwcard .rwyes").click();
    await p.waitForFunction(() => /✓ in /.test((document.querySelector("#qpLog .rwcard .rwdone") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {});
    const d1 = await ev(() => document.querySelector("#qpLog .rwcard .rwdone").textContent);
    let wi = ""; try { wi = fs.readFileSync(path.join(dir, "wardrobe.info"), "utf8"); } catch (e) { wi = ""; }
    let pics = []; try { pics = JSON.parse(fs.readFileSync(path.join(dir, "pictures.json"), "utf8")); } catch (e) { pics = []; }
    check("✓ Yes, it's yours: the REAL decide - \"red silk dress\" in her 👗 wardrobe with your picture on it (its look kept); the card says so",
      /✓ in Riley's 👗 wardrobe with the picture/.test(d1) && /red silk dress \| from Tim's reference picture/.test(wi) && pics.some((x) => x.note === "wardrobe.info" && x.item === "red silk dress" && x.iid && x.looks === "a red silk slip dress on a hanger"), { d1, wi, pics });
    talkReply = askFor("silk scarf", "wear");
    await p.fill("#qpText", "and?"); await p.press("#qpText", "Enter");
    await p.waitForFunction(() => document.querySelectorAll("#qpLog .rwcard").length === 2, null, { timeout: 8000 });
    await p.locator("#qpLog .rwcard").nth(1).locator(".rwno").click();
    await p.waitForFunction(() => /you said no/.test((document.querySelectorAll("#qpLog .rwcard")[1].querySelector(".rwdone") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {});
    const A = RW.asked(dir);
    let wi2 = ""; try { wi2 = fs.readFileSync(path.join(dir, "wardrobe.info"), "utf8"); } catch (e) { wi2 = ""; }
    check("✗ No: remembered (no scarf in her wardrobe; she is told next time and never asks again)", A.find((a) => a.thing === "silk scarf").status === "no" && !/silk scarf/.test(wi2), A);
    talkReply = { ok: true, name: NAME, speaks: "Riley", reply: "Thank you so much!", llm: "x.gguf", suggestions: [] };
    await p.fill("#qpText", "you're welcome"); await p.press("#qpText", "Enter"); await p.waitForTimeout(1200);
    const c3 = await ev(() => [...document.querySelectorAll("#qpLog .rwcard")].map((c) => ({ done: (c.querySelector(".rwdone") || {}).textContent, btns: !c.querySelector(".rwbtns") || getComputedStyle(c.querySelector(".rwbtns")).display === "none" })));
    check("the chat paints again: both cards keep their answers (no buttons back)", c3.length === 2 && /✓ in Riley/.test(c3[0].done) && /you said no/.test(c3[1].done) && c3.every((c) => c.btns), c3);
    await p.screenshot({ path: "/tmp/ui499.png" });
    check("no page errors", !errs.length, errs);

  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  try { await xOut(); await ev(() => window.H3RefKeep && H3RefKeep.save && H3RefKeep.save()); } catch (e) { /* the page is gone */ }
  { // the project (not only the page) must let them go - a picture left in its manifest reaches every later design / talk
    const core = require(path.join(ROOT, "lib", "core.js")), RD = require(path.join(ROOT, "lib", "refDocker.js")); let left = [];
    for (let i = 0; i < 25; i++) { left = RD.list(core).filter((r) => /^ui499dress_/.test(r.file)); if (!left.length) break; await new Promise((ok) => setTimeout(ok, 600)); }
    if (left.length) { fail++; console.log("FAIL: test pictures left in the project's reference docker: " + left.map((r) => r.file)); }
    try { const d = path.join(core.projDir(core.getProject()), "reference", "images"); for (const f of fs.readdirSync(d)) if (/^ui499dress_/.test(f)) fs.rmSync(path.join(d, f), { force: true }); } catch (e) { /* none */ } }
  for (const n of made) await api("/api/codedock/answers/" + encodeURIComponent(n), undefined, "DELETE").catch(() => {});
  for (const a of ((await api("/api/codedock/answers")).answers || [])) if (!before.has(a.name) && /^UI499/.test(a.title)) await api("/api/codedock/answers/" + encodeURIComponent(a.name), undefined, "DELETE").catch(() => {});
  await b.close();
  try { C.remove(NAME); } catch (e) { /* gone */ }
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
