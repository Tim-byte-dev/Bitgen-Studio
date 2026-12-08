/* bitGen Studio — ext/kenodock/kenocore.js (3.266.0): 🎱 KENO - the rules (window.H3KenoCore; pure, no DOM).
 * Tim: "can we add a game, animated keno game with my computer time + date + 10 minutes as the seed" - asked: both kinds of draw,
 * free play credits (no real money anywhere).
 *
 *   SEEDS        a draw's numbers come ONLY from its seed - a date + time string of this computer's clock, so anyone can re-run it
 *                (🔍 Check): ⚡ Quick Draw = now + 10 minutes, to the second ("2026-12-08 15:42:07"); ⏰ the scheduled draw = its own
 *                10-minute mark ("2026-12-08 15:50:00"), one every 10 minutes
 *   draw(seed)   20 different numbers of 1-80, in the order they come out: the seed hashed (cyrb128) -> sfc32 -> a Fisher-Yates
 *   PAYS         what a 1-credit ticket wins by spots picked (1-10) and catches; payout(picks, drawn, bet)
 *   seedOf(date) / slotOf(ms) / nextSlot(ms)   the clock -> seeds / 10-minute marks */
(function (root) {
  "use strict";
  const NUMBERS = 80, DRAWN = 20, MAX_PICKS = 10, SLOT_MS = 10 * 60 * 1000, QUICK_AHEAD_MS = 10 * 60 * 1000;
  /** a string -> four 32-bit numbers (cyrb128) */
  function cyrb128(str) {
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (let i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  }
  /** sfc32 -> a function giving 0 <= x < 1 */
  function sfc32(a, b, c, d) {
    return function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }
  function rngOf(seed) { const s = cyrb128("bitGen keno|" + String(seed)), r = sfc32(s[0], s[1], s[2], s[3]); for (let i = 0; i < 15; i++) r(); return r; }
  /** the 20 numbers a seed draws, in order */
  function draw(seed) {
    const r = rngOf(seed), a = []; for (let i = 1; i <= NUMBERS; i++) a.push(i);
    for (let i = 0; i < DRAWN; i++) { const j = i + Math.floor(r() * (NUMBERS - i)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, DRAWN);
  }
  const two = (n) => String(n).padStart(2, "0");
  /** a time (ms) -> its seed text, this computer's own clock and zone: "YYYY-MM-DD HH:MM:SS" */
  function seedOf(ms) { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; }
  /** ⚡ Quick Draw's seed: now + 10 minutes */
  const quickSeed = (nowMs) => seedOf(nowMs + QUICK_AHEAD_MS);
  /** the 10-minute mark at or before ms (local time) / the next one after ms */
  function slotOf(ms) { const d = new Date(ms); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() - (d.getMinutes() % 10)); return d.getTime(); }
  const nextSlot = (ms) => slotOf(ms) + SLOT_MS;
  // what 1 credit wins - [spots] = {catches: pays}; free play only. Paid back over many draws (exact, by the odds): 69-76% of the bets
  // for every number of spots - about what a keno lounge pays
  const PAYS = {
    1: { 1: 3 }, 2: { 2: 12 }, 3: { 2: 1, 3: 42 }, 4: { 2: 1, 3: 4, 4: 100 }, 5: { 3: 1, 4: 12, 5: 750 },
    6: { 3: 1, 4: 4, 5: 90, 6: 1800 }, 7: { 3: 1, 4: 2, 5: 15, 6: 300, 7: 5000 }, 8: { 4: 1, 5: 10, 6: 90, 7: 1000, 8: 20000 },
    9: { 5: 5, 6: 40, 7: 300, 8: 4000, 9: 30000 }, 10: { 0: 2, 5: 2, 6: 20, 7: 100, 8: 1000, 9: 5000, 10: 50000 },
  };
  function catches(picks, drawn) { const d = new Set(drawn); return (picks || []).filter((n) => d.has(n)).length; }
  /** {hits, win} for a ticket */
  function payout(picks, drawn, bet) {
    const n = (picks || []).length, hits = catches(picks, drawn), t = PAYS[n] || {};
    return { spots: n, hits, win: (t[hits] || 0) * Math.max(0, +bet || 0) };
  }
  /** the picks are fine? (1-10 different numbers 1-80) */
  const validPicks = (p) => Array.isArray(p) && p.length >= 1 && p.length <= MAX_PICKS && new Set(p).size === p.length && p.every((n) => Number.isInteger(n) && n >= 1 && n <= NUMBERS);
  /** ✨ quick pick: n numbers from a seed too (so it can be re-made) */
  function quickPick(n, seed) { const r = rngOf("pick|" + seed), a = []; for (let i = 1; i <= NUMBERS; i++) a.push(i); const k = Math.max(1, Math.min(MAX_PICKS, n | 0)); for (let i = 0; i < k; i++) { const j = i + Math.floor(r() * (NUMBERS - i)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a.slice(0, k).sort((x, y) => x - y); }
  const api = { NUMBERS, DRAWN, MAX_PICKS, SLOT_MS, QUICK_AHEAD_MS, PAYS, cyrb128, draw, seedOf, quickSeed, slotOf, nextSlot, catches, payout, validPicks, quickPick };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.H3KenoCore = api;
})(typeof window !== "undefined" ? window : globalThis);
