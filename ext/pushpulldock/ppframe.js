/* bitGen Studio — ext/pushpulldock/ppframe.js (2.620.0): the 📏 PushPull docker's ☰ FILE MENU and its FULL-WINDOW MAXIMIZE.
 *
 * Tim (verbatim): "when maximized it takes bitgens full window minus the titlebar, it has it's own file menu. send to image
 * editor button and send to time line button - this goes in our new sketchup docker"
 *   ⛶ / ✕ in its title bar (2.624.0: ⛶ reads "⇲ Dock" while maximized; ✕ closes it) - the usual maximize (toggleMax) -> #pushpulldock.maxed is fixed over the whole window under the title
 *     bar (--pp-top = the title bar's bottom; none in a browser = the very top); 🗗 / Esc (nothing else to cancel) restores
 *   ☰ File ▾  New · Open… (.bgs - ppsketchfile.js) · The project's models · Save (Ctrl+S) · Save as… · A copy in the project · Rename… · Import (a project 3D model / from this computer: .pp3d .glb
 *     .gltf .obj) · Export… · 🖼 → the image editor · 🎞 → the timeline · ➜ Send to… · Delete… · Maximize / Restore · Close
 *   the 🖼 / 🎞 buttons on the bar are wired in ppdock.js */
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (id) => doc.getElementById(id);
  if (!doc || !$("pushpulldock")) return;
  const H = () => root.H3PushPull;
  const dock = $("pushpulldock");

  /* ---- a small question in the docker's own look (window.prompt does not exist in the desktop app) */
  function ask(title, value, okLabel) {
    return new Promise((done) => {
      const w = doc.createElement("div"); w.className = "ppask";
      const b = doc.createElement("div"); w.appendChild(b);
      const t = doc.createElement("div"); t.textContent = title; b.appendChild(t);
      const i = doc.createElement("input"); i.type = "text"; i.value = value || ""; b.appendChild(i);
      const r = doc.createElement("div"); r.className = "r"; b.appendChild(r);
      const no = doc.createElement("button"); no.type = "button"; no.className = "ghost"; no.textContent = "Cancel"; r.appendChild(no);
      const ok = doc.createElement("button"); ok.type = "button"; ok.textContent = okLabel || "OK"; r.appendChild(ok);
      const end = (v) => { w.remove(); done(v); };
      ok.onclick = () => end(i.value.trim() || null); no.onclick = () => end(null);
      w.addEventListener("pointerdown", (e) => { if (e.target === w) end(null); });
      i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") end(i.value.trim() || null); if (e.key === "Escape") end(null); });
      doc.body.appendChild(w); setTimeout(() => { i.focus(); i.select(); }, 0);
    });
  }
  const safe = (n) => String(n || "").replace(/[^\w .()-]+/g, "_").slice(0, 80).trim();
  async function saveAs() {
    const h = H(); const n = safe(await ask("Save the model as", h.nameNow() + " copy", "Save")); if (!n) return;
    if (n.toLowerCase() !== h.nameNow().toLowerCase() && !(await h.mayReplace(n))) { h.msg("not saved - \"" + n + "\" is another model"); return; }
    await h.settle();                                                        // 3.516.0: this one's last change stays in it, the copy starts there
    $("ppName").value = n; await h.save(false);
  }
  async function rename() {
    const h = H(), old = h.nameNow(); const n = safe(await ask("Rename \"" + old + "\" to", old, "Rename")); if (!n || n === old) return;
    if (!(await h.mayReplace(n, old))) { h.msg("not renamed - \"" + n + "\" is another model"); return; }
    // 3.516.0: the file itself is renamed (a copy saved, then the old one deleted: on Windows "house" -> "House" deleted both)
    await h.settle(); await h.save(true);
    try { const j = await h.api("/api/pushpull/" + encodeURIComponent(old) + "/rename", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: n, over: true }) }); $("ppName").value = h.state.name = j.name; root.PPSketchFile.renamed(old, j.name); try { root.localStorage.setItem("pp.last", j.name); } catch (e) { /* fine */ } h.msg("✎ renamed to " + j.name); }
    catch (e) { h.msg("not renamed: " + e.message); }
  }
  async function del() {
    const h = H(), n = h.nameNow(); const yes = await ask("Delete \"" + n + "\"? (it goes to the recycle bin) - type DELETE", "", "Delete"); if (!yes || yes.toUpperCase() !== "DELETE") { h.msg("not deleted"); return; }
    await h.remove(n);
  }
  function fromComputer() {
    const i = doc.createElement("input"); i.type = "file"; i.accept = ".bgs,.pp3d,.json,.glb,.gltf,.obj,.step,.stp";
    i.onchange = async () => {
      const f = i.files && i.files[0], h = H(); if (!f) return;
      try {
        if (/\.(step|stp)$/i.test(f.name) && root.PPStep) { await root.PPStep.bringFile(f); return; }   // 3.307.0: ⤒ a STEP file = a solid (ppstep.js)
        if (/\.(bgs|pp3d)$/i.test(f.name)) { await root.PPSketchFile.take(f); return; }   // 3.567.0; 3.568.0: .pp3d the same way
        if (/\.(pp3d|json)$/i.test(f.name)) {
          const j = JSON.parse(await f.text()), model = j && (j.model || (Array.isArray(j.v) ? j : null)); if (!model) throw new Error("that is not a Sketcher model");
          const name = await h.freeName(safe(f.name.replace(/\.(pp3d|json)$/i, "")) || "imported");   // 3.516.0: never over a model of that name
          await h.api("/api/pushpull/" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model, view: j.view || null }) });
          await h.open(name); h.msg("📂 " + name + " - from this computer, now kept in the project");
        } else { const u = URL.createObjectURL(f); try { await (root.PPBusy ? root.PPBusy.during("Bringing in " + f.name, () => h.importModel(f.name, u)) : h.importModel(f.name, u)); } finally { setTimeout(() => URL.revokeObjectURL(u), 30000); } }
      } catch (e) { h.msg("not imported: " + (e.message || e)); }
    };
    i.click();
  }
  /* 2.630.0: the House builder is gone - its saved houses come in as Sketcher models (ppimport.js) */
  function houseMenu(at) {
    const h = H(); if (!h) return;
    h.api("/api/house").then((L) => {
      const list = Array.isArray(L) ? L : [];
      h.menu(at, [{ head: list.length ? "The project's houses (the House builder's)" : "No houses in this project" }].concat(list.map((x) => ({ label: "🏠 " + x.name + " · " + x.rooms + " rooms · " + x.items + " pieces", run: () => importHouse(x.slug) }))));
    }).catch((e) => h.msg("🏠 " + (e.message || e)));
  }
  async function importHouse(slug) {
    const h = H(); if (!h || !root.PPImport) return null;
    try {
      const m = await h.api("/api/house/" + encodeURIComponent(slug)), r = root.PPImport.fromHouse(m);
      const name = await h.freeName(safe(r.name) || "house");
      await h.api("/api/pushpull/" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: r.model, view: null }) });
      await h.open(name);
      if (h.state.V) h.state.V.extents();
      h.msg("🏠 " + name + " - the House builder's house as a Sketcher model" + (r.notes.length ? " (not carried: " + r.notes.join(", ") + ")" : ""));
      return name;
    } catch (e) { h.msg("🏠 not brought in: " + (e.message || e)); return null; }
  }
  const maxed = () => dock.classList.contains("maxed");
  // 2.624.0: the title bar's ⛶ / ✕ - ⛶ is "⇲ Dock" while maximized; a docker the app cannot maximize (not a .bdock) does it itself
  function toggleMaxed(force, whole) {
    const on = force != null ? !!force : !maxed(); if (on && whole) { dock.dataset.dmWant = "full"; if (maxed() && dock.dataset.dmMode === "push" && typeof root.toggleMax === "function") { root.toggleMax("pushpulldock", false); dock.dataset.dmWant = "full"; } }   // 3.556.0: docked, the menu said "the whole window" and filled only its column
    if (dock.classList.contains("bdock") && typeof root.toggleMax === "function") root.toggleMax("pushpulldock", on);
    else dock.classList.toggle("maxed", on);
    paintMax();
  }
  function paintMax() {
    const b = $("ppMaxBtn"); if (!b) return;
    const m = maxed(), push = m && dock.dataset.dmMode === "push", t = push ? "🗗" : m ? "⇲ Dock" : "⛶";
    if (b.textContent !== t) b.textContent = t;
    b.title = push ? "Restore - its height in the column again (Esc)" : m ? "Dock - put it back in its place (Esc)" : "Maximize - docked: the column's whole height (the dockers below pushed down); floating: the whole window, the others closed. Shift+click: the whole window from here too";
    b.setAttribute("aria-label", push ? "Restore" : m ? "Dock" : "Maximize");
  }
  function close() { if (maxed()) toggleMaxed(false); if (typeof root.toggleDockGone === "function") root.toggleDockGone("pushpulldock", "tX_pushpulldock"); }
  async function example(id) {
    // 3.595.0: the models are not part of bitGen any more: the first time one is fetched, and it says how far it is
    const watch = root.PPBusy && setInterval(async () => { try { const j = await (await fetch("/api/ppexamples")).json(); if (j.now) root.PPBusy.step("fetching it once: " + (j.now.got / 1048576).toFixed(1) + " of " + (j.now.size / 1048576).toFixed(1) + " MB"); } catch (e) { /* the next time */ } }, 500);
    const go = async () => { let r, j; try { r = await fetch("/api/ppexamples/" + id, { method: "POST" }); j = await r.json(); } finally { clearInterval(watch); } if (!r.ok) throw new Error(j.error || "not opened"); await H().open(j.name); };
    await (root.PPBusy ? root.PPBusy.during("Opening the model", go) : go()); if (root.PPSlide && root.PPSlide.list(H().state.M).length) root.PPSlide.open();   // 3.560.0: the A310's 🎚 Landing gear
  }
  /** 3.557.0: the Tobago is an ✈ Aerospace aircraft (calculated, it flies), not a drawing - a new model with it in, the Aerospace panel open */
  async function tobago() {
    const D = root.PPAeroDock; if (!D) throw new Error("the ✈ Aerospace workspace is not here");
    const j = await fetch("/api/pushpull").then((r) => r.json()).catch(() => ({})), have = new Set((j.models || []).map((m) => String(m.name || m).toLowerCase()));
    let n = "Tobago TB10"; for (let i = 2; have.has(n.toLowerCase()); i++) n = "Tobago TB10 " + i;
    await H().newModel(); const nm = $("ppName"); if (nm) nm.value = n;
    if (!D.isOpen()) D.open(); D.start("tb10");
  }
  function fileMenu() {
    const h = H(), at = $("ppFile"); if (!h) return;
    const g = (what, fn) => () => h.guard(what, fn);
    h.menu(at, [
      { head: "The model - \"" + h.nameNow() + "\"" },
      { label: "＋ New", run: () => h.newModel() },
      // 3.567.0 (Tim, 28 Dec: "when user clicks open in sketcher show an open dialog for .bgs files. add save to file menu, save sketcher work as .bgs")
      { label: "📂 Open…   (Ctrl+O)", title: "A Sketcher model from your computer (.bgs)", run: () => root.PPSketchFile.open() },
      { label: "🗂 The project's models…", title: "What this project keeps by itself, newest first", run: () => h.openMenu(at) },
      // 3.559.0 (Tim, 27 Dec: "add new menu item in file->examples and move examples to that menu flyout")
      { label: "🎁 Free models", title: "Ready-made models to look into: each opens as a copy in your project. They are fetched from the internet the first time", sub: [
        { label: "✈ The A310 airliner   (12 MB, once)", title: "46.66 m long, drawn with the Sketcher's own tools: cockpit, fuel tanks, wheel bays and lights in it", run: g("Example", () => example("a310")) },   // 3.556.0 (lib/ppExamples.js): a copy in the project
        { label: "✈ The A310 cockpit   (3 MB, once)", title: "The cockpit by itself, in real size", run: g("Example", () => example("a310cockpit")) },   // 3.557.0
        { label: "💺 The A310 cockpit seat   (1 MB, once)", title: "A pilot's seat by itself: 📥 Bring in a model puts it into yours, ⧉ on its row shows it again somewhere else", run: g("Example", () => example("a310seat")) },   // 3.560.0
        { label: "🌍 The test airfield   (3 MB, once)", title: "A 3200 m runway, hangars, tower, three helipads and trees: fly there with ▶ Fly ▸ 🌍, or change it into your own", run: g("Example", () => example("airfield")) },   // 3.591.0
        { label: "🏝 The Tobago TB10 (✈ Aerospace - it flies)", title: "Calculated, with sliders: ▶ Fly flies it", run: g("Example", tobago) },   // Tim (27 Dec): "i can't find the tb10"
        { label: "🌐 All models on tigerart.com.au…", title: "The Models page on the website: download one as a .bgs file, then File ▸ 📂 Open", run: () => root.open("https://tigerart.com.au/models.php", "_blank", "noopener") },
      ] },
      { label: "💾 Save   (Ctrl+S)", title: root.PPSketchFile.fileOf() || "Into a .bgs file - the first time it asks where", run: () => root.PPSketchFile.save() },
      { label: "💾 Save as…", title: "Another .bgs file: a copy, worked on from now on", run: () => root.PPSketchFile.saveAs() },
      { label: "⧉ A copy in the project…", run: g("Copy", saveAs) },
      { label: "✎ Rename…", run: g("Rename", rename) },
      { head: "Bring in" },
      { label: "⤒ A 3D model of the project…", run: () => h.state.V && h.importMenu(at) },
      { label: "⤒ From this computer… (.bgs · .pp3d · .glb · .gltf · .obj · .step)", run: fromComputer },
      { label: "🧩 Another Sketcher model of the project… (as a component)", run: g("Bring in", () => root.PPBring && root.PPBring.menu(at)) },   // 3.559.0 (ppbring.js)
      { label: "🧊 A STEP solid… (.step · .stp - faces to push / fillet)", run: () => root.PPStep && root.PPStep.menu(at) },   // 3.307.0 (ppstep.js)
      { label: "🏠 A house from the House builder…", run: () => houseMenu(at) },
      { head: "Out" },
      { label: "⤓ Export… (.glb · .obj · .stl · .3mf · .svg / .pdf / .dxf drawing)", run: () => h.exportMenu(at) },
      { label: "🖼 → the image editor (a picture of the view)", run: g("→ Image editor", () => h.toEditor(true)) },   // 2.989.0: transparent
      { label: "🎞 → the timeline (a 3D layer)", run: g("→ Timeline", h.toTimeline) },
      { label: "➜ Send to… (image editor · timeline · Blender · Unreal)", run: () => h.sendMenu(at) },
      { head: "" },
      ...(!maxed() || dock.dataset.dmMode === "push" ? [{ label: "⛶ Maximize - the whole window", run: () => toggleMaxed(true, true) }] : []), ...(maxed() ? [{ label: "⇲ Dock - back in its place", run: () => toggleMaxed(false) }] : []),
      { label: "🗑 Delete this model…", run: g("Delete", del) },
      { label: "✕ Close the docker", run: close },
    ]);
  }

  /* ---- the full-window maximize */
  function top() { const tb = $("titlebar"); return tb && !tb.classList.contains("hidden") && tb.offsetHeight ? Math.round(tb.getBoundingClientRect().bottom) : 0; }
  /** 2.625.0: the status bar stays too - the room under the maximized docker (0: no status bar shown) */
  function bottom() { const sb = $("statusbar"); if (!sb || !sb.offsetHeight || getComputedStyle(sb).display === "none") return 0; return Math.max(0, Math.round(root.innerHeight - sb.getBoundingClientRect().top)); }
  /* 2.628.0 (Tim: "when maximized sketcher takes the full screen except for bitgen titlebar and statusbar, all the other
     dockers are closed"): maximized = every other docker shown is closed (its status-bar button lit = on screen); ⇲ Dock /
     Esc opens those same ones again */
  let closedByMax = null;
  function closeOthers() {
    const Gd = root.H3GoneDocks || {}, out = [];
    Object.keys(Gd).forEach((btn) => { const id = Gd[btn], b = $(btn); if (id === "pushpulldock" || !b || !b.classList.contains("on") || typeof root.toggleDockGone !== "function") return; try { root.toggleDockGone(id, btn); out.push([id, btn]); } catch (e) { /* fine */ } });
    closedByMax = out;
  }
  function reopenOthers() {
    const L = closedByMax || []; closedByMax = null;
    L.forEach(([id, btn]) => { const b = $(btn); if (b && !b.classList.contains("on")) try { root.toggleDockGone(id, btn); } catch (e) { /* fine */ } });
  }
  let wasMax = false;
  function fit() {
    // 2.658.0: the others closed only for the whole-window maximize (floating) - docked, ⛶ grows it in the column
    const full = maxed() && dock.dataset.dmMode !== "push";
    if (maxed() !== wasMax) { wasMax = maxed(); if (wasMax) { if (full) closeOthers(); } else reopenOthers(); }
    if (full) { dock.style.setProperty("--pp-top", top() + "px"); dock.style.setProperty("--pp-bottom", bottom() + "px"); }
    else { dock.style.removeProperty("--pp-top"); dock.style.removeProperty("--pp-bottom"); }
    paintMax();
    const h = H(); if (h && h.state.V) setTimeout(() => { h.state.V.size(); }, 30);
  }
  try { new root.MutationObserver(fit).observe(dock, { attributes: true, attributeFilter: ["class"] }); } catch (e) { /* jsdom */ }
  // a narrow docker (a side column): the panel floats over the view's right side instead of taking its width
  const narrow = () => { const w = dock.clientWidth; if (w) dock.classList.toggle("ppnarrow", w < 820); };
  try { new root.ResizeObserver(narrow).observe(dock); } catch (e) { root.addEventListener("resize", narrow); }
  root.addEventListener("resize", () => { if (maxed()) fit(); });

  const fb = $("ppFile"); if (fb) fb.onclick = fileMenu;
  const mb = $("ppMaxBtn"); if (mb) mb.onclick = (e) => { e.stopPropagation(); if (e.shiftKey && (!maxed() || dock.dataset.dmMode === "push")) toggleMaxed(true, true); else toggleMaxed(); };
  const cb = $("ppCloseBtn"); if (cb) cb.onclick = (e) => { e.stopPropagation(); close(); };
  // 2.648.0 (Tim: "do not dock the maximized docker when esc is pressed"): Esc never docks the maximized Sketcher - its
  // own Esc (no tool / Orbit / Select, ppdock.js) has it; ⇲ Dock / ⛶ do. An Esc in one of its boxes stops at the docker
  // (the app's Esc would restore it)
  dock.addEventListener("keydown", (e) => { if (e.key === "Escape" && maxed()) e.stopPropagation(); });
  paintMax();
  root.H3PushPullFrame = { fileMenu, ask, saveAs, rename, del, fromComputer, houseMenu, importHouse, toggleMaxed, maxed, top, bottom, close, paintMax, closedByMax: () => closedByMax };
})(typeof window !== "undefined" ? window : globalThis);
