/* bitGen Studio — ext/pushpulldock/ppparams.js (3.303.0): ƒx THE PARAMETERS TABLE of a 📏 Sketcher model (window.PPParams /
 * require()) - docs/FUSION-GAP.md item 10: "named parameters with formulas (the engine reads them), a feature's value typed as one".
 * Tim (10 Dec): "continue next".
 *
 *   ONE table for the whole model (M.params = [{name, expr, note}] - saved with it): width = 40, height = width * 2 + 1cm, wall = 2 …
 *   (a bare number is millimetres; mm / cm / m / in may follow a number; + - * / ( ) and the other names).
 *   ƒx Parameters (the solid's panel) opens it: Name / Expression / its value / Note, ＋ Parameter, 🗑, ✓ Apply = every solid that uses
 *   a name rebuilt in ONE undo step (one that cannot be built = nothing changed, it says which). Renaming a parameter renames it in
 *   every step and formula that uses it. A name no longer used can be deleted; one in use cannot (it says where).
 *   In any length box of a 🧊 panel (Distance, Radius, Offset, ↔ Distance …) type a name or a sum - "width", "height / 2 - wall" -
 *   and the step keeps the formula: change the table and the solid follows. The timeline shows "width (40 mm)".
 *   A solid's own parameters (from the image editor's bodies) still work; the model's table is read first, a solid's own name wins.
 *
 * Pure (Node: scripts/test-pp330300.js): merged(table, own), bodyFor(so, table), resolve(table, B3), uses(body, names), renameIn(body, a,
 *   b), exprOf(text, table, B3), clean(list).
 */
(function (root) {
  "use strict";
  const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,31}$/;
  const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  /** the table tidied: [{name, expr, note}] - names trimmed, empty rows dropped */
  function clean(list) {
    return (Array.isArray(list) ? list : []).map((p) => ({ name: String((p && p.name) || "").trim(), expr: String((p && p.expr) == null ? "" : p.expr).trim(), note: String((p && p.note) || "").slice(0, 120) }))
      .filter((p) => p.name || p.expr);
  }
  /** the model's table + a solid's own parameters (its own name wins) */
  function merged(table, own) {
    const mine = Array.isArray(own) ? own : [], names = new Set(mine.map((p) => p.name));
    return (Array.isArray(table) ? table : []).filter((p) => !names.has(p.name)).concat(mine);
  }
  /** the body the engine plans: its features with the model's table merged into its parameters */
  function bodyFor(so, table) {
    const t = Array.isArray(table) ? table : []; if (!t.length) return so.body;
    return Object.assign({}, so.body, { params: merged(t, so.body.params) });
  }
  /** the table resolved: {values, errors {name: words}, order}; a name that is not a usable name is an error too */
  function resolve(table, B3) {
    const t = clean(table), r = B3.resolveParams(t.map((p) => ({ name: p.name, expr: p.expr || "0" })));
    t.forEach((p) => { if (!NAME.test(p.name)) r.errors[p.name || "(no name)"] = "a name is letters, digits and _ (not starting with a digit)"; else if (!p.expr) r.errors[p.name] = "give it a value or a formula"; });
    const seen = new Set(); t.forEach((p) => { if (seen.has(p.name)) r.errors[p.name] = "named twice"; seen.add(p.name); });
    return r;
  }
  /** the strings of a body's features (deep) */
  function strings(o, out) {
    if (typeof o === "string") out.push(o); else if (Array.isArray(o)) o.forEach((x) => strings(x, out)); else if (o && typeof o === "object") Object.keys(o).forEach((k) => { if (k !== "id" && k !== "name" && k !== "type" && k !== "tool") strings(o[k], out); else if (k === "tool" && o.tool && o.tool.features) strings(o.tool.features, out); });
    return out;
  }
  /** which of `names` a body's steps use (a word in one of their numbers' texts) */
  function uses(body, names) {
    const S = strings((body && body.features) || [], []), out = [];
    (names || []).forEach((n) => { if (!n || !NAME.test(n)) return; const rx = new RegExp("(^|[^A-Za-z0-9_])" + esc(n) + "(?![A-Za-z0-9_])"); if (S.some((s) => rx.test(s))) out.push(n); });
    return out;
  }
  /** `a` renamed to `b` in every number-text of the body's steps (in place) -> how many texts changed */
  function renameIn(body, a, b) {
    const rx = new RegExp("(^|[^A-Za-z0-9_])" + esc(a) + "(?![A-Za-z0-9_])", "g"); let n = 0;
    const walk = (o) => {
      if (Array.isArray(o)) { o.forEach((x, i) => { if (typeof x === "string") { const y = x.replace(rx, "$1" + b); if (y !== x) { o[i] = y; n++; } } else walk(x); }); return; }
      if (!o || typeof o !== "object") return;
      Object.keys(o).forEach((k) => { if (k === "id" || k === "name" || k === "type") return; const x = o[k]; if (typeof x === "string") { const y = x.replace(rx, "$1" + b); if (y !== x) { o[k] = y; n++; } } else walk(x); });
    };
    walk((body && body.features) || []); return n;
  }
  /** a length box's text as a formula of the table's names (kept as typed) | null when it is not one */
  function exprOf(text, table, B3) {
    const s = String(text == null ? "" : text).trim(); if (!s || !/[A-Za-z_]/.test(s.replace(/(\d|\.)\s*(mm|cm|m|in|deg|rad)(?![A-Za-z0-9_])/g, "$1"))) return null;   // only units after numbers: a plain length
    let v; try { v = B3.expr(s, resolve(table, B3).values); } catch (e) { return null; }
    return Number.isFinite(v) ? s : null;
  }
  const pure = { NAME, clean, merged, bodyFor, resolve, uses, renameIn, exprOf };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const H = () => root.H3PushPull, S = () => root.PPSolid, B3 = () => root.Body3D, $ = (id) => doc.getElementById(id);
  const msg = (t) => { try { H().msg(t); } catch (e) { /* not booted */ } };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const model = () => { const h = H(); return h && h.state ? h.state.M : null; };
  let pending = null, draft = null, panelErr = "";
  /** the table in use now (while ✓ Apply builds: the new one) */
  function table() { if (pending) return pending; const M = model(); return M && Array.isArray(M.params) ? M.params : []; }
  const fmtLen = (mm) => { const G = root.PPGeo; return G && G.fmtLen ? G.fmtLen(mm / 1000) : mm + " mm"; };
  /** a number-text for the panels / timeline: a plain number as a length; a formula as "width (40 mm)" */
  function show(x) {
    const n = Number(x); if (x !== "" && x != null && Number.isFinite(n)) return fmtLen(n);
    let v = null; try { v = B3().expr(String(x), resolve(table(), B3()).values); } catch (e) { v = null; }
    return String(x) + (v == null || !Number.isFinite(v) ? " (?)" : " (" + fmtLen(v) + ")");
  }
  /** ✓ Apply: the new table -> every solid using a name (old or new) rebuilt; one undo step -> Promise<true | false> */
  function apply(list, renames) {
    const h = H(), st = S(), M = model(); if (!h || !st || !M || !B3()) return Promise.resolve(false);
    const t = clean(list), r = resolve(t, B3()), bad = Object.keys(r.errors);
    if (bad.length) { panelErr = bad.map((n) => n + ": " + r.errors[n]).join("; "); paint(); return Promise.resolve(false); }
    const before = h.snapshot(), old = table(), names = [...new Set(old.map((p) => p.name).concat(t.map((p) => p.name)))];
    // renames: in every solid's steps first (on the live model - put back from `before` if the build fails)
    const ren = (renames || []).filter(([a, b]) => a && b && a !== b);
    (M.solids || []).forEach((so) => ren.forEach(([a, b]) => renameIn(so.body, a, b)));
    // a deleted name still in use: refused
    const gone = old.map((p) => p.name).filter((n) => !t.some((p) => p.name === n) && !ren.some(([a]) => a === n));
    const still = (M.solids || []).map((so) => [so, uses(so.body, gone)]).filter(([, u]) => u.length);
    const unrename = () => (M.solids || []).forEach((so) => ren.slice().reverse().forEach(([a, b]) => renameIn(so.body, b, a)));
    if (still.length) { unrename(); panelErr = still.map(([so, u]) => u.join(", ") + " is used by " + so.name).join("; ") + " - change those steps first"; paint(); return Promise.resolve(false); }
    const todo = (M.solids || []).filter((so) => uses(so.body, names).length);
    pending = t;
    return Promise.all(todo.map((so) => st.buildMesh(so).then((res) => { if (res.errors && res.errors.length) throw new Error(so.name + ": " + res.errors.map((e) => e.msg).join("; ")); return [so, res]; })))
      .then((L) => {
        L.forEach(([so, res]) => st.placeMesh(M, so, res.mesh));
        if (t.length) M.params = t; else delete M.params;
        h.commit("parameters", before); panelErr = ""; draft = null;
        msg("ƒx parameters applied - " + (todo.length ? todo.length + " solid" + (todo.length > 1 ? "s" : "") + " rebuilt" : "nothing uses them yet") + " · ↶ to undo");
        return true;
      })
      .catch((e) => { unrename(); panelErr = "not applied - " + (e.message || e) + " (nothing changed)"; return false; })
      .finally(() => { pending = null; paint(); if (st.paint) st.paint(); });
  }

  /* ---------------- the panel */
  function css() {
    if ($("ppParamsCss")) return;
    const s = doc.createElement("style"); s.id = "ppParamsCss";
    s.textContent = "#ppParams{position:absolute;right:calc(252px + var(--ppSecW,0px));top:8px;z-index:7;width:430px;max-height:calc(100% - 16px);overflow:auto;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:6px 8px;font-size:12px}"
      + "#ppParams .ph{font-weight:600;color:var(--tiger,#f59e2c);margin:0 0 6px}#ppParams table{width:100%;border-collapse:collapse}#ppParams td{padding:2px 2px}#ppParams input{width:100%;font-size:11px;padding:1px 3px;box-sizing:border-box}"
      + "#ppParams .v{color:var(--dim,#999);white-space:nowrap}#ppParams .bad{color:#ff8a7a}#ppParams .sb{display:flex;gap:4px;margin-top:6px}#ppParams .sw{color:var(--dim,#999);margin:4px 0}";
    doc.head.appendChild(s);
  }
  function open() { draft = table().map((p) => Object.assign({ was: p.name }, p)); panelErr = ""; paint(); }
  function close() { draft = null; panelErr = ""; const b = $("ppParams"); if (b) b.remove(); }
  function paint() {
    const host = $("ppView"); if (!draft || !host) { const b = $("ppParams"); if (b && !draft) b.remove(); return; }
    css(); let b = $("ppParams"); if (!b) { b = el("div"); b.id = "ppParams"; b.setAttribute("data-ownkeys", "1"); host.appendChild(b); }
    b.innerHTML = ""; b.appendChild(el("div", "ph", "ƒx Parameters - the whole model"));
    const r = resolve(draft, B3()), tb = el("table"), hd = el("tr");
    ["Name", "Expression", "=", "Note", ""].forEach((t) => hd.appendChild(el("td", "v", t))); tb.appendChild(hd);
    draft.forEach((p, i) => {
      const tr = el("tr"), inp = (k, ph) => { const x = el("input"); x.type = "text"; x.value = p[k] || ""; x.placeholder = ph; x.dataset.k = k; x.dataset.i = String(i); x.onchange = () => { p[k] = x.value; panelErr = ""; paint(); }; const td = el("td"); td.appendChild(x); return td; };
      tr.appendChild(inp("name", "width")); tr.appendChild(inp("expr", "40 or width*2"));
      const v = r.values[p.name], er = r.errors[p.name || "(no name)"];
      tr.appendChild(el("td", er ? "v bad" : "v", er ? "⚠ " + er : v != null ? fmtLen(v) : ""));
      tr.appendChild(inp("note", ""));
      const td = el("td"), del = el("button", "ghost", "🗑"); del.type = "button"; del.title = "Delete this parameter (not while a step uses it)"; del.onclick = () => { draft.splice(i, 1); paint(); }; td.appendChild(del); tr.appendChild(td);
      tb.appendChild(tr);
    });
    b.appendChild(tb);
    const sb = el("div", "sb"), btn = (t, title, fn, cls) => { const x = el("button", cls || "ghost", t); x.type = "button"; x.title = title; x.onclick = fn; sb.appendChild(x); return x; };
    btn("＋ Parameter", "A new named value", () => { let k = 1; while (draft.some((p) => p.name === "p" + k)) k++; draft.push({ name: "p" + k, expr: "10", note: "" }); paint(); }).dataset.act = "add";
    btn("✓ Apply", "Every solid using a name is rebuilt - one undo step", () => apply(draft.map(({ name, expr, note }) => ({ name, expr, note })), draft.filter((p) => p.was && p.was !== p.name).map((p) => [p.was, p.name])), "ok").dataset.act = "apply";
    btn("✕ Close", "Close without applying", close).dataset.act = "close";
    b.appendChild(sb);
    if (panelErr) b.appendChild(el("div", "v bad", "⚠ " + panelErr));
    b.appendChild(el("div", "sw", "A bare number is mm (40), or 4cm, 1.5in; + - * / ( ) and other names. In a 🧊 panel's length box type a name or a sum (width / 2) - the step follows the table."));
  }
  /** the solid panel's button (ppsolid paint) */
  function button(bb) {
    const x = el("button", "ghost", "ƒx Parameters"); x.type = "button"; x.dataset.params = "1";
    x.title = "The model's named values - type a name (width) in any length box of a 🧊 panel; change it here and every solid using it follows";
    x.onclick = () => (draft ? close() : open()); bb.appendChild(x);
  }
  root.PPParams = Object.assign({}, pure, { table, show, apply, open, close, paint, button, isOpen: () => !!draft, draft: () => draft,
    exprNow: (text) => exprOf(text, table(), B3()), bodyNow: (so) => bodyFor(so, table()) });
})(typeof window !== "undefined" ? window : globalThis);
