/* bitGen Studio — ext/pushpulldock/ppcomps.js (3.309.0): 🧩 COMPONENTS IN THE 📏 SKETCHER (window.PPComps) - FUSION-GAP item 7, first
 * part: "a browser tree (components, bodies, sketches, planes), solids as components, ground one, move / rotate them".
 *
 *   A component = a named set of 🧊 solids (its bodies) that moves as one: M.comps = [{id, name, solids: [solid ids], ground, hidden}]
 *   (saved with the model - ppgeo toJson / fromJson, lib/pushPull.js). A solid is in one component at most.
 *   🗂 Outline ▸ 🧩 Components: ＋ = a component of the picked solids (Ctrl+click several; a ⤒ STEP file's parts brought in ▦ each
 *   are picked together); each component's row - a click picks all its bodies, 👁 hides / shows them, 📌 grounds it (it stays put:
 *   the Sketcher's ✥ Move / ⟳ Rotate / ⤡ Scale refuse its bodies, in words), ✥ moves it by x, y, z, ⟳ turns it round its middle
 *   (blue - up), 🗑 = no longer a component (the solids stay); its bodies (each solid) and their ▱ planes under it - a click picks
 *   one, double-click renames. Every change is one undo step.
 * Pure (Node: scripts/test-pp330900.js): clean(M), compOf(M, sid), make(M, sids, name), dissolve(M, id), rename(M, id, name),
 *   setGround(M, id, on), solidsOf(M, id), vertsOf(M, id), hidden(M, id), setHidden(M, id, on), blocked(M, sel), moveBy(M, id, t),
 *   turnBy(M, id, deg), rows(M, shapes). */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const G = () => root.PPGeo || req("./ppgeo.js"), IN = () => root.PPInst || null;
  const list = (M) => (M && Array.isArray(M.comps) ? M.comps : []);
  const solidsAll = (M) => (M && Array.isArray(M.solids) ? M.solids : []);
  const nameOk = (s, d) => String(s == null ? "" : s).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 60) || d;
  /** the components with solids that are still there (gone ones dropped; a component with no solid and no component in it goes);
      3.311.0: parent = the component it is in (gone / a loop = top level) */
  function clean(M) {
    if (!M) return [];
    const ids = new Set(solidsAll(M).map((s) => s.id)), seen = new Set();
    let L = list(M).filter((c) => c && Number.isFinite(+c.id)).map((c) => {
      const solids = (Array.isArray(c.solids) ? c.solids : []).map(Number).filter((s) => ids.has(s) && !seen.has(s) && seen.add(s));
      return Object.assign({ id: +c.id, name: nameOk(c.name, "Component " + c.id), solids }, c.ground ? { ground: true } : {}, c.hidden ? { hidden: true } : {}, +c.parent ? { parent: +c.parent } : {}, +c.link ? { link: +c.link } : {});
    });
    const has = (id) => L.some((c) => c.id === id);
    L.forEach((c) => { if (c.parent && (!has(c.parent) || c.parent === c.id)) delete c.parent; });
    L.forEach((c) => { const seen2 = new Set([c.id]); let q = c; while (q && q.parent) { if (seen2.has(q.parent)) { delete c.parent; break; } seen2.add(q.parent); q = L.find((x) => x.id === q.parent); } });
    // a component with nothing left in it (no solid, no component under it) goes - its children move up
    for (let k = 0; k < 8; k++) {
      const dead = L.filter((c) => !c.solids.length && !L.some((x) => x.parent === c.id)); if (!dead.length) break;
      dead.forEach((d) => L.forEach((x) => { if (x.parent === d.id) { if (d.parent) x.parent = d.parent; else delete x.parent; } }));
      L = L.filter((c) => !dead.includes(c));
    }
    M.comps = L; if (!M.comps.length) delete M.comps; if (IN() && M.inst) IN().clean(M);
    return list(M);
  }
  const compOf = (M, sid) => list(M).find((c) => c.solids.includes(+sid)) || null;
  const byId = (M, id) => list(M).find((c) => c.id === +id) || null;
  /** 3.311.0: the components inside one (all levels) */
  function under(M, id) { const out = [], walk = (p) => list(M).forEach((c) => { if (c.parent === p && !out.includes(c)) { out.push(c); walk(c.id); } }); walk(+id); return out; }
  /** 3.311.0: it and the components it is in, inner first */
  function chain(M, id) { const out = []; let c = byId(M, id); while (c && !out.includes(c)) { out.push(c); c = c.parent ? byId(M, c.parent) : null; } return out; }
  /** 3.311.0: held in place - it, one it is in, or one inside it is grounded -> that component | null */
  const fixedBy = (M, id) => chain(M, id).concat(under(M, id)).find((c) => c.ground) || null;
  /** a component of these solids (taken out of any other) -> it | null (no solids); parent = the component it goes in */
  function make(M, sids, name, parent) {
    const ids = new Set(solidsAll(M).map((s) => s.id)), S = [...new Set((sids || []).map(Number))].filter((s) => ids.has(s)); if (!S.length) return null;
    M.comps = list(M); M.comps.forEach((c) => { c.solids = c.solids.filter((s) => !S.includes(s)); });
    const id = M.comps.reduce((a, c) => Math.max(a, c.id), 0) + 1, c = Object.assign({ id, name: nameOk(name, "Component " + id), solids: S }, byId(M, parent) ? { parent: +parent } : {});
    M.comps.push(c); clean(M); return byId(M, id);
  }
  /** no longer a component: its solids stay, the components in it move up a level */
  function dissolve(M, id) { const d = byId(M, id); if (!d) return false; list(M).forEach((c) => { if (c.parent === d.id) { if (d.parent) c.parent = d.parent; else delete c.parent; } }); M.comps = list(M).filter((c) => c !== d); clean(M); return true; }
  function rename(M, id, name) { const c = byId(M, id), t = nameOk(name, ""); if (!c || !t) return false; c.name = t; return true; }
  function setGround(M, id, on) { const c = byId(M, id); if (!c) return false; if (on) c.ground = true; else delete c.ground; return true; }
  /** 3.311.0: put a component in another (null = top level) - never in itself or one inside it */
  function setParent(M, id, parent) {
    const c = byId(M, id); if (!c) return false;
    if (parent == null) { delete c.parent; return true; }
    const p = byId(M, parent); if (!p || p.id === c.id || under(M, c.id).includes(p)) return false;
    c.parent = p.id; return true;
  }
  /** its bodies - with deep, also those of the components inside it */
  const solidsOf = (M, id, deep) => { const ids = new Set([+id].concat(deep ? under(M, id).map((c) => c.id) : [])), sids = new Set(list(M).filter((c) => ids.has(c.id)).flatMap((c) => c.solids)); return solidsAll(M).filter((s) => sids.has(s.id)); };
  const gidsOf = (M, id, deep) => new Set(solidsOf(M, id, deep !== false).map((s) => s.gid));
  /** the vertices of its bodies' (and the components' inside it) faces and lines */
  function vertsOf(M, id) {
    const g = gidsOf(M, id), vs = new Set();
    (M.f || []).forEach((F) => { if (g.has(F.grp)) F.loops.forEach((l) => l.forEach((i) => vs.add(i))); });
    (M.e || []).forEach((E) => { if (g.has(E.grp)) { vs.add(E.a); vs.add(E.b); } });
    return [...vs];
  }
  /** hidden = every body's group hidden (the components inside it too) */
  function hidden(M, id) { const g = gidsOf(M, id); if (!g.size) return false; return (M.g || []).filter((x) => g.has(x.id)).every((x) => x.hidden); }
  function setHidden(M, id, on) {
    const c = byId(M, id), g = gidsOf(M, id); if (!c || !g.size) return false;
    (M.g || []).forEach((x) => { if (!g.has(x.id)) return; if (on) x.hidden = true; else delete x.hidden; });
    [c].concat(under(M, id)).forEach((x) => { if (on) x.hidden = true; else delete x.hidden; }); return true;
  }
  /** a selection that takes in a body held in place (its component, or one it is in, is grounded) -> that component | null */
  function blocked(M, sel) {
    if (!M || !sel) return null;
    const grps = new Set(); (sel.f || []).forEach((id) => { const F = (M.f || []).find((x) => x.id === id); if (F && F.grp) grps.add(F.grp); });
    (sel.e || []).forEach((id) => { const E = (M.e || []).find((x) => x.id === id); if (E && E.grp) grps.add(E.grp); });
    for (const s of solidsAll(M)) { if (!grps.has(s.gid)) continue; const c = compOf(M, s.id), g = c ? chain(M, c.id).find((x) => x.ground) : null; if (g) return g; }
    return null;
  }
  /** 3.312.0: its vertices + those of the components ⚙ joined to it (ppjoints.js - they move with it) */
  function carried(M, id) { const J = root.PPJoints, vs = new Set(vertsOf(M, id)); if (J && J.followers) J.followers(M, +id).forEach((f) => vertsOf(M, f).forEach((v) => vs.add(v))); return [...vs]; }
  /** ✥ the whole component (and those inside it, and those joined to it) moved by t (metres) -> false when held in place / empty */
  function moveBy(M, id, t) { const c = byId(M, id); if (!c || fixedBy(M, id)) return false; const vs = carried(M, id); if (!vs.length) return false; G().move(M, vs, t.map((x) => +x || 0)); if (IN()) IN().carry(M, [+id].concat(under(M, id).map((c) => c.id)), { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: t.map((x) => +x || 0) }); (root.PPJoints && M.joints ? M.joints : []).forEach((j) => { if (j.a === +id || (root.PPJoints.followers(M, +id) || []).includes(j.a)) j.o = j.o.map((x, q) => x + (+t[q] || 0)); }); return true; }
  /** ⟳ turned deg round the blue (up) axis through its middle */
  function turnBy(M, id, deg, k) { const c = byId(M, id); if (!c || fixedBy(M, id)) return false; const vs = vertsOf(M, id); if (!vs.length) return false; const b = G().bbox(M, vs), all = carried(M, id); G().rotate(M, all, b.center, k == null ? 2 : k, +deg || 0);
    if (IN()) { const ax = k == null ? 2 : k, i = (ax + 1) % 3, j = (ax + 2) % 3, a = (+deg || 0) * Math.PI / 180, R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; R[i][i] = R[j][j] = Math.cos(a); R[i][j] = -Math.sin(a); R[j][i] = Math.sin(a); IN().carry(M, [+id].concat(under(M, id).map((q) => q.id)), { R, t: b.center.map((x, n) => x - (R[n][0] * b.center[0] + R[n][1] * b.center[1] + R[n][2] * b.center[2])) }); }
    // 3.312.0: the joints on what turned turn with it (their origin round the same middle, their axis)
    const J = root.PPJoints, moved = J ? [+id].concat(J.followers(M, +id)) : [], r = (+deg || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), c0 = b.center;
    (J && M.joints ? M.joints : []).forEach((j) => { if (!moved.includes(j.a)) return; const x = j.o[0] - c0[0], y = j.o[1] - c0[1]; j.o = [c0[0] + x * cs - y * sn, c0[1] + x * sn + y * cs, j.o[2]]; j.axis = [j.axis[0] * cs - j.axis[1] * sn, j.axis[0] * sn + j.axis[1] * cs, j.axis[2]]; });
    return true; }
  /* ---- 3.311.0: LINKED COPIES - a copy's solids keep `link` (the solid they copy); the copies and the original change together: the
     one whose steps differ from the last shared ones (linkSig) is copied to the others (its steps, profiles and parameters - not its
     place or colour) */
  const sigOf = (so) => JSON.stringify([so.body, so.sk || {}]);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  /** a linked copy of a component (its solids copied, moved by off metres along X / Y / Z) -> {comp, solids} (meshes not built) */
  function linkCopy(M, id, off) {
    const c = byId(M, id); if (!c) return null;
    const src = solidsOf(M, id, false); if (!src.length) return null;
    let n = Math.max(+M.n || 1, ...solidsAll(M).map((s) => Math.max(s.id, s.gid)), ...(M.g || []).map((g) => g.id)) + 1;
    const d = (off || [0, 0, 0]).map((x) => +x || 0), made = src.map((so) => {
      const base = so.link ? (solidsAll(M).find((x) => x.id === so.link) || so) : so;   // a copy of a copy links to the original
      const cp = clone(so); cp.id = n++; cp.gid = n++; cp.link = base.id; cp.linkSig = sigOf(so); delete cp.an;
      cp.fr.o = [cp.fr.o[0] + d[0], cp.fr.o[1] + d[1], cp.fr.o[2] + d[2]]; cp.name = so.name + " (linked)";
      if (!base.link) base.linkSig = sigOf(base);
      return cp;
    });
    M.n = n; M.solids = solidsAll(M).concat(made);
    const comp = make(M, made.map((x) => x.id), c.name + " (linked)", c.parent); if (comp) comp.link = c.id;
    return { comp, solids: made };
  }
  /** the linked solids to bring in step: [{so, from}] - the copies (and the original) take the steps of the one that changed; their
      linkSig set to it. Copies whose original is gone stay as they are (no longer linked). */
  function syncPlan(M) {
    const groups = new Map();
    solidsAll(M).forEach((so) => { if (!so.link) return; const o = solidsAll(M).find((x) => x.id === so.link); if (!o) { delete so.link; delete so.linkSig; return; } if (!groups.has(o.id)) groups.set(o.id, [o]); groups.get(o.id).push(so); });
    const out = [];
    for (const members of groups.values()) {
      const base = members.find((m) => m.linkSig) ? members.find((m) => m.linkSig).linkSig : sigOf(members[0]);
      const changed = members.find((m) => sigOf(m) !== base); if (!changed) continue;
      const sg = sigOf(changed);
      members.forEach((m) => { if (m !== changed && sigOf(m) !== sg) { m.body = clone(changed.body); m.sk = clone(changed.sk || {}); out.push({ so: m, from: changed }); } m.linkSig = sg; });
    }
    return out;
  }
  /** 🗂 Outline rows: the top-level components, each with the components inside it, its bodies and their ▱ planes / ✏ surface sketches */
  function rows(M, shapes, planes) {
    clean(M);
    const node = (c) => {
      const g = gidsOf(M, c.id, false), own = new Set(c.solids), kids = list(M).filter((x) => x.parent === c.id).map(node)
        .concat((shapes || []).filter((sh) => sh.kind === "group" && g.has(sh.grp)))
        .concat((planes || []).filter((pl) => pl.splane && own.has(pl.splane.sid)).map((pl) => Object.assign({}, pl, { key: "c" + c.id + ":" + pl.key })))
        .concat(solidsAll(M).filter((s) => own.has(s.id)).flatMap((s) => (s.body.features || []).filter((f) => f.type === "surfsketch").map((f) => ({ key: "csk:" + s.id + "/" + f.id, label: (f.name || "Surface sketch") + " · " + s.name, icon: "✏", csk: { sid: s.id, fid: f.id } }))));
      return { key: "comp:" + c.id, label: c.name, icon: c.ground ? "📌" : c.link ? "🔗" : "🧩", comp: c.id, ground: !!c.ground, hidden: hidden(M, c.id), children: kids.concat(IN() ? IN().rows(M, c.id) : []) };   // 3.560.0: + ⧉ its instances
    };
    return list(M).filter((c) => !c.parent).map(node);
  }
  const pure = { clean, compOf, byId, under, chain, fixedBy, make, dissolve, rename, setGround, setParent, solidsOf, vertsOf, hidden, setHidden, blocked, moveBy, turnBy, linkCopy, syncPlan, sigOf, rows };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined") module.exports = pure; return; }

  const P = () => root.H3PushPull, SO = () => root.PPSolid, FR = () => root.H3PushPullFrame;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  /** the change in one undo step (the model changed in place, then committed) */
  function step(label, fn) {
    const h = P(); if (!h || !h.state || !h.state.M) return false;
    const before = h.snapshot(), ok = fn(h.state.M); if (ok === false) return false;
    h.commit(label, before); if (h.state.V && h.state.V.rebuild) { try { h.state.V.rebuild(); } catch (e) { /* the commit drew it */ } }
    if (root.PPOutline && root.PPOutline.paint) root.PPOutline.paint();
    return true;
  }
  /** the picked solids (their faces picked) */
  function picked() {
    const h = P(), st = h && h.state; if (!st || !SO()) return [];
    const ids = []; (st.sel && st.sel.f || []).forEach((id) => { const F = G().face(st.M, id), so = F && F.grp ? SO().solidByGroup(st.M, F.grp) : null; if (so && !ids.includes(so.id)) ids.push(so.id); });
    return ids;
  }
  function pickComp(id) { const h = P(), M = h.state.M, g = gidsOf(M, id); if (h.state.T && h.state.T.name && h.state.T.name() !== "select") h.state.T.use("select"); h.setSel({ f: M.f.filter((F) => g.has(F.grp)).map((F) => F.id), e: [] }); }
  const ask = (t, v) => (FR() && FR().ask ? FR().ask(t, v) : Promise.resolve(null));
  /** ＋ a component of the picked solids (parent = inside that one) */
  function newComp(parent) {
    const ids = picked(); if (!ids.length) { say("🧩 pick the solids first (click one, Ctrl+click more) - then ＋ makes them a component"); return Promise.resolve(null); }
    const n = list(P().state.M).reduce((a, c) => Math.max(a, c.id), 0) + 1, pc = parent != null ? byId(P().state.M, parent) : null;
    return ask("A component of the " + ids.length + " picked solid" + (ids.length > 1 ? "s" : "") + (pc ? " inside " + pc.name : "") + " - its name", "Component " + n).then((nm) => {
      if (!nm) return null; let made = null;
      step("component", (M) => { made = make(M, ids, nm, parent); return !!made; });
      if (made) say("🧩 " + made.name + " - " + made.solids.length + " bod" + (made.solids.length > 1 ? "ies" : "y") + (pc ? ", inside " + pc.name : "") + "; ✥ / ⟳ in the 🗂 Outline move it as one, 📌 grounds it");
      return made;
    });
  }
  const heldSay = (c, id) => { const f = fixedBy(P().state.M, id); say("📌 " + c.name + (f && f.id !== c.id ? " is held by the grounded " + f.name : " is grounded") + " - it stays put (📌 frees it)"); };
  function moveComp(id) {
    const c = byId(P().state.M, id); if (!c) return; if (fixedBy(P().state.M, id)) { heldSay(c, id); return; }
    ask("✥ Move " + c.name + " by x, y, z (or one distance along red)", "0, 0, 0").then((t) => {
      if (!t) return; const v = G().parseVcb(String(t).replace(/\s+/g, "")); if (!v || !v.vals.length) { say("✥ type x, y, z - e.g. 100mm, 0, 50mm"); return; }
      const d = [v.vals[0] || 0, v.vals[1] || 0, v.vals[2] || 0];
      if (step("move component", (M) => moveBy(M, id, d))) say("✥ " + c.name + " moved " + d.map((x) => G().fmtLen(x)).join(", "));
    });
  }
  function turnComp(id) {
    const c = byId(P().state.M, id); if (!c) return; if (fixedBy(P().state.M, id)) { heldSay(c, id); return; }
    ask("⟳ Turn " + c.name + " round its middle (degrees, round blue - up; 30x = round red, 30y = round green)", "90").then((t) => {
      const a = parseFloat(t), ax = /([xyz])\s*$/i.exec(String(t || "")), k = ax ? "xyz".indexOf(ax[1].toLowerCase()) : 2; if (!Number.isFinite(a) || !a) return;
      if (step("turn component", (M) => turnBy(M, id, a, k))) say("⟳ " + c.name + " turned " + a + "°");
    });
  }
  /** ⊂ put it inside another component (or back at the top) */
  function parentMenu(id, at) {
    const h = P(), M = h.state.M, c = byId(M, id); if (!c) return;
    const can = list(M).filter((x) => x.id !== c.id && !under(M, c.id).includes(x));
    h.menu(at || doc.getElementById("ppFile"), [{ head: "Put " + c.name + " inside…" }].concat(can.map((x) => ({ label: (c.parent === x.id ? "✓ " : "🧩 ") + x.name, run: () => { step("component inside another", (M2) => setParent(M2, id, x.id)); say("🧩 " + c.name + " is inside " + x.name + " - it moves with it"); } })))
      .concat(c.parent ? [{ label: "⊖ Out to the top", run: () => step("component to the top", (M2) => setParent(M2, id, null)) }] : []));
  }
  /** 🔗 a linked copy beside it (its width + 10 cm along red) - built, one undo step */
  async function linkComp(id) {
    const h = P(), st = h.state, c = byId(st.M, id); if (!c || !SO()) return null;
    const vs = vertsOf(st.M, id), b = vs.length ? G().bbox(st.M, vs) : null, w = b ? b.max[0] - b.min[0] : 0.5;
    const before = h.snapshot(), M = st.M, r = linkCopy(M, id, [w + 0.1, 0, 0]); if (!r || !r.comp) { say("🧩 nothing to copy"); return null; }
    r.solids.forEach((so) => { const g = { id: so.gid, name: so.name }; (M.g = M.g || []).push(g); Object.assign(g, { soft: true, crease: 25, solid: so.id }); });
    try {
      for (const so of r.solids) { const m = await SO().buildMesh(so); SO().placeMesh(M, so, m.mesh); }
    } catch (e) {                                                         // not made: the copies taken out again
      const ids = new Set(r.solids.map((x) => x.id)), gs = new Set(r.solids.map((x) => x.gid));
      M.solids = solidsAll(M).filter((x) => !ids.has(x.id)); M.g = (M.g || []).filter((x) => !gs.has(x.id)); M.f = M.f.filter((F) => !gs.has(F.grp)); clean(M);
      say("🧩 the linked copy was not made - " + (e.message || e)); return null;
    }
    h.commit("linked copy", before);
    if (root.PPOutline && root.PPOutline.paint) root.PPOutline.paint();
    say("🔗 " + r.comp.name + " - a linked copy: change a step on either (a fillet, a size …) and the other follows; ✥ / ⟳ / colour stay its own");
    return r.comp;
  }
  /* the copies and their original kept in step: after every change, the one that changed is copied to the others and they are built
     again - the same undo step (the history keeps the state before the change) */
  let syncing = false;
  function syncLinks() {
    const h = P(); if (syncing || !h || !h.state || !h.state.M || !SO() || !SO().buildMesh) return Promise.resolve(0);
    const M = h.state.M, plan = syncPlan(M); if (!plan.length) return Promise.resolve(0);
    syncing = true;
    return plan.reduce((pr, q) => pr.then(() => SO().buildMesh(q.so).then((r) => SO().placeMesh(M, q.so, r.mesh)).catch((e) => say("🔗 " + q.so.name + " could not follow - " + (e.message || e)))), Promise.resolve())
      .then(() => { h.commit("linked copies", null); say("🔗 " + plan.length + " linked " + (plan.length > 1 ? "copies follow" : "copy follows") + " " + plan[0].from.name); return plan.length; })
      .finally(() => { syncing = false; });
  }
  function hookCommit() {
    const h = P(); if (!h || h.__compsHooked || typeof h.commit !== "function") return false;
    const c0 = h.commit; h.commit = function () { const r = c0.apply(this, arguments); if (!syncing) setTimeout(syncLinks, 0); return r; }; h.__compsHooked = true; return true;
  }
  if (!hookCommit()) { const t = setInterval(() => { if (hookCommit()) clearInterval(t); }, 500); setTimeout(() => clearInterval(t), 60000); }
  /** 🗂 Outline: a 🧩 row's (or the section's) click -> true when handled */
  function row(n, act, at) {
    const h = P(); if (!h || !h.state || !h.state.M) return false;
    if (n.section === "sec:comps" && act === "newcomp") { newComp(); return true; }
    if (n.csk) { if (SO()) SO().edit(n.csk.sid, n.csk.fid); return true; }   // 3.311.0: a ✏ surface sketch = its step opened
    if (n.inst != null) return IN().row(n, act);                        // 3.560.0: ⧉ an instance's row
    if (n.comp == null) return false;
    const id = n.comp, M = h.state.M;
    if (act === "eye") { step("component shown / hidden", (M2) => setHidden(M2, id, !hidden(M2, id))); return true; }
    if (act === "ground") { const on = !(byId(M, id) || {}).ground; step(on ? "component grounded" : "component freed", (M2) => setGround(M2, id, on)); say(on ? "📌 grounded - it stays put; ✥ / ⟳ / ⤡ refuse its bodies" : "📌 free again - it can be moved"); return true; }
    if (act === "cmove") { moveComp(id); return true; }
    if (act === "cturn") { turnComp(id); return true; }
    if (act === "cin") { parentMenu(id, at); return true; }
    if (act === "csub") { newComp(id); return true; }
    if (act === "clink") { linkComp(id); return true; }
    if (act === "cinst") { IN().add(id); return true; }
    if (act === "cdel") { const nm = (byId(M, id) || {}).name; step("no longer a component", (M2) => dissolve(M2, id)); say("🧩 " + nm + " is no longer a component - its solids stay"); return true; }
    if (!act) { pickComp(id); say("🧩 " + (byId(M, id) || {}).name + " picked - ✥ Move (M: click a point, click where it goes) moves it in the view"); return true; }
    return false;
  }
  /** the row's buttons (ppoutline paints them) */
  const tools = (n) => (n.section === "sec:comps" ? '<button data-act="newcomp" title="A component of the picked solids (Ctrl+click several)">＋</button>'
    : n.inst != null ? IN().tools() : n.comp != null ? `<button data-act="ground" title="${n.ground ? "Grounded - it stays put. Click: free it" : "Ground it - it stays put (the move tools refuse it)"}">📌</button><button data-act="cmove" title="Move it as one (x, y, z)">✥</button><button data-act="cturn" title="Turn it round its middle (blue - up)">⟳</button><button data-act="csub" title="A component INSIDE this one, of the picked solids">＋</button><button data-act="cin" title="Put it inside another component (or back at the top)">⊂</button><button data-act="clink" title="A linked copy beside it: solids of its own that change with it">🔗</button><button data-act="cinst" title="Instances: the same component shown again somewhere else, one or many (seats, wheels, windows). They cost next to nothing and all follow it">⧉</button><button data-act="cdel" title="No longer a component (its solids stay)">🗑</button>` : "");
  root.PPComps = Object.assign({}, pure, { row, tools, newComp, moveComp, turnComp, picked, linkComp, syncLinks, parentMenu });
})(typeof window !== "undefined" ? window : globalThis);
