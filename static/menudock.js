/* bitGen Studio — static/menudock.js (3.387.0 / 3.388.0): ☰ THE MENU DOCKER, window.H3MenuDock (+ require() in Node for the pure part).
 *
 * Tim (15 Dec, verbatim): "make a floating docker for menu items, it will be a vertical docker for icon only buttons to open other
 * dockers, put comfui, negative,models,lora, unreal view,room,calendar,gpu,docker and voice dockers in the menu docker as icon only with
 * tooltip (name of docker). highlight the button when docker is enabled turn off highlight when docker is hidden/closed."
 * 3.388.0 (Tim): "yes please make the menu editable, we could right click to remove with a context menu, and if right click in an empty
 * space in the docker it will give the full list of dockers in a context menu to add one to the docker. also make the icons and button
 * colors editable using theme edit"
 *
 *   THE DOCKER     a floating docker like Negative / Models (static/secfloat.js SecFloat.add, id "menudock"): it floats, docks beside /
 *                  inside another docker, remembers where it is (docker_status.json floats.menudock); its title bar is slimmed to
 *                  "☰" + ✕ so it can be one button wide; floating, its height follows its buttons (+ a strip of empty space at the
 *                  bottom to right-click). ☰ in the statusbar shows / hides it; shown the first time bitGen opens.
 *   AN ITEM        a key: "dock:<id>" a bottom / extension docker (toggleDockGone; shown = no .dockgone), "win:<id>" a floating
 *                  docker (SecFloat.show; shown = #sf-<id> without .sf-hidden), "btn:<id>" a statusbar button that shows / hides
 *                  something itself (the side dockers, ▣ Docker, 🎙 Voice, Audio; shown = the button is .on). Icon only; the tooltip =
 *                  the docker's name. A click shows it, again hides it. LIT while it shows, dark however it was closed (each target
 *                  watched by a MutationObserver on its class + a check every 1.5 s).
 *   EDITING        right-click a button: ▲ Move up / ▼ Move down / 🖌 Style it in theme edit… / ✕ Remove "<name>". Right-click the
 *                  empty space (below / between the buttons): every docker bitGen has right now (the catalogue: the bottom and
 *                  extension dockers, the side dockers and buttons, the floating dockers) - a click adds it at the bottom; the ones
 *                  already in show ✓ (a click there takes it out); ↺ Back to the first ten. Kept in this browser (h3.menudock.items).
 *   THEME EDIT     each button has an id of its own (#md_<key>) and the class mdbtn - and mdon while lit: in 🖌 edit theme mode
 *                  (static/themeedit.js) pick a button for THIS one (#md_…: its own icon - an emoji or a picture -, size, colours)
 *                  or "All like it" (button.mdbtn = every button; a LIT one gives button.mdbtn.mdon = the lit look). The default
 *                  highlight is a ring drawn over the button (::after, var(--md-lit) = the accent), so a background given to every
 *                  button never hides which ones are lit.
 *   🖥 GPU         Tim's rule (2.754.0, "no point confusing people"): the GPU docker exists only while Settings ▸ Remote generation ▸
 *                  Use remote generation is ticked - otherwise its button is dimmed and its tooltip says so.
 *   3.397.0 (Tim: "the icon only menu docker should be able to dock between any vertical dockers or at the start (first
 *                  vertical docker) or end (last vertical docker). if a button for a docker is in the menu docker then remove that
 *                  button from the statusbar. i think this will make everything neater"):
 *   A COLUMN       drag its ☰ title bar onto the seam between two columns (Settings | References | Assets | the main column | Queue |
 *                  Gallery | a ▣ column - or the window's left / right edge): a tall strip lights up - let go = the menu is a
 *                  column of its own, the full height, as wide as its buttons (static/dockfloat.js colTo; docker_status.json
 *                  floats.menudock {mode: "col", before}). Its title bar dragged away floats it again.
 *   THE STATUSBAR  while the menu shows, the statusbar buttons of the dockers in it are hidden (class mdaway) - closed (☰ / ✕),
 *                  they come back, so a docker is never out of reach. ☰ itself always stays. Removing a docker from the menu
 *                  puts its button back.
 * Pure (Node: scripts/test-menu387.js, test-menu388.js, test-menu397.js): + awayIds, DEFAULT, KNOWN, keyParts, targetOf, stateOf, iconOf, plain, itemHtml, catalog,
 * cleanList, addKey, removeKey, moveKey, idOf.
 */
(function (root) {
  "use strict";
  /** the first ten (Tim's list, his order) */
  const DEFAULT = ["dock:comfydock", "win:negprompt", "win:modelmgr", "win:loratrain", "dock:ueviewdock", "dock:roomdock", "dock:calendardock", "dock:envdock", "win:rgen", "btn:tDG", "btn:tVoice"];   // 3.462.0: + 🌍 Environments
  /** the icon and name of the dockers bitGen knows (anything else: the icon its own button / title starts with, else its first letter) */
  const KNOWN = {
    "dock:comfydock": ["🕸", "ComfyUI"], "win:negprompt": ["⛔", "Negative prompt"], "win:modelmgr": ["🧩", "Model manager"], "win:loratrain": ["🎓", "LoRA & fine-tune trainer"],
    "dock:ueviewdock": ["🎮", "Unreal View"], "dock:roomdock": ["👥", "Room"], "dock:calendardock": ["📅", "Calendar"], "dock:envdock": ["🌍", "Environments"], "win:rgen": ["🖥", "GPU"], "btn:tDG": ["▣", "Docker"],
    "btn:tVoice": ["🎙", "Voice chat"], "dock:promptdock": ["✍", "Prompt"], "dock:timelinedock": ["🎞", "Timeline"], "dock:videodock": ["🎬", "StoryBoard"],
    "dock:previewdock": ["👁", "Preview"], "dock:consoledock": ["🖳", "Console"], "dock:musicdock": ["🎵", "Music"], "dock:imageeditdock": ["🖼", "Image editor"],
    "dock:sfxdock": ["🔊", "SFX"], "dock:chatdock": ["💬", "Prompt chat"], "dock:synthdock": ["🎹", "Edit Booth"], "dock:codedock": ["💻", "Code"], "dock:maildock": ["✉", "Mail"],
    "dock:sheetdock": ["▦", "Spreadsheet"], "dock:slidesdock": ["📽", "Slides"], "dock:dbdock": ["🗄", "Database"], "dock:webdock": ["🌐", "Web editor"], "dock:acctdock": ["📒", "Accounts"],
    "dock:pushpulldock": ["📏", "Sketcher"], "dock:chasedock": ["🚓", "Police Chase"], "dock:lifedock": ["🎒", "Life Choices"], "dock:kenodock": ["🎱", "Keno"],
    "btn:tL": ["🧭", "System"], "btn:tRefs": ["📎", "References"], "btn:tAssets": ["📦", "Assets"], "btn:tQ": ["⏳", "Queue"], "btn:tR": ["🖼", "Gallery"], "btn:tAu": ["🎶", "Audio"],
    "win:quickprompt": ["✨", "LLM chat"], "win:community": ["🗨", "bitGen Community"], "win:help": ["📖", "Help"], "win:doctor": ["🩺", "Style doctor"], "win:bugreport": ["🐞", "Bug report"],
    "win:usage": ["⚡", "Energy usage"], "win:pods": ["☁", "Pods"], "win:runpod": ["💲", "Costs"], "win:camera": ["🎥", "Camera"], "win:testdock": ["🧪", "Testing"],
    "win:basic": ["⚙", "Basic Settings"], "win:llmtok": ["🔢", "LLM tokens"], "win:phone": ["📱", "Phone"],   // 3.398.0
  };
  const keyParts = (k) => { const m = /^(dock|win|btn):(.+)$/.exec(String(k || "")); return m ? { kind: m[1], id: m[2] } : null; };
  /** the element that says whether the item's docker shows (get = document.getElementById) */
  function targetOf(key, get) { const p = keyParts(key); if (!p) return null; return p.kind === "dock" ? get(p.id) : p.kind === "win" ? get("sf-" + p.id) : get(p.id); }
  /** true = showing, false = hidden / closed, null = not in this install - pure */
  function stateOf(key, get) {
    const p = keyParts(key), el = targetOf(key, get); if (!p || !el || !el.classList) return null;
    if (p.kind === "dock") return !el.classList.contains("dockgone");
    if (p.kind === "win") return !el.classList.contains("sf-hidden");
    return el.classList.contains("on");
  }
  const PICTO = /^(?:\p{Extended_Pictographic}|[←-⇿⌀-⏿■-◿☀-➿⬀-⯿])️?/u;
  /** an item's icon: bitGen's own for the known dockers, else the icon its button / title begins with, else its first letter - pure */
  function iconOf(key, label) {
    if (KNOWN[key]) return KNOWN[key][0];
    const t = String(label || "").trim(), m = PICTO.exec(t);
    if (m) return m[0];
    const p = keyParts(key); return (t.replace(/[^\p{L}\p{N}]/gu, "")[0] || (p ? p.id[0] : "?")).toUpperCase();
  }
  /** a name without its leading icon - pure */
  const plain = (s) => String(s || "").replace(PICTO, "").replace(/\s+/g, " ").trim();
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const idOf = (key) => "md_" + String(key).replace(/[^\w-]/g, "_");
  /** one icon button - pure (it = {key, icon, title}; why = the reason it is dimmed, "" = it works) */
  function itemHtml(it, on, why) {
    return `<button type="button" id="${esc(idOf(it.key))}" class="mdbtn${on ? " on mdon" : ""}" data-md="${esc(it.key)}" title="${esc(it.title)}${why ? ` (${esc(why)})` : ""}" aria-label="${esc(it.title)}" aria-pressed="${on ? "true" : "false"}"${why ? " disabled" : ""}>${esc(it.icon)}</button>`;
  }
  /** every docker bitGen has now: src = {docks: {dockId: label}, btns: {btnId: label}, wins: {id: title}} -> [{key, icon, title}]: the
   *  first ten first, then the dockers, the buttons, the floating dockers (never the menu docker itself) - pure */
  function catalog(src) {
    const x = src || {}, out = [], seen = new Set(), from = { dock: x.docks || {}, win: x.wins || {}, btn: x.btns || {} };
    const put = (key, label) => { if (seen.has(key) || key === "win:menudock") return; seen.add(key); out.push({ key, icon: iconOf(key, label), title: KNOWN[key] ? KNOWN[key][1] : plain(label) || keyParts(key).id }); };
    for (const k of DEFAULT) { const p = keyParts(k); if (from[p.kind][p.id] != null) put(k, from[p.kind][p.id]); }
    for (const kind of ["dock", "btn", "win"]) for (const id of Object.keys(from[kind])) put(kind + ":" + id, from[kind][id]);
    return out;
  }
  /** the list, edited - pure (never two of one, only keys that look right) */
  const cleanList = (L) => { const out = []; for (const k of Array.isArray(L) ? L : []) if (keyParts(k) && !out.includes(String(k))) out.push(String(k)); return out; };
  const addKey = (L, k) => (cleanList(L).includes(k) || !keyParts(k) ? cleanList(L) : cleanList(L).concat([k]));
  const removeKey = (L, k) => cleanList(L).filter((x) => x !== k);
  function moveKey(L, k, by) { const a = cleanList(L), i = a.indexOf(k), j = i + by; if (i < 0 || j < 0 || j >= a.length) return a; a.splice(i, 1); a.splice(j, 0, k); return a; }
  /** 3.397.0: the statusbar buttons to hide - the menu's items' own buttons (refs = {key: buttonId | null}), never ☰ - pure */
  function awayIds(L, refs, shown) {
    if (!shown) return [];
    const out = [];
    for (const k of cleanList(L)) { const b = refs && refs[k]; if (b && b !== "tMenu" && !out.includes(b)) out.push(b); }
    return out;
  }
  const pure = { DEFAULT, KNOWN, keyParts, targetOf, stateOf, iconOf, plain, itemHtml, catalog, cleanList, addKey, removeKey, moveKey, idOf, awayIds };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id), ID = "menudock", LSK = "h3.menudock.items";
  const LIT = "var(--md-lit,var(--tiger,#e8892c))";
  const CSS = ".mdcol{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px 22px;min-height:100%;box-sizing:border-box}"
    + ".mdcol .mdbtn{position:relative;flex:none;width:36px;height:36px;padding:0;display:flex;align-items:center;justify-content:center;font-size:18px;line-height:1;border-radius:8px;"
    + "border:1px solid transparent;background:transparent;cursor:pointer;filter:grayscale(.35);opacity:.8}"
    + ".mdcol .mdbtn:hover{background:rgba(255,255,255,.07);opacity:1;filter:none}"
    // lit: a tint + a ring drawn OVER the button - theme edit's rules (background, border, shadow) never hide it
    + ".mdcol .mdbtn.mdon{opacity:1;filter:none}"
    + `.mdcol .mdbtn.mdon::after{content:'';position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;border:1px solid ${LIT};`
    + `background:color-mix(in srgb,${LIT} 22%,transparent);box-shadow:0 0 7px color-mix(in srgb,${LIT} 55%,transparent)}`
    + ".mdcol .mdbtn:disabled{opacity:.25;cursor:default}"
    + "#statusbar .mdaway{display:none!important}"   // 3.397.0: in the menu docker - not twice
    + "#sf-menudock.df-col .sfhead{gap:0;padding:3px 2px 3px 6px}"
    // the slim title bar: ☰ + ✕ only, so the docker can be one button wide
    + "#sf-menudock .sfhead{padding:3px 4px 3px 7px;gap:2px;justify-content:space-between}#sf-menudock .sfk,#sf-menudock .sfmin,#sf-menudock .sfmax{display:none}"
    + "#sf-menudock .sft{font-size:13px}#sf-menudock .sfx{padding:0 4px}"
    + "#sf-menudock.secfloat.df-float{min-width:50px}#sf-menudock .sfbody{padding:0}"
    // 3.397.0: one button wide, the top corners' resize grips (14 px) covered ✕ - small ones there, ✕ above them
    + "#sf-menudock .dfg-ne,#sf-menudock .dfg-nw{width:5px;height:5px}#sf-menudock .sfx{position:relative;z-index:7}"   // every floating docker is 240 px at least, with 11 px padding (secfloat.js)
    // the right-click menus
    + ".mdmenu{position:fixed;z-index:2147483600;min-width:220px;max-height:70vh;overflow:auto;padding:4px;background:var(--panel-2,#26221b);border:1px solid var(--line,#3a342a);"
    + "border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:12.5px}"
    + ".mdmenu .mdmi{display:flex;align-items:center;gap:8px;width:100%;padding:5px 8px;border:0;background:transparent;color:var(--text,#e8e2d6);text-align:left;border-radius:5px;cursor:pointer}"
    + ".mdmenu .mdmi:hover,.mdmenu .mdmi:focus{background:var(--ui-hover,rgba(255,255,255,.08));outline:none}.mdmenu .mdmi .mdmic{width:20px;text-align:center;flex:none}"
    + ".mdmenu .mdmi .mdmck{margin-left:auto;color:var(--tiger,#e8892c)}.mdmenu .mdmi:disabled{opacity:.4;cursor:default}"
    + ".mdmenu .mdmhd{padding:6px 8px 3px;font-size:11px;color:var(--dim,#9a917f);text-transform:uppercase;letter-spacing:.04em}.mdmenu .mdmsep{height:1px;margin:4px 2px;background:var(--line,#3a342a)}";
  let col = null, list = null;
  const watched = typeof WeakSet === "function" ? new WeakSet() : null;
  let mo = null;

  /* ---- the list Tim keeps */
  function load() {
    let L = null; try { L = JSON.parse(root.localStorage.getItem(LSK) || "null"); } catch (e) { L = null; }
    if (!Array.isArray(L)) return DEFAULT.slice();
    // 3.462.0 (Tim: "put the button in the menu icon only docker"): 🌍 Environments joins a menu kept from before, once (after 📅) - taken
    // out by hand later, it stays out
    try { if (!root.localStorage.getItem(LSK + ".env462")) { root.localStorage.setItem(LSK + ".env462", "1"); if (!L.includes("dock:envdock")) { const at = L.indexOf("dock:calendardock"); L.splice(at >= 0 ? at + 1 : L.length, 0, "dock:envdock"); root.localStorage.setItem(LSK, JSON.stringify(L)); } } } catch (e) { /* private window */ }
    return cleanList(L);
  }
  function store(L) { list = cleanList(L); try { root.localStorage.setItem(LSK, JSON.stringify(list)); } catch (e) { /* private window */ } rebuild(); }

  /* ---- what the page has now */
  function src() {
    const docks = {}, wins = {}, btns = {}, G = root.H3GoneDocks || {};
    for (const b in G) { const d = G[b], el = $(d); if (!el) continue; const h = el.querySelector(".bhead"), bt = $(b); docks[d] = (h && h.textContent.replace(/^[▾▸]\s*/, "").replace(/[⛶📌⇱].*$/u, "")) || (bt && bt.textContent) || d; }
    for (const b of ["tL", "tRefs", "tAssets", "tQ", "tR", "tAu", "tVoice"]) { const e = $(b); if (e) btns[b] = e.textContent || e.title; }
    doc.querySelectorAll("#statusbar button[data-dg]").forEach((e) => { btns[e.id] = e.textContent; });
    if (!$("tDG")) btns.tDG = "▣ Docker";                                    // ▣ Docker always (its first one makes the docker)
    const W = (root.SecFloat && root.SecFloat.windows) || {};
    for (const id in W) wins[id] = (W[id].spec && W[id].spec.title) || id;
    return { docks, wins, btns };
  }
  const cat = () => catalog(src());
  const itemOf = (key) => cat().find((c) => c.key === key) || { key, icon: iconOf(key, ""), title: (KNOWN[key] || [])[1] || (keyParts(key) || { id: key }).id };

  /* ---- paint */
  function watch() {
    if (!mo && typeof MutationObserver === "function") mo = new MutationObserver(() => paintSoon());
    if (!mo) return;
    for (const k of list || []) { const el = elOf(k); if (el && watched && !watched.has(el)) { watched.add(el); mo.observe(el, { attributes: true, attributeFilter: ["class"] }); } }
  }
  let soon = 0;
  function paintSoon() { if (soon) return; soon = (root.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => { soon = 0; paint(); }); }
  /** ▣ Docker's button: "tDG" - or the first ▣ docker's when Tim's dockers are named (dockgroup.js) */
  function dgButton() { return $("tDG") || doc.querySelector("#statusbar button[data-dg]"); }
  const elOf = (key) => (key === "btn:tDG" ? dgButton() : targetOf(key, $));
  /** why a button is dimmed ("" = it works) */
  function whyOff(key, on) {
    if (key === "win:rgen" && root.H3RemoteDock && root.H3RemoteDock.state && !(root.H3RemoteDock.state() || {}).on) return "turn on Settings ▸ Remote generation ▸ Use remote generation";
    return on === null ? "not in this install" : "";
  }
  /** 3.397.0: the statusbar button of an item (a bottom docker's toggle, ▣ Docker, a side docker's button, a floating docker's) */
  function sbButtonOf(key) {
    const p = keyParts(key); if (!p) return null;
    let b = null;
    if (p.kind === "dock") { const G = root.H3GoneDocks || {}; for (const k in G) if (G[k] === p.id) b = $(k); }
    else if (p.kind === "win") { const w = root.SecFloat && root.SecFloat.windows && root.SecFloat.windows[p.id]; b = w && w.btn; }
    else b = key === "btn:tDG" ? dgButton() : $(p.id);
    const sb = $("statusbar");
    return b && sb && sb.contains(b) ? b : null;
  }
  /** while the menu shows: its dockers' statusbar buttons hidden; closed: all back */
  function away() {
    const sb = $("statusbar"); if (!sb) return;
    const m = $("sf-" + ID), shown = !!m && !m.classList.contains("sf-hidden"), refs = {};
    for (const k of list || []) { const b = sbButtonOf(k); if (b && b.id) refs[k] = b.id; }
    const ids = awayIds(list, refs, shown);
    sb.querySelectorAll(".mdaway").forEach((b) => { if (!ids.includes(b.id)) b.classList.remove("mdaway"); });
    for (const id of ids) { const b = $(id); if (b && !b.classList.contains("mdaway")) b.classList.add("mdaway"); }
  }
  function paint() {
    if (!col) return;
    watch(); away();
    for (const b of col.querySelectorAll(".mdbtn")) {
      const k = b.dataset.md, el = elOf(k), on = el ? stateOf(k, () => el) : null, why = whyOff(k, on), lit = !!on && !why;
      b.classList.toggle("on", lit); b.classList.toggle("mdon", lit); b.setAttribute("aria-pressed", lit ? "true" : "false");
      b.disabled = !!why; b.title = (b.getAttribute("aria-label") || "") + (why ? ` (${why})` : "");
    }
  }
  function rebuild() {
    if (!col) return;
    col.innerHTML = (list || []).map((k) => itemHtml(itemOf(k), false, "")).join("");
    paint(); fit();
    try { if (root.H3ThemeEdit && root.H3ThemeEdit.applyIcons) root.H3ThemeEdit.applyIcons(); } catch (e) { /* its own watcher does it too */ }
  }
  /** floating: as tall as its buttons + the empty strip at the bottom (so there is always empty space to right-click) */
  function fit() {
    const w = $("sf-" + ID); if (!w || !col || w.classList.contains("sf-hidden")) return;
    if (w.classList.contains("df-col")) {   // 3.397.0: a column - as wide as its widest button (theme edit may make them bigger)
      let bw = 36; col.querySelectorAll(".mdbtn").forEach((b) => { bw = Math.max(bw, b.offsetWidth); });
      const want = bw + 14; if (Math.abs((+w.dataset.w || 0) - want) > 2) { w.dataset.w = want; if (root.H3DGDock && root.H3DGDock.regrid) root.H3DGDock.regrid(); }
      return;
    }
    if (!w.classList.contains("df-float")) return;
    const head = w.querySelector(".sfhead"), bs = col.querySelectorAll(".mdbtn"), last = bs[bs.length - 1];
    // measured (theme edit may make the buttons any size): to the last button's bottom + the 22 px empty strip
    const inner = last ? last.getBoundingClientRect().bottom - col.getBoundingClientRect().top + 22 : 60;
    const want = Math.min(root.innerHeight - 40, Math.round((head ? head.offsetHeight : 26) + inner + 2));
    if (Math.abs(w.offsetHeight - want) > 3) w.style.height = want + "px";
  }

  /* ---- clicks */
  function toggle(key) {
    const p = keyParts(key); if (!p) return false;
    if (p.kind === "dock") {
      if (!$(p.id) || typeof root.toggleDockGone !== "function") return false;
      const G = root.H3GoneDocks || {}; let bid = null; for (const k in G) if (G[k] === p.id) bid = k;
      root.toggleDockGone(p.id, bid);
    } else if (p.kind === "win") {
      if (!root.SecFloat || !root.SecFloat.windows || !root.SecFloat.windows[p.id]) return false;
      root.SecFloat.show(p.id);
    } else {
      const b = key === "btn:tDG" ? dgButton() : $(p.id); if (!b) return false;
      b.click();
    }
    paintSoon();
    // the docker just opened is raised over every floating one (static/floatz.js, a frame later) - the menu comes back on top of it,
    // so its buttons stay where Tim clicks (3.387.0: Negative opened over the menu and covered it)
    const up = () => { const m = $("sf-menudock"); if (m && root.H3FloatZ && root.H3FloatZ.raise && !m.classList.contains("sf-hidden")) root.H3FloatZ.raise(m); };
    setTimeout(up, 60); setTimeout(up, 260);
    return true;
  }

  /* ---- the right-click menus */
  function closeMenu() { const m = $("mdMenu"); if (m) m.remove(); doc.removeEventListener("pointerdown", outside, true); doc.removeEventListener("keydown", escKey, true); }
  function outside(e) { const m = $("mdMenu"); if (m && !m.contains(e.target)) closeMenu(); }
  function escKey(e) { if (e.key === "Escape") { e.stopPropagation(); closeMenu(); } }
  function openMenu(x, y, rows) {
    closeMenu();
    const m = doc.createElement("div"); m.id = "mdMenu"; m.className = "mdmenu"; m.setAttribute("role", "menu");
    m.innerHTML = rows.map((r, i) => (r.sep ? '<div class="mdmsep"></div>' : r.head ? `<div class="mdmhd">${esc(r.head)}</div>`
      : `<button type="button" class="mdmi" role="menuitem" data-i="${i}"${r.off ? " disabled" : ""}${r.key ? ` data-key="${esc(r.key)}"` : ""}${r.act ? ` data-act="${esc(r.act)}"` : ""}><span class="mdmic">${esc(r.icon || "")}</span><span class="mdml">${esc(r.label)}</span>${r.check ? '<span class="mdmck">✓</span>' : ""}</button>`)).join("");
    doc.body.appendChild(m);
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(4, Math.min(x, root.innerWidth - r.width - 4)) + "px"; m.style.top = Math.max(4, Math.min(y, root.innerHeight - r.height - 4)) + "px";
    m.addEventListener("click", (e) => { const b = e.target.closest(".mdmi"); if (!b || b.disabled) return; const row = rows[+b.dataset.i]; closeMenu(); if (row && row.run) row.run(); });
    setTimeout(() => { doc.addEventListener("pointerdown", outside, true); doc.addEventListener("keydown", escKey, true); }, 0);
    const f = m.querySelector(".mdmi:not(:disabled)"); if (f) f.focus();
    return m;
  }
  /** right-click a button: move / style / remove */
  function itemMenu(key, x, y) {
    const it = itemOf(key), i = list.indexOf(key), b = $(idOf(key));
    return openMenu(x, y, [
      { head: it.title },
      { icon: "▲", label: "Move up", act: "up", off: i <= 0, run: () => store(moveKey(list, key, -1)) },
      { icon: "▼", label: "Move down", act: "down", off: i < 0 || i >= list.length - 1, run: () => store(moveKey(list, key, 1)) },
      { icon: "🖌", label: "Style it in theme edit… (icon, colours)", act: "style", off: !(root.H3ThemeEdit && root.H3ThemeEdit.pick), run: () => { if (b && root.H3ThemeEdit) root.H3ThemeEdit.pick(b); } },
      { sep: true },
      { icon: "✕", label: `Remove "${it.title}"`, act: "remove", run: () => store(removeKey(list, key)) },
    ]);
  }
  /** right-click the empty space: every docker - a click adds it (✓ = in already: a click takes it out) */
  function addMenu(x, y) {
    const rows = [{ head: "Add a docker to the menu" }];
    for (const c of cat()) rows.push({ icon: c.icon, label: c.title, key: c.key, check: list.includes(c.key), run: () => store(list.includes(c.key) ? removeKey(list, c.key) : addKey(list, c.key)) });
    rows.push({ sep: true }, { icon: "↺", label: "Back to the first ten", act: "reset", run: () => store(DEFAULT.slice()) });
    return openMenu(x, y, rows);
  }

  function build() {
    const body = doc.createElement("div"); body.className = "mdcol"; body.id = "mdCol"; body.setAttribute("role", "toolbar"); body.setAttribute("aria-orientation", "vertical"); body.setAttribute("aria-label", "Menu docker");
    body.addEventListener("click", (e) => { const b = e.target.closest(".mdbtn"); if (b && !b.disabled) toggle(b.dataset.md); });
    body.addEventListener("contextmenu", (e) => {
      if (root.H3ThemeEdit && root.H3ThemeEdit.isOn && root.H3ThemeEdit.isOn()) return;   // 🖌 edit mode has the clicks
      e.preventDefault(); e.stopPropagation();
      const b = e.target.closest(".mdbtn");
      if (b) itemMenu(b.dataset.md, e.clientX, e.clientY); else addMenu(e.clientX, e.clientY);
    });
    return body;
  }
  function start() {
    if (!root.SecFloat || !root.SecFloat.add || !root.SecFloat.started || !$("statusbar")) { setTimeout(start, 150); return; }
    if (!$("mdCss")) { const st = doc.createElement("style"); st.id = "mdCss"; st.textContent = CSS; doc.head.appendChild(st); }
    let sb = $("tMenu");
    if (!sb) {
      sb = doc.createElement("button"); sb.id = "tMenu"; sb.type = "button"; sb.textContent = "☰";
      sb.title = "Menu docker - icon buttons that show / hide your dockers (right-click a button: move, remove, style; the empty space: add one)";
      const bar = $("statusbar"); bar.insertBefore(sb, $("tL") ? $("tL").nextSibling : bar.firstChild);
    }
    const edge = () => Math.max(8, (root.innerWidth || 1280) - 60);
    list = load(); col = build();
    root.SecFloat.add({ id: ID, title: "☰", w: 54, h: 474, minW: 50, minH: 120, body: col, button: sb, cols: true, colW: 50, colName: "the ☰ menu", firstX: edge,
      onShow: () => { paint(); setTimeout(fit, 30); }, onPlace: () => setTimeout(() => { paint(); fit(); }, 30) });
    // 3.397.0: closed / shown again -> the statusbar buttons back / away at once
    try { new MutationObserver(() => paintSoon()).observe($("sf-" + ID), { attributes: true, attributeFilter: ["class"] }); } catch (e) { /* the 1.5 s look */ }
    rebuild();
    // shown the first time - after that it stays where Tim leaves it (docker_status.json floats.menudock)
    let tries = 0;
    const first = () => {
      const w = root.SecFloat.windows[ID];
      if ((!w || !w.placed) && tries++ < 100) { setTimeout(first, 100); return; }
      let seen = null; try { seen = root.localStorage.getItem("h3.menudock.seen"); } catch (e) { seen = "1"; }
      const s0 = (w && w.panel && w.panel.state()) || {}, fresh = !seen && s0.mode === "float" && (!(s0.x >= 0) || s0.x >= edge() - 60);   // never moved
      if (!seen) { root.SecFloat.show(ID, true); try { root.localStorage.setItem("h3.menudock.seen", "1"); } catch (e) { /* fine */ } }
      // 3.513.0: a new install - a column of its own at the start of the window (it floated over the middle: across the image editor's picture,
      // where it took the clicks); a window too small for one more column: floating at the right edge. One moved before stays where it is.
      if (fresh && w && w.panel && root.innerWidth >= 1650) w.panel.colTo("ldock", false);
      rebuild();
    };
    first();
    setInterval(() => { paint(); fit(); }, 1500);   // dockers an extension adds later, buttons made again
  }
  root.H3MenuDock = Object.assign({ paint, toggle, away, sbButtonOf, list: () => (list || []).slice(), setList: (L) => store(L), catalog: cat, itemMenu, addMenu, closeMenu,
    show: (on) => (root.SecFloat && root.SecFloat.show ? root.SecFloat.show(ID, on) : false) }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})(typeof window !== "undefined" ? window : globalThis);
