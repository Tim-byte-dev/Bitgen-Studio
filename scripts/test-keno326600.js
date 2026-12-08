#!/usr/bin/env node
/* bitGen Studio 3.266.0 - 🎱 Keno (ext/kenodock): the rules (kenocore.js) - a seed always draws the same 20 different numbers of 1-80
 * (a PINNED known answer: a published seed must never change its numbers), fair over many seeds, ⚡ Quick Draw's seed = this computer's
 * date + time + 10 minutes to the second, ⏰ the 10-minute marks, the pay table, payouts, picks checked, quick picks; the wiring (its own
 * docker - hidden the first time, 🎱 in the app strip, nothing in server.js). */
"use strict";
const fs = require("fs"), path = require("path");
const K = require("../ext/kenodock/kenocore.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const d1 = K.draw("2026-12-08 15:50:00");
check("a seed's draw: 20 different numbers, all 1-80", d1.length === 20 && new Set(d1).size === 20 && d1.every((n) => Number.isInteger(n) && n >= 1 && n <= 80), d1);
check("…the same seed = the same numbers in the same order, every time; one second later = a different draw", K.draw("2026-12-08 15:50:00").join() === d1.join() && K.draw("2026-12-08 15:50:01").join() !== d1.join());
check("…PINNED: '2026-12-08 15:50:00' draws 61, 28, 13, 50, 75 … (changing the generator would change every published draw)", d1.join() === "61,28,13,50,75,6,34,17,72,41,56,57,64,69,26,77,65,53,20,79", d1.join());
const cnt = new Array(81).fill(0); for (let i = 0; i < 20000; i++) for (const n of K.draw("fair|" + i)) cnt[n]++;
const v = cnt.slice(1), mn = Math.min(...v), mx = Math.max(...v);
check("fair: over 20,000 draws every number comes out about 5,000 times (within 6%)", mn > 4700 && mx < 5300, { mn, mx });
const firsts = new Array(81).fill(0); for (let i = 0; i < 16000; i++) firsts[K.draw("first|" + i)[0]]++;
check("…and the FIRST ball is fair too (each about 200 of 16,000)", Math.min(...firsts.slice(1)) > 130 && Math.max(...firsts.slice(1)) < 280);
const t0 = new Date(2026, 11, 8, 15, 47, 33).getTime();
check("⚡ Quick Draw's seed = this computer's date + time + 10 minutes, to the second (local clock)", K.quickSeed(t0) === "2026-12-08 15:57:33" && K.seedOf(t0) === "2026-12-08 15:47:33", K.quickSeed(t0));
check("…across midnight / a new year: + 10 minutes rolls the date", K.quickSeed(new Date(2026, 11, 31, 23, 55, 5).getTime()) === "2027-01-01 00:05:05");
// 3.266.1: the scheduled draws every 2:00 - 2:30
const L = K.drawsOfDay(t0), gaps = L.slice(1).map((t, i) => (t - L[i]) / 1000);
check("⏰ the scheduled draws (3.266.1): 2:00 - 2:30 apart all day (about 640 a day), the first 2:00-2:30 after midnight, none past midnight",
  L.length > 600 && L.length < 730 && Math.min(...gaps) >= 120 && Math.max(...gaps) <= 150 && L[0] - K.dayStart(t0) >= 120000 && L[0] - K.dayStart(t0) <= 150000 && new Date(L[L.length - 1]).getDate() === 8, { n: L.length, min: Math.min(...gaps), max: Math.max(...gaps) });
check("…each gap comes from the draw before it (its seed) - worked out again it is the same day; a different day has different times", K.drawsOfDay(t0 + 3600000).join() === L.join() && K.drawsOfDay(t0 + 86400000)[0] - K.dayStart(t0 + 86400000) !== L[0] - K.dayStart(t0) || K.drawsOfDay(t0 + 86400000)[1] - K.drawsOfDay(t0 + 86400000)[0] !== L[1] - L[0]);
const sl = K.slotOf(t0), nx = K.nextSlot(t0), pv = K.prevSlot(t0);
check("…slotOf / nextSlot / prevSlot: the draw at or before 15:47:33, the next after it, the one before; each one's seed = its date + time",
  L.includes(sl) && L.includes(nx) && L.includes(pv) && pv < sl && sl <= t0 && t0 < nx && L.indexOf(nx) === L.indexOf(sl) + 1 && L.indexOf(pv) === L.indexOf(sl) - 1 && /^2026-12-08 15:4\d:\d\d$/.test(K.seedOf(sl)), [K.seedOf(pv), K.seedOf(sl), K.seedOf(nx)]);
const lastY = K.drawsOfDay(new Date(2026, 11, 7, 12).getTime()).slice(-1)[0], early = new Date(2026, 11, 8, 0, 0, 30).getTime();
check("…just after midnight (before the day's first draw): the draw at or before = yesterday's last; the next = today's first", K.slotOf(early) === lastY && K.nextSlot(early) === L[0] && K.nextSlot(L[L.length - 1]) === K.drawsOfDay(new Date(2026, 11, 9, 12).getTime())[0]);
check("the pay table: 1 to 10 spots; 10 spots pays 2 for none caught, 50,000 for all ten", Object.keys(K.PAYS).length === 10 && K.PAYS[10][0] === 2 && K.PAYS[10][10] === 50000 && K.PAYS[1][1] === 3);
const pick = [61, 28, 13, 1, 2];
check("payout: 5 spots, 3 caught (61, 28, 13) at 5 credits = 1 × 5 = 5; nothing caught = 0", K.payout(pick, d1, 5).hits === 3 && K.payout(pick, d1, 5).win === 5 && K.payout([1, 2, 3], d1, 5).win === 0);
const Cb = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
const rtp = []; for (let n = 1; n <= 10; n++) { let e = 0; for (let k = 0; k <= n; k++) e += (K.PAYS[n][k] || 0) * Cb(n, k) * Cb(80 - n, 20 - k) / Cb(80, 20); rtp.push(+e.toFixed(3)); }
check("…every number of spots pays back about what a keno lounge does: 69-76% of the bets (exact, by the odds)", rtp.every((x) => x >= 0.69 && x <= 0.77), rtp);
check("validPicks: 1-10 different whole numbers of 1-80", K.validPicks([5]) && K.validPicks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) && !K.validPicks([]) && !K.validPicks([1, 1]) && !K.validPicks([0, 5]) && !K.validPicks([81]) && !K.validPicks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) && !K.validPicks([2.5]));
const qp = K.quickPick(7, "abc");
check("quickPick: n different numbers, sorted, from a seed (the same seed = the same picks)", qp.length === 7 && new Set(qp).size === 7 && qp.join() === K.quickPick(7, "abc").join() && qp.every((x, i) => !i || qp[i - 1] < x));
// 3.266.1: the daily CSV
const r1 = K.csvRow({ type: "play", kind: "⚡", seed: "2026-12-08 15:57:33", drawn: [1, 2], picks: [3, 4], hits: 0, bet: 5, win: 0, credits: 995, at: t0 });
const r2 = K.csvRow({ type: "draw", kind: "⏰", seed: K.seedOf(L[5]), drawn: K.draw(K.seedOf(L[5])) }), r3 = K.csvRow({ type: "play", kind: "⏰", seed: "2026-12-08 15:51:47", picks: [7], drawn: [], hits: 1, bet: 2, win: 6, credits: 9, note: 'a "quote", here' });
check("csvRow: date,time,type,kind,seed,drawn,picks,spots,hits,bet,win,credits,note - ⚡ dated when played, ⏰ by its draw; numbers space-separated; quotes / commas escaped",
  K.CSV_HEAD === "date,time,type,kind,seed,drawn,picks,spots,hits,bet,win,credits,note" && r1 === "2026-12-08,15:47:33,play,quick,2026-12-08 15:57:33,1 2,3 4,2,0,5,0,995," && r2.startsWith(K.seedOf(L[5]).replace(" ", ",") + ",draw,scheduled,") && r2.endsWith(",,,,,,,")
  && r3.startsWith("2026-12-08,15:51:47,play,scheduled,") && r3.endsWith(',"a ""quote"", here"'), [r1, r2, r3]);
(async () => {
  const os = require("os"), S = require("../ext/kenodock/kenoserver.js"), T = fs.mkdtempSync(path.join(os.tmpdir(), "keno-")); S.setDir(T);
  try {
    const f = S.play({ kind: "⚡", seed: "2026-12-08 15:57:33", picks: [61, 28, 13], bet: 5, credits: 990, drawn: [1, 2, 3] });
    const lines = fs.readFileSync(f, "utf8").trim().split("\n"), c = lines[1].split(","), want = K.draw("2026-12-08 15:57:33");
    check("the server's play(): <dir>/keno-<day>.csv with the header first; the drawn numbers worked out from the SEED (what the page sent ignored), hits + win computed",
      path.basename(f) === "keno-" + K.seedOf(Date.now()).slice(0, 10) + ".csv" && lines[0] === K.CSV_HEAD && c[5] === want.join(" ") && +c[8] === K.payout([61, 28, 13], want, 5).hits && +c[10] === K.payout([61, 28, 13], want, 5).win, lines);
    let e1 = null; try { S.play({ seed: "x", picks: [99] }); } catch (e) { e1 = e; } let e2 = null; try { S.play({ seed: "../../etc", picks: [1] }); } catch (e) { e2 = e; }
    check("…bad picks / a bad seed refused (400)", e1 && e1.status === 400 && e2 && e2.status === 400);
    const day = new Date(2026, 11, 8, 12).getTime(), D = K.drawsOfDay(day);
    S.setDir(T); const n1 = S.logDraws(D[10] - 1, D[14]);
    const dl = fs.readFileSync(path.join(T, "keno-2026-12-08.csv"), "utf8").trim().split("\n").filter((l) => l.includes(",draw,"));
    check("logDraws: every scheduled draw in the time span, one line each, in order, its numbers from its seed", n1 === 5 && dl.length === 5 && dl[0].split(",")[4] === K.seedOf(D[10]) && dl[4].split(",")[5] === K.draw(K.seedOf(D[14])).join(" "), dl);
    check("…lastLogged reads the last draw back from the file (a restart never logs one twice)", S.lastLogged(day) === D[14]);
    S.setDir(T); const n2 = S.tick(D[16] + 1000), n3 = S.tick(D[16] + 5000), n4 = S.tick(D[17] + 1000), n5 = S.tick(D[19] + 1000);
    const dl2 = fs.readFileSync(path.join(T, "keno-2026-12-08.csv"), "utf8").trim().split("\n").filter((l) => l.includes(",draw,"));
    check("tick(): a new run starts from now (the draws while bitGen was closed are not made up), then each draw as it comes - two that passed during a pause both logged, none twice",
      n2 === 0 && n3 === 0 && n4 === 1 && n5 === 2 && dl2.length === 8 && dl2.slice(5).map((l) => l.split(",")[4]).join() === [D[17], D[18], D[19]].map(K.seedOf).join(), { n2, n3, n4, n5 });
    S.setDir(T); const n6 = S.tick(D[19] + 3000);
    check("…a restart right after a logged draw logs it no second time", n6 === 0 && fs.readFileSync(path.join(T, "keno-2026-12-08.csv"), "utf8").split(K.seedOf(D[19])).length === 2);
  } finally { S.setDir(null); fs.rmSync(T, { recursive: true, force: true }); }
  finish();
})();
function finish() {
const EJ = JSON.parse(read("ext", "kenodock", "ext.json")), DJ = read("ext", "kenodock", "kenodock.js"), DH = read("ext", "kenodock", "dock.html"), AS = read("static", "appstrip.js"), SV = read("misc", "server.js");
check("wiring: its own docker (rules then the view), hidden the first time (h3.g.kenodock), 🎱 in the app strip, ✕ + ⛶ on its title bar, free credits, nothing in server.js",
  EJ.id === "kenodock" && EJ.scripts.join() === "kenocore.js,kenodock.js" && /h3\.g\.kenodock/.test(DJ) && /\["tX_kenodock", "🎱", "Keno"\]/.test(AS) && /id="knCloseBtn"/.test(DH) && /id="knMaxBtn"/.test(DH) && /body\.kn-full #kenodock/.test(DH) && /credits = 1000/.test(DJ) && !/keno/i.test(SV));
const GI = read(".gitignore"), MZ = read("scripts", "make_zips.sh");
check("3.266.1 wiring: kenoserver.js as the extension's server part; keno/ kept out of git and the zips; ⛶ = real full screen", EJ.server === "kenoserver.js" && /^\/keno\/$/m.test(GI) && /"\.\/keno\/\*"/.test(MZ) && /requestFullscreen/.test(DJ) && /fullscreenchange/.test(DJ));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
}
