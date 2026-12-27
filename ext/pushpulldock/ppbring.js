/* bitGen Studio — ext/pushpulldock/ppbring.js (3.559.0): 🧩 ANOTHER SKETCHER MODEL BROUGHT INTO THIS ONE (window.PPBring / require()).
 *
 * Tim (27 Dec): "can we add the cockpit to the aircraft" - the cockpit was a model of its own and there was no way to put one model into another
 * (only a .glb's triangles, 40,000 at most). ☰ File ▸ Bring in ▸ 🧩 Another Sketcher model… puts it in with its 🧊 solids and all their steps, as one
 * 🧩 component: 🗂 Outline ▸ Components moves it (✥) and turns it (⟳). One undo step.
 * It comes in where it was drawn (its own 0, 0, 0 on this model's). Its walls and rooms (Architecture), its ✈ aircraft and its reference pictures stay
 * behind - the message says so.
 * Pure (Node: scripts/test-bring559.js): merge(M, J, name) -> {comp, solids, notes}   (J = a model as it is saved, or a live one) */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const G = () => root.PPGeo || req("./ppgeo.js");
  const CO = () => root.PPComps || req("./ppcomps.js");
  const maxId = (M) => [M.f, M.e, M.g, M.cv].reduce((a, L) => (L || []).reduce((b, x) => Math.max(b, +x.id || 0), a), (M.solids || []).reduce((a, s) => Math.max(a, +s.id || 0, +s.gid || 0), Math.max(+M.n || 1, 1)));
  function merge(M, J, name) {
    const g = G(), S = g.fromJson(J && J.model ? J.model : JSON.parse(JSON.stringify(g.toJson(J || {})))), notes = [];
    if (!S.f.length && !S.e.length) throw new Error(S.arch && ((S.arch.rooms || []).length || (S.arch.items || []).length) || S.aero ? "that model has only walls, rooms or an aircraft in it - those cannot come along" : "that model is empty");
    const off = maxId(M) + 1, v0 = M.v.length, id = (i) => (i ? i + off : i), vx = (i) => i + v0;
    S.v.forEach((p) => M.v.push(p));
    S.f.forEach((F) => { F.id = id(F.id); F.grp = id(F.grp); F.loops = F.loops.map((l) => l.map(vx)); M.f.push(F); });
    S.e.forEach((E) => { E.id = id(E.id); E.grp = id(E.grp); E.a = vx(E.a); E.b = vx(E.b); if (E.cv) E.cv = id(E.cv); M.e.push(E); });
    if (S.cv && S.cv.length) { M.cv = (M.cv || []).concat(S.cv.map((c) => Object.assign(c, { id: id(c.id), a: vx(c.a), b: vx(c.b), mid: c.mid.map(vx), grp: id(c.grp) }))); }
    // names stay their own: a second "Seat back" is "Seat back 2"
    const used = new Set((M.g || []).map((x) => x.name)), nm = (s) => { const b = String(s || "Solid"); if (!used.has(b)) { used.add(b); return b; } let k = 2; while (used.has(b + " " + k)) k++; used.add(b + " " + k); return b + " " + k; };
    const names = new Map(); S.g.forEach((r) => { const n = nm(r.name); names.set(r.id, n); M.g.push(Object.assign(r, { id: id(r.id), name: n }, r.solid ? { solid: id(r.solid) } : {})); });
    // ƒx parameters: the same name with another value here - the solids that use it come in with their numbers as they are now
    const mine = new Map((M.params || []).map((p) => [p.name, p.expr])), P = root.PPParams, clash = (S.params || []).filter((p) => mine.has(p.name) && mine.get(p.name) !== p.expr).map((p) => p.name);
    if (clash.length) throw new Error("both models have a parameter called " + clash.slice(0, 3).join(", ") + " with another value - rename it in one of them (ƒx) first");
    if (S.params && S.params.length) { M.params = (M.params || []).concat(S.params.filter((p) => !mine.has(p.name))); if (P && P.touch) P.touch(M); }
    const solids = (S.solids || []).map((so) => { const old = so.gid; so.id = id(so.id); so.gid = id(so.gid); if (names.has(old)) so.name = names.get(old); if (so.link) so.link = id(so.link); if (so.an && so.an.f) so.an.f = id(so.an.f); return so; });
    if (solids.length) M.solids = (M.solids || []).concat(solids);
    M.n = Math.max(+M.n || 1, off + maxId(S) + 1);
    // its own components go under the one it comes in as (their ids are this model's next ones)
    const C = CO(); let comp = null;
    if (C && solids.length) {
      const c0 = (M.comps || []).reduce((a, c) => Math.max(a, c.id), 0), top = c0 + 1, cid = (i) => i + top, sub = S.comps || [], inSub = new Set(sub.flatMap((c) => c.solids));
      M.comps = (M.comps || []).concat([{ id: top, name: String(name || "Model").slice(0, 60), solids: solids.map((s) => s.id).filter((i) => !inSub.has(i - off)) }],
        sub.map((c) => Object.assign({}, c, { id: cid(c.id), solids: c.solids.map(id), parent: c.parent ? cid(c.parent) : top }, c.link ? { link: cid(c.link) } : {})));
      if (S.joints && S.joints.length) { const j0 = (M.joints || []).reduce((a, j) => Math.max(a, j.id), 0); M.joints = (M.joints || []).concat(S.joints.map((j) => Object.assign(j, { id: j.id + j0, a: cid(j.a), b: j.b == null ? null : cid(j.b) }))); }
      if (S.slides && S.slides.length) { const j0 = (M.joints || []).reduce((a, j) => Math.max(a, j.id), 0) - (S.joints || []).reduce((a, j) => Math.max(a, j.id), 0), s0 = (M.slides || []).reduce((a, s) => Math.max(a, s.id), 0); M.slides = (M.slides || []).concat(S.slides.map((s) => Object.assign(s, { id: s.id + s0, joints: s.joints.map((q) => Object.assign(q, { j: q.j + j0 })) }))); }   // 3.560.0: its 🎚 sliders
      if (S.inst && S.inst.length) { const i0 = (M.inst || []).reduce((a, x) => Math.max(a, x.id), 0); M.inst = (M.inst || []).concat(S.inst.map((x) => Object.assign(x, { id: x.id + i0, of: cid(x.of), ref: id(x.ref), in: x.in ? cid(x.in) : top }))); }   // ... and ⧉ instances
      C.clean(M); comp = (M.comps || []).find((c) => c.id === top) || null;
    }
    const A = S.arch || {}; if (["rooms", "walls", "ops", "roofs", "slabs", "stairs", "items", "lights", "roads", "pools"].some((k) => Array.isArray(A[k]) && A[k].length) || A.terrain) notes.push("walls, rooms and furniture");
    if (S.aero) notes.push("the ✈ aircraft"); if (S.canvases && S.canvases.length) notes.push("the reference pictures");
    return { comp, solids, notes };
  }
  const pure = { merge };

  /* ---------------- the page */
  const doc = root.document;
  if (typeof module !== "undefined" && module.exports && !(doc && doc.getElementById)) { module.exports = pure; return; }
  const H = () => root.H3PushPull;
  async function bring(name) {
    const h = H(), st = h.state; if (root.PPSolid && root.PPSolid.busy && root.PPSolid.busy()) throw new Error("a solid is being built - one moment");
    h.msg("🧩 reading " + name + "…");
    const r = await fetch("/api/pushpull/" + encodeURIComponent(name)), j = await r.json(); if (!r.ok) throw new Error(j.error || "not read");
    const before = h.snapshot(), M = G().fromJson(JSON.parse(before)), out = merge(M, j, name);
    if (st.group && h.enterGroup) h.enterGroup(null, true);
    st.M = M; h.commit("bring", before);
    const gids = new Set(out.solids.map((s) => s.gid)); h.setSel({ f: gids.size ? M.f.filter((F) => gids.has(F.grp)).map((F) => F.id) : [] });
    h.msg("🧩 " + name + " is in" + (out.comp ? " as a component (🗂 Outline ▸ 🧩 Components: ✥ moves it, ⟳ turns it)" : "") + (out.notes.length ? " - not brought along: " + out.notes.join(", ") : "") + " · ↶ takes it out");
    return out;
  }
  async function menu(at) {
    const h = H(), j = await fetch("/api/pushpull").then((r) => r.json()), L = (j.models || []).filter((x) => x.name.toLowerCase() !== h.nameNow().toLowerCase());
    h.menu(at || doc.getElementById("ppFile"), [{ head: L.length ? "Another Sketcher model of the project, into this one" : "No other models in this project" }].concat(L.map((x) => ({ label: "🧩 " + x.name + "  ·  " + new Date(x.saved).toLocaleString(), title: "Its solids and their steps come in as one component", run: () => h.guard("Bring in", () => bring(x.name)) }))));
  }
  root.PPBring = Object.assign({ bring, menu }, pure);
})(typeof window !== "undefined" ? window : globalThis);
