/* bitGen Studio — ext/pushpulldock/pplayers.js (3.566.0): A HOUSE IN ITS LAYERS (window.PPLayers / require()) + the 🏗 docker.
 *
 * Tim: "draw this house in sketcher ... use pattern for bricks, draw the frame with the noggins, lintels etc. show load
 * bearing walls ... roof ... gutters, downpipes, foundation, footings, ceilings ... insulation, gyprock".
 *
 * A.lay = {on, off: [keys]}: the building drawn as what it is made of, each part on its own switch:
 *   slab (floors, slabs, footings) · frame (studs, plates, noggings, lintels) · rframe (rafters / trusses) · roof (the sheets
 *   or tiles) · eaves (fascia, soffit, gutters, downpipes) · wrap · skin (brick, cladding) · insul (batts in the walls and
 *   over the ceilings) · lining (plasterboard, wall tiles) · ceil · open (doors + windows) · trims (skirting, cornice,
 *   architraves) · floor (tiles, carpet) · lights · fit (cupboards, furniture, switches ...)
 * A wall's layers are its wall type's (ppwalltype.js); a wall without one is a brick veneer outside, a stud wall inside, as
 * thick as it is drawn. STAGES = the order a house goes up in.
 * LOAD-BEARING: R.lb = {edge: true | false} is what you say; without it: a wall under a storey above, an outside wall of a
 * room with a roof, and - under rafters, not trusses - the inside wall nearest the ridge that runs along it. A.struct.bear
 * draws them red (studs, wall tops, the floor plan). A guide: only the engineer's drawings say which wall may go.
 * Node: scripts/test-house566.js (with globalThis.polygonClipping). */
(function (root) {
  "use strict";
  const PC = () => (root.PPClip ? root.PPClip.wrap(root.polygonClipping) : root.polygonClipping || null), WT = () => root.PPWallType;
  const RED = "#d4553a";
  const LAYERS = [["slab", "Slab + footings"], ["frame", "Wall frames + lintels"], ["rframe", "Roof frame"], ["roof", "Roof covering"], ["eaves", "Fascia, eaves, gutters, downpipes"], ["wrap", "Wrap"], ["open", "Doors + windows"], ["skin", "Brick / cladding"],
    ["insul", "Insulation"], ["lining", "Plasterboard"], ["ceil", "Ceilings"], ["trims", "Skirting, cornice, architraves"], ["floor", "Floor coverings"], ["lights", "Lights"], ["fit", "Cupboards, furniture, fittings"]];
  const KEYS = LAYERS.map((l) => l[0]);
  const STAGES = [["Slab + footings", ["slab"]], ["Wall frames", ["frame"]], ["Roof frame", ["rframe"]], ["Roof, gutters", ["roof", "eaves"]], ["Wrap, doors + windows", ["wrap", "open"]], ["Brickwork", ["skin"]], ["Insulation", ["insul"]], ["Plasterboard + ceilings", ["lining", "ceil"]], ["Fit-out", ["trims", "floor", "lights", "fit"]]];
  function clean(o) { return o && typeof o === "object" ? { on: !!o.on, off: KEYS.filter((k) => Array.isArray(o.off) && o.off.includes(k)) } : { on: false, off: [] }; }
  /** what is switched off as a test, null = the building is drawn whole */
  const gate = (A) => (A && A.lay && A.lay.on ? (k) => !(A.lay.off || []).includes(k) : null);
  /** the first n stages of the build (1 .. STAGES.length) */
  function stage(A, n) { const yes = new Set(STAGES.slice(0, n).flatMap((s) => s[1])); A.lay = { on: true, off: KEYS.filter((k) => !yes.has(k)) }; return A.lay; }
  /** the stage the switches stand at, 0 = none of them */
  function stageOf(A) { if (!A || !A.lay || !A.lay.on) return 0; for (let n = 1; n <= STAGES.length; n++) { const yes = new Set(STAGES.slice(0, n).flatMap((s) => s[1])); if (KEYS.every((k) => yes.has(k) === !(A.lay.off || []).includes(k))) return n; } return 0; }

  /* ---- the walls, layer by layer */
  const KIND = { brick: "skin", block: "skin", concrete: "skin", stone: "skin", weatherboard: "skin", fibre: "skin", metal: "skin", render: "skin", wrap: "wrap", batten: "wrap", board: "insul", insul: "insul", tiles: "lining", plaster: "lining", wetboard: "lining" };
  const typeOf = (A, R, i, kind) => { const W = WT(); if (!W) return null; const id = R.wt && R.wt[i]; return (id && W.find(A, id)) || W.BUILTIN.find((t) => t.id === (kind === "int" ? "stud" : "veneer")); };
  /** where the frame stands across a wall: how far its middle is from the wall's middle (+ = into the room) */
  function frameAt(A, R, i, T, kind) {
    const t = R.wt && R.wt[i] && WT() ? WT().find(A, R.wt[i]) : null, use = t || (A.lay && A.lay.on ? typeOf(A, R, i, kind) : null); if (!use) return 0;
    const S = WT().section(use), k = S.findIndex((x) => x.k === "timber" || x.k === "steel"); if (k < 0) return 0;
    const tot = WT().total(use), f = (S[k].from + S[k].to) / 2 / tot; return (f - 0.5) * T;
  }
  /** the depth of a typed wall's frame layer (m), 0 = none said */
  function frameDepth(A, R, i) { const t = R.wt && R.wt[i] && WT() ? WT().find(A, R.wt[i]) : null, x = t && t.layers.find((l) => l.k === "timber" || l.k === "steel"); return x ? x.t : 0; }
  const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  /** every layer of every wall -> [{layer, col, W: [{poly, z0, z1}]}] */
  function strips(A, H, hid, show) {
    const by = new Map(), put = (layer, col, poly, z0, z1) => { if (!show(layer)) return; const k = layer + "|" + col; if (!by.has(k)) by.set(k, { layer, col, W: [] }); by.get(k).W.push({ poly, z0, z1 }); };
    A.rooms.forEach((R) => H.mitreQuads(R).forEach((q) => {
      if (hid("room:" + R.id + ":wall:" + q.i)) return;
      const kind = H.wallKind(A, R, q.i), T = typeOf(A, R, q.i, kind); if (!T) return;
      const S = WT().section(T), tot = WT().total(T), [lS, lE, rE, rS] = q.quad, z1 = R.z + H.minTop(R, q.i), fr = S.findIndex((x) => x.k === "timber" || x.k === "steel"), typed = !!(R.wt && R.wt[q.i]);
      S.forEach((x, n) => {
        let layer = KIND[x.k]; if (x.k === "render" && n > 0) layer = "lining"; if (x.ins) layer = "insul"; if (!layer) return;
        if (kind === "int" && layer === "lining" && fr >= 0 && n < fr) return;        // the other room draws its own side
        let a = x.from / tot, b = x.to / tot; if (x.ins) { const d = (b - a) * 0.09; a += d; b -= d; }        // the batts a little thinner than the studs: both are seen
        const ext = (R.wext && R.wext[q.i]) || (typed ? WT().outerCol(T) || A.ext : A.ext);
        const col = layer === "insul" ? WT().LAYERS.insul.col : n === 0 && layer === "skin" ? ext : layer === "lining" && n === S.length - 1 ? H.wallCol(R, q.i) : x.col || "#cccccc";
        const poly = [lerp(rS, lS, b), lerp(rE, lE, b), lerp(rE, lE, a), lerp(rS, lS, a)]; put(layer, col, poly, R.z + (x.ins ? 0.035 : 0), z1 - (x.ins ? 0.035 : 0));
      });
    }));
    // where a wall goes on thicker or thinner, the plasterboard turns the step
    A.rooms.forEach((R) => { const E = H.edgesOf(R), n = E.length; if (!R.closed) return; E.forEach((e, i) => { const f = E[(i + 1) % n], h0 = H.tw(R, e.i) / 2, h1 = H.tw(R, f.i) / 2; if (Math.abs(h0 - h1) < 0.012 || Math.abs(e.u[0] * f.u[1] - e.u[1] * f.u[0]) > 0.02 || (R.gone || []).includes(e.i) || (R.gone || []).includes(f.i) || hid("room:" + R.id + ":wall:" + f.i)) return;
      const nl = [-e.u[1], e.u[0]], d = h0 > h1 ? 1 : -1, P = (y, x) => [e.b[0] + nl[0] * y + e.u[0] * x, e.b[1] + nl[1] * y + e.u[1] * x], a = Math.min(h0, h1) - 0.01, b = Math.max(h0, h1); put("lining", H.wallCol(R, f.i), [P(a, -0.001 * d), P(b, -0.001 * d), P(b, 0.01 * d), P(a, 0.01 * d)], R.z, R.z + H.minTop(R, f.i)); }); });
    return [...by.values()];
  }
  const area2 = (P) => { let s = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; }); return s / 2; };
  const ring = (P) => { const r = (area2(P) < 0 ? P.slice().reverse() : P).map((p) => [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6]); r.push(r[0].slice()); return r; };
  /** walls of one layer as one solid, the openings cut through them */
  function solid(W, O, col, tag, out) {
    const pc = PC(); if (!pc || !W.length) return;
    const zs = [...new Set(W.flatMap((w) => [w.z0, w.z1]).concat(O.flatMap((I) => [I.z0, I.z1])).map((z) => Math.round(z * 1e6) / 1e6))].sort((a, b) => a - b), F = [];
    for (let k = 0; k + 1 < zs.length; k++) {
      const a = zs[k], b = zs[k + 1], ws = W.filter((w) => w.z0 <= a + 1e-6 && w.z1 >= b - 1e-6); let U = [];
      if (ws.length) try { U = pc.union.apply(null, ws.map((w) => [ring(w.poly)])); const os = O.filter((I) => I.z0 <= a + 1e-6 && I.z1 >= b - 1e-6); if (os.length && U.length) U = pc.difference.apply(null, [U].concat(os.map((I) => [ring(I.rect)]))); } catch (e) { U = ws.map((w) => [ring(w.poly)]); }
      F.push(U.map((g) => g.map((r) => straight(r))));
    }
    F.forEach((U, k) => U.forEach((g) => g.forEach((r) => { for (let j = 0; j + 1 < r.length; j++) { const p = r[j], q = r[j + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-7) continue;
      out.polys.push({ rings: [[[p[0], p[1], zs[k]], [q[0], q[1], zs[k]], [q[0], q[1], zs[k + 1]], [p[0], p[1], zs[k + 1]]]], n: [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0], col, tag, layer: "main" });
      out.lines.push([[p[0], p[1], zs[k]], [p[0], p[1], zs[k + 1]]]); } })));
    for (let k = 0; k < zs.length; k++) {
      const lo = k ? F[k - 1] : [], hi = k < F.length ? F[k] : [], top = lo.length ? (hi.length ? pc.difference(lo, hi) : lo) : [], bot = hi.length ? (lo.length ? pc.difference(hi, lo) : hi) : [], z = zs[k];
      top.forEach((g) => out.polys.push({ rings: g.map((r) => r.slice(0, -1).map((p) => [p[0], p[1], z])), n: [0, 0, 1], col, tag, layer: "main" })); bot.forEach((g) => out.polys.push({ rings: g.map((r) => r.slice(0, -1).map((p) => [p[0], p[1], z]).reverse()), n: [0, 0, -1], col, tag, layer: "main" }));
      [top, bot].forEach((G) => G.forEach((g) => g.forEach((r) => { for (let j = 0; j + 1 < r.length; j++) out.lines.push([[r[j][0], r[j][1], z], [r[j + 1][0], r[j + 1][1], z]]); })));
    }
  }
  /** a closed ring without the points on a straight run */
  function straight(r) { const P = r.slice(0, -1), n = P.length, out = P.filter((b, i) => { const a = P[(i - 1 + n) % n], c = P[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L > 1e-5; }); if (out.length < 3) return r; out.push(out[0].slice()); return out; }
  function walls(A, out, hid, H) {
    const show = gate(A) || (() => true), O = (A.ops || []).map((op) => H.opInfo(A, op)).filter((I) => I && I.z1 > I.z0 + 1e-4);
    strips(A, H, hid, show).forEach((g) => solid(g.W, O, g.col, { ak: "wall", room: null, layer: g.layer }, out));
    if (show("lining")) O.filter((I) => I.op.kind === "opening" && !hid("op:" + I.op.id)).forEach((I) => { const c = H.wallCol(I.R, I.op.edge), B = (a, b, za, zb) => H.box(I.o, I.u, I.nl, a, b, -I.T / 2, I.T / 2, za, zb, c, { ak: "op", id: I.op.id }, out);       // an opening without a door: its sides and top lined
      B(I.x0, I.x0 + 0.01, I.z0, I.z1); B(I.x1 - 0.01, I.x1, I.z0, I.z1); B(I.x0, I.x1, I.z1 - 0.01, I.z1); });
    if (show("insul")) A.rooms.forEach((R) => { if (!R.closed || !R.ceilOn || hid("room:" + R.id) || !(A.roofs || []).some((rf) => rf.rooms.includes(R.id)) || H.outdoor(R)) return;       // batts over the ceilings
      const lo = Math.min(...A.roofs.filter((rf) => rf.rooms.includes(R.id)).map((rf) => (rf.type === "flat" || rf.type === "follow" ? 0.2 : R.t * Math.tan((rf.pitch || 0) * Math.PI / 180)))), th = Math.max(0.05, Math.min(0.18, lo * 0.9));       // as thick as the roof leaves room for at the walls
      H.prism(H.interior(R), R.z + R.h + 0.005, R.z + R.h + th, WT().LAYERS.insul.col, { ak: "room", id: R.id, part: "ceil" }, out); });
  }

  /* ---- load-bearing walls */
  function autoBearing(A, R, i, H) {
    const e = H.edgesOf(R)[i]; if (!e || e.L < 0.05 || (R.gone || []).includes(i)) return false;
    const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], up = A.rooms.filter((Q) => Q.closed && Math.abs(Q.z - R.z - R.h) < 0.6);
    if (up.some((Q) => H.edgesOf(Q).some((f) => f.L > 0.3 && !(Q.gone || []).includes(f.i) && Math.abs(f.u[0] * e.u[1] - f.u[1] * e.u[0]) < 0.02 && H.segDist([(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], e.a, e.b).d < 0.1))) return true;
    const rfs = (A.roofs || []).filter((rf) => rf.rooms.includes(R.id)), out = H.wallKind(A, R, i) === "ext";
    if (out) return rfs.length > 0 || up.some((Q) => H.inPoly(mid, Q.pts));
    return rfs.some((rf) => { if (rf.type === "flat" || rf.type === "follow" || (rf.fr && rf.fr.kind && rf.fr.kind !== "rafters")) return false; const F = H.roofFrame(A, rf); if (!F || F.D < 5) return false;
      const x = (p) => (p[0] - F.o[0]) * F.V[0] + (p[1] - F.o[1]) * F.V[1]; return e.L > 1.5 && Math.abs(e.u[0] * F.U[1] - e.u[1] * F.U[0]) < 0.05 && Math.abs(x(mid) - F.D / 2) < F.D / 5; });
  }
  const bearing = (A, R, i, H) => (R.lb && R.lb[i] != null ? !!R.lb[i] : autoBearing(A, R, i, H));
  const shown = (A) => !!(A.struct && A.struct.bear);
  /** the red strips on the tops of the walls that carry load */
  function mark(A, out, hid, H) {
    if (!shown(A)) return;
    A.rooms.forEach((R) => H.wallQuads(R).forEach((q) => { if (hid("room:" + R.id + ":wall:" + q.i) || !bearing(A, R, q.i, H)) return; const z = R.z + H.minTop(R, q.i); H.prism(q.quad, z + 0.003, z + 0.012, RED, { ak: "wall", room: null, layer: "bearing" }, out); }));
  }
  const api = { LAYERS, KEYS, STAGES, RED, clean, gate, stage, stageOf, typeOf, frameAt, frameDepth, strips, solid, walls, autoBearing, bearing, shown, mark };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = api; root.PPLayers = api; return; }
  root.PPLayers = api;

  /* ---------------- the 🏗 Build layers docker */
  const doc = root.document, $ = (id) => doc.getElementById(id), HP = () => root.H3PushPull;
  const ls = { get: (k) => { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* fine */ } } };
  const isOn = () => ls.get("pp.layers") === "1";
  function edit(label, fn) {
    const h = HP(); if (!h || !h.state.M) return; const before = h.snapshot ? h.snapshot() : null;
    if (!h.state.M.arch) h.state.M.arch = root.PPArch.empty();
    fn(h.state.M.arch); if (h.commit) h.commit(label, before); if (h.state.A) h.state.A.rebuild(); paint();
  }
  function mount() {
    const main = $("ppMain"), props = $("ppProps"); if (!main || !props) return null;
    let box = $("ppLY"); if (box) return box;
    box = doc.createElement("div"); box.id = "ppLY"; box.className = "off"; box.setAttribute("aria-label", "Build layers"); main.insertBefore(box, props.parentNode === main ? props : null);
    const st = doc.createElement("style");
    st.textContent = "#ppLY{width:230px;flex:none;overflow:auto;font-size:11px;border-left:1px solid var(--line,#444);padding:4px 6px 10px}#ppLY.off{display:none}#ppLY label{display:flex;gap:6px;align-items:center;padding:2px 0;cursor:pointer}"
      + "#pushpulldock.ppnarrow #ppLY{position:absolute;right:0;top:0;bottom:0;z-index:6;background:var(--panel,#1f1c17);box-shadow:-6px 0 18px #0006;max-width:70%}"
      + "#ppLY .lyh{font-weight:600;color:var(--tiger,#f59e2c);margin:2px 0 4px;display:flex;align-items:center}#ppLY .lyh span{flex:1}#ppLY .lyx{padding:0 3px;background:none;border:0;color:inherit;cursor:pointer}#ppLY .lys{display:flex;gap:3px;margin:4px 0}#ppLY .lys select{flex:1;min-width:0;font-size:11px}#ppLY .lys button{font-size:11px;padding:1px 7px}#ppLY .hint{color:var(--dim,#9a917f);margin-top:6px;line-height:1.35}#ppLY i{width:9px;height:9px;border-radius:2px;background:" + RED + ";display:inline-block}";
    doc.head.appendChild(st);
    const bar = $("ppBar"), after = $("ppWTBtn") || $("ppCut");
    if (bar && !$("ppLYBtn")) { const b = doc.createElement("button"); b.className = "ghost gbtn"; b.id = "ppLYBtn"; b.type = "button"; b.textContent = "🏗 Build layers"; b.title = "The building in its layers: slab, frame, roof frame, roof, wrap, brick, insulation, plasterboard … each on or off, or stage by stage - and the load-bearing walls in red"; b.onclick = () => toggle(); if (after && after.parentNode === bar) after.after(b); else bar.appendChild(b); }
    return box;
  }
  function toggle(on) { ls.set("pp.layers", (on == null ? !isOn() : !!on) ? "1" : "0"); paint(); const h = HP(); if (h && h.state && h.state.V) setTimeout(() => { try { h.state.V.size(); } catch (e) { /* fine */ } }, 30); }
  function el(t, c, x) { const e = doc.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function paint() {
    const box = mount(); if (!box) return; const on = isOn(), b = $("ppLYBtn"); box.classList.toggle("off", !on); if (b) b.classList.toggle("on", on); if (!on) return;
    const h = HP(), A = (h && h.state && h.state.M && h.state.M.arch) || {}, L = clean(A.lay), n = stageOf(A); box.textContent = "";
    const hd = el("div", "lyh"); hd.appendChild(el("span", "", "🏗 Build layers")); const x = el("button", "lyx", "✕"); x.type = "button"; x.title = "Close"; x.onclick = () => toggle(false); hd.appendChild(x); box.appendChild(hd);
    const chk = (id, text, v, fn, red) => { const l = el("label"), i = el("input"); i.type = "checkbox"; i.id = id; i.checked = v; i.onchange = () => fn(i.checked); l.appendChild(i); if (red) l.appendChild(el("i")); l.appendChild(el("span", "", text)); box.appendChild(l); };
    chk("ppLyOn", "Draw it in layers", L.on, (v) => edit("layers", (Ar) => { Ar.lay = Object.assign(clean(Ar.lay), { on: v }); }));
    const r = el("div", "lys"), s = el("select"), go = (k) => edit("build stage", (Ar) => { if (k > 0) stage(Ar, Math.min(STAGES.length, k)); else Ar.lay = { on: false, off: [] }; });
    s.id = "ppLyStage"; s.title = "The build, stage by stage"; [["0", L.on && !n ? "(your own choice)" : "The finished building"]].concat(STAGES.map((q, i) => [String(i + 1), (i + 1) + " · " + q[0]])).forEach(([v, t]) => { const o = el("option", "", t); o.value = v; s.appendChild(o); }); s.value = String(n); s.onchange = () => go(+s.value);
    const p = el("button", "", "◀"), q = el("button", "", "▶"); p.type = q.type = "button"; p.id = "ppLyPrev"; q.id = "ppLyNext"; p.title = "The stage before"; q.title = "The next stage"; p.onclick = () => go(Math.max(1, (n || 1) - 1)); q.onclick = () => go(n + 1); q.disabled = n === STAGES.length; p.disabled = n < 2; r.appendChild(p); r.appendChild(s); r.appendChild(q); box.appendChild(r);
    LAYERS.forEach(([k, t]) => chk("ppLy_" + k, t, !L.off.includes(k), (v) => edit("layers", (Ar) => { const c = clean(Ar.lay); c.on = true; c.off = v ? c.off.filter((z) => z !== k) : c.off.concat([k]); Ar.lay = clean(c); })));
    chk("ppLyBear", "Load-bearing walls in red", shown(A), (v) => edit("load-bearing walls", (Ar) => { Ar.struct = Object.assign(root.PPStruct.cleanStruct(Ar.struct), { bear: v }); }), true);
    const pl = (k, v) => edit("floor plan", (Ar) => { Ar.struct = Object.assign(root.PPStruct.cleanStruct(Ar.struct), { [k]: v }); });
    box.appendChild(el("div", "lyh", "📐 On the floor plan"));
    chk("ppLyPlanW", "The walls' layers + their legend", !(A.struct && A.struct.planLayers === false), (v) => pl("planLayers", v)); chk("ppLyPlanR", "The roof's lines: eaves, ridges, hips, valleys", !!(A.struct && A.struct.planRoof), (v) => pl("planRoof", v));
    box.appendChild(el("div", "hint", "A wall's layers are its wall type's (🧱 Wall types). Load-bearing is worked out from the roof's frame and the storey above; a picked wall's panel lets you say it yourself. A guide - before a wall comes out, ask an engineer."));
  }
  let was = null;                                                         // another model, an undo: the docker follows
  setInterval(() => { const h = HP(); if (!$("ppMain")) return; if (!$("ppLY")) { paint(); return; } if (!isOn()) return; const A = h && h.state && h.state.M && h.state.M.arch, k = JSON.stringify([A && A.lay, A && A.struct && [A.struct.bear, A.struct.planLayers, A.struct.planRoof]]); if (k !== was) { was = k; paint(); } }, 500);
  api.toggle = toggle; api.paint = paint;
})(typeof window !== "undefined" ? window : globalThis);
