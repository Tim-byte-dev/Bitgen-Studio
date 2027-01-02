/* bitGen Studio — ext/pushpulldock/pplabref.js (3.607.0): WHICH PART IS MEANT, in 💨 Tests (window.PPLabRef / require(); pure).
 * An independent check of a drawing (Tim, 2 Jan 2027) found that the stress test knew its parts by NAME. A group and one of its parts often have the same name (100 times in that drawing), and the group was
 * always taken, even when the one part had been clicked. Now a part is known by its number, which stays when it is renamed:
 *   {s: number of a part, t: its name}   {c: number of a group, t}   {g: number of a loose shape, t}   {f: [faces], t}   and, in older drawings, a plain name
 *   read(M, x) -> {k: part | group | loose | faces, ref, t, gids: [what is tested], parts: [their names]}  |  {k: "two", t, ways: [..]} a name that means more than one thing  |  {k: "gone", t}
 *   renew(M, x) -> the same reference by number, where a name can only mean one thing      of(M) -> everything that can be chosen [{t, ref, n}]      key(x) -> text, the same for the same thing */
(function (root) {
  "use strict";
  /** a group with all that is below it -> its parts */
  function inside(M, id) { const C = M.comps || [], S = M.solids || [], ids = new Set([id]); for (let n = -1; n !== ids.size;) { n = ids.size; C.forEach((c) => { if (ids.has(c.parent)) ids.add(c.id); }); } const so = new Set(C.filter((c) => ids.has(c.id)).flatMap((c) => c.solids || [])); return S.filter((s) => so.has(s.id)); }
  const part = (s) => ({ k: "part", ref: { s: s.id, t: s.name }, t: s.name, gids: [s.gid], parts: [s.name] }), group = (M, c) => { const L = inside(M, c.id); return { k: "group", ref: { c: c.id, t: c.name }, t: c.name, gids: L.map((s) => s.gid), parts: L.map((s) => s.name) }; }, loose = (g) => ({ k: "loose", ref: { g: g.id, t: g.name }, t: g.name, gids: [g.id], parts: [g.name] });
  const key = (x) => (typeof x === "string" ? "name:" + x : !x ? "" : x.s != null ? "s:" + x.s : x.c != null ? "c:" + x.c : x.g != null ? "g:" + x.g : "f:" + (x.f || []).join()), same = (a, b) => key(a) === key(b);
  function read(M, x) {
    const S = M.solids || [], C = M.comps || [], G = (M.g || []).filter((g) => !g.solid), no = { k: "gone", t: typeof x === "string" ? x : (x && x.t) || "?" }; if (!x) return no;
    if (x.f) return { k: "faces", ref: x, t: x.t, gids: [], parts: [x.t] }; if (x.s != null) { const s = S.find((q) => q.id === x.s); return s ? part(s) : no; } if (x.c != null) { const c = C.find((q) => q.id === x.c), r = c && group(M, c); return r && r.gids.length ? r : no; } if (x.g != null) { const g = G.find((q) => q.id === x.g); return g ? loose(g) : no; }
    const n = String(x), L = C.filter((c) => c.name === n).map((c) => group(M, c)).filter((r) => r.gids.length).concat(S.filter((s) => s.name === n).map(part), G.filter((g) => g.name === n).map(loose)), ways = [], had = new Set();
    L.forEach((r) => { const k = r.gids.slice().sort((a, b) => a - b).join(); if (!had.has(k)) { had.add(k); ways.push(r); } });   // a group of one part is that part: nothing to ask
    return !ways.length ? no : ways.length === 1 ? ways[0] : { k: "two", t: n, ways };
  }
  const renew = (M, x) => { if (typeof x !== "string" || !x) return x; const r = read(M, x); return r.ref || x; };
  function of(M) { const C = (M.comps || []).map((c) => group(M, c)).filter((r) => r.gids.length); return C.concat((M.solids || []).map(part), (M.g || []).filter((g) => !g.solid && g.name).map(loose)).map((r) => ({ t: (r.k === "group" ? "⚙ " + r.t + (r.parts.length === 1 ? "" : " (" + r.parts.length + " parts)") : r.t), ref: r.ref, n: r.parts.length })); }
  /** what a reading is called on the panel, and all of it in words */
  const label = (r) => (r.k === "group" && r.parts.length > 1 ? "⚙ " + r.t + " · " + r.parts.length + " parts" : r.k === "gone" ? r.t + " (not in the model)" : r.k === "two" ? r.t + " ?" : r.t), words = (r) => (r.k === "group" ? "The group " + r.t + ": " + r.parts.slice(0, 12).join(", ") + (r.parts.length > 12 ? " and " + (r.parts.length - 12) + " more" : "") : r.k === "part" ? "The one part " + r.t : r.k === "two" ? r.t + " is the name of " + r.ways.map((w) => (w.k === "group" ? "a group of " + w.parts.length + " parts" : w.k === "part" ? "one part" : "a loose shape")).join(" and of ") : label(r));
  const API = { read, renew, of, key, same, label, words, inside }; if (typeof module !== "undefined" && module.exports) module.exports = API; else root.PPLabRef = API;
})(typeof window !== "undefined" ? window : globalThis);
