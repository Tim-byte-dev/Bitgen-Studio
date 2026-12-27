/* bitGen Studio — ext/pushpulldock/ppundo.js (3.557.0): THE UNDO STEPS, SMALL - window.PPUndo.
 *
 * A step is the whole model as text. Drawing a cockpit of 900 small parts made each one 12 MB: 35 steps filled the 400 MB they may take
 * (so only the last 35 could be undone) and the browser ran out of memory in the end. One step differs from the next in a few places, so
 * only the newest KEEP steps are whole; an older one is kept as what differs from the step after it (its corners, its faces and the rest
 * each: the same start, the same end, the bytes between).
 *   push(L, text)   a step on the list L (a plain array: its length is the number of steps, its last KEEP items are plain text)
 *   pop(L)          the last step's text (undefined: none), the ones below made whole again as far as needed
 *   size(L)         characters + bytes it holds · trim(L, max, least)  the oldest go when it is over max (least steps always stay)
 * Pure (Node: scripts/test-undo557.js).
 */
(function (root) {
  "use strict";
  const KEEP = 3, STEP = 32768;
  const enc = new TextEncoder(), dec = new TextDecoder();
  /** where the model's text is cut: before its faces and after them (both texts are written in the same order: v, f, e, g ...) */
  function cuts(s) {
    const a = s.indexOf('],"f":['); if (a < 0) return [0, s.length];
    const b = s.indexOf('],"e":[', a); return [0, a, b < 0 ? a : b, s.length];
  }
  function sameStart(a, b) {
    const n = Math.min(a.length, b.length); let i = 0;
    while (i + STEP <= n && a.slice(i, i + STEP) === b.slice(i, i + STEP)) i += STEP;
    while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    return i;
  }
  function sameEnd(a, b, most) {
    let i = 0; const x = a.length, y = b.length;
    while (i + STEP <= most && a.slice(x - i - STEP, x - i) === b.slice(y - i - STEP, y - i)) i += STEP;
    while (i < most && a.charCodeAt(x - 1 - i) === b.charCodeAt(y - 1 - i)) i++;
    return i;
  }
  /** text as what differs from base -> {p: [[start, end, bytes] a part each], cut (where base is cut)} */
  function pack(text, base) {
    let A = cuts(text), B = cuts(base); if (A.length !== B.length) { A = [0, text.length]; B = [0, base.length]; }
    const p = []; let size = 0;
    for (let k = 0; k + 1 < A.length; k++) {
      const a = text.slice(A[k], A[k + 1]), b = base.slice(B[k], B[k + 1]), s = sameStart(a, b), e = sameEnd(a, b, Math.min(a.length, b.length) - s);
      let from = s, to = a.length - e;                                 // never through the middle of a two-part character
      if (from > 0 && /[\ud800-\udbff]/.test(a[from - 1])) from--; if (to < a.length && /[\udc00-\udfff]/.test(a[to])) to++;
      const mid = enc.encode(a.slice(from, to)); size += mid.length; p.push([from, a.length - to, mid]);
    }
    return { p, cut: B, size };
  }
  function unpack(x, base) {
    return x.p.map(([s, e, mid], k) => { const b = base.slice(x.cut[k], x.cut[k + 1]); return b.slice(0, s) + dec.decode(mid) + b.slice(b.length - e); }).join("");
  }
  const whole = (x) => typeof x === "string";
  function push(L, text) {
    L.push(text);
    for (let i = L.length - 1 - KEEP; i >= 0 && whole(L[i]) && whole(L[i + 1]); i--) L[i] = pack(L[i], L[i + 1]);
  }
  function pop(L) {
    const t = L.pop(); if (t === undefined) return undefined;
    let up = t;                                                          // (someone may have taken one off the list by hand: KEEP is 3, not 1)
    for (let i = L.length - 1; i >= 0 && i >= L.length - KEEP; i--) { if (!whole(L[i])) L[i] = unpack(L[i], up); up = L[i]; }
    return t;
  }
  const one = (x) => (whole(x) ? x.length : x.size + 100);
  const size = (L) => L.reduce((n, x) => n + one(x), 0);
  function trim(L, max, least) { let n = 0; for (let i = L.length - 1; i >= 0; i--) { n += one(L[i]); if (n > max && L.length - i > (least || 5)) { L.splice(0, i + 1); return; } } }
  const api = { push, pop, size, trim, pack, unpack, KEEP };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PPUndo = api;
})(typeof window !== "undefined" ? window : globalThis);
