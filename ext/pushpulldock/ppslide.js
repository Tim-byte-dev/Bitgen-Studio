/* bitGen Studio — ext/pushpulldock/ppslide.js (3.560.0): 🎚 ONE SLIDER THAT MOVES SEVERAL ⚙ JOINTS IN ORDER (window.PPSlide / require()).
 *
 * Tim (27 Dec): "is it possible to add a landing gear slider to the aircraft toolbox, to show different positions of the landing gear, from locked to
 * gear up, and a fixed gear checkbox?" - an ✈ Aerospace aircraft has them on its Wheels page (ppaerodock.js); a DRAWN aircraft (the A310) has them here:
 * its legs, struts and doors are 🧩 components on ⚙ joints, and one slider moves them all, each at its own time (the doors open first, then the wheels
 * fold, then the doors close).
 *   M.slides = [{id, name, lo, hi (the words at its two ends), v (0..1, where it stands), fixed, joints: [{j (the joint's id), keys: [[at 0..1, value], …]}]}]
 *   It works for anything: a gate, a robot arm, a box lid. 🗂 Outline ▸ ⚙ Joints ▸ 🎚 makes one of the joints there (each from its lowest to its highest limit).
 * While it is dragged only the drawn meshes are turned (V.pose); letting go moves the model once = one ↶ step.
 * Pure (Node: scripts/test-slide560.js): keyAt, valuesAt, deltas(M, Map joint -> value) -> Map component -> {R, t}, apply, set, clean, ofJoints, remove */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const C = () => root.PPComps || req("./ppcomps.js");
  const list = (M) => (M && Array.isArray(M.slides) ? M.slides : []), joints = (M) => (M && Array.isArray(M.joints) ? M.joints : []), clamp = (x) => Math.max(0, Math.min(1, +x || 0));
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], ID = { R: I3, t: [0, 0, 0] };
  const mv = (R, p) => [0, 1, 2].map((i) => R[i][0] * p[0] + R[i][1] * p[1] + R[i][2] * p[2]), at = (D, p) => mv(D.R, p).map((x, i) => x + D.t[i]);
  const mul = (A, B) => ({ R: [0, 1, 2].map((i) => [0, 1, 2].map((j) => A.R[i][0] * B.R[0][j] + A.R[i][1] * B.R[1][j] + A.R[i][2] * B.R[2][j])), t: at(A, B.t) });
  const turn = (o, k, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [x, y, z] = k, u = 1 - c, R = [[c + x * x * u, x * y * u - z * s, x * z * u + y * s], [y * x * u + z * s, c + y * y * u, y * z * u - x * s], [z * x * u - y * s, z * y * u + x * s, c + z * z * u]], q = mv(R, o); return { R, t: o.map((v, i) => v - q[i]) }; };
  /** the value at v: straight between the keys, held outside of them */
  function keyAt(keys, v) { const K = keys || []; if (!K.length) return 0; if (v <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (v <= K[i][0]) { const a = K[i - 1], b = K[i], w = b[0] - a[0]; return w > 1e-9 ? a[1] + (b[1] - a[1]) * (v - a[0]) / w : b[1]; } return K[K.length - 1][1]; }
  const valuesAt = (s, v) => new Map((s.joints || []).map((q) => [q.j, keyAt(q.keys, clamp(v))]));
  /** how each component moves when these joints go to these values (from where the model stands now) - what is joined to it goes along */
  function deltas(M, want) {
    const J = joints(M), of = new Map(J.map((j) => [j.a, j])), D = new Map(), cs = Array.isArray(M.comps) ? M.comps : [];
    const calc = (id, seen) => {
      if (id == null || seen.has(id)) return ID; if (D.has(id)) return D.get(id); seen.add(id); const j = of.get(id), c = cs.find((x) => x.id === id); let r = ID;
      if (j) { r = calc(j.b, seen); const v = want.has(j.id) ? want.get(j.id) : j.value, d = v - (+j.value || 0); if (Math.abs(d) > 1e-9 && j.kind !== "rigid") r = mul(r, j.kind === "slider" ? { R: I3, t: j.axis.map((x) => x * d / 1000) } : turn(j.o, j.axis, d)); }
      else if (c && c.parent) r = calc(c.parent, seen);
      D.set(id, r); return r;
    };
    cs.forEach((c) => calc(c.id, new Set())); [...D].forEach(([k, d]) => { if (d === ID) D.delete(k); }); return D;
  }
  /** the model moved by them: vertices, the joints' own places, their values */
  function apply(M, D, want) {
    const r9 = (x) => Math.round(x * 1e9) / 1e9, g = new Map(); (M.comps || []).forEach((c) => { if (D.has(c.id)) c.solids.forEach((sid) => { const so = (M.solids || []).find((s) => s.id === sid); if (so) g.set(so.gid, D.get(c.id)); }); });
    const vs = new Map(); (M.f || []).forEach((F) => { const d = g.get(F.grp); if (d) F.loops.forEach((l) => l.forEach((i) => vs.set(i, d))); }); (M.e || []).forEach((E) => { const d = g.get(E.grp); if (d) { vs.set(E.a, d); vs.set(E.b, d); } });
    vs.forEach((d, i) => { M.v[i] = at(d, M.v[i]).map(r9); });
    joints(M).forEach((j) => { const d = j.b != null ? D.get(j.b) : null; if (d) { j.o = at(d, j.o).map(r9); j.axis = mv(d.R, j.axis); } if (want.has(j.id)) j.value = want.get(j.id); });
    return vs.size;
  }
  /** the slider put at v (0..1) -> false when it is fixed or not there */
  function set(M, id, v) { const s = list(M).find((x) => x.id === +id); if (!s || s.fixed) return false; const w = valuesAt(s, v), D = deltas(M, w); apply(M, D, w); s.v = clamp(v); return true; }
  function clean(M) {
    const ids = new Set(joints(M).map((j) => j.id)); if (!list(M).length) { if (M) delete M.slides; return []; }
    M.slides = list(M).filter((s) => s && +s.id).map((s) => Object.assign({ id: +s.id, name: String(s.name || "Slider").slice(0, 60), lo: String(s.lo || "").slice(0, 40), hi: String(s.hi || "").slice(0, 40), v: clamp(s.v), joints: (Array.isArray(s.joints) ? s.joints : []).filter((q) => q && ids.has(+q.j) && Array.isArray(q.keys)).map((q) => ({ j: +q.j, keys: q.keys.filter((k) => Array.isArray(k) && k.length === 2 && k.every((x) => Number.isFinite(+x))).map((k) => [clamp(k[0]), +k[1]]).sort((a, b) => a[0] - b[0]) })).filter((q) => q.keys.length) }, s.fixed ? { fixed: true } : {})).filter((s) => s.joints.length);
    if (!M.slides.length) delete M.slides; return list(M);
  }
  /** a slider of these joints: each from its lowest limit (else where it is) to its highest (else 90° / 100 mm on) */
  function ofJoints(M, ids, name) {
    const J = joints(M).filter((j) => (!ids || ids.includes(j.id)) && j.kind !== "rigid"); if (!J.length) return null;
    const id = list(M).reduce((a, s) => Math.max(a, s.id), 0) + 1, s = { id, name: String(name || "Slider " + id).slice(0, 60), lo: "", hi: "", v: 0, joints: J.map((j) => { const lo = j.min != null ? j.min : j.value, hi = j.max != null ? j.max : lo + (j.kind === "slider" ? 100 : 90); return { j: j.id, keys: [[0, lo], [1, hi]] }; }) };
    M.slides = list(M).concat([s]); const w = valuesAt(s, 0); apply(M, deltas(M, w), w); return s;
  }
  function remove(M, id) { const n = list(M).length; M.slides = list(M).filter((s) => s.id !== +id); if (!M.slides.length) delete M.slides; return list(M).length < n; }
  const word = (s, v) => { const x = v == null ? s.v : v; return x < 0.0005 ? s.lo || "0 %" : x > 0.9995 ? s.hi || "100 %" : Math.round(x * 100) + " %"; };
  /** 3.602.0: is it an aircraft's landing gear? (a bicycle's front wheel, a gear lever or a gearbox is not: those say start / end) */
  const isGear = (n) => /landing.?gear|undercarriage|^(\S+ )?gears?$|(nose|main) ?wheels?\b|wheels? (up|down|in|out|away)\b/i.test(String(n || ""));
  const pure = { isGear, list, keyAt, valuesAt, deltas, apply, set, clean, ofJoints, remove, word, turn, mul, at };

  const doc = root.document;
  if (typeof module !== "undefined" && module.exports && !(doc && doc.getElementById)) { module.exports = pure; return; }
  const P = () => root.H3PushPull, say = (t) => { try { P().msg(t); } catch (e) { /* fine */ } }, el = (t, c, x) => { const e = doc.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const test = (k, v) => { try { if (root.H3TestEvent) root.H3TestEvent(k, v); } catch (e) { /* fine */ } };
  let play = null;
  /** shown at v without touching the model (null = as the model is) */
  function show(id, v) {
    const st = P().state, M = st.M, s = list(M).find((x) => x.id === +id); if (!st.V || !st.V.pose) return; if (!s || v == null) { st.V.pose(null); return; }
    const D = deltas(M, valuesAt(s, v)), m = new Map(); (M.comps || []).forEach((c) => { const d = D.get(c.id); if (d) c.solids.forEach((sid) => { const so = (M.solids || []).find((q) => q.id === sid); if (so) m.set(so.gid, d); }); }); st.V.pose(m);
  }
  function put(id, v) {
    const h = P(), s = list(h.state.M).find((x) => x.id === +id); if (!s) return; if (s.fixed || Math.abs(s.v - v) < 1e-6) { h.state.V.pose(null); paint(); return; }
    const before = h.snapshot(); set(h.state.M, id, v); h.state.V.pose(null); h.commit("slide " + s.name, before); say("🎚 " + s.name + ": " + word(s)); test("pp_slide", String(Math.round(v * 100))); paint(); if (root.PPOutline && root.PPOutline.paint) root.PPOutline.paint();
  }
  function run(id, to) {
    const s = list(P().state.M).find((x) => x.id === +id); if (!s || s.fixed) return; if (play) { play.stop = true; return; } const a = s.v, T = 700 + 5300 * Math.abs(to - a), t0 = performance.now(); play = { stop: false }; const me = play;
    const step = (t) => { const k = Math.min(1, (t - t0) / T), v = a + (to - a) * k; if (me.stop || k >= 1) { play = null; put(id, v); return; } show(id, v); live(id, v); root.requestAnimationFrame(step); }; root.requestAnimationFrame(step);
  }
  const live = (id, v) => { const s = list(P().state.M).find((x) => x.id === +id); if (s) doc.querySelectorAll('[data-slide="' + id + '"]').forEach((b) => { const r = b.querySelector("input[type=range]"); if (r && doc.activeElement !== r) r.value = Math.round(v * 1000) / 10; b.querySelector(".sw").textContent = word(s, v); }); };
  function css() { if (doc.getElementById("ppSlideCss")) return; const s = el("style"); s.id = "ppSlideCss"; s.textContent = ".ppslide{display:grid;grid-template-columns:1fr auto;gap:3px 8px;align-items:center;margin:4px 0 8px;font-size:11px}.ppslide .sn{color:var(--tiger,#f59e2c);font-weight:600}.ppslide .sw{text-align:right;font-variant-numeric:tabular-nums}.ppslide input[type=range]{grid-column:1/3;width:100%;accent-color:var(--tiger,#f59e2c)}.ppslide .se{grid-column:1/3;display:flex;justify-content:space-between;opacity:.75;margin-top:-3px}.ppslide .sb{grid-column:1/3;display:flex;gap:5px;align-items:center}.ppslide .sb label{display:flex;gap:4px;align-items:center;margin-left:auto}.ppslide button{font-size:11px;padding:2px 7px}#ppSlideBox{position:absolute;right:52px;bottom:64px;z-index:7;width:270px;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:4px 9px 2px;box-shadow:0 6px 20px #0008;max-height:calc(100% - 76px);overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box}#ppSlideBox .ppslide:first-child .sw{padding-right:20px}#ppSlideBox>.x{position:absolute;right:3px;top:2px;padding:0 6px;font-size:11px}"; doc.head.appendChild(s); }
  /** its row: the words, the slider, ▶ to either end, ☐ fixed */
  function ui(s) {
    css(); const gear = isGear(s.name), b = el("div", "ppslide"); b.dataset.slide = s.id; const r = el("input"); r.type = "range"; r.min = 0; r.max = 100; r.step = 0.5; r.value = s.v * 100; r.disabled = !!s.fixed; r.title = s.name + ": drag it"; r.setAttribute("aria-label", s.name);
    r.oninput = () => { const v = r.value / 100; show(s.id, v); live(s.id, v); }; r.onchange = () => { r.blur(); put(s.id, r.value / 100); };
    const e = el("div", "se"); e.append(el("span", "", s.lo || "0"), el("span", "", s.hi || "100 %")); const q = el("div", "sb"), go = (t, to, title) => { const x = el("button", "ghost", t); x.type = "button"; x.title = title; x.disabled = !!s.fixed; x.onclick = () => run(s.id, to); return x; };
    q.append(go(gear ? "▶ Gear down" : "◀ To the start", 0, "Watch it go; again = stop there"), go(gear ? "▶ Gear up" : "▶ To the end", 1, "Watch it go; again = stop there")); const l = el("label"), c = el("input"); c.type = "checkbox"; c.checked = !!s.fixed; c.onchange = () => fix(s.id, c.checked); l.title = gear ? "The legs stay down, as on many light aircraft" : "It stays at its start"; l.append(c, doc.createTextNode(gear ? "Fixed gear" : "Fixed")); q.append(l);
    b.append(el("span", "sn", "🎚 " + s.name), el("span", "sw", word(s)), r, e, q); return b;
  }
  function fix(id, on) { const h = P(), before = h.snapshot(), s = list(h.state.M).find((x) => x.id === +id); if (!s) return; if (on) { set(h.state.M, id, 0); s.fixed = true; } else delete s.fixed; h.commit("slider fixed", before); say(on ? "🎚 " + s.name + " is fixed: it stays " + (s.lo || "at its start").toLowerCase() : "🎚 " + s.name + " can move again"); test("pp_slidefixed", on ? "1" : "0"); paint(); }
  const box = () => doc.getElementById("ppSlideBox");
  function open() { css(); if (!box()) { const v = doc.getElementById("ppView"); if (!v) return; const b = el("div"); b.id = "ppSlideBox"; ["pointerdown", "wheel", "dblclick"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation())); v.appendChild(b); } paint(); }
  function close() { const b = box(); if (b) b.remove(); }
  /** every place a slider is shown drawn again */
  function paint() {
    const M = P() && P().state.M, L = list(M), b = box(); if (b) { if (!L.length) close(); else { b.textContent = ""; L.forEach((s) => b.append(ui(s))); const x = el("button", "ghost x", "✕"); x.type = "button"; x.title = "Close"; x.onclick = close; b.append(x); } }
    doc.querySelectorAll("[data-slides]").forEach((d) => { d.textContent = ""; L.forEach((s) => d.append(ui(s))); });
  }
  async function make() {
    const h = P(), M = h.state.M; if (!joints(M).some((j) => j.kind !== "rigid")) { say("🎚 make a ⚙ joint first (＋): the slider moves the joints"); return; }
    const nm = root.H3PushPullFrame && root.H3PushPullFrame.ask ? await root.H3PushPullFrame.ask("🎚 A slider that moves the joints - its name", "Landing gear") : "Slider"; if (!nm) return;
    const before = h.snapshot(), s = ofJoints(h.state.M, null, nm); if (isGear(nm)) { s.lo = "Down and locked"; s.hi = "Up and locked"; } h.commit("slider", before); say("🎚 " + s.name + " moves " + s.joints.length + " joint" + (s.joints.length > 1 ? "s" : "") + ", each from its lowest to its highest limit (↔ on the joint)"); open();
  }
  const rows = (M) => list(M).map((s) => ({ key: "slide:" + s.id, label: s.name + " · " + word(s) + (s.fixed ? " · fixed" : ""), icon: "🎚", joint: "slide" + s.id, slide: s.id, jkind: "slide" }));
  root.PPSlide = Object.assign({}, pure, { ui, open, close, paint, run, put, show, fix, make, rows });
})(typeof window !== "undefined" ? window : globalThis);
