#!/usr/bin/env node
/* bitGen Studio 3.240.0 in a REAL browser: ONE ✨ website prompt for both web editors, on the project's www folder -
 * the 🌐 Web editor docker's prompt saves into www (↶ Undo too), the image editor's 🌐 Web View has the same prompt along its foot
 * (its www page, 👁 the LIVE page - its scripts run), a change made in one shows in the other, a www picture edited in the image
 * editor and saved back, the prompt docker's "build me a website …" handed to the Web editor (the prompt docker closed, the words in
 * the Web editor's prompt, the build started), File ▸ Build Me a Website = the Web View prompt's 🌐 New site.
 * Tim: "can we simplify the web editor add a prompt input to the bottom of the web editor … the image editor doesn't use the same
 * folder to store the files and the output is not dynamic" -> "both … should work the same, with the same files/folders etc" +
 * "prompt docker build me a website or new site or website: should open webdocker and start building the website …".
 * The LLM is a stand-in (page.route). Against the running app (H3_URL, default :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "e2e_web3240";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 300)));
  const ev = (f, a) => p.evaluate(f, a);
  const pd = path.join(ROOT, "projects", P), www = (f) => path.join(pd, "www", f);
  let edits = 0, creates = 0;
  try {
    let prevProj = null; try { prevProj = (await (await fetch(URL_ + "api/projects/current")).json()).name || null; } catch { /* fine */ }
    await post("/api/projects/load", { name: P });
    await post("/api/web/create", {});
    // a picture in the site (a 40 x 30 blue PNG)
    const png = "iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAALElEQVR4nO3NMQ0AAAgDsClBCf6DLGTA0aR/Uz0nIhaLxWKxWCwWi8Xiv/EC54pPrIyJFjEAAAAASUVORK5CYII=";
    const up = await post("/api/web/upload", { path: "images/pic.png", b64: png });
    check("setup: a scratch project with a www folder and images/pic.png", fs.existsSync(www("index.html")) && up.size > 0, up);
    // the stand-in LLM: ✎ adds a paragraph + a script that marks the page (the live preview must run it)
    await p.route(/\/api\/web\/ai\/edit$/, async (r) => {
      const s = JSON.parse(r.request().postData()); edits++;
      const add = `<p id="ai${edits}">From the AI ${edits}</p><script>document.body.setAttribute("data-js", "ran${edits}")</script>`;
      const text = s.text.replace(/<\/body>/i, add + "</body>");
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text, part: text, a: 0, b: text.length, kind: "html", added: 1, removed: 0 }) });
    });
    await p.route(/\/api\/web\/ai\/create$/, async (r) => {
      const s = JSON.parse(r.request().postData()); creates++;
      fs.writeFileSync(www("index.html"), `<!DOCTYPE html><html><head><title>${s.ask.slice(0, 120)}</title></head><body><h1 id="made">${s.kind} ${creates}</h1></body></html>`);
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ files: [{ path: "index.html", was: "replaced" }], open: "index.html", linked: [], asked: s }) });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Web && window.WbAi && window.WbAi.bar && window.H3WebPrompt && window.imageEditorInstance && window.imageEditorInstance.E && window.imageEditorInstance.E.www, null, { timeout: 60000 });
    await p.waitForTimeout(600);

    /* 1 the Web editor docker: its prompt saves into www */
    await ev(() => H3Web.show()); await p.waitForTimeout(500);
    await ev(() => H3Web.refresh()); await ev(() => H3Web.open("index.html")); await ev(() => H3Web.tab("code")); await p.waitForTimeout(300);
    const d0 = await ev(() => ({ bar: !!document.getElementById("wbAi") && !!document.getElementById("wbAiAsk"), modes: [...document.querySelectorAll("#wbAiMode option")].map((o) => o.value) }));
    check("the Web editor docker: the ✨ prompt at its foot (✎ / ＋ / 🌐)", d0.bar && d0.modes.join() === "edit,page,site", d0);
    await ev(() => { const m = document.getElementById("wbAiMode"); m.value = "edit"; m.dispatchEvent(new Event("change")); });
    await p.fill("#wbAiAsk", "add a line"); await p.press("#wbAiAsk", "Enter");
    await p.waitForFunction(() => /saved into www/.test(document.getElementById("wbAiOut").textContent), null, { timeout: 15000 }).catch(() => {});
    const d1 = await ev(() => ({ out: document.getElementById("wbAiOut").textContent, dirty: H3Web.state().dirty, has: /id="ai1"/.test(H3Web.currentText()), undo: !document.getElementById("wbAiUndo").hidden }));
    check("✨ Change: saved into www at once (the file on disk has it, the editor too, nothing unsaved), ↶ Undo offered", /id="ai1"/.test(fs.readFileSync(www("index.html"), "utf8")) && d1.has && !d1.dirty && d1.undo, d1);
    await p.click("#wbAiUndo"); await p.waitForTimeout(800);
    check("↶ Undo: the file on disk as it was (saved), the editor too", !/id="ai1"/.test(fs.readFileSync(www("index.html"), "utf8")) && await ev(() => !/id="ai1"/.test(H3Web.currentText()) && !H3Web.state().dirty));

    /* 2 the image editor's Web View: the same prompt, the same file, the live page */
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); if (d.classList.contains("collapsed")) toggleCollapse("imageeditdock"); });
    await ev(() => window.imageEditorInstance.E.setFull(true)); await p.waitForTimeout(500);
    await ev(() => window.imageEditorInstance.E.views.apply("web")); await p.waitForTimeout(1500);
    const v0 = await ev(() => { const b = document.getElementById("pcWebBar"); return { shown: !!b && b.style.display !== "none" && b.offsetHeight > 30, pages: [...document.querySelectorAll("#pcWbPage option")].map((o) => o.value), pics: [...document.querySelectorAll("#pcWbPic option")].map((o) => o.value).filter(Boolean), prompt: !!document.getElementById("wvAiAsk") }; });
    check("🌐 Web View: the bar along the canvas foot - the www pages, the pictures, the same ✨ prompt", v0.shown && v0.pages.includes("index.html") && v0.pics.includes("images/pic.png") && v0.prompt, v0);
    await ev(() => { const m = document.getElementById("wvAiMode"); m.value = "edit"; m.dispatchEvent(new Event("change")); });
    await p.fill("#wvAiAsk", "add a line here too"); await p.press("#wvAiAsk", "Enter");
    await p.waitForFunction(() => /saved into www/.test(document.getElementById("wvAiOut").textContent), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const disk = fs.readFileSync(www("index.html"), "utf8");
    check("its ✨ Change wrote the SAME file (www/index.html)", /id="ai2"/.test(disk), disk.slice(-300));
    const pv = await ev(() => { const v = document.getElementById("pcWebPreview"), f = v && v.querySelector("iframe"); return { shown: !!v && v.style.display !== "none", src: f && f.getAttribute("src"), sb: f && f.getAttribute("sandbox") }; });
    check("… the live page opens in the preview (/web-preview/index.html, scripts on, never same-origin)", pv.shown && /^\/web-preview\/index\.html/.test(pv.src || "") && /allow-scripts/.test(pv.sb) && !/allow-same-origin/.test(pv.sb), pv);
    const fr = p.frames().find((f) => /\/web-preview\/index\.html/.test(f.url()));
    const live = fr ? await fr.evaluate(() => ({ p: !!document.getElementById("ai2"), js: document.body.getAttribute("data-js") })).catch((e) => ({ err: e.message })) : null;
    check("… and it is DYNAMIC: the page's own script ran in it", live && live.p && live.js === "ran2", live);
    await p.screenshot({ path: "/tmp/web3240.png" });
    const d2 = await ev(() => ({ has: /id="ai2"/.test(H3Web.currentText()), dirty: H3Web.state().dirty }));
    check("the Web editor docker follows: its open index.html shows the change (opened again, nothing unsaved)", d2.has && !d2.dirty, d2);
    check("one ↶ Undo list for both: the docker offers it too", await ev(() => !document.getElementById("wbAiUndo").hidden));

    /* 3 a www picture: edited in the image editor, saved back to the same file */
    const before = fs.readFileSync(www("images/pic.png"));
    await ev(() => { const s = document.getElementById("pcWbPic"); s.value = "images/pic.png"; s.dispatchEvent(new Event("change")); });
    await p.waitForFunction(() => window.imageEditorInstance.E.S.wwwPath === "images/pic.png" && window.imageEditorInstance.E.S.w === 40, null, { timeout: 10000 }).catch(() => {});
    const o1 = await ev(() => { const S = window.imageEditorInstance.E.S; return { w: S.w, h: S.h, path: S.wwwPath, name: S.name }; });
    check("🖼 Edit a picture: www/images/pic.png opens as a document that remembers where it came from", o1.w === 40 && o1.h === 30 && o1.path === "images/pic.png", o1);
    await ev(() => { const E = window.imageEditorInstance.E, L = E.layer(), g = L.canvas.getContext("2d"); g.fillStyle = "#ff0000"; g.fillRect(0, 0, 20, 30); E.D.isLive && E.D.isLive(L) ? 0 : 0; E.refresh && E.refresh(); });
    const savedAs = await ev(() => window.imageEditorInstance.E.saveToImages());
    await p.waitForTimeout(500);
    const after = fs.readFileSync(www("images/pic.png"));
    const red = await ev(async () => { const i = new Image(); i.src = "/web-preview/images/pic.png?v=" + Date.now(); await i.decode(); const c = document.createElement("canvas"); c.width = 40; c.height = 30; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return [...g.getImageData(5, 5, 1, 1).data].slice(0, 3).concat([...g.getImageData(35, 5, 1, 1).data].slice(0, 3)); });
    check("💾 Save puts it BACK into www/images/pic.png (a PNG, the red half there, the rest as it was)", savedAs === "images/pic.png" && !after.equals(before) && after.slice(1, 4).toString() === "PNG" && red[0] > 200 && red[1] < 40 && red[5] > 150, { savedAs, red });
    await ev(() => H3Web.open("images/pic.png")); await ev(() => H3Web.tab("code")); await p.waitForTimeout(300);
    check("the Web editor docker: a picture has 🖼 Edit in the image editor", await ev(() => !!document.getElementById("wbPicEdit")));
    await ev(() => window.imageEditorInstance.E.setFull(false)); await ev(() => H3Web.open("index.html")); await ev(() => H3Web.tab("prev")); await p.waitForTimeout(800);
    await p.screenshot({ path: "/tmp/web3240b.png" });

    /* 4 the prompt docker hands "build me a website …" to the Web editor */
    await ev(() => { const d = document.getElementById("promptdock"); if (d && d.classList.contains("dockgone")) toggleDockGone("promptdock", document.getElementById("tX_promptdock")); });
    await ev(() => { const d = document.getElementById("webdock"); if (!d.classList.contains("dockgone")) toggleDockGone("webdock", document.getElementById("tX_webdock")); });
    await p.waitForTimeout(300);
    const c0 = creates;
    await ev(() => chatSend("build me a website for a bakery in Fremantle"));
    await p.waitForFunction((n) => /written into www/.test(document.getElementById("wbAiOut").textContent), c0, { timeout: 15000 }).catch(() => {});
    const m1 = await ev(() => ({ web: !document.getElementById("webdock").classList.contains("dockgone"), prompt: document.getElementById("promptdock") ? document.getElementById("promptdock").classList.contains("dockgone") : null,
      mode: document.getElementById("wbAiMode").value, out: document.getElementById("wbAiOut").textContent, open: H3Web.state().path }));
    check("the prompt docker's 'build me a website …': the Web editor shown, the prompt docker closed, 🌐 New site with the words - built", m1.web && m1.prompt === true && m1.mode === "site" && creates === c0 + 1 && /written into www/.test(m1.out) && m1.open === "index.html", Object.assign({ creates, c0 }, m1));
    check("… the words went over as they were typed", /bakery in Fremantle/.test(fs.readFileSync(www("index.html"), "utf8")));
    check("'change the website header' is not a new site; 'new site: a gym', 'website: a florist' are", await ev(() => !H3WebPrompt.isSiteAsk("change the website header colour") && H3WebPrompt.isSiteAsk("new site: a gym in Perth") && H3WebPrompt.isSiteAsk("website: a florist") && H3WebPrompt.isSiteAsk("can you make a website for my cafe")));

    /* 5 File ▸ Build Me a Website = the Web View prompt's 🌐 New site */
    await ev(() => window.imageEditorInstance.E.views.apply("image")); await p.waitForTimeout(300);
    await ev(() => window.imageEditorInstance.E.ui.run("file.webai")); await p.waitForTimeout(1200);
    const b1 = await ev(() => ({ view: window.imageEditorInstance.E.views.current(), mode: document.getElementById("wvAiMode").value, focus: document.activeElement && document.activeElement.id, design: !!window.imageEditorInstance.E.ui.CMD.get("file.webdesign") }));
    check("File ▸ Build Me a Website: Web View, its ✨ prompt on 🌐 New site, ready to type; 🎨 Design a Website as Pages keeps the picture builder", b1.view === "web" && b1.mode === "site" && b1.focus === "wvAiAsk" && b1.design, b1);
    check("no page errors", errs.length === 0, errs);
    if (prevProj) await post("/api/projects/load", { name: prevProj });
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    await b.close();
    try { fs.rmSync(pd, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
