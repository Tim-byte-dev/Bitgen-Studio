/* ext/imageeditdock/pccompare.js — ◧ QUICK COMPARE (3.44.0): the picture BEFORE your edits beside it AFTER, split by a
 * divider you slide - left / right or top / bottom. window.PCCompare.
 *
 * Tim: "lets start with round 1" (docs/IMAGE-EDITOR-GAP.md Round 1 item 1).
 * "Before" = the document at the oldest step History still holds (as opened, unless more than 80 steps were made): the
 * editor walks History back to it, flattens it and walks forward again (E.historyTo - what the History panel does),
 * once per document state - cached until the oldest step changes. It is drawn over the canvas (an overlay), nothing
 * in the document changes, and you can keep editing while it is on.
 *   View ▸ ◧ Quick Compare (Alt+Ctrl+Q) toggles it; the bar: the divider (0..100 %), ⇅ / ⇆ the split, ✕.
 *   PCCompare.install(E) -> E.compare = {on(), toggle(force), set({at, split}), before()}
 *   pure: PCCompare.clip(split, at, w, h) -> {x, y, w, h} the part of the picture shown "before"
 */
(function (root) {
  "use strict";
  /** the "before" side: split "v" = a vertical divider (before on the left), "h" = a horizontal one (before on top) */
  function clip(split, at, w, h) {
    const a = Math.max(0, Math.min(1, +at));
    return split === "h" ? { x: 0, y: 0, w, h: Math.round(h * a) } : { x: 0, y: 0, w: Math.round(w * a), h };
  }

  function install(E) {
    const S = E.S, doc = E.doc || root.document;
    let active = false, at = 0.5, split = "v", cache = null, bar = null, computing = false, later = 0;
    function key() { return [S.name, S.w, S.h, S.undo.length ? S.undo[0] : null]; }
    function same(k) { return cache && cache.k[0] === k[0] && cache.k[1] === k[1] && cache.k[2] === k[2] && cache.k[3] === k[3]; }
    /** the picture as it was at the oldest History step (cached) */
    // never re-entered: each undo / redo on the walk repaints the overlay, and the overlay must not start a second walk
    // in the middle of the first (that tangled History) - it waits for this one (computing) and draws from the cache
    function before() {
      if (!S.w || computing) return cache ? cache.c : null;
      const k = key();
      if (same(k)) return cache.c;
      const now = S.undo.length;
      let c;
      computing = true;
      try {
        if (!now) c = E.flatten();                     // nothing done yet: before = now
        else { E.historyTo(0); try { c = E.flatten(); } finally { E.historyTo(now); } }
      } finally { computing = false; }
      cache = { k: key(), c, edits: now };
      return c;
    }
    function paintBar() {
      if (!bar) return;
      bar.querySelector("#pcCmpAt").value = Math.round(at * 100);
      bar.querySelector("#pcCmpSplit").textContent = split === "v" ? "⇆ Left | right" : "⇅ Top / bottom";
      bar.querySelector("#pcCmpNote").textContent = cache && !cache.edits ? "no edits yet" : "";
    }
    function showBar(on) {
      if (!on) { if (bar) bar.remove(); bar = null; return; }
      if (bar) return paintBar();
      const host = E.stage && E.stage.parentNode; if (!host) return;
      bar = doc.createElement("div"); bar.id = "pcCmpBar";
      bar.style.cssText = "position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:20;display:flex;gap:8px;align-items:center;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:4px 10px;font-size:12px;box-shadow:0 4px 14px #0008";
      bar.innerHTML = '<b>◧</b><span>Before</span><input type="range" id="pcCmpAt" min="0" max="100" style="width:180px" title="Slide the divider"><span>After</span>'
        + '<button type="button" class="ghost" id="pcCmpSplit" title="Split left | right or top / bottom"></button><span id="pcCmpNote" style="opacity:.7"></span>'
        + '<button type="button" class="ghost" id="pcCmpX" title="Close Quick Compare (Alt+Ctrl+Q)">✕</button>';
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      host.appendChild(bar);
      bar.querySelector("#pcCmpAt").oninput = (e) => { at = e.target.value / 100; E.drawOverlay(); };
      bar.querySelector("#pcCmpSplit").onclick = () => { split = split === "v" ? "h" : "v"; paintBar(); E.drawOverlay(); };
      bar.querySelector("#pcCmpX").onclick = () => toggle(false);
      paintBar();
    }
    function toggle(force) {
      let want = force == null ? !active : !!force;
      if (want && !S.w) { want = false; if (E.say) E.say("Open a picture first"); }
      if (want) before();                              // made BEFORE it is shown: nothing draws it half-way
      active = want;
      showBar(active); E.drawOverlay();
      return active;
    }
    E.compare = { on: () => active, toggle, before, set: (o) => { if (o && o.at != null) at = Math.max(0, Math.min(1, +o.at)); if (o && o.split) split = o.split === "h" ? "h" : "v"; paintBar(); E.drawOverlay(); } };
    if (E.overlayHooks) E.overlayHooks.push((g, px) => {
      if (!active || !S.w || computing) return;
      if (!(cache && same(key()))) {                   // the oldest step changed (History trimmed / another document): later, not inside a paint
        clearTimeout(later); later = setTimeout(() => { if (active) { before(); E.drawOverlay(); } }, 0);
        if (!cache || cache.k[0] !== S.name || cache.k[1] !== S.w || cache.k[2] !== S.h) return;
      }
      const b = cache.c; if (!b) return;
      const r = clip(split, at, S.w, S.h);
      if (r.w > 0 && r.h > 0) { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.drawImage(b, 0, 0); g.restore(); }
      g.lineWidth = 2 * px; g.strokeStyle = "#fff"; g.shadowColor = "#000"; g.shadowBlur = 3 * px;
      g.beginPath(); if (split === "h") { g.moveTo(0, r.h); g.lineTo(S.w, r.h); } else { g.moveTo(r.w, 0); g.lineTo(r.w, S.h); } g.stroke(); g.shadowBlur = 0;
      g.font = Math.round(12 * px) + "px sans-serif"; g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 3 * px;
      const tag = (t, x, y) => { g.strokeText(t, x, y); g.fillText(t, x, y); };
      if (split === "h") { tag("Before", 8 * px, Math.max(16 * px, r.h - 8 * px)); tag("After", 8 * px, Math.min(S.h - 6 * px, r.h + 18 * px)); }
      else { tag("Before", Math.max(6 * px, r.w - 52 * px), 18 * px); tag("After", Math.min(S.w - 44 * px, r.w + 8 * px), 18 * px); }
    });
    if (E.ui && E.ui.addCmd) E.ui.addCmd("view.compare", "◧ Quick Compare (before / after)", "Alt+Ctrl+Q", () => toggle(), { checked: () => active, enabled: () => !!S.w }, ["View", "view.maskov"]);
  }

  const api = { clip, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCCompare = api;
})(typeof window !== "undefined" ? window : globalThis);
