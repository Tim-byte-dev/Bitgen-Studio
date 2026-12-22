#!/usr/bin/env node
/* bitGen Studio 3.514.0 in a REAL browser: ＋ New job with another job's own pictures open trains on THOSE (it got an empty dataset of its own
 * and said nothing), and Run & samples shows the pictures ▶ Start trains on. */
"use strict";
const path = require("path"), { execSync } = require("child_process");
let chromium = null; for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const U = process.env.H3_URL || "http://127.0.0.1:8311/"; let pass = 0, fail = 0;
const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
const api = async (u, body, method) => (await fetch(U + u, { method: method || (body ? "POST" : "GET"), headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) })).json();
const A = "e2e_a514", B = "e2e_b514";
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((a) => { try { localStorage.setItem("h3.menudock.items", "[]"); localStorage.setItem("h3.lt.ref", "job:" + a); } catch (e) { /* */ } }, A);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  try {
    await api("api/loratrain/job", { settings: { name: A } });
    for (const f of ["one.png", "two.png"]) await fetch(U + "api/trainsets/add?ref=job:" + A + "&file=" + f, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: png });
    await p.goto(U, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LoraTrain && document.getElementById("ltBtn"), null, { timeout: 60000 });
    await p.click("#ltBtn"); await p.waitForTimeout(1500);
    await p.click('.ltd [data-ltab="dataset"]'); await p.waitForTimeout(500);
    await p.evaluate((n) => { window.H3Panels = Object.assign(window.H3Panels || {}, { ask: () => Promise.resolve(n) }); }, B);
    await require("./fixtures/ltNewJob")(p, B); await p.waitForTimeout(1500);
    const j = (await api("api/loratrain")).jobs.find((x) => x.name === B), msg = await p.evaluate(() => document.querySelector(".ltd").innerText);
    check("＋ New job trains on the pictures open (another job's own), and says so", j && j.settings.dataset === "job:" + A && j.images === 2 && /it trains on .*e2e_a514/.test(msg), { j: j && j.settings.dataset, n: j && j.images, msg: msg.slice(0, 400) });
    await p.click('.ltd [data-ltab="run"]'); await p.waitForTimeout(1200);
    const im = await p.evaluate(() => [...document.querySelectorAll("#ltTrainOn img")].map((i) => [i.alt, i.naturalWidth, i.getBoundingClientRect().width]));
    check("Run & samples shows the pictures it trains on", im.length === 2 && im.every((x) => x[1] === 1 && x[2] === 44), im);
    await p.screenshot({ path: "/tmp/td514.png" });
    check("no page errors", !errs.length, errs);
  } catch (e) { check("the walk", false, String(e.stack).slice(0, 600)); }
  finally { await b.close(); for (const n of [B, A]) await api("api/loratrain/job/" + n, null, "DELETE"); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
