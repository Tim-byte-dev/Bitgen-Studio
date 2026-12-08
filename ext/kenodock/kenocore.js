/* bitGen Studio — ext/kenodock/kenocore.js (3.266.0): 🎱 KENO - the rules (window.H3KenoCore; pure, no DOM).
 * Tim: "can we add a game, animated keno game with my computer time + date + 10 minutes as the seed" - asked: both kinds of draw,
 * free play credits (no real money anywhere).
 *
 *   SEEDS        a draw's numbers come ONLY from its seed - a date + time string of this computer's clock, so anyone can re-run it
 *                (🔍 Check): ⚡ Quick Draw = now + 10 minutes, to the second ("2026-12-08 15:42:07"); ⏰ the scheduled draw = its own
 *                date + time ("2026-12-08 15:51:47"), one every 2:00 - 2:30 (3.266.1; it was every 10 minutes)
 *   draw(seed)   20 different numbers of 1-80, in the order they come out: the seed hashed (cyrb128) -> sfc32 -> a Fisher-Yates
 *   PAYS         what a 1-credit ticket wins by spots picked (1-10) and catches; payout(picks, drawn, bet)
 *   seedOf(date) / slotOf(ms) / nextSlot(ms)   the clock -> seeds / the scheduled draws
 * 3.266.1 (Tim: "make the games about 2min to 2min30sec apart and save append each game to a daily csv file, allow a fullscreen mode"):
 *   the scheduled draws are 2:00 - 2:30 apart: from local midnight, each gap = 120 + (0-30) s taken from the seed of the draw before it
 *   (gapAfter) - so every draw time of any day can be worked out again (drawsOfDay), and its date + time is still its seed.
 *   CSV_HEAD / csvRow(e) - one line of the daily CSV (ext/kenodock/kenoserver.js writes it). */
(function (root) {
  "use strict";
  const NUMBERS = 80, DRAWN = 20, MAX_PICKS = 10, QUICK_AHEAD_MS = 10 * 60 * 1000, GAP_MIN = 120, GAP_MAX = 150;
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
  /** local midnight of the day ms is in */
  function dayStart(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
  /** the gap (seconds, 120-150) after a scheduled draw at time t - from that draw's own seed */
  const gapAfter = (t) => GAP_MIN + Math.floor(rngOf("gap|" + seedOf(t))() * (GAP_MAX - GAP_MIN + 1));
  const DAYS = new Map();
  /** every scheduled draw of the day ms is in (ms, ascending): from midnight, gap after gap (cached, the last few days) */
  function drawsOfDay(ms) {
    const d0 = dayStart(ms); if (DAYS.has(d0)) return DAYS.get(d0);
    const d1 = dayStart(d0 + 36 * 3600 * 1000), out = []; let t = d0;   // the next midnight (a 23 / 25-hour day too)
    for (;;) { t += gapAfter(t) * 1000; if (t >= d1) break; out.push(t); }
    DAYS.set(d0, out); if (DAYS.size > 4) DAYS.delete(DAYS.keys().next().value);
    return out;
  }
  /** the scheduled draw at or before ms / the next one after ms / the one before slotOf(ms) */
  function slotOf(ms) {
    const L = drawsOfDay(ms); let lo = 0, hi = L.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m] <= ms) { r = m; lo = m + 1; } else hi = m - 1; }
    if (r >= 0) return L[r];
    const y = drawsOfDay(dayStart(ms) - 1); return y[y.length - 1];
  }
  function nextSlot(ms) { const L = drawsOfDay(ms); for (const t of L) if (t > ms) return t; return drawsOfDay(dayStart(ms) + 36 * 3600 * 1000)[0]; }
  const prevSlot = (ms) => slotOf(slotOf(ms) - 1);
  /* the daily CSV: one line per game */
  const CSV_HEAD = "date,time,type,kind,seed,drawn,picks,spots,hits,bet,win,credits,note";
  const cell = (v) => { const s = String(v == null ? "" : v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  /** {type: draw | play, kind: ⚡ | ⏰, seed, drawn, picks, hits, bet, win, credits, note, at} -> one CSV line (date + time = the
   *  draw's for ⏰, the play's own for ⚡) */
  function csvRow(e) {
    const at = e.kind === "⏰" && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(e.seed || "") ? e.seed : seedOf(e.at || Date.now());
    const picks = e.picks || [], quick = e.kind === "⚡" ? "quick" : "scheduled";
    return [at.slice(0, 10), at.slice(11), e.type || "play", quick, e.seed, (e.drawn || []).join(" "), picks.join(" "), picks.length || "", e.type === "draw" ? "" : (e.hits == null ? "" : e.hits),
      e.type === "draw" ? "" : (e.bet == null ? "" : e.bet), e.type === "draw" ? "" : (e.win == null ? "" : e.win), e.credits == null ? "" : e.credits, e.note || ""].map(cell).join(",");
  }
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
  const api = { NUMBERS, DRAWN, MAX_PICKS, QUICK_AHEAD_MS, GAP_MIN, GAP_MAX, PAYS, cyrb128, draw, seedOf, quickSeed, dayStart, gapAfter, drawsOfDay, slotOf, nextSlot, prevSlot, catches, payout, validPicks, quickPick, CSV_HEAD, csvRow };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.H3KenoCore = api;
})(typeof window !== "undefined" ? window : globalThis);
