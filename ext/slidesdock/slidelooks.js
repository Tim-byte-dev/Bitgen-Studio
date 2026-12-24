/* ext/slidesdock/slidelooks.js — 🎞 SLIDES WITH A DESIGNER'S EYE (3.539.0), window.H3SlideLooks. Tim (24 Dec, verbatim): "kevin should also be able to
 * work on slides and be creative".
 * The LLM says WHAT a slide holds and which LOOK suits it; here that becomes the slide: every part an ordinary item (text, shape, picture, table, chart) of
 * slidecore's, so all of it can be changed by hand. No look is a page of bullets.
 *   LOOKS   cover · section · picture (full, words on a panel) · split (half picture) · number (one huge figure) · quote · cards · steps · compare · points
 *           (a big title beside ruled lines) · chart · table · words (vanishing point words) · closing
 *   palette(words) (pure)        a theme from a mood or colour words ("tiger", "ocean", "dark", "pastel" …), else by the words' own fingerprint
 *   lookFor(c, i, n, was)        the look a slide's content asks for, never the same one twice running when another fits
 *   make(c, deck, o) (pure)      {slide, pics: [{item, prompt}], arts: [{item, text, color}]}   o = {look, motif, i, n, pictures, measure}
 *   contentOf(slide, K)          what an existing slide holds, for a new look - every word, picture, table and chart kept
 *   redesign(deck, o)            the whole deck in new looks -> {slides, pics, arts}
 *   corner(items, w, h, W, H)    a free corner for a logo
 *   vanish(canvas ctx …)         (page) words that run back to the vanishing point, drawn as a picture
 * Pure (Node): scripts/test-slidelooks539.js. The page half of Kevin's work: slidekevin.js.
 */
(function (root) {
  "use strict";
  const K = () => root.SlideCore || (typeof require === "function" ? require("./slidecore.js") : null);
  const LOOKS = ["cover", "section", "picture", "split", "number", "quote", "cards", "steps", "compare", "points", "chart", "table", "words", "closing"];
  const MOTIFS = ["bar", "circles", "corner", "stripes", "dots", "blocks"];
  const PAL = {
    tiger: ["#14110d", "#fff4e2", "#d9cbb6", "#ff8a1f", "#ffd166"], ocean: ["#06263a", "#f2fbff", "#bcd9e6", "#27c4d6", "#ffb454"], forest: ["#12281d", "#f3f7ee", "#c5d5c4", "#6bbf59", "#e9c46a"], sunset: ["#2b1230", "#fff1e6", "#e6c9cf", "#ff6b4a", "#ffc145"],
    paper: ["#f7f1e6", "#26211a", "#5b5145", "#c2512b", "#2f6f73"], mint: ["#eef8f3", "#10352b", "#40655b", "#1fa67a", "#f28f3b"], berry: ["#fbf1f6", "#3a1030", "#6d4560", "#c2296f", "#3b6fb6"], night: ["#0d1020", "#f3f4ff", "#b9bfdb", "#7c6cff", "#38e0c0"],
    ink: ["#ffffff", "#111111", "#4a4a4a", "#e4002b", "#1d3557"], sand: ["#f3e9dc", "#3b2a20", "#6d5747", "#b5651d", "#3d5a80"], neon: ["#0a0a12", "#ffffff", "#b8b8d0", "#ff2d87", "#19e3ff"], sky: ["#eaf4ff", "#0f2747", "#48617f", "#2a6fdb", "#ff8c42"],
  };
  const MOOD = [["tiger", /\btigers?\b|\borange\b|\bbitgen\b/], ["ocean", /\bocean|\bsea\b|\bbeach|\bmarine|\bwater|\bteal\b|\bsurf/], ["forest", /\bforest|\bnature|\bgreen\b|\bplants?\b|\bgarden|\beco\b|\benviron|\btrees?\b/], ["sunset", /\bsunset|\bsummer|\bwarm\b|\bcoral|\bdesert/], ["paper", /\bpaper|\bvintage|\bcraft|\bhand ?made|\bhistory|\bcream\b/],
    ["mint", /\bmint\b|\bfresh|\bhealth|\bclean\b|\bpastel/], ["berry", /\bpink\b|\bberry|\blove|\bfashion|\bbeauty|\bwedding|\bflowers?\b/], ["neon", /\bneon|\barcade|\bgam(?:e|ing|es)\b|\bcyber|\bclub\b|\bparty/], ["night", /\bnight|\bdark\b|\bspace\b|\bfuture|\bpurple|\btech|\bai\b|\bmusic/], ["ink", /\bminimal|\bswiss|\bred\b|\bbold\b|\bblack and white|\bmodern/], ["sand", /\bsand|\bearth|\bcoffee|\bbrown|\bwood|\bfood|\bcook/], ["sky", /\bsky\b|\bblue\b|\bbusiness|\bschool|\bfinance|\bcorporate|\bpitch/]];
  const hash = (t) => { let h = 2166136261; for (const c of String(t || "")) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const FONTS = [["Impact", "Segoe UI"], ["Georgia", "Segoe UI"], ["Trebuchet MS", "Trebuchet MS"], ["Segoe UI", "Segoe UI"], ["Garamond", "Calibri"]];
  function palette(words) {
    const w = String(words || "").toLowerCase(), hit = MOOD.map(([k, re]) => [k, w.search(re)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1])[0], names = Object.keys(PAL), name = hit ? hit[0] : names[hash(w) % names.length], p = PAL[name];
    const f = /\belegant|\bwedding|\bclassic|\bvintage|\bhistory/.test(w) ? FONTS[1] : /\bbold|\bparty|\bsport|\bgam|\bneon|\btiger/.test(w) ? FONTS[0] : FONTS[hash(w + "f") % FONTS.length];
    return { name: name[0].toUpperCase() + name.slice(1), bg: p[0], title: p[1], text: p[2], accent: p[3], accent2: p[4], titleFont: f[0], font: f[1] };
  }
  const S = (v, n) => String(v == null ? "" : typeof v === "object" ? v.text || v.point || v.title || "" : v).replace(/\s+/g, " ").trim().slice(0, n || 300);
  const list = (v, n) => (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : []).map((x) => S(x, 220).replace(/^(?:[-*•]+\s*|\d{1,2}[.)]\s+)/, "")).filter(Boolean).slice(0, n || 8);
  /** "Bees pollinate: a third of our food" -> [head, rest] */
  function headOf(t) { const m = /^(.{2,34}?)\s*(?::|\s[–-]\s|—)\s*(.+)$/.exec(t); if (m) return [m[1], m[2]]; const w = t.split(/\s+/); return w.length <= 4 ? [t, ""] : ["", t]; }
  function clean(c0) {
    const c = c0 && typeof c0 === "object" ? c0 : {}, o = { look: LOOKS.includes(c.look) ? c.look : LOOKS.includes(c.layout) ? c.layout : "", title: S(c.title || c.heading, 160), sub: S(c.sub || c.subtitle || c.kicker, 220), points: list(c.points || c.bullets || c.cards || c.steps || c.items), points2: list(c.points2 || c.right), left: S(c.left_title || (typeof c.left === "string" ? c.left : ""), 60), right: S(c.right_title || (typeof c.right === "string" ? c.right : ""), 60),
      number: S(c.number || c.stat || c.figure, 14), label: S(c.label || c.caption, 160), quote: S(c.quote, 320), by: S(c.by || c.author, 80), words: S(c.words, 60), picture: S(c.picture || c.image, 300), notes: String(c.notes || "").trim().slice(0, 3000), src: /^media:/.test(c.src || "") ? c.src : "", pics: Array.isArray(c.pics) ? c.pics : [] };
    if (typeof c.right === "string" && c.points2 == null) o.points2 = []; if (Array.isArray(c.left) && !o.points.length) o.points = list(c.left);
    if (c.chart && typeof c.chart === "object") { const k = K().cleanChart(c.chart); if (k.cats.length && k.series.length) o.chart = k; } if (Array.isArray(c.table) && c.table.length > 1) o.table = K().cleanRows(c.table); if (Array.isArray(c.keep)) o.keep = c.keep; return o;
  }
  /** can this look hold that content? */
  const FITS = {
    cover: () => true, section: (c) => c.points.length < 2 && !c.chart && !c.table, closing: (c) => c.points.length <= 3 && !c.chart && !c.table, picture: (c, p) => (p && !!c.picture || !!c.src) && c.points.length <= 3, split: (c, p) => (p && !!c.picture || !!c.src) && c.points.length <= 5, number: (c) => !!c.number && c.points.length <= 3, quote: (c) => !!c.quote,
    cards: (c) => c.points.length >= 2 && c.points.length <= 6 && c.points.every((t) => t.length < 130), steps: (c) => c.points.length >= 3 && c.points.length <= 6 && c.points.every((t) => t.length < 90), compare: (c) => c.points.length > 0 && c.points2.length > 0, points: (c) => c.points.length > 0, chart: (c) => !!c.chart, table: (c) => !!c.table, words: (c) => !!(c.words || c.title) && c.points.length <= 2,
  };
  function lookFor(c, i, n, was, pics) {
    const ok = (k) => FITS[k] && FITS[k](c, pics) && !(c.points2.length && !["compare", "points"].includes(k)) && !(c.quote && k !== "quote" && !c.points.length && !c.title); if (c.look && ok(c.look) && (c.look !== was || ["picture", "split", "chart", "table"].includes(c.look))) return c.look;
    if (c.chart) return "chart"; if (c.table) return "table"; if (c.points2.length && c.points.length) return "compare"; if (c.quote) return "quote"; if (c.number) return "number"; if (i === 0 && !c.points.length) return "cover"; if (i === n - 1 && c.points.length <= 1 && n > 2) return "closing";
    const order = c.points.length ? ["split", "cards", "points", "picture", "steps"] : ["picture", "split", "section", "closing"], k0 = hash(c.title + i) % order.length, turn = order.slice(k0).concat(order.slice(0, k0)); return turn.find((k) => ok(k) && k !== was) || turn.find(ok) || (c.points.length ? "points" : "section");
  }
  /* ---- setting type */
  const EST = { Impact: 0.47, Georgia: 0.52, Garamond: 0.45, Calibri: 0.48, "Trebuchet MS": 0.53, "Segoe UI": 0.54, "Courier New": 0.6, Verdana: 0.6 };
  function type(measure) {
    const wide = (t, size, font, b) => (measure ? measure(t, size, font, b) : t.length * size * (EST[font] || 0.52) * (b ? 1.06 : 1));
    const lines = (t, size, font, b, w) => String(t).split("\n").reduce((n, para) => { let line = "", k = 1; for (const x of para.split(/\s+/)) { const y = line ? line + " " + x : x; if (line && wide(y, size, font, b) > w) { k++; line = x; } else line = y; } return n + k; }, 0);
    const long = (t, size, font, b) => Math.max(0, ...String(t).split(/\s+/).map((x) => wide(x, size, font, b)));
    /** the biggest size at which the words fit the box */
    const fit = (t, w, h, max, min, font, b) => { let z = max; while (z > min && (lines(t, z, font, b, w - 10) * z * 1.2 + 10 > h || long(t, z, font, b) > w - 10)) z -= z > 40 ? 3 : 1; return Math.max(min, Math.round(z)); };
    return { wide, lines, fit };
  }
  const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  /** black or white on a colour, whichever reads better */
  const best = (h) => (ratio("#ffffff", h) >= ratio("#15120f", h) ? "#ffffff" : "#15120f");
  /** a colour that reads on another: itself, else black or white */
  const on = (want, bg, least) => (ratio(want, bg) >= (least || 3) ? want : best(bg));

  function make(c0, deck, o) {
    const x = o || {}, c = clean(c0), k = K(), T = k.theme(deck), W = deck.w, H = deck.h, m = Math.round(W * 0.06), i = x.i || 0, n = x.n || 1, pics = [], arts = [], items = [], F = type(x.measure);
    const look = x.look && FITS[x.look] && FITS[x.look](c, x.pictures !== false) ? x.look : lookFor(c, i, n, x.was, x.pictures !== false), motif = MOTIFS.includes(x.motif) ? x.motif : MOTIFS[hash(T.accent) % MOTIFS.length];
    const loud = ["section", "number", "quote", "closing"].includes(look) && (hash(c.title + c.number + i) % 3 !== 0), bg = loud ? T.accent : T.bg, ink = loud ? on(T.bg, bg, 4) : T.title, body = loud ? on(T.bg, bg, 4) : on(T.text, bg, 4.5), acc = loud ? on(T.accent2, bg, 2) : T.accent, acc2 = loud ? on(T.title, bg, 2) : T.accent2;
    const text = (role, t, bx, st) => { if (!String(t || "").trim()) return null; const font = st.font || (role === "title" ? T.titleFont : T.font), z = F.fit(t, bx[2], bx[3], st.max || 28, st.min || 14, font, !!st.b), it = { id: k.uid(), type: "text", x: bx[0], y: bx[1], w: bx[2], h: bx[3], text: String(t), st: Object.assign({ font, size: z, color: st.color || (role === "title" ? ink : body), align: st.align || "left", valign: st.valign || "top" }, st.b ? { b: true } : {}, st.i ? { i: true } : {}, st.bullets ? { bullets: st.bullets } : {}) }; if (role) it.role = role; items.push(it); return it; };
    const shape = (kind, bx, fill, more) => { const it = Object.assign({ id: k.uid(), type: "shape", shape: kind, x: bx[0], y: bx[1], w: bx[2], h: bx[3], fill: fill || "none", line: "none", lw: 0, text: "" }, more || {}); items.push(it); return it; };
    const picture = (bx, q) => { const it = { id: k.uid(), type: "image", role: "pic", x: bx[0], y: bx[1], w: bx[2], h: bx[3], src: (q && q.src) || c.src || "", fit: (q && q.fit) || "cover" }; if (q && q.crop) it.crop = q.crop; items.push(it); if (!it.src && c.picture) pics.push({ item: it.id, prompt: c.picture + ". No text, no words, no letters, no logos." }); return it; };
    const deco = (where) => {                                                     // the deck's own mark, quiet, behind everything
      const a = mix(bg, acc, 0.85), b = mix(bg, acc2, 0.8), q = mix(bg, ink, 0.1);
      if (motif === "circles") { shape("ellipse", [W - 230, -150, 360, 360], q); if (where === "big") shape("ellipse", [W - 150, 96, 120, 120], a); }
      else if (motif === "corner") { shape("triangle", [W - 260, H - 250, 420, 420], q, { rot: 0 }); if (where === "big") shape("diamond", [W - 150, 60, 84, 84], a); }
      else if (motif === "stripes") for (let s = 0; s < 4; s++) shape("rect", [W - 60 - s * 34, -90, 14, 260 - s * 40], s % 2 ? b : a, { rot: 24 });
      else if (motif === "dots") for (let r = 0; r < 3; r++) for (let s = 0; s < 5; s++) shape("ellipse", [W - 170 + s * 26, 34 + r * 26, 8, 8], (r + s) % 4 ? q : a);
      else if (motif === "blocks") { shape("rect", [W - 120, 0, 120, 60], a); shape("rect", [W - 180, 0, 60, 60], b); if (where === "big") shape("rect", [W - 120, 60, 60, 60], b); }
      else shape("rect", [0, 0, 14, H], a);
    };
    const put = (its, bx) => { for (const it of its) { const f = Math.min(bx[2] / it.w, bx[3] / it.h, 1.6), q = JSON.parse(JSON.stringify(it)); q.id = k.uid(); q.x = Math.round(bx[0]); q.y = Math.round(bx[1]); q.w = Math.round(bx[2]); q.h = Math.round(Math.min(bx[3], it.type === "table" ? it.h * Math.max(1, f) : bx[3])); items.push(q); } };
    const title = (max, h) => text("title", c.title, [m, Math.round(H * 0.07), W - 2 * m - 140, h || Math.round(H * 0.17)], { max: max || 56, min: 24, b: T.titleFont !== "Impact", valign: "middle" });
    const top = Math.round(H * 0.28), room = Math.round(H * 0.64);

    if (look === "cover") {
      if (c.src || (c.picture && x.pictures !== false)) { picture([Math.round(W * 0.46), 0, W - Math.round(W * 0.46), H]); shape("rect", [Math.round(W * 0.46) - 10, 0, 10, H], acc); text("title", c.title, [m, Math.round(H * 0.18), Math.round(W * 0.46) - m - 40, Math.round(H * 0.42)], { max: 76, min: 30, b: T.titleFont !== "Impact", valign: "bottom" }); shape("rect", [m + 4, Math.round(H * 0.63), 90, 8], acc2); text("sub", c.sub, [m, Math.round(H * 0.67), Math.round(W * 0.46) - m - 40, Math.round(H * 0.2)], { max: 28, min: 16 }); }
      else { deco("big"); text("title", c.title, [m, Math.round(H * 0.2), W - 2 * m - 60, Math.round(H * 0.44)], { max: 112, min: 36, b: T.titleFont !== "Impact", valign: "bottom" }); shape("rect", [m + 4, Math.round(H * 0.67), 130, 10], acc); text("sub", c.sub, [m, Math.round(H * 0.71), W - 2 * m - 200, Math.round(H * 0.17)], { max: 30, min: 16 }); }
    } else if (look === "section" || look === "closing") {
      deco("big"); const mid = look === "closing"; text("title", c.title, [m, Math.round(H * 0.2), W - 2 * m, Math.round(H * 0.4)], { max: 100, min: 34, b: T.titleFont !== "Impact", valign: "bottom", align: mid ? "center" : "left" });
      shape("rect", [mid ? Math.round(W / 2 - 60) : m + 4, Math.round(H * 0.63), 120, 8], acc); text("sub", [c.sub].concat(c.points).filter(Boolean).join("\n"), [m, Math.round(H * 0.67), W - 2 * m, Math.round(H * 0.25)], { max: 28, min: 15, align: mid ? "center" : "left" });
    } else if (look === "picture") {
      picture([0, 0, W, H]); const right = i % 2, pw = Math.round(W * 0.42), px = right ? W - pw - m : m, words = [c.sub].concat(c.points).filter(Boolean).join("\n"), ph = Math.round(H * (words ? 0.5 : 0.28)), py = H - ph - Math.round(H * 0.08); shape("rect", [px, py, pw, ph], T.bg); shape("rect", [px, py, 10, ph], T.accent);
      text("title", c.title, [px + 34, py + 18, pw - 56, Math.round(ph * (words ? 0.42 : 0.86))], { max: 46, min: 22, b: T.titleFont !== "Impact", valign: words ? "bottom" : "middle", color: T.title }); text("body", words, [px + 34, py + Math.round(ph * 0.48), pw - 56, Math.round(ph * 0.48)], { max: 24, min: 13, color: on(T.text, T.bg, 4.5) });
    } else if (look === "split") {
      const left = i % 2 === 0, pw = Math.round(W * 0.44); picture([left ? 0 : W - pw, 0, pw, H]); shape("rect", [left ? pw : W - pw - 12, 0, 12, H], acc); const bx = left ? pw + 56 : m, bw = W - pw - 56 - m;
      text("title", c.title, [bx, Math.round(H * 0.1), bw, Math.round(H * 0.24)], { max: 50, min: 24, b: T.titleFont !== "Impact", valign: "bottom" }); if (c.sub) text("sub", c.sub, [bx, Math.round(H * 0.35), bw, Math.round(H * 0.1)], { max: 22, min: 14, color: on(acc, bg, 3) });
      text("body", c.points.join("\n"), [bx, Math.round(H * (c.sub ? 0.47 : 0.39)), bw, Math.round(H * (c.sub ? 0.45 : 0.52))], { max: 34, min: 14, bullets: true });
    } else if (look === "number") {
      deco("big"); const N = text("", c.number, [m, Math.round(H * 0.1), W - 2 * m, Math.round(H * 0.5)], { max: 300, min: 90, font: T.titleFont, b: true, color: loud ? ink : acc, valign: "bottom" }); if (N) N.name = "number";
      text("title", c.title || c.label, [m, Math.round(H * 0.61), W - 2 * m - 120, Math.round(H * 0.14)], { max: 44, min: 22, b: T.titleFont !== "Impact" }); text("body", [c.title ? c.label : "", c.sub].concat(c.points).filter(Boolean).join("\n"), [m, Math.round(H * 0.76), W - 2 * m - 120, Math.round(H * 0.18)], { max: 24, min: 14 });
    } else if (look === "quote") {
      text("", "“", [m - 10, Math.round(H * 0.02), 260, 300], { max: 300, min: 200, font: "Georgia", b: true, color: loud ? mix(bg, ink, 0.35) : acc }); text("body", c.quote, [m + 90, Math.round(H * 0.24), W - 2 * m - 150, Math.round(H * 0.46)], { max: 54, min: 24, font: "Georgia", i: true, color: ink, valign: "middle" });
      shape("rect", [m + 94, Math.round(H * 0.74), 80, 6], acc); text(c.title ? "title" : "sub", c.by ? "- " + c.by : c.title, [m + 90, Math.round(H * 0.77), W - 2 * m - 150, Math.round(H * 0.12)], { max: 26, min: 15, color: body }); if (c.by && c.title) items.push({ id: k.uid(), type: "text", role: "title", x: m + 90, y: Math.round(H * 0.08), w: W - 2 * m - 150, h: Math.round(H * 0.1), text: c.title, st: { font: T.titleFont, size: F.fit(c.title, W - 2 * m - 150, H * 0.1, 28, 14, T.titleFont, true), color: body, b: true } });
    } else if (look === "cards") {
      deco(); title(); const p = c.points, cols = p.length <= 3 ? p.length : p.length === 4 ? 2 : 3, rows = Math.ceil(p.length / cols), gap = 24, cw = Math.floor((W - 2 * m - gap * (cols - 1)) / cols), ch = Math.floor((room - gap * (rows - 1)) / rows), fills = [T.accent, T.accent2, mix(T.accent, T.title, 0.35), mix(T.accent2, T.bg, 0.3), T.accent, T.accent2];
      const plainC = p.filter((t) => !headOf(t)[0] || !headOf(t)[1]), zb = plainC.every((t) => t.length < 44), zc = plainC.length ? Math.min(...plainC.map((t) => F.fit(t, cw - 36, ch - (rows === 1 ? 96 : 62), 40, 14, T.font, zb))) : 30;   // cards without a head: one size, one weight
      p.forEach((t, j) => { const bx = [m + (j % cols) * (cw + gap), top + Math.floor(j / cols) * (ch + gap), cw, ch], f = fills[j % fills.length], ic = best(f), [h, r] = headOf(t); shape("round", bx, f); const big = rows === 1; text("", String(j + 1).padStart(2, "0"), [bx[0] + 18, bx[1] + 12, 90, big ? 56 : 40], { max: big ? 38 : 26, min: 18, b: true, font: T.titleFont, color: mix(f, ic, 0.6) });
        const y0 = bx[1] + (big ? 78 : 50), hh = ch - (big ? 96 : 62); if (h && r) { text("", h, [bx[0] + 18, y0, cw - 36, Math.round(hh * 0.34)], { max: 30, min: 16, b: true, color: ic, valign: "bottom" }); text("", r, [bx[0] + 18, y0 + Math.round(hh * 0.38), cw - 36, Math.round(hh * 0.62)], { max: 28, min: 13, color: ic }); } else text("", h || r, [bx[0] + 18, y0, cw - 36, hh], { max: zc, min: 13, b: zb, color: ic, valign: big ? "top" : "middle" }); });
    } else if (look === "steps") {
      deco(); title(); const p = c.points, q = p.length, cw = Math.floor((W - 2 * m) / q), y = Math.round(H * 0.42), r = 74; shape("rect", [m + Math.round(cw / 2), y + r / 2 - 3, W - 2 * m - cw, 6], mix(bg, ink, 0.25));
      p.forEach((t, j) => { const cx = m + cw * j + cw / 2, f = j % 2 ? T.accent2 : T.accent, [h, rest] = headOf(t); shape("ellipse", [Math.round(cx - r / 2), y, r, r], f, { text: String(j + 1), st: { size: 32, b: true, color: best(f), font: T.titleFont } }); if (h && rest) { text("", h, [Math.round(cx - cw / 2) + 8, y + r + 18, cw - 16, 62], { max: 26, min: 14, b: true, align: "center", color: ink }); text("", rest, [Math.round(cx - cw / 2) + 8, y + r + 84, cw - 16, Math.round(H * 0.92) - y - r - 84], { max: 27, min: 12, align: "center" }); } else text("", h || rest, [Math.round(cx - cw / 2) + 8, y + r + 22, cw - 16, Math.round(H * 0.92) - y - r - 22], { max: 25, min: 13, align: "center", color: ink }); });
    } else if (look === "compare") {
      const half = Math.round(W / 2), f = T.accent, ic = best(f), hh = Math.round(H * 0.2); shape("rect", [half, 0, W - half, H], f); text("title", c.title, [m, Math.round(H * 0.06), half - m - 30, hh], { max: 40, min: 20, b: T.titleFont !== "Impact", valign: "middle" });
      text("sub", c.left, [m, Math.round(H * 0.28), half - m - 40, 50], { max: 28, min: 15, b: true, color: on(T.accent2, bg, 3) }); text("body", c.points.join("\n"), [m, Math.round(H * (c.left ? 0.37 : 0.3)), half - m - 40, Math.round(H * 0.55)], { max: 33, min: 13, bullets: true });
      text("", c.right, [half + 44, Math.round(H * 0.28), W - half - 44 - m, 50], { max: 28, min: 15, b: true, color: ic }); text("body2", c.points2.join("\n"), [half + 44, Math.round(H * (c.right ? 0.37 : 0.3)), W - half - 44 - m, Math.round(H * 0.55)], { max: 33, min: 13, bullets: false, color: ic });
    } else if (look === "chart" || look === "table") {
      deco(); title(); const side = c.points.length || c.sub, bw = side ? Math.round((W - 2 * m) * 0.66) : W - 2 * m, bx = [m, top, bw, room];
      if (look === "chart") items.push(Object.assign(k.newChart(deck, c.chart.type, { x: bx[0], y: bx[1], w: bx[2], h: bx[3] }), { chart: c.chart })); else { const t = k.newTable(deck, 2, 2, { x: bx[0], y: bx[1], w: bx[2], h: Math.min(bx[3], c.table.length * 56) }); t.rows = c.table; if (c.table.length > 8) t.st = { size: 15 }; items.push(t); }
      if (side) { shape("rect", [m + bw + 28, top, 6, room], acc); text("body", [c.sub].concat(c.points).filter(Boolean).join("\n"), [m + bw + 48, top, W - 2 * m - bw - 48, room], { max: 24, min: 13, valign: "middle" }); }
    } else if (look === "words") {
      const w = c.words || c.title, it = { id: k.uid(), type: "image", x: 0, y: Math.round(H * 0.3), w: W, h: Math.round(H * 0.7), src: "", fit: "fill" }; items.push(it); arts.push({ item: it.id, text: w, color: acc, color2: ink });
      if (c.words && c.title && c.words.toLowerCase() !== c.title.toLowerCase()) text("title", c.title, [m, Math.round(H * 0.05), W - 2 * m, Math.round(H * 0.14)], { max: 46, min: 22, b: T.titleFont !== "Impact", align: "center", valign: "middle" }); text("sub", [c.sub].concat(c.points).filter(Boolean).join("\n"), [m, Math.round(H * 0.19), W - 2 * m, Math.round(H * 0.1)], { max: 24, min: 14, align: "center" });
    } else {                                                                       // points: the title big at the left, each point on its own ruled line
      const tw = Math.round(W * 0.33); shape("rect", [0, 0, tw, H], T.accent); const ic = best(T.accent); text("title", c.title, [36, Math.round(H * 0.1), tw - 66, Math.round(H * 0.6)], { max: 54, min: 22, b: T.titleFont !== "Impact", color: ic }); text("sub", c.sub, [36, Math.round(H * 0.72), tw - 66, Math.round(H * 0.2)], { max: 22, min: 13, color: ic, valign: "bottom" });
      const p = c.points.length ? c.points : [""], rh = Math.min(150, Math.floor(H * 0.86 / p.length)), y0 = Math.round((H - rh * p.length) / 2), all = p.map((t) => headOf(t)); const z = Math.min(...p.map((t, j) => F.fit(all[j][0] && all[j][1] ? all[j][1] : t, W - tw - 110 - m, all[j][0] && all[j][1] ? rh * 0.5 : rh - 16, 36, 13, T.font, false)));
      p.forEach((t, j) => { const y = y0 + j * rh, [h, r] = all[j]; if (j) shape("rect", [tw + 50, y, W - tw - 50 - m, 2], mix(bg, ink, 0.22)); if (h && r) { text("", h, [tw + 50, y + 6, W - tw - 50 - m, Math.round(rh * 0.42)], { max: Math.min(30, z + 5), min: 14, b: true, color: on(T.accent, bg, 3), valign: "bottom" }); text("", r, [tw + 50, y + Math.round(rh * 0.46), W - tw - 50 - m, Math.round(rh * 0.5)], { max: z, min: 12 }); } else text("", t, [tw + 50, y + 6, W - tw - 50 - m, rh - 12], { max: z, min: 12, valign: "middle", color: ink }); });
    }
    const extra = (c.pics || []).slice(items.some((q) => q.type === "image" && q.src === c.src && c.src) ? 1 : 0); if (extra.length) { const h = 110; extra.slice(0, 6).forEach((q, j) => put([Object.assign({ type: "image", src: q.src, fit: "contain", w: 160, h }, {})], [W - m - 170 - j * 180, H - h - 24, 160, h])); }
    for (const it of c.keep || []) { const q = JSON.parse(JSON.stringify(it)); q.id = k.uid(); items.push(q); }
    const s = { id: k.uid("s"), layout: "blank", notes: c.notes, transition: look === "number" || look === "words" ? "zoom" : "fade", items: items.map((it) => { const q = k.cleanItem(it, W, H); return q; }).filter(Boolean) }; if (loud) s.bg = bg;
    return { slide: s, pics, arts, look };
  }
  /** what an existing slide holds, so that a new look keeps every word of it */
  function contentOf(s) {
    const it = s.items || [], tx0 = it.filter((q) => q.type === "text" && String(q.text || "").trim()), Q = tx0.some((q) => /^[“”"]$/.test(q.text.trim())) ? tx0.filter((q) => (q.st || {}).i).sort((a, b) => b.text.length - a.text.length)[0] : null, tx = tx0.filter((q) => q !== Q && !/^[“”"]$/.test(q.text.trim())), by = (r) => tx.find((q) => q.role === r), T = by("title") || (Q ? null : tx.slice().sort((a, b) => ((b.st || {}).size || 28) - ((a.st || {}).size || 28))[0]) || null, sub = by("sub"), b2 = by("body2"), b1 = by("body"), hR = b2 && tx.find((q) => !q.role && Math.abs(q.x - b2.x) < 4 && q.y < b2.y), hL = b2 && b1 && sub && Math.abs(sub.x - b1.x) < 4 && sub.y > 100 ? sub : null;
    const rest = tx.filter((q) => q !== T && q !== sub && q !== b2 && q !== hR && !/^\d{1,2}$/.test(q.text.trim())).sort((a, b) => a.y - b.y || a.x - b.x), sh = it.filter((q) => q.type === "shape" && String(q.text || "").trim() && !/^\d{1,2}$/.test(q.text.trim())), P = it.filter((q) => q.type === "image" && q.src), big = P.slice().sort((a, b) => b.w * b.h - a.w * a.h), ch = it.find((q) => q.type === "chart"), tb = it.find((q) => q.type === "table");
    // a card's or a step's head and its words are two boxes: one point again
    const pts = []; for (let i = 0; i < rest.length; i++) { const a = rest[i], b = (a.st || {}).b && !/\n/.test(a.text) ? rest.find((q) => q !== a && !q._t && !(q.st || {}).b && Math.abs(q.x - a.x) < 4 && q.y >= a.y && q.y - a.y < a.h + 30) : null; if (a._t) continue; if (b) { b._t = true; pts.push(a.text.trim() + ": " + b.text.trim()); } else pts.push(...a.text.split("\n").map((t) => t.trim()).filter(Boolean)); } rest.forEach((q) => { delete q._t; });
    const num = pts.findIndex((t) => /^[^\s]{0,3}\d[\d.,]*\s?(?:%|x|k|m|bn|million|billion)?\+?$/i.test(t)), c = { title: T ? T.text.replace(/\s*\n\s*/g, " ").trim() : "", sub: sub && sub !== hL ? sub.text.replace(/\s*\n\s*/g, " ").trim() : "", points: pts.concat(sh.map((q) => q.text.replace(/\s*\n\s*/g, " ").trim())), points2: b2 ? b2.text.split("\n").map((t) => t.trim()).filter(Boolean) : [], notes: s.notes || "", src: big[0] ? big[0].src : "", pics: big, look: "" };
    if (num >= 0 && c.points.length <= 4) { c.number = c.points[num]; c.points.splice(num, 1); } if (Q) { c.quote = Q.text.replace(/\s*\n\s*/g, " ").trim(); const w = /^[-–—]\s*(.+)$/.exec(c.sub) || /^[-–—]\s*(.+)$/.exec(c.title); if (w) { c.by = w[1]; if (w.input === c.sub) c.sub = ""; else c.title = ""; } } if (hR) c.right = hR.text.trim(); if (hL) c.left = hL.text.trim(); if (ch) c.chart = ch.chart; if (tb) c.table = tb.rows; return c;
  }
  /** every slide in a new look; words, pictures, charts and notes stay. o = {motif, only: [index], pictures, looks: {index: look}, measure} */
  function redesign(deck, o) {
    const x = o || {}, out = [], pics = [], arts = []; let was = "";
    deck.slides.forEach((s, i) => {
      if (x.only && !x.only.includes(i)) { out.push(s); was = ""; return; }
      const c = contentOf(s); if (!c.title && !c.points.length && !c.src && !c.chart && !c.table && !c.quote) { out.push(s); return; }
      if (c.points.length > 8 || s.items.some((q) => q.type === "image" && q.w === deck.w && q.fit === "fill")) { out.push(s); was = ""; return; }                    // more than a look can hold: left as it is, no word lost
      const r = make(Object.assign(c, x.extra && x.extra[i]), deck, { i, n: deck.slides.length, was, motif: x.motif, pictures: !!x.pictures, look: x.looks && x.looks[i], measure: x.measure }); r.slide.id = s.id; if (s.hidden) r.slide.hidden = true; if (s.transition && s.transition !== "none") r.slide.transition = s.transition;
      was = r.look; out.push(r.slide); r.pics.forEach((p) => pics.push(Object.assign({ slide: s.id }, p))); r.arts.forEach((p) => arts.push(Object.assign({ slide: s.id }, p)));
    }); return { slides: out, pics, arts };
  }
  /** a corner with nothing in it for a w x h picture; the bottom right first */
  function corner(items, w, h, W, H, where) {
    const g = 26, C = { br: [W - w - g, H - h - g], tr: [W - w - g, g], bl: [g, H - h - g], tl: [g, g] }, solid = (it) => it.type !== "shape" || String(it.text || "").trim(), used = (it) => (it.type === "text" ? String(it.text || "").trim() : true), over = (c) => items.filter((it) => solid(it) && used(it) && !(it.type === "image" && it.w > W * 0.4 && it.h > H * 0.6)).reduce((a, it) => a + Math.max(0, Math.min(c[0] + w, it.x + it.w) - Math.max(c[0], it.x)) * Math.max(0, Math.min(c[1] + h, it.y + it.h) - Math.max(c[1], it.y)), 0);
    if (where && C[where]) return { x: C[where][0], y: C[where][1], w, h }; const best = ["br", "tr", "bl", "tl"].map((k) => [k, over(C[k])]).sort((a, b) => a[1] - b[1])[0][0]; return { x: C[best][0], y: C[best][1], w, h };
  }
  /** words on a floor that runs back to the vanishing point, on a canvas W x H (nothing behind them) */
  function vanish(doc, words, W, H, o) {
    const x = o || {}, mk = (w, h) => { const c = doc.createElement("canvas"); c.width = w; c.height = h; return c; }, w = String(words || "").trim().toUpperCase(), parts = w.split(/\s+/), L = [w]; if (w.length > 14 && parts.length > 1) { L.length = 0; const half = w.length / 2; let a = ""; for (const p of parts) { if (a && a.length + p.length / 2 > half && !L.length) { L.push(a); a = p; } else a = a ? a + " " + p : p; } L.push(a); }
    const f = mk(1600, 420 * L.length), g = f.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle"; const font = `900 400px ${x.font === "Impact" || !x.font ? "Impact, 'Arial Black', sans-serif" : `'${x.font}', Impact, sans-serif`}`; g.fillStyle = x.color || "#ff8a1f";
    L.forEach((t, i) => { g.save(); g.font = font; g.textBaseline = "alphabetic"; const m = g.measureText(t), up = m.actualBoundingBoxAscent || 290, dn = m.actualBoundingBoxDescent || 0, z = 416 / (up + dn); g.translate(800, 420 * i + 2); g.scale(1560 / m.width, z); g.fillText(t, 0, up); g.restore();   /* the letters fill their line: no empty ground to run back */ });
    const c = mk(W, H), q = c.getContext("2d"), far = x.far || 0.26, y0 = H * 0.06, y1 = H * 0.97; q.imageSmoothingQuality = "high";
    for (let y = Math.floor(y0); y < y1; y++) { const t = (y - y0) / (y1 - y0), k = far + (1 - far) * t, v = 1 - (1 / k - 1) / (1 / far - 1), k2 = far + (1 - far) * Math.min(1, (y + 1 - y0) / (y1 - y0)), v2 = 1 - (1 / k2 - 1) / (1 / far - 1), w2 = W * 0.98 * k; q.globalAlpha = Math.min(1, 0.35 + 0.65 * t * 1.6); q.drawImage(f, 0, v * f.height, f.width, Math.max(0.5, (v2 - v) * f.height), (W - w2) / 2, y, w2, 1.6); }
    return c;
  }
  const api = { best, LOOKS, MOTIFS, PAL, palette, clean, lookFor, make, contentOf, redesign, corner, vanish, ratio, type };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.H3SlideLooks = api;
})(typeof window !== "undefined" ? window : globalThis);
