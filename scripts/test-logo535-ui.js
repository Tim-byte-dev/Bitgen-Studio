#!/usr/bin/env node
/* bitGen Studio 3.535.0 against the RUNNING app (+ a real browser): 🎨 KEVIN PUTS TIM'S OWN LOGO ON, IN GOLD - Tim (24 Dec, verbatim): "i asked kevin to add the logo, i
 * don't think kevin can see the reference pictures...". The logo (white lines with a glow on black, as his) goes into the reference docker through the file chooser,
 * nothing written under it; Kevin's real 🎯 job with no LLM and a stand-in render. SHOTS=folder keeps the pictures to look at. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", SHOTS = process.env.SHOTS || "";
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1300))); } };
(async () => {
  const BGI = await require("./bgikeep").snap(URL_), DTH = require("../lib/designTheme").snapshot(require("../lib/core"));
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1500, height: 950 } }), errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const asked = [], started = {}, pdfs = [], NAME = "t535pic_logo_" + process.pid + ".png", png = path.join(os.tmpdir(), NAME); let PNG = null;
  await p.route("**/api/genimage", (r) => { asked.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ json: { ok: true, id: "j535_" + asked.length } }); });
  await p.route(/\/api\/jobs\/j535_\d+$/, (r) => { const id = r.request().url().split("/").pop(); started[id] = started[id] || Date.now(); const over = Date.now() - started[id] > 1500; r.fulfill({ json: { id, status: over ? "done" : "running", mode: "image", output: over ? "p535.png" : "", outputs: over ? ["p535.png"] : [], log: [] } }); });
  await p.route("**/outputs/p535.png*", (r) => r.fulfill({ contentType: "image/png", body: PNG }));
  const ev = (fn, a) => p.evaluate(fn, a);
  const run = (goal, edit) => ev(async ([g, e]) => { const out = await Promise.race([window.H3Goal.run(g, { who: "Kevin", char: "nobody535", edit: e || null }), new Promise((r) => setTimeout(() => r("TIMEOUT"), 90000))]); const C = [...document.querySelectorAll(".goalcard")].pop(); return { out, steps: [...C.querySelectorAll(".gstep")].map((x) => x.innerText) }; }, [goal, edit]);
  const shot = async (n) => { if (!SHOTS) return; const u = await ev(() => { const E = window.imageEditorInstance.E, S = E.S, k = E.D.render({ w: S.w, h: S.h, layers: S.layers }, E.docEnv()), f = 900 / Math.max(S.w, S.h), o = document.createElement("canvas"); o.width = S.w * f; o.height = S.h * f; const g = o.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(k, 0, 0, o.width, o.height); return o.toDataURL("image/png"); }); fs.writeFileSync(path.join(SHOTS, n + ".png"), Buffer.from(u.split(",")[1], "base64")); };
  // the logo layer: his picture? its middle (on the mark), its corner (the ground), as drawn on the page
  const logo = () => ev(() => { const E = window.imageEditorInstance.E, S = E.S, L = S.layers.filter((l) => /logo/i.test(l.name)); if (!L.length) return { n: 0, layers: S.layers.length }; const l = L[0], x = window.PCProof.alphaBox(l.canvas, 1), k = E.D.render({ w: S.w, h: S.h, layers: S.layers }, E.docEnv()).getContext("2d"), a = l.canvas.getContext("2d"), px = (g, u, v) => Array.from(g.getImageData(Math.round(x.x + x.w * u), Math.round(x.y + x.h * v), 1, 1).data);
    return { n: L.length, from: l.from || "", box: x, mid: px(k, 0.5, 0.5), a: [px(a, 0.5, 0.5)[3], px(a, 0.04, 0.04)[3]], styles: Object.keys(l.styles || {}), layers: S.layers.length }; });
  const pieces = () => ev(async () => (await (await fetch("/api/design/pieces")).json()).pieces), pdf = (r) => (/print PDF: (.+?\.pdf)/.exec(r.steps.join("\n")) || [])[1], ref = (q) => ({ id: q.id, bgi: q.bgi, title: q.title, print: true });
  const seen = () => ev(async () => (await fetch("/api/characters/refdocker")).json()), xOut = async () => { for (let k = 0; k < 6; k++) { const i = await ev(() => refs.findIndex((r) => r.file && /^t535pic_/.test(r.file.name))); if (i < 0) return; await p.locator("#tray .slot:not(.add) .x").nth(i).click(); await p.waitForTimeout(300); } };   // eslint-disable-line no-undef
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Goal && window.PCDesign && window.PCCraft && window.PCPieceEdit && window.mountImageEditor && window.H3RefKeep && window.H3RefKeep.state().ready && document.querySelector("#tray .slot.add"), null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const pics = await ev(() => { const c = document.createElement("canvas"); c.width = c.height = 400; const g = c.getContext("2d"); g.fillStyle = "#1c1a16"; g.fillRect(0, 0, 400, 400); g.shadowColor = "#3aa0ff"; g.shadowBlur = 40; g.fillStyle = "#eef4ff"; g.beginPath(); g.ellipse(130, 200, 70, 110, 0.4, 0, 7); g.ellipse(270, 200, 70, 110, -0.4, 0, 7); g.rect(185, 100, 30, 200); g.fill(); const l = c.toDataURL("image/png"), d = document.createElement("canvas"); d.width = d.height = 320; const h = d.getContext("2d"); h.fillStyle = "#0a1a40"; h.fillRect(0, 0, 320, 320); return [l, d.toDataURL("image/png")]; });
    fs.writeFileSync(png, Buffer.from(pics[0].split(",")[1], "base64")); PNG = Buffer.from(pics[1].split(",")[1], "base64");
    await ev(() => { ensureComfyReady = async () => true; comfyPreflight = async () => null; refreshJobs = async () => {}; if (window.H3ModelsFound) H3ModelsFound.ensure = async () => true; const s = document.getElementById("styleSel"); if (!s.value) { s.add(new Option("s535", "s535")); s.value = "s535"; } for (const f of document.querySelectorAll(".secfloat, .pf-float")) f.style.display = "none"; if (window.FileDialog) window.FileDialog.enabled = false; });   // eslint-disable-line no-undef
    const r1 = await run('A5 flyer for print, bold, title "DESIGN ANYTHING 535", "bitGen Studio", "Video editing, music, sound", tigerart.com.au'); if (pdf(r1)) pdfs.push(pdf(r1)); await p.waitForTimeout(3000); const P1 = (await pieces())[0];
    await ev(() => document.getElementById("tray").scrollIntoView()); await xOut();
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.locator("#tray .slot.add").click()]); await fc.setFiles(png);
    for (let i = 0; i < 20 && !(await seen()).pictures.some((x) => x.file === NAME); i++) await p.waitForTimeout(700);
    const n0 = asked.length, r2 = await run("Change it", Object.assign(ref(P1), { changes: "add this logo to the flyer, make the logo gold" })), l2 = await logo(); if (pdf(r2)) pdfs.push(pdf(r2)); await shot("1-gold");
    check("'add this logo to the flyer, make the logo gold': his own picture from the reference docker is on it - nothing drawn by the AI", /Done/.test(r2.out) && l2.n === 1 && l2.from.includes(NAME) && asked.length === n0, [r2, l2]);
    check("…gold, its black ground and glow gone", l2.a && l2.a[0] > 240 && l2.a[1] < 20 && l2.mid[0] > l2.mid[2] + 50 && l2.mid[0] > 120, l2);
    check("…the print PDF made again", !!pdf(r2), r2.steps);
    // what his own look did on 24 Dec: "I'll recolour it to a warm gold" as a prompt for a new picture
    const fix = await ev(async (ops) => { const E = window.imageEditorInstance.E; return (await window.PCPieceEdit.apply(E, ops)).did; }, require("../lib/designEdit").clean([{ layer: "Logo", picture: "a metallic gold logo on white" }], await ev(() => window.PCPieceEdit.view(window.imageEditorInstance.E)), { changes: "I'll recolour it to a warm gold", pictures: [] })), l3 = await logo();
    check("his 'recolour it to a warm gold' leaves it his logo", asked.length === n0 && l3.from === l2.from && l3.n === 1 && l3.mid[0] > l3.mid[2] + 50, [fix, l3]);
    const r4 = await run("Change it", Object.assign(ref(P1), { changes: "make the logo white and move the logo down", print: false })), l4 = await logo(); await shot("2-white");
    check("'make the logo white and move the logo down'", l4.mid.slice(0, 3).every((v) => v > 235) && l4.box.y > l3.box.y + 20 && l4.from === l2.from, [r4.steps, l4]);
    await ev(async () => { const E = window.imageEditorInstance.E; await new Promise((r) => setTimeout(r, 2500)); E.docs.closeNow(E.docs.live()); }); const r5 = await run("Change it", Object.assign(ref(P1), { changes: "make the logo gold", print: false })), l5 = await logo();
    check("closed and opened again: still known as his, gold again", l5.from === l2.from && l5.mid[0] > l5.mid[2] + 50 && asked.length === n0, [r5.steps, l5]);
    // a flyer with an AI logo on it, as his is now
    const fake = await ev(async () => { const E = window.imageEditorInstance.E, L = E.S.layers.find((x) => /logo/i.test(x.name)); delete L.from; L.styles = null; const g = L.canvas.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(60, 60, 200, 200); L.ver++; await E.bgi.save(); return L.name; });
    const r6 = await run("Change it", Object.assign(ref(P1), { changes: "use my real logo, in gold", print: false })), l6 = await logo();
    check("a made-up logo on it: 'use my real logo, in gold' puts his in its place", fake === "Logo" && l6.from.includes(NAME) && l6.a[1] < 20 && l6.n === 1, [r6.steps, l6]);
    // a new design with it
    const r7 = await run('A5 flyer, bold, title "OPEN DAY 535", "Sat 20 Dec", my logo in gold'), l7 = await logo(); await shot("3-new");
    check("a new flyer 'my logo in gold': there from the start", /Done/.test(r7.out) && l7.from.includes(NAME) && l7.mid[0] > l7.mid[2] + 50, [r7.steps, l7]);
    // whose piece
    const P7 = (await pieces())[0], tag = await ev(async (id) => { await fetch("/api/director/job", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Jason Lee", brief: "x", st: "made", piece: id }) }); return (await (await fetch("/api/design/pieces")).json()).pieces.find((q) => q.id === id); }, P7.id);
    check("a piece the director asked for is kept as his", tag.by === "Jason Lee", tag);
    // the proof: a rule through a title of two lines, a placeholder
    const q = await ev(async (pic) => { const E = window.imageEditorInstance.E; await window.PCDesign.build(E, { kind: "poster", title: "Rule 535", size: [874, 1240], background: { color: "#101430" }, layers: [{ type: "text", name: "Line", text: "Creative and futuristic design for the digital age", x: 0.1, y: 0.3, w: 0.8, size: 0.05, font: "Arial", color: "#ffffff", align: "center" }, { type: "shape", name: "Rule", shape: "line", x: 0.35, y: 0.385, w: 0.3, h: 0, stroke: { color: "#22ddff", width: 0.003 } }, { type: "text", name: "Contact", text: "[Phone] · [Email]", x: 0.1, y: 0.7, w: 0.8, size: 0.03, font: "Arial", color: "#ffffff", align: "center" }] }, { keep: false, generate: false }); void pic; const S = E.S, bx = (n) => window.PCProof.alphaBox(S.layers.find((l) => l.name === n).canvas, 1), was = [bx("Line"), bx("Rule")], r = await window.PCProof.proof(E, { fix: true }); return { was, now: [bx("Line"), bx("Rule")], r }; }, "");
    check("the proof: a rule that runs through the words is put under them, what is still a placeholder is said", q.was[1].y > q.was[0].y && q.was[1].y < q.was[0].y + q.was[0].h && q.now[1].y > q.now[0].y + q.now[0].h && q.r.issues.some((x) => x.kind === "rule" && x.fixed) && q.r.notes.some((n) => /\[Phone\], \[Email\] are still to be filled in/.test(n)), q);
    // the style
    const st = await ev(async () => { const j = await (await fetch("/api/imagestyles")).json().catch(() => ({})); return [...document.querySelectorAll("#styleSel option")].map((o) => o.textContent).filter((t) => /MOSS-Image Edit/.test(t)).concat((j.styles || []).filter((x) => x.name === "MOSS-Image Edit").map((x) => x.workflow)); });
    check("🖼 MOSS-Image Edit is in the styles", st.some((x) => /MOSS-Image Edit/.test(x)), st);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { await xOut(); for (let i = 0; i < 20 && (await seen()).pictures.some((x) => x.file === NAME); i++) await p.waitForTimeout(700); } catch (e) { /* gone */ }
  await b.close(); try { fs.unlinkSync(png); } catch (e) { /* gone */ }
  for (const f of new Set(pdfs)) { try { fs.unlinkSync(path.join(__dirname, "..", "projects", "default", "dtp", f)); } catch (e) { /* gone */ } }
  BGI.put(); DTH.put();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
