#!/usr/bin/env node
/* bitGen Studio 3.107.0 against the RUNNING app (+ a real browser): Layer ▸ ✨ Vector From Words - the words go to
 * POST /api/genimage (the kind's words + what not to draw, the prompt docker's image style), the job is followed, the
 * picture traced into a group "✨ <words>" (no page = a white page of its size), the picture kept hidden under it; several
 * = pick one or ▦ All side by side; Line drawing = centrelines, Silhouette = one black shape; a failed job says why.
 * The image model is stood in for by routes in the browser (/api/genimage, /api/jobs/<id>, /outputs/<png>).
 * Screenshot /tmp/t2v3107.png */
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
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.trace && window.imageEditorInstance.E.trace.fromWords, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(800);
    /* the stand-in pictures, drawn in the page */
    const pics = await ev(() => {
      const mk = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); f(g); return c.toDataURL("image/png").split(",")[1]; };
      return {
        logo: mk(512, 512, (g) => { g.fillStyle = "#e0402a"; g.beginPath(); g.arc(256, 256, 180, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(256, 256, 80, 0, 7); g.fill(); g.fillStyle = "#1f5fc8"; g.fillRect(226, 60, 60, 60); }),
        tri: mk(512, 512, (g) => { g.fillStyle = "#2a9a3a"; g.beginPath(); g.moveTo(256, 60); g.lineTo(450, 440); g.lineTo(62, 440); g.closePath(); g.fill(); }),
        line: mk(512, 512, (g) => { g.strokeStyle = "#000"; g.lineWidth = 6; g.beginPath(); g.moveTo(60, 100); g.lineTo(450, 120); g.moveTo(100, 400); g.lineTo(400, 250); g.stroke(); }),
        sil: mk(512, 512, (g) => { g.fillStyle = "#000"; g.beginPath(); g.ellipse(256, 300, 150, 120, 0, 0, 7); g.fill(); g.beginPath(); g.arc(256, 150, 70, 0, 7); g.fill(); }),
      };
    });
    const bodies = []; let plan = { outs: ["logo"], status: "done" };
    await p.route("**/api/genimage", async (r) => { bodies.push(JSON.parse(r.request().postData() || "{}")); await r.fulfill({ contentType: "application/json", body: JSON.stringify({ id: "t2v" + bodies.length, status: "queued" }) }); });
    await p.route(/\/api\/jobs\/t2v\d+$/, async (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(plan.status === "done" ? { status: "done", outputs: plan.outs.map((k) => "t2v-" + k + ".png") } : { status: "error", error: "out of memory on the GPU" }) }));
    await p.route(/\/outputs\/t2v-(\w+)\.png/, async (r) => { const k = /t2v-(\w+)\.png/.exec(r.request().url())[1]; await r.fulfill({ contentType: "image/png", body: Buffer.from(pics[k], "base64") }); });
    await ev(() => {
      window.H3PodRoute = window.H3PodRoute || {}; window.H3PodRoute.ready = async () => true;   // no ComfyUI here: the routes above stand in
      const s = document.getElementById("styleSel"); if (s && ![...s.options].some((o) => o.value === "t2vtest")) { const o = document.createElement("option"); o.value = "t2vtest"; o.textContent = "Test flat style"; s.appendChild(o); } if (s) s.value = "t2vtest";
      const B = window.H3Busy; window.__waits = []; if (B && B.jobWait) { const w0 = B.jobWait; B.jobWait = (id) => { window.__waits.push(id); return w0(id); }; }
    });
    // 1. the menu and the dialog
    const menu = await ev(() => window.imageEditorInstance.E.ui.MENUS.find(([x]) => x === "Layer")[1].includes("layer.tracewords"));
    await ev(() => window.imageEditorInstance.E.trace.wordsDialog());
    const dlg = await ev(() => ({ kinds: [...document.getElementById("t2vKind").options].map((o) => o.value).join(), style: document.getElementById("pcT2VDlg").textContent.includes("Test flat style") }));
    check("Layer ▸ ✨ Vector From Words…: kinds Logo / Icon / Illustration / Line drawing / Silhouette; drawn with the prompt docker's style", menu && dlg.kinds === "logo,icon,illustration,line,silhouette" && dlg.style, { menu, dlg });
    await ev(() => document.getElementById("pcT2VDlg").remove());
    // 2. no page open: words -> a new white page of the picture's size, the logo traced, the picture kept hidden
    await ev(() => window.imageEditorInstance.E.blankDoc());
    const r1 = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S;
      const gs = await E.trace.fromWords({ text: "a fox head for a coffee shop", kind: "logo", count: 1, shape: "square", keep: true });
      const G = gs && gs[0], kids = G ? S.layers.filter((l) => l.parent === G.id) : [], pic = S.layers.find((l) => /^✨ picture:/.test(l.name));
      return { n: gs && gs.length, name: G && G.name, w: S.w, h: S.h, kids: kids.map((l) => l.type + ":" + (l.shape && l.shape.fill)), pic: !!pic && pic.visible === false, picBelow: pic && S.layers.indexOf(pic) < S.layers.indexOf(G), waits: window.__waits.length, undo: S.undo.length };
    });
    const bd = bodies[0] || {};
    check("the words go to /api/genimage with the logo words and what not to draw (photo, gradient, text …), the style, 1024 × 1024, one", /a fox head for a coffee shop/.test(bd.prompt) && /flat vector/.test(bd.prompt) && /white background/.test(bd.prompt) && /gradient/.test(bd.negative) && /text/.test(bd.negative) && bd.style_id === "t2vtest" && bd.width === 1024 && bd.height === 1024 && bd.batch === 1, bd);
    check("the busy pill follows the job (H3Busy.jobWait)", r1.waits >= 1, r1);
    check("no page open: a white page of the picture's size; a group “✨ a fox head …” of filled shapes (red, blue - no white); the picture kept hidden under it", r1.n === 1 && /^✨ a fox head/.test(r1.name) && r1.w === 512 && r1.h === 512 && r1.kids.length >= 2 && r1.kids.every((k) => /^shape:#/.test(k)) && r1.kids.some((k) => /#e/.test(k) || /#d/.test(k)) && !r1.kids.some((k) => /#f[a-f0-9]f[a-f0-9]f/.test(k)) && r1.pic && r1.picBelow, r1);
    const px = await ev(() => { const g = window.imageEditorInstance.E.flatten().getContext("2d"), at = (x, y) => [...g.getImageData(x, y, 1, 1).data]; return { ring: at(256, 130), hole: at(256, 256), box: at(256, 90) }; });
    check("…drawn right: the ring red with its hole open, the square blue", px.ring[0] > 180 && px.ring[2] < 90 && px.hole[0] > 230 && px.hole[2] > 230 && px.box[2] > 150 && px.box[0] < 90, px);
    await p.screenshot({ path: "/tmp/t2v3107.png" });
    const u = await ev(() => { const E = window.imageEditorInstance.E, S = E.S; E.undo(); return { g: S.layers.some((l) => /^✨/.test(l.name)) }; });
    check("one undo takes the shapes and the kept picture away", !u.g, u);
    // 3. two at once on an open page: ▦ All side by side
    await ev(() => { const E = window.imageEditorInstance.E; E.openDoc(1200, 600, "t2v-page.png", (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 1200, 600); }); });
    plan = { outs: ["logo", "tri"], status: "done" };
    const r2 = await ev(async () => {
      const E = window.imageEditorInstance.E, S = E.S, D = window.PCDoc;
      const gs = await E.trace.fromWords({ text: "two badges", kind: "icon", count: 2, keep: false, pickFn: async (urls) => urls });
      const boxOf = (G) => { const ks = S.layers.filter((l) => l.parent === G.id); let x0 = 1e9, x1 = -1e9; ks.forEach((l) => l.shape.path.subs.forEach((s) => s.pts.forEach((q) => { const x = q.x != null ? q.x : q[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }))); return [Math.round(x0), Math.round(x1)]; };
      return { n: gs.length, a: boxOf(gs[0]), b: boxOf(gs[1]), green: S.layers.some((l) => l.shape && /^#[0-4][0-9a-f]9/.test(l.shape.fill)), kept: S.layers.some((l) => /^✨ picture:/.test(l.name)) };
    });
    check("2 at once (batch 2), ▦ All: two groups side by side on the page (left half, right half), nothing kept", bodies[1] && bodies[1].batch === 2 && r2.n === 2 && r2.a[1] <= 600 && r2.b[0] >= 600 && r2.green && !r2.kept, { body: bodies[1] && bodies[1].batch, r2 });
    // 4. line drawing -> centrelines; silhouette -> one black shape
    plan = { outs: ["line"], status: "done" };
    const r3 = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S; const gs = await E.trace.fromWords({ text: "a mountain road", kind: "line", keep: false }); const ks = S.layers.filter((l) => l.parent === gs[0].id); return ks.map((l) => ({ stroke: l.shape.strokeOn, fill: l.shape.fillOn, n: l.shape.path.subs.length })); });
    check("Line drawing: black line art words; traced as centreline strokes (no fill)", /black line art/.test(bodies[2].prompt) && r3.length === 1 && r3[0].stroke && !r3[0].fill && r3[0].n >= 2, { r3, prompt: bodies[2].prompt });
    plan = { outs: ["sil"], status: "done" };
    const r4 = await ev(async () => { const E = window.imageEditorInstance.E, S = E.S; const gs = await E.trace.fromWords({ text: "a cat", kind: "silhouette", keep: false }); const ks = S.layers.filter((l) => l.parent === gs[0].id); return ks.map((l) => l.shape.fill); });
    check("Silhouette: solid black words; traced as one black shape", /silhouette/.test(bodies[3].prompt) && r4.length === 1 && r4[0] === "#000000", r4);
    // 5. the dialog: 2 drawn, the thumbnails, a click traces that one and the dialog closes
    plan = { outs: ["tri", "logo"], status: "done" };
    await ev(() => { const E = window.imageEditorInstance.E; E.trace.wordsDialog(); const $ = (i) => document.getElementById(i); $("t2vText").value = "a green tent"; $("t2vKind").value = "logo"; $("t2vCount").value = "2"; $("t2vKeep").checked = false; $("t2vGo").click(); });
    await p.waitForSelector("#t2vPicks .t2vPick", { timeout: 30000 });
    const nThumbs = await ev(() => document.querySelectorAll("#t2vPicks .t2vPick").length);
    await p.screenshot({ path: "/tmp/t2v3107-picks.png" });
    await ev(() => document.querySelector('#t2vPicks .t2vPick[data-i="0"]').click());
    await p.waitForFunction(() => !document.getElementById("pcT2VDlg"), null, { timeout: 30000 });
    const r5 = await ev(() => { const S = window.imageEditorInstance.E.S; const gs = S.layers.filter((l) => l.name === "✨ a green tent"); return { n: gs.length, kids: gs[0] ? S.layers.filter((l) => l.parent === gs[0].id).map((l) => l.shape.fill) : [] }; });
    check("the dialog: two thumbnails; clicking the first traces only it (the green one) and closes", nThumbs === 2 && r5.n === 1 && r5.kids.length >= 1 && r5.kids.every((c) => /^#[0-4][0-9a-f]/.test(c)), { nThumbs, r5 });
    // 6. a failed job: the dialog says why, nothing added
    plan = { outs: [], status: "error" };
    const n0 = await ev(() => window.imageEditorInstance.E.S.layers.length);
    await ev(() => { window.imageEditorInstance.E.trace.wordsDialog(); const $ = (i) => document.getElementById(i); $("t2vText").value = "a broken one"; $("t2vCount").value = "1"; $("t2vGo").click(); });
    await p.waitForFunction(() => /out of memory/.test((document.getElementById("t2vStat") || {}).textContent || ""), null, { timeout: 30000 });
    const r6 = await ev(() => ({ n: window.imageEditorInstance.E.S.layers.length, open: !!document.getElementById("pcT2VDlg") }));
    check("a failed picture: the dialog stays open and says why (the job's error); nothing added", r6.n === n0 && r6.open, r6);
    await ev(() => document.getElementById("pcT2VDlg") && document.getElementById("pcT2VDlg").remove());
    // 7. no words / no style: says so, no request
    const nb = bodies.length;
    const r7 = await ev(async () => { const E = window.imageEditorInstance.E; await E.trace.fromWords({ text: "x", kind: "logo", style: "" }); const s = document.getElementById("styleSel"); const v = s.value; s.value = ""; await E.trace.fromWords({ text: "y", kind: "logo" }); const e = E.trace.lastError; s.value = v; return e; });
    check("no image style picked: says to pick one in the prompt docker, nothing sent", /image style/.test(r7) && bodies.length === nb + 1, { r7, sent: bodies.length - nb });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + (e.stack || e.message)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
