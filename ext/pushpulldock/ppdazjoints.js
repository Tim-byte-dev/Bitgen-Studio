/* bitGen Studio — ext/pushpulldock/ppdazjoints.js (3.28.0): 🦴 THE JOINTS OF A DAZ CHARACTER IN THE SKETCHER, DRAGGED WITH IK
 * (window.H3DazJoints).
 * Tim: "is possible to show the joints on daz models and allow me to move the joints but keep ik so it moves naturally with the
 * skeleton. if it can be done alt+j will toggle the joints on a daz asset". NOT A REPLACEMENT FOR DAZ STUDIO - light tasks.
 *
 *   Alt+J            the joints of the picked character on / off (none picked: every character in the scene)
 *                    a dot per joint + the bones as lines, drawn on top of the body; the face's own small bones and the
 *                    twist bones are left out (they are moved with the rest); the hips are the bigger orange dot
 *   drag a joint     IK: the joint follows the pointer and the bones ABOVE it turn to reach - up to where the skeleton
 *                    branches (a hand moves the forearm, upper arm and collar; a foot the shin and thigh; the head the neck),
 *                    each turn inside the figure's own Daz limits (an elbow / a knee bends only its own way) - so it moves
 *                    the way the body does. Shift + drag: a longer reach (one branch further - the spine helps the arm)
 *   drag the hips    the whole body moves; the feet stay planted (their legs bend to keep them where they were)
 *   Ctrl + click     pin a joint (red): it stays where it is while you drag the others (Ctrl + click again: unpin)
 *   The pose is the 🕺 Pose one (the sliders, the rings, the muscle shapes follow; it is kept with the character).
 *
 * Pure (Node: scripts/test-dazjoints-32800.js): kidsOf, isTwist, hidden, chainFor, hipsOf, autoPins, clampCh, fk, solve,
 *   fromTo, planeHit. Rotations are dazformula's (static/dazformula.js: boneQuat / boneChannels / qmul / qconj / qrot). */
(function (root) {
  "use strict";
  const R = Math.PI / 180;
  /* ================================ pure ================================ */
  /** bone id -> its children's ids */
  function kidsOf(bones) {
    const k = {}; for (const id of Object.keys(bones || {})) { const p = bones[id] && bones[id].parent; if (p && bones[p]) (k[p] = k[p] || []).push(id); }
    return k;
  }
  /** a twist bone (Genesis lShldrTwist, lForearmTwist, lThighTwist ...): it turns round its own length only - the IK leaves it */
  const isTwist = (id) => /twist/i.test(String(id || ""));
  /** the bones not drawn: the twist bones and everything under the head except the head (the face rig) */
  function hidden(bones) {
    const out = new Set(), K = kidsOf(bones);
    const head = Object.keys(bones || {}).find((id) => /^head$/i.test(id));
    const walk = (id) => { for (const c of K[id] || []) { out.add(c); walk(c); } };
    if (head) walk(head);
    for (const id of Object.keys(bones || {})) if (isTwist(id)) out.add(id);
    return out;
  }
  /** the figure's root bone (no parent) and its hips (hip / hips / pelvis, else the root's first child) */
  function hipsOf(bones) {
    const ids = Object.keys(bones || {}), rootId = ids.find((id) => !bones[id].parent || !bones[bones[id].parent]) || "";
    const named = ids.find((id) => /^(hip|hips)$/i.test(id)) || ids.find((id) => /^pelvis$/i.test(id));
    return { root: rootId, hips: named || ((kidsOf(bones)[rootId] || [])[0] || "") };
  }
  /** the bones that turn when joint `id` is dragged, top first (the dragged joint's parent last): up its parents until one
   *  where the skeleton branches (2+ children) or the hips / root - Shift (long) goes one branch further. Never the root. */
  function chainFor(bones, id, o) {
    const B = bones || {}, K = kidsOf(B), { root: rt, hips } = hipsOf(B), out = [];
    let branches = o && o.long ? 1 : 0, cur = B[id] && B[id].parent;
    while (cur && B[cur] && cur !== rt) {
      const branch = (K[cur] || []).length >= 2 || cur === hips;
      if (branch) { if (branches <= 0 || cur === hips) break; branches--; }
      out.unshift(cur);
      if (out.length >= 8) break;
      cur = B[cur].parent;
    }
    if (!out.length && B[id] && B[id].parent && B[id].parent !== rt && B[B[id].parent]) out.push(B[id].parent);   // its parent is a branch: that one turns
    return out;
  }
  /** the joints that stay planted while the body moves: the feet / hooves (the top-most of a leg's matches) */
  function autoPins(bones) {
    const rx = /(foot|hoof|ankle)/i, B = bones || {};
    return Object.keys(B).filter((id) => rx.test(id) && !isTwist(id) && !(B[id].parent && rx.test(B[id].parent)));
  }
  /** a bone's channels held inside its own Daz limits (a twist bone: only its twist axis); exact = not rounded (inside solve) */
  function clampCh(b, ch, exact) {
    const lim = (b && b.lim) || {}, o = /^[XYZ]{3}$/i.test((b && b.order) || "") ? b.order.toLowerCase() : "xyz", out = {};
    for (const ax of ["x", "y", "z"]) {
      let v = +((ch || {})[ax]) || 0; v = ((v + 180) % 360 + 360) % 360 - 180;
      const L = lim[ax]; if (Array.isArray(L) && L.length === 2) v = Math.max(+L[0], Math.min(+L[1], v));
      if (b && b.twistOnly && ax !== o[0]) v = 0;
      out[ax] = exact ? v : Math.round(v * 100) / 100;
    }
    return out;
  }
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const norm = (a) => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** the shortest turn from direction a to direction b, at most maxDeg -> quaternion [x, y, z, w] */
  function fromTo(a, b, maxDeg) {
    const u = norm(a), v = norm(b), c = Math.max(-1, Math.min(1, dot(u, v)));
    let ang = Math.acos(c); if (ang < 1e-9) return [0, 0, 0, 1];
    let ax = cross(u, v); if (len(ax) < 1e-9) { ax = cross(u, Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]); }
    ax = norm(ax); if (maxDeg != null) ang = Math.min(ang, maxDeg * R);
    const s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)];
  }
  /** forward: base = {p, q, s} (the world place of the chain's top bone's parent), chain = [{b, off, rest, ch}] top first, end =
   *  {off} (the dragged joint in the last bone) -> {P (each bone's world place), Q (its world turn), E (the dragged joint)} */
  function fk(base, chain, end, F) {
    let p = base.p.slice(), q = base.q.slice(); const s = base.s || 1, P = [], Q = [];
    for (const c of chain) { p = add(p, mul(F.qrot(q, c.off), s)); q = F.qmul(F.qmul(q, c.rest), F.boneQuat(c.b, c.ch)); P.push(p); Q.push(q); }
    return { P, Q, E: add(p, mul(F.qrot(q, (end && end.off) || [0, 0, 0]), s)) };
  }
  /** CCD inverse kinematics: turn the chain's bones (twist bones left alone, each held in its limits) so the dragged joint
   *  reaches `target` -> {ch: [{x, y, z}] per bone, err (distance left), it (rounds)}. step = the most a bone turns per round. */
  function solve(o, F) {
    const a = ccd(o, F);
    if (a.err <= 0.01 || o.noRetry) return a;
    // the limits trapped it (a bent elbow cannot unbend past straight to swing round): once more from the rest pose, the closer kept
    const b = ccd(Object.assign({}, o, { chain: o.chain.map((c) => Object.assign({}, c, { ch: { x: 0, y: 0, z: 0 } })) }), F);
    return b.err < a.err - 0.002 ? b : a;
  }
  const qAxis = (ax, deg) => { const h = deg * R / 2, q = [0, 0, 0, Math.cos(h)]; q["xyz".indexOf(ax)] = Math.sin(h); return q; };
  /** one round per bone, per channel (its rotation order): the channel's own axis in the world - W·O·(the channels before
   *  it) - and the exact turn about it that brings the dragged joint closest to the target (both projected on the plane
   *  across that axis), at most `step`, then held inside that channel's Daz limits. Exact for Daz's Euler channels: a hinge
   *  (one free axis) or a locked axis behaves as in Daz, which a whole-rotation turn clamped afterwards does not. */
  function ccd(o, F) {
    const chain = o.chain.map((c) => Object.assign({}, c, { ch: clampCh(c.b, c.ch, true) })), iters = o.iters || 100, tol = o.tol == null ? 0.0005 : o.tol, step = o.step || 25;
    let f = fk(o.base, chain, o.end, F), err = len(sub(f.E, o.target)), it = 0;
    for (; it < iters && err > tol; it++) {
      const before = err;
      for (let i = chain.length - 1; i >= 0; i--) {
        const c = chain[i], b = c.b || {}; if (c.fixed) continue;
        const ord = /^[XYZ]{3}$/i.test(b.order || "") ? b.order.toLowerCase() : "xyz", lim = b.lim || {};
        const O = b.orient && (b.orient[0] || b.orient[1] || b.orient[2]) ? F.euler("XYZ", b.orient[0], b.orient[1], b.orient[2]) : [0, 0, 0, 1];
        for (let k = 0; k < 3; k++) {
          const ax = ord[k], L = lim[ax];
          if (b.twistOnly && k !== 0) continue;
          if (Array.isArray(L) && Math.abs(+L[1] - +L[0]) < 1e-6) continue;          // a locked channel
          const Qp = i === 0 ? o.base.q : f.Q[i - 1];
          let fr = F.qmul(F.qmul(Qp, c.rest), O);
          for (let m = 0; m < k; m++) fr = F.qmul(fr, qAxis(ord[m], c.ch[ord[m]]));
          const A = norm(F.qrot(fr, [ax === "x" ? 1 : 0, ax === "y" ? 1 : 0, ax === "z" ? 1 : 0])), j = f.P[i];
          let v1 = sub(f.E, j), v2 = sub(o.target, j);
          v1 = sub(v1, mul(A, dot(A, v1))); v2 = sub(v2, mul(A, dot(A, v2)));
          if (len(v1) < 1e-9 || len(v2) < 1e-9) continue;
          let th = Math.atan2(dot(A, cross(v1, v2)), dot(v1, v2)) / R;
          th = Math.max(-step, Math.min(step, th));
          if (Math.abs(th) < 1e-7) continue;
          const nc = Object.assign({}, c.ch); nc[ax] = c.ch[ax] + th;
          c.ch = clampCh(b, nc, true);
          f = fk(o.base, chain, o.end, F);
        }
      }
      err = len(sub(f.E, o.target));
      if (before - err < 1e-7 && it > 3) break;                               // nothing more to gain
    }
    return { ch: chain.map((c) => clampCh(c.b, c.ch)), err, it, E: f.E };
  }
  /** a ray {o, d} on the plane through p with normal n -> the point | null */
  function planeHit(ray, p, n) {
    const dn = dot(ray.d, n); if (Math.abs(dn) < 1e-9) return null;
    const t = dot(sub(p, ray.o), n) / dn; return t > 0 ? add(ray.o, mul(ray.d, t)) : null;
  }
  const pure = { kidsOf, isTwist, hidden, hipsOf, chainFor, autoPins, clampCh, fk, solve, fromTo, planeHit };
  if (!root.document) { if (typeof module !== "undefined") module.exports = pure; return; }

  /* ================================ the page ================================ */
  const doc = root.document;
  const S = () => root.H3DazScene, D = () => root.H3DazTools;
  const st = { on: new Set(), marks: new Map(), pins: new Map(), hover: null, drag: null, V: null, eatClick: false };
  const COL = { joint: 0x38e1ff, hips: 0xf59e2c, pin: 0xff4d4d, hot: 0xffd23f, line: 0x38e1ff };
  function say(t) { const m = doc.getElementById("dzMsg"); if (m) m.textContent = t || ""; }
  function V() { const s = S(); return s && s.V ? s.V() : null; }
  const typing = (a) => !!(a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(checkbox|radio|range|button)$/i.test(a.type || "")));
  function charOf(id) { const t = D(); return t && t.state && t.state.scene ? t.state.scene.chars.find((c) => c.id === id) : null; }
  function pinsOf(id) { if (!st.pins.has(id)) st.pins.set(id, new Set()); return st.pins.get(id); }

  /* ---- the markers */
  function size(r) {
    const z = r.seen && r.seen.size ? Math.max(...r.seen.size) : 1.7;
    return Math.max(0.004, Math.min(0.05, z * 0.009));
  }
  function build(id) {
    const v = V(), s = S(), r = s && s.rig(id); if (!v || !r) return null;
    drop(id);
    const T = v.T, g = new T.Group(); g.name = "pp-daz-joints-" + id; g.renderOrder = 999;
    const hid = hidden(r.daz.bones), hp = hipsOf(r.daz.bones), sz = size(r);
    const geo = new T.SphereGeometry(sz, 12, 8), big = new T.SphereGeometry(sz * 1.7, 14, 10);
    const dots = new Map();
    for (const [bid] of r.bones) {
      if (hid.has(bid) || bid === hp.root) continue;
      const m = new T.Mesh(bid === hp.hips ? big : geo, new T.MeshBasicMaterial({ color: bid === hp.hips ? COL.hips : COL.joint, depthTest: false, transparent: true, opacity: 0.92 }));
      m.renderOrder = 1000; m.userData.bone = bid; g.add(m); dots.set(bid, m);
    }
    // the bones: each shown joint to its nearest shown parent
    const pairs = []; for (const bid of dots.keys()) { let p = r.daz.bones[bid].parent; while (p && !dots.has(p) && r.daz.bones[p]) p = r.daz.bones[p].parent; if (p && dots.has(p)) pairs.push([p, bid]); }
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(pairs.length * 6), 3));
    const lines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: COL.line, depthTest: false, transparent: true, opacity: 0.55 }));
    lines.renderOrder = 999; g.add(lines);
    v.scene.add(g);
    const mk = { g, dots, pairs, lines, hips: hp.hips, geo, big };
    st.marks.set(id, mk);
    place(id);
    return mk;
  }
  function drop(id) {
    const mk = st.marks.get(id); if (!mk) return;
    if (mk.g.parent) mk.g.parent.remove(mk.g);
    mk.g.traverse((o) => { if (o.material) o.material.dispose(); }); mk.geo.dispose(); mk.big.dispose(); mk.lines.geometry.dispose();
    st.marks.delete(id);
  }
  /** the grab cursor over a joint - a class, so the Sketcher's own hover cursor does not take it back */
  function cursor(v, kind) {
    if (!doc.getElementById("dzjCss")) { const c = doc.createElement("style"); c.id = "dzjCss"; c.textContent = "canvas.dzj-grab{cursor:grab!important}canvas.dzj-grabbing{cursor:grabbing!important}"; doc.head.appendChild(c); }
    v.canvas.classList.toggle("dzj-grab", kind === "grab"); v.canvas.classList.toggle("dzj-grabbing", kind === "grabbing");
  }
  function worldOf(r, bid) { const b = r.bones.get(bid), T = r.T; return b ? b.getWorldPosition(new T.Vector3()) : null; }
  /** the markers where the bones are now + their colours (pinned / hovered / dragged) */
  function place(id) {
    const mk = st.marks.get(id), r = S() && S().rig(id); if (!mk || !r) return;
    r.outer.updateMatrixWorld(true);
    mk.g.visible = r.outer.visible !== false;
    const pins = pinsOf(id);
    for (const [bid, m] of mk.dots) {
      const w = worldOf(r, bid); if (w) m.position.copy(w);
      const hot = (st.hover && st.hover.id === id && st.hover.bone === bid) || (st.drag && st.drag.id === id && st.drag.bone === bid);
      m.material.color.setHex(hot ? COL.hot : pins.has(bid) ? COL.pin : bid === mk.hips ? COL.hips : COL.joint);
      m.scale.setScalar(hot ? 1.35 : 1);
    }
    const a = mk.lines.geometry.attributes.position;
    mk.pairs.forEach(([p, c], i) => { const P = mk.dots.get(p).position, C = mk.dots.get(c).position; a.setXYZ(i * 2, P.x, P.y, P.z); a.setXYZ(i * 2 + 1, C.x, C.y, C.z); });
    a.needsUpdate = true; mk.lines.geometry.computeBoundingSphere();
  }
  function refresh() { for (const id of [...st.on]) { if (!S() || !S().rig(id)) { st.on.delete(id); drop(id); continue; } if (!st.marks.has(id)) build(id); else place(id); } }
  function show(id, on) {
    if (on) { st.on.add(id); build(id); } else { st.on.delete(id); drop(id); }
    const v = V(); if (v) v.draw();
    return on;
  }
  /** Alt+J: the picked character's joints on / off (none picked: every character) */
  function toggle() {
    const s = S(); if (!s) return null;
    const ids = s.list(); if (!ids.length) { say("🦴 Put a Daz character in the scene first (📚 DAZ Library ▸ drag it into the view)"); return null; }
    const pick = s.sel() || ((D() && D().cur && D().cur()) || {}).id;
    const which = pick && ids.includes(pick) ? [pick] : ids;
    const on = !which.every((id) => st.on.has(id));
    which.forEach((id) => show(id, on));
    say(on ? "🦴 Joints on (Alt+J hides them): drag a joint - the limb follows (IK) · drag the orange hips - the feet stay · Shift + drag: a longer reach · Ctrl + click: pin"
      : "🦴 Joints off (Alt+J shows them)");
    return on;
  }

  /* ---- picking + dragging */
  function jointAt(ev, px) {
    const v = V(); if (!v) return null;
    const rc = v.canvas.getBoundingClientRect(), x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    let best = null, bd = px || 12;
    for (const [id, mk] of st.marks) {
      if (!mk.g.visible) continue;
      for (const [bid, m] of mk.dots) {
        const sp = v.screen([m.position.x, m.position.y, m.position.z]); if (!sp || sp[2] > 1) continue;
        const d = Math.hypot(sp[0] - x, sp[1] - y); if (d < bd) { bd = d; best = { id, bone: bid }; }
      }
    }
    return best;
  }
  /** the chain of bone `bid` as the solver wants it (its parent's world place, each bone's offset / rest / channels) */
  function chainData(r, ids, bid) {
    if (!ids.length) return null;
    const T = r.T, top = r.bones.get(ids[0]); if (!top || !top.parent) return null;
    r.outer.updateMatrixWorld(true);
    const pp = new T.Vector3(), pq = new T.Quaternion(), ps = new T.Vector3(); top.parent.matrixWorld.decompose(pp, pq, ps);
    const chain = ids.map((id) => { const b = r.bones.get(id), db = Object.assign({}, r.daz.bones[id], { twistOnly: isTwist(id) }), q = r.rest.get(b);
      return { id, b: db, off: [b.position.x, b.position.y, b.position.z], rest: [q.x, q.y, q.z, q.w], ch: Object.assign({ x: 0, y: 0, z: 0 }, (r.pose || {})[id]) }; });
    const e = r.bones.get(bid);
    return { base: { p: [pp.x, pp.y, pp.z], q: [pq.x, pq.y, pq.z, pq.w], s: (ps.x + ps.y + ps.z) / 3 }, chain, end: { off: [e.position.x, e.position.y, e.position.z] } };
  }
  /** turn `bid`'s chain so it reaches target (world); the channels go into pose -> how far it is left */
  function reach(r, pose, bid, target, long) {
    const ids = chainFor(r.daz.bones, bid, { long }); const cd = chainData(Object.assign({}, r, { pose }), ids, bid); if (!cd) return null;
    const res = solve(Object.assign(cd, { target }), r.F);
    ids.forEach((id, i) => { const c = res.ch[i]; if (Math.abs(c.x) + Math.abs(c.y) + Math.abs(c.z) < 0.01) delete pose[id]; else pose[id] = c; });
    return { err: res.err, ids };
  }
  function commit(d, pose, hips) {
    const s = S(), c = charOf(d.id);
    if (c) { c.pose = pose; if (hips) c.hips = hips; }
    s.pose(d.id, pose, hips ? { hips } : undefined);
  }
  function down(e) {
    const v = V(); if (!v || e.target !== v.canvas || e.button !== 0 || !st.marks.size) return;
    const j = jointAt(e); if (!j) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const r = S().rig(j.id); if (!r) return;
    if (e.ctrlKey || e.metaKey) {                                // pin / unpin
      const P = pinsOf(j.id); if (P.has(j.bone)) P.delete(j.bone); else P.add(j.bone);
      say("📌 " + (r.daz.bones[j.bone].label || j.bone) + (P.has(j.bone) ? " pinned - it stays put while you drag the others (Ctrl + click: unpin)" : " unpinned"));
      st.eatClick = true; place(j.id); v.draw(); return;
    }
    const w = worldOf(r, j.bone), ray = v.ray(e), n = norm(mul(ray.d, -1));
    const hp = hipsOf(r.daz.bones), isHips = j.bone === hp.hips || !chainFor(r.daz.bones, j.bone).length;
    // what stays put: the pins + (moving the body) the feet - not the dragged one, nor one the dragged chain carries
    const carried = new Set(chainFor(r.daz.bones, j.bone, { long: e.shiftKey }));
    const pinIds = new Set([...pinsOf(j.id)].concat(autoPins(r.daz.bones)));
    // a pin holds by bending its own limb - unless that limb is the dragged joint itself or a bone the drag turns (they would fight)
    const pins = [...pinIds].filter((id) => r.bones.has(id) && id !== j.bone && !chainFor(r.daz.bones, id).some((x) => carried.has(x) || x === j.bone))
      .map((id) => ({ id, at: worldOf(r, id).toArray() }));
    const hb = r.bones.get(hp.hips), pq = new r.T.Quaternion(), ps = new r.T.Vector3();
    if (hb && hb.parent) { hb.parent.updateMatrixWorld(true); hb.parent.matrixWorld.decompose(new r.T.Vector3(), pq, ps); }
    st.drag = { id: j.id, bone: j.bone, p0: [w.x, w.y, w.z], n, isHips, pins, long: e.shiftKey, pose0: JSON.parse(JSON.stringify(r.pose || {})), hips0: (r.hips || [0, 0, 0]).slice(),
      pinv: [pq.x, pq.y, pq.z, pq.w], ps: (ps.x + ps.y + ps.z) / 3 || 1, moved: false, x0: e.clientX, y0: e.clientY, err: 0 };
    try { v.canvas.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    if (v.controls) v.controls.enabled = false;
    place(j.id); v.draw();
  }
  function move(e) {
    const v = V(); if (!v) return;
    const d = st.drag;
    if (!d) {
      if (!st.marks.size || e.buttons) return;
      const j = e.target === v.canvas ? jointAt(e) : null, was = st.hover;
      if ((j && j.id) !== (was && was.id) || (j && j.bone) !== (was && was.bone)) {
        st.hover = j; [was, j].forEach((x) => { if (x) place(x.id); }); v.draw();
        const r = j && S().rig(j.id);
        cursor(v, j ? "grab" : "");
        if (j && r) say("🦴 " + (r.daz.bones[j.bone].label || j.bone) + (j.bone === hipsOf(r.daz.bones).hips ? " - drag: the body moves, the feet stay" : " - drag: IK (Shift: a longer reach)") + " · Ctrl + click: " + (pinsOf(j.id).has(j.bone) ? "unpin" : "pin"));
      }
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 3) return;
    d.moved = true; cursor(v, "grabbing");
    const tgt = planeHit(v.ray(e), d.p0, d.n); if (!tgt) return;
    const r = S().rig(d.id); if (!r) return;
    const F = r.F, pose = JSON.parse(JSON.stringify(d.pose0));
    let hips = null;
    if (d.isHips) {
      // the move in the world -> the hips' own parent frame (where the hip offset lives)
      const dw = sub(tgt, d.p0), loc = mul(F.qrot(F.qconj(d.pinv), dw), 1 / d.ps);
      hips = add(d.hips0, loc).map((x) => Math.round(x * 10000) / 10000);
      r.pose = pose; r.hips = hips; S().apply(r);
    } else {
      const a = reach(Object.assign(r, { pose }), pose, d.bone, tgt, d.long); if (a) d.err = a.err;
      r.pose = pose; S().apply(r);
    }
    for (let round = 0; round < 2; round++) {                       // the pins (and the planted feet) put back, then the dragged one again
      for (const p of d.pins) { reach(r, pose, p.id, p.at, false); r.pose = pose; S().apply(r); }
      if (!d.isHips && d.pins.length) { const a = reach(r, pose, d.bone, tgt, d.long); if (a) d.err = a.err; r.pose = pose; S().apply(r); }
      if (!d.pins.length) break;
    }
    commit(d, pose, hips);
    place(d.id); v.draw();
  }
  function up(e) {
    const v = V(), d = st.drag; if (!d) return;
    st.drag = null; if (v && v.controls) v.controls.enabled = true;
    try { v.canvas.releasePointerCapture(e.pointerId); } catch (x) { /* fine */ }
    e.preventDefault(); e.stopImmediatePropagation(); st.eatClick = true;
    if (v) cursor(v, st.hover ? "grab" : "");
    const r = S().rig(d.id);
    if (d.moved && D()) { try { D().posed(); } catch (x) { /* kept */ } }
    if (d.moved && r) say("🦴 " + (r.daz.bones[d.bone].label || d.bone) + (d.isHips ? " moved - the feet kept their place" : d.err > 0.01 ? " - as far as its limits let it reach (" + Math.round(d.err * 100) + " cm short)" : " placed"));
    place(d.id); if (v) v.draw();
  }
  function click(e) { if (st.eatClick) { st.eatClick = false; e.preventDefault(); e.stopImmediatePropagation(); } }
  function keys(e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || !(e.code === "KeyJ" || /^j$/i.test(e.key || ""))) return;
    if (typing(doc.activeElement)) return;
    const s = S(); if (!s || !s.V || !s.V()) return;                 // the Sketcher is not open
    e.preventDefault(); e.stopImmediatePropagation();
    toggle();
  }
  /* ---- kept in step with the scene: every change to a character moves its markers */
  function wrapScene() {
    const s = S(); if (!s || s._joints) return !!s;
    s._joints = true;
    ["pose", "apply", "place", "put", "remove", "show", "clear", "pieceMove"].forEach((k) => {
      const f = s[k]; if (typeof f !== "function") return;
      s[k] = function () { const out = f.apply(this, arguments); const after = () => { if (st.on.size && !st.drag) { refresh(); const v = V(); if (v) v.draw(); } };
        if (out && typeof out.then === "function") out.then(after, () => {}); else after(); return out; };
    });
    if (s.motion && typeof s.motion.at === "function") { const at = s.motion.at; s.motion.at = function () { const o = at.apply(this, arguments); if (st.on.size) refresh(); return o; }; }
    return true;
  }
  function boot() {
    if (!wrapScene()) { root.setTimeout(boot, 500); return; }
    root.addEventListener("keydown", keys, true);
    root.addEventListener("pointerdown", down, true);                 // window capture: before the 🕺 rings and the orbit
    root.addEventListener("pointermove", move, true);
    root.addEventListener("pointerup", up, true);
    root.addEventListener("click", click, true);
  }
  root.H3DazJoints = Object.assign({ toggle, show, refresh, shown: () => [...st.on], pins: (id) => [...pinsOf(id)], pin: (id, bone, on) => { const P = pinsOf(id); if (on === false) P.delete(bone); else P.add(bone); place(id); },
    marks: (id) => { const mk = st.marks.get(id); return mk ? [...mk.dots.keys()] : []; }, screenOf: (id, bone) => { const mk = st.marks.get(id), v = V(), m = mk && mk.dots.get(bone); if (!m || !v) return null; const sp = v.screen([m.position.x, m.position.y, m.position.z]), rc = v.canvas.getBoundingClientRect(); return [rc.left + sp[0], rc.top + sp[1]]; } }, pure);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
