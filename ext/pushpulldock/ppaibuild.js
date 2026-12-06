/* bitGen Studio — ext/pushpulldock/ppaibuild.js (3.201.0): 🎛 THE CHAT'S LLM BUILDS 📏 SKETCHER SOLIDS FROM A SHORT SCRIPT
 * (window.PPAiBuild / require()). An idea from forma (wrong-nebula/forma, GPL-3.0 - its idea only, none of its code or grammar):
 * a small model builds exact parts far more reliably from a short line-per-step language with NAMED edges than from code.
 * The script is our own; every line becomes an ordinary Sketcher solid or feature (editable in its ⏱ timeline), and what was
 * built comes back as facts (sizes, volume, faces, errors by line) so the model can check its work.
 *
 *   # millimetres, z up; "name = shape …"; at=x,y,z = the middle of the shape's bottom
 *   base = box w=100 d=60 h=20 at=0,0,0
 *   post = cylinder r=10 h=40 at=30,0,20        (tube r= wall= h=, sphere r=, cone r= h= [r2=], torus R= r=)
 *   cut base post        (join / intersect: the second is merged into the first and goes)
 *   fillet base 3 vertical   (edges: all | top | bottom | vertical | horizontal)
 *   chamfer base 1 top
 *   shell base 2 open=top    (open=top | bottom | none)
 *   hole base d=6 at=30,15 depth=10    (or: through - straight down from the top at x,y)
 *
 * Pure (Node: scripts/test-pp320100.js): parse, SHAPES, EDGES, HELP.
 */
(function (root) {
  "use strict";
  const SHAPES = { box: ["w", "d", "h"], cylinder: ["r", "h"], tube: ["r", "wall", "h"], sphere: ["r"], cone: ["r", "h", "r2"], torus: ["R", "r"] };
  const EDGES = ["all", "top", "bottom", "vertical", "horizontal"];
  const HELP = "One step per line, millimetres, z up. Shapes: NAME = box w= d= h= | cylinder r= h= | tube r= wall= h= | sphere r= | cone r= h= [r2=] | torus R= r=, each [at=x,y,z] (the middle of its bottom). Steps: cut A B | join A B | intersect A B (B merged into A) · fillet A RADIUS EDGES · chamfer A DIST EDGES (EDGES: all, top, bottom, vertical, horizontal) · shell A WALL open=top|bottom|none · hole A d=DIA at=x,y depth=D | through (down from A's top).";
  const num = (s) => { const v = parseFloat(s); return Number.isFinite(v) ? v : NaN; };
  /** the script -> {steps: [{line, op, name?, a?, b?, args}], errors: [{line, why}]} - nothing is built here */
  function parse(text) {
    const steps = [], errors = [], names = new Set();
    String(text || "").split(/\r?\n|;/).forEach((raw, i) => {
      const line = i + 1, s = raw.replace(/#.*$/, "").trim(); if (!s) return;
      const bad = (why) => errors.push({ line, why: why + " - in: " + s });
      let m = /^([A-Za-z_][\w]*)\s*=\s*(\w+)\b(.*)$/.exec(s);
      const kv = (rest) => { const o = {}, pos = []; rest.trim().split(/\s+/).filter(Boolean).forEach((t) => { const q = /^([A-Za-z]\w*)=(.+)$/.exec(t); if (q) o[q[1]] = q[2]; else pos.push(t); }); return { o, pos }; };
      if (m) {
        const name = m[1], shape = m[2].toLowerCase(); if (!SHAPES[shape]) return bad("unknown shape \"" + m[2] + "\" (box, cylinder, tube, sphere, cone, torus)");
        const { o, pos } = kv(m[3]), args = {};
        SHAPES[shape].forEach((k, j) => { const v = o[k] != null ? o[k] : pos[j]; if (v != null) args[k] = num(v); });
        for (const k of SHAPES[shape]) if (k !== "r2" && !(args[k] > 0)) return bad(shape + " needs " + k + "= (a size in mm, more than 0)");
        if (o.at != null) { const a = String(o.at).split(",").map(num); if (a.length < 2 || a.some((x) => !Number.isFinite(x))) return bad("at= needs x,y or x,y,z in mm"); args.at = [a[0], a[1], a[2] || 0]; }
        names.add(name); steps.push({ line, op: "shape", shape, name, args }); return;
      }
      m = /^(\w+)\s+(.*)$/.exec(s); if (!m) return bad("not a step");
      const op = m[1].toLowerCase(), { o, pos } = kv(m[2]);
      if (["cut", "join", "intersect"].includes(op)) { if (pos.length < 2) return bad(op + " needs two names: " + op + " A B"); steps.push({ line, op: "combine", mode: op, a: pos[0], b: pos[1], args: {} }); return; }
      if (op === "fillet" || op === "chamfer") {
        const size = num(o.r != null ? o.r : o.d != null ? o.d : pos[1]), edges = (o.edges || pos[2] || "all").toLowerCase();
        if (!pos[0]) return bad(op + " needs a name"); if (!(size > 0)) return bad(op + " needs a size in mm"); if (!EDGES.includes(edges)) return bad("edges are " + EDGES.join(" / "));
        steps.push({ line, op, a: pos[0], args: { size, edges } }); return;
      }
      if (op === "shell") { const t = num(o.wall != null ? o.wall : pos[1]), open = (o.open || pos[2] || "top").toLowerCase(); if (!pos[0] || !(t > 0)) return bad("shell A WALL [open=top|bottom|none]"); if (!["top", "bottom", "none"].includes(open)) return bad("open= is top, bottom or none"); steps.push({ line, op, a: pos[0], args: { wall: t, open } }); return; }
      if (op === "hole") {
        const d = num(o.d != null ? o.d : o.dia), at = String(o.at || "").split(",").map(num), thru = pos.includes("through") || o.through != null, depth = num(o.depth);
        if (!pos[0] || !(d > 0) || at.length < 2 || at.some((x) => !Number.isFinite(x))) return bad("hole A d=DIA at=x,y depth=D | through");
        if (!thru && !(depth > 0)) return bad("hole needs depth= (mm) or through");
        steps.push({ line, op, a: pos[0], args: { d, at: [at[0], at[1]], depth: thru ? null : depth, thru } }); return;
      }
      bad("unknown step \"" + m[1] + "\"");
    });
    return { steps, errors };
  }
  const pure = { parse, SHAPES, EDGES, HELP };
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
  /** run the steps one by one (each its own undo step); a step that fails is reported with its line and the rest go on */
  async function run(text, opt) {
    const o = opt || {}, st = ST(); if (!st || !SO() || !PR()) return { ok: false, why: "the 📏 Sketcher is not open on this page" };
    const { steps, errors } = parse(text); const done = [], fails = errors.slice(), map = NAMES;
    if (!steps.length) return { ok: false, why: "nothing to build", errors: fails, help: HELP };
    if (o.fresh) { await P().newModel(); await wait(400); Object.keys(NAMES).forEach((k) => delete NAMES[k]); }
    for (const s of steps) {
      const err = (why) => fails.push({ line: s.line, why });
      try {
        if (s.op === "shape") {
          const sz = {}; PR().FIELDS[s.shape].forEach(([k]) => { const a = { box: { w: "w", d: "d", h: "h" }, cylinder: { r: "r", h: "h" }, tube: { r: "r", t: "wall", h: "h" }, sphere: { r: "r" }, cone: { r: "r", h: "h", r2: "r2" }, torus: { R: "R", r: "r" } }[s.shape][k]; if (a && s.args[a] != null && Number.isFinite(s.args[a])) sz[k] = s.args[a]; });
          const at = s.args.at ? s.args.at.map((x) => x / 1000) : PR().placeAt(ST().M.v, PR().spanOf(s.shape, sz));
          const sp = PR().specOf(s.shape, sz, at); sp.name = s.name;
          const sid = await SO().create(sp); await idle();
          if (sid == null) { err("the " + s.shape + " was not made"); continue; }
          map[s.name] = sid; done.push(s.line + ": " + s.name + " = " + s.shape); continue;
        }
        const A = solidNamed(map, s.a); if (!A) { err("no solid called \"" + s.a + "\""); continue; }
        let ok = false;
        if (s.op === "combine") { const B = solidNamed(map, s.b); if (!B) { err("no solid called \"" + s.b + "\""); continue; } ok = await SO().combineNow(A.id, B.id, s.mode); }
        else if (s.op === "fillet") ok = await SO().addFeat(A.id, { type: "fillet", radius: String(s.args.size), edges: s.args.edges });
        else if (s.op === "chamfer") ok = await SO().addFeat(A.id, { type: "chamfer", dist: String(s.args.size), edges: s.args.edges });
        else if (s.op === "shell") ok = await SO().addFeat(A.id, { type: "shell", thick: String(s.args.wall), face: s.args.open });
        else if (s.op === "hole") {
          const M = ST().M, x = s.args.at[0] / 1000, y = s.args.at[1] / 1000; let top = -Infinity;   // the solid's surface right above x,y
          M.f.forEach((F) => { if (F.grp !== A.gid || F.loops[0].length !== 3) return; const [a, b, c] = F.loops[0].map((i) => M.v[i]), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-14) return;
            const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, l3 = 1 - l1 - l2;
            if (l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9) top = Math.max(top, l1 * a[2] + l2 * b[2] + l3 * c[2]); });
          if (!Number.isFinite(top)) { err("x,y " + s.args.at.join(",") + " is not over " + s.a); continue; }
          const p = SO().toLocal(A.fr, [s.args.at[0] / 1000, s.args.at[1] / 1000, top]), R = A.fr.R, n = [R[0][2], R[1][2], R[2][2]];
          ok = await SO().addFeat(A.id, { type: "hole", pts: [{ p, n }], dia: String(s.args.d), depth: String(s.args.depth || 10), thru: !!s.args.thru });
        }
        await idle();
        if (!ok) { err((SO().state.err || "OpenCascade could not do it") + ""); continue; }
        done.push(s.line + ": " + s.op + " " + s.a + (s.b ? " " + s.b : ""));
      } catch (e) { err(String(e && e.message || e)); }
    }
    await wait(250); try { const V = ST().V; if (V && V.extents) V.extents(); } catch (e) { /* fine */ }   // the view fits what was built
    return { ok: !fails.length, done, errors: fails, solids: allFacts() };
  }
  /** an ask from the chat (ptapp.js): {do: "sketch_build", script, fresh} | {do: "sketch_state"} */
  async function act(a) {
    if (a.do === "sketch_state") return { ok: true, result: JSON.stringify({ solids: allFacts() }) };
    const r = await run(a.script, { fresh: !!a.fresh && a.fresh !== "false" });
    if (r.why) return { ok: false, why: r.why + (r.errors && r.errors.length ? " - " + r.errors.map((e) => "line " + e.line + ": " + e.why).join("; ") : "") };
    return { ok: true, result: JSON.stringify(r) };
  }
  root.PPAiBuild = Object.assign({}, pure, { run, act, facts, allFacts });
})(typeof window !== "undefined" ? window : globalThis);
