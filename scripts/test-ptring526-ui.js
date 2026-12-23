#!/usr/bin/env node
/* bitGen Studio 3.526.0 in a REAL browser - THE PROMPT'S BUTTONS IN A RING (Tim: "make all the buttons on the left of the prompt input in prompt
 * docker into a ring menu, default hidden, shift+click on the prompt input makes it visible, esc hides it again"). Against the running app (H3_URL). */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const BASE = (process.env.H3_URL || "http://127.0.0.1:8311/").replace(/\/$/, "");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1100 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a), SHOT = process.env.SHOT || "", vis = () => ev(() => { const q = document.getElementById("ptools").getBoundingClientRect(); return q.width > 0 && q.height > 0; });
  const ring = () => ev(() => { const q = document.getElementById("ptools").getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width }; });
  /** a place in the button's wedge that is NOT on its icon (near the rim) */
  const rim = (id) => ev((i) => { const B = [...document.querySelectorAll("#ptools > button")], k = B.findIndex((x) => x.id === i), q = document.getElementById("ptools").getBoundingClientRect(), a = k * 2 * Math.PI / B.length - Math.PI / 2, m = q.width / 392 * 186; return [q.left + q.width / 2 + Math.cos(a) * m, q.top + q.height / 2 + Math.sin(a) * m]; }, id);
  const val = () => ev(() => document.getElementById("prompt").value), pressed = (id) => ev((i) => document.getElementById(i).getAttribute("aria-pressed"), id);
  const openAt = async (fx, fy) => { const q = await p.locator("#prompt").boundingBox(), x = q.x + q.width * (fx == null ? 0.5 : fx), y = q.y + q.height * (fy == null ? 0.5 : fy); await p.keyboard.down("Shift"); await p.mouse.click(x, y); await p.keyboard.up("Shift"); return [x, y]; };
  try {
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PtRing && document.getElementById("ptCouncil"), null, { timeout: 60000 });
    await ev(() => { for (const k of ["ptWeb", "ptFiles", "ptApp", "ptGoal", "ptCode", "ptUe"]) { const x = document.getElementById(k); if (x.getAttribute("aria-pressed") === "true") x.click(); } const t = document.getElementById("prompt"); t.value = ""; t.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.waitForTimeout(800);
    check("at the start the buttons are hidden and the prompt box has their place", !(await vis()) && await ev(() => { const r = document.querySelector("#prompt").closest(".prow").getBoundingClientRect(), t = document.querySelector("#prompt").closest(".pleft").getBoundingClientRect(); return t.left - r.left < 12; }));
    await p.click("#prompt"); check("a plain click in the prompt box does not open it", !(await vis()));
    await p.keyboard.type("a fox in the snow"); await ev(() => { const t = document.getElementById("prompt"); t.setSelectionRange(3, 3); });
    const at = await openAt(0.5, 0.5); await p.waitForTimeout(250); let r = await ring();
    check("Shift+click shows the ring, round, whole on the screen, with all 13 buttons", await vis() && r.l >= 0 && r.t >= 0 && r.r <= 1700 && r.b <= 1100 && Math.abs(r.x - at[0]) < 2 && await ev(() => document.querySelectorAll("#ptools > button").length === 13 && document.querySelectorAll("#ptools > svg path").length === 13 && document.querySelectorAll("#ptools > .rl").length === 13), { r, at });
    check("…and selects no text", await ev(() => { const t = document.getElementById("prompt"); return t.selectionStart === t.selectionEnd && document.activeElement === t; }));
    check("no word runs out of its wedge or over another", await ev(() => { const L = [...document.querySelectorAll("#ptools > .rl")].map((x) => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); }), I = [...document.querySelectorAll("#ptools > button")].map((x) => x.getBoundingClientRect()), hit = (a, c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1;
      const q = document.getElementById("ptools").getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2, out = L.some((a) => [[a.left, a.top], [a.right, a.top], [a.left, a.bottom], [a.right, a.bottom]].some(([x, y]) => Math.hypot(x - cx, y - cy) > q.width / 2 + 1)); return !out && !L.some((a, i) => L.some((c, k) => k > i && hit(a, c))) && I.length === 13; }));
    if (SHOT) await p.screenshot({ path: SHOT });
    await p.keyboard.press("Escape"); check("Esc hides it, the words are kept and the prompt box has the keyboard", !(await vis()) && await val() === "a fox in the snow" && await ev(() => document.activeElement.id === "prompt"));
    await openAt(); await p.mouse.click(1500, 800); check("a click beside it hides it too", !(await vis()));
    await p.click("#prompt"); await openAt(); await p.click("#ptScreenplay"); check("🎬 writes its words into the prompt and the ring goes", !(await vis()) && /^create screenplay a fox/.test(await val()), await val());
    await openAt(); let m = await rim("ptSong"); await p.mouse.click(m[0], m[1]); check("the whole wedge is the button (a click near the rim)", /^create song create screenplay/.test(await val()) && !(await vis()), await val());
    await openAt(); await p.click("#ptWeb"); check("🌐 goes on; the ring stays for the next switch, its wedge lit", await vis() && await pressed("ptWeb") === "true" && await ev(() => document.querySelectorAll("#ptools > svg path.lit").length === 1));
    check("…what it says is said in the ring (no box with OK over it)", await ev(() => /web search on/.test(document.querySelector("#ptools > .rm").textContent) && !document.querySelector("dialog[open]")));
    m = await rim("ptGoal"); await p.mouse.click(m[0], m[1]); check("🎯 too, by its wedge - once, not twice", await pressed("ptGoal") === "true" && await vis());
    if (SHOT) await p.screenshot({ path: SHOT.replace(/\.png$/, "-on.png") });
    await p.keyboard.press("Escape"); const c = await ev(() => { const x = document.getElementById("ptRingOn"); return { t: x.textContent, shown: x.getBoundingClientRect().width > 0, title: x.title }; });
    check("with the ring hidden, what is on still shows beside ＋", c.shown && c.t === "🌐 🎯" && /Web search, Goal mode/.test(c.title), c);
    if (SHOT) await p.screenshot({ path: SHOT.replace(/\.png$/, "-chip.png") });
    await p.click("#ptRingOn"); check("a click on it opens the ring", await vis()); await p.click("#ptWeb"); await p.click("#ptGoal"); check("both off: nothing shows there", await ev(() => document.getElementById("ptRingOn").getBoundingClientRect().width === 0));
    await p.focus("#ptScreenplay"); await p.keyboard.press("ArrowRight"); const f1 = await ev(() => document.activeElement.id); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft"); const f2 = await ev(() => document.activeElement.id); check("← → go round it", f1 === "ptImage" && f2 === "ptUe", [f1, f2]);
    await p.keyboard.press("Escape");
    await openAt(); await p.click("#ptCouncil"); await p.waitForTimeout(500); const cp = await ev(() => { const d = document.getElementById("ptCouncilPanel"); if (!d) return null; const q = d.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, top: document.elementFromPoint(q.left + 20, q.top + 12).closest("#ptCouncilPanel") !== null }; });
    check("🏛 opens its box on the screen, on top, where its button was; the ring goes", cp && cp.l > 100 && cp.t >= 0 && cp.r <= 1700 && cp.b <= 1100 && cp.top && !(await vis()), cp); await p.mouse.click(1500, 800);
    await ev(() => { const t = document.getElementById("prompt"); t.value = ""; }); await p.click("#prompt"); await openAt(); await p.keyboard.down("Shift"); m = await rim("ptRestore"); await p.mouse.click(m[0], m[1]); await p.keyboard.up("Shift"); check("🩹 with Shift by its wedge: the colourise words come too", /colou?ri[sz]e/i.test(await val()) && !(await vis()), await val());
    // near the edges
    let bad = []; for (const [x, y] of [[0.05, 0.1], [0.8, 0.8]]) { await p.click("#prompt"); await openAt(x, y); r = await ring(); if (!(r.l >= 0 && r.t >= 0 && r.r <= 1700 && r.b <= 1100 && r.w > 380)) bad.push(r); await p.keyboard.press("Escape"); } check("opened at the prompt box's corners it is still whole", !bad.length, bad);
    await p.setViewportSize({ width: 1000, height: 360 }); await p.waitForTimeout(500); await ev(() => window.H3PtRing.open(500, 180)); r = await ring(); check("a low window: drawn smaller, and its buttons still answer", r.t >= 0 && r.b <= 360 && r.w < 360, r); m = await rim("ptApp"); await p.mouse.click(m[0], m[1]); check("…🎛 by its wedge", await pressed("ptApp") === "true"); await p.click("#ptApp"); await p.keyboard.press("Escape");
    // over the full-screen canvas of the image editor
    await p.setViewportSize({ width: 1700, height: 1100 }); await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); }); await p.waitForTimeout(700);
    await ev(() => document.getElementById("kxFocus").click()); await p.waitForTimeout(600); await p.keyboard.press("Control+p"); await p.waitForTimeout(500); await openAt(); m = await rim("ptSong");
    const fs1 = await ev(([x, y]) => [document.body.classList.contains("ie-focus"), !!document.elementFromPoint(x, y).closest("#ptools")], m); await p.keyboard.press("Escape");
    check("over the image editor's full screen: the ring is on top, and Esc hides only the ring", fs1[0] && fs1[1] && !(await vis()) && await ev(() => document.body.classList.contains("ie-focus")), fs1);
    // a touch screen
    const t = await b.newContext({ viewport: { width: 800, height: 1100 }, hasTouch: true, isMobile: true }), q = await t.newPage(); await q.goto(BASE + "/", { waitUntil: "domcontentloaded" }); await q.waitForFunction(() => window.H3PtRing && document.getElementById("ptCouncil"), null, { timeout: 60000 });
    check("a touch screen (no Shift+click): the buttons stay a column beside the prompt", await q.evaluate(() => document.getElementById("ptools").className === "ptcol" && !!document.getElementById("ptools").closest(".prow"))); await t.close();
    check("no errors in the page", !errs.length, errs);
  } catch (e) { check("the run reached the end", false, e.message); }
  await b.close(); console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
