/* 3.563.0, for the browser tests of the image editor's lights: a room of known sizes as a picture: floor (wood), white walls and ceiling, the left wall red, a window in the back wall, a box (a sofa) on the floor; its surfaces, box and camera set on a 💡 layer */
module.exports = () => {
  const C = window.PCLightCam, W = 800, H = 600, hc = 1.5, K = C.camera({ fov: 70, tilt: -6, W, H }), kind = new Uint8Array(W * H), px = new Uint8ClampedArray(W * H * 4), D = new Float32Array(W * H);
  const bx = { turn: 0, x0: -2, z0: -0.5, L: 4.5, W: 6, H: 2.7, src: "drawn" }, sofa = { x0: 0.3, x1: 1.7, z0: 3, z1: 3.8, h: 0.75 }, win = { x0: -0.6, x1: 0.8, y0: 0.9, y1: 2.1 };
  const col = [[0, 0, 0], [150, 104, 64], [225, 223, 220], [215, 212, 205], [190, 220, 250], [190, 40, 35], [70, 90, 120]];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const R = C.ray(K, (i + 0.5) / W, (j + 0.5) / H), d = [R[0], R[1] * K.up[1] + R[2] * K.up[2], R[1] * K.fw[1] + R[2] * K.fw[2]]; let best = Infinity, k = 0; const hit = (t, q) => { if (t > 1e-6 && t < best) { best = t; k = q; } };
    if (d[1] < 0) hit(-hc / d[1], 1); if (d[1] > 0) hit((bx.H - hc) / d[1], 2); if (d[2] > 0) hit(5.5 / d[2], 7); if (d[0] < 0) hit(-2 / d[0], 5); if (d[0] > 0) hit(2.5 / d[0], 3);
    if (k === 7) { const x = d[0] * best, y = hc + d[1] * best; k = x > win.x0 && x < win.x1 && y > win.y0 && y < win.y1 ? 4 : 3; }
    { const lo = [sofa.x0, 0, sofa.z0], hi = [sofa.x1, sofa.h, sofa.z1], o = [0, hc, 0]; let a = 0, b = Infinity; for (let q = 0; q < 3; q++) { let p = (lo[q] - o[q]) / d[q], r = (hi[q] - o[q]) / d[q]; if (p > r) [p, r] = [r, p]; a = Math.max(a, p); b = Math.min(b, r); } if (b > a && a > 0) hit(a, 6); }
    kind[j * W + i] = k; D[j * W + i] = 1 / best; px.set([...col[k], 255], (j * W + i) * 4);
  }
  let lo = Infinity, hi = -Infinity; for (const v of D) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let j = 0; j < D.length; j++) D[j] = (D[j] - lo) / (hi - lo);
  const E = window.imageEditorInstance.E; E.openDoc(W, H, "room563.png", (g) => g.putImageData(new ImageData(px, W, H), 0, 0)); if (E.fitView) E.fitView(); E.depth.ai = async () => ({ D, w: W, h: H });
  const mask = (q) => { const w = 200, h = 150, b = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = kind[(y * 4 + 2) * W + x * 4 + 2] === q ? 255 : 0; let s = ""; for (const v of b) s += String.fromCharCode(v); return { w, h, b64: btoa(s) }; };
  const F = window.PCRoomBox.faces(bx, { fov: 70, tilt: -6, hc }, W, H);
  window.__room = { W, H, kind, K, bx, sofa, win, params: { box: bx, camfit: { fov: 70, tilt: -6, hc, hceil: 2.7 }, grids: F.grids, plane: F.plane, surfaces: [{ id: "s1", kind: "floor", mask: mask(1) }, { id: "s2", kind: "furniture", mask: mask(6) }], openings: [{ id: "o1", face: "back", kind: "window", u0: (win.x0 + 2) / 4.5, u1: (win.x1 + 2) / 4.5, v0: win.y0 / 2.7, v1: win.y1 / 2.7, glass: true }] } };
};
