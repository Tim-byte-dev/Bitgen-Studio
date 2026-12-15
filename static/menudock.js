/* bitGen Studio — static/menudock.js (3.387.0): ☰ THE MENU DOCKER, window.H3MenuDock (+ require() in Node for the pure part).
 *
 * Tim (15 Dec, verbatim): "make a floating docker for menu items, it will be a vertical docker for icon only buttons to open other
 * dockers, put comfui, negative,models,lora, unreal view,room,calendar,gpu,docker and voice dockers in the menu docker as icon only with
 * tooltip (name of docker). highlight the button when docker is enabled turn off highlight when docker is hidden/closed."
 *
 *   THE DOCKER     a floating docker like Negative / Models (static/secfloat.js SecFloat.add, id "menudock"): it floats, docks beside /
 *                  inside another docker, remembers where it is (docker_status.json floats.menudock); its title bar is slimmed to
 *                  "☰" + ✕ so it can be one button wide. ☰ in the statusbar shows / hides it; shown the first time bitGen opens.
 *   THE BUTTONS    one icon each, top to bottom, the tooltip = the docker's name. A click shows the docker - or hides it when it is
 *                  showing - the same way its own button does:
 *                    a bottom docker   toggleDockGone (ComfyUI, Unreal View, Room, Calendar)     shown = no .dockgone
 *                    a floating one    SecFloat.show (Negative, Models, LoRA, GPU)                shown = #sf-<id> without .sf-hidden
 *                    its own button    clicks it (▣ Docker - dockgroup.js, 🎙 Voice - voicechat.js) shown = that button is .on
 *   LIT            while the docker shows - and dark again however it was hidden or closed (its ✕, its statusbar button, a key,
 *                  a saved docker set): each docker's element is watched (MutationObserver on its class), plus a check every 1.5 s
 *                  for dockers that come later (an extension) or buttons made again. A docker that is not in this install is dimmed.
 *   🖥 GPU         Tim's rule (2.754.0, "no point confusing people"): the GPU docker exists only while Settings ▸ Remote generation ▸
 *                  Use remote generation is ticked - otherwise its button is dimmed and its tooltip says so.
 * Pure (Node: scripts/test-menu387.js): ITEMS, stateOf(item, get), itemHtml(item, on, here).
 */
(function (root) {
  "use strict";
  const ITEMS = [
    { id: "comfy", icon: "🕸", title: "ComfyUI", dock: "comfydock" },
    { id: "neg", icon: "⛔", title: "Negative prompt", win: "negprompt" },
    { id: "models", icon: "🧩", title: "Model manager", win: "modelmgr" },
    { id: "lora", icon: "🎓", title: "LoRA & fine-tune trainer", win: "loratrain" },
    { id: "unreal", icon: "🎮", title: "Unreal View", dock: "ueviewdock" },
    { id: "room", icon: "👥", title: "Room", dock: "roomdock" },
    { id: "calendar", icon: "📅", title: "Calendar", dock: "calendardock" },
    { id: "gpu", icon: "🖥", title: "GPU", win: "rgen", needs: "remote" },   // only with Settings ▸ Remote generation ▸ Use remote generation (Tim, 2.754.0)
    { id: "docker", icon: "▣", title: "Docker", btn: "tDG" },
    { id: "voice", icon: "🎙", title: "Voice chat", btn: "tVoice" },
  ];
  /** the element that tells whether the item's docker shows (get = document.getElementById) */
  function targetOf(it, get) { return it.dock ? get(it.dock) : it.win ? get("sf-" + it.win) : it.btn ? get(it.btn) : null; }
  /** true = showing, false = hidden / closed, null = not in this install - pure */
  function stateOf(it, get) {
    const el = targetOf(it, get); if (!el || !el.classList) return null;
    if (it.dock) return !el.classList.contains("dockgone");
    if (it.win) return !el.classList.contains("sf-hidden");
    return el.classList.contains("on");
  }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** one icon button - pure */
  function itemHtml(it, on, here) {
    return `<button type="button" class="mdbtn${on ? " on" : ""}" data-md="${esc(it.id)}" title="${esc(it.title)}${here === false ? " (not in this install)" : ""}" aria-label="${esc(it.title)}" aria-pressed="${on ? "true" : "false"}"${here === false ? " disabled" : ""}>${esc(it.icon)}</button>`;
  }
  const pure = { ITEMS, stateOf, itemHtml, targetOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id), ID = "menudock";
  const CSS = ".mdcol{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px}"
    + ".mdcol .mdbtn{width:36px;height:36px;padding:0;display:flex;align-items:center;justify-content:center;font-size:18px;line-height:1;border-radius:8px;"
    + "border:1px solid transparent;background:transparent;cursor:pointer;filter:grayscale(.35);opacity:.8}"
    + ".mdcol .mdbtn:hover{background:rgba(255,255,255,.07);opacity:1;filter:none}"
    + ".mdcol .mdbtn.on{background:color-mix(in srgb,var(--tiger,#e8892c) 24%,transparent);border-color:var(--tiger,#e8892c);box-shadow:0 0 7px color-mix(in srgb,var(--tiger,#e8892c) 55%,transparent);opacity:1;filter:none}"
    + ".mdcol .mdbtn:disabled{opacity:.25;cursor:default}"
    // the slim title bar: ☰ + ✕ only, so the docker can be one button wide
    + "#sf-menudock .sfhead{padding:3px 4px 3px 7px;gap:2px;justify-content:space-between}#sf-menudock .sfk,#sf-menudock .sfmin,#sf-menudock .sfmax{display:none}"
    + "#sf-menudock .sft{font-size:13px}#sf-menudock .sfx{padding:0 4px}"
    + "#sf-menudock.secfloat.df-float{min-width:50px}#sf-menudock .sfbody{padding:0}";   // a docker's body has 11 px padding - it squeezed the column to 30 px   // every floating docker is 240 px at least (secfloat.js) - this one is a column
  let col = null;
  const watched = typeof WeakSet === "function" ? new WeakSet() : null;
  let mo = null;
  function watch() {
    if (!mo && typeof MutationObserver === "function") mo = new MutationObserver(() => paintSoon());
    if (!mo) return;
    for (const it of ITEMS) {
      const el = elOf(it);
      if (el && watched && !watched.has(el)) { watched.add(el); mo.observe(el, { attributes: true, attributeFilter: ["class"] }); }
    }
  }
  let soon = 0;
  function paintSoon() { if (soon) return; soon = (root.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => { soon = 0; paint(); }); }
  function paint() {
    if (!col) return;
    watch();
    for (const it of ITEMS) {
      const b = col.querySelector(`[data-md="${it.id}"]`); if (!b) continue;
      const el = elOf(it), on = el ? stateOf(it, () => el) : null, why = whyOff(it, on), lit = !!on && !why;
      b.classList.toggle("on", lit); b.setAttribute("aria-pressed", lit ? "true" : "false");
      b.disabled = !!why; b.title = it.title + (why ? ` (${why})` : "");
    }
  }
  /** ▣ Docker's button: "tDG" - or the first ▣ docker's when Tim's dockers are named (dockgroup.js) */
  function dgButton() { return $("tDG") || doc.querySelector("#statusbar button[data-dg]"); }
  /** why a button is dimmed ("" = it works) */
  function whyOff(it, on) {
    if (it.needs === "remote" && root.H3RemoteDock && root.H3RemoteDock.state && !(root.H3RemoteDock.state() || {}).on) return "turn on Settings ▸ Remote generation ▸ Use remote generation";
    return on === null ? "not in this install" : "";
  }
  /** the element that says whether the item's docker shows */
  const elOf = (it) => (it.btn === "tDG" ? dgButton() : targetOf(it, $));
  function toggle(id) {
    const it = ITEMS.find((x) => x.id === id); if (!it) return false;
    if (it.dock) {
      if (!$(it.dock) || typeof root.toggleDockGone !== "function") return false;
      const G = root.H3GoneDocks || {}; let bid = null; for (const k in G) if (G[k] === it.dock) bid = k;
      root.toggleDockGone(it.dock, bid);
    } else if (it.win) {
      if (!root.SecFloat || !root.SecFloat.windows || !root.SecFloat.windows[it.win]) return false;
      root.SecFloat.show(it.win);
    } else {
      const b = it.btn === "tDG" ? dgButton() : $(it.btn); if (!b) return false;
      b.click();
    }
    paintSoon();
    // the docker just opened is raised over every floating one (static/floatz.js, a frame later) - the menu comes back on top of it, so
    // its buttons stay where Tim clicks (the test found Negative opening over the menu and covering it)
    const up = () => { const m = $("sf-menudock"); if (m && root.H3FloatZ && root.H3FloatZ.raise && !m.classList.contains("sf-hidden")) root.H3FloatZ.raise(m); };
    setTimeout(up, 60); setTimeout(up, 260);
    return true;
  }
  function build() {
    const body = doc.createElement("div"); body.className = "mdcol"; body.id = "mdCol"; body.setAttribute("role", "toolbar"); body.setAttribute("aria-orientation", "vertical"); body.setAttribute("aria-label", "Menu docker");
    body.innerHTML = ITEMS.map((it) => itemHtml(it, false, true)).join("");
    body.addEventListener("click", (e) => { const b = e.target.closest(".mdbtn"); if (b && !b.disabled) toggle(b.dataset.md); });
    return body;
  }
  function start() {
    if (!root.SecFloat || !root.SecFloat.add || !root.SecFloat.started || !$("statusbar")) { setTimeout(start, 150); return; }
    if (!$("mdCss")) { const st = doc.createElement("style"); st.id = "mdCss"; st.textContent = CSS; doc.head.appendChild(st); }
    let sb = $("tMenu");
    if (!sb) {
      sb = doc.createElement("button"); sb.id = "tMenu"; sb.type = "button"; sb.textContent = "☰";
      sb.title = "Menu docker - icon buttons that show / hide ComfyUI, Negative, Models, LoRA, Unreal View, Room, Calendar, GPU, Docker and Voice";
      const bar = $("statusbar"); bar.insertBefore(sb, $("tL") ? $("tL").nextSibling : bar.firstChild);
    }
    col = build();
    root.SecFloat.add({ id: ID, title: "☰", w: 54, h: 452, minW: 50, minH: 120, body: col, button: sb, onShow: () => paint() });
    // shown the first time - after that it stays where Tim leaves it (docker_status.json floats.menudock)
    let tries = 0;
    const first = () => {
      const w = root.SecFloat.windows[ID];
      if ((!w || !w.placed) && tries++ < 100) { setTimeout(first, 100); return; }
      let seen = null; try { seen = root.localStorage.getItem("h3.menudock.seen"); } catch (e) { seen = "1"; }
      if (!seen) { root.SecFloat.show(ID, true); try { root.localStorage.setItem("h3.menudock.seen", "1"); } catch (e) { /* fine */ } }
      paint();
    };
    first();
    setInterval(paint, 1500);   // dockers an extension adds later, buttons made again
  }
  root.H3MenuDock = Object.assign({ paint, toggle, show: (on) => (root.SecFloat && root.SecFloat.show ? root.SecFloat.show(ID, on) : false) }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})(typeof window !== "undefined" ? window : globalThis);
