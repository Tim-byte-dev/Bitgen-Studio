/* ext/codedock/cdflow.js — 3.492.0: a sketch's CODE AS A FLOW CHART (window.H3Flow; pure - Node tests require it).
 * Tim (21 Dec, picked with the wiring in 3.483.0): "make the code docker more visual for programming … code as a flow chart".
 *   parse(text) -> { fns: [{ name, line, end, body: [node] }] } - the file's functions (top level and inside namespaces; a class's own
 *     methods are left out), each body as nodes, every node with the lines it covers (l1 - l2):
 *       do (a run of plain statements, one box) · call (a statement that calls a function of the sketch - ↗ goes to it) ·
 *       if (cond, then, else - an else-if chain is an if inside else) · loop (for / while: cond, body) · dowhile (body, cond) ·
 *       switch (expr, cases [{ label, body }]) · end (return / break / continue)
 *   svg(fn, opts) -> the chart: a start, the boxes top to bottom, decisions as diamonds (yes down / no to the right), loops with their
 *     way back; every box <g class="fnode" data-l1 data-l2> so the page can link it to the code. loop() ends in "↺ again".
 *   nodeAt(fn, line) -> the smallest node holding that line (the caret's box).
 * Masking first: comments and the insides of strings become spaces, so a brace or "if" in a comment or a string never counts. */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const KW = new Set(["if", "for", "while", "switch", "do", "else", "return", "break", "continue", "case", "default", "sizeof", "catch", "goto"]);

  /** the text with comments and string / char contents turned to spaces (newlines kept - offsets and lines stay the same) */
  function mask(t) {
    const s = String(t || "").split(""); let i = 0; const n = s.length;
    while (i < n) {
      const c = s[i], d = s[i + 1];
      if (c === "/" && d === "/") { while (i < n && s[i] !== "\n") s[i++] = " "; continue; }
      if (c === "/" && d === "*") { s[i++] = " "; s[i++] = " "; while (i < n && !(s[i] === "*" && s[i + 1] === "/")) { if (s[i] !== "\n") s[i] = " "; i++; } if (i < n) { s[i++] = " "; s[i++] = " "; } continue; }
      if (c === '"' || c === "'") {
        const q = c; i++;
        // a raw string R"( … )" - its insides
        if (q === '"' && i >= 2 && s[i - 2] === "R" && s[i] === "(") { while (i < n && !(s[i] === ")" && s[i + 1] === '"')) { if (s[i] !== "\n") s[i] = " "; i++; } i += 2; continue; }
        while (i < n && s[i] !== q && s[i] !== "\n") { if (s[i] === "\\") { s[i++] = " "; } if (i < n && s[i] !== "\n") s[i++] = " "; }
        i++; continue;
      }
      if (c === "#" && atLineStart(s, i)) {   // a preprocessor line (with its \ continuations)
        while (i < n && !(s[i] === "\n" && s[i - 1] !== "\\")) { if (s[i] !== "\n") s[i] = " "; i++; }
        continue;
      }
      i++;
    }
    return s.join("");
  }
  function atLineStart(s, i) { for (let k = i - 1; k >= 0; k--) { if (s[k] === "\n") return true; if (s[k] !== " " && s[k] !== "\t") return false; } return true; }
  /** line numbers: the start offset of each line (1-based lines) */
  function lineIndex(t) { const a = [0]; for (let i = 0; i < t.length; i++) if (t[i] === "\n") a.push(i + 1); return a; }
  function lineOf(idx, off) { let lo = 0, hi = idx.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (idx[m] <= off) lo = m; else hi = m - 1; } return lo + 1; }
  /** the matching close for the open bracket at i (masked text) -> its index, or -1 */
  function match(m, i) {
    const open = m[i], close = { "(": ")", "{": "}", "[": "]" }[open]; let d = 0;
    for (let k = i; k < m.length; k++) { if (m[k] === open) d++; else if (m[k] === close && --d === 0) return k; }
    return -1;
  }
  const isId = (c) => /[A-Za-z0-9_]/.test(c || "");
  function skipWs(m, i, end) { while (i < end && /\s/.test(m[i])) i++; return i; }
  function wordAt(m, i) { let j = i; while (j < m.length && isId(m[j])) j++; return m.slice(i, j); }
  const tidy = (x) => String(x).replace(/\s+/g, " ").trim();

  /** the functions of one file */
  function parse(text) {
    const t = String(text || ""), m = mask(t), idx = lineIndex(t), fns = [];
    const L = (off) => lineOf(idx, off);
    // walk the top level (and namespaces): a '{' whose header ends with name(...) is a function
    function scope(a, b) {
      let i = a, hdr = a;
      while (i < b) {
        const c = m[i];
        if (c === ";" || c === "}") { hdr = i + 1; i++; continue; }
        if (c === "{") {
          const close = match(m, i); if (close < 0) break;
          const head = m.slice(hdr, i), headT = tidy(head);
          if (/\bnamespace\b/.test(headT) || /^extern\s*$/.test(headT)) scope(i + 1, close);
          else if (!/\b(class|struct|union|enum)\b/.test(headT) && !/=\s*$/.test(headT)) {
            const fm = /([A-Za-z_~][\w:~]*)\s*\(([\s\S]*)\)\s*(?:const\s*)?(?:noexcept\s*)?(?:override\s*)?(?:->\s*[\w:<>*&\s]+)?(?::[\s\S]*)?$/.exec(head);
            if (fm && !KW.has(fm[1].split("::").pop())) {
              const nameAt = hdr + head.indexOf(fm[1], head.search(/\S/));
              fns.push({ name: fm[1], sig: tidy(t.slice(hdr, i)).slice(0, 120), line: L(nameAt), end: L(close), body: block(i + 1, close) });
            }
          }
          i = close + 1; hdr = i;
          // a ';' after a class's } belongs to it
          continue;
        }
        i++;
      }
    }
    // statements between a and b -> nodes
    function block(a, b) {
      const out = []; let i = skipWs(m, a, b);
      while (i < b) {
        const r = stmt(i, b); if (!r) break;
        if (r.node) { if (Array.isArray(r.node)) out.push(...r.node); else out.push(r.node); }
        i = skipWs(m, r.next, b);
      }
      return group(out);
    }
    /** the statement (or block) at i -> { node, next } */
    function body(i, b) { i = skipWs(m, i, b); if (m[i] === "{") { const c = match(m, i); return { nodes: block(i + 1, c), next: c + 1 }; } const r = stmt(i, b); return { nodes: r && r.node ? [].concat(r.node) : [], next: r ? r.next : b }; }
    function paren(i, b) { i = skipWs(m, i, b); if (m[i] !== "(") return null; const c = match(m, i); if (c < 0 || c > b) return null; return { text: tidy(t.slice(i + 1, c)), next: c + 1 }; }
    function stmt(i, b) {
      i = skipWs(m, i, b); if (i >= b) return null;
      const c = m[i], w = isId(c) ? wordAt(m, i) : "";
      if (c === ";") return { node: null, next: i + 1 };
      if (c === "{") { const e = match(m, i); return { node: block(i + 1, e), next: e + 1 }; }
      if (w === "if") {
        const p = paren(i + 2, b); if (!p) return plain(i, b);
        const th = body(p.next, b); let j = skipWs(m, th.next, b), el = [], last = th.next;
        if (wordAt(m, j) === "else") { const eb = body(j + 4, b); el = eb.nodes; last = eb.next; }
        return { node: { type: "if", cond: p.text, l1: L(i), l2: L(Math.max(i, last - 1)), then: group(th.nodes), else: group(el) }, next: last };
      }
      if (w === "for" || w === "while") {
        const p = paren(i + w.length, b); if (!p) return plain(i, b);
        const bd = body(p.next, b);
        return { node: { type: "loop", kind: w, cond: p.text, l1: L(i), l2: L(Math.max(i, bd.next - 1)), body: group(bd.nodes) }, next: bd.next };
      }
      if (w === "do") {
        const bd = body(i + 2, b); let j = skipWs(m, bd.next, b);
        if (wordAt(m, j) !== "while") return { node: bd.nodes, next: bd.next };
        const p = paren(j + 5, b); if (!p) return plain(i, b);
        let k = skipWs(m, p.next, b); if (m[k] === ";") k++;
        return { node: { type: "dowhile", cond: p.text, l1: L(i), l2: L(Math.max(i, k - 1)), body: group(bd.nodes) }, next: k };
      }
      if (w === "switch") {
        const p = paren(i + 6, b); if (!p) return plain(i, b);
        const o = skipWs(m, p.next, b); if (m[o] !== "{") return plain(i, b);
        const e = match(m, o); const cases = [];
        // split the switch's block at its own case / default labels (depth 0 inside it)
        let k = o + 1, cur = null, d = 0, segStart = o + 1;
        const flush = (to) => { if (cur) { cur.body = block(segStart, to); cur.l2 = L(Math.max(cur.at, to - 1)); cases.push(cur); } };
        while (k < e) {
          const ch = m[k];
          if (ch === "{" || ch === "(") d++; else if (ch === "}" || ch === ")") d--;
          else if (d === 0 && isId(ch) && !isId(m[k - 1])) {
            const kw = wordAt(m, k);
            if (kw === "case" || kw === "default") {
              const colon = (() => { let q = k + kw.length, dd = 0; for (; q < e; q++) { if (m[q] === "(") dd++; else if (m[q] === ")") dd--; else if (m[q] === ":" && dd === 0 && m[q + 1] !== ":" && m[q - 1] !== ":") return q; } return -1; })();
              if (colon > 0) { flush(k); cur = { label: kw === "default" ? "default" : tidy(t.slice(k + 4, colon)), at: k, l1: L(k) }; segStart = colon + 1; k = colon + 1; continue; }
            }
            k += kw.length; continue;
          }
          k++;
        }
        flush(e);
        return { node: { type: "switch", expr: p.text, l1: L(i), l2: L(e), cases: cases.map((x) => ({ label: x.label, l1: x.l1, l2: x.l2, body: x.body })) }, next: e + 1 };
      }
      if (w === "return" || w === "break" || w === "continue" || w === "goto") {
        const r = plain(i, b); r.node.type = "end"; r.node.kind = w; return r;
      }
      return plain(i, b);
    }
    /** a plain statement up to its ';' (brackets balanced - a lambda's { } inside it too) */
    function plain(i, b) {
      let k = i, d = 0;
      while (k < b) {
        const ch = m[k];
        if (ch === "(" || ch === "[" || ch === "{") d++;
        else if (ch === ")" || ch === "]" || ch === "}") { if (d === 0) break; d--; }
        else if (ch === ";" && d === 0) { k++; break; }
        k++;
      }
      const raw = t.slice(i, k);
      return { node: { type: "do", lines: [{ text: tidy(raw).replace(/;$/, ""), line: L(i) }], l1: L(i), l2: L(Math.max(i, k - 1)) }, next: Math.max(k, i + 1) };
    }
    scope(0, m.length);
    // calls to the file's own functions: a statement naming one of them
    const names = new Set(fns.map((f) => f.name.split("::").pop()));
    for (const f of fns) markCalls(f.body, names);
    return { fns };
  }
  /** runs of plain statements -> one box each (a "call" stays its own box) */
  function group(nodes) {
    const out = [];
    for (const n of nodes) {
      const prev = out[out.length - 1];
      if (n.type === "do" && prev && prev.type === "do") { prev.lines.push(...n.lines); prev.l2 = n.l2; continue; }
      out.push(n);
    }
    return out;
  }
  function markCalls(nodes, names, extra) {
    const all = new Set([...(names || []), ...((extra && extra.names) || [])]);
    const walk = (list) => {
      const out = [];
      for (const n of list) {
        if (n.type === "do") {
          // split a box at a line that calls one of the sketch's functions
          let run = null;
          for (const ln of n.lines) {
            const cm = /^(?:[\w:<>*&\s]+=\s*)?(?:[A-Za-z_]\w*::)*([A-Za-z_]\w*)\s*\(/.exec(ln.text);   // name( / x = name( / x = ns::name(
            if (cm && all.has(cm[1]) && !KW.has(cm[1])) { if (run) { out.push(run); run = null; } out.push({ type: "call", fn: cm[1], lines: [ln], l1: ln.line, l2: ln.line }); }
            else { if (!run) run = { type: "do", lines: [], l1: ln.line, l2: ln.line }; run.lines.push(ln); run.l2 = ln.line; }
          }
          if (run) { run.l1 = run.lines[0].line; out.push(run); }
          continue;
        }
        if (n.then) n.then = walk(n.then);
        if (n.else) n.else = walk(n.else);
        if (n.body) n.body = walk(n.body);
        if (n.cases) for (const c of n.cases) c.body = walk(c.body);
        out.push(n);
      }
      return out;
    };
    const res = walk(nodes); nodes.length = 0; nodes.push(...res);
    return nodes;
  }
  /** every function of the sketch's files -> [{ file, name, line }] (for ↗ on a call into another file) */
  function index(files) {
    const out = [];
    for (const f of files || []) { if (!/\.(ino|cpp|c|h|hpp)$/i.test(f.name)) continue; for (const fn of parse(f.text).fns) out.push({ file: f.name, name: fn.name.split("::").pop(), full: fn.name, line: fn.line }); }
    return out;
  }
  /** a file parsed with calls into the WHOLE sketch's functions marked */
  function parseIn(text, files) {
    const r = parse(text), names = new Set(index(files).map((x) => x.name));
    for (const f of r.fns) markCalls(f.body, names);
    return r;
  }
  /** the smallest node holding a line (for the caret); a tie (two statements on one line) = the first */
  function nodeAt(fn, line) {
    let best = null;
    const visit = (list) => { for (const n of list || []) { if (line >= n.l1 && line <= n.l2 && (!best || n.l2 - n.l1 < best.l2 - best.l1)) best = n; visit(n.then); visit(n.else); visit(n.body); for (const c of n.cases || []) { if (line >= c.l1 && line <= c.l2 && c.body) visit(c.body); } } };
    if (fn) { if (line >= fn.line && line <= fn.end) visit(fn.body); }
    return best;
  }
  function fnAt(model, line) { return (model.fns || []).find((f) => line >= f.line && line <= f.end) || null; }

  /* ------------------------------------------------------------------ the drawing */
  const BW = 210, CH = 6.6, LH = 15, PAD = 8, GAP = 22, MAXC = 30;
  const cut = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  /** text into lines of at most MAXC characters (at most `max` lines) */
  function wrap(s, max) { const words = String(s).split(" "), out = []; let cur = ""; for (const w of words) { if ((cur + " " + w).trim().length > MAXC && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); } if (cur) out.push(cur); if (out.length > max) { out.length = max; out[max - 1] = cut(out[max - 1], MAXC - 1) + "…"; } return out.map((x) => cut(x, MAXC)); }
  /** a sequence laid out: { w, h, cx (its centre line), parts: [svg strings drawn at (x, y)] } - built lazily by draw(x, y) */
  function lay(nodes) {
    const items = nodes.map(layNode), w = Math.max(BW, ...items.map((it) => it.w)), cxs = items.map((it) => it.cx);
    const cx = Math.max(BW / 2, ...cxs);
    let h = 0; items.forEach((it, i) => { h += it.h + (i < items.length - 1 ? GAP : 0); });
    const right = Math.max(BW / 2, ...items.map((it) => it.w - it.cx));
    return { w: cx + right, h, cx, draw(x, y, out) {
      let yy = y;
      items.forEach((it, i) => {
        it.draw(x + cx - it.cx, yy, out);
        if (i < items.length - 1 && !it.stops) out.push(arrow(x + cx, yy + it.h, x + cx, yy + it.h + GAP));
        yy += it.h + GAP;
      });
    }, stops: items.length ? items[items.length - 1].stops : false };
  }
  const arrow = (x1, y1, x2, y2) => `<path class="fa" d="M${x1} ${y1} L${x2} ${y2}" marker-end="url(#fah)"/>`;
  const poly = (pts) => `<path class="fa" d="M${pts.map((p) => p.join(" ")).join(" L")}" marker-end="url(#fah)"/>`;
  const line = (pts) => `<path class="fa" d="M${pts.map((p) => p.join(" ")).join(" L")}"/>`;
  const label = (x, y, s, anchor) => `<text class="fl" x="${x}" y="${y}" text-anchor="${anchor || "start"}">${esc(s)}</text>`;
  function textLines(x, y, arr, cls) { return arr.map((s, i) => `<text class="${cls || "ft"}" x="${x}" y="${y + i * LH}">${esc(s)}</text>`).join(""); }
  const g = (n, cls, inner, extra) => `<g class="fnode ${cls}" data-l1="${n.l1}" data-l2="${n.l2}"${extra || ""}>${inner}</g>`;
  function layNode(n) {
    if (n.type === "do" || n.type === "call") {
      const shown = n.lines.slice(0, 4).map((l) => cut(l.text, MAXC)); if (n.lines.length > 4) shown.push(`… ${n.lines.length - 4} more line${n.lines.length - 4 === 1 ? "" : "s"}`);
      const h = PAD * 2 + shown.length * LH - 3;
      return { w: BW, h, cx: BW / 2, draw(x, y, out) {
        const call = n.type === "call";
        out.push(g(n, call ? "fcall" : "fdo", `<rect x="${x}" y="${y}" width="${BW}" height="${h}" rx="3"/>${call ? `<path class="fbar" d="M${x + 7} ${y} L${x + 7} ${y + h} M${x + BW - 7} ${y} L${x + BW - 7} ${y + h}"/>` : ""}${textLines(x + (call ? 12 : 8), y + PAD + 10, shown)}${call ? `<text class="fgo" x="${x + BW - 20}" y="${y + 13}" data-fn="${esc(n.fn)}">↗</text>` : ""}`, call ? ` data-fn="${esc(n.fn)}"` : ""));
      } };
    }
    if (n.type === "end") {
      const s = cut(n.lines[0].text, MAXC), h = 26;
      return { w: BW, h, cx: BW / 2, stops: n.kind === "return", draw(x, y, out) { out.push(g(n, "fend", `<rect x="${x + 20}" y="${y}" width="${BW - 40}" height="${h}" rx="13"/><text class="ft" x="${x + BW / 2}" y="${y + 17}" text-anchor="middle">${esc(s)}</text>`)); } };
    }
    if (n.type === "if" && n.else.length === 1 && n.else[0].type === "if") return ladder(n);
    if (n.type === "if") {
      const D = diamond(n.cond, "if"), T = lay(n.then.length ? n.then : []), E = lay(n.else.length ? n.else : []);
      // the yes branch hangs under the diamond (centred on it); the no column starts clear of the yes branch's right side
      const tl = n.then.length ? T.cx : 0, tr = n.then.length ? T.w - T.cx : 0;
      const cx = Math.max(D.w / 2, tl), noLeft = cx + Math.max(D.w / 2, tr) + 24, ew = n.else.length ? E.w : 16, w = noLeft + ew;
      const top = D.h + 18, bh = Math.max(n.then.length ? T.h : 0, n.else.length ? E.h : 0), h = top + bh + 26;
      return { w, h, cx, draw(x, y, out) {
        D.draw(x + cx - D.w / 2, y, out, n);
        const tcx = x + cx, ecx = x + noLeft + (n.else.length ? E.cx : 8), my = y + top + bh + 14;
        // yes: straight down
        if (n.then.length) { out.push(arrow(tcx, y + D.h, tcx, y + top)); out.push(label(tcx + 5, y + D.h + 12, "yes")); T.draw(tcx - T.cx, y + top, out); if (!T.stops) out.push(line([[tcx, y + top + T.h], [tcx, my]])); }
        else { out.push(line([[tcx, y + D.h], [tcx, my]])); out.push(label(tcx + 5, y + D.h + 12, "yes")); }
        // no: right, then down
        out.push(label(x + cx + D.w / 2 + 3, y + D.h / 2 - 5, "no"));
        if (n.else.length) { out.push(poly([[x + cx + D.w / 2, y + D.h / 2], [ecx, y + D.h / 2], [ecx, y + top]])); E.draw(ecx - E.cx, y + top, out); if (!E.stops) out.push(poly([[ecx, y + top + E.h], [ecx, my], [tcx + 4, my]])); }
        else out.push(poly([[x + cx + D.w / 2, y + D.h / 2], [ecx, y + D.h / 2], [ecx, my], [tcx + 4, my]]));
        out.push(line([[tcx, my], [tcx, y + h]]));
      } };
    }
    if (n.type === "loop" || n.type === "dowhile") {
      const D = diamond(n.cond, n.type === "dowhile" ? "while" : n.kind), B = lay(n.body.length ? n.body : [{ type: "do", lines: [{ text: "(nothing)", line: n.l1 }], l1: n.l1, l2: n.l1 }]);
      const cx = Math.max(D.w / 2, B.cx) + 26, w = cx + Math.max(D.w / 2, B.w - B.cx) + 34;
      if (n.type === "loop") {
        const h = D.h + 18 + B.h + 34;
        return { w, h, cx, draw(x, y, out) {
          D.draw(x + cx - D.w / 2, y, out, n);
          const c = x + cx, by = y + D.h + 18;
          out.push(arrow(c, y + D.h, c, by)); out.push(label(c + 5, y + D.h + 12, "each time"));
          B.draw(c - B.cx, by, out);
          const lx = x + 6, ey = by + B.h + 12;
          if (!B.stops) out.push(poly([[c, by + B.h], [c, ey], [lx, ey], [lx, y + D.h / 2], [c - D.w / 2, y + D.h / 2]]));   // back round to the test
          const rx = x + w - 8;
          out.push(label(c + D.w / 2 + 3, y + D.h / 2 - 5, "done"));
          out.push(poly([[c + D.w / 2, y + D.h / 2], [rx, y + D.h / 2], [rx, y + h - 6], [c + 4, y + h - 6]]));
          out.push(line([[c, y + h - 6], [c, y + h]]));
        } };
      }
      const h = B.h + 18 + D.h + 22;
      return { w, h, cx, draw(x, y, out) {
        const c = x + cx; B.draw(c - B.cx, y + 10, out); out.push(line([[c, y], [c, y + 10]]));
        const dy = y + 10 + B.h + 8; out.push(arrow(c, y + 10 + B.h, c, dy)); D.draw(c - D.w / 2, dy, out, n);
        out.push(label(c - D.w / 2 - 22, dy + D.h / 2 - 5, "yes"));
        out.push(poly([[c - D.w / 2, dy + D.h / 2], [x + 6, dy + D.h / 2], [x + 6, y + 4], [c - 4, y + 4]]));
        out.push(label(c + 5, dy + D.h + 12, "no")); out.push(line([[c, dy + D.h], [c, y + h]]));
      } };
    }
    if (n.type === "switch") {
      const D = diamond(n.expr, "switch"), cols = n.cases.map((cs) => ({ cs, L: lay(cs.body.length ? cs.body : [{ type: "do", lines: [{ text: "(nothing)", line: cs.l1 }], l1: cs.l1, l2: cs.l1 }]) }));
      const colW = cols.map((c) => c.L.w), w0 = colW.reduce((a, b) => a + b, 0) + 24 * Math.max(0, cols.length - 1), w = Math.max(w0, D.w);
      const bh = Math.max(0, ...cols.map((c) => c.L.h)), top = D.h + 40, h = top + bh + 30, cx = w / 2;
      return { w, h, cx, draw(x, y, out) {
        D.draw(x + cx - D.w / 2, y, out, n);
        let xx = x + (w - w0) / 2; const my = y + top + bh + 14, bus = y + D.h + 12;
        out.push(line([[x + cx, y + D.h], [x + cx, bus]]));
        const centres = [];
        cols.forEach((c) => {
          const cc = xx + c.L.cx; centres.push(cc);
          out.push(arrow(cc, bus, cc, y + top)); out.push(`<g class="fnode fcase" data-l1="${c.cs.l1}" data-l2="${c.cs.l1}">${label(cc + 4, bus + 14, cut(c.cs.label === "default" ? "default" : "case " + c.cs.label, 26))}</g>`);
          c.L.draw(xx, y + top, out);
          if (!c.L.stops) out.push(line([[cc, y + top + c.L.h], [cc, my]]));
          xx += c.L.w + 24;
        });
        if (centres.length) { out.push(line([[Math.min(...centres), bus], [Math.max(...centres), bus]])); out.push(line([[Math.min(...centres, x + cx), my], [Math.max(...centres, x + cx), my]])); }
        out.push(line([[x + cx, my], [x + cx, y + h]]));
      } };
    }
    return { w: BW, h: 0, cx: BW / 2, draw() {} };
  }
  /** an else-if chain as a LADDER: the tests down the middle (no = the next one), each yes to its right, all joining a bus on the right
   *  that comes back in at the bottom - a long chain stays narrow (a staircase of nested ifs would not) */
  function ladder(n) {
    const rows = []; let k = n;
    while (k && k.type === "if") { rows.push(k); k = k.else.length === 1 && k.else[0].type === "if" ? k.else[0] : null; if (!k) break; }
    const last = rows[rows.length - 1], els = last.else || [];
    const R = rows.map((r) => ({ r, D: diamond(r.cond, "if"), T: r.then.length ? lay(r.then) : null }));
    const E = els.length ? lay(els) : null;
    const dmax = Math.max(...R.map((x) => x.D.w)), cx = Math.max(dmax / 2, E ? E.cx : 0) + 4, bx0 = cx + dmax / 2 + 34;
    const bcx = bx0 + Math.max(BW / 2, ...R.map((x) => (x.T ? x.T.cx : 20)));
    const bw = Math.max(BW / 2, ...R.map((x) => (x.T ? x.T.w - x.T.cx : 20)));
    const busX = bcx + bw + 18;
    let h = 0; const rowH = R.map((x) => Math.max(x.D.h, x.D.h / 2 + 14 + (x.T ? x.T.h : 0)) + GAP); h = rowH.reduce((a, b) => a + b, 0);
    const eh = E ? E.h + GAP : 0, total = h + eh + 20, w = busX + 8;
    return { w, h: total, cx, draw(x, y, out) {
      let yy = y; const ends = [];
      R.forEach((it, i) => {
        const D = it.D, c = x + cx, mid = yy + D.h / 2;
        D.draw(c - D.w / 2, yy, out, it.r);
        const bc = x + bcx, top = mid + 14;
        out.push(label(c + D.w / 2 + 3, mid - 5, "yes"));
        if (it.T) { out.push(poly([[c + D.w / 2, mid], [bc, mid], [bc, top]])); it.T.draw(bc - it.T.cx, top, out); if (!it.T.stops) ends.push(top + it.T.h); }
        else { out.push(line([[c + D.w / 2, mid], [bc, mid]])); ends.push(mid); }
        const next = yy + rowH[i];
        out.push(arrow(c, yy + D.h, c, next)); out.push(label(c + 5, yy + D.h + 12, "no"));
        yy = next;
      });
      const c = x + cx, my = y + total - 8;
      if (E) { E.draw(c - E.cx, yy, out); if (!E.stops) out.push(line([[c, yy + E.h], [c, y + total]])); yy += E.h; }
      else out.push(line([[c, yy], [c, y + total]]));
      for (const e of ends) out.push(line([[x + bcx, e], [x + bcx, e + 6], [x + busX, e + 6]]));
      if (ends.length) { out.push(line([[x + busX, Math.min(...ends) + 6], [x + busX, my]])); out.push(poly([[x + busX, my], [c + 4, my]])); }
    } };
  }
  /** a decision: its words wrapped inside a diamond */
  function diamond(text, kw) {
    const ls = wrap((kw === "for" ? "for " : kw === "while" ? "while " : kw === "switch" ? "switch " : "") + text + (kw === "if" ? " ?" : ""), 3);
    const tw = Math.max(...ls.map((s) => s.length)) * CH, w = Math.max(150, Math.min(260, tw + 70)), h = 34 + ls.length * LH;
    return { w, h, draw(x, y, out, n) {
      out.push(g(n, kw === "if" ? "fif" : kw === "switch" ? "fsw" : "floop", `<path d="M${x + w / 2} ${y} L${x + w} ${y + h / 2} L${x + w / 2} ${y + h} L${x} ${y + h / 2} Z"/>${ls.map((s, i) => `<text class="ft" x="${x + w / 2}" y="${y + h / 2 - (ls.length - 1) * LH / 2 + 4 + i * LH}" text-anchor="middle">${esc(s)}</text>`).join("")}`, ` data-head="1"`));
    } };
  }
  /** a function's chart as an <svg> */
  function svg(fn, opts) {
    const o = opts || {};
    if (!fn) return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="40"><text x="10" y="24" fill="#8792a0" font-size="12">No function here.</text></svg>`;
    const isLoop = /(^|::)loop$/.test(fn.name), body = lay(fn.body), out = [];
    const startH = 30, x0 = 16, w = Math.max(body.w, BW) + 2 * x0 + 20, cx = x0 + Math.max(body.cx, BW / 2);
    let y = 14;
    const startTxt = cut(fn.name + "()", MAXC);
    out.push(`<g class="fnode fstart" data-l1="${fn.line}" data-l2="${fn.line}"><rect x="${cx - 80}" y="${y}" width="160" height="${startH}" rx="15"/><text class="ft" x="${cx}" y="${y + 19}" text-anchor="middle">${esc(startTxt)}</text></g>`);
    y += startH;
    if (fn.body.length) { out.push(arrow(cx, y, cx, y + GAP)); y += GAP; body.draw(cx - body.cx, y, out); y += body.h; }
    if (!body.stops) {
      out.push(arrow(cx, y, cx, y + GAP)); y += GAP;
      out.push(`<g class="fnode fstop" data-l1="${fn.end}" data-l2="${fn.end}"><rect x="${cx - 80}" y="${y}" width="160" height="28" rx="14"/><text class="ft" x="${cx}" y="${y + 18}" text-anchor="middle">${isLoop ? "↺ again" : "end"}</text></g>`);
      y += 28;
    }
    const H = y + 16, W = w + 30;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="flowsvg" width="${Math.round(W)}" height="${Math.round(H)}" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" font-family="ui-monospace, Consolas, monospace" font-size="11">` +
      `<defs><marker id="fah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#8fa3bd"/></marker></defs>` +
      `<style>.fa{fill:none;stroke:#8fa3bd;stroke-width:1.4}.fl{fill:#9fb0c4;font-size:10px}.ft{fill:#e6edf5}.fnode{cursor:pointer}` +
      `.fdo rect{fill:#1f3b5c;stroke:#3d6a9e}.fcall rect{fill:#2d2a52;stroke:#6c63c9}.fbar{stroke:#6c63c9}.fgo{fill:#b8b0ff;font-size:13px}` +
      `.fif path,.fsw path{fill:#4a3712;stroke:#c99a2e}.floop path{fill:#123f2d;stroke:#2fa36b}.fend rect{fill:#4a1f24;stroke:#c25563}` +
      `.fstart rect,.fstop rect{fill:#2b3038;stroke:#8fa3bd}.fnode:hover rect,.fnode:hover path{stroke:#fff;stroke-width:2}` +
      `.fnode.hot rect,.fnode.hot>path{stroke:#ffd54f;stroke-width:3}.fcase.hot text{fill:#ffd54f}</style>` + out.join("") + `</svg>`;
  }
  /** how many nodes (for the tests / the bar's count) */
  function count(list) { let n = 0; for (const x of list || []) { n++; n += count(x.then) + count(x.else) + count(x.body); for (const c of x.cases || []) n += count(c.body); } return n; }

  root.H3Flow = { mask, parse, parseIn, index, nodeAt, fnAt, svg, count, wrap };
  if (typeof module !== "undefined" && module.exports) module.exports = root.H3Flow;
})(typeof window !== "undefined" ? window : globalThis);
