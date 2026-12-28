/* bitGen Studio — ext/pushpulldock/ppbusy.js (3.568.0): THE SKETCHER SAYS THAT IT IS LOADING - window.PPBusy.
 *
 * Tim, 29 Dec (verbatim): "maybe it was loading but slowly, show loading animation if file is loading".
 *   during(what, fn)   runs fn() with the card over the view: what it opens, the step it is at, the seconds. One inside another = one card.
 *   step(text)         the step now; resolves when it has been PAINTED - building a big model keeps the page busy, and a word set just before
 *                      that would only show when it is over
 * The two moving parts are moved with transform only: the browser goes on moving them while the page itself is busy. */
(function (root) {
  "use strict";
  const doc = root.document; if (!doc) return;
  const $ = (id) => doc.getElementById(id); let n = 0, t0 = 0, clock = 0;
  const painted = () => new Promise((ok) => { if (doc.hidden) return ok(); let done = false; const end = () => { if (!done) { done = true; ok(); } }; root.requestAnimationFrame(() => root.requestAnimationFrame(end)); setTimeout(end, 250); });
  function card() {
    let c = $("ppBusy"); if (c) return c; const v = $("ppView"); if (!v) return null;
    c = doc.createElement("div"); c.id = "ppBusy"; c.setAttribute("role", "status"); c.hidden = true;
    c.innerHTML = '<div class="b"><div class="spin"><i></i><i></i><i></i></div><div class="t"><b></b><span></span><em></em></div><div class="bar"><i></i></div></div>'; v.appendChild(c); return c;
  }
  function secs() { const c = $("ppBusy"), s = Math.round((Date.now() - t0) / 1000); if (c && s >= 2) c.querySelector("em").textContent = s + " s"; }
  async function during(what, fn) {
    const c = card(); n++;
    if (c && n === 1) { c.querySelector("b").textContent = what; c.querySelector("span").textContent = "reading the file…"; c.querySelector("em").textContent = ""; c.hidden = false; t0 = Date.now(); clock = setInterval(secs, 1000); await painted(); }
    try { return await fn(); } finally { if (--n === 0 && c) { clearInterval(clock); c.hidden = true; } }
  }
  function step(text) { const c = $("ppBusy"); if (!n || !c) return Promise.resolve(); c.querySelector("span").textContent = text; return painted(); }
  root.PPBusy = { during, step, on: () => n > 0 };
  const st = doc.createElement("style"); st.textContent = "#ppBusy{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(12,14,18,.45);animation:ppbIn .18s .12s both}#ppBusy[hidden]{display:none}"
    + "#ppBusy .b{min-width:250px;max-width:min(420px,90%);padding:16px 20px 14px;border-radius:12px;background:var(--panel,#1b1a17);border:1px solid var(--line,#3a362e);box-shadow:0 10px 40px rgba(0,0,0,.5);display:grid;grid-template-columns:46px 1fr;gap:4px 14px;align-items:center}"
    + "#ppBusy .spin{position:relative;width:42px;height:42px}#ppBusy .spin i{position:absolute;border:2.5px solid transparent;border-radius:50%;will-change:transform}#ppBusy .spin i:nth-child(1){inset:0;border-top-color:var(--accent,#f59e2c);animation:ppbTurn 1.1s linear infinite}#ppBusy .spin i:nth-child(2){inset:7px;border-right-color:#6fb7ff;animation:ppbTurn 1.6s linear infinite reverse}#ppBusy .spin i:nth-child(3){inset:14px;border-bottom-color:var(--accent,#f59e2c);animation:ppbTurn .8s linear infinite}"
    + "#ppBusy .t{min-width:0;font-size:12.5px;color:var(--dim,#9a917f);display:flex;flex-direction:column;gap:3px}#ppBusy .t b{color:var(--text,#eee6d6);font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ppBusy .t em{font-style:normal;font-variant-numeric:tabular-nums}#ppBusy .t em:empty{display:none}"
    + "#ppBusy .bar{grid-column:1/-1;height:3px;margin-top:9px;border-radius:2px;overflow:hidden;background:rgba(255,255,255,.08)}#ppBusy .bar i{display:block;width:35%;height:100%;border-radius:2px;background:var(--accent,#f59e2c);will-change:transform;animation:ppbGo 1.3s ease-in-out infinite alternate}"
    + "@keyframes ppbTurn{to{transform:rotate(360deg)}}@keyframes ppbGo{from{transform:translateX(-20%)}to{transform:translateX(210%)}}@keyframes ppbIn{from{opacity:0}to{opacity:1}}";
  doc.head.appendChild(st);
})(typeof window !== "undefined" ? window : globalThis);
