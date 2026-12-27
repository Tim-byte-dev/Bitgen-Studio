/* bitGen Studio — ext/pushpulldock/ppjoints.js (3.312.0): ⚙ JOINTS AND MOTION BETWEEN 🧩 COMPONENTS IN THE 📏 SKETCHER (window.PPJoints) -
 * FUSION-GAP item 8: "rigid, revolute, slider, cylindrical, ball - limits, drive a joint, animate it; interference check".
 *
 *   A joint ties a MOVING component (a) to another component or the ground (b, null): M.joints = [{id, name, kind, a, b, o (its origin,
 *   metres, the world's), axis (a unit vector), value (° / mm now), value2 (cylindrical: mm), min, max (limits; null = none)}]
 *   (saved with the model - ppgeo, lib/pushPull.js).
 *     🔒 Rigid        a moves only with b
 *     ⟳ Revolute     a turns round the axis through o                    value = degrees
 *     ⇿ Slider       a slides along the axis                              value = mm
 *     ⊚ Cylindrical  both: turns round the axis and slides along it       value = degrees, value2 = mm
 *     ◉ Ball         a turns round o - round the axis (value) and tilts round a level line across it (value2, degrees)
 *   Whatever moves b moves a too (✥ / ⟳ on b's row - and what is joined to a). A grounded a (📌) cannot be driven.
 *   🗂 Outline ▸ ⚙ Joints (once there are components): ＋ = a joint for the component of the picked solid - its kind, then what it is
 *   joined to; the origin and axis = the ◇ picked face's middle and normal (a hole's / a round face's axis), else the component's
 *   middle and blue. Each joint's row: − / ＋ (15° / 10 mm), ✎ a value (limits clamp it), ↔ limits, ▶ animate (min -> max -> back, or a
 *   full turn), 🗑. ⚠ on the heading = the interference check (bodies of different components overlapping, by their faces).
 * Pure (Node: scripts/test-pp331200.js): KINDS, norm, rotAxis, create, remove, followers, moversOf, drive, clampOf, overlaps(M, rel). */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const G = () => root.PPGeo || req("./ppgeo.js"), C = () => root.PPComps || req("./ppcomps.js");
  const KINDS = { rigid: ["🔒", "Rigid"], revolute: ["⟳", "Revolute"], slider: ["⇿", "Slider"], cylindrical: ["⊚", "Cylindrical"], ball: ["◉", "Ball"] };
  const list = (M) => (M && Array.isArray(M.joints) ? M.joints : []);
  const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const num = (x, d) => (x == null || x === "" || !Number.isFinite(+x) ? d : +x);
  /** a joint with sane values */
  function norm(j) {
    const kind = KINDS[j && j.kind] ? j.kind : "revolute", ax = Array.isArray(j.axis) && j.axis.length === 3 && j.axis.some((x) => +x) ? unit(j.axis.map(Number)) : [0, 0, 1];
    return Object.assign({ id: +j.id || 1, name: String(j.name || KINDS[kind][1] + " " + (+j.id || 1)).slice(0, 60), kind, a: +j.a, b: j.b == null || j.b === "" ? null : +j.b,
      o: Array.isArray(j.o) && j.o.length === 3 ? j.o.map((x) => +x || 0) : [0, 0, 0], axis: ax, value: num(j.value, 0), value2: num(j.value2, 0) }, j.min != null && Number.isFinite(+j.min) ? { min: +j.min } : {}, j.max != null && Number.isFinite(+j.max) ? { max: +j.max } : {});
  }
  /** turn vertices deg round the line through o along axis (Rodrigues) */
  function rotAxis(M, vids, o, axis, deg) {
    const k = unit(axis), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    vids.forEach((i) => {
      const v = [M.v[i][0] - o[0], M.v[i][1] - o[1], M.v[i][2] - o[2]], kv = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
      const x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
      M.v[i] = [0, 1, 2].map((q) => Math.round((o[q] + v[q] * c + x[q] * s + k[q] * kv * (1 - c)) * 1e9) / 1e9);
    });
  }
  /** the components that move with one (joined to it as a, and what is joined to those) - not itself */
  function followers(M, compId) {
    const out = [], walk = (id) => list(M).forEach((j) => { if (j.b === id && !out.includes(j.a) && j.a !== compId) { out.push(j.a); walk(j.a); } });
    walk(+compId); return out;
  }
  /** what a joint moves: its component a + what follows a -> vertex ids */
  function moversOf(M, j) {
    const ids = [j.a].concat(followers(M, j.a)), vs = new Set();
    ids.forEach((id) => (C().vertsOf(M, id, true) || []).forEach((v) => vs.add(v)));
    return [...vs];
  }
  /** a value kept in the joint's limits */
  const clampOf = (j, v) => Math.max(j.min != null ? j.min : -Infinity, Math.min(j.max != null ? j.max : Infinity, v));
  /** a new joint -> it | an error in words */
  function create(M, o) {
    const cs = C().clean(M), a = cs.find((c) => c.id === +o.a), b = o.b == null ? null : cs.find((c) => c.id === +o.b);
    if (!a) return "pick a solid of a component first (the moving one)";
    if (o.b != null && !b) return "what it is joined to is not a component";
    if (b && b.id === a.id) return "a component cannot be joined to itself";
    if (C().fixedBy(M, a.id)) return a.name + " is grounded (📌) - the moving side must be free";
    if (b && (followers(M, a.id).includes(b.id) || C().under(M, a.id).includes(b))) return b.name + " already moves with " + a.name + " - that would be a loop";
    if (list(M).some((j) => j.a === a.id)) return a.name + " has a joint already (one joint moves a component)";
    M.joints = list(M);
    const id = M.joints.reduce((m, j) => Math.max(m, j.id), 0) + 1, kind = KINDS[o.kind] ? o.kind : "revolute";
    const j = norm({ id, kind, a: a.id, b: b ? b.id : null, o: o.o, axis: o.axis, name: KINDS[kind][1] + " " + id });
    M.joints.push(j); return j;
  }
  function remove(M, id) { const n = list(M).length; M.joints = list(M).filter((j) => j.id !== +id); if (!M.joints.length) delete M.joints; return list(M).length < n; }
  /** drive a joint to a value (value2 for cylindrical / ball) - a moves by the difference -> {moved, value, value2} */
  function drive(M, id, value, value2) {
    const j = list(M).find((x) => x.id === +id); if (!j) return null;
    if (C().fixedBy(M, j.a)) return { moved: false, why: "grounded" };
    if (j.kind === "rigid") return { moved: false, why: "rigid" };
    const vs = moversOf(M, j), v1 = clampOf(j, num(value, j.value)), v2 = j.kind === "cylindrical" || j.kind === "ball" ? num(value2, j.value2) : 0;
    const d1 = v1 - j.value, d2 = v2 - (j.value2 || 0);
    if (j.kind === "revolute" && d1) rotAxis(M, vs, j.o, j.axis, d1);
    if (j.kind === "slider" && d1) G().move(M, vs, j.axis.map((x) => x * d1 / 1000));
    if (j.kind === "cylindrical") { if (d1) rotAxis(M, vs, j.o, j.axis, d1); if (d2) { G().move(M, vs, j.axis.map((x) => x * d2 / 1000)); j.o = j.o.map((x, q) => x + j.axis[q] * d2 / 1000); } }
    if (j.kind === "ball") {
      // tilt round a level line across the axis (back to upright first, turned, tilted again: the two angles stay independent)
      const side = unit(Math.abs(j.axis[2]) > 0.9 ? [1, 0, 0] : [j.axis[1], -j.axis[0], 0]);
      if (d1 || d2) { if (j.value2) rotAxis(M, vs, j.o, side, -j.value2); if (d1) rotAxis(M, vs, j.o, j.axis, d1); if (v2) rotAxis(M, vs, j.o, side, v2); }
    }
    // 3.560.0: the joints of what is joined to it go along (their place and axis stayed behind: the next turn of a wheel on a turned arm went round thin air)
    { const F = followers(M, j.a), go = (p) => { const m = { v: [p] }; if (j.kind === "slider") return p.map((x, q) => x + j.axis[q] * d1 / 1000); if ((j.kind === "revolute" || j.kind === "cylindrical") && d1) rotAxis(m, [0], j.o, j.axis, d1); return m.v[0]; };
      if ((d1 || d2) && j.kind !== "ball") list(M).forEach((c) => { if (c === j || (c.b !== j.a && !F.includes(c.b))) return; const tip = c.o.map((x, q) => x + c.axis[q]), o = go(c.o), t = go(tip), s = j.kind === "cylindrical" ? j.axis.map((x) => x * d2 / 1000) : [0, 0, 0]; c.o = o.map((x, q) => x + s[q]); c.axis = unit(t.map((x, q) => x - o[q])); }); }
    j.value = v1; if (j.kind === "cylindrical" || j.kind === "ball") j.value2 = v2;
    return { moved: !!(d1 || d2), value: v1, value2: j.value2 };
  }
  /** ⚠ interference: bodies of DIFFERENT components that overlap -> [{a, b (solid names), ca, cb (component names)}]; rel(A, B) = PPInspect.relation */
  function overlaps(M, rel) {
    const cs = C().clean(M), solids = (M.solids || []).map((s) => ({ s, c: cs.find((c) => c.solids.includes(s.id)) })).filter((x) => x.c), out = [];
    const mesh = (so) => { const V = [], T = []; (M.f || []).forEach((F) => { if (F.grp !== so.gid || F.hid) return; const L = F.loops[0]; if (L.length < 3) return; for (let k = 1; k + 1 < L.length; k++) { const b = V.length / 3; [L[0], L[k], L[k + 1]].forEach((i) => V.push(M.v[i][0] * 1000, M.v[i][1] * 1000, M.v[i][2] * 1000)); T.push(b, b + 1, b + 2); } }); return { V: Float64Array.from(V), T: Uint32Array.from(T) }; };
    const box = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.V.length; i += 3) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], m.V[i + q]); hi[q] = Math.max(hi[q], m.V[i + q]); } return [lo, hi]; };
    const ms = solids.map((x) => { const m = mesh(x.s); return Object.assign(x, { m, b: box(m) }); });
    for (let i = 0; i < ms.length; i++) for (let k = i + 1; k < ms.length; k++) {
      const A = ms[i], B = ms[k]; if (A.c.id === B.c.id || !A.m.T.length || !B.m.T.length) continue;
      if ([0, 1, 2].some((q) => A.b[1][q] < B.b[0][q] - 0.01 || B.b[1][q] < A.b[0][q] - 0.01)) continue;
      const r = rel(A.m, B.m); if (r && r.kind === "overlap") out.push({ a: A.s.name, b: B.s.name, ca: A.c.name, cb: B.c.name });
    }
    return out;
  }
  const pure = { KINDS, norm, rotAxis, followers, moversOf, clampOf, create, remove, drive, overlaps };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined") module.exports = pure; return; }

  const P = () => root.H3PushPull, SO = () => root.PPSolid, FR = () => root.H3PushPullFrame;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const ask = (t, v) => (FR() && FR().ask ? FR().ask(t, v) : Promise.resolve(null));
  const redraw = () => { const V = P() && P().state.V; if (V && V.rebuild) V.rebuild(); };
  function step(label, fn) {
    const h = P(); if (!h || !h.state || !h.state.M) return false;
    const before = h.snapshot(), ok = fn(h.state.M); if (ok === false || ok == null) return false;
    h.commit(label, before); if (root.PPOutline && root.PPOutline.paint) root.PPOutline.paint(); return true;
  }
  const unitOf = (j) => (j.kind === "slider" ? " mm" : "°");
  const valText = (j) => (j.kind === "rigid" ? "" : j.kind === "cylindrical" ? j.value + "° · " + j.value2 + " mm" : j.kind === "ball" ? j.value + "° · tilt " + j.value2 + "°" : j.value + unitOf(j));
  /** where the joint sits: the ◇ picked face (its middle, its normal) on a's bodies, else a's middle and blue */
  function placeFor(M, compId) {
    const B = root.PPBrep, pk = B && B.state && (B.state.picks || []).find((x) => x.kind === "face" && x.ref);
    if (pk && SO()) {
      const so = (M.solids || []).find((s) => s.id === pk.sid || s.id === (B.state.sid)) || null;
      if (so && C().solidsOf(M, compId, true).includes(so)) {
        const o = SO().toWorld(so.fr, pk.ref.p), R = so.fr.R, n = pk.ref.n || [0, 0, 1], w = [0, 1, 2].map((i) => n[0] * R[0][i] + n[1] * R[1][i] + n[2] * R[2][i]);
        return { o, axis: unit(w), from: "the picked face" };
      }
    }
    const vs = C().vertsOf(M, compId, true), b = vs.length ? G().bbox(M, vs) : null;
    return { o: b ? b.center : [0, 0, 0], axis: [0, 0, 1], from: "its middle (blue)" };
  }
  function newJoint(at) {
    const h = P(), M = h.state.M, sids = C().picked ? C().picked() : [], comp = sids.length ? C().compOf(M, sids[0]) : null;
    if (!comp) { say("⚙ pick a solid of the component that MOVES (click it) - put it in a 🧩 component first; ◇ Pick ▸ Faces a face for the joint's place and axis"); return; }
    h.menu(at || doc.getElementById("ppFile"), [{ head: "A joint - " + comp.name + " moves" }].concat(Object.keys(KINDS).map((k) => ({ label: KINDS[k][0] + " " + KINDS[k][1], run: () => joinedTo(comp, k, at) }))));
  }
  function joinedTo(comp, kind, at) {
    const h = P(), M = h.state.M, others = C().clean(M).filter((c) => c.id !== comp.id);
    h.menu(at || doc.getElementById("ppFile"), [{ head: KINDS[kind][1] + " - " + comp.name + " joined to…" }, { label: "⏚ The ground (the world)", run: () => make(comp, kind, null) }]
      .concat(others.map((c) => ({ label: "🧩 " + c.name, run: () => make(comp, kind, c.id) }))));
  }
  function make(comp, kind, b) {
    const M = P().state.M, pl = placeFor(M, comp.id); let r = null;
    step("joint", (M2) => { r = create(M2, { kind, a: comp.id, b, o: pl.o, axis: pl.axis }); return typeof r === "string" ? false : r; });
    if (typeof r === "string") { say("⚙ " + r); return null; }
    if (r) say("⚙ " + r.name + " - " + comp.name + " " + (kind === "rigid" ? "moves with what it is joined to" : "turns / slides at " + pl.from + ": − / ＋ / ✎ on its row drive it, ▶ animates it"));
    return r;
  }
  function setVal(id, v, v2, label) {
    let r = null; const ok = step(label || "drive joint", (M) => { r = drive(M, id, v, v2); return r && r.moved; });
    if (!ok && r && r.why === "grounded") say("📌 its component is grounded - free it to drive the joint");
    if (!ok && r && r.why === "rigid") say("🔒 a rigid joint does not move by itself - move what it is joined to");
    return r;
  }
  let anim = null;
  /** ▶ the joint swept min -> max -> back (or a full turn / 100 mm and back) - shown, not kept */
  function animate(id) {
    const h = P(), M = h.state.M, j = list(M).find((x) => x.id === +id); if (!j || j.kind === "rigid") return;
    if (anim) { anim.stop = true; return; }
    if (C().fixedBy(M, j.a)) { say("📌 its component is grounded - free it to animate"); return; }
    const v0 = j.value, lo = j.min != null ? j.min : j.kind === "slider" ? v0 : v0, hi = j.max != null ? j.max : j.kind === "slider" ? v0 + 100 : v0 + 360;
    const T = 2400, t0 = performance.now(); anim = { stop: false }; say("▶ " + j.name + " - ▶ again stops it");
    const frame = (t) => {
      const k = Math.min(1, (t - t0) / T), ph = k < 0.5 ? k * 2 : 2 - k * 2, v = lo + (hi - lo) * ph;
      if (anim.stop || k >= 1) { drive(M, id, v0, j.value2); redraw(); anim = null; say("▶ " + j.name + " back at " + valText(j)); return; }
      drive(M, id, j.kind === "revolute" && j.max == null ? v0 + 360 * k : v, j.value2); redraw(); root.requestAnimationFrame(frame);
    };
    root.requestAnimationFrame(frame);
  }
  function interference() {
    const M = P().state.M, I = root.PPInspect; if (!I || !I.relation) { say("⚠ the check needs ppinspect.js"); return []; }
    const L = overlaps(M, I.relation);
    say(L.length ? "⚠ " + L.length + " overlap" + (L.length > 1 ? "s" : "") + ": " + L.slice(0, 4).map((x) => x.a + " (" + x.ca + ") ↔ " + x.b + " (" + x.cb + ")").join("; ") : "✓ no interference - no two components' bodies overlap");
    return L;
  }
  /** 🗂 Outline rows */
  function rows(M) {
    const cs = C().clean(M), nm = (id) => (id == null ? "the ground" : (cs.find((c) => c.id === id) || {}).name || "?");
    return (root.PPSlide ? root.PPSlide.rows(M) : []).concat(list(M).map((j) => ({ key: "joint:" + j.id, label: j.name + " · " + nm(j.a) + " ⟷ " + nm(j.b) + (j.kind === "rigid" ? "" : " · " + valText(j)), icon: KINDS[j.kind][0], joint: j.id, jkind: j.kind })));
  }
  const tools = (n) => (n.section === "sec:joints" ? '<button data-act="jnew" title="A joint for the component of the picked solid (◇ a picked face = its place and axis)">＋</button><button data-act="jslide" title="🎚 One slider that moves the joints together (landing gear, a gate, a lid)">🎚</button><button data-act="jcheck" title="Interference: do any two components\' bodies overlap?">⚠</button>'
    : n.slide != null ? '<button data-act="sdel" title="Take the slider away (the joints stay)">🗑</button>'
    : n.joint != null ? (n.jkind === "rigid" ? "" : '<button data-act="jdown" title="Back 15° / 10 mm">−</button><button data-act="jup" title="On 15° / 10 mm">＋</button><button data-act="jset" title="Type its value">✎</button><button data-act="jlim" title="Its limits (min, max)">↔</button><button data-act="janim" title="Animate it (▶ again stops)">▶</button>') + '<button data-act="jdel" title="Delete the joint (the parts stay where they are)">🗑</button>' : "");
  function row(n, act, at) {
    const h = P(); if (!h || !h.state || !h.state.M) return false;
    if (n.section === "sec:joints") { if (act === "jnew") { newJoint(at); return true; } if (act === "jcheck") { interference(); return true; } if (act === "jslide" && root.PPSlide) { root.PPSlide.make(); return true; } return false; }
    if (n.slide != null) { if (act === "sdel") { step("delete slider", (M2) => root.PPSlide.remove(M2, n.slide)); root.PPSlide.paint(); return true; } root.PPSlide.open(); return true; }
    if (n.joint == null) return false;
    const M = h.state.M, j = list(M).find((x) => x.id === n.joint); if (!j) return false;
    const stp = j.kind === "slider" ? 10 : 15;
    if (act === "jdown" || act === "jup") { setVal(j.id, j.value + (act === "jup" ? stp : -stp), j.value2); return true; }
    if (act === "jset") { ask(j.name + " - " + (j.kind === "cylindrical" ? "degrees, mm" : j.kind === "ball" ? "turn°, tilt°" : j.kind === "slider" ? "mm" : "degrees"), j.kind === "cylindrical" || j.kind === "ball" ? j.value + ", " + j.value2 : String(j.value)).then((t) => { if (t == null) return; const q = String(t).split(/[,;]/).map((x) => parseFloat(x)); if (!Number.isFinite(q[0])) return; setVal(j.id, q[0], Number.isFinite(q[1]) ? q[1] : j.value2); }); return true; }
    if (act === "jlim") { ask(j.name + " - limits: min, max (" + unitOf(j).trim() + "; empty = none)", (j.min != null ? j.min : "") + ", " + (j.max != null ? j.max : "")).then((t) => { if (t == null) return; const q = String(t).split(/[,;]/).map((x) => x.trim()); step("joint limits", (M2) => { const x = list(M2).find((y) => y.id === j.id); if (!x) return false; if (q[0] === "" || !Number.isFinite(+q[0])) delete x.min; else x.min = +q[0]; if (q[1] == null || q[1] === "" || !Number.isFinite(+q[1])) delete x.max; else x.max = +q[1]; if (x.min != null && x.max != null && x.min > x.max) [x.min, x.max] = [x.max, x.min]; const c = clampOf(x, x.value); if (c !== x.value) drive(M2, x.id, c, x.value2); return true; }); }); return true; }
    if (act === "janim") { animate(j.id); return true; }
    if (act === "jdel") { step("delete joint", (M2) => remove(M2, j.id)); say("🗑 " + j.name + " deleted - the parts stay where they are"); return true; }
    if (!act) { if (C().row) C().row({ comp: j.a }, ""); return true; }
    return false;
  }
  root.PPJoints = Object.assign({}, pure, { rows, tools, row, newJoint, make, setVal, animate, interference, placeFor });
})(typeof window !== "undefined" ? window : globalThis);
