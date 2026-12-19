#!/usr/bin/env node
/* bitGen Studio 3.388.0 against the RUNNING app (+ a real browser): ☰ THE MENU DOCKER, EDITABLE. Tim (15 Dec, verbatim): "yes please make
 * the menu editable, we could right click to remove with a context menu, and if right click in an empty space in the docker it will give
 * the full list of dockers in a context menu to add one to the docker.also make the icons and button colors editable using theme edit"
 * RIGHT-CLICK a button: its menu (▲ ▼, 🖌 Style it in theme edit…, ✕ Remove "<name>") - Remove takes it out (kept after a reload) and
 * the docker shrinks to its buttons; RIGHT-CLICK the EMPTY space: every docker bitGen has, the ones in it ✓ - a click adds one at the
 * bottom (its icon, its name as the tooltip; it opens its docker and lights); ▲ Move up; ↺ Back to the first ten. THEME EDIT: 🖌 from
 * the button's menu goes into edit theme mode with that button picked; an icon rule on #md_<key> gives it a new icon; a background for
 * every button (button.mdbtn) keeps the lit ring; a rule for lit ones (button.mdbtn.mdon) colours only the lit ones. Everything put back. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { if (window.top !== window || sessionStorage.getItem("t388")) return; sessionStorage.setItem("t388", "1"); localStorage.removeItem("h3.menudock.seen"); localStorage.removeItem("h3.menudock.items"); } catch (e) { /* a sandboxed frame */ } });
  const ev = (f, a) => p.evaluate(f, a);
  const keys = () => ev(() => [...document.querySelectorAll("#mdCol .mdbtn")].map((x) => x.dataset.md));
  const ready = () => p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && window.SecFloat && SecFloat.windows.menudock && SecFloat.windows.menudock.placed && document.querySelectorAll("#mdCol .mdbtn").length, null, { timeout: 90000 });
  let styles0 = null, mailWas = null;
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(2500);
    styles0 = await ev(() => window.H3ThemeEdit ? H3ThemeEdit.styles() : {});
    mailWas = await ev(() => !document.getElementById("maildock").classList.contains("dockgone"));
    check("it starts with the first ten", (await keys()).join() === (await ev(() => H3MenuDock.DEFAULT.join())), await keys());
    const h0 = await ev(() => document.getElementById("sf-menudock").offsetHeight);
    // right-click a button
    await p.locator('#mdCol [data-md="dock:calendardock"]').click({ button: "right" });
    await p.waitForSelector("#mdMenu", { timeout: 3000 });
    const m1 = await ev(() => ({ role: document.getElementById("mdMenu").getAttribute("role"), head: (document.querySelector("#mdMenu .mdmhd") || {}).textContent, items: [...document.querySelectorAll("#mdMenu .mdmi")].map((x) => x.textContent.trim() + (x.disabled ? " (off)" : "")) }));
    check("right-click a button: its menu - ▲ Move up, ▼ Move down, 🖌 Style it in theme edit…, ✕ Remove \"Calendar\"",
      m1.role === "menu" && m1.head === "Calendar" && m1.items.join("|") === "▲Move up|▼Move down|🖌Style it in theme edit… (icon, colours)|✕Remove \"Calendar\"", m1);
    await p.locator('#mdMenu [data-act="remove"]').click(); await p.waitForTimeout(300);
    const k1 = await keys(), h1 = await ev(() => document.getElementById("sf-menudock").offsetHeight);
    check("✕ Remove: Calendar is out, the others stay in order, and the floating docker shrinks to its buttons", !k1.includes("dock:calendardock") && k1.length === (await ev(() => H3MenuDock.DEFAULT.length)) - 1 && /* 3.462.0: + 🌍 */ h1 < h0 - 30 && !(await ev(() => document.getElementById("mdMenu"))), { k1, h0, h1 });
    // right-click the empty space under the buttons
    const spot = await ev(() => { const c = document.getElementById("mdCol"), r = c.getBoundingClientRect(), bs = c.querySelectorAll(".mdbtn"), l = bs[bs.length - 1].getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(l.bottom + 10), h: Math.round(r.bottom - l.bottom) }; });
    await p.mouse.click(spot.x, spot.y, { button: "right" });
    await p.waitForSelector("#mdMenu", { timeout: 3000 });
    const m2 = await ev(() => ({ head: (document.querySelector("#mdMenu .mdmhd") || {}).textContent, rows: [...document.querySelectorAll("#mdMenu .mdmi[data-key]")].map((x) => ({ k: x.dataset.key, t: x.querySelector(".mdml").textContent, ck: !!x.querySelector(".mdmck") })),
      reset: !!document.querySelector('#mdMenu [data-act="reset"]') }));
    const has = (k) => m2.rows.find((r) => r.k === k);
    check("right-click the EMPTY space (an empty strip under the buttons): \"Add a docker to the menu\" with every docker - the bottom / extension dockers, the side dockers, the floating dockers",
      spot.h >= 14 && m2.head === "Add a docker to the menu" && m2.rows.length >= 30 && ["dock:maildock", "dock:codedock", "dock:timelinedock", "btn:tQ", "btn:tR", "win:help", "win:modelmgr", "dock:calendardock"].every((k) => has(k)) && !has("win:menudock") && m2.reset,
      { spot, n: m2.rows.length, head: m2.head, sample: m2.rows.slice(0, 14).map((r) => r.k) });
    check("…the ones in the menu are ticked ✓, the removed Calendar is not", has("dock:comfydock").ck && has("win:negprompt").ck && !has("dock:calendardock").ck && !has("dock:maildock").ck);
    await p.locator('#mdMenu [data-key="dock:calendardock"]').click(); await p.waitForTimeout(300);
    await p.mouse.click(spot.x, spot.y + 40, { button: "right" }); await p.waitForSelector("#mdMenu", { timeout: 3000 });
    await p.locator('#mdMenu [data-key="dock:maildock"]').click(); await p.waitForTimeout(300);
    const k2 = await keys(), mb = await ev(() => { const x = document.querySelector('#mdCol [data-md="dock:maildock"]'); return { icon: x.textContent, title: x.title, id: x.id }; });
    check("a click adds it at the bottom: Calendar back, then ✉ Mail (its icon, \"Mail\" as the tooltip, id md_dock_maildock)", k2.slice(-2).join() === "dock:calendardock,dock:maildock" && mb.icon === "✉" && mb.title === "Mail" && mb.id === "md_dock_maildock", { k2, mb });
    await p.locator('#mdCol [data-md="dock:maildock"]').click(); await p.waitForTimeout(400);
    const mailOn = await ev(() => ({ shown: !document.getElementById("maildock").classList.contains("dockgone"), lit: document.querySelector('#mdCol [data-md="dock:maildock"]').classList.contains("mdon") }));
    check("the added ✉ Mail works like the others: a click shows its docker and lights it", mailOn.shown !== mailWas && mailOn.lit === mailOn.shown, { mailWas, mailOn });
    if (mailOn.shown !== mailWas) { await p.locator('#mdCol [data-md="dock:maildock"]').click(); await p.waitForTimeout(300); }
    await p.locator('#mdCol [data-md="dock:maildock"]').click({ button: "right" }); await p.waitForSelector("#mdMenu", { timeout: 3000 });
    const downOff = await ev(() => document.querySelector('#mdMenu [data-act="down"]').disabled);
    await p.locator('#mdMenu [data-act="up"]').click(); await p.waitForTimeout(300);
    const k3 = await keys();
    check("▲ Move up: Mail goes above Calendar (▼ is off for the last one)", downOff && k3.slice(-2).join() === "dock:maildock,dock:calendardock", { downOff, k3: k3.slice(-3) });
    // kept
    await p.reload({ waitUntil: "domcontentloaded" }); await ready(); await p.waitForTimeout(1500);
    const k4 = await keys();
    check("kept after a reload (this browser: h3.menudock.items)", k4.join() === k3.join(), { k4, k3 });
    const vis = await ev(() => !document.getElementById("sf-menudock").classList.contains("sf-hidden"));
    check("…and the menu docker is still SHOWN after the reload (docker_status.json floats.menudock - 3.387.0 showed it once, then it was gone)", vis, vis);
    // theme edit
    await p.locator('#mdCol [data-md="dock:comfydock"]').click({ button: "right" }); await p.waitForSelector("#mdMenu", { timeout: 3000 });
    await p.locator('#mdMenu [data-act="style"]').click(); await p.waitForTimeout(700);
    const te = await ev(() => { const pn = document.getElementById("thEditPanel"); const rr = pn ? pn.getBoundingClientRect() : null; return { on: H3ThemeEdit.isOn(), panel: !!rr && rr.width > 0 && rr.height > 0 && getComputedStyle(pn).display !== "none", text: pn ? pn.textContent : "" }; });
    check("🖌 Style it in theme edit…: edit theme mode with that button picked - its own rule (#md_dock_comfydock), all buttons (button.mdbtn)",
      te.on && te.panel && /#md_dock_comfydock/.test(te.text) && /button\.mdbtn/.test(te.text), { on: te.on, panel: te.panel, text: te.text.slice(0, 300) });
    await ev(() => H3ThemeEdit.toggle(false, { force: true })); await p.waitForTimeout(300);
    await ev(() => { H3ThemeEdit.setRule("#md_dock_comfydock", { icon: { text: "🧠", size: 20 } }); H3ThemeEdit.setRule("button.mdbtn", { bg: "#123456" }); }); await p.waitForTimeout(500);
    const t1 = await ev(() => { const c = document.querySelector('#mdCol [data-md="dock:comfydock"]'), ic = c.querySelector(".h3ic"), unlit = [...document.querySelectorAll("#mdCol .mdbtn:not(.mdon)")][0], lit = document.querySelector("#mdCol .mdbtn.mdon");
      return { icon: ic ? getComputedStyle(ic, "::after").content : null, unlitBg: getComputedStyle(unlit).backgroundColor, litBg: lit ? getComputedStyle(lit).backgroundColor : null, ring: lit ? getComputedStyle(lit, "::after").borderTopColor : null, hasLit: !!lit }; });
    check("an icon rule on #md_dock_comfydock gives that button a new icon (🧠)", t1.icon === '"🧠"', t1);
    check("a background for every button (button.mdbtn) - and the lit ones still show their ring", t1.unlitBg === "rgb(18, 52, 86)" && t1.hasLit && t1.ring && t1.ring !== "rgba(0, 0, 0, 0)" && t1.ring !== "rgb(0, 0, 0)", t1);
    await ev(() => H3ThemeEdit.setRule("button.mdbtn.mdon", { bg: "#aa0000" })); await p.waitForTimeout(400);
    const t2 = await ev(() => { const unlit = [...document.querySelectorAll("#mdCol .mdbtn:not(.mdon)")][0], lit = document.querySelector("#mdCol .mdbtn.mdon"); return { unlit: getComputedStyle(unlit).backgroundColor, lit: getComputedStyle(lit).backgroundColor }; });
    check("a rule for LIT buttons (button.mdbtn.mdon - pick a lit one) colours only the lit ones", t2.lit === "rgb(170, 0, 0)" && t2.unlit === "rgb(18, 52, 86)", t2);
    // back to the first ten
    await ev(() => H3ThemeEdit.setStyles(window.__s0 || {})).catch(() => {});
    const sp = await ev(() => { const c = document.getElementById("mdCol"), r = c.getBoundingClientRect(), bs = c.querySelectorAll(".mdbtn"), l = bs[bs.length - 1].getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(l.bottom + 10) }; });
    await p.mouse.click(sp.x, sp.y, { button: "right" }); await p.waitForSelector("#mdMenu", { timeout: 3000 });
    await p.locator('#mdMenu [data-act="reset"]').click(); await p.waitForTimeout(300);
    check("↺ Back to the first ten", (await keys()).join() === (await ev(() => H3MenuDock.DEFAULT.join())), await keys());
    await p.keyboard.press("Escape");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { await ev((s0) => { if (window.H3ThemeEdit) { if (H3ThemeEdit.isOn()) H3ThemeEdit.toggle(false, { force: true }); H3ThemeEdit.setStyles(s0 || {}); } localStorage.removeItem("h3.menudock.items"); }, styles0); } catch (e) { /* the page went */ }
  try { if (mailWas !== null) await ev((w) => { const d = document.getElementById("maildock"); if (!d.classList.contains("dockgone") !== w) H3MenuDock.toggle("dock:maildock"); }, mailWas); await p.waitForTimeout(400); } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
