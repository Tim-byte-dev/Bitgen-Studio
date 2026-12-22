#!/usr/bin/env node
/* bitGen Studio 3.387.0 against the RUNNING app (+ a real browser): ☰ THE MENU DOCKER (static/menudock.js). Tim (15 Dec, verbatim): "make a
 * floating docker for menu items, it will be a vertical docker for icon only buttons to open other dockers, put comfui, negative,models,
 * lora, unreal view,room,calendar,gpu,docker and voice dockers in the menu docker as icon only with tooltip (name of docker). highlight the
 * button when docker is enabled turn off highlight when docker is hidden/closed."
 * Shown the first time; ten icon-only buttons in one column, each with the docker's name as its tooltip; each CLICKED: the docker shows
 * and the button lights, clicked again: it hides and the light goes; then each docker closed ANOTHER way (its ✕, its statusbar button)
 * turns the light off too; ☰ in the statusbar hides / shows the menu docker; no page errors. Every docker is put back as it was. */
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
// 3.388.0: the items are keys (dock: / win: / btn:)
const K = { comfy: "dock:comfydock", neg: "win:negprompt", models: "win:modelmgr", lora: "win:loratrain", unreal: "dock:ueviewdock", room: "dock:roomdock", calendar: "dock:calendardock", gpu: "win:rgen", docker: "btn:tDG", voice: "btn:tVoice" };
const WANT = [[K.comfy, "ComfyUI"], [K.neg, "Negative prompt"], [K.models, "Model manager"], [K.lora, "LoRA & fine-tune trainer"], [K.unreal, "Unreal View"], [K.room, "Room"],
  [K.calendar, "Calendar"], ["dock:envdock", "Environments"], [K.gpu, "GPU"], [K.docker, "Docker"], [K.voice, "Voice chat"]];
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, permissions: ["microphone"] }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { localStorage.removeItem("h3.menudock.seen"); localStorage.removeItem("h3.menudock.items"); } catch (e) { /* */ } });
  const ev = (f, a) => p.evaluate(f, a);
  let before = null, remoteWas = null;
  // what shows, read from the dockers themselves (not from the menu)
  const shown = (id) => ev((k) => { const g = (x) => document.getElementById(x);
    const el = k === "btn:tDG" ? (g("tDG") || document.querySelector("#statusbar button[data-dg]")) : H3MenuDock.targetOf(k, g); return H3MenuDock.stateOf(k, () => el); }, id);
  const lit = (id) => ev((i) => document.querySelector(`#mdCol [data-md="${i}"]`).classList.contains("on"), id);
  const settle = async () => { await p.waitForTimeout(350); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3MenuDock && window.SecFloat && SecFloat.windows.menudock && SecFloat.windows.menudock.placed, null, { timeout: 90000 });
    await p.waitForTimeout(2500);   // the extensions' dockers, the floating dockers (negprompt, modelmgr, loratrain, rgen) and tDG / tVoice
    before = await ev(() => H3MenuDock.DEFAULT.map((k) => { const g = (x) => document.getElementById(x), el = k === "btn:tDG" ? (g("tDG") || document.querySelector("#statusbar button[data-dg]")) : H3MenuDock.targetOf(k, g); return [k, H3MenuDock.stateOf(k, () => el)]; }));
    const m0 = await ev(() => { const w = document.getElementById("sf-menudock"), c = document.getElementById("mdCol"), r = w.getBoundingClientRect();
      const bs = [...c.querySelectorAll(".mdbtn")].map((x) => { const q = x.getBoundingClientRect(); return { id: x.dataset.md, title: x.title, text: x.textContent.trim(), x: Math.round(q.left), y: Math.round(q.top), w: Math.round(q.width), disabled: x.disabled }; });
      const bd = w.querySelector(".sfbody");
      return { shown: !w.classList.contains("sf-hidden"), w: Math.round(r.width), bs, fit: bd.scrollHeight <= bd.clientHeight && bd.scrollWidth <= bd.clientWidth && c.offsetWidth >= 44, tMenu: !!document.getElementById("tMenu"), tMenuOn: document.getElementById("tMenu").classList.contains("on") }; });
    check("the menu docker shows the first time (☰ lit in the statusbar), a slim floating docker - all ten buttons fit, no scrollbar (its body's padding squeezed them)", m0.shown && m0.tMenu && m0.tMenuOn && m0.w <= 80 && m0.fit, { shown: m0.shown, w: m0.w, on: m0.tMenuOn, fit: m0.fit });
    check("the buttons in order - ComfyUI, Negative, Models, LoRA, Unreal View, Room, Calendar, Environments, GPU, Docker, Voice - each with the docker's name as its tooltip",
      m0.bs.map((x) => x.id).join() === WANT.map((x) => x[0]).join() && m0.bs.every((x, i) => x.title === WANT[i][1] || (x.id === K.gpu && x.title.startsWith("GPU ("))), m0.bs.map((x) => x.id + "=" + x.title));
    check("icon only (one emoji each, no words) and one column (same x, going down)", m0.bs.every((x) => /^\p{Extended_Pictographic}|^[▣]/u.test(x.text) && x.text.length <= 3) && m0.bs.every((x) => x.x === m0.bs[0].x) && m0.bs.every((x, i) => !i || x.y > m0.bs[i - 1].y),
      m0.bs.map((x) => x.text + "@" + x.x + "," + x.y));
    // 🖥 GPU follows Tim's rule (2.754.0): only while Settings ▸ Remote generation ▸ Use remote generation is ticked
    remoteWas = await ev(() => !!(H3RemoteDock.state() || {}).on);
    if (!remoteWas) {
      const g0 = await ev(() => { const x = document.querySelector('#mdCol [data-md="win:rgen"]'); return { d: x.disabled, t: x.title }; });
      check("🖥 GPU with remote generation off: dimmed, and its tooltip says how to turn it on", g0.d && g0.t === "GPU (turn on Settings ▸ Remote generation ▸ Use remote generation)", g0);
      await ev(() => H3RemoteDock.setOn(true)); await p.waitForTimeout(1600);
    }
    const dim = await ev(() => [...document.querySelectorAll("#mdCol .mdbtn")].filter((x) => x.disabled).map((x) => x.dataset.md + "=" + x.title));
    check("with remote generation on, every docker is here - no button dimmed, GPU's tooltip is just GPU", dim.length === 0 && (await ev(() => document.querySelector('#mdCol [data-md="win:rgen"]').title)) === "GPU", dim);
    // each button: click = it shows + lit; click again = hidden + dark (from where each one started)
    const rows = [];
    for (const [id] of WANT) {
      const s0 = await shown(id);
      await p.locator(`#mdCol [data-md="${id}"]`).click(); await settle();
      const a = { s: await shown(id), l: await lit(id) };
      await p.locator(`#mdCol [data-md="${id}"]`).click(); await settle();
      const z = { s: await shown(id), l: await lit(id) };
      rows.push({ id, s0, a, z, ok: a.s === !s0 && a.l === a.s && z.s === s0 && z.l === z.s });
    }
    for (const r of rows) check(`${r.id}: a click ${r.s0 ? "hides" : "shows"} it and the button ${r.s0 ? "goes dark" : "lights"}; again - back, the light follows`, r.ok, r);
    // closed ANOTHER way: the light goes too
    const showIt = async (id) => { if (!(await shown(id))) { await p.locator(`#mdCol [data-md="${id}"]`).click(); await settle(); } };
    await showIt(K.calendar);
    const c1 = await lit(K.calendar);
    await ev(() => document.getElementById("tX_calendardock").click()); await settle();
    check("📅 Calendar hidden with ITS statusbar button: the menu's button goes dark", c1 && !(await shown(K.calendar)) && !(await lit(K.calendar)), { c1 });
    await showIt(K.neg);
    const n1 = await lit(K.neg);
    await ev(() => document.querySelector("#sf-negprompt .sfx").click()); await settle();
    check("⛔ Negative closed with ITS ✕: the menu's button goes dark", n1 && !(await shown(K.neg)) && !(await lit(K.neg)), { n1 });
    await ev(() => SecFloat.show("rgen", true)); await settle();
    const g1 = await lit(K.gpu);
    await ev(() => document.querySelector("#sf-rgen .sfx").click()); await settle();
    check("🖥 GPU shown from elsewhere lights it; closed with its ✕ - dark", g1 && !(await lit(K.gpu)), { g1 });
    await showIt(K.voice);
    const v1 = await lit(K.voice);
    await ev(() => document.getElementById("tVoice").click()); await settle();
    check("🎙 Voice switched off with its statusbar button: dark", v1 && !(await shown(K.voice)) && !(await lit(K.voice)), { v1 });
    // ☰ hides / shows the menu docker
    await p.locator("#tMenu").click(); await settle();
    const h = await ev(() => document.getElementById("sf-menudock").classList.contains("sf-hidden") && !document.getElementById("tMenu").classList.contains("on"));
    await p.locator("#tMenu").click(); await settle();
    const s = await ev(() => !document.getElementById("sf-menudock").classList.contains("sf-hidden") && document.getElementById("tMenu").classList.contains("on"));
    check("☰ in the statusbar hides the menu docker and shows it again", h && s, { h, s });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  // put every docker back as it was
  try { if (before) for (const [id, was] of before) { if (was === null) continue; if ((await shown(id)) !== was) { await ev((i) => H3MenuDock.toggle(i), id); await settle(); } } } catch (e) { /* the page went */ }
  try { if (remoteWas === false) { await ev(() => H3RemoteDock.setOn(false)); await p.waitForTimeout(800); } } catch (e) { /* the page went */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
