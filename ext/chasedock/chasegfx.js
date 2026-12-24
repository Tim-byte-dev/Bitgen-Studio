/* bitGen Studio — ext/chasedock/chasegfx.js (3.537.0): POLICE CHASE's PICTURE (window.H3ChaseGfx) - light that glows, a wet road that mirrors the street, paint
 * that reflects the sky, better cars. Tim (24 Dec, verbatim): "can you make police chase look more like gta 6 but with the same pacman theme, shift+v puts you in the
 * car, shift+v again gives a 2d view, when inside the car show the game map in the cars dash like a satnav, make functional rearview mirror and wing mirrors"
 *   create(T, renderer) -> { size(w, h, ratio), level(name), env(colours, k), wet(material), frame(scene, cam, {wet, hide, over}), into(target, scene, cam) }
 *     high     the scene in full light range (HDR, 4x smoothed), the road's mirror picture, glow (bloom) round everything brighter than white, filmic tones
 *     medium   without the road's mirror picture      low   straight to the screen, as before 3.537.0
 *   quality(q, ms, S) (pure)   ✨ Auto: starts high, a step down when the pictures come too slowly for two seconds   coupe(T, o)   a low sports car, made here
 *   merge(T, geometries)   several shapes as one (three.js' own helper is not in the bundle)
 */
(function (root) {
  "use strict";
  var LEVELS = ["low", "medium", "high"];
  /** ✨ Auto (pure): S = {level, slow (ms counted)}; ms = this frame's time. Two seconds of pictures slower than 24 a second = one step down, never up by itself */
  function quality(q, ms, S) {
    if (LEVELS.indexOf(q) >= 0) { S.level = q; S.slow = 0; return S.level; }
    S.level = LEVELS.indexOf(S.level) >= 0 ? S.level : "high"; if (!(ms > 0)) return S.level;
    S.avg = S.avg == null ? ms : S.avg + (Math.min(ms, 400) - S.avg) * 0.12; S.slow = S.avg > 41 ? (S.slow || 0) + ms : 0;
    if (S.slow > 2000 && S.level !== "low") { S.level = LEVELS[LEVELS.indexOf(S.level) - 1]; S.slow = 0; S.avg = null; }
    return S.level;
  }
  /** where ✨ Auto starts (pure), from the graphics card's name: no card at all (drawn by the processor) = low, a small one inside the processor = medium */
  function startLevel(name) { return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name || "") ? "low" : /intel.*\b(u?hd|iris) graphics|vega \d\b|mali|adreno [3-6]/i.test(name || "") && !/arc/i.test(name || "") ? "medium" : "high"; }
  function merge(T, list) {
    var P = [], N = [], U = [], out = new T.BufferGeometry();
    list.forEach(function (g0) { var g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count, u = g.attributes.uv; if (!g.attributes.normal) g.computeVertexNormals(); P.push.apply(P, g.attributes.position.array); N.push.apply(N, g.attributes.normal.array); for (var i = 0; i < n; i++) U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); });
    out.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); out.setAttribute("normal", new T.BufferAttribute(new Float32Array(N), 3)); out.setAttribute("uv", new T.BufferAttribute(new Float32Array(U), 2)); return out;
  }
  /** a side view (z along the car, y up) made as wide as the car, its edges rounded */
  function hull(T, pts, width, bevel) {
    var s = new T.Shape(); pts.forEach(function (p, i) { if (!i) s.moveTo(p[0], p[1]); else if (p.length === 4) s.quadraticCurveTo(p[2], p[3], p[0], p[1]); else s.lineTo(p[0], p[1]); });
    var g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelOffset: -bevel * 0.7, bevelSegments: 3, curveSegments: 8 });
    g.rotateY(-Math.PI / 2); g.translate(width / 2 - bevel, 0, 0); return g;
  }
  var GEO = null;
  function carParts(T) {
    if (GEO) return GEO; var W = [[-0.17, -0.225], [0.17, -0.225], [-0.17, 0.225], [0.17, 0.225]], tyre = [], rim = [];
    W.forEach(function (p) { var t = new T.CylinderGeometry(0.068, 0.068, 0.055, 20); t.rotateZ(Math.PI / 2); t.translate(p[0], 0.068, p[1]); tyre.push(t);
      var o = p[0] < 0 ? -1 : 1, r = new T.CylinderGeometry(0.046, 0.046, 0.004, 5); r.rotateZ(Math.PI / 2); r.translate(p[0] + o * 0.029, 0.068, p[1]); rim.push(r); });
    var bx = function (w, h, d, x, y, z) { var g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
    GEO = {
      body: hull(T, [[-0.345, 0.04], [-0.372, 0.075, -0.372, 0.045], [-0.33, 0.128, -0.375, 0.115], [-0.13, 0.158, -0.24, 0.15], [0.29, 0.172, 0.08, 0.166], [0.366, 0.165], [0.372, 0.09], [0.345, 0.045], [0.31, 0.04]], 0.36, 0.022),
      glass: hull(T, [[-0.15, 0.152], [0.005, 0.246, -0.06, 0.225], [0.13, 0.244, 0.07, 0.256], [0.285, 0.168, 0.21, 0.225]], 0.305, 0.03),
      roof: hull(T, [[-0.012, 0.243], [0.03, 0.254, 0.005, 0.254], [0.12, 0.25, 0.08, 0.258], [0.15, 0.238], [0.0, 0.236]], 0.262, 0.012),
      skirt: merge(T, [bx(0.345, 0.03, 0.62, 0, 0.045, 0), bx(0.33, 0.012, 0.03, 0, 0.196, 0.345), bx(0.012, 0.03, 0.02, -0.12, 0.183, 0.345), bx(0.012, 0.03, 0.02, 0.12, 0.183, 0.345), bx(0.24, 0.028, 0.012, 0, 0.075, -0.368), bx(0.3, 0.034, 0.02, 0, 0.056, 0.364), bx(0.31, 0.03, 0.006, 0, 0.133, 0.3705)]),
      tyre: merge(T, tyre), rim: merge(T, rim), head: merge(T, [bx(0.085, 0.014, 0.02, -0.12, 0.118, -0.35), bx(0.085, 0.014, 0.02, 0.12, 0.118, -0.35)]), tail: merge(T, [bx(0.3, 0.006, 0.008, 0, 0.142, 0.373), bx(0.07, 0.014, 0.008, -0.118, 0.13, 0.373), bx(0.07, 0.014, 0.008, 0.118, 0.13, 0.373)]), plate: bx(0.1, 0.026, 0.006, 0, 0.096, 0.376),
      wing: merge(T, [bx(0.035, 0.02, 0.022, -0.185, 0.178, -0.075), bx(0.035, 0.02, 0.022, 0.185, 0.178, -0.075)]), door: merge(T, [bx(0.366, 0.075, 0.24, 0, 0.107, 0.01)]),
    }; return GEO;
  }
  /** a low sports car, nose to -z (the parts chasedock.js needs: g, inner, mats, mBody, red / blue) */
  function coupe(T, o) {
    var P = carParts(T), g = new T.Group(), inner = new T.Group(); g.add(inner); var M = function (C, p) { return new C(Object.assign({ transparent: !!o.police }, p)); }, S = T.MeshStandardMaterial, add = function (geo, m) { var x = new T.Mesh(geo, m); inner.add(x); return x; };
    var paint = M(T.MeshPhysicalMaterial, { color: o.body, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5 }), glass = M(S, { color: 0x0a0d14, metalness: 0.9, roughness: 0.06, envMapIntensity: 1.8 }), dark = M(S, { color: 0x0b0c0f, roughness: 0.6 }), rim = M(S, { color: 0xc8ccd4, metalness: 0.95, roughness: 0.2 }),
      head = M(S, { color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 3.2 }), tail = M(S, { color: 0xff2030, emissive: 0xff1428, emissiveIntensity: 1.9 }), mats = [paint, glass, dark, rim, head, tail];
    add(P.body, paint); add(P.glass, glass); add(P.roof, paint); add(P.skirt, dark); add(P.tyre, dark); add(P.rim, rim); add(P.head, head); add(P.tail, tail); add(P.wing, paint); add(P.plate, o.police ? rim : M(S, { color: 0xf4e9c0, roughness: 0.5 }));
    var c = { g: g, inner: inner, mats: mats, mBody: paint, ang: 0, coupe: true, tailMat: tail }; g.scale.setScalar(1.14);
    if (o.police) {
      var white = M(S, { color: 0xf0f2f6, roughness: 0.35, metalness: 0.2 }); mats.push(white); add(P.door, white); c.red = M(S, { color: 0x400008, emissive: 0xff1030, emissiveIntensity: 0 }); c.blue = M(S, { color: 0x000840, emissive: 0x2050ff, emissiveIntensity: 0 }); mats.push(c.red, c.blue);
      [[c.red, -0.06], [c.blue, 0.06]].forEach(function (q) { var x = new T.Mesh(new T.BoxGeometry(0.11, 0.03, 0.05), q[0]); x.position.set(q[1], 0.27, 0.07); inner.add(x); });
    }
    return c;
  }

  /* ================================ the picture ================================ */
  var QUAD = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  function create(T, r) {
    var lv = "high", W = 2, H = 2, main = null, refl = null, chain = [], tri = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), vc = new T.PerspectiveCamera(), off = true; tri.frustumCulled = false; qs.add(tri);
    var rt = function (w, h, o) { return new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: T.HalfFloatType, depthBuffer: false }, o || {})); }, sm = function (f, u) { return new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }); };
    var bright = sm("varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -0.5 : 0.5, (i == 0 || i == 2) ? -0.5 : 0.5); c += min(texture2D(t, vUv + o * px).rgb, vec3(12.0)); } c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.85, 1.7, l), 1.0); }", { t: { value: null }, px: { value: new T.Vector2() } });
    var blur = sm("varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.2270; c += (texture2D(t, vUv + d * 1.3846).rgb + texture2D(t, vUv - d * 1.3846).rgb) * 0.3162; c += (texture2D(t, vUv + d * 3.2308).rgb + texture2D(t, vUv - d * 3.2308).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }", { t: { value: null }, d: { value: new T.Vector2() } });
    var comp = sm("varying vec2 vUv; uniform sampler2D t, b0, b1, b2, b3; uniform float glow, expo, asp; vec3 aces(vec3 x){ mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); x = A * x; vec3 a = x * (x + 0.0245786) - 0.000090537, b = x * (0.983729 * x + 0.4329510) + 0.238081; return clamp(B * (a / b), 0.0, 1.0); }"
      + "void main(){ vec3 c = texture2D(t, vUv).rgb + (texture2D(b0, vUv).rgb * 0.5 + texture2D(b1, vUv).rgb * 0.4 + texture2D(b2, vUv).rgb * 0.35 + texture2D(b3, vUv).rgb * 0.3) * glow; c = aces(c * expo / 0.6); float g = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(g), c, 1.1); vec2 q = (vUv - 0.5) * vec2(min(asp, 1.6) / 1.3, 1.0); c *= 1.0 - dot(q, q) * 0.38; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, 1.0); }",
      { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, glow: { value: 0.6 }, expo: { value: 1.15 }, asp: { value: 1.6 } });
    var wetU = { tRefl: { value: null }, reflM: { value: new T.Matrix4() }, reflOn: { value: 0 } };
    function free() { [main, refl].concat(chain).forEach(function (x) { if (x) x.dispose(); }); main = refl = null; chain = []; off = true; }
    function targets() {
      if (!off) return; off = false; main = rt(W, H, { depthBuffer: true, samples: 4 }); if (lv === "high") refl = rt(W / 2, H / 2, { depthBuffer: true });
      for (var i = 0, w = W / 2, h = H / 2; i < 4; i++, w /= 2, h /= 2) chain.push(rt(w, h), rt(w, h));
    }
    function pass(m, to) { tri.material = m; r.setRenderTarget(to); r.render(qs, qc); }
    /** the street as the wet road shows it: the camera under the road, looking up */
    function mirrorRoad(scene, cam, hide) {
      vc.position.set(cam.position.x, -cam.position.y, cam.position.z); var d = new T.Vector3(); cam.getWorldDirection(d); var up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); vc.up.set(up.x, -up.y, up.z); vc.lookAt(cam.position.x + d.x, -cam.position.y - d.y, cam.position.z + d.z); vc.far = cam.far; vc.near = cam.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      wetU.reflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      var was = hide.map(function (o) { var v = o.visible; o.visible = false; return v; }); wetU.reflOn.value = 0; wetU.tRefl.value = null; r.setRenderTarget(refl); r.clear(); r.render(scene, vc); hide.forEach(function (o, i) { o.visible = was[i]; }); wetU.tRefl.value = refl.texture; wetU.reflOn.value = 1;
    }
    /** what sits in front of the street (the car's inside), on the same picture */
    function over(o) { if (!o.over) return; var a = r.autoClear; r.autoClear = false; r.clearDepth(); o.over(); r.autoClear = a; }
    var API = {
      size: function (w, h, k) { w = Math.round(w * k); h = Math.round(h * k); if (w === W && h === H) return; W = w; H = h; free(); },
      level: function (n) { if (n && LEVELS.indexOf(n) >= 0 && n !== lv) { lv = n; free(); } return lv; },
      /** the sky and the street lights as the paint and the glass see them. c = {top, mid, low, ground, sun}; k = how strong */
      env: function (scene, c, k) {
        var s = new T.Scene(), g = new T.SphereGeometry(10, 32, 16), m = new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(c.top) }, b: { value: new T.Color(c.mid) }, e: { value: new T.Color(c.low) }, f: { value: new T.Color(c.ground) } }, vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec3 p; uniform vec3 a, b, e, f; void main(){ float h = normalize(p).y; vec3 c = h < 0.0 ? mix(e * 0.35, f, smoothstep(0.0, -0.25, h)) : mix(mix(e, b, smoothstep(0.0, 0.25, h)), a, smoothstep(0.15, 0.8, h)); gl_FragColor = vec4(c, 1.0); }" });
        s.add(new T.Mesh(g, m)); [[c.sun, 5, -6, 1.6, -5, 1.1], [0xff3fa0, 3, 7, 0.8, 1, 0.9], [0x30d8ff, 3, 1, 0.7, 7, 0.9], [0xffb050, 2.4, -3, 0.9, 7, 0.7]].forEach(function (q) { var x = new T.Mesh(new T.SphereGeometry(q[5], 12, 8), new T.MeshBasicMaterial({ color: new T.Color(q[0]).multiplyScalar(q[1]) })); x.position.set(q[2], q[3], q[4]); s.add(x); });
        var pm = new T.PMREMGenerator(r), t = pm.fromScene(s, 0.02); if (scene.userData.env) scene.userData.env.dispose(); scene.userData.env = t; scene.environment = t.texture; scene.environmentIntensity = k; pm.dispose(); s.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return t.texture;
      },
      /** a road's material: wet - it shows the street in it, more the flatter you look (only while the mirror picture is made) */
      wet: function (mat, wetness) {
        mat.onBeforeCompile = function (sh) {
          sh.uniforms.tRefl = wetU.tRefl; sh.uniforms.reflM = wetU.reflM; sh.uniforms.reflOn = wetU.reflOn; sh.uniforms.wetK = { value: wetness == null ? 1 : wetness };
          sh.vertexShader = "uniform mat4 reflM; varying vec4 vRefl; varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vec4 wp0 = modelMatrix * vec4(position, 1.0); vWp = wp0.xyz; vRefl = reflM * wp0;");
          sh.fragmentShader = "uniform sampler2D tRefl; uniform float reflOn, wetK; varying vec4 vRefl; varying vec3 vWp;\nfloat h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }\n"
            + sh.fragmentShader.replace("#include <tonemapping_fragment>", "if (reflOn > 0.5) { vec2 uvr = vRefl.xy / max(vRefl.w, 1e-4); float pud = smoothstep(0.42, 0.72, ns(vWp.xz * 1.3) * 0.65 + ns(vWp.xz * 4.1) * 0.35); float gr = ns(vWp.xz * 60.0) - 0.5; vec2 j = vec2(gr * 0.006, (ns(vWp.xz * 45.0 + 7.0) - 0.5) * 0.02) * (1.0 - pud * 0.85); vec3 rf = vec3(0.0); for (int i = 0; i < 5; i++) rf += min(texture2D(tRefl, clamp(uvr + j + vec2(0.0, (float(i) - 2.0) * 0.012 * (1.0 - pud * 0.8)), 0.001, 0.999)).rgb, vec3(3.0)); rf *= 0.2; float fr = pow(1.0 - clamp(abs(normalize(cameraPosition - vWp).y), 0.0, 1.0), 2.2); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.7 + rf, wetK * mix(0.16, 0.62, fr) * mix(0.62, 1.0, pud)); }\n#include <tonemapping_fragment>");
        }; mat.customProgramCacheKey = function () { return "h3wet"; }; return mat;
      },
      /** one picture on the screen. o.wet: the road's mirror picture is worth making (a low view); o.hide: what is under the road */
      frame: function (scene, cam, o) {
        o = o || {}; if (lv === "low") { wetU.reflOn.value = 0; wetU.tRefl.value = null; r.setRenderTarget(null); r.render(scene, cam); over(o); return; }
        targets(); cam.updateMatrixWorld(); var au = r.shadowMap.autoUpdate; if (refl && o.wet) { mirrorRoad(scene, cam, o.hide || []); r.shadowMap.autoUpdate = false; } else { wetU.reflOn.value = 0; wetU.tRefl.value = null; }
        r.setRenderTarget(main); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = au; over(o);
        bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(1 / W, 1 / H); pass(bright, chain[0]);
        for (var i = 0; i < 4; i++) { var a = chain[i * 2], b = chain[i * 2 + 1]; if (i) { blur.uniforms.t.value = chain[i * 2 - 2].texture; blur.uniforms.d.value.set(0.5 / a.width, 0.5 / a.height); pass(blur, a); } blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(1.4 / a.width, 0); pass(blur, b); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, 1.4 / a.height); pass(blur, a); comp.uniforms["b" + i].value = a.texture; }
        comp.uniforms.t.value = main.texture; comp.uniforms.expo.value = r.toneMappingExposure; comp.uniforms.asp.value = W / H; pass(comp, null);
      },
      /** a picture for a mirror's glass (no new shadows, no road mirror) */
      into: function (target, scene, cam) { var au = r.shadowMap.autoUpdate, on = wetU.reflOn.value; r.shadowMap.autoUpdate = false; wetU.reflOn.value = 0; r.setRenderTarget(target); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.shadowMap.autoUpdate = au; wetU.reflOn.value = on; },
      target: function (w, h) { return rt(w, h, { depthBuffer: true, samples: lv === "low" ? 0 : 4 }); }, free: free,
    };
    return API;
  }
  var OUT = { LEVELS: LEVELS, quality: quality, startLevel: startLevel, create: create, coupe: coupe, merge: merge, hull: hull, carParts: carParts };
  if (typeof module !== "undefined" && module.exports) module.exports = OUT; else root.H3ChaseGfx = OUT;
})(typeof window !== "undefined" ? window : this);
