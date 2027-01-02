/* bitGen Studio — ext/pushpulldock/ppaibuild.js (3.201.0; 3.572.0: a bigger language, checks, one undo step): 🎛 A LANGUAGE MODEL BUILDS 📏 SKETCHER SOLIDS FROM A SHORT SCRIPT
 * (window.PPAiBuild / require()). An idea from forma (wrong-nebula/forma, GPL-3.0 - its idea only, none of its code or grammar):
 * a small model builds exact parts far more reliably from a short line-per-step language with NAMED edges than from code.
 * The script is our own (ppbuildlang.js has the language, the sums, the ready-made things and the checks); every line becomes an ordinary Sketcher solid or
 * feature (editable in its ⏱ timeline), and what was built comes back as facts and faults, so the model can mend its work.
 *   run(text, {fresh, origin [m], replace [solid ids], names {name: id}, known [names that were there before], beside [m], groups, asked, title, comp}) -> {ok, done, errors, solids, names, groups, report {facts, faults, notes}}
 *   pictures(n)     what it looks like now, from in front and from behind (data URLs)          stamp(ids)   notices a solid changed by hand
 * Pure (Node: scripts/test-pp320100.js): parse, SHAPES, EDGES, HELP. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById), LG = () => (node ? require("./ppbuildlang.js") : root.PPBuildLang);
  const pure = { parse: (t, o) => LG().parse(t, o), get SHAPES() { return LG().SHAPES; }, get EDGES() { return LG().EDGES; }, get HELP() { return LG().HELP; } };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid, PR = () => root.PPPrim;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const NAMES = {};                                                     // the script's names -> solid ids, kept between calls (a fresh model clears them)
  async function idle() { for (let k = 0; k < 600; k++) { await wait(50); if (!(SO() && SO().busy && SO().busy())) return; } }
  /** a name in the script, or a solid's own name ("Box 1", "box1") -> the solid */
  function solidNamed(map, n) {
    const st = ST(); if (!st || !st.M) return null;
    if (map[n] != null) return SO().solidOf(st.M, map[n]);
    const k = String(n).toLowerCase().replace(/[\s_]/g, ""), bare = (x) => String(x).toLowerCase().replace(/\s+\d+$/, "").replace(/[\s_]/g, "");
    return (st.M.solids || []).find((s) => String(s.name).toLowerCase().replace(/[\s_]/g, "") === k) || (st.M.solids || []).find((s) => bare(s.name) === k) || null;   // "plate" finds "plate 1"
  }
  /** what a solid is now: its size (mm, world), volume (mm³), faces, features */
  function facts(so) {
    const st = ST(), M = st.M, vs = new Set(); M.f.forEach((F) => { if (F.grp === so.gid) F.loops.forEach((l) => l.forEach((i) => vs.add(i))); });
    const P3 = [...vs].map((i) => M.v[i]); let vol = 0;
    M.f.forEach((F) => { if (F.grp !== so.gid || F.loops[0].length !== 3) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]); vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; });
    const mn = [0, 1, 2].map((k) => Math.min(...P3.map((q) => q[k]))), mx = [0, 1, 2].map((k) => Math.max(...P3.map((q) => q[k]))), r1 = (x) => Math.round(x * 10) / 10;
    const m = SO().meshCached(so);
    return { name: so.name, size_mm: mx.map((x, k) => r1((x - mn[k]) * 1000)), from_mm: mn.map((x) => r1(x * 1000)), to_mm: mx.map((x) => r1(x * 1000)), volume_mm3: Math.round(Math.abs(vol) * 1e9), faces: m && m.faceGroups ? m.faceGroups.length : null, features: so.body.features.map((f) => f.name || f.type) };
  }
  const allFacts = () => { const st = ST(); return st && st.M ? (st.M.solids || []).map(facts) : []; };
  const Gm = () => root.PPGeo, facesOf = (M, so) => M.f.filter((F) => F.grp === so.gid), vertsOf = (M, L) => { const g = new Set(L.map((q) => q.gid)), S = new Set(); M.f.forEach((F) => { if (g.has(F.grp)) F.loops.forEach((l) => l.forEach((i) => S.add(i))); }); return [...S]; };
  /** a change to the model outside of a solid's steps (moved, turned, copied, gone) - one step */
  function edit(label, fn) { const h = P(), before = h.snapshot(), r = fn(h.state.M); if (r === false) return false; h.commit(label, before); return true; }
  const trisOf = (M, so, o) => facesOf(M, so).filter((F) => F.loops.length === 1 && F.loops[0].length === 3).map((F) => F.loops[0].map((i) => M.v[i].map((x, k) => (x - o[k]) * 1000)));
  /** what the solids are like, so that a change made by hand is noticed */
  function stamp(ids) { const M = ST().M, out = {}; (ids || []).forEach((id) => { const so = SO().solidOf(M, id); if (!so) return; const V = vertsOf(M, [so]); let h = 0; V.forEach((i) => { h += M.v[i][0] * 3 + M.v[i][1] * 5 + M.v[i][2] * 7; }); out[id] = JSON.stringify(so.body.features).length + ":" + V.length + ":" + Math.round(h * 100) + ":" + (so.col || ""); }); return out; }
  /** a line up and down (or sideways) from a side to the surface: the hole starts where it first meets the solid */
  function surface(M, so, side, u, w) {
    const ax = { top: [0, 1, 2, 1], bottom: [0, 1, 2, -1], front: [0, 2, 1, -1], back: [0, 2, 1, 1], left: [1, 2, 0, -1], right: [1, 2, 0, 1] }[side || "top"], [a, b, c, sg] = ax; let best = null;
    facesOf(M, so).forEach((F) => { if (F.loops[0].length !== 3) return; const [p, q, r] = F.loops[0].map((i) => M.v[i]), d = (q[b] - r[b]) * (p[a] - r[a]) + (r[a] - q[a]) * (p[b] - r[b]); if (Math.abs(d) < 1e-14) return; const l1 = ((q[b] - r[b]) * (u - r[a]) + (r[a] - q[a]) * (w - r[b])) / d, l2 = ((r[b] - p[b]) * (u - r[a]) + (p[a] - r[a]) * (w - r[b])) / d, l3 = 1 - l1 - l2; if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) return; const v = l1 * p[c] + l2 * q[c] + l3 * r[c]; if (best == null || (v - best) * sg > 0) best = v; });
    if (best == null) return null; const P3 = [0, 0, 0], n = [0, 0, 0]; P3[a] = u; P3[b] = w; P3[c] = best; n[c] = sg; return { p: P3, n };
  }
  const localDir = (so, v) => [0, 1, 2].map((k) => v[0] * so.fr.R[k][0] + v[1] * so.fr.R[k][1] + v[2] * so.fr.R[k][2]);
  const axisName = (v) => { const k = [0, 1, 2].filter((i) => Math.abs(v[i]) > 1e-4); return k.length === 1 ? (v[k[0]] < 0 ? "-" : "") + "xyz"[k[0]] : ""; };
  /** run the steps one by one; a step that fails is reported with its line and the rest go on; all of it is ONE undo step */
  async function run(text, opt) {
    const o = opt || {}, st = ST(); if (!st || !SO() || !PR()) return { ok: false, why: "the 📏 Sketcher is not open on this page" };
    const own = !!o.names, map = own ? Object.assign({}, o.names) : NAMES, pr = LG().parse(text, { names: Object.keys(map), groups: o.groups, vars: o.vars }), { steps, errors, expects, groups } = pr, done = [], fails = errors.slice(), warn = [], off = (o.origin || [0, 0, 0]).slice(), known = new Set(o.known || []);
    if (!steps.length) return { ok: false, why: "nothing to build", errors: fails, help: LG().HELP };
    if (o.fresh) { await P().newModel(); await wait(400); Object.keys(map).forEach((k) => delete map[k]); }
    const first = P().snapshot(), depth = st.undo.length;
    if (o.replace && o.replace.length) { const ids = new Set(o.replace); edit("rebuild", (M) => gone(M, ids)); }
    for (const s of steps) {
      const err = (why) => fails.push({ line: s.line, why: why + (s.recipe ? " (in the ready-made " + s.recipe + ")" : "") });
      if (o.stopped && o.stopped()) { fails.push({ line: s.line, why: "stopped" }); break; }
      try {
        if (s.op === "shape") {
          const at = s.args.at ? s.args.at.map((x, k) => x / 1000 + off[k]) : null, old = PR().FIELDS[s.shape] && !(s.shape === "box" && s.args.r > 0); let sp;
          if (old) { const sz = {}; PR().FIELDS[s.shape].forEach(([k]) => { const a = { box: { w: "w", d: "d", h: "h" }, cylinder: { r: "r", h: "h" }, tube: { r: "r", t: "wall", h: "h" }, sphere: { r: "r" }, cone: { r: "r", h: "h", r2: "r2" }, torus: { R: "R", r: "r" } }[s.shape][k]; if (a && s.args[a] != null && Number.isFinite(s.args[a])) sz[k] = s.args[a]; }); sp = PR().specOf(s.shape, sz, at || (own ? off : PR().placeAt(ST().M.v, PR().spanOf(s.shape, sz)))); if (s.args.col) sp.col = s.args.col; }
          else { sp = LG().specOf(s, at || (own || s.shape === "pipe" ? off : PR().placeAt(ST().M.v, 0.1)))   /* 3.606.0: a pipe's points say where it is - it was put beside the model by mistake */; if (sp.smooth) { const q = sp.sk.path.shapePath3; q.nodes = root.Body3D.smoothPath(q.nodes, false); sp.feat.round = "0"; } }
          sp.name = s.name.replace(/_/g, " "); sp.own = true; const had = map[s.name];
          const sid = await SO().create(sp); await idle();
          if (sid == null) { err("the " + s.shape + " was not made: " + (SO().state.err || "OpenCascade could not do it")); continue; }
          if (had != null && SO().solidOf(ST().M, had)) warn.push(s.name + " was there already - the new one has its name now");
          map[s.name] = sid; done.push(s.line + ": " + s.name + " = " + s.shape); continue;
        }
        if (s.op === "group") { const ids = s.list.map((n) => solidNamed(map, n)).filter(Boolean).map((x) => x.id); if (!ids.length) { err("none of those parts is there"); continue; } edit("component", (M) => !!root.PPComps.make(M, ids, s.name.replace(/_/g, " "))); done.push(s.line + ": group " + s.name); continue; }
        if (s.list) {
          const L = s.list.map((n) => [n, solidNamed(map, n)]), no = L.filter((q) => !q[1]).map((q) => q[0]); if (no.length) { err("no solid called \"" + no.join("\", \"") + "\""); if (no.length === L.length) continue; } const S = L.map((q) => q[1]).filter(Boolean), M0 = ST().M;
          if (s.op === "color") { for (const q of S) await SO().now(q.id, (so) => { so.col = s.col; }, "solid colour", false); }
          else if (s.op === "delete") { const ids = new Set(S.map((q) => q.id)); edit("delete", (M) => gone(M, ids)); L.forEach(([n]) => delete map[n]); }
          else if (s.op === "move") { const V = vertsOf(M0, S), b = Gm().bbox(M0, V), t = s.by ? s.by.map((x) => x / 1000) : [s.to[0] / 1000 + off[0] - b.center[0], s.to[1] / 1000 + off[1] - b.center[1], s.to[2] / 1000 + off[2] - b.min[2]]; edit("move", (M) => { Gm().move(M, V, t); }); }
          else if (s.op === "turn") { const V = vertsOf(M0, S), b = Gm().bbox(M0, V), c = s.about ? s.about.map((x, k) => x / 1000 + off[k]) : b.center; edit("rotate", (M) => { ["x", "y", "z"].forEach((k, i) => { if (s.an[k]) Gm().rotate(M, V, c, i, s.an[k]); }); }); }
          done.push(s.line + ": " + s.op + " " + s.a); continue;
        }
        const A = solidNamed(map, s.a); if (!A) { err("no solid called \"" + s.a + "\""); continue; }
        let ok = false;
        if (s.op === "copy") {
          let nid = null; ok = edit("copy", (M) => { const n0 = new Set(M.solids.map((x) => x.id)), out = Gm().copyOf(M, { f: facesOf(M, A).map((F) => F.id), e: [] }), so = M.solids.find((x) => !n0.has(x.id)); if (!so) return false; so.name = s.name.replace(/_/g, " "); const g = M.g.find((x) => x.id === so.gid); if (g) g.name = so.name; const V = vertsOf(M, [so]), b = Gm().bbox(M, V), t = s.to ? [s.to[0] / 1000 + off[0] - b.center[0], s.to[1] / 1000 + off[1] - b.center[1], s.to[2] / 1000 + off[2] - b.min[2]] : s.by.map((x) => x / 1000); Gm().move(M, V, t); nid = so.id; void out; return true; }); if (nid != null) map[s.name] = nid;
          if (!ok) { err("the copy was not made"); continue; } done.push(s.line + ": " + s.name + " = copy " + s.a); continue;
        }
        if (s.op === "combine") { const B = solidNamed(map, s.b); if (!B) { err("no solid called \"" + s.b + "\""); continue; } if (B.id === A.id) { err(s.a + " and " + s.b + " are the same solid"); continue; } const v0 = volumeOf(A); ok = await SO().combineNow(A.id, B.id, s.mode); await idle(); if (ok) { delete map[s.b]; const now = SO().solidOf(ST().M, A.id), v1 = now ? volumeOf(now) : 0; if (s.mode === "cut" && Math.abs(v1 - v0) < 1e-7 * v0) fails.push({ line: s.line, why: s.b + " took nothing away from " + s.a + " - they do not meet: check at= of " + s.b }); if (!(v1 > 0)) fails.push({ line: s.line, why: "nothing is left of " + s.a }); } }
        else if (s.op === "fillet") ok = await SO().addFeat(A.id, { type: "fillet", radius: String(s.args.size), edges: s.args.edges, up: axisName(localDir(A, [0, 0, 1])) });
        else if (s.op === "chamfer") ok = await SO().addFeat(A.id, { type: "chamfer", dist: String(s.args.size), edges: s.args.edges, up: axisName(localDir(A, [0, 0, 1])) });
        else if (s.op === "shell") ok = await SO().addFeat(A.id, { type: "shell", thick: String(s.args.wall), face: s.args.open, up: axisName(localDir(A, [0, 0, 1])) });
        else if (s.op === "hole") {
          const M = ST().M, side = s.args.side || "top", ax = side === "front" || side === "back" ? [0, 2] : side === "left" || side === "right" ? [1, 2] : [0, 1], pts = [s.args.at].concat(s.args.more || []), hit = pts.map((q) => surface(M, A, side, q[0] / 1000 + off[ax[0]], q[1] / 1000 + off[ax[1]])), miss = pts.filter((_, i) => !hit[i]);
          if (miss.length) err("the hole at " + miss.map((q) => "(" + q.join(",") + ")").join(" ") + " is not over " + s.a + (side === "top" ? "" : " from the " + side)); const H = hit.filter(Boolean); if (!H.length) continue;
          const f = { type: "hole", pts: H.map((h) => ({ p: SO().toLocal(A.fr, h.p), n: localDir(A, h.n) })), dia: String(s.args.d), depth: String(s.args.depth || 10), thru: !!s.args.thru }; if (s.args.cbore) Object.assign(f, { kind: "cbore", cbDia: String(s.args.cbore[0]), cbDepth: String(s.args.cbore[1]) }); else if (s.args.csk) Object.assign(f, { kind: "csink", csDia: String(s.args.csk) }); ok = await SO().addFeat(A.id, f);
        }
        else if (s.op === "mirror") { const w = [0, 0, 0]; w["xyz".indexOf(s.axis)] = 1; const q = off.slice(); q["xyz".indexOf(s.axis)] += s.at / 1000; ok = await SO().addFeat(A.id, { type: "mirror", axis: "face", n: localDir(A, w), o: SO().toLocal(A.fr, q) }); }
        else if (s.op === "row") { const v = localDir(A, s.by), n = axisName(v); if (!n) { err("row goes along x, y or z only - use copy for a slanting one"); continue; } ok = await SO().addFeat(A.id, { type: "pattern", kind: "rect", dir: n, count: String(s.n), spacing: String(Math.hypot(...s.by)) }); }
        else if (s.op === "ring") { const n = axisName(localDir(A, [0, 0, 1])); if (!n) { err("ring needs " + s.a + " upright (not turned)"); continue; } ok = await SO().addFeat(A.id, { type: "pattern", kind: "circ", axis: n, count: String(s.n), angle: String(s.angle), center: SO().toLocal(A.fr, [s.about[0] / 1000 + off[0], s.about[1] / 1000 + off[1], 0]) }); }
        await idle();
        if (!ok) { err((SO().state.err || "OpenCascade could not do it") + (s.op === "fillet" || s.op === "chamfer" ? " - try a smaller size than " + s.args.size + ", or other edges" : "")); continue; }
        done.push(s.line + ": " + s.op + " " + s.a + (s.b ? " " + s.b : ""));
      } catch (e) { err(String(e && e.message || e)); }
    }
    const M = ST().M, mine = Object.keys(map).map((n) => [n, SO().solidOf(M, map[n])]).filter((q) => q[1]); Object.keys(map).forEach((n) => { if (!SO().solidOf(M, map[n])) delete map[n]; });
    // 3.572.0: a new thing stands beside what is in the model already (o.beside = the model's right end, m)
    if (o.beside != null && mine.length) { const V = vertsOf(M, mine.map((q) => q[1])), b = Gm().bbox(M, V), w = b.max[0] - b.min[0], dx = Math.round((o.beside + Math.max(0.02, Math.min(1, w * 0.25)) - b.min[0]) * 1000) / 1000; if (Math.abs(dx) > 1e-9) { edit("move", (m) => { Gm().move(m, vertsOf(m, mine.map((q) => SO().solidOf(m, q[1].id) || q[1])), [dx, 0, 0]); }); off[0] += dx; } }
    if (o.title && mine.length) { const ids = mine.map((q) => q[1].id); edit("component", (m) => { const had = (m.comps || []).find((c) => c.id === o.comp); if (had) { had.solids = [...new Set(had.solids.concat(ids))].filter((id) => m.solids.some((x) => x.id === id)); return true; } const c = root.PPComps.make(m, ids, o.title); if (c) o.comp = c.id; return !!c; }); }
    // one Ctrl+Z takes all of it back
    if (root.PPUndo && st.undo.length > depth + 1) { while (st.undo.length > depth) root.PPUndo.pop(st.undo); root.PPUndo.push(st.undo, first); }
    let report = null; try { const M2 = ST().M; report = LG().check(mine.map(([n, so]) => ({ name: n, tris: trisOf(M2, SO().solidOf(M2, so.id) || so, off) })), { expects, asked: o.asked, groups, known }); } catch (e) { report = { facts: [], faults: [], notes: ["the checks could not be made: " + (e.message || e)] }; } report.notes.push(...warn);
    await wait(250); try { const V = ST().V; if (V && V.extents) V.extents(); } catch (e) { /* fine */ }   // the view fits what was built
    return { ok: !fails.length, done, errors: fails, solids: allFacts(), names: Object.assign({}, map), groups, comp: o.comp, origin: off, report };
  }
  const volumeOf = (so) => { const M = ST().M; let v = 0; const f0 = facesOf(M, so)[0]; if (!f0) return 0; const c = M.v[f0.loops[0][0]]; facesOf(M, so).forEach((F) => { if (F.loops[0].length !== 3) return; const [p, q, r] = F.loops[0].map((i) => M.v[i].map((x, k) => x - c[k])); v += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); }); return Math.abs(v) / 6; };
  function gone(M, ids) { const g = new Set((M.solids || []).filter((x) => ids.has(x.id)).map((x) => x.gid)); M.f = M.f.filter((F) => !g.has(F.grp)); M.e = M.e.filter((E) => !g.has(E.grp)); M.g = M.g.filter((x) => !g.has(x.id)); M.solids = (M.solids || []).filter((x) => !ids.has(x.id)); if (root.PPComps) root.PPComps.clean(M); return true; }
  /** what it looks like: from in front and above, and from behind (small pictures for a model that sees) */
  function pictures() { const V = ST().V; if (!V || !V.shot) return []; const was = V.state(), out = [], c = V.controls.target; try { V.view("iso"); [[1, -1.3, 0.9], [-1, 1.2, 0.6]].forEach((d) => { const r = V.cam().position.distanceTo(c), l = Math.hypot(...d); V.cam().position.set(c.x + d[0] / l * r, c.y + d[1] / l * r, c.z + d[2] / l * r); V.cam().lookAt(c.x, c.y, c.z); V.cam().updateMatrixWorld(); out.push(V.shot(768, 576, { clean: true, fill: 0xe8e8e8 }).toDataURL("image/jpeg", 0.85)); }); } finally { V.restore(was); } return out; }
  /** an ask from the chat (ptapp.js): {do: "sketch_build", script, fresh} | {do: "sketch_state"} */
  async function act(a) {
    if (a.do === "sketch_state") return { ok: true, result: JSON.stringify({ solids: allFacts() }) };
    const r = await run(a.script, { fresh: !!a.fresh && a.fresh !== "false" });
    if (r.why) return { ok: false, why: r.why + (r.errors && r.errors.length ? " - " + r.errors.map((e) => "line " + e.line + ": " + e.why).join("; ") : "") };
    const slim = { ok: r.ok && !(r.report && r.report.faults.length), done: r.done, errors: r.errors, solids: r.solids, faults: r.report ? r.report.faults.map((f) => f.say + (f.fix ? " -> " + f.fix : "")) : [] };
    return { ok: true, result: JSON.stringify(slim) };
  }
  root.PPAiBuild = { parse: pure.parse, get SHAPES() { return LG().SHAPES; }, get EDGES() { return LG().EDGES; }, get HELP() { return LG().HELP; }, run, act, facts, allFacts, pictures, stamp, gone: (ids) => edit("delete", (M) => gone(M, new Set(ids))) };
})(typeof window !== "undefined" ? window : globalThis);
