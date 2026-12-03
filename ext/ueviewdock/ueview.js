/* bitGen Studio — ext/ueviewdock/ueview.js (3.156.0): THE 🎮 UNREAL VIEW DOCKER beside the chat, window.H3UeView
 * (+ require() in Node for the pure part).
 *
 * Tim (verbatim): "is it possible to preview the mesh/body/physics in another docker in prompt chat?" … "both, but maybe do the 2d
 * constraints first" (both = the open level live with its physics, and a mesh in bitGen's own viewer).
 *   📺 Live   the open level through bitGen's own ORBIT camera (UELive.view - POST /api/unreal/frame, lib/ueLive.js): drag = orbit,
 *            Shift / right drag = pan, wheel = zoom; 🎯 an actor framed (POST /api/ueview/bounds); 📷 Editor view = start where the
 *            editor's viewport looks; ▶ Simulate / ⏹ Stop (POST /api/ueview/simulate) - while it runs the frames come from the
 *            PLAY world (play: true), so things fall and swing in the picture. bitGen Bridge 1.7.0.
 *   🧊 Mesh   a Static / Skeletal Mesh (or the picked actor's) exported by Unreal into the project's models3d/ (POST /api/ueview/mesh)
 *            and turned in three.js here (static/vendor/three-m3d.min.js - H3M3D.load; OrbitControls).
 *   take(reply)   the chat's reply: one that did things in Unreal ("In Unreal:" - lib/llmAgent.js) opens the docker and starts the
 *                 live picture; ue_simulate's state is read back. static/index.html chatApplyReply calls it.
 * Pure (scripts/test-ue315600.js): cam, fromCamera, orbit, pan, zoom, fit, focus, request, inUnreal, DEFAULT - Unreal's axes
 * (X forward, Y right, Z up, cm; rotation [roll, pitch, yaw] degrees).
 */
(function (root) {
  "use strict";
  const D = Math.PI / 180, R3 = (x) => Math.round(x * 1000) / 1000;
  const DEFAULT = { target: [0, 0, 100], yaw: 30, elev: 20, dist: 900, fov: 60 };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fwd = (pitch, yaw) => [Math.cos(pitch * D) * Math.cos(yaw * D), Math.cos(pitch * D) * Math.sin(yaw * D), Math.sin(pitch * D)];
  const norm = (v) => {
    const x = Object.assign({}, DEFAULT, v || {});
    x.target = Array.isArray(x.target) && x.target.length === 3 && x.target.every((n) => Number.isFinite(+n)) ? x.target.map(Number) : DEFAULT.target.slice();
    x.yaw = ((+x.yaw || 0) % 360 + 540) % 360 - 180; x.elev = clamp(+x.elev || 0, -89, 89); x.dist = clamp(+x.dist || DEFAULT.dist, 5, 1e6); x.fov = clamp(+x.fov || 60, 10, 120);
    return x;
  };
  /** the orbit view {target, yaw, elev, dist, fov} -> Unreal's camera {loc, rot, fov}: looking at target from dist cm, elev° above it */
  function cam(v) {
    const x = norm(v), f = fwd(-x.elev, x.yaw);
    return { loc: x.target.map((t, i) => R3(t - f[i] * x.dist)), rot: [0, R3(-x.elev), R3(x.yaw)], fov: x.fov };
  }
  /** a camera (the editor's viewport) -> the orbit view round the point dist cm in front of it */
  function fromCamera(loc, rot, dist, fov) {
    const d = clamp(+dist || DEFAULT.dist, 5, 1e6), f = fwd(+rot[1] || 0, +rot[2] || 0);
    return norm({ target: loc.map((l, i) => R3(+l + f[i] * d)), yaw: +rot[2] || 0, elev: -(+rot[1] || 0), dist: d, fov: fov || DEFAULT.fov });
  }
  /** a drag of dx, dy pixels: round the target (right = the camera goes left round it; down = from higher up) */
  function orbit(v, dx, dy) { const x = norm(v); x.yaw += (+dx || 0) * 0.35; x.elev += (+dy || 0) * 0.35; return norm(x); }
  /** a pan of dx, dy pixels on a picture wpx wide: the target moves so the level follows the pointer */
  function pan(v, dx, dy, wpx) {
    const x = norm(v), k = 2 * x.dist * Math.tan(x.fov * D / 2) / Math.max(16, +wpx || 640), p = -x.elev * D, y = x.yaw * D;
    const right = [-Math.sin(y), Math.cos(y), 0], up = [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)];
    x.target = x.target.map((t, i) => R3(t - right[i] * dx * k + up[i] * dy * k)); return x;
  }
  /** wheel steps (+ = out) */
  function zoom(v, steps) { const x = norm(v); x.dist = clamp(x.dist * Math.pow(1.15, +steps || 0), 5, 1e6); return x; }
  /** the distance that shows a sphere of radius r whole (fov = Unreal's horizontal field of view, aspect = w / h) */
  function fit(r, fov, aspect) { const h = clamp(+fov || 60, 10, 120) * D / 2, vf = Math.atan(Math.tan(h) / Math.max(0.2, +aspect || 16 / 9)); return Math.max(5, Math.max(1, +r || 1) / Math.sin(Math.min(h, vf)) * 1.05); }
  /** the view turned to an actor's box {center, radius} (the direction kept) */
  function focus(v, b, aspect) { const x = norm(v); if (!b || !Array.isArray(b.center)) return x; x.target = b.center.map(Number); x.dist = fit(b.radius, x.fov, aspect); return norm(x); }
  /** the frame's request (lib/ueLive cleanFrame) */
  function request(v, sim, w, h) { const o = { w: w || 1280, h: h || 720, camera: cam(v) }; if (sim) o.play = true; return o; }
  /** did the chat's reply do things in Unreal? (llmAgent's "In Unreal:" lines) */
  const inUnreal = (t) => /(^|\n)In Unreal:\n/.test(String(t || ""));
  const pure = { DEFAULT, cam, fromCamera, orbit, pan, zoom, fit, focus, request, inUnreal, norm };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  /* ================================ the docker ================================ */
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const store = { get: (k, d) => { try { const s = root.localStorage.getItem("h3.ueview." + k); return s == null ? d : JSON.parse(s); } catch (e) { return d; } }, set: (k, x) => { try { root.localStorage.setItem("h3.ueview." + k, JSON.stringify(x)); } catch (e) { /* private */ } } };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let v = norm(store.get("cam", DEFAULT)), sim = false, live = null, liveOn = false, tab = "live", mesh = null, actorsAt = 0;
  const say = (t, bad) => { const o = $("uvOut"); if (o) { o.textContent = t || ""; o.style.color = bad ? "#ff8a80" : ""; } };
  const json = async (u, body) => { const r = await root.fetch(u, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({ ok: false, error: "the server answered something that is not JSON" })); if (!r.ok || j.ok === false) throw new Error(j.error || "failed (" + r.status + ")"); return j; };
  const shown = () => { const d = $("ueviewdock"); return !!d && !d.classList.contains("dockgone") && !d.classList.contains("collapsed"); };
  function open() {
    const d = $("ueviewdock"); if (!d) return;
    if (d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("ueviewdock");
    if (d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("ueviewdock");
  }
  function setCam(x, quiet) { v = norm(x); store.set("cam", v); if (!quiet && live) live.refresh(); }
  function paintSim() { const b = $("uvSim"); if (b) { b.textContent = sim ? "⏹ Stop" : "▶ Simulate"; b.classList.toggle("on", sim); } }
  function setLive(on) {
    liveOn = !!on; const b = $("uvStart"); if (b) { b.textContent = liveOn ? "⏸ Live" : "▶ Live"; b.classList.toggle("on", liveOn); }
    if (!live) return; if (liveOn) { live.start(); loadActors(false); } else live.stop();
  }
  async function loadActors(force) {
    if (!force && Date.now() - actorsAt < 15000) return; actorsAt = Date.now();
    try {
      const j = await json("/api/ueview/actors"), s = $("uvActor"), cur = s.value;
      s.innerHTML = '<option value="">(actors)</option>' + (j.items || []).map((a) => `<option value="${esc(a.label)}">${esc(a.label)}${a.cls ? " · " + esc(a.cls) : ""}</option>`).join("");
      if ([...s.options].some((o) => o.value === cur)) s.value = cur;
    } catch (e) { /* Unreal not open - the live picture says so */ }
  }
  async function readSim() { try { const j = await json("/api/ueview/simulate"); sim = !!j.simulating; paintSim(); } catch (e) { /* not open / an older bridge */ } }
  async function toggleSim() {
    const want = !sim; say(want ? "▶ starting Simulate in Unreal…" : "⏹ stopping…");
    try { const j = await json("/api/ueview/simulate", { on: want }); sim = !!j.simulating; paintSim(); say(sim ? "▶ simulating - the physics runs in Unreal; ⏹ Stop puts the level back" : "⏹ stopped - the level is as it was"); if (sim && !liveOn) setLive(true); if (live) live.refresh(); }
    catch (e) { say(e.message, true); }
  }
  async function focusActor() {
    const a = $("uvActor").value; if (!a) return say("pick an actor first (the list fills from the open level)", true);
    try { const b = await json("/api/ueview/bounds", { actor: a, play: sim }); setCam(focus(v, b, 16 / 9)); say("🎯 " + a); if (!liveOn) setLive(true); }
    catch (e) { say(e.message, true); }
  }
  async function fromEditor() {
    try { const j = await json("/api/unreal/viewport"); setCam(fromCamera(j.loc, j.rot, v.dist, v.fov)); say("📷 from the editor's viewport"); if (!liveOn) setLive(true); }
    catch (e) { say(e.message, true); }
  }
  /** drag / wheel on the live picture */
  function bindOrbit(pic) {
    let d = null;
    pic.addEventListener("contextmenu", (e) => e.preventDefault());
    pic.addEventListener("pointerdown", (e) => { if (e.button !== 0 && e.button !== 2) return; e.preventDefault(); d = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, v0: v }; pic.classList.add("drag"); try { pic.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } });
    pic.addEventListener("pointermove", (e) => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; setCam(d.pan ? pan(d.v0, dx, dy, pic.clientWidth) : orbit(d.v0, dx, dy)); });
    const up = () => { if (!d) return; d = null; pic.classList.remove("drag"); };
    pic.addEventListener("pointerup", up); pic.addEventListener("pointercancel", up);
    pic.addEventListener("wheel", (e) => { e.preventDefault(); setCam(zoom(v, e.deltaY > 0 ? 1 : -1)); }, { passive: false });
  }
  function setTab(t) {
    tab = t === "mesh" ? "mesh" : "live";
    $("uvTabLive").classList.toggle("on", tab === "live"); $("uvTabMesh").classList.toggle("on", tab === "mesh");
    $("uvPaneLive").classList.toggle("off", tab !== "live"); $("uvPaneMesh").classList.toggle("off", tab !== "mesh");
    $("uvLiveBar").style.display = tab === "live" ? "flex" : "none"; $("uvMeshBar").style.display = tab === "mesh" ? "flex" : "none";
    if (tab === "mesh") { loadMeshes(); if (mesh) mesh.resize(); }
  }
  async function loadMeshes() {
    const s = $("uvMeshSel"); if (s.options.length > 1) return;
    try { const j = await json("/api/ueview/meshes"); s.innerHTML = '<option value="">(meshes)</option>' + (j.items || []).map((a) => `<option value="${esc(a.path)}">${esc(a.name)}${a.cls === "SkeletalMesh" ? " · skeletal" : ""}</option>`).join(""); }
    catch (e) { say(e.message, true); }
  }
  /* ---- the mesh viewer (three.js, the build static/m3d.js uses) ---- */
  function three() {
    if (root.H3M3D && root.H3M3D.load) return root.H3M3D.load();
    if (root.H3THREE) return Promise.resolve(root.H3THREE);
    return new Promise((ok, no) => { const s = doc.createElement("script"); s.src = "/static/vendor/three-m3d.min.js"; s.onload = () => (root.H3THREE ? ok(root.H3THREE) : no(new Error("three.js did not load"))); s.onerror = () => no(new Error("static/vendor/three-m3d.min.js is missing")); doc.head.appendChild(s); });
  }
  async function viewer() {
    if (mesh) return mesh;
    const T = await three(), box = $("uvMesh"), cv = doc.createElement("canvas"); box.innerHTML = ""; box.appendChild(cv);
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, preserveDrawingBuffer: true }); R.setClearColor(0x1b1b1b, 1); R.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, 0.01, 1e6);
    scene.add(new T.HemisphereLight(0xffffff, 0x444444, 1.6)); const key = new T.DirectionalLight(0xffffff, 2); key.position.set(3, 5, 4); scene.add(key);
    const grid = new T.GridHelper(10, 10, 0x555555, 0x333333); scene.add(grid);
    const ctl = new T.OrbitControls(camera, cv); ctl.enableDamping = false;
    let obj = null;
    const draw = () => R.render(scene, camera);
    const resize = () => { const w = Math.max(16, box.clientWidth), h = Math.max(16, box.clientHeight); R.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw(); };
    ctl.addEventListener("change", draw);
    if (typeof root.ResizeObserver === "function") new root.ResizeObserver(resize).observe(box);
    const load = (name) => new Promise((ok, no) => {
      const url = "/api/tlcanvas/model/" + encodeURIComponent(name) + "?v=" + Date.now();
      if (/\.(glb|gltf)$/i.test(name)) new T.GLTFLoader().load(url, (g) => ok(g.scene || g.scenes[0]), undefined, no);
      else new T.OBJLoader().load(url, (o) => { o.rotation.x = -Math.PI / 2; o.traverse((m) => { if (m.isMesh) m.material = new T.MeshStandardMaterial({ color: 0xbfc4cc, metalness: 0.1, roughness: 0.6 }); }); ok(o); }, undefined, no);   // Unreal's OBJ is Z up
    });
    mesh = {
      resize,
      async show(name) {
        const o = await load(name); if (obj) scene.remove(obj); obj = o; scene.add(o);
        const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), r = Math.max(s.x, s.y, s.z) || 1;
        o.position.sub(new T.Vector3(c.x, b.min.y, c.z)); grid.scale.setScalar(r / 4); grid.position.set(0, 0, 0);
        camera.near = r / 1000; camera.far = r * 100; camera.position.set(r * 1.4, r * 1.0, r * 1.6); ctl.target.set(0, s.y / 2, 0); ctl.update(); resize();
        mesh.info = { name, size: [s.x, s.y, s.z].map((n) => Math.round(n * 1000) / 1000) };
        return mesh.info;
      },
      info: null, canvas: cv,
    };
    resize(); return mesh;
  }
  async function showMesh(body) {
    say("🧊 Unreal is exporting the mesh…");
    try { const j = await json("/api/ueview/mesh", body); const vw = await viewer(); const inf = await vw.show(j.name); say("🧊 " + j.name + (j.format === "obj" ? " (.obj - turn on Unreal's glTF Exporter plugin for materials)" : "") + " · in this project's 3D models"); return inf; }
    catch (e) { say(e.message, true); return null; }
  }
  /** a chat reply that worked in Unreal: the docker opens, the picture goes live */
  function take(reply) {
    if (!inUnreal(reply)) return false;
    open(); if (tab !== "live") setTab("live"); if (!liveOn) setLive(true); else if (live) live.refresh();
    readSim(); loadActors(true); return true;
  }
  function boot() {
    const host = $("uvLive"); if (!host || !root.UELive) return;
    live = root.UELive.view(host, { request: () => (shown() && liveOn ? request(v, sim) : null) });
    const pic = host.querySelector('[data-u="pic"]'); if (pic) { const e = pic.querySelector(".e"); if (e) e.textContent = "🎮 ▶ Live shows the open Unreal level here - drag to orbit, Shift / right drag to pan, wheel to zoom"; bindOrbit(pic); }
    $("uvTabLive").onclick = () => setTab("live"); $("uvTabMesh").onclick = () => setTab("mesh");
    $("uvStart").onclick = () => setLive(!liveOn);
    $("uvFocus").onclick = focusActor; $("uvFromEd").onclick = fromEditor; $("uvSim").onclick = toggleSim;
    $("uvActor").addEventListener("pointerdown", () => loadActors(false));
    $("uvMeshShow").onclick = () => { const a = $("uvMeshSel").value; if (!a) return say("pick a mesh (the list comes from the Unreal project)", true); showMesh({ asset: a }); };
    $("uvMeshActor").onclick = () => { const a = $("uvActor").value; if (!a) return say("pick an actor in 📺 Live first", true); showMesh({ actor: a }); };
    $("uvMeshSel").addEventListener("pointerdown", loadMeshes);
    paintSim();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
  root.H3UeView = Object.assign({ take, open, setTab, setLive, toggleSim, focusActor, fromEditor, showMesh, loadActors, readSim,
    view: () => v, setCam, sim: () => sim, live: () => live, liveOn: () => liveOn, viewer: () => mesh }, pure);
})(typeof window !== "undefined" ? window : globalThis);
