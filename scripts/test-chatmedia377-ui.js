#!/usr/bin/env node
/* bitGen Studio 3.377.0 against the RUNNING app: an answer that downloaded pictures / a video / a sound shows them under it in the chat
 * (static/chatmedia.js). The picture's address (/outputs/<name>) is answered by the test (a 1 px PNG); the strip's elements checked. */
"use strict";
const path = require("path"), fs = require("fs");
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
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await p.route("**/outputs/cm377-cat.png", (r) => r.fulfill({ body: png, contentType: "image/png" }));
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3ChatMedia && typeof chatAdd === "function" && document.getElementById("chatlog"), null, { timeout: 60000 });
    await p.evaluate(() => chatAdd("assistant", "Here is a cat [1].\n\nDownloaded to web/downloads (in the Gallery):\n• cm377-cat.png (image, 1 KB)\n• cm377-clip.mp4 (video, 900 KB)\n• cm377-purr.mp3 (audio, 50 KB)"));
    await p.waitForTimeout(800);
    const st = await p.evaluate(() => { const el = [...document.querySelectorAll("#chatlog .cm.assistant")].pop(), box = el && el.querySelector(".chatmedia"), im = box && box.querySelector("img");
      return { box: !!box, img: im ? im.getAttribute("src") : null, loaded: im ? im.naturalWidth : 0, video: box ? !!box.querySelector("video[controls]") : false, audio: box ? !!box.querySelector("audio[controls]") : false }; });
    check("an answer that downloaded a picture, a video and a sound: they show under it - the picture, a video player, a sound player", st.box && st.img === "/outputs/cm377-cat.png" && st.video && st.audio, st);
    const ld = await p.evaluate(async () => { const im = [...document.querySelectorAll("#chatlog .chatmedia img")].pop(); im.loading = "eager"; im.scrollIntoView(); for (let i = 0; i < 20 && !im.naturalWidth; i++) await new Promise((r) => setTimeout(r, 100)); return im.naturalWidth; });
    check("…the picture loads from the Gallery's address (/outputs/<name>)", ld === 1, ld);
    await p.evaluate(() => chatAdd("assistant", "Just words, nothing downloaded."));
    await p.waitForTimeout(300);
    check("an answer without downloads: no strip", await p.evaluate(() => !([...document.querySelectorAll("#chatlog .cm.assistant")].pop().querySelector(".chatmedia"))));
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
