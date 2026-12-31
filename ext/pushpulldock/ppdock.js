/* bitGen Studio — ext/pushpulldock/ppdock.js (2.619.0): THE 📏 PUSHPULL DOCKER (window.H3PushPull) - the bar, the files, undo,
 * the keys, and the model's way into the rest of bitGen.
 *
 * Tim (verbatim): "can we add a final docker, i feel this one will complete bitgen, then just repairs and fixes -
 * https://github.com/ingelibre/ingetrazo - looks like a sketchup made for linux" - picked: our own SketchUp-style docker
 * (IngeTrazo is GPL desktop software; nothing of it is used here - this is written for bitGen).
 *   FILES     the name box + ＋ New / 📂 Open ▾ / 💾 (Ctrl+S): projects/<project>/pushpull/<name>.pp3d (GET / POST / DELETE
 *             /api/pushpull) - saved by itself a moment after every change, with the view
 *   UNDO      ↶ ↷ (Ctrl+Z / Ctrl+Y) - 200 steps
 *   VIEW      Iso / Top / Front / Right / Back / Left, Perspective / Parallel, ⤢ extents (Shift+Z), face styles, ☀ shadows
 *   GROUPS    ▣ Group (G) what is picked; with a group picked ▣ explodes it; double-click a group to edit inside (Esc leaves)
 *   ➜ SEND    🖼 a picture to the image editor · 🎞 a 3D layer on the timeline (sent again: its layers update) · 🏠 the House
 *             builder · 🟠 Blender · 🎮 Unreal - all through the project's 3D models (pp_<name>.glb, POST /api/tlcanvas/model)
 *   ⤓ EXPORT  .glb into the project's 3D models; .glb / .obj / .stl to this computer; 3.224.0: .obj with QUADS (welded - ppquads.js)
 *   ⤒ IMPORT  a project 3D model (.glb / .gltf / .obj / .fbx) as a group (its triangles; flat neighbours drawn without the
 *             line between them)
 *   THE KEYS  over the docker: the tools' letters (pptools.js), Delete, Ctrl+A, G, Shift+Z, Esc; a number typed goes into
 *             the Measurements box (Enter applies it)
 * 2.620.0 (Tim: "add architectural tools like floor, walls,windows, ceiling,roof etc. ... add lights ... when maximized it
 *   takes bitgens full window minus the titlebar, it has it's own file menu. send to image editor button and send to time
 *   line button"): the architecture (pparch.js / pparchview.js / pparchtools.js) is in the model (M.arch) - saved, undone,
 *   sent and exported with it (its lights as glTF lights to Blender / Unreal); 🌙 Night / ⌂ Cut-away; 🖼 → Image editor and
 *   🎞 → Timeline on the bar; ☰ File + the full-window maximize in ppframe.js.
 */
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (id) => doc.getElementById(id);
  if (!doc || !$("pushpulldock")) return;
  // the first time it is here it starts HIDDEN (the status bar's 📏 PushPull button shows it) - a new docker does not push the
  // others down for someone who never asked for it; shown / hidden by hand is kept as every docker's (store g.<id>)
  try { if (root.localStorage.getItem("h3.g.pushpulldock") == null) { root.localStorage.setItem("h3.g.pushpulldock", "1"); $("pushpulldock").classList.add("dockgone"); } } catch (e) { /* fine */ }
  const G = () => root.PPGeo, O = () => root.PPOut;
  const PALETTE = ["#d8d2c4", "#f4f4f4", "#c8a882", "#8b5a2b", "#b5523b", "#9aa3ad", "#6b7280", "#3f3f46", "#1f2937", "#7fb3d5", "#a7c7e7", "#5b8c5a", "#8fbc8f", "#e9c46a", "#e76f51", "#264653"];
  const S = { M: null, V: null, T: null, name: "model 1", undo: [], redo: [], sel: { f: [], e: [], k: [] }, group: null, color: "#c8a882", saveT: 0, rev: 0, project: "", booted: false, over: false, dirty: false };

  function msg(t) { const m = $("ppMsg"); if (m) m.textContent = t || ""; }
  /** 2.631.0: the View ▾ dropdown lists the model's cameras ("📷 Camera 1" ...) - picked = the view from it */
  function paintViewSel() {
    const sel = $("ppViewSel"); if (!sel) return;
    const cams = ((S.M && S.M.arch && S.M.arch.cams) || []), want = cams.map((c) => "cam:" + c.id + "|" + c.name).join(",");
    if (sel.dataset.cams !== want) {
      sel.querySelectorAll("optgroup[data-cams]").forEach((g) => g.remove());
      if (cams.length) { const g = doc.createElement("optgroup"); g.label = "Cameras"; g.dataset.cams = "1"; cams.forEach((c) => { const o = doc.createElement("option"); o.value = "cam:" + c.id; o.textContent = "📷 " + c.name; g.appendChild(o); }); sel.appendChild(g); }
      sel.dataset.cams = want;
    }
    const th = S.T && S.T.arch && S.T.arch.through ? S.T.arch.through() : null;
    sel.value = th != null && cams.some((c) => c.id === th) ? "cam:" + th : "";
  }
  function info() {
    paintViewSel();
    if (root.PPSlide) try { root.PPSlide.paint(); } catch (e) { console.warn("Sketcher sliders:", e); }   // 3.560.0: ↶ / another model: the 🎚 sliders shown
    if (root.PPOutline && root.PPOutline.paint) try { root.PPOutline.paint(); } catch (e) { console.warn("Sketcher outline:", e); }   // 2.639.0: the 🗂 outline docker
    if (root.PPWallType && root.PPWallType.paint) try { root.PPWallType.paint(); } catch (e) { console.warn("Sketcher wall types:", e); }   // 2.661.0: the 🧱 wall types docker
    if (root.PPCons && root.PPCons.paint) try { root.PPCons.paint(); } catch (e) { console.warn("Sketcher construction:", e); }   // 2.667.0: construction planes / lines
    if (root.PPSolid && root.PPSolid.paint) try { root.PPSolid.paint(); } catch (e) { console.warn("Sketcher solids:", e); }   // 3.136.0: the 🧊 solid panel
    const el = $("ppInfo"); if (!el || !S.M) return;
    const s = S.sel, M = S.M, nf = (s.f || []).length, ne = (s.e || []).length + (s.k || []).length, np = (s.p || []).length;
    let t = "";
    if (nf) { let a = 0; s.f.forEach((id) => { const F = G().face(M, id); if (F) a += G().faceArea(M, F); }); const nr = root.PPSolFace ? root.PPSolFace.count(s.f) : nf; t = nr + " face" + (nr > 1 ? "s" : "") + " · " + (+a.toFixed(3)) + " m²"; }   // 3.196.0: a solid's real faces, not its triangles
    if (ne) t += (t ? " · " : "") + ne + " line" + (ne > 1 ? "s" : "");
    if (np) t += (t ? " · " : "") + np + " corner" + (np > 1 ? "s" : "");
    const grp = nf && M.f.find((F) => F.id === s.f[0]); if (grp && grp.grp && !S.group) { const gg = M.g.find((x) => x.id === grp.grp); if (gg) t = "▣ " + gg.name + " · " + t; }
    const ar = S.T && S.T.arch ? S.T.arch.summary() : "";
    if (!t) t = (M.f.length || !ar ? (root.PPSolFace ? root.PPSolFace.count(M.f.map((F) => F.id)) : M.f.length) + " faces · " + M.e.length + " lines" + (M.g.length ? " · " + M.g.length + " groups" : "") : "") + (ar ? (M.f.length ? " · " : "") + ar : "");
    el.textContent = t;
    const gb = $("ppGroup"); if (gb) gb.textContent = groupPicked() ? "▣ Explode" : "▣ Group";
  }
  function groupPicked() { const s = S.sel; if (!s.f.length || S.group) return null; const F = G().face(S.M, s.f[0]); return F && F.grp && S.sel.f.every((id) => { const x = G().face(S.M, id); return x && x.grp === F.grp; }) ? F.grp : null; }

  /* ---------------- the model + undo */
  const snapshot = () => JSON.stringify(G().toJson(S.M));
  function setModel(M, keepSel) {
    S.M = M; if (!keepSel) S.sel = { f: [], e: [], k: [] };
    S.sel.f = S.sel.f.filter((id) => G().face(M, id)); S.sel.e = S.sel.e.filter((id) => M.e.some((E) => E.id === id)); S.sel.k = []; S.sel.p = [];
    if (S.group && !M.g.some((g) => g.id === S.group)) enterGroup(null, true);
    if (root.PPCurves && root.PPCurves.sync) try { root.PPCurves.sync(M); } catch (e) { console.warn("Sketcher curves:", e); }   // 3.556.0: a moved / copied / scaled ⌒ curve's handles go with it (they stayed behind: a solid made of it was crooked)
    if (S.V) { S.V.setModel(M); S.V.setSel(S.sel); }
    info();
  }
  function commit(label, before) {
    if (before != null) { UN().push(S.undo, before); if (S.undo.length > 200) S.undo.shift(); S.redo = []; UN().trim(S.undo, UNDO_MB * 1048576, 5); }
    G().gc(S.M); setModel(S.M, true);
    changed();
    test("pp_" + String(label || "edit").split(" ")[0].replace(/\//g, ""), String(S.M.f.length));
  }
  /** 3.516.0: 200 steps of a big model were many GB: the oldest go when they are over UNDO_MB together (5 stay whatever their size) */
  const UNDO_MB = 400, UN = () => root.PPUndo;                        // 3.557.0: ppundo.js - a step is kept as what differs from the next one
  function changed() { S.dirty = true; S.rev++; soon(); if (root.PPScale) root.PPScale.soon(); }
  /** 3.558.0: the view as it is saved: the camera + the scale things are made at (ppscale.js) */
  const viewOut = () => { const v = S.V ? S.V.state() : null; if (v && root.PPScale) v.make = root.PPScale.state(); return v; };
  function restore(json) { setModel(G().fromJson(JSON.parse(json)), true); }
  function undo() { if (S.T && S.T.dropStep && S.T.dropStep()) return; if (!S.undo.length) { msg("↶ nothing to undo"); return; } UN().push(S.redo, snapshot()); restore(UN().pop(S.undo)); changed(); msg("↶ undone"); }
  function redo() { if (S.T && S.T.dropStep) S.T.dropStep(); if (!S.redo.length) { msg("↷ nothing to redo"); return; } UN().push(S.undo, snapshot()); restore(UN().pop(S.redo)); changed(); msg("↷ redone"); }
  function test(k, v) { try { if (root.H3TestEvent) root.H3TestEvent(k, v); } catch (e) { /* the 🧪 list */ } }

  /* ---------------- files */
  const api = (u, o) => fetch(u, o).then((r) => r.json().then((j) => { if (!r.ok) throw new Error(j.error || r.status); return j; }));
  const nameNow = () => (($("ppName").value || "").trim() || "model 1").replace(/[^\w .()-]+/g, "_").slice(0, 80);
  function save(quiet) {
    if (!S.M) return Promise.resolve(null);
    S.name = nameNow(); clearTimeout(S.saveT);
    const rev = S.rev;                                                       // 3.516.0: a change made while it was being saved is still to be saved
    return S.saving = api("/api/pushpull/" + encodeURIComponent(S.name), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: G().toJson(S.M), view: viewOut(), project: S.project || undefined }) })
      .then((j) => { if (S.rev === rev) S.dirty = false; try { root.localStorage.setItem("pp.last", S.name); } catch (e) { /* fine */ } if (!quiet) msg("💾 " + j.name + " saved in the project"); test("pp_saved", j.name); return j; })
      .catch((e) => { msg("not saved: " + e.message); return null; });
  }
  /** 3.567.0: 💾 / Ctrl+S - the model's own .bgs file (ppsketchfile.js); the project has its copy as before */
  const fileSave = () => (root.PPSketchFile ? root.PPSketchFile.save() : save(false));
  function soon() { clearTimeout(S.saveT); S.saveT = setTimeout(() => save(true), 1500); }
  /** 3.516.0: before another model is taken: this one's last change is in its file - drop = it is being deleted (a save still waiting, or on
   *  its way, brought the deleted model back) */
  async function settle(drop) {
    clearTimeout(S.saveT); if (S.T && S.T.dropStep) S.T.dropStep();
    if (S.saving) await S.saving;
    if (drop) S.dirty = false; else if (S.dirty && S.M) await save(true);
    clearTimeout(S.saveT);
  }
  /** is there another model of this name (capitals aside) in the project */
  const taken = (name, but) => api("/api/pushpull").then((j) => (j.models || []).some((x) => x.name.toLowerCase() === String(name).toLowerCase() && x.name.toLowerCase() !== String(but || "").toLowerCase())).catch(() => false);
  /** a name nobody has: "house", "house 2" ... (a model brought in never writes over one) */
  const freeName = (name) => api("/api/pushpull").then((j) => { const L = new Set((j.models || []).map((x) => x.name.toLowerCase())); let n = name; for (let i = 2; L.has(n.toLowerCase()); i++) n = name + " " + i; return n; });
  const mayReplace = async (name, but) => !(await taken(name, but)) || !root.H3Ask || root.H3Ask.ok("There is already a model called \"" + name + "\" in this project. Replace it with this one? (Its drawing is lost.)", "Replace the model?");
  async function remove(name) {
    await settle(true);
    try { await api("/api/pushpull/" + encodeURIComponent(name), { method: "DELETE" }); } catch (e) { msg("not deleted: " + e.message); return; }
    await newModel(); msg("🗑 " + name + " deleted - in the project's recycle bin");
  }
  /** 3.568.0: with the loading card over the view (ppbusy.js) - the airliner is 40 MB, and nothing said that it was coming */
  const busy = (what, fn) => (root.PPBusy ? root.PPBusy.during(what, fn) : fn()), stage = (t) => (root.PPBusy ? root.PPBusy.step(t) : Promise.resolve());
  /** 3.570.0: the last thing asked for wins. The airliner takes some seconds to come: ＋ New or another model asked for meanwhile was written over by it, with what had been drawn there */
  let asked = 0;
  async function open(name) {
    const my = ++asked; await settle(); if (my !== asked) return;
    return busy("Opening " + name, () => api("/api/pushpull/" + encodeURIComponent(name)).then((j) => stage("building the 3D…").then(() => j)).then((j) => {
      if (my !== asked) return;
      S.name = name; $("ppName").value = name; S.undo = []; S.redo = []; S.group = null; paintGroup();
      setModel(G().fromJson(j.model)); if (S.T && S.T.arch) S.T.arch.setSel(null); if (j.view && S.V) S.V.restore(j.view); else if (S.V) S.V.extents(); if (root.PPScale) root.PPScale.restore(j.view && j.view.make);
      try { root.localStorage.setItem("pp.last", name); } catch (e) { /* fine */ }
      msg("📂 " + name); test("pp_opened", name);
      return stage("drawing it…");
    }).catch((e) => msg("not opened: " + e.message)));
  }
  function freshName(list) { let n = 1; const names = new Set((list || []).map((x) => x.name)); while (names.has("model " + n)) n++; return "model " + n; }
  async function newModel() {
    const my = ++asked; await settle();
    return api("/api/pushpull").then((j) => {
      if (my !== asked) return;
      S.project = j.project || S.project;
      S.name = freshName(j.models); $("ppName").value = S.name; S.undo = []; S.redo = []; S.group = null; paintGroup();
      setModel(G().newModel()); if (root.PPScale) root.PPScale.restore(null); if (S.T && S.T.arch) S.T.arch.setSel(null); if (S.V) S.V.view("iso"); msg("＋ a new model - draw a rectangle (R) on the ground, then Push/Pull (P) it");
    });
  }

  /* ---------------- menus */
  function menu(anchor, items) {
    doc.querySelectorAll(".ppmenu").forEach((x) => x.remove());
    const m = doc.createElement("div"); m.className = "ppmenu"; fill(m, items, () => m.remove());
    doc.body.appendChild(m);
    const r = anchor.getBoundingClientRect(); m.style.left = Math.min(r.left, root.innerWidth - m.offsetWidth - 8) + "px"; m.style.top = Math.min(r.bottom + 2, root.innerHeight - m.offsetHeight - 8) + "px";
    setTimeout(() => doc.addEventListener("pointerdown", function off(e) { if (!m.contains(e.target) && !(m.ppFly && m.ppFly.contains(e.target))) { m.remove(); doc.removeEventListener("pointerdown", off, true); } }, true), 0);
    return m;
  }
  /** 3.559.0: a menu's lines. {label, sub: [items]} = a flyout beside it (Tim: "add new menu item in file->examples and move examples to that menu
   *  flyout"): the mouse over it or a click opens it, another line closes it; it goes with its menu */
  function fill(m, items, shut) {
    const gone = m.remove.bind(m), unfly = () => { clearTimeout(m.ppOff); if (m.ppFly) { m.ppFly.remove(); m.ppFly = null; } m.querySelectorAll(".sub.on").forEach((x) => x.classList.remove("on")); };
    m.remove = () => { unfly(); gone(); };
    const fly = (d, it) => {
      if (d.classList.contains("on")) { clearTimeout(m.ppOff); return; } unfly();
      const s = doc.createElement("div"); s.className = "ppmenu ppfly"; fill(s, it.sub, shut); s.onpointerenter = () => clearTimeout(m.ppOff); doc.body.appendChild(s); m.ppFly = s; d.classList.add("on");
      const a = d.getBoundingClientRect(), b = m.getBoundingClientRect(), right = b.right - 2 + s.offsetWidth <= root.innerWidth - 4;
      s.style.left = (right ? b.right - 2 : Math.max(4, b.left - s.offsetWidth + 2)) + "px"; s.style.top = Math.max(4, Math.min(a.top - 5, root.innerHeight - s.offsetHeight - 8)) + "px";
    };
    items.forEach((it) => {
      const d = doc.createElement("div"); m.appendChild(d);
      if (it.head != null) { d.className = "h"; d.textContent = it.head; return; }
      d.textContent = it.label; if (it.title) d.title = it.title;
      if (it.sub) { d.className = "sub"; d.onpointerenter = (e) => { if (e.pointerType !== "touch") fly(d, it); }; d.onclick = () => fly(d, it); return; }
      d.onpointerenter = () => { if (!m.ppFly) return; clearTimeout(m.ppOff); m.ppOff = setTimeout(unfly, 350); };   // on the way to the flyout the mouse crosses the lines under it
      d.onclick = () => { shut(); it.run(); };
    });
  }
  const anc = (a, id) => (a && a.getBoundingClientRect ? a : $(id) || $("ppFile"));
  function openMenu(at) {
    api("/api/pushpull").then((j) => {
      const L = j.models || [];
      menu(anc(at, "ppFile"), [{ head: L.length ? "The project's models" : "No models in this project yet" }].concat(L.map((x) => ({ label: x.name + "  ·  " + new Date(x.saved).toLocaleString(), run: () => open(x.name) })))
        .concat(L.some((x) => x.name === nameNow()) ? [{ head: "This model" }, { label: "🗑 Delete \"" + nameNow() + "\" (to the recycle bin)", run: () => remove(nameNow()) }] : []));
    }).catch((e) => msg(e.message));
  }

  /* ---------------- the model out: .glb / .obj / .stl, the project's 3D models, the other dockers */
  function meshes(print) { const sh = print && root.PPScale ? root.PPScale.sheets(S.M) : null; return O().meshes(sh && sh.size ? Object.assign({}, S.M, { f: S.M.f.filter((F) => !sh.has(F.grp)) }) : S.M, (F) => S.V.tri(F)).concat(root.PPInst ? root.PPInst.meshes(undefined, sh) : [], S.A ? S.A.exportMeshes() : [], aeroOut()); }
  const aeroOut = () => (root.PPAeroDock ? root.PPAeroDock.exportMeshes() : []);   // 3.544.0: ✈ the aircraft
  const lightsOut = () => (S.A ? S.A.exportLights() : []);
  /** 3.224.0 (Tim: "quads on export - yes"): the model welded + its triangles joined into quads (ppquads.js) -> {obj, mtl, r} */
  function quadsOut(stem) {
    const Q = root.PPQuads; if (!Q) throw new Error("the quads export (ppquads.js) did not load");
    const r = Q.quadify(Q.collect(S.M, (F) => S.V.tri(F), (S.A ? S.A.exportMeshes() : []).concat(aeroOut())));
    return Object.assign(Q.objQuads(r, stem), { r });
  }
  function need() { if (!S.M || (!S.M.f.length && !(S.M.arch && root.PPArch && root.PPArch.has(S.M.arch)) && !(root.PPAeroDock && root.PPAeroDock.has()))) throw new Error("the model is empty - draw a rectangle (R) and Push/Pull (P) it, or a room (U)"); }
  function toProject(ext, o) {
    need();
    const stem = "pp_" + nameNow().replace(/[^\w-]+/g, "_"), list = meshes();
    let body = null, name = stem + "." + (ext || "glb");
    if (!ext || ext === "glb") return glbOut(list, o && o.lights, o && o.ucx).then((bytes) => post(name, new Blob([bytes], { type: "model/gltf-binary" })));   // 3.6.0: 📽 the projected pictures inside
    else if (ext === "obj") { const o = O().obj(list, stem); return post(stem + ".mtl", new Blob([o.mtl])).then(() => post(name, new Blob([o.obj]))); }
    else if (ext === "objq") { const q = quadsOut(stem + "_quads"); return post(stem + "_quads.mtl", new Blob([q.mtl])).then(() => post(stem + "_quads.obj", new Blob([q.obj]))).then((n) => (q.r.quads + " quads, " + q.r.tris + " triangles: " + n)); }   // 3.224.0
    return post(name, body);
    function post(n, b) { return fetch("/api/tlcanvas/model?name=" + encodeURIComponent(n), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: b }).then((r) => r.json().then((j) => { if (!r.ok) throw new Error(j.error || r.status); return j.name || n; })); }
  }
  /** 3.6.0: the .glb with the 📽 projected pictures as real textures (ppproject.js splits the covered triangles) */
  function glbOut(list, lights, ucx) { const M = root.H3PushPull && root.H3PushPull.state ? root.H3PushPull.state.M : null; return (root.PPProject && root.PPProject.forGlb ? root.PPProject.forGlb(list) : Promise.resolve(list)).then((L) => O().glb(L, nameNow(), lights ? lightsOut() : null, ucx && M && O().hullSets ? { hulls: O().hullSets(M) } : null)); }   // 3.236.0: + UCX_ hulls
  function download(name, data, type) { const u = URL.createObjectURL(new Blob([data], { type: type || "application/octet-stream" })); const a = doc.createElement("a"); a.href = u; a.download = name; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
  function showDock(id, btn) {
    const d = $(id); if (!d) return false;
    try { if (d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone(id, btn); if (d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse(id); } catch (e) { /* fine */ }
    return true;
  }
  const guard = (what, fn) => { try { return Promise.resolve(fn()).catch((e) => msg(what + ": " + (e.message || e))); } catch (e) { msg(what + ": " + (e.message || e)); return Promise.resolve(); } };
  function sendMenu(at) {
    menu(anc(at, "ppSend"), [
      { head: "Send the model" },
      { label: "🖼 A picture → the image editor", title: "The view as it is now (no grid / axes), the size of the editor's picture (else 1920 × 1080)", run: () => guard("→ Image editor", toEditor) },
      { label: "🖼 A picture with a clear background → the image editor", run: () => guard("→ Image editor", () => toEditor(true)) },
      { label: "🖼 A picture with its background (sky / backdrop) → the image editor", run: () => guard("→ Image editor", () => toEditor(false)) },
      { label: "🎞 A 3D layer → the timeline", run: () => guard("→ Timeline", toTimeline) },
      { label: "🟠 → Blender (its own window) - with the lights", run: () => guard("→ Blender", () => toProject("glb", { lights: true }).then((saved) => api("/api/blender/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: saved }) }).then(() => msg("Blender is opening with " + saved)))) },
      { label: "🎮 → Unreal (the open project) - with the lights, convex collision and 3 LODs", run: () => guard("→ Unreal", () => toProject("glb", { lights: true }).then((saved) => { msg("importing " + saved + " into Unreal (collision + LODs made there)…"); return api("/api/unreal/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: saved, collision: "convex", lods: 3 }) }).then((j) => msg(saved + " → Unreal: " + ((j.assets || [])[0] || "imported") + (j.collision ? " · collision: " + j.collision : "") + (j.lods ? " · " + j.lods + " LODs" : ""))); })) },   // 3.236.0: + Unreal's own convex collision and LODs
    ]);
  }
  function toEditor(clear) {
    need();
    if (!showDock("imageeditdock", "tIE")) throw new Error("the image editor is not installed (its extension)");
    if (typeof root.mountImageEditor === "function") try { root.mountImageEditor(); } catch (e) { /* fine */ }
    const E = root.imageEditorInstance && root.imageEditorInstance.E; if (!E) throw new Error("the image editor did not start");
    const w = E.S && E.S.w ? E.S.w : 1920, h = E.S && E.S.h ? E.S.h : 1080;
    S.V.setSel({ f: [], e: [], k: [] });
    const c = S.V.shot(w, h, { clean: true, transparent: !!clear }); S.V.setSel(S.sel);
    return new Promise((ok) => c.toBlob(ok, "image/png")).then((blob) => {
      const url = URL.createObjectURL(blob);
      return sketcherLayer(E, url).then(() => { setTimeout(() => URL.revokeObjectURL(url), 60000); msg("🖼 " + nameNow() + " → the image editor - a 📏 Sketcher layer (" + w + " × " + h + "; sent again, that layer is updated)"); test("pp_to_editor", w + "x" + h); });
    });
  }
  /** 2.626.0: the view in the image editor as a SKETCHER LAYER - its layer is tagged {sketcher: {model}}; sent again, the
      same model's layer gets the new picture (no second layer) */
  function sketcherLayer(E, url) {
    const model = nameNow(), name = "📏 Sketcher · " + model;
    return new Promise((ok, no) => { const img = new root.Image(); img.onload = () => ok(img); img.onerror = () => no(new Error("the picture did not load")); img.src = url; }).then((img) => {
      const D = E.S;
      if (!D.w) {                                                             // nothing open: a picture of its own, its one layer the Sketcher layer
        E.openImage(img, name);
        const L = D.layers[D.layers.length - 1]; if (L) { L.sketcher = { model }; L.name = name; }
        E.renderLayersPanel(); return;
      }
      const draw = (L) => { const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); const k = Math.min(1, D.w / img.naturalWidth, D.h / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; g.drawImage(img, (D.w - w) / 2, (D.h - h) / 2, w, h); };
      const had = (D.layers || []).find((L) => L && L.sketcher && L.sketcher.model === model && L.canvas);
      if (had) { draw(had); had.name = name; if (E.refresh) E.refresh(); E.renderLayersPanel(); return; }
      const L = E.makeLayer(name, D.w, D.h); draw(L); L.sketcher = { model };
      E.addLayer(L, "Sketcher layer", false);
    });
  }
  function toTimeline() {
    return toProject().then((saved) => {
      const n = root.TlBody && root.TlBody.reload ? root.TlBody.reload(saved) : 0;
      if (n) { msg(saved + " sent again - " + n + " 3D layer(s) on the timeline updated"); return; }
      showDock("timelinedock", "tTL");
      if (!root.TlM3D || !root.TlM3D.add) throw new Error("the model is in the project's 3D models (" + saved + ") - open the timeline docker to place it");
      const c = root.TlM3D.add("model", saved, { x: 0, y: 0 }, null, "📏 Sketcher · " + nameNow()); if (c) c.sketcher = { model: nameNow(), file: saved };   // 2.626.0: a Sketcher layer
      msg(saved + " → the timeline: a 📏 Sketcher layer (3D) at the playhead"); test("pp_to_timeline", saved);
    });
  }

  function exportMenu(at) {
    const SC = root.PPScale, sn = SC ? SC.n() : 1, sw = sn === 1 ? "" : ", at " + SC.word(sn), sg = SC ? SC.tag(sn) : "", small = () => (SC ? SC.apply(meshes(true), sn) : meshes(true));   // 3.558.0: Scale 1 : n
    menu(anc(at, "ppExport"), [
      { head: "Into the project's 3D models" },
      { label: ".glb (the timeline, Blender, Unreal)", run: () => guard("Export", () => toProject("glb").then((n) => msg("⤓ " + n + " in the project's 3D models"))) },
      { label: ".glb for game engines - UCX_ convex collision hulls, one per solid (Unreal, Unity, Godot)", run: () => guard("Export", () => toProject("glb", { ucx: true }).then((n) => msg("⤓ " + n + " with UCX_ collision hulls (one per solid) in the project's 3D models"))) },   // 3.236.0
      { label: ".glb with the lights (glTF lights - Blender, Unreal, other 3D apps)", run: () => guard("Export", () => toProject("glb", { lights: true }).then((n) => msg("⤓ " + n + " (with " + lightsOut().length + " lights) in the project's 3D models"))) },
      { label: ".obj + .mtl", run: () => guard("Export", () => toProject("obj").then((n) => msg("⤓ " + n + " in the project's 3D models"))) },
      { label: ".obj with quads (welded - for subdividing in Blender / Unreal)", run: () => guard("Export", () => toProject("objq").then((n) => msg("⤓ " + n + " in the project's 3D models"))) },   // 3.224.0
      { head: "To this computer" },
      { label: ".glb (with the lights)", run: () => guard("Export", () => { need(); return glbOut(meshes(), true).then((b) => download("pp_" + nameNow() + ".glb", b, "model/gltf-binary")); }) },
      { label: ".obj (+ .mtl)", run: () => guard("Export", () => { need(); const o = O().obj(meshes(), "pp_" + nameNow()); download("pp_" + nameNow() + ".obj", o.obj, "text/plain"); download("pp_" + nameNow().replace(/[^\w-]+/g, "_") + ".mtl", o.mtl, "text/plain"); }) },
      { label: ".obj with quads (+ .mtl - welded, for subdividing)", run: () => guard("Export", () => { need(); const stem = "pp_" + nameNow().replace(/[^\w-]+/g, "_") + "_quads", q = quadsOut(stem); download(stem + ".obj", q.obj, "text/plain"); download(stem + ".mtl", q.mtl, "text/plain"); msg("⤓ " + stem + ".obj - " + q.r.quads + " quads, " + q.r.tris + " triangles, " + q.r.V.length + " vertices (welded)"); test("pp_quads", q.r.quads + "/" + q.r.tris); }) },   // 3.224.0
      { label: ".stl (millimetres - 3D printing" + sw + ")", run: () => guard("Export", () => { need(); download("pp_" + nameNow() + sg + ".stl", O().stl(small(), nameNow()), "model/stl"); }) },
      { label: ".3mf (millimetres, colours - 3D printing" + sw + ")", run: () => guard("Export", () => { need(); download("pp_" + nameNow() + sg + ".3mf", O().threemf(small(), nameNow()), "model/3mf"); }) },   // 3.204.0
      ...(root.PPHeliWin ? [{ label: "🚁 A helicopter into Flight Simulator 2024…", title: "A drawing with a main rotor on a Revolute joint: its rotors, wheels, cockpit and paint become a helicopter to fly", run: () => root.PPHeliWin.open() }] : []),   // 3.584.0
      ...(root.PPWorldWin ? [{ label: "🌍 An airfield to fly at, also in Flight Simulator 2024…", title: "A drawing with a solid called “Runway”: its ground, buildings, trees and helipads become a place to fly at", run: () => root.PPWorldWin.open() }] : []),   // 3.591.0
      ...(root.PPScale && root.PPPanel ? [{ label: "🖨 A scale model in pieces that fit the printer…", run: () => guard("🖨", () => { need(); root.PPScale.open(); }) },   // 3.558.0
        { label: "✂ A panel to laser cut or 3D print (the picked board)…", title: "Click the board first: an instrument panel, a face plate. What stands on it becomes openings, round holes and engraving", run: () => guard("✂", () => { need(); root.PPPanel.open(); }) }] : []),
      { label: ".svg drawing (4 views, dimensioned - A3)", run: () => guard("Export", () => { need(); if (!root.PPDrawing) throw new Error("the drawing (ppdrawing.js) did not load"); root.PPDrawing.saveWorld(meshes(), nameNow()); }) },   // 3.207.0
      { label: ".pdf drawing (the same sheet - to print)", run: () => guard("Export", () => { need(); if (!root.PPDrawing) throw new Error("the drawing (ppdrawing.js) did not load"); root.PPDrawing.saveWorld(meshes(), nameNow(), "pdf"); }) },   // 3.315.0
      { label: ".dxf drawing (the same sheet - for CAD, layers)", run: () => guard("Export", () => { need(); if (!root.PPDrawing) throw new Error("the drawing (ppdrawing.js) did not load"); root.PPDrawing.saveWorld(meshes(), nameNow(), "dxf"); }) },   // 3.315.0
    ]);
  }
  function importMenu(at) {
    api("/api/tlcanvas/models").then((j) => {
      const L = (j.models || []).filter((x) => /\.(glb|gltf|obj|fbx)$/i.test(x.name));
      menu(anc(at, "ppImport"), [{ head: L.length ? "The project's 3D models" : "No 3D models in this project" }].concat(L.map((x) => ({ label: x.name, run: () => guard("Import", () => importModel(x.name)) }))));
    }).catch((e) => msg(e.message));
  }
  async function importModel(name, blobUrl, opt) {   // 2.975.0: opt.skip = a RegExp of mesh names left out (🧱 a scene's panorama sphere)
    const T = S.V.T, url = blobUrl || "/api/tlcanvas/model/" + encodeURIComponent(name);
    msg("reading " + name + "…");
    const obj = await new Promise((ok, no) => {
      const ext = name.split(".").pop().toLowerCase();
      const L = ext === "obj" ? new T.OBJLoader() : ext === "fbx" && T.FBXLoader ? new T.FBXLoader() : new T.GLTFLoader();
      L.load(url, (r) => ok(r.scene || r), undefined, (e) => no(new Error("that model did not load" + (e && e.message ? ": " + e.message : ""))));
    });
    obj.updateMatrixWorld(true);
    const tris = [];
    obj.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (opt && opt.skip && (opt.skip.test(o.name || "") || (o.parent && opt.skip.test(o.parent.name || "")))) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, pos = geo.attributes.position; if (!pos) return;
      const col = o.material && o.material.color ? "#" + o.material.color.getHexString() : null, v = new T.Vector3();
      for (let i = 0; i + 2 < pos.count; i += 3) {
        const t = [0, 1, 2].map((k) => { v.fromBufferAttribute(pos, i + k).applyMatrix4(o.matrixWorld); return [v.x, -v.z, v.y]; });   // Y up -> Z up
        tris.push({ t, col, nm: String(o.name || (o.parent && o.parent.name) || "").slice(0, 60) });   // 2.986.0: its mesh's name (✂ Separate splits by it)
      }
    });
    if (!tris.length) throw new Error("no triangles in " + name);
    if (tris.length > 40000) throw new Error(name + " has " + tris.length + " triangles - 40 000 at most here");
    // sat on the ground, beside what is there
    const b0 = S.M.v.length ? G().bbox(S.M) : null;
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    tris.forEach((x) => x.t.forEach((p) => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } }));
    const shift = [b0 ? b0.max[0] + 1 - mn[0] : -(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2]];
    const before = snapshot(), gid = G().group(S.M, {}, name.replace(/\.[^.]+$/, ""));
    const grpRec = S.M.g.find((x) => x.id === gid); if (grpRec) grpRec.soft = true;
    let n = 0;
    tris.forEach((x) => {
      const P = x.t.map((p) => [p[0] + shift[0], p[1] + shift[1], p[2] + shift[2]]);
      const F = addTri(P, gid, x.col); if (F) { n++; if (x.nm) F.nm = x.nm; }
    });
    commit("import", before);
    msg("⤒ " + name + " - " + n + " faces as the group \"" + name.replace(/\.[^.]+$/, "") + "\" (double-click it to edit inside)");
    S.V.extents();
  }
  /** a triangle straight in (no host search - imports are big) */
  function addTri(P, gid, col) {
    const g = G(), n = g.newell(P); if (g.v3.len(n) < 1e-12) return null;
    const loop = P.map((p) => g.vAt(S.M, p));
    if (new Set(loop).size < 3) return null;
    const F = { id: S.M.n++, loops: [loop], mat: col && /^#[0-9a-f]{6}$/i.test(col) ? col : null, grp: gid };
    S.M.f.push(F); return F;
  }

  /* ---------------- groups */
  function paintGroup() {
    const el = $("ppGrp"); if (!el) return;
    const gg = S.group && S.M && S.M.g.find((x) => x.id === S.group);
    el.style.display = gg ? "block" : "none"; el.textContent = gg ? "▣ editing \"" + gg.name + "\" - Esc leaves it" : "";
  }
  function enterGroup(gid, quiet) {
    S.group = gid || null; S.sel = { f: [], e: [], k: [] };
    if (S.V) { S.V.setGroup(S.group); S.V.setSel(S.sel); }
    paintGroup(); info();
    if (!quiet) msg(gid ? "▣ editing inside the group - its faces only; Esc (or a click outside it) leaves" : "▣ out of the group");
  }
  /* 2.986.0 (Tim: "add a tool the will separate a selected layer into layers"): ✂ Separate - a group (or loose faces) split
     into a group per part: by the parts' own names when it has several (an imported model's meshes), else by its loose pieces */
  function separate(fids) {
    const before = snapshot(), r = G().separate(S.M, fids);
    if (!r.made.length) { msg("✂ " + (r.why || "nothing to separate")); return 0; }
    commit("separate", before);
    S.sel = { f: [], e: [], k: [] }; S.V.setSel(S.sel); info();
    msg("✂ separated into " + r.made.length + " groups (" + (r.by === "name" ? "by their parts' names" : "by their loose pieces") + ") - each picked, moved and hidden on its own; ↶ Ctrl+Z puts it back");
    test("pp_separate", String(r.made.length));
    return r.made.length;
  }
  function groupBtn() {
    const g0 = groupPicked();
    if (g0) { const before = snapshot(); G().explode(S.M, g0); commit("explode", before); msg("▣ exploded - its faces are loose again"); return; }
    if (!S.sel.f.length && !S.sel.e.length) { msg("▣ pick faces / lines first (Select), then G"); return; }
    const before = snapshot(), id = G().group(S.M, S.sel, "Group " + (S.M.g.length + 1));
    if (S.group) { /* a group inside the group being edited: kept flat (one level) */ }
    commit("group", before); msg("▣ a group - picked as one; double-click it to edit inside"); void id;
  }
  function erase() {
    const s = S.sel; if (!s.f.length && !s.e.length && !s.k.length) return;
    const before = snapshot(), n = G().remove(S.M, { f: s.f, e: s.e, edgeKeys: s.k });
    S.sel = { f: [], e: [], k: [] }; commit("erase", before); msg("⌫ erased " + n);
  }

  /* ---------------- the docker comes up */
  function toolbar() {
    const box = $("ppTools"); if (!box || box.children.length) return;
    const AT = root.PPArchTools;
    // 2.985.0: cls "pparch" = an architecture tool (🏛 Architecture hides them - pparchtoggle.js)
    const one = ([id, icon, label, key], hint, cls, run) => {   // 3.136.0: run = a button that does a thing (the 🧊 Solid section), not a tool
      const b = doc.createElement("button"); b.type = "button"; b.className = "ghost" + (cls ? " " + cls : ""); b.id = "ppT_" + id; b.textContent = icon;
      if (id === "select" && root.H3PointerIcon) root.H3PointerIcon.apply(b, { size: 17 });   // 2.648.0 (Tim: "change the selection icon to a pointer")
      b.title = label + (key ? " (" + (key === " " ? "Space" : key.length > 1 ? key : key.toUpperCase()) + ")" : "") + " - " + hint; b.setAttribute("aria-label", label);   // 2.657.0: a tool without a key
      b.onclick = () => { if (run) { run(id); return; } S.T.use(id); S.V.canvas.focus({ preventScroll: true }); };
      box.appendChild(b);
    };
    root.PPTools.TOOLS.forEach((t) => one(t, root.PPTools.HINT[t[0]]));
    if (AT && S.A) { const sep = doc.createElement("div"); sep.className = "pptsep pparch"; sep.textContent = "Build"; box.appendChild(sep); AT.TOOLS.forEach((t) => one(t, AT.HINT[t[0]], "pparch")); }
    const TT = root.PPTerrainTools;                                      // 2.653.0: ⛰ the ground
    if (TT && S.TV) { const sep = doc.createElement("div"); sep.className = "pptsep pparch"; sep.textContent = "Ground"; box.appendChild(sep); TT.TOOLS.forEach((t) => one(t, TT.HINT[t[0]], "pparch")); }
    // 3.136.0 (Tim: "the tools go in sketcher and image-editor"): 🧊 SOLID - Fusion-style parametric solids (ppsolid.js)
    const SO = root.PPSolid; if (SO) { const sep = doc.createElement("div"); sep.className = "pptsep ppsolidsep"; sep.textContent = "Solid"; box.appendChild(sep); SO.TOOLS.forEach((t) => one(t, SO.HINT[t[0]], "ppsolid", SO.run)); }
    // 3.180.0 (Tim: "create some primatives as a starting point for a model"): ⬚ SHAPES - a box, cylinder, sphere … as 🧊 solids (ppprim.js)
    const PR = root.PPPrim; if (PR) { const sep = doc.createElement("div"); sep.className = "pptsep ppsolidsep ppprimsep"; sep.textContent = "Shapes"; box.appendChild(sep); PR.TOOLS.forEach((t) => one(t, PR.HINT[t[0]], "ppprim", PR.make)); }
    const BG = root.PPBoxGen; if (BG) one(BG.TOOL, BG.HINT, "ppprim", () => BG.open());   // 3.358.0: 📐 the box generator (ppboxgen.js)
    const LI = root.PPLitho; if (LI) one(LI.TOOL, LI.HINT, "ppprim", () => LI.open());     // 3.411.0: 💡 the lithophane maker (pplitho.js)
    const sw = $("ppSw");
    PALETTE.forEach((c) => { const b = doc.createElement("button"); b.type = "button"; b.style.background = c; b.title = c; b.dataset.c = c; b.onclick = () => setColor(c); sw.appendChild(b); });
    paintSw();
    // 2.629.0: ▦ Materials - the House builder's materials (a colour "mat:<key>": its colour + texture on faces, walls, floors)
    const mb = $("ppMatBtn"); if (mb && root.PPFurn) mb.onclick = () => {
      // 2.651.0: the material picker - a colour, a material, a picture (the 🖼 Refs docker / the project / a file) as the paint
      if (root.PPMatPick && S.M) { const A = root.PPArch.of(S.M); return root.PPMatPick.open(mb, { A, value: S.color, title: "Paint (B) - click a wall's inside or outside, a floor, glass …",
        onPick: (v, add) => { if (add) { const b0 = snapshot(); A.tex = (A.tex || []).concat([add]); commit("picture", b0); } setColor(v); if (S.T && S.T.name() !== "paint") S.T.use("paint"); msg("🪣 click a wall's inside or outside (Shift: every wall on that side), a floor, a ceiling, glass, a face …"); },
        onTex: (id, q) => { const b0 = snapshot(), t = (A.tex || []).find((x) => x.id === id); if (t) Object.assign(t, q); commit("picture", b0); } }); }
      menu(mb, [{ head: "Materials (Paint - B)" }].concat(root.PPFurn.materials().map((m) => ({ label: (m.tex ? "▦ " : "■ ") + m.label, run: () => { setColor("mat:" + m.key); msg("🪣 " + m.label + " - click faces, walls, floors"); } }))));
    };
    // 2.651.0 (Tim: "use reference images for the texture, background etc."): 🖼 Background - a backdrop or a 360° sky
    const bgb = $("ppBgBtn"); if (bgb) bgb.onclick = () => bgPop(bgb);
    // 2.652.0 (Tim: "use our ai editor to create the scene"): ✨ Photo - the real photo from here (ppreal.js), the prompt box's words added
    const rb = $("ppReal"); if (rb) rb.onclick = () => { if (!root.H3SketcherReal) return msg("✨ the real photo is not loaded"); const t = ($("prompt") || {}).value || ""; Promise.resolve(root.H3SketcherReal.run(t)).catch((e) => msg("✨ " + (e.message || e))); };
  }
  /* 2.651.0: the 🖼 Background popup (ppmatpick.js bgPanel) - one undo step a change */
  let bgBox = null;
  function bgPop(anchor) {
    if (bgBox) { bgBox.remove(); bgBox = null; return; }
    if (!root.PPMatPick || !S.M) return;
    bgBox = doc.createElement("div"); bgBox.className = "ppmp"; bgBox.id = "ppBgPop"; bgBox.style.cssText += ";position:fixed;z-index:2147483100;width:330px;padding:8px";
    const paint = () => { bgBox.innerHTML = ""; const h = doc.createElement("b"); h.textContent = "🖼 Background"; bgBox.appendChild(h);
      const x = doc.createElement("button"); x.className = "ghost"; x.type = "button"; x.textContent = "✕"; x.style.float = "right"; x.onclick = () => { bgBox.remove(); bgBox = null; }; bgBox.appendChild(x);
      root.PPMatPick.bgPanel(bgBox, { A: root.PPArch.of(S.M), edit: (fn) => { const b0 = snapshot(); fn(root.PPArch.of(S.M)); commit("background", b0); root.PPMatPick.applyBg(S.V, S.M.arch); paint(); } }); };
    if (!doc.getElementById("ppMatPickCss")) { root.PPMatPick.open(anchor, {}); root.PPMatPick.close(); }   // its styles
    paint(); doc.body.appendChild(bgBox);
    const r = anchor.getBoundingClientRect(); bgBox.style.left = Math.max(8, Math.min(innerWidth - 350, r.left)) + "px"; bgBox.style.top = (r.bottom + 4) + "px";
  }
  /* 2.648.0 (Tim: "add a zoom to selection tool"): ⊡ - the picked faces / lines / corners, or the picked part of the building
     (a room, a wall, a door, the stairs, a piece, a light, a camera ...) fills the view; nothing picked = ⤢ everything */
  function zoomSel() {
    if (!S.V) return null;
    let b = null, what = "";
    const s = S.sel || {}, vids = (s.f && s.f.length) || (s.e && s.e.length) || (s.k && s.k.length) ? G().selVerts(S.M, s) : [];
    if (vids && vids.length) { const bb = G().bbox(S.M, vids); if (bb) { b = { min: bb.min, max: bb.max }; what = "what is picked"; } }
    const at = S.T && S.T.arch && S.T.arch.sel ? S.T.arch.sel() : null, all = at && S.T.arch.picked ? S.T.arch.picked() : at ? [at] : [];
    if (!b && all.length && root.PPArch && S.M && S.M.arch) {           // every picked part (Ctrl+click picks several)
      const bs = all.map((t) => root.PPArch.selBox(S.M.arch, t)).filter(Boolean);
      if (bs.length) { b = { min: [0, 1, 2].map((k) => Math.min(...bs.map((q) => q.min[k]))), max: [0, 1, 2].map((k) => Math.max(...bs.map((q) => q.max[k]))) }; what = all.length > 1 ? all.length + " picked" : "the picked " + (at.part || { op: "door / window", stair: "stairs", item: "piece", cam: "camera" }[at.ak] || at.ak); }
    }
    // 2.986.0: a DAZ character picked in the view (its blue box)
    if (!b && root.H3DazScene && root.H3DazScene.sel()) { const r = root.H3DazScene.rig(root.H3DazScene.sel()), T = S.V.T; if (r && T) { const B = new T.Box3().expandByObject(r.outer); if (!B.isEmpty()) { b = { min: [B.min.x, B.min.y, B.min.z], max: [B.max.x, B.max.y, B.max.z] }; what = r.name || "the picked character"; } } }
    if (S.T && S.T.arch && S.T.arch.leaveThrough && S.T.arch.through && S.T.arch.through() != null) S.T.arch.leaveThrough();
    if (!b) { S.V.extents(); msg("⊡ nothing picked - everything in view"); return null; }
    S.V.frameBox(b); msg("⊡ zoomed to " + what + " · Shift + right-drag: forward zooms in, back zooms out");
    test("pp_zoomsel", "1");
    return b;
  }
  /* 2.647.0 (Tim: "add floorplan view to sketcher, the buttons will still draw what they are set too but with floorplan symbols
     in floorplan mode"): 📐 on / off - noRestore: another view takes over (the 3D camera is not put back) */
  function setPlan(on, noRestore) {
    if (!S.P || !S.V) return;
    if (on && S.T && S.T.arch && S.T.arch.through && S.T.arch.through() != null && S.T.arch.leaveThrough) S.T.arch.leaveThrough();
    S.P.set(!!on, noRestore);
    $("ppPlan").classList.toggle("on", S.P.on());
    $("ppOrtho").textContent = S.V.isOrtho ? "⬛ Parallel" : "⬛ Persp";
    planLevels();
    test("pp_plan", S.P.on() ? "1" : "0");
    msg(S.P.on() ? "📐 floorplan - every tool draws as in 3D, shown as plan symbols · Orbit turns the plan · Esc: no tool, Orbit · 📐 again: 3D" : "📐 the 3D view back");
  }
  function planLevels() {
    const sel = $("ppPlanLvl"); if (!sel || !S.P) return;
    const zs = S.P.on() ? S.P.levels() : [];
    sel.style.display = zs.length > 1 ? "" : "none";
    sel.innerHTML = zs.map((z, i) => '<option value="' + z + '">' + (i === 0 ? "Ground " : "Storey " + (i + 1) + " ") + G().fmtLen(z) + "</option>").join("");
    sel.value = String(S.P.level());
  }
  function setColor(c) { S.color = c; $("ppCol").value = root.PPFurn ? root.PPFurn.hex(c) : c; paintSw(); const mb = $("ppMatBtn"); if (mb) mb.classList.toggle("on", !!(root.PPFurn && root.PPFurn.isMat(c))); if (S.T && S.T.name() !== "paint") S.T.use("paint"); }
  function paintSw() { doc.querySelectorAll("#ppSw button").forEach((b) => b.classList.toggle("on", b.dataset.c === S.color)); }
  function visible() { const v = $("ppView"); return !!(v && v.offsetParent !== null && v.clientWidth > 20 && v.clientHeight > 20); }
  async function boot() {
    if (S.booted || !visible()) return;
    S.booted = true;
    try {
      S.V = await root.PPView.create($("ppView"));
    } catch (e) { S.booted = false; $("ppLoad").textContent = "the 3D view did not start: " + (e.message || e); return; }
    $("ppLoad").remove();
    try { S.A = await root.PPArchView.attach(S.V); S.V.after = () => S.A.rebuild(); S.V.extraBox = () => S.A.box(); }
    catch (e) { S.A = null; msg("the architecture tools did not start: " + (e.message || e)); }
    S.P = root.PPPlan && S.A ? root.PPPlan.attach(S.V, S.A) : null;        // 2.647.0: 📐 the floorplan view
    S.TV = root.PPTerrain && S.A ? root.PPTerrain.attach(S.V, S.A) : null;  // 2.653.0: ⛰ the ground (after the plan: it chains its rebuild)
    if (S.A && root.PPMatPick) S.A.onBg = () => root.PPMatPick.applyBg(S.V, S.M && S.M.arch);   // 2.651.0: the background with the building
    if (root.PPFurn && root.PPFurn.onTexLoad) root.PPFurn.onTexLoad(() => S.V && S.V.draw());   // a picture texture arrived
    S.M = G().newModel(); S.V.setModel(S.M);
    S.T = root.PPTools.create({
      V: S.V, model: () => S.M, sel: () => S.sel, setSel: (s) => { S.sel = Object.assign({ f: [], e: [], k: [], p: [] }, s); S.V.setSel(S.sel); info(); if (S.T && S.T.arch && !S.T.arch.sel()) S.T.arch.props(); },
      group: () => S.group, enterGroup, status: msg, statusText: () => ($("ppMsg") || {}).textContent || "", vcbLabel: (t) => { $("ppVcbL").textContent = t || "Measurements"; }, vcbValue: (t) => { if (doc.activeElement !== $("ppVcb")) $("ppVcb").value = t || ""; },
      snapshot, commit, restore, redraw: () => { S.V.rebuild(); }, color: () => S.color, setColor, erase, separate,
      toolChanged: (n) => { doc.querySelectorAll("#ppTools button").forEach((b) => b.classList.toggle("on", b.id === "ppT_" + n)); if (root.H3PPArch && root.H3PPArch.used) root.H3PPArch.used(n); },   // 3.180.0: a hidden building tool taken = 🏛 shown
      archView: S.A ? () => S.A : null, terrainView: S.TV ? () => S.TV : null, onSel: () => info(), onThrough: () => paintViewSel(), leavePlan: () => { if (S.P && S.P.on()) setPlan(false, true); }, zoomPicked: () => zoomSel(), resized: () => { if (S.V) S.V.size(); },
      // 2.628.0: the 🛋 Furniture tool's "3D models" - the project's models (as a group, like ⤒ Import)
      models: () => api("/api/tlcanvas/models").then((j) => (j.models || []).filter((x) => /\.(glb|gltf|obj|fbx)$/i.test(x.name)).map((x) => x.name)),
      importModel: (n) => guard("Import", () => importModel(n)),
    });
    toolbar(); S.T.use("select");
    const cv = S.V.canvas;
    cv.addEventListener("pointerdown", (e) => { cv.focus({ preventScroll: true }); if (e.button === 0) { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } S.T.down(e); } });
    cv.addEventListener("pointermove", (e) => S.T.move(e));
    cv.addEventListener("pointerup", (e) => S.T.up(e));
    cv.addEventListener("pointerleave", () => { const q = S.T.state(); if (!q || !Object.keys(q).length) S.V.preview({}); });   // 3.556.0: a tool's tip ("On Ground") stayed in the picture after the pointer left
    cv.addEventListener("dblclick", (e) => S.T.dbl(e));
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    // 2.648.0 (Tim: "shift + drag foward = zoom in, shift + drag back = zoom out"): Shift + right-drag (the plain right
    // drag still pans); a camera's view is left as with the wheel
    if (root.H3ZoomDrag) root.H3ZoomDrag.attach(cv, { start: () => { try { S.V.controls.dispatchEvent({ type: "start" }); S.V.controls.dispatchEvent({ type: "end" }); } catch (e) { /* fine */ } }, zoom: (f, x, y) => S.V.zoomAt(f, x, y) });
    $("pushpulldock").addEventListener("pointerenter", () => { S.over = true; });
    $("pushpulldock").addEventListener("pointerleave", () => { S.over = false; });
    let last = null; try { last = root.localStorage.getItem("pp.last"); } catch (e) { last = null; }
    const L = await api("/api/pushpull").catch(() => ({ models: [] })); S.project = L.project || "";
    await rescue(L);
    if (asked) { /* 3.576.0: ＋ New or a model asked for while the Sketcher was still starting - the last model does not come over it */ }
    else if (last && (L.models || []).some((x) => x.name === last)) await open(last);
    else if ((L.models || []).length) await open(L.models[0].name);
    else { S.name = freshName([]); $("ppName").value = S.name; msg("draw a rectangle (R) on the ground, then Push/Pull (P) it up - type exact sizes any time (the box on the right)"); }
    test("pp_ready", "1");
  }
  async function rescue(L) {
    let r = null; try { r = JSON.parse(root.localStorage.getItem("pp.rescue") || "null"); root.localStorage.removeItem("pp.rescue"); } catch (e) { r = null; }
    if (!r || !r.name || !r.body) return;
    try { await api("/api/pushpull/" + encodeURIComponent(r.name), { method: "POST", headers: { "Content-Type": "application/json" }, body: r.body }); if (L && !(L.models || []).some((x) => x.name === r.name) && JSON.parse(r.body).project === S.project) L.models = [{ name: r.name }].concat(L.models || []); } catch (e) { /* its project is gone */ }
  }
  function wire() {
    $("ppSave").onclick = () => fileSave();
    $("ppToIE").onclick = () => guard("→ Image editor", () => toEditor(true));   // 2.989.0 (Tim): a TRANSPARENT background to the image editor
    $("ppToTL").onclick = () => guard("→ Timeline", toTimeline);
    $("ppNight").onclick = () => { if (!S.A) return; S.A.setNight(!S.A.isNight); $("ppNight").classList.toggle("on", S.A.isNight); $("ppNight").textContent = S.A.isNight ? "☀ Day" : "🌙 Night"; msg(S.A.isNight ? "🌙 night - the rooms' lights light them (💡 X puts lights in)" : "☀ day"); };
    $("ppCut").onclick = () => { if (!S.A) return; S.A.cut(!S.A.cutaway); $("ppCut").classList.toggle("on", S.A.cutaway); msg(S.A.cutaway ? "⌂ cut-away - roofs and ceilings hidden" : "⌂ roofs and ceilings back"); };
    $("ppUndo").onclick = undo; $("ppRedo").onclick = redo;
    // 2.631.0 (Tim: "in sketcher view add camera n to the dropdown when a camera is added. show the view from the camera")
    $("ppViewSel").onchange = (e) => {
      const v = e.target.value; if (!v || !S.V) return;
      S.V.canvas.focus({ preventScroll: true });                               // 3.556.0: the keys go back to the drawing (a letter / a typed size went into this list)
      if (v.startsWith("layout:")) { e.target.value = ""; if (root.PPBrowser) root.PPBrowser.set(v.slice(7)); return; }   // 3.470.0: ◫ (ppbrowser.js)
      if (v === "plan") { e.target.value = ""; setPlan(true); return; }      // 2.647.0
      if (S.P && S.P.on()) setPlan(false, true);                             // another view / a camera's: the floorplan ends
      if (v.startsWith("cam:")) { const A = S.M && S.M.arch, c = A && (A.cams || []).find((x) => String(x.id) === v.slice(4)); if (c && S.T && S.T.arch) S.T.arch.lookThrough(c); return; }
      if (S.T && S.T.arch && S.T.arch.leaveThrough) S.T.arch.leaveThrough();
      S.V.view(v); e.target.value = "";
    };
    $("ppPlan").onclick = () => { if (S.P) setPlan(!S.P.on()); };
    $("ppPlanLvl").onchange = (e) => { if (S.P) { S.P.setLevel(+e.target.value); msg("📐 the floorplan of the storey at " + G().fmtLen(+e.target.value)); } };
    $("ppOrtho").onclick = () => { if (!S.V) return; S.V.ortho(!S.V.isOrtho); $("ppOrtho").textContent = S.V.isOrtho ? "⬛ Parallel" : "⬛ Persp"; };
    $("ppExt").onclick = () => S.V && S.V.extents();
    $("ppZoomSel").onclick = () => zoomSel();                                    // 2.648.0
    $("ppStyle").onchange = (e) => { if (!S.V) return; S.V.style(e.target.value); S.V.canvas.focus({ preventScroll: true }); };
    $("ppShadow").onchange = (e) => { if (!S.V) return; S.V.shadows(e.target.checked); S.V.canvas.focus({ preventScroll: true }); };
    $("ppGroup").onclick = () => S.M && groupBtn();
    $("ppSend").onclick = () => sendMenu(); $("ppExport").onclick = () => exportMenu(); $("ppImport").onclick = () => S.V && importMenu();
    if ($("ppDazLib")) $("ppDazLib").onclick = () => (root.H3DazTools ? root.H3DazTools.toggle() : msg("📚 the Daz tools did not load (ppdaztools.js)"));   // 2.983.0: shows / hides the DAZ dockers (was the 📚 dialog)
    if ($("ppRig")) $("ppRig").onclick = (e) => (root.H3Rig ? root.H3Rig.menu(e.currentTarget) : msg("🦴 Rig it did not load (pprig.js)"));   // 2.976.0
    if ($("ppDetail")) $("ppDetail").onclick = () => (root.H3Detail ? root.H3Detail.open() : msg("💎 Fine detail did not load (ppdetail.js)"));   // 3.7.0
    if ($("ppProj")) $("ppProj").onclick = (e) => (root.PPProject && root.PPProject.pop ? root.PPProject.pop(e.currentTarget, root.H3PushPull) : msg("📽 projecting did not load (ppproject.js)"));   // 3.6.0
    if ($("ppScene")) $("ppScene").onclick = () => (root.H3PicScene ? root.H3PicScene.open() : msg("🧱 Picture → 3D scene did not load (ppscene.js)"));   // 2.975.0
    $("ppCol").oninput = (e) => setColor(e.target.value);
    $("ppName").addEventListener("change", async () => { const was = S.name, n = nameNow(); if (n === was || !S.M) return; clearTimeout(S.saveT); if (!(await mayReplace(n, was))) { $("ppName").value = was; msg("the name stays \"" + was + "\""); if (S.dirty) soon(); return; } save(false); });
    $("ppVcb").addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && root.PPSolid && root.PPSolid.vcb && root.PPSolid.vcb($("ppVcb").value)) { e.preventDefault(); $("ppVcb").value = ""; S.V.canvas.focus({ preventScroll: true }); return; }   // 3.136.0: a 🧊 solid tool's distance / angle / radius
      if (e.key === "Enter" && root.PPFaceMenu && root.PPFaceMenu.vcb($("ppVcb").value)) { e.preventDefault(); $("ppVcb").value = ""; S.V.canvas.focus({ preventScroll: true }); return; }   // 3.206.0: right after a ✂ Remove - its depth
      if (e.key === "Enter") { e.preventDefault(); if (S.T && S.T.vcb($("ppVcb").value)) { $("ppVcb").value = ""; S.V.canvas.focus({ preventScroll: true }); } }
      if (e.key === "Escape") { $("ppVcb").value = ""; S.V.canvas.focus({ preventScroll: true }); if (S.T && S.T.escape) S.T.escape(); }   // 2.647.0: Esc = no tool, Orbit
    });
    // the keys, over the docker (not while typing in its name box)
    doc.addEventListener("keydown", (e) => {
      if (!S.T || !S.booted) return;
      const a = doc.activeElement, inDock = a && a.closest && a.closest("#pushpulldock");
      { const m = e.key === "Escape" ? doc.querySelector(".ppmenu") : null; if (m) { m.remove(); e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); return; } }   // 3.556.0: Esc closes an open menu (it stayed open and the tool changed)
      // 2.648.0: maximized, Esc is always the Sketcher's (never the app's "restore the maximized docker")
      if (e.key === "Escape" && $("pushpulldock").classList.contains("maxed") && !doc.querySelector("dialog[open]")) {
        if (a && inDock && a !== S.V.canvas && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;   // its box has it (stopped at the docker)
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); S.T.escape(); return;
      }
      if (!(S.over || inDock || $("pushpulldock").matches(":hover"))) return;
      if (a && a !== S.V.canvas && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      if (a && a.closest && a.closest("[data-ownkeys]")) return;          // 3.164.0: a control with its own keys (the ✂ section's handles: ↑ ↓)
      if (doc.querySelector("dialog[open]")) return;
      const k = e.key, ctl = e.ctrlKey || e.metaKey;
      const done = () => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
      if (ctl && (k === "z" || k === "Z")) { done(); if (e.shiftKey) redo(); else undo(); return; }
      if (ctl && (k === "y" || k === "Y")) { done(); redo(); return; }
      if (ctl && (k === "s" || k === "S")) { done(); fileSave(); return; }
      if (ctl && !e.shiftKey && !e.altKey && (k === "o" || k === "O") && root.PPSketchFile) { done(); root.PPSketchFile.open(); return; }   // 3.567.0
      if (ctl && (k === "a" || k === "A")) { done(); const hg = G().hiddenGroups(S.M, S.group), s = { f: S.M.f.filter((F) => (!S.group || F.grp === S.group) && !G().isHidden(S.M, F, hg)).map((F) => F.id), e: S.M.e.filter((E) => (!S.group || E.grp === S.group) && !G().isHidden(S.M, E, hg)).map((E) => E.id), k: [] }; S.sel = s; S.V.setSel(s); info(); return; }
      if (!ctl && k === "Z" && e.shiftKey) { done(); S.V.extents(); return; }
      if (!ctl && (k === "g" || k === "G") && !e.altKey) { done(); groupBtn(); return; }
      if (!ctl && e.altKey && e.code === "KeyG" && S.T.terrain) { done(); S.T.use("terrain"); return; }   // 2.653.0: ⛰ Terrain (G is Group; e.code - Alt+G types © on a Mac)
      // a number (or a unit) typed with a tool going: into the Measurements box
      if (!ctl && !e.altKey && /^[0-9.,\-;'"]$/.test(k)) { done(); const v = $("ppVcb"); v.value = k; v.focus({ preventScroll: true }); return; }
      if (S.T.key(e)) done();
      else if (k === " " && (a === S.V.canvas || !inDock)) e.preventDefault();      // Space never scrolls the page under the docker
    }, true);
    doc.addEventListener("keyup", (e) => { if (S.T) S.T.keyUp(e); }, true);
    setInterval(() => { if (!S.booted) boot(); }, 700);
    // 3.516.0: the last change when the window goes - to the project it belongs to (another one may be open already); a beacon takes 64 KB, a
    // bigger model waits in the browser's store and is saved at the next start (rescue)
    root.addEventListener("beforeunload", () => {
      if (!S.dirty || !S.M) return; if (S.T && S.T.dropStep) S.T.dropStep();
      const body = JSON.stringify({ model: G().toJson(S.M), view: viewOut(), project: S.project || undefined });
      try { root.localStorage.setItem("pp.last", nameNow()); } catch (e) { /* fine */ }
      let sent = false; try { sent = body.length < 60000 && navigator.sendBeacon("/api/pushpull/" + encodeURIComponent(nameNow()), new Blob([body], { type: "application/json" })); } catch (e) { sent = false; }
      if (!sent) try { root.localStorage.setItem("pp.rescue", JSON.stringify({ name: nameNow(), body })); } catch (e) { /* over the store's size: the last 1.5 s are lost */ }
    });
  }
  wire();
  root.H3PushPull = { state: S, open, save, fileSave, viewOut, newModel, undo, redo, toProject, toTimeline, toEditor, importModel, enterGroup, erase, separate, tool: (n) => S.T && S.T.use(n), boot, setColor,
    setSel: (s) => { S.sel = Object.assign({ f: [], e: [], k: [], p: [] }, s || {}); if (S.V) S.V.setSel(S.sel); info(); },   // 2.667.0: the objects panel picks a shape
    touched: changed, zoomSel, settle, remove, mayReplace, freeName, menu, msg, api, nameNow, glbOut, openMenu, exportMenu, importMenu, sendMenu, guard, info, download, meshes, lightsOut, commit, snapshot, leavePlan: () => { if (S.P && S.P.on()) setPlan(false, true); } };   // 2.663.0: + leavePlan (ppplane.js ⊥ Look at)   // 2.639.0: + commit / snapshot (ppoutline.js)
})(typeof window !== "undefined" ? window : globalThis);
