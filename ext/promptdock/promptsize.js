/* bitGen Studio — ext/promptdock/promptsize.js (3.160.0): THE PROMPT BOX'S TEXT SIZE.
 * Tim: "add a font size slider for prompt input in prompt docker".
 *   The slider in the prompt menubar (#promptTextSize, 70 - 250 %) sizes the prompt input (#prompt: 0.84rem at 100 % - the
 *   app's textarea size); kept in this browser (localStorage h3.prompt.textSize); double-click the slider = 100 %.
 *   Ctrl + mouse wheel over the prompt box steps it by 5 %. The chat's own slider (ext/chatdock/chatsize.js) is separate.
 *   Pure (Node: scripts/test-pt316000.js): clamp(v), remOf(pct).
 */
(function (root) {
  "use strict";
  const KEY = "h3.prompt.textSize", MIN = 70, MAX = 250, STEP = 5, BASE = 0.84;
  /** a percentage kept in range and on the 5 % steps (anything odd = 100) */
  function clamp(v) { const n = Math.round(+v / STEP) * STEP; return isFinite(n) && n > 0 ? Math.max(MIN, Math.min(MAX, n)) : 100; }
  /** the prompt box's font size for a percentage, in rem */
  const remOf = (pct) => Math.round(BASE * clamp(pct)) / 100;
  const pure = { KEY, MIN, MAX, STEP, BASE, clamp, remOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  function apply(pct, keep) {
    const v = clamp(pct), box = $("prompt"), sl = $("promptTextSize"), out = $("promptTextSizeV");
    if (box) box.style.fontSize = remOf(v) + "rem";
    if (sl && +sl.value !== v) sl.value = String(v);
    if (out) out.textContent = v + "%";
    if (keep) { try { root.localStorage.setItem(KEY, String(v)); } catch (e) { /* private mode: this session only */ } }
    return v;
  }
  function boot() {
    const sl = $("promptTextSize"); if (!sl) return;
    let saved = 100; try { saved = clamp(root.localStorage.getItem(KEY) || 100); } catch (e) { /* fine */ }
    apply(saved, false);
    sl.addEventListener("input", () => apply(sl.value, true));
    sl.addEventListener("dblclick", () => apply(100, true));
    const box = $("prompt");
    if (box) box.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); apply(clamp(+sl.value + (e.deltaY < 0 ? STEP : -STEP)), true); }, { passive: false });
  }
  root.H3PromptSize = Object.assign({ apply }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
