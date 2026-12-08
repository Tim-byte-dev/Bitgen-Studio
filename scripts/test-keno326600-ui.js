#!/usr/bin/env node
/* bitGen Studio 3.266.0 in a REAL browser: 🎱 Keno (ext/kenodock) - hidden at first, 🎱 Keno on the status bar shows it; pick numbers (10
 * at most), the pay table follows; ⚡ Quick Draw: the bet taken, the seed shown = date + time + 10 min, the 20 balls come out one by one
 * (animated), the hits gold, the win paid, the history keeps the seed; 🔍 Check the seed = the same 20 numbers; 🎟 a ticket on the next
 * 10-minute draw; a ticket whose draw passed while away is settled from its seed. Screenshot /tmp/keno3266.png */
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
  const K = require("../ext/kenodock/kenocore.js");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  // 3.266.1: the daily CSV's calls recorded (the server side is tested in test-keno326600.js against a temp folder)
  const plays = [], hellos = [];
  await p.route("**/api/keno/hello", (r) => { hellos.push(1); r.fulfill({ json: { dir: "E:/Bitgen-Studio/keno", file: "E:/Bitgen-Studio/keno/keno-today.csv", started: Date.now() } }); });
  await p.route("**/api/keno/play", (r) => { plays.push(JSON.parse(r.request().postData())); r.fulfill({ json: { file: "x" } }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Keno && document.getElementById("kenodock"), null, { timeout: 60000 });
    await ev(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("h3.keno.")) localStorage.removeItem(k); localStorage.removeItem("h3.g.kenodock"); });
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Keno && document.getElementById("tX_kenodock"), null, { timeout: 60000 });
    const h0 = await ev(() => ({ gone: document.getElementById("kenodock").classList.contains("dockgone"), btn: document.getElementById("tX_kenodock").textContent, tip: document.getElementById("tX_kenodock").title }));
    check("hidden the first time; its button on the status bar (the app strip shows it as 🎱, Keno on hover)", h0.gone && /🎱/.test(h0.btn) && /Keno/.test(h0.tip), h0);
    await ev(() => document.getElementById("tX_kenodock").click()); await p.waitForTimeout(400);
    await ev(() => { const d = document.getElementById("kenodock"); if (d.classList.contains("collapsed")) toggleCollapse("kenodock"); d.style.height = "720px"; d.scrollIntoView(); });
    const b0 = await ev(() => ({ shown: !document.getElementById("kenodock").classList.contains("dockgone"), cells: document.querySelectorAll("#knBoard .kn").length, cred: document.getElementById("knCred").textContent, next: document.getElementById("knNext").textContent }));
    check("shown: 80 numbers, 💰 1,000 free credits, ⏰ the next draw (2:00 - 2:30 apart) with its countdown", b0.shown && b0.cells === 80 && /💰 1,?000/.test(b0.cred) && /next draw \d\d:\d\d:\d\d in [0-2]:\d\d/.test(b0.next), b0);
    // pick 6, an 11th refused
    const picks = [61, 28, 13, 50, 3, 9];
    for (const n of picks) await p.click(`#knBoard .kn[data-n="${n}"]`);
    const pk = await ev(() => ({ picked: document.getElementById("knPicked").textContent, on: [...document.querySelectorAll("#knBoard .kn.pick")].map((c) => +c.dataset.n), pay: document.getElementById("knPay").textContent }));
    check("picking 6 numbers: blue, '6 / 10 picked', the pay table for 6 spots (6 caught pays 1,800)", pk.picked === "6 / 10 picked" && pk.on.length === 6 && /6 spots/.test(pk.pay) && /1,800/.test(pk.pay), pk);
    await ev(() => { const s = document.getElementById("knBet"); s.value = "10"; s.dispatchEvent(new Event("change")); });
    await ev(() => { while (H3Keno.state().speed !== 1) document.getElementById("knSpeed").click(); });   // ⚡ fast
    const tq = Date.now();
    await ev(() => document.getElementById("knQuick").click()); await p.waitForTimeout(900);
    const mid = await ev(() => ({ busy: H3Keno.state().busy, balls: document.querySelectorAll("#knDrawn span").length, cred: H3Keno.state().credits, ball: document.getElementById("knBall").textContent }));
    await p.waitForFunction(() => !H3Keno.state().busy, null, { timeout: 20000 });
    const q = await ev(() => ({ seed: document.getElementById("knSeed").textContent, drawn: [...document.querySelectorAll("#knDrawn span")].map((s) => +s.textContent), gold: [...document.querySelectorAll("#knDrawn span.hit")].map((s) => +s.textContent), cells: [...document.querySelectorAll("#knBoard .kn.hit")].map((c) => +c.dataset.n).sort((a, b) => a - b), res: document.getElementById("knResult").textContent, cred: H3Keno.state().credits, h: H3Keno.state().hist[0], hist: document.getElementById("knHist").textContent }));
    const seed = (/seed (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/.exec(q.seed) || [])[1] || "";
    const want = K.draw(seed), hits = picks.filter((n) => want.includes(n)), pay = K.payout(picks, want, 10).win;
    const seedMs = new Date(seed.replace(" ", "T")).getTime();
    check("⚡ Quick Draw: the balls come out one by one (part-way: some, not all; the bet already taken)", mid.busy && mid.balls > 0 && mid.balls < 20 && mid.cred === 990 && /^\d+$/.test(mid.ball), mid);
    check("…its seed = this computer's date + time + 10 minutes (to the second), shown", seed && Math.abs(seedMs - (tq + 600000)) < 4000, { seed, tq });
    check("…the 20 balls are exactly the seed's draw, in order; the picked ones gold (on the board too)", q.drawn.join() === want.join() && q.gold.join() === want.filter((n) => picks.includes(n)).join() && q.cells.join() === hits.slice().sort((a, b) => a - b).join(), q);
    check("…paid: credits = 1000 - 10 + the win; the result line; the history keeps the seed", q.cred === 990 + pay && new RegExp(`${hits.length} of 6`).test(q.res) && q.h.seed === seed && q.h.win === pay && q.hist.includes(seed), { cred: q.cred, pay, res: q.res });
    await ev((s) => { document.getElementById("knCheckSeed").value = s; document.getElementById("knCheckGo").click(); }, seed);
    const ck = await ev(() => [...document.querySelectorAll("#knCheckOut span")].map((s) => +s.textContent));
    check("🔍 Check the seed: the same 20 numbers", ck.join() === want.join(), ck);
    await p.waitForTimeout(1300);
    const csv = await ev(() => document.getElementById("knCsv").textContent);
    check("📄 the docker shown = the server logs the draws (hello); the quick draw posted to the daily CSV (kind, seed, picks, bet, credits); today's file named under the board",
      hellos.length >= 1 && plays[0] && plays[0].kind === "⚡" && plays[0].seed === seed && plays[0].picks.join() === picks.slice().sort((x, y) => x - y).join() && plays[0].bet === 10 && plays[0].credits === q.cred && /keno-\d{4}-\d\d-\d\d\.csv/.test(csv) && /E:\/Bitgen-Studio\/keno/.test(csv), { hellos, plays, csv });
    // 🎟 the next scheduled draw
    const c1 = await ev(() => H3Keno.state().credits);
    await ev(() => document.getElementById("knTicket").click()); await p.waitForTimeout(300);
    const tk = await ev(() => ({ t: H3Keno.state().tickets, cred: H3Keno.state().credits, next: document.getElementById("knNext").textContent }));
    check("🎟 Play it: a ticket on the next scheduled draw (its slot), the bet taken, '1 ticket on it'", tk.t.length === 1 && tk.t[0].slot === K.nextSlot(Date.now()) && tk.cred === c1 - 10 && /1 ticket on it/.test(tk.next), tk);
    // a ticket on a draw that passed while away: settled from its seed
    const past = await ev(() => H3KenoCore.prevSlot(H3KenoCore.prevSlot(Date.now())));
    await ev((ps) => { const S = H3Keno.state(); S.tickets = [{ slot: ps, picks: [1, 2, 3], bet: 5 }]; H3Keno.due(true); }, past);
    const aw = await ev(() => ({ h: H3Keno.state().hist[0], t: H3Keno.state().tickets.length, res: document.getElementById("knResult").textContent }));
    const pastSeed = await ev((ps) => H3KenoCore.seedOf(ps), past);
    check("a ticket whose draw passed while away: settled from that draw's seed (its date + time), '(while away)', posted to the CSV as settled while away",
      aw.t === 0 && aw.h.kind === "⏰" && aw.h.seed === pastSeed && aw.h.drawn.join() === K.draw(pastSeed).join() && aw.h.away && /settled/.test(aw.res) && plays.some((x) => x.seed === pastSeed && /while away/.test(x.note)), aw);
    // 3.266.1: a scheduled draw with no ticket on it is drawn on screen too (nothing paid, nothing in the history)
    const before = await ev(() => ({ h: H3Keno.state().hist.length, c: H3Keno.state().credits }));
    const lz = await ev(() => { const s = H3KenoCore.slotOf(Date.now()); H3Keno.state().lastShown = 0; H3Keno.state().tickets = []; return { ran: H3Keno.lounge(s + 1000), seed: H3KenoCore.seedOf(s) }; });
    await p.waitForFunction(() => !H3Keno.state().busy, null, { timeout: 20000 });
    const la = await ev(() => ({ res: document.getElementById("knResult").textContent, seed: document.getElementById("knSeed").textContent, n: document.querySelectorAll("#knDrawn span").length, h: H3Keno.state().hist.length, c: H3Keno.state().credits }));
    check("a scheduled draw with no ticket: drawn on screen (its seed, 20 balls, 'your picks would have caught …'), nothing paid or added to the history",
      lz.ran && la.n === 20 && la.seed.includes(lz.seed) && /would have caught/.test(la.res) && la.h === before.h && la.c === before.c, { lz, la });
    for (const n of [1, 2, 4, 5]) await p.click(`#knBoard .kn[data-n="${n}"]`);
    await p.click('#knBoard .kn[data-n="6"]');
    const mx = await ev(() => ({ n: H3Keno.state().picks.length, res: document.getElementById("knResult").textContent }));
    check("an 11th pick is refused in words", mx.n === 10 && /10 is the most/.test(mx.res), mx);
    await ev(() => document.getElementById("knMaxBtn").click()); await p.waitForTimeout(400);
    const fu = await ev(() => { const r = document.getElementById("kenodock").getBoundingClientRect(); return { full: document.body.classList.contains("kn-full"), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; });
    await p.screenshot({ path: "/tmp/keno3266.png" });
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    check("⛶ = full screen (the whole window, the page's own full screen asked for); Esc brings it back into its docker", fu.full && fu.w === fu.vw && fu.h === fu.vh && !(await ev(() => document.body.classList.contains("kn-full"))), fu);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + e.stack); }
  finally { await ev(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("h3.keno.")) localStorage.removeItem(k); }).catch(() => {}); await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
