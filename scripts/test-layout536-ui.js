#!/usr/bin/env node
/* bitGen Studio 3.536.0 against the RUNNING app (+ a real browser): 🧭 A PICTURE FROM SHAPES - Tim (24 Dec, verbatim): "can we use shapes in image editor to tell moss
 * where things are placed?" A new picture, two shapes drawn with the mouse and a text, the dialog, a stand-in render. SHOTS=folder keeps pictures to look at. */
"use strict";
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", SHOTS = process.env.SHOTS || "";
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1300))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const BGI = await require("./bgikeep").snap(URL_), b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1700, height: 1000 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const asked = [], started = {}; let PNG = null, failNext = 0;
  await p.route("**/api/genimage", (r) => { asked.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ json: { ok: true, id: "j536_" + asked.length } }); });
  await p.route(/\/api\/jobs\/j536_\d+$/, (r) => { const id = r.request().url().split("/").pop(); started[id] = started[id] || Date.now(); const over = Date.now() - started[id] > 1500, bad = failNext && id === "j536_" + failNext; r.fulfill({ json: { id, status: !over ? "running" : bad ? "error" : "done", mode: "image", output: over && !bad ? "p536.png" : "", outputs: over && !bad ? ["p536.png"] : [], log: [] } }); });
  await p.route("**/outputs/p536.png*", (r) => r.fulfill({ contentType: "image/png", body: PNG }));
  await p.route("**/api/moss/layout/words", (r) => { const l = JSON.parse(r.request().postData()).layout; r.fulfill({ json: { ok: true, caption: "A bright day by the sea.", items: l.items.map((q) => (q.kind === "clear" ? "" : q.say + ", in full")) } }); });
  const ev = (fn, a) => p.evaluate(fn, a), wait = (fn, ms) => p.waitForFunction(fn, null, { timeout: ms || 20000 });
  const info = () => ev(() => { const S = window.imageEditorInstance.E.S; return S.layers.map((l) => ({ id: l.id, name: l.name, type: l.type, on: l.visible !== false, say: l.say, kind: l.sayKind, box: l.canvas ? window.PCProof.alphaBox(l.canvas, 2) : null })); });
  const settle = () => ev(() => window.PCDesign.settled(window.imageEditorInstance.E, { ms: 30000 }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.PCDesign && window.PCLayout && window.mountImageEditor && window.H3AppTools && typeof styleList !== "undefined" && styleList.length, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    PNG = Buffer.from((await ev(() => { const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#1ea04a"; g.fillRect(0, 0, 600, 800); return c.toDataURL("image/png"); })).split(",")[1], "base64");
    const ST = await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; refreshJobs = async () => {}; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; for (const f of document.querySelectorAll(".secfloat, .pf-float")) f.style.display = "none"; const other = styleList.find((s) => s.arch !== "moss" && s.kind !== "music"), sel = document.getElementById("styleSel"); if (other) { if (![...sel.options].some((o) => o.value === other.id)) sel.add(new Option(other.name, other.id)); sel.value = other.id; } return { picked: sel.value, moss: (styleList.find((s) => s.name === "MOSS-Image") || {}).id }; });   // eslint-disable-line no-undef
    await p.route("**/api/agent/answer", (r) => r.fulfill({ json: { ok: true } })); await ev(() => window.H3AppTools.run({ id: "x536", action: { do: "editor_new", width: 900, height: 1200 } })); await wait(() => window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.S.w === 900); await ev(() => { const d = document.getElementById("imageeditdock"), E = window.imageEditorInstance.E; if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); E.setFull(true); E.S.userView = false; E.fitView(); }); await p.waitForTimeout(900);   // eslint-disable-line no-undef
    // two shapes with the mouse
    const at = (x, y) => ev(([X, Y]) => { const z = window.imageEditorInstance.E.S.zoom, r = document.getElementById("kxPaper").getBoundingClientRect(); return [r.left + X * z, r.top + Y * z]; }, [x, y]);
    const draw = async (tool, x0, y0, x1, y1) => { await ev((t) => window.imageEditorInstance.E.setTool(t), tool); const [a, c] = await at(x0, y0), [d, e] = await at(x1, y1); await p.mouse.move(a, c); await p.mouse.down(); await p.mouse.move((a + d) / 2, (c + e) / 2, { steps: 4 }); await p.mouse.move(d, e, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(250); };
    const tools = await ev(() => { const E = window.imageEditorInstance.E; return Object.keys(E.tools || {}).filter((k) => /shape|rect|ellip/i.test(k)); });
    await draw("crect", 90, 600, 540, 1000); await draw("cellipse", 600, 300, 840, 1000);
    let L = await info(), SH = L.filter((l) => l.type === "shape");
    if (SH.length !== 2) console.log("tools", tools, L);
    await ev(() => { const E = window.imageEditorInstance.E, T = E.makeLayer("Title", E.S.w, E.S.h, "text"); T.text = Object.assign({}, window.PCDoc.TEXT_DEFAULT, { str: "OPEN DAY", x: 450, y: 60, size: 120, font: "Arial", weight: 700, color: "#ffffff", align: "center" }); E.structOp("text", () => { E.S.layers.push(T); E.S.active = E.S.layers.length - 1; }); window.PCDoc.rasterize(T); E.S.picks = []; E.refresh(); });
    await ev(() => window.imageEditorInstance.E.ui.run("layer.layoutpic")); await p.waitForSelector(".kxdlg #lyRows"); const D = await ev(() => [...document.querySelectorAll(".lyrow")].map((r) => ({ kind: r.querySelector(".lyKind").value, say: r.querySelector(".lySay").value, on: r.querySelector(".lyOn").checked, t: r.textContent.includes("OPEN DAY") })));
    check("Layer ▸ 🧭 Picture from Shapes: the two shapes drawn and the text are listed, the letters already described", SH.length === 2 && D.length === 3 && D.every((r) => r.on) && D[0].say === "" && D[2].kind === "text" && D[2].t && /bold white uppercase sans-serif/.test(D[2].say), D);
    await p.click(".kxdlg .ok"); const stay = await ev(() => !!document.querySelector(".kxdlg #lyRows") && document.getElementById("lyNote").textContent);
    check("a shape without words: asked for, nothing sent", /say what goes in this shape/.test(stay || "") && asked.length === 0, stay);
    await p.fill("#lyAll", "a beach in summer"); const say = p.locator(".lyrow .lySay"); await say.nth(0).fill("a red vintage car"); await say.nth(1).fill("a woman in a yellow raincoat"); await p.locator(".lyrow .lyKind").nth(1).selectOption("character");
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "dialog.png") });
    await p.click("#lyLlm"); await wait(() => /written/.test(document.getElementById("lyNote").textContent)); const W = await ev(() => [document.getElementById("lyAll").value, ...[...document.querySelectorAll(".lySay")].map((t) => t.value)]);
    check("✨ Write it out fills each box in", W[0] === "A bright day by the sea." && W[1] === "a red vintage car, in full" && W[2] === "a woman in a yellow raincoat, in full", W);
    await p.click(".kxdlg .ok"); const s1 = await settle(); await p.waitForTimeout(500); L = await info(); const A = asked[0] || {}, it = (A.layout || {}).items || [], near = (q, w) => q && q.box.every((v, i) => Math.abs(v - w[i]) < 0.02), pic = L.find((l) => l.name === "Picture from shapes");
    check("sent to MOSS-Image though another style is picked in the prompt docker, in the page's shape, none of your reference pictures", asked.length === 1 && A.style_id === ST.moss && ST.moss !== ST.picked && Math.abs(A.width / A.height - 0.75) < 0.03 && !A.images && (await ev(() => document.getElementById("styleSel").value)) === ST.picked, [A.style_id, ST, A.width, A.height]);
    check("each thing at its shape's place", it.length === 3 && near(it[0], [0.1, 0.5, 0.5, 0.333]) && near(it[1], [0.667, 0.25, 0.267, 0.583]) && it[1].kind === "character" && it[2].text === "OPEN DAY" && it[2].box[1] < 0.1, it);
    check("the picture is in a new layer under the shapes; the shapes hide, their words kept", !s1.left.length && !s1.lost.length && pic && pic.box && pic.box.w > 880 && pic.box.h > 1180 && L.indexOf(pic) < L.findIndex((l) => l.type === "shape") && L.filter((l) => l.type !== "pixel").every((l) => !l.on) && L.find((l) => l.say === "a red vintage car, in full"), L);
    await ev(() => window.imageEditorInstance.E.ui.run("layer.layoutshow")); const L2 = await info(); await ev(() => window.imageEditorInstance.E.ui.run("layer.layoutshow")); const L3 = await info();
    check("👁 Show / Hide the Layout Shapes", L2.filter((l) => l.type !== "pixel").every((l) => l.on) && L3.filter((l) => l.type !== "pixel").every((l) => !l.on), [L2, L3]);
    // moved, again, with the live text kept on top
    await ev(() => { const E = window.imageEditorInstance.E, s = E.S.layers.find((l) => l.type === "shape"); E.ui.run("layer.layoutshow"); s.shape = Object.assign({}, s.shape, { x: s.shape.x + 90 }); window.PCDoc.rasterize(s); E.ui.run("layer.layoutpic"); }); await p.waitForSelector(".kxdlg #lyRows"); const keep = await ev(() => [document.getElementById("lyAll").value, document.querySelector(".lySay").value]);
    await p.locator(".lyrow .lyKind").nth(2).selectOption("clear"); await p.click(".kxdlg .ok"); await settle(); await p.waitForTimeout(500); const L4 = await info(), B = (asked[1] || { layout: { items: [] } }).layout.items;
    check("a shape moved and made again: the words are still there, the new place is sent; 'keep it clear' leaves room and the live text stays on top", keep[0] === "A bright day by the sea." && /red vintage car/.test(keep[1]) && near(B[0], [0.2, 0.5, 0.5, 0.333]) && B[2].kind === "clear" && !B[2].text && L4.find((l) => l.name === "Title").on && L4.filter((l) => l.type === "shape").every((l) => !l.on) && L4.filter((l) => l.name === "Picture from shapes").length === 2, [keep, B, L4]);
    // kept in the project file
    const again = await ev(async () => { const E = window.imageEditorInstance.E; E.S.name = "layout536"; const j = await E.bgi.save(); E.docs.closeNow(E.docs.live()); await window.PCPieceEdit.open(E, { bgi: j.name, fresh: true }); return E.S.layers.map((l) => l.say).filter(Boolean); });
    check("saved and opened again: the words are on the shapes", again.includes("a red vintage car, in full"), again);
    const none = await ev(() => { const was = styleList; styleList = was.filter((s) => s.arch !== "moss"); const E = window.imageEditorInstance.E, n = E.S.layers.length; E.layoutPic.run({ layout: { caption: "", items: [{ kind: "object", say: "x", box: [0, 0, 1, 1] }] }, ids: [], hide: false }); styleList = was; return [n, E.S.layers.length]; });   // eslint-disable-line no-undef
    check("no MOSS-Image style: nothing is added", none[0] === none[1], none);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close(); BGI.put(); void failNext;
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
