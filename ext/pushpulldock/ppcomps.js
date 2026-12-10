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
  const G = () => root.PPGeo || req("./ppgeo.js");
  const list = (M) => (M && Array.isArray(M.comps) ? M.comps : []);
  const solidsAll = (M) => (M && Array.isArray(M.solids) ? M.solids : []);
  const nameOk = (s, d) => String(s == null ? "" : s).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 60) || d;
  /** the components with solids that are still there (gone ones dropped; a component with no solid left goes) */
  function clean(M) {
    if (!M) return [];
    const ids = new Set(solidsAll(M).map((s) => s.id)), seen = new Set();
    M.comps = list(M).filter((c) => c && Number.isFinite(+c.id)).map((c) => {
      const solids = (Array.isArray(c.solids) ? c.solids : []).map(Number).filter((s) => ids.has(s) && !seen.has(s) && seen.add(s));
      return Object.assign({ id: +c.id, name: nameOk(c.name, "Component " + c.id), solids }, c.ground ? { ground: true } : {}, c.hidden ? { hidden: true } : {});
    }).filter((c) => c.solids.length);
    if (!M.comps.length) delete M.comps;
    return list(M);
  }
  const compOf = (M, sid) => list(M).find((c) => c.solids.includes(+sid)) || null;
  const byId = (M, id) => list(M).find((c) => c.id === +id) || null;
  /** a component of these solids (taken out of any other) -> it | null (no solids) */
  function make(M, sids, name) {
    const ids = new Set(solidsAll(M).map((s) => s.id)), S = [...new Set((sids || []).map(Number))].filter((s) => ids.has(s)); if (!S.length) return null;
    M.comps = list(M); M.comps.forEach((c) => { c.solids = c.solids.filter((s) => !S.includes(s)); });
    const id = M.comps.reduce((a, c) => Math.max(a, c.id), 0) + 1, c = { id, name: nameOk(name, "Component " + id), solids: S };
    M.comps.push(c); clean(M); return byId(M, id);
  }
  function dissolve(M, id) { const n = list(M).length; M.comps = list(M).filter((c) => c.id !== +id); clean(M); return list(M).length < n; }
  function rename(M, id, name) { const c = byId(M, id), t = nameOk(name, ""); if (!c || !t) return false; c.name = t; return true; }
  function setGround(M, id, on) { const c = byId(M, id); if (!c) return false; if (on) c.ground = true; else delete c.ground; return true; }
  const solidsOf = (M, id) => { const c = byId(M, id); return c ? solidsAll(M).filter((s) => c.solids.includes(s.id)) : []; };
  const gidsOf = (M, id) => new Set(solidsOf(M, id).map((s) => s.gid));
  /** the vertices of its bodies' faces and lines */
  function vertsOf(M, id) {
    const g = gidsOf(M, id), vs = new Set();
    (M.f || []).forEach((F) => { if (g.has(F.grp)) F.loops.forEach((l) => l.forEach((i) => vs.add(i))); });
    (M.e || []).forEach((E) => { if (g.has(E.grp)) { vs.add(E.a); vs.add(E.b); } });
    return [...vs];
  }
  /** hidden = every body's group hidden */
  function hidden(M, id) { const g = gidsOf(M, id); if (!g.size) return false; return (M.g || []).filter((x) => g.has(x.id)).every((x) => x.hidden); }
  function setHidden(M, id, on) {
    const c = byId(M, id), g = gidsOf(M, id); if (!c || !g.size) return false;
    (M.g || []).forEach((x) => { if (!g.has(x.id)) return; if (on) x.hidden = true; else delete x.hidden; });
    if (on) c.hidden = true; else delete c.hidden; return true;
  }
  /** a selection that takes in a GROUNDED component's body -> that component (the move tools refuse it) | null */
  function blocked(M, sel) {
    if (!M || !sel) return null;
    const grps = new Set(); (sel.f || []).forEach((id) => { const F = (M.f || []).find((x) => x.id === id); if (F && F.grp) grps.add(F.grp); });
    (sel.e || []).forEach((id) => { const E = (M.e || []).find((x) => x.id === id); if (E && E.grp) grps.add(E.grp); });
    for (const c of list(M)) if (c.ground && solidsOf(M, c.id).some((s) => grps.has(s.gid))) return c;
    return null;
  }
  /** ✥ the whole component moved by t (metres) -> false when grounded / empty */
  function moveBy(M, id, t) { const c = byId(M, id); if (!c || c.ground) return false; const vs = vertsOf(M, id); if (!vs.length) return false; G().move(M, vs, t.map((x) => +x || 0)); return true; }
  /** ⟳ the whole component turned deg round the blue (up) axis through its middle */
  function turnBy(M, id, deg) { const c = byId(M, id); if (!c || c.ground) return false; const vs = vertsOf(M, id); if (!vs.length) return false; const b = G().bbox(M, vs); G().rotateZ(M, vs, b.center, +deg || 0); return true; }
  /** 🗂 Outline rows: the components, each with its bodies (the Shapes section's rows of those solids) */
  function rows(M, shapes) {
    clean(M);
    return list(M).map((c) => {
      const g = gidsOf(M, c.id), kids = (shapes || []).filter((sh) => sh.kind === "group" && g.has(sh.grp));
      return { key: "comp:" + c.id, label: c.name, icon: c.ground ? "📌" : "🧩", comp: c.id, ground: !!c.ground, hidden: hidden(M, c.id), children: kids };
    });
  }
  const pure = { clean, compOf, byId, make, dissolve, rename, setGround, solidsOf, vertsOf, hidden, setHidden, blocked, moveBy, turnBy, rows };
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
  function newComp() {
    const ids = picked(); if (!ids.length) { say("🧩 pick the solids first (click one, Ctrl+click more) - then ＋ makes them a component"); return Promise.resolve(null); }
    const n = list(P().state.M).reduce((a, c) => Math.max(a, c.id), 0) + 1;
    return ask("A component of the " + ids.length + " picked solid" + (ids.length > 1 ? "s" : "") + " - its name", "Component " + n).then((nm) => {
      if (!nm) return null; let made = null;
      step("component", (M) => { made = make(M, ids, nm); return !!made; });
      if (made) say("🧩 " + made.name + " - " + made.solids.length + " bod" + (made.solids.length > 1 ? "ies" : "y") + "; ✥ / ⟳ in the 🗂 Outline move it as one, 📌 grounds it");
      return made;
    });
  }
  function moveComp(id) {
    const c = byId(P().state.M, id); if (!c) return; if (c.ground) { say("📌 " + c.name + " is grounded - it stays put (📌 again frees it)"); return; }
    ask("✥ Move " + c.name + " by x, y, z (or one distance along red)", "0, 0, 0").then((t) => {
      if (!t) return; const v = G().parseVcb(String(t).replace(/\s+/g, "")); if (!v || !v.vals.length) { say("✥ type x, y, z - e.g. 100mm, 0, 50mm"); return; }
      const d = [v.vals[0] || 0, v.vals[1] || 0, v.vals[2] || 0];
      if (step("move component", (M) => moveBy(M, id, d))) say("✥ " + c.name + " moved " + d.map((x) => G().fmtLen(x)).join(", "));
    });
  }
  function turnComp(id) {
    const c = byId(P().state.M, id); if (!c) return; if (c.ground) { say("📌 " + c.name + " is grounded - it stays put (📌 again frees it)"); return; }
    ask("⟳ Turn " + c.name + " round its middle (degrees, round blue - up)", "90").then((t) => {
      const a = parseFloat(t); if (!Number.isFinite(a) || !a) return;
      if (step("turn component", (M) => turnBy(M, id, a))) say("⟳ " + c.name + " turned " + a + "°");
    });
  }
  /** 🗂 Outline: a 🧩 row's (or the section's) click -> true when handled */
  function row(n, act) {
    const h = P(); if (!h || !h.state || !h.state.M) return false;
    if (n.section === "sec:comps" && act === "newcomp") { newComp(); return true; }
    if (n.comp == null) return false;
    const id = n.comp, M = h.state.M;
    if (act === "eye") { step("component shown / hidden", (M2) => setHidden(M2, id, !hidden(M2, id))); return true; }
    if (act === "ground") { const on = !(byId(M, id) || {}).ground; step(on ? "component grounded" : "component freed", (M2) => setGround(M2, id, on)); say(on ? "📌 grounded - it stays put; ✥ / ⟳ / ⤡ refuse its bodies" : "📌 free again - it can be moved"); return true; }
    if (act === "cmove") { moveComp(id); return true; }
    if (act === "cturn") { turnComp(id); return true; }
    if (act === "cdel") { const nm = (byId(M, id) || {}).name; step("no longer a component", (M2) => dissolve(M2, id)); say("🧩 " + nm + " is no longer a component - its solids stay"); return true; }
    if (!act) { pickComp(id); return true; }
    return false;
  }
  /** the row's buttons (ppoutline paints them) */
  const tools = (n) => (n.section === "sec:comps" ? '<button data-act="newcomp" title="A component of the picked solids (Ctrl+click several)">＋</button>'
    : n.comp != null ? `<button data-act="ground" title="${n.ground ? "Grounded - it stays put. Click: free it" : "Ground it - it stays put (the move tools refuse it)"}">📌</button><button data-act="cmove" title="Move it as one (x, y, z)">✥</button><button data-act="cturn" title="Turn it round its middle (blue - up)">⟳</button><button data-act="cdel" title="No longer a component (its solids stay)">🗑</button>` : "");
  root.PPComps = Object.assign({}, pure, { row, tools, newComp, moveComp, turnComp, picked });
})(typeof window !== "undefined" ? window : globalThis);
