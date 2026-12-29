/* bitGen Studio - static/head3dface.js (3.574.0): THE FACE IN A PICTURE - 468 points of it, found on this computer (window.H3HeadFace).
 *   find(img) -> {keys: [[x, y]] in the order of H3Head.KEYS, points: [{i, x, y, w}], brow, box, n}      i = the point of the 3D head it belongs to (static/head3d/face.json); x, y in the
 *                                                       picture's own pixels · throws in words when there is no face in it
 * The finder: Human (Vladimir Mandic, MIT) with the BlazeFace and Face Mesh models (Google, Apache-2.0), static/vendor/face/. Nothing leaves
 * the computer. face.json was made by drawing 48 heads of the model and finding their faces the same way (scripts/make-head3d-face.js). */
(function (root) {
  "use strict";
  var hp = null, map = null;
  function load() {
    if (hp) return hp;
    hp = new Promise(function (ok, no) { if (root.Human) return ok(); var s = document.createElement("script"); s.src = "/static/vendor/face/human.js"; s.onload = ok; s.onerror = function () { no(new Error("static/vendor/face/human.js is missing")); }; document.head.appendChild(s); })
      .then(function () { return fetch("/static/head3d/face.json").then(function (r) { return r.json(); }); }).then(function (m) { map = m; var off = { enabled: false };
        return new root.Human.Human({ modelBasePath: "/static/vendor/face/", backend: "webgl", debug: false, cacheSensitivity: 0, filter: off, gesture: off, body: off, hand: off, object: off, segmentation: off,
          face: { enabled: true, detector: { modelPath: "blazeface.json", rotation: false, maxDetected: 4, minConfidence: 0.2 }, mesh: { enabled: true, modelPath: "facemesh.json" }, attention: off, iris: off, description: off, emotion: off, antispoof: off, liveness: off } }); });
    hp.catch(function () { hp = null; }); return hp;
  }
  // the points of H3Head.KEYS: which of the 468 is nearest to each, and how far beside it that one lies on average (mm, from drawn heads)
  function keys(m) {
    var a = m[33], b = m[263], dx = b[0] - a[0], dy = b[1] - a[1], mm = Math.hypot(dx, dy) / 89, l = Math.hypot(dx, dy) || 1, c = dx / l, s = dy / l;
    return map.k.map(function (k, j) { var o = map.off[j]; return [m[k][0] + mm * (o[0] * c - o[1] * s), m[k][1] + mm * (o[0] * s + o[1] * c), map.kw[j]]; });
  }
  // a small face in a big picture is found on a second, closer look
  function find(img) {
    var W = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    var look = function (hu, x, y, w, k) { var s = Math.min(1, 1024 / Math.max(w, k)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(k * s)); c.getContext("2d").drawImage(img, x, y, w, k, 0, 0, c.width, c.height);
      return hu.detect(c).then(function (r) { var f = (r.face || []).filter(function (q) { return q.mesh && q.mesh.length >= 468; }).sort(function (a, b) { return b.box[2] * b.box[3] - a.box[2] * a.box[3]; }); return { n: f.length, f: f[0] && { mesh: f[0].mesh.map(function (p) { return [p[0] / s + x, p[1] / s + y]; }), box: [f[0].box[0] / s + x, f[0].box[1] / s + y, f[0].box[2] / s, f[0].box[3] / s] } }; }); };
    return load().then(function (hu) { return look(hu, 0, 0, W, h).then(function (a) {
      if (!a.f) throw new Error("no face found in this picture - a sharp one from the front works best");
      var b = a.f.box, r = Math.max(b[2], b[3]) * 0.9, cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, x = Math.max(0, cx - r), y = Math.max(0, cy - r), w = Math.min(W, cx + r) - x, k = Math.min(h, cy + r) - y;
      return (w * k < 0.6 * W * h ? look(hu, x, y, w, k) : Promise.resolve(a)).then(function (c) { var f = c.f || a.f; return { n: a.n, box: f.box, keys: keys(f.mesh), brow: [63, 66, 105, 293, 296, 334].map(function (j) { return f.mesh[j]; }), points: map.i.map(function (i, j) { return { i: i, x: f.mesh[j][0], y: f.mesh[j][1], w: map.w[j] }; }) }; });
    }); });
  }
  root.H3HeadFace = { load: load, find: find };
})(window);
