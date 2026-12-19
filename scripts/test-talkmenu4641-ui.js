#!/usr/bin/env node
/* bitGen Studio 3.464.1 against the RUNNING app (+ a real browser): RIGHT-CLICK THE PROMPT CHAT'S CHARACTER DROPDOWN = ITS MENU. Tim (19 Dec):
 * "when user right clicks the character name dropdown in prompt chat docker open the same right context menu to edit the character as the
 * quick prompt docker". 🗣 #chatTalk on a character ▸ right-click: ✏ Edit, 🔊 Voice, … 🗑 Delete (static/qpwho.js menu - the same as the ✨
 * quick prompt's); ✏ Edit opens its editor; on "the assistant" the browser's own menu is left alone. ext/promptdock/pttalk.js. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, "..");
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const A = "UI4641 Mia Lane";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), fs = require("fs");
  const DSF = path.join(ROOT, "docker_status.json"); let ds0 = null; try { ds0 = fs.readFileSync(DSF); } catch (e) { ds0 = null; }
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { errs.push("a native dialog: " + d.message()); d.dismiss().catch(() => {}); });
  const ev = (f, a) => p.evaluate(f, a);
  try {
    Ch.writeProfile(Object.assign(Ch.blank(A), { name: A, type: "person", llm_file: "stand-in.gguf" }));
    await p.addInitScript(() => { try { if (!sessionStorage.getItem("ui4641")) { localStorage.removeItem("h3.chattabs.v1"); sessionStorage.setItem("ui4641", "1"); } } catch (e) { /* */ } });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && document.getElementById("chatTalk") && window.H3Talk && window.H3QpWho, null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    await ev(() => { for (const f of document.querySelectorAll(".pf-float, .secfloat")) f.style.display = "none"; const d = document.getElementById("chatdock"); if (d && d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("chatdock"); document.getElementById("chatTalk").scrollIntoView(); });
    // on "the assistant": nothing of ours
    await p.locator("#chatTalk").click({ button: "right" }); await p.waitForTimeout(400);
    check("right-click on \"the assistant\": no character menu", !(await ev(() => !!document.getElementById("qpWhoCtx"))));
    await p.keyboard.press("Escape");
    // pick her, right-click
    await p.locator("#chatTalk").focus();
    await p.waitForFunction((a) => [...document.querySelectorAll("#chatTalk option")].some((o) => o.value === a), A, { timeout: 8000 });
    await p.locator("#chatTalk").selectOption(A); await p.waitForTimeout(600);
    await p.locator("#chatTalk").click({ button: "right" });
    await p.waitForSelector('#qpWhoCtx [data-act="edit"]', { timeout: 4000 });
    const items = await ev(() => [...document.querySelectorAll("#qpWhoCtx [data-act]")].map((x) => x.dataset.act + ":" + x.textContent.trim()));
    check("right-click the prompt chat's character dropdown: her menu - the same as the ✨ quick prompt's (✏ Edit, 🔊 Voice … 🗑 Delete)",
      items.some((x) => x === "edit:✏ Edit " + A + "…") && items.some((x) => /^voice:/.test(x)) && items.some((x) => /^delete:/.test(x)), items);
    const at = await ev(() => { const m = document.getElementById("qpWhoCtx").getBoundingClientRect(), s = document.getElementById("chatTalk").getBoundingClientRect(); return { dx: Math.abs(m.left - s.left), dy: Math.abs(m.top - s.top) }; });
    check("…opened where you clicked (by the dropdown)", at.dx < 200 && at.dy < 200, at);
    await p.locator('#qpWhoCtx [data-act="edit"]').click();
    await p.waitForFunction(() => /editing|not in the Video docker/.test(document.body.innerText) || [...document.querySelectorAll("dialog[open], .chedit, #chEdit")].length > 0, null, { timeout: 8000 }).catch(() => {});
    check("✏ Edit: its editor opens (or says where it is)", await ev((a) => [...document.querySelectorAll("dialog[open]")].some((d) => d.textContent.includes(a)) || /✏ editing|not in the Video docker/.test(document.body.innerText), A));
    await p.keyboard.press("Escape");
    check("no page errors, no native dialogs", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  try { Ch.remove(A); } catch (e) { /* gone */ }
  if (ds0) { try { fs.writeFileSync(DSF, ds0); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
