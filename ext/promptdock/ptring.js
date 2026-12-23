/* bitGen Studio — ext/promptdock/ptring.js (3.526.0): THE PROMPT'S BUTTONS IN A RING (window.H3PtRing).
 *
 * Tim: "can we make all the buttons on the left of the prompt input in prompt docker into a ring menu, default hidden, shift+click on the
 * prompt input makes it visible, esc hides it again".
 *   Shift+click in the prompt box   the ring opens round the mouse (kept on the screen); again = there
 *   Esc / a click beside it or in the hole   hides it (Esc does nothing else then)
 *   a button that writes something (🎬 🖼 📹 🎵 🎤 🩹) or opens a box (🏛) closes the ring behind it - the prompt box is under it, ready to
 *   type in; the switches (🌐 🧰 🎛 🎯 💻 🎮) stay open, lit while on. The whole wedge is the button; Ctrl / Shift / right-click reach it as before
 *   what a switch says when it goes on or off is said in the hole (a box with OK when the ring is not open)
 *   ← → go round it once a button has the focus
 *   #ptRingOn                       the switches that are ON, small beside ＋ (a hidden 🎯 or 🌐 changes what Send does) - a click opens the ring
 * The buttons are the ones of dock.html's #ptools - their ids, handlers and words are untouched; the box itself becomes the ring, on the page's
 * body (a docker would clip it). A button added later (🏛) takes its place. A touch screen has no Shift+click: there they stay a column.
 * Pure (Node: scripts/test-ptring526.js): spots, sectorAt, wedge, place.
 */
(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  /** the middles of n wedges, the first at the top, clockwise: [{x, y, a}] round (0, 0) at distance m */
  function spots(n, m) { return Array.from({ length: n }, (_, i) => { const a = i * TAU / n - Math.PI / 2; return { x: Math.cos(a) * m, y: Math.sin(a) * m, a }; }); }
  /** the wedge under (dx, dy) from the middle, -1 in the hole or outside */
  function sectorAt(dx, dy, n, r, R) {
    const d = Math.hypot(dx, dy); if (!(n > 0) || d < r || d > R) return -1;
    return Math.floor((((Math.atan2(dy, dx) + Math.PI / 2 + TAU / n / 2) % TAU) + TAU) % TAU / (TAU / n)) % n;
  }
  /** wedge i of n as an SVG path round (0, 0) */
  function wedge(i, n, r, R) {
    const s = TAU / n, a = i * s - Math.PI / 2 - s / 2, b = a + s, big = s > Math.PI ? 1 : 0, p = (q, a1) => `${(Math.cos(a1) * q).toFixed(2)} ${(Math.sin(a1) * q).toFixed(2)}`;
    if (n === 1) return `M0 ${-R}A${R} ${R} 0 1 1 -0.01 ${-R}ZM0 ${-r}A${r} ${r} 0 1 0 0.01 ${-r}Z`;
    return `M${p(R, a)}A${R} ${R} 0 ${big} 1 ${p(R, b)}L${p(r, b)}A${r} ${r} 0 ${big} 0 ${p(r, a)}Z`;
  }
  /** the middle for a click at (x, y) and how much smaller it must be drawn to fit: the ring stays whole on the screen */
  function place(x, y, R, vw, vh, gap) {
    const g = gap == null ? 6 : gap, k = Math.min(1, (Math.min(vw, vh) / 2 - g) / R), q = R * k + g;
    return { x: Math.min(Math.max(x, q), vw - q), y: Math.min(Math.max(y, q), vh - q), k };
  }
  const NAMES = { ptScreenplay: "Screenplay", ptImage: "Image prompt", ptVideo: "Video prompt", ptSong: "Song", ptMusicVideo: "Music video", ptRestore: "Fix photo", ptWeb: "Web search",
    ptFiles: "Files", ptApp: "App actions", ptGoal: "Goal mode", ptCouncil: "Council", ptCode: "Code", ptUe: "Unreal" };
  const pure = { spots, sectorAt, wedge, place, NAMES };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id), R = 196, r0 = 92, MID = 146, NS = "http://www.w3.org/2000/svg";
  let box = null, svg = null, mid = null, shown = false;
  const touch = () => !!(root.matchMedia && root.matchMedia("(hover: none) and (pointer: coarse)").matches);
  const buttons = () => (box ? [...box.children].filter((b) => b.tagName === "BUTTON" && b.style.display !== "none") : []);
  const nameOf = (b) => NAMES[b.id] || b.getAttribute("aria-label") || b.title.split("\n")[0].slice(0, 24);
  const isOn = (b) => b.getAttribute("aria-pressed") === "true";
  /** a switch stays open; what writes into the prompt or opens a box closes the ring behind it */
  const stays = (b) => b.hasAttribute("aria-pressed") && b.id !== "ptCouncil";
  function css() {
    if ($("ptRingCss")) return;
    const s = doc.createElement("style"); s.id = "ptRingCss";
    s.textContent = "#ptools.ptcol{display:flex;flex-direction:column;gap:6px;flex:0 0 auto;align-self:flex-start}"
      + `#ptools.ptring{position:fixed;left:0;top:0;width:${2 * R}px;height:${2 * R}px;margin:-${R}px 0 0 -${R}px;border-radius:50%;z-index:2147483640;display:none;user-select:none;filter:drop-shadow(0 8px 26px rgba(0,0,0,.55))}`
      + "#ptools.ptring.open{display:block;animation:ptringin .12s ease-out}@keyframes ptringin{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion:reduce){#ptools.ptring.open{animation:none}}"
      + "#ptools.ptring>svg{position:absolute;inset:0;overflow:visible;pointer-events:none}"
      + "#ptools.ptring path{fill:color-mix(in srgb,var(--panel,#1b1814) 97%,transparent);stroke:var(--line,#3a342a);stroke-width:1;transition:fill .1s}"
      + "#ptools.ptring circle{fill:rgba(0,0,0,.82)}"
      + "#ptools.ptring path.hot{fill:var(--panel-2,#2b251c)}#ptools.ptring path.lit{fill:color-mix(in srgb,var(--tiger,#f59e2c) 26%,var(--panel,#1b1814))}#ptools.ptring path.lit.hot{fill:color-mix(in srgb,var(--tiger,#f59e2c) 38%,var(--panel,#1b1814))}"
      + "#ptools.ptring>button{position:absolute;width:62px;height:34px;margin:-27px 0 0 -31px;padding:0;border:0!important;background:none!important;box-shadow:none!important;font-size:20px;line-height:34px;cursor:pointer;outline-offset:3px}"
      + "#ptools.ptring>button:not(:focus-visible){outline:none!important}"
      + "#ptools.ptring>.rl{position:absolute;width:68px;margin:9px 0 0 -34px;text-align:center;font-size:10.5px;line-height:1.15;color:var(--text,#e8e2d6);pointer-events:none}#ptools.ptring>.rl.lit{color:var(--tiger,#f59e2c)}"
      + `#ptools.ptring>.rm{position:absolute;left:${R}px;top:${R}px;width:${2 * r0 - 34}px;transform:translateY(-50%);margin:0 0 0 -${r0 - 17}px;overflow-wrap:anywhere;text-align:center;pointer-events:none;color:#fff;text-shadow:0 1px 3px #000,0 0 8px #000}#ptools.ptring>.rm b{display:block;font-size:13px;line-height:1.5}#ptools.ptring>.rm span{display:block;font-size:10.5px;line-height:1.3;opacity:.9}`
      + "#ptRingOn{white-space:nowrap;padding:1px 6px;border-color:var(--tiger,#f59e2c)!important}";
    doc.head.appendChild(s);
  }
  /** the wedges, the names and the buttons' places (again when a button joins) */
  function draw() {
    const B = buttons(), n = B.length, at = spots(n, MID);
    box.querySelectorAll(":scope > .rl").forEach((x) => x.remove());
    svg.textContent = "";
    B.forEach((b, i) => {
      const w = doc.createElementNS(NS, "path"); w.setAttribute("d", wedge(i, n, r0, R)); svg.appendChild(w);
      b.style.left = R + at[i].x + "px"; b.style.top = R + at[i].y + "px";
      const l = doc.createElement("span"); l.className = "rl"; l.textContent = nameOf(b); l.style.left = R + at[i].x + "px"; l.style.top = R + at[i].y + "px"; box.appendChild(l);
    });
    const h = doc.createElementNS(NS, "circle"); h.setAttribute("r", r0); svg.appendChild(h);      // the hole: a shade, so its words can be read
    light();
  }
  function light() {
    if (!box) return;
    const B = buttons();
    if (shown || box.classList.contains("ptring")) B.forEach((b, i) => { const w = svg.children[i], l = box.querySelectorAll(":scope > .rl")[i]; if (w) w.classList.toggle("lit", isOn(b)); if (l) l.classList.toggle("lit", isOn(b)); });
    const on = B.filter(isOn), c = $("ptRingOn"); if (!c) return;
    c.style.display = on.length && box.classList.contains("ptring") ? "" : "none";
    const t = on.map((b) => b.textContent.trim()).join(" "); if (c.textContent !== t) c.textContent = t;
    c.title = "On for the chat: " + on.map(nameOf).join(", ") + " - click: the ring with every tool (or Shift+click in the prompt box)";
  }
  let hot = -1, msg = "", msgAt = -1;
  function hover(i) {
    if (i === hot) return; hot = i; if (i !== msgAt) msg = "";
    svg.querySelectorAll("path").forEach((w, k) => w.classList.toggle("hot", k === i));
    const b = buttons()[i]; mid.innerHTML = "<b></b><span></span>";
    mid.children[0].textContent = b ? nameOf(b) : ""; mid.children[1].textContent = msg ? msg : b ? (stays(b) ? (isOn(b) ? "on - click: off" : "off - click: on") : "") : "Esc closes";
    box.style.cursor = b ? "pointer" : ""; box.title = b ? b.title : "";
  }
  /** a switch's own words ("🌐 web search on - …") are said in the hole while the ring is open - a box with OK for each switch would cover the ring */
  function note(t) { if (!shown) return false; msg = String(t); msgAt = hot; const i = hot; hot = -2; hover(i); return true; }
  const under = (e) => { const q = box.getBoundingClientRect(), k = q.width / (2 * R) || 1; return sectorAt((e.clientX - q.left) / k - R, (e.clientY - q.top) / k - R, buttons().length, r0, R); };
  function open(x, y) {
    if (!box || !box.classList.contains("ptring")) return false;
    const p = $("prompt"), q = p ? p.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    const w = place(x == null ? q.left + q.width / 2 : x, y == null ? q.top + q.height / 2 : y, R, root.innerWidth, root.innerHeight);
    box.style.left = w.x + "px"; box.style.top = w.y + "px"; box.style.transform = w.k < 1 ? `scale(${w.k})` : "";
    shown = true; hot = -2; msg = ""; draw(); hover(-1); box.classList.add("open");
    if (root.H3TestEvent) { try { root.H3TestEvent("pt_ring", "open"); } catch (e) { /* the 🧪 list */ } }
    return true;
  }
  function close(back) {
    if (!shown) return false;
    shown = false; const had = box.contains(doc.activeElement); box.classList.remove("open");
    if (back || had) { const p = $("prompt"); if (p) p.focus({ preventScroll: true }); }
    return true;
  }
  function wire() {
    box.addEventListener("pointermove", (e) => hover(under(e)));
    box.addEventListener("pointerleave", () => hover(-1));
    box.addEventListener("focusin", (e) => { const i = buttons().indexOf(e.target); if (i >= 0) hover(i); });
    box.addEventListener("mousedown", (e) => e.preventDefault());                    // the caret stays in the prompt box
    const pass = (type) => (e) => {
      if (!shown) return;
      let b = e.target.closest ? e.target.closest("#ptools > button") : null;
      if (!b) {                                                                     // the wedge round it: the button gets the same click
        b = buttons()[under(e)]; if (type === "contextmenu") e.preventDefault(); else if (!b) close(true);   // the hole
        if (b) b.dispatchEvent(new root.MouseEvent(type, { bubbles: true, cancelable: true, view: root, clientX: e.clientX, clientY: e.clientY, button: e.button, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey }));
        return;
      }
      if (type === "contextmenu" ? e.defaultPrevented : !stays(b)) { close(type === "click" && b.id !== "ptCouncil"); return; }
      light(); hot = -2; hover(buttons().indexOf(b));
    };
    box.addEventListener("click", pass("click")); box.addEventListener("contextmenu", pass("contextmenu"));
    box.addEventListener("keydown", (e) => {
      const B = buttons(), i = B.indexOf(doc.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (i >= 0 && d) { e.preventDefault(); e.stopPropagation(); B[(i + d + B.length) % B.length].focus(); }
    });
    doc.addEventListener("mousedown", (e) => {
      if (e.target && e.target.id === "prompt" && e.shiftKey && e.button === 0 && !e.ctrlKey && !e.altKey && !e.metaKey && box.classList.contains("ptring")) {
        e.preventDefault(); e.target.focus({ preventScroll: true }); open(e.clientX, e.clientY); return;      // (a text selection is not stretched by it)
      }
      if (shown && !box.contains(e.target) && !(e.target.closest && e.target.closest("#ptRingOn"))) close();
    }, true);
    root.addEventListener("keydown", (e) => {
      if (!shown || e.key !== "Escape" || doc.querySelector("dialog:modal")) return;
      e.preventDefault(); e.stopImmediatePropagation(); close(true);
    }, true);
    root.addEventListener("resize", () => close());
    new root.MutationObserver((L) => {
      if (L.some((m) => m.type === "childList" && [...m.addedNodes, ...m.removedNodes].some((x) => x.tagName === "BUTTON"))) draw(); else if (L.some((m) => m.type === "attributes")) light();
    }).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
  }
  function boot() {
    box = $("ptools"); if (!box || box.dataset.ring) return; box.dataset.ring = "1"; css();
    if (touch()) { box.className = "ptcol"; return; }                               // no Shift+click there: the column, as it was
    svg = doc.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `${-R} ${-R} ${2 * R} ${2 * R}`); svg.setAttribute("aria-hidden", "true");
    mid = doc.createElement("div"); mid.className = "rm"; box.prepend(svg); mid.setAttribute("role", "status"); box.appendChild(mid);
    box.className = "ptring"; box.setAttribute("role", "toolbar"); box.setAttribute("aria-label", "The prompt's tools"); doc.body.appendChild(box);
    const plus = $("pdAttachBtn"), c = doc.createElement("button"); c.type = "button"; c.id = "ptRingOn"; c.className = "ghost ibtn"; c.style.display = "none"; c.setAttribute("aria-label", "The prompt's tools that are on");
    c.addEventListener("click", () => { if (shown) close(true); else { const q = c.getBoundingClientRect(); open(q.left + q.width / 2, q.top); } });
    if (plus) plus.insertAdjacentElement("afterend", c);
    wire(); draw(); hot = -2; hover(-1);
  }
  root.H3PtRing = Object.assign({ open, close, note, shown: () => shown }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
