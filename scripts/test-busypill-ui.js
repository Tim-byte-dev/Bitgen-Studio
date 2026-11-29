// bitGen Studio — scripts/test-busypill-ui.js (3.27.1): THE ACTIVITY PILL (static/busy.js) in the running app - a slow
// loading call shows the spinning pill with its words and seconds until it answers; a quick one never flashes; a failure says ✗;
// polling never shows; H3Busy.task by hand; an install button (H3Install) shows it at once; it never takes the pointer.
// Tim: "when loading or installing anything show the busy animation". Against the running app (H3_URL, default :8311).
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 failed"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  try {
    // made-up routes, answered by the test (slow / quick / failing)
    await p.route("**/api/zzpill/slow/load", async (r) => { await sleep(1500); r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
    await p.route("**/api/zzpill/quick/load", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }));
    await p.route("**/api/zzpill/bad/install", async (r) => { await sleep(900); r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"no"}' }); });
    await p.route("**/api/zzpill/jobs/1", async (r) => { await sleep(900); r.fulfill({ status: 200, contentType: "application/json", body: '{"status":"running"}' }); });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.H3Busy && window.H3Busy.task && window.fetch._h3act, null, { timeout: 30000 });
    await p.waitForTimeout(3000);
    await p.waitForFunction(() => !H3Busy.activity().length, null, { timeout: 30000 }).catch(() => {});   // the page's own start-up loads

    /* a slow load: the pill, its words (with the name from the body), the spinner, the seconds */
    const r1 = p.evaluate(() => fetch("/api/zzpill/slow/load", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Daz Horse 3" }) }).then((r) => r.json()));
    await p.waitForTimeout(150);
    const early = await p.evaluate(() => { const e = document.getElementById("h3Activity"); return !e || e.hidden || !/Daz Horse 3/.test(e.textContent); });
    check("…not shown in the first 350 ms (a quick answer never flashes)", early);
    await p.waitForFunction(() => { const e = document.getElementById("h3Activity"); return e && !e.hidden && /Loading: Daz Horse 3/.test(e.textContent); }, null, { timeout: 3000 }).catch(() => {});
    const s1 = await p.evaluate(() => { const e = document.getElementById("h3Activity"), ring = e && e.querySelector(".h3ring"), cs = e && getComputedStyle(e);
      return { text: e && e.textContent, hidden: e && e.hidden, ring: !!ring, anim: ring && getComputedStyle(ring).animationName, pe: cs && cs.pointerEvents, z: cs && +cs.zIndex, role: e && e.getAttribute("role"),
        box: e && (() => { const r = e.getBoundingClientRect(); return { y: Math.round(r.bottom), cx: Math.round(r.left + r.width / 2) }; })() }; });
    check("a slow load (POST …/load, name in the body): the pill says \"Loading: Daz Horse 3…\" with a spinning ring",
      s1.text && /Loading: Daz Horse 3…/.test(s1.text) && !s1.hidden && s1.ring && s1.anim === "h3spin", s1);
    check("…bottom-centre, above everything, never in the pointer's way, read out (role=status)", s1.pe === "none" && s1.z >= 2147483000 && s1.role === "status" && Math.abs(s1.box.cx - 800) < 4 && s1.box.y > 900, s1);
    await r1;
    await p.waitForTimeout(150);
    const done1 = await p.evaluate(() => document.getElementById("h3Activity").textContent);
    await p.waitForTimeout(900);
    const gone1 = await p.evaluate(() => { const e = document.getElementById("h3Activity"); return { hidden: e.hidden, text: e.textContent, acts: H3Busy.activity() }; });
    check("…answered: ✓ for a moment, then gone; the call's own answer unchanged", /✓ Loading: Daz Horse 3/.test(done1) && gone1.hidden && !gone1.acts.length && (await r1).ok === true, { done1, gone1 });

    /* quick: never shown */
    const q = await p.evaluate(async () => { const seen = []; const mo = new MutationObserver(() => { const e = document.getElementById("h3Activity"); if (e && !e.hidden) seen.push(e.textContent); });
      mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true }); await fetch("/api/zzpill/quick/load", { method: "POST" }); await new Promise((r) => setTimeout(r, 600)); mo.disconnect(); return seen; });
    check("a quick load: the pill never appears", !q.some((t) => /Loading/.test(t)), q);

    /* polling: never */
    const pj = p.evaluate(() => fetch("/api/zzpill/jobs/1").then((r) => r.json()));
    await p.waitForTimeout(600);
    const pjs = await p.evaluate(() => H3Busy.activity());
    await pj;
    check("polling a job (…/jobs/1, slow): no pill", !pjs.length, pjs);

    /* a failing install */
    const bad = p.evaluate(() => fetch("/api/zzpill/bad/install", { method: "POST", body: "{}" }).then((r) => r.status));
    await p.waitForFunction(() => /Installing/.test((document.getElementById("h3Activity") || {}).textContent || ""), null, { timeout: 3000 }).catch(() => {});
    const bi = await p.evaluate(() => document.getElementById("h3Activity").textContent);
    await bad; await p.waitForTimeout(100);
    const bd = await p.evaluate(() => { const e = document.querySelector("#h3Activity .h3act.bad"); return e && e.textContent; });
    check("a slow install that fails: \"Installing…\" then ✗ (in red)", /Installing…/.test(bi) && /✗ Installing/.test(bd || ""), { bi, bd });
    await p.waitForTimeout(2000);

    /* by hand: task() + two at once stack */
    const t = p.evaluate(() => Promise.all([H3Busy.task("Loading the Daz library", new Promise((r) => setTimeout(() => r(7), 1200))), H3Busy.task("Downloading Qwen", () => new Promise((r) => setTimeout(r, 1200)))]));
    await p.waitForTimeout(700);
    const two = await p.evaluate(() => [...document.querySelectorAll("#h3Activity .h3act")].map((x) => x.textContent));
    const tr = await t;
    check("H3Busy.task by hand: shown while it runs, its result passed back; two at once stack", two.length === 2 && /Loading the Daz library/.test(two[0]) && /Downloading Qwen/.test(two[1]) && tr[0] === 7, { two, tr });
    await p.waitForTimeout(1000);

    /* an install button (H3Install): at once, then ✓ */
    const ib = await p.evaluate(() => { const b = document.createElement("button"); b.id = "zzPillBtn"; b.textContent = "⬇ Install x"; document.body.appendChild(b);
      H3Install.start(b, "Installing the test add-on…"); return [...document.querySelectorAll("#h3Activity .h3act")].map((x) => x.textContent); });
    await p.waitForTimeout(500);
    const ib2 = await p.evaluate(() => [...document.querySelectorAll("#h3Activity .h3act")].map((x) => x.textContent));
    await p.evaluate(() => H3Install.end(document.getElementById("zzPillBtn"), true, "installed"));
    await p.waitForTimeout(100);
    const ib3 = await p.evaluate(() => document.getElementById("h3Activity").textContent);
    check("an install button (H3Install.start): the pill shows at once, \"Installing the test add-on…\"; end -> ✓", ib2.some((x) => /Installing the test add-on…/.test(x)) && /✓ Installing the test add-on/.test(ib3), { ib, ib2, ib3 });
    await p.evaluate(() => document.getElementById("zzPillBtn").remove());

    /* fetch is otherwise the page's own */
    const ff = await p.evaluate(async () => { const r = await fetch("/api/version").catch(() => null); const req = await fetch(new Request("/api/version")).catch(() => null); return { a: r && r.status, b: req && req.status, orig: typeof fetch._orig }; });
    check("fetch still answers as before (a url, a Request object)", ff.a === ff.b && ff.a > 0 && ff.orig === "function", ff);
    check("no page errors", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: the test threw: " + (e && e.stack || e)); }
  await b.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
