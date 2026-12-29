/* bitGen Studio - static/head3dview.js (3.574.0): the 3D head on the screen and as a picture (window.H3HeadView).
 *   data() -> Promise<D>                       the head's numbers (static/head3d/, read once)
 *   open(canvas, o) -> V                       V.set(S) · V.cam {yaw, pitch, dist, far} · V.draw() · V.close(); drag = look round it, wheel = nearer,
 *                                              Shift+drag = turn the head itself (o.onturn)
 *   picture(S, {view, w, h, bg, dist}) -> canvas   one picture: front | left | right | three | back | as (as it stands) or {yaw, pitch}
 */
(function (root) {
  "use strict";
  var H = function () { return root.H3Head; }, dp = null, VIEWS = { front: [0, 0], three: [-38, 4], left: [90, 0], right: [-90, 0], back: [180, 0] }, UP = 0.272;
  function data() {
    if (dp) return dp;
    dp = Promise.all([fetch("/static/head3d/head.json").then(function (r) { if (!r.ok) throw new Error("static/head3d/head.json is missing"); return r.json(); }), fetch("/static/head3d/head.bin.gz").then(function (r) { if (!r.ok) throw new Error("static/head3d/head.bin.gz is missing"); return r.arrayBuffer(); })]).then(function (a) {
      var u = new Uint8Array(a[1]); if (u[0] !== 0x1f || u[1] !== 0x8b) return H().unpack(u, a[0]);     // a server that unzips it by itself
      return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer().then(function (b) { return H().unpack(new Uint8Array(b), a[0]); });
    });
    dp.catch(function () { dp = null; }); return dp;
  }
  function three() { return root.H3THREE ? Promise.resolve(root.H3THREE) : root.H3M3D.load().then(function () { return root.H3THREE; }); }
  // light that comes from everywhere: a soft room for the shine of skin and eyes
  function room(T, R) {
    var s = new T.Scene(), add = function (c, i, x, y, z, w, h) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: new T.Color(0.34, 0.35, 0.37), side: T.BackSide })));
    add("#fff4e6", 5, -6, 6, 8, 6, 6); add("#dfe9ff", 2.2, 9, 2, 3, 4, 8); add("#ffffff", 2, 0, 10, -2, 10, 6); var p = new T.PMREMGenerator(R), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
  }
  function stage(T, D, canvas, alpha) {
    var R = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: !!alpha, preserveDrawingBuffer: true }), sc = new T.Scene(), geo = new T.BufferGeometry(), ix = [[], [], []], t = D.tri, i;
    for (i = 0; i < t.length; i += 3) { var a = t[i], g = D.cornea[a] ? 2 : D.part[a] >= 7 && D.part[a] <= 9 ? 1 : 0; ix[g].push(t[i], t[i + 1], t[i + 2]); }
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * D.N), 3)); geo.setAttribute("normal", new T.BufferAttribute(new Float32Array(3 * D.N), 3)); geo.setAttribute("color", new T.BufferAttribute(new Float32Array(3 * D.N), 3));
    var all = new Uint32Array(t.length), o = 0; ix.forEach(function (x, k) { all.set(x, o); geo.addGroup(o, x.length, k); o += x.length; }); geo.setIndex(new T.BufferAttribute(all, 1));
    var P = T.MeshPhysicalMaterial, m = [new P({ vertexColors: true, roughness: 0.58, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new T.Color("#ffc9b5"), specularIntensity: 0.6, side: T.DoubleSide }), new P({ vertexColors: true, roughness: 0.35 }), new P({ color: "#ffffff", transparent: true, opacity: 0.1, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false })];
    var mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; sc.add(mesh);
    var key = new T.DirectionalLight("#fff6ee", 1.75), fill = new T.DirectionalLight("#dce8ff", 0.55), rim = new T.DirectionalLight("#ffffff", 0.9); key.position.set(-0.7, 0.9, 1.2); fill.position.set(1, 0.1, 0.8); rim.position.set(0.5, 0.8, -1.2);
    var rig = new T.Group(); rig.add(key, fill, rim); sc.add(rig); [key, fill, rim].forEach(function (l) { rig.add(l.target); });
    sc.environment = room(T, R); sc.environmentIntensity = 0.62; R.toneMapping = T.NoToneMapping;
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -0.25; key.shadow.camera.right = key.shadow.camera.top = 0.25; key.shadow.camera.near = 0.1; key.shadow.camera.far = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.002; key.shadow.radius = 4; mesh.castShadow = mesh.receiveShadow = true; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; rig.position.set(0, UP, 0);
    var cam = new T.PerspectiveCamera(20, 1, 0.05, 20);
    return { T: T, D: D, R: R, scene: sc, cam: cam, geo: geo, mesh: mesh, mats: m, rig: rig, lookKey: "", B: null };
  }
  function put(X, S) {
    var B = H().build(X.D, S), lk = JSON.stringify(S.look), T = X.T; X.B = B; X.geo.attributes.position.array.set(B.v); X.geo.attributes.position.needsUpdate = true; X.geo.attributes.normal.array.set(B.n); X.geo.attributes.normal.needsUpdate = true;
    if (lk !== X.lookKey) { X.lookKey = lk; var c = H().colours(X.D, S.look), a = X.geo.attributes.color.array, lin = function (x) { return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; for (var i = 0; i < c.length; i++) a[i] = lin(c[i]); X.geo.attributes.color.needsUpdate = true; X.mats[0].sheen = S.look.clay ? 0 : 0.35; X.mats[2].visible = !S.look.clay; }
  }
  function aim(X, yaw, pitch, dist, asp, bg) {   // the light stands with the camera, as in a photo studio
    var r = Math.PI / 180, y = yaw * r, p = pitch * r, c = X.cam; c.aspect = asp; c.fov = 2 * Math.atan(0.185 / 1.15) / r * (asp < 0.9 ? Math.min(1.5, 0.9 / asp) : 1); c.updateProjectionMatrix();
    c.position.set(Math.sin(y) * Math.cos(p) * dist, UP + Math.sin(p) * dist, 0.01 + Math.cos(y) * Math.cos(p) * dist); c.lookAt(0, UP, 0.01); X.rig.rotation.y = y; c.updateMatrixWorld(true);
    X.scene.background = bg ? new X.T.Color(bg) : null;
  }
  function open(canvas, o) {
    o = o || {}; var V = { cam: { yaw: 0, pitch: 0, dist: 1.15 }, S: null, dead: false }, X = null, w = 0;
    V.ready = Promise.all([three(), data()]).then(function (a) { if (V.dead) return null; X = V.X = stage(a[0], a[1], canvas, true); V.D = a[1]; return V; });
    V.draw = function () { if (w || !X || V.dead) return; w = requestAnimationFrame(function () { w = 0; V.now(); }); };
    V.now = function () { if (!X || V.dead || !V.S) return; var b = canvas.parentNode.getBoundingClientRect(), W = Math.max(50, Math.floor(b.width)), h = Math.max(50, Math.floor(b.height)), d = Math.min(2, root.devicePixelRatio || 1);
      if (V.w !== W || V.h !== h) { V.w = W; V.h = h; X.R.setPixelRatio(d); X.R.setSize(W, h, false); canvas.style.width = W + "px"; canvas.style.height = h + "px"; }
      if (V.dirty) { put(X, V.S); V.dirty = false; } aim(X, V.cam.yaw, V.cam.pitch, V.cam.dist, W / h, o.bg || "#2a2724"); X.R.render(X.scene, X.cam); if (o.after) o.after(V); };
    V.set = function (S) { V.S = S; V.dirty = true; V.draw(); };
    var g = null;
    canvas.addEventListener("pointerdown", function (e) { if (e.button) return; g = { x: e.clientX, y: e.clientY, yaw: V.cam.yaw, pitch: V.cam.pitch, turn: e.shiftKey && V.S ? V.S.pose.head.slice() : null }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", function (e) { if (!g) return; var dx = e.clientX - g.x, dy = e.clientY - g.y; if (g.turn) { if (o.onturn) o.onturn([g.turn[0] + dy * 0.25, g.turn[1] + dx * 0.35, g.turn[2]]); return; } V.cam.yaw = ((g.yaw - dx * 0.5 + 540) % 360) - 180; V.cam.pitch = Math.max(-60, Math.min(75, g.pitch + dy * 0.4)); V.draw(); });
    var up = function () { if (g && g.turn && o.onturned) o.onturned(); g = null; }; canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", function (e) { e.preventDefault(); V.cam.dist = Math.max(0.35, Math.min(3, V.cam.dist * Math.pow(1.0012, e.deltaY))); V.draw(); }, { passive: false });
    V.look = function (v) { var a = VIEWS[v] || VIEWS.front; V.cam.yaw = a[0]; V.cam.pitch = a[1]; V.cam.dist = 1.15; V.draw(); };
    V.close = function () { V.dead = true; if (X) { X.geo.dispose(); X.R.dispose(); } };
    return V;
  }
  var shot = null;
  function picture(S, o) {
    o = o || {}; var w = o.w || 1024, h = o.h || 1024;
    return Promise.all([three(), data()]).then(function (a) {
      if (!shot) shot = stage(a[0], a[1], document.createElement("canvas"), true); var X = shot, q = VIEWS[o.view] || o.view && o.view.yaw != null && [o.view.yaw, o.view.pitch] || VIEWS.front, T = X.T;
      put(X, S); X.R.setPixelRatio(1); X.R.setSize(w, h, false); aim(X, q[0], q[1], o.dist || 1.15, w / h, o.bg === undefined ? "#8f8f8f" : o.bg); X.R.render(X.scene, X.cam);
      var c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(X.R.domElement, 0, 0); c.cam = X.cam.clone(); c.B = X.B; c.X = X; return c;
    });
  }
  /** several views on one sheet */
  function sheet(S, views, o) {
    o = o || {}; var n = o.each || 768, c = document.createElement("canvas"), k = 0; c.width = n * views.length; c.height = n; var x = c.getContext("2d");
    return views.reduce(function (p, v) { return p.then(function () { return picture(S, Object.assign({}, o, { view: v, w: n, h: n })).then(function (q) { x.drawImage(q, n * k++, 0); }); }); }, Promise.resolve()).then(function () { return c; });
  }
  root.H3HeadView = { data: data, open: open, picture: picture, sheet: sheet, VIEWS: VIEWS };
})(window);
