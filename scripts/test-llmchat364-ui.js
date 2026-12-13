#!/usr/bin/env node
/* bitGen Studio 3.364.0 against the RUNNING app: ✏ Edit in the LLM chat (the quick prompt) over the image editor. Tim: "the quick prompt
 * should also have an edit mode to edit layers in image-editor" - opened from the status bar with a picture in the image editor it now
 * opens as the image editor's chat (✏ Edit first); a General chat follows the docker clicked into; a docker's own chat stays locked. */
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
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3QuickPrompt && window.mountImageEditor, null, { timeout: 60000 });
    await ev(() => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); mountImageEditor(); });
    await p.waitForFunction(() => window.imageEditorInstance && imageEditorInstance.E, null, { timeout: 30000 });
    const kinds = () => [...document.querySelectorAll("#qpType option")].map((o) => o.value);
    const r = await ev(async (kindsSrc) => {
      const kinds = new Function("return (" + kindsSrc + ")()"), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), Q = window.H3QuickPrompt, out = {};
      if (Q.isOpen()) Q.toggle(false); await wait(200);   // the server remembers an open window - start closed
      Q.setCtx("general", true); Q.state().last = "general";
      imageEditorInstance.E.openDoc(800, 500, "room364.png", (g) => { g.fillStyle = "#886"; g.fillRect(0, 0, 800, 500); });
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      Q.toggle(true); await wait(500);
      out.open = { ctx: Q.state().ctx, kinds: kinds(), go: (document.getElementById("qpGo") || {}).textContent };
      // a General chat follows a click into the image editor
      Q.setCtx("general", true); await wait(150); const before = Q.state().ctx;
      document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); await wait(300);
      out.follow = { before, after: Q.state().ctx, kinds: kinds() };
      // a docker's own chat stays with its docker
      Q.setCtx("timeline", true); await wait(150);
      document.getElementById("imageeditdock").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); await wait(300);
      out.locked = Q.state().ctx;
      // no picture in the image editor, nothing clicked: General
      Q.toggle(false); await wait(200); Q.setCtx("general", true); Q.state().last = "general"; imageEditorInstance.E.S.w = 0;
      Q.toggle(true); await wait(400); out.noPicture = Q.state().ctx; Q.toggle(false);
      return out; }, kinds.toString());
    check("opened from the status bar with a picture in the image editor: the image editor's chat, ✏ Edit picked first (the button says ✏ Edit)", r.open.ctx === "imageedit" && r.open.kinds[0] === "edit" && /Edit/.test(r.open.go || ""), r.open);
    check("a General chat follows a click into the image editor - ✏ Edit, 🔁 Refine, 🖼 New background, 🖼 Image, 💬 LLM", r.follow.before === "general" && r.follow.after === "imageedit" && r.follow.kinds.join() === "edit,refine,background,image,llm", r.follow);
    check("a docker's own chat (the timeline's) stays locked to it when you click the image editor", r.locked === "timeline", r);
    check("no picture in the image editor and no docker clicked: it opens as General", r.noPicture === "general", r);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
