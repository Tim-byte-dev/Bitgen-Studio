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
check("⏰ the 10-minute marks: 15:47:33 -> this mark 15:40:00, the next draw 15:50:00 (its seed)", K.seedOf(K.slotOf(t0)) === "2026-12-08 15:40:00" && K.seedOf(K.nextSlot(t0)) === "2026-12-08 15:50:00" && K.seedOf(K.nextSlot(new Date(2026, 11, 8, 15, 50, 0).getTime())) === "2026-12-08 16:00:00");
check("the pay table: 1 to 10 spots; 10 spots pays 2 for none caught, 50,000 for all ten", Object.keys(K.PAYS).length === 10 && K.PAYS[10][0] === 2 && K.PAYS[10][10] === 50000 && K.PAYS[1][1] === 3);
const pick = [61, 28, 13, 1, 2];
check("payout: 5 spots, 3 caught (61, 28, 13) at 5 credits = 1 × 5 = 5; nothing caught = 0", K.payout(pick, d1, 5).hits === 3 && K.payout(pick, d1, 5).win === 5 && K.payout([1, 2, 3], d1, 5).win === 0);
const Cb = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
const rtp = []; for (let n = 1; n <= 10; n++) { let e = 0; for (let k = 0; k <= n; k++) e += (K.PAYS[n][k] || 0) * Cb(n, k) * Cb(80 - n, 20 - k) / Cb(80, 20); rtp.push(+e.toFixed(3)); }
check("…every number of spots pays back about what a keno lounge does: 69-76% of the bets (exact, by the odds)", rtp.every((x) => x >= 0.69 && x <= 0.77), rtp);
check("validPicks: 1-10 different whole numbers of 1-80", K.validPicks([5]) && K.validPicks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) && !K.validPicks([]) && !K.validPicks([1, 1]) && !K.validPicks([0, 5]) && !K.validPicks([81]) && !K.validPicks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) && !K.validPicks([2.5]));
const qp = K.quickPick(7, "abc");
check("quickPick: n different numbers, sorted, from a seed (the same seed = the same picks)", qp.length === 7 && new Set(qp).size === 7 && qp.join() === K.quickPick(7, "abc").join() && qp.every((x, i) => !i || qp[i - 1] < x));
const EJ = JSON.parse(read("ext", "kenodock", "ext.json")), DJ = read("ext", "kenodock", "kenodock.js"), DH = read("ext", "kenodock", "dock.html"), AS = read("static", "appstrip.js"), SV = read("misc", "server.js");
check("wiring: its own docker (rules then the view), hidden the first time (h3.g.kenodock), 🎱 in the app strip, ✕ + ⛶ on its title bar, free credits, nothing in server.js",
  EJ.id === "kenodock" && EJ.scripts.join() === "kenocore.js,kenodock.js" && /h3\.g\.kenodock/.test(DJ) && /\["tX_kenodock", "🎱", "Keno"\]/.test(AS) && /id="knCloseBtn"/.test(DH) && /id="knMaxBtn"/.test(DH) && /body\.kn-full #kenodock/.test(DH) && /credits = 1000/.test(DJ) && !/keno/i.test(SV));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
