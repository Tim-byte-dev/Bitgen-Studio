/* bitGen Studio — ext/chatdock/chatsize.js (3.133.0): THE CHAT'S TEXT SIZE.
 * Tim: "add a slider to the top toolbar in chat docker to resize text".
 *   The slider in the chat bar (#chatTextSize, 70 - 200 %) sizes the chat's text (#chatlog: 0.8rem at 100 %; the speaker labels
 *   follow, they are in em); kept in this browser (localStorage h3.chat.textSize); double-click the slider = 100 %.
 *   Ctrl + mouse wheel over the chat steps it by 5 %.
 *   Pure (Node: scripts/test-chatsize.js): clamp(v), remOf(pct).
 */
(function (root) {
  "use strict";
  const KEY = "h3.chat.textSize", MIN = 70, MAX = 200, STEP = 5, BASE = 0.8;
  /** a percentage kept in range and on the 5 % steps (anything odd = 100) */
  function clamp(v) { const n = Math.round(+v / STEP) * STEP; return isFinite(n) && n > 0 ? Math.max(MIN, Math.min(MAX, n)) : 100; }
  /** the chat's font size for a percentage, in rem */
  const remOf = (pct) => Math.round(BASE * clamp(pct)) / 100;
  const pure = { KEY, MIN, MAX, STEP, BASE, clamp, remOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  function apply(pct, keep) {
    const v = clamp(pct), log = $("chatlog"), sl = $("chatTextSize"), out = $("chatTextSizeV");
    if (log) log.style.fontSize = remOf(v) + "rem";
    if (sl && +sl.value !== v) sl.value = String(v);
    if (out) out.textContent = v + "%";
    if (keep) { try { root.localStorage.setItem(KEY, String(v)); } catch (e) { /* private mode: this session only */ } }
    return v;
  }
  function boot() {
    const sl = $("chatTextSize"); if (!sl) return;
    let saved = 100; try { saved = clamp(root.localStorage.getItem(KEY) || 100); } catch (e) { /* fine */ }
    apply(saved, false);
    sl.addEventListener("input", () => apply(sl.value, true));
    sl.addEventListener("dblclick", () => apply(100, true));
    const log = $("chatlog");
    if (log) log.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); apply(clamp(+sl.value + (e.deltaY < 0 ? STEP : -STEP)), true); }, { passive: false });
  }
  root.H3ChatSize = Object.assign({ apply }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
