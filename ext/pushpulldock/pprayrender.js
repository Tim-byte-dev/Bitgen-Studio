/* bitGen Studio — ext/pushpulldock/pprayrender.js (3.562.0): ✨ 🎥 Render ▸ RAY TRACED (window.PPRay).
 *
 * Tim (28 Dec, verbatim): "build the ray traced render first, then the experiment."
 *
 * The Sketcher's half of static/raytrace.js: the model as it stands in the view (hidden parts left out, section planes cut, liveries, instances, posed
 * figures, the Aerospace aircraft), its camera, a light from LIGHTS and a background; a small box shows the picture getting finer while one works on.
 *   start({size, bg, frame, light, rays})  -> {name, gallery, w, h, samples} | null (✕)       ⏹ keeps what there is      busy()
 * Pure (Node: scripts/test-raytrace562.js): QUALITY, raysOf, words, viewOf.
 */
(function (root) {
  "use strict";
  const QUALITY = [{ k: "draft", t: "Draft - 32 a point", n: 32 }, { k: "good", t: "Good - 160 a point", n: 160 }, { k: "fine", t: "Fine - 600 a point", n: 600 }, { k: "best", t: "Finest - 2000 a point", n: 2000 }];
  const raysOf = (k) => (QUALITY.find((q) => q.k === k) || QUALITY[1]).n;
  const time = (s) => (s < 60 ? Math.max(1, Math.round(s)) + " s" : s < 3600 ? Math.round(s / 60) + " min" : (s / 3600).toFixed(1) + " h");
  /** the line under the picture */
  const words = (i) => (!i ? "" : (i.samples < 1 ? "The first rays…" : i.samples + " of " + i.want + " rays a point") + (i.left > 2 && i.samples >= 1 ? " - about " + time(i.left) + " left" : ""));
  /** the camera for the picture (pure): cam = {ortho, pos, target, fov, k (half height of a parallel view), zoom}, f = PPRender.frame's answer or null (the view as it is) */
  function viewOf(cam, f, r) { if (cam.ortho) { const k = f ? f.k : cam.k / (cam.zoom || 1), d = f ? f.dist : 0, p = f ? f.pos : cam.pos, t = f ? f.target : cam.target, u = [0, 1, 2].map((i) => p[i] - t[i]), l = Math.hypot(...u) || 1, D = Math.max(l, r * 4); return { ortho: true, k, pos: t.map((x, i) => x + u[i] / l * D), target: t, near: 0, far: D + r * 80, dist: d }; } const p = f ? f.pos : cam.pos, t = f ? f.target : cam.target; return { ortho: false, pos: p.slice(), target: t.slice(), fov: cam.fov, near: Math.max(1e-4, r * 0.002), far: r * 400 }; }
  const pure = { QUALITY, raysOf, words, viewOf, time };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  const doc = root.document, X = () => root.H3RayTrace, P = () => root.H3PushPull, el = (t, c, s) => { const e = doc.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const say = (t) => { try { P().msg(t); } catch (e) { /* fine */ } }, test = (k, v) => { try { if (root.H3TestEvent) root.H3TestEvent(k, v); } catch (e) { /* fine */ } };
  let now = null;                                                            // one at a time
  const css = () => { if (doc.getElementById("ppRayCss")) return; const s = el("style"); s.id = "ppRayCss"; s.textContent = "#ppRayBox{position:fixed;right:14px;bottom:44px;z-index:10040;width:348px;background:var(--panel,#222);color:var(--fg,#ddd);border:1px solid var(--line,#555);border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:12px;overflow:hidden}#ppRayBox .hd{display:flex;align-items:center;gap:6px;padding:7px 10px;font-weight:600}#ppRayBox .hd b{flex:1}#ppRayBox canvas,#ppRayBox .hole{display:block;width:100%;background:#15161a}#ppRayBox .hole{height:120px}#ppRayBox canvas.done{cursor:zoom-in}#ppRayBox .clear{background:repeating-conic-gradient(#666 0 25%,#888 0 50%) 0 0/16px 16px}#ppRayBox .bar{height:4px;background:var(--line,#444)}#ppRayBox .bar i{display:block;height:100%;width:0;background:var(--accent,#f59e2c)}#ppRayBox .ln{padding:7px 10px 2px;line-height:1.4;min-height:18px}#ppRayBox .r{display:flex;gap:6px;padding:4px 10px 10px;justify-content:flex-end}"; doc.head.appendChild(s); };
  /** what the ray tracer gets of the view: the model, without grid, highlights, handles and lines */
  function modelOf(T, V) {
    const Q = V.parts || {}, off = new Set([Q.over, Q.prev, Q.ground, Q.axes, Q.grid].concat(V.hideOnShot || []).filter(Boolean)), planes = (V.clip || []).map((p) => ({ n: [p.normal.x, p.normal.y, p.normal.z], c: p.constant }));
    return X().take(T, V.scene, { planes, skip: (x) => off.has(x) || x.isLine || x.isPoints || x.isSprite || x.isGridHelper || (x.name || "").startsWith("pp-prev") });
  }
  /** the lamps that are lit in the model (a house at night, landing lights) */
  function lampsOf(T, V) { const G = new T.Group(); V.scene.updateMatrixWorld(true); V.scene.traverseVisible((l) => { if (!(l.isPointLight || l.isSpotLight) || !(l.intensity > 0)) return; const c = l.clone(false); l.getWorldPosition(c.position); if (l.isSpotLight) { c.target = new T.Object3D(); l.target.getWorldPosition(c.target.position); c.target.updateMatrixWorld(true); G.add(c.target); } c.castShadow = false; G.add(c); }); G.updateMatrixWorld(true); return G; }

  async function start(o) {
    if (now) { say("✨ a ray traced picture is still being made - ⏹ stops it"); return null; } if (!X()) throw new Error("the ray tracer is not here");
    const V = P().state.V, J = (now = { stop: false, drop: false, o }); if (!V || !root.PPRender) { now = null; throw new Error("the Sketcher's 3D view is not ready"); } css();
    const old = doc.getElementById("ppRayBox"); if (old) old.remove(); const box = el("div"); box.id = "ppRayBox"; box.dataset.ownkeys = "1"; const hd = el("div", "hd"), x = el("button", "ghost", "✕"), hole = el("div", "hole"), bar = el("div", "bar"), fill = el("i"), ln = el("div", "ln", "Loading the ray tracer…"), r = el("div", "r"), stop = el("button", "", "⏹ Stop, keep this"); hd.append(el("b", "", "✨ Ray traced"), x); x.type = stop.type = "button"; x.title = "Stop and throw it away"; stop.id = "ppRayStop"; x.id = "ppRayX"; stop.title = "Finish with the rays there are"; stop.disabled = true; bar.append(fill); r.append(stop); box.append(hd, hole, bar, ln, r); doc.body.append(box);
    const cv = el("canvas"); let seen = false; const look = (c) => { cv.width = Math.min(696, c.width); cv.height = Math.round(cv.width * c.height / c.width); cv.getContext("2d").drawImage(c, 0, 0, cv.width, cv.height); if (!seen) { seen = true; hole.replaceWith(cv); if (o.bg === "clear") cv.classList.add("clear"); } };
    stop.onclick = () => { J.stop = true; stop.disabled = true; ln.textContent = "Finishing with what there is…"; }; x.onclick = () => { J.stop = J.drop = true; box.remove(); };
    try {
      const T = await X().load(), RD = root.PPRender, view = [V.canvas.clientWidth || V.canvas.width, V.canvas.clientHeight || V.canvas.height], [w, h] = RD.sizeOf(o.size, view), K = modelOf(T, V); if (!K.tris || !K.box) throw new Error("there is nothing in the view to picture");
      const C = V.cam(), tg = V.controls.target.toArray(), f = o.frame === "view" ? null : RD.frame(K.box, C.position.toArray(), tg, C.fov, w / h), q = viewOf({ ortho: !!C.isOrthographicCamera, pos: C.position.toArray(), target: tg, fov: C.fov, k: C.userData.k || C.top, zoom: C.zoom }, f, K.r), cam = q.ortho ? new T.OrthographicCamera(-q.k * w / h, q.k * w / h, q.k, -q.k, q.near, q.far) : new T.PerspectiveCamera(q.fov, w / h, q.near, q.far); cam.up.copy(C.up); cam.position.fromArray(q.pos); cam.lookAt(...q.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      const turn = Math.atan2(q.target[1] - q.pos[1], q.target[0] - q.pos[0]) * 180 / Math.PI + 180, low = K.box.min[2], extra = lampsOf(T, V); let bg = o.bg || "sky"; const kind = String(V.scene.userData.ppBg || "").split("|")[0], own = kind && V.scene.background && V.scene.background.isTexture ? V.scene.background.image : null, around = kind === "sky" && own && own.width && bg === "sky" ? { texture: V.scene.background, rot: V.scene.backgroundRotation.clone() } : null;   // the model's own 360° sky lights it
      if (kind === "backdrop" && bg === "sky" && own && own.width) { bg = el("canvas"); bg.width = own.width; bg.height = own.height; bg.getContext("2d").drawImage(own, 0, 0); }     // the model's own backdrop
      const t0 = performance.now(), res = await X().picture({ model: K, camera: cam, w, h, light: o.light || "sun", bg, samples: o.samples || raysOf(o.rays), sun: V.sun.position.clone().sub(V.sun.target.position).toArray(), turn, around, extra: extra.children.length ? extra : null, floor: low > 0 && low < K.r * 0.6 ? 0 : low, stopped: () => J.stop, dropped: () => J.drop, onLook: look,
        onProgress: (p, t, i) => { if (!box.isConnected) return; fill.style.width = Math.round(p * 100) + "%"; ln.textContent = t || words(i); if (i && i.samples >= 1) stop.disabled = J.stop; } });
      if (J.drop) return null; if (!res) { box.remove(); return null; }
      look(res.canvas); cv.classList.add("done"); const blob = await new Promise((ok, no) => res.canvas.toBlob((b) => (b ? ok(b) : no(new Error("the picture could not be made"))), "image/png")), sv = await root.PPRender.file(blob, w, h, "ray traced"); if (J.drop) return null;
      const url = URL.createObjectURL(blob); cv.title = "Click = full size"; cv.onclick = () => { if (typeof root.lbOpen === "function") root.lbOpen([{ url: "/passets/images/" + encodeURIComponent(sv.name), name: sv.name, type: "image" }], 0); else root.open(url); };
      fill.style.width = "100%"; ln.textContent = w + " × " + h + ", " + res.samples + " rays a point, " + time((performance.now() - t0) / 1000) + ". In the Image assets as " + sv.name + (sv.gallery ? " and in the gallery" : "") + "."; r.replaceChildren(); const ok = el("button", "", "Close"); ok.type = "button"; ok.id = "ppRayClose"; ok.onclick = () => { URL.revokeObjectURL(url); box.remove(); }; r.append(ok); x.onclick = ok.onclick;
      R.last = { name: sv.name, gallery: sv.gallery, w, h, samples: res.samples, bg: o.bg, light: o.light, tris: K.tris }; say("✨ ray traced (" + w + " × " + h + ") - in the Image assets as " + sv.name); test("sketcher_raytrace", sv.name); return R.last;
    } catch (e) { if (J.drop) return null; ln.textContent = "✗ " + (e.message || e); r.replaceChildren(); x.onclick = () => box.remove(); say("✨ the ray traced picture did not work: " + (e.message || e)); throw e; } finally { now = null; }
  }
  const R = Object.assign({}, pure, { lights: () => (X() ? X().LIGHTS.map((l) => ({ k: l.k, t: l.t })) : []), start, modelOf, lampsOf, busy: () => !!now, last: null }); root.PPRay = R;
})(typeof window !== "undefined" ? window : globalThis);
