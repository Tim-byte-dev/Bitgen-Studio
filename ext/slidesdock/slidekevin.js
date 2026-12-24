/* ext/slidesdock/slidekevin.js — 🎞 KEVIN'S HANDS IN SLIDES (3.539.0), window.H3SlideKevin - the page half of lib/slideAgentTools.js. Tim (24 Dec, verbatim):
 * "kevin should also be able to work on slides and be creative".
 *   act({do: "slides_state"})          the presentation that is open, slide by slide, every item numbered (what lib/slideDesign.js reads)
 *   act({do: "slides_build", deck})    a new presentation (an unsaved one is asked about first), every slide in its look (slidelooks.js), your logo, the AI pictures queued
 *   act({do: "slides_apply", ops})     the changes, one undo step; what is not named stays as it is; new words are set to fit their box
 *   act({do: "slides_undo"})           his last change taken back
 *   snap()                             what is open, in a few words (static/opendocs.js)
 */
(function (root) {
  "use strict";
  const doc = root.document; if (!doc) return;
  const H = () => root.H3Slides, K = () => root.SlideCore, L = () => root.H3SlideLooks, AI = () => root.H3SlideAI, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const g = doc.createElement("canvas").getContext("2d"), measure = (t, size, font, b) => { g.font = `${b ? 700 : 400} 100px '${font}', sans-serif`; return (g.measureText(t).width * size) / 100; };
  const styled = () => !!((doc.getElementById("styleSel") || {}).value);                  // an image style is picked: AI pictures can be made
  let MARK = null;                                                                        // {undo, changes} of his last change
  async function show() {
    const d = doc.getElementById("slidesdock"); if (d && d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone("slidesdock", "tX_slidesdock");
    if (d && d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse("slidesdock");
    for (let i = 0; i < 60 && !(H() && H().St.deck && H().St.booted); i++) await sleep(100); if (!H() || !H().St.deck) throw new Error("the Slides docker is not loaded on this page"); if (H().St.edit) H().endEdit();
  }
  const empty = (d) => !d.slides.some((s) => (s.items || []).some((i) => String(i.text || "").trim() || i.src || i.type === "chart" || i.type === "table" || (i.type === "shape" && !i.lock)));
  function snap() { const h = H(); if (!h || !h.St.deck) return null; const d = h.St.deck; return { title: h.St.name, blank: empty(d), cur: h.St.cur + 1, count: d.slides.length, slides: d.slides.slice(0, 40).map((s) => K().titleOf(s) || (L().contentOf(s).title || "")) }; }
  function state() {
    const h = H(), d = h.St.deck, T = K().theme(d); return { title: h.St.name, cur: h.St.cur + 1, w: d.w, h: d.h, theme: d.theme || "plain", colours: { bg: T.bg, title: T.title, text: T.text, accent: T.accent, accent2: T.accent2 }, seen: h.St.changes,
      slides: d.slides.map((s) => { const c = L().contentOf(s), holds = {}; for (const k of ["title", "sub", "points", "points2", "left", "right", "number", "quote", "by"]) if (c[k] && c[k].length) holds[k] = c[k]; if (c.src) holds.has_picture = true; if (c.chart) holds.chart = c.chart.type; if (c.table) holds.table = true;
        return { title: c.title, holds, notes: s.notes || "", bg: K().bgOf(s, d), items: s.items.map((it, n) => { const o = { n: n + 1, type: it.type, role: it.role || "", x: it.x, y: it.y, w: it.w, h: it.h }; if (it.type === "text" || (it.type === "shape" && it.text)) { const k = K().textLook(it, d); Object.assign(o, { text: it.text || "", size: k.size, color: String(k.color).toLowerCase(), font: k.font }); } if (it.type === "shape") { o.shape = it.shape; o.fill = K().shapeLook(it, d).fill; } if (it.type === "table") o.table = it.rows; return o; }) }; }) };
  }
  /* ---- pictures */
  const hash = (t) => { let h = 5381; for (const c of String(t)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
  async function load(src) { const im = new root.Image(); im.src = src; await Promise.race([im.decode ? im.decode() : new Promise((r, n) => { im.onload = r; im.onerror = n; }), sleep(20000).then(() => { throw new Error("too slow"); })]); return im; }
  function canvasOf(im, max) { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = doc.createElement("canvas"); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c; }
  /** a logo's plain ground taken away (from the edges in), its colour changed when asked -> {url, w, h, light} */
  async function logoOf(o, bg) {
    const c = canvasOf(await load(o.src), 900), q = c.getContext("2d", { willReadFrequently: true }), I = q.getImageData(0, 0, c.width, c.height), D = I.data, W = c.width, HH = c.height, P = (x, y) => (y * W + x) * 4, near = (a, r) => Math.abs(D[a] - r[0]) + Math.abs(D[a + 1] - r[1]) + Math.abs(D[a + 2] - r[2]) < 60;
    const cs = [P(0, 0), P(W - 1, 0), P(0, HH - 1), P(W - 1, HH - 1)], r = [D[cs[0]], D[cs[0] + 1], D[cs[0] + 2]], plain = cs.every((a) => D[a + 3] > 200 && near(a, r)); let see = cs.some((a) => D[a + 3] < 40), keep = null;
    if (plain) { keep = new Uint8ClampedArray(D); const st = [], seen = new Uint8Array(W * HH), push = (x, y) => { const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < HH && !seen[i] && near(i * 4, r)) { seen[i] = 1; st.push(i); } }; for (let x = 0; x < W; x++) { push(x, 0); push(x, HH - 1); } for (let y = 0; y < HH; y++) { push(0, y); push(W - 1, y); } while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; D[i * 4 + 3] = 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); } see = true; }
    let n = 0, a = 0, b = 0, e = 0, x0 = W, y0 = HH, x1 = 0, y1 = 0; for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { const i = P(x, y); if (D[i + 3] > 60) { n++; a += D[i]; b += D[i + 1]; e += D[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } if (!n) return { url: c.toDataURL("image/png"), w: W, h: HH };
    const hx = (v) => Math.round(v / n).toString(16).padStart(2, "0"), mean = "#" + hx(a) + hx(b) + hx(e);
    if (o.recolor && see) { const k = [1, 3, 5].map((i) => parseInt(o.recolor.slice(i, i + 2), 16)); for (let i = 0; i < D.length; i += 4) if (D[i + 3]) { D[i] = k[0]; D[i + 1] = k[1]; D[i + 2] = k[2]; } }
    else if (keep && bg.some((h) => L().ratio(mean, h) < 1.5)) { D.set(keep); x0 = 0; y0 = 0; x1 = W - 1; y1 = HH - 1; }                       // it would vanish on that colour: it keeps its own ground
    q.putImageData(I, 0, 0); const t = doc.createElement("canvas"); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1; t.getContext("2d").drawImage(c, -x0, -y0); return { url: t.toDataURL("image/png"), w: t.width, h: t.height };
  }
  /** his logo on these slides (one that is there already is moved / coloured, never doubled) -> how many */
  async function putLogo(d, slides, o, notes) {
    const id = "logo" + hash(o.src); let P; try { P = await logoOf(o, slides.map((s) => K().bgOf(s, d))); } catch (e) { notes.push("your logo did not load - is it still in the reference docker?"); return 0; }
    d.media[id + (o.recolor ? hash(o.recolor) : "")] = P.url; const key = "media:" + id + (o.recolor ? hash(o.recolor) : ""), k = Math.min(210 / P.w, 92 / P.h), w = Math.round(P.w * k), h = Math.round(P.h * k);
    for (const s of slides) { const was = s.items.find((i) => i.src && i.src.startsWith("media:" + id)), b = was && !o.where ? { x: was.x, y: was.y, w: was.w, h: Math.round(was.w * P.h / P.w) } : L().corner(s.items.filter((i) => i !== was), w, h, d.w, d.h, o.where); if (was) Object.assign(was, b, { src: key }); else s.items.push(Object.assign({ id: K().uid(), type: "image", src: key, fit: "contain", text: "" }, b)); } return slides.length;
  }
  function vanishInto(d, s, it, text, color) { const T = K().theme(d), c = L().vanish(doc, text, Math.max(320, Math.round(it.w)), Math.max(180, Math.round(it.h)), { color: color || (L().ratio(T.accent, K().bgOf(s, d)) > 1.8 ? T.accent : T.title), font: T.titleFont === "Impact" ? "Impact" : T.titleFont }), id = "w" + K().uid().slice(1); d.media[id] = c.toDataURL("image/png"); it.src = "media:" + id; it.fit = "fill"; }
  async function photoInto(d, it, src, notes) { try { const c = canvasOf(await load(src), 1600), id = "p" + hash(src); d.media[id] = c.toDataURL("image/jpeg", 0.9); it.src = "media:" + id; return true; } catch (e) { notes.push("a picture did not load"); return false; } }
  const setTheme = (d, t) => { const T = K().theme(d), b = K().cleanBrand(Object.assign({ name: "Kevin's design", bg: T.bg, title: T.title, text: T.text, accent: T.accent, accent2: T.accent2, font: T.font, titleFont: T.titleFont }, t)); if (b) { d.brand = b; d.theme = "brand"; } };
  /** a slide in a look, with what comes with it done -> its AI picture jobs */
  async function finish(d, s, r, content, notes) {
    for (const a of r.arts) { const it = s.items.find((q) => q.id === a.item); if (it) vanishInto(d, s, it, a.text, a.color); }
    if (content && content.photoSrc) { const it = s.items.find((q) => q.type === "image" && !q.src); if (it) await photoInto(d, it, content.photoSrc, notes); }
    return r.pics.filter((p) => { const it = s.items.find((q) => q.id === p.item); return it && !it.src; }).map((p) => ({ slide: s.id, item: p.item, prompt: p.prompt }));
  }
  const withPhoto = (c) => (c && c.photoSrc ? Object.assign({}, c, { picture: c.picture || "photo" }) : c);

  async function build(D) {
    await show(); const h = H(), cur = h.St.deck; if (!empty(cur) && !(await h.okToLeave())) throw new Error(`"${h.St.name}" stays open - save it first, or say what to change on it`);
    const d = K().newDeck("plain", "16:9"), notes = [], jobs = [], looks = [], pics = styled(); setTheme(d, D.theme); d.slides = []; let was = "";
    const S = D.slides || []; for (let i = 0; i < S.length; i++) { const r = L().make(withPhoto(S[i]), d, { i, n: S.length, was, motif: D.motif, pictures: pics || !!S[i].photoSrc, measure }); was = r.look; looks.push(r.look); d.slides.push(r.slide); jobs.push(...(await finish(d, r.slide, r, S[i], notes))); }
    if (!d.slides.length) throw new Error("there were no slides in it"); let logo = 0; if (D.logo) logo = await putLogo(d, d.slides, D.logo, notes);
    if (!pics && S.some((s) => s.picture)) notes.push("no AI pictures: no image style is picked in the prompt docker (Basic Settings, Image)");
    h.load(d, String(D.title || "Presentation").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "Presentation", { dirty: true }); h.msg(`🎨 ${d.slides.length} slides designed - 💾 Save keeps them`); MARK = null; if (jobs.length && AI()) AI().queuePictures(jobs);
    return { title: h.St.name, count: d.slides.length, looks, pictures: jobs.length, logo, notes };
  }
  const cut = (t) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > 50 ? s.slice(0, 47) + "…" : s; };
  async function apply(ops, seen) {
    await show(); const h = H();
    const d0 = h.St.deck, snap0 = d0.slides.map((s) => s.id), did = [], notes = [], jobs = [], pics = styled(), W = JSON.parse(JSON.stringify(Object.assign({}, d0, { media: {} }))); W.media = Object.assign({}, d0.media);
    if (seen != null && h.St.changes !== seen) throw new Error("the slides were changed meanwhile - ask me again");
    const at = (i) => W.slides.find((s) => s.id === snap0[i]), nm = (i) => `slide ${i + 1}`, many = (T) => (T.length === snap0.length && T.length > 1 ? "every slide" : T.map(nm).join(", ")), num = W.slides.map((s) => s.items.map((it) => it.id)), T0 = () => K().theme(W);
    for (const o of ops) if (o.op === "theme") { setTheme(W, o.theme); did.push("new colours for the whole deck"); }
    for (const o of ops) {
      const s = o.slide != null ? at(o.slide) : null; if (o.slide != null && !s) continue;
      if (o.op === "item") {
        const it = s.items.find((q) => q.id === num[o.slide][o.item - 1]); if (!it) continue; if (o.delete) { s.items.splice(s.items.indexOf(it), 1); did.push(`${nm(o.slide)}: ${it.text ? `"${cut(it.text)}"` : "a " + it.type} taken out`); continue; }
        const st = it.st = Object.assign({}, it.st || {}), was = cut(it.text), z0 = K().textLook(it, W).size, said = []; if (o.text != null) { it.text = o.text; said.push(`"${was}" → "${cut(o.text)}"`); } if (o.color) { st.color = o.color; said.push("now " + o.color); } if (o.fill) { it.fill = o.fill; said.push("filled " + o.fill); } if (o.font) { st.font = o.font; said.push(o.font); } for (const k of ["b", "i"]) if (o[k] != null) { st[k] = o[k]; said.push((o[k] ? "" : "not ") + (k === "b" ? "bold" : "italic")); } if (o.align) { st.align = o.align; said.push(o.align); }
        for (const k of ["x", "y", "w", "h"]) if (o[k] != null) it[k] = Math.max(k === "w" || k === "h" ? 8 : -W.w, o[k]); if (o.x != null || o.y != null) said.push("moved"); if (o.w != null || o.h != null) said.push("resized");
        if ((o.size || o.text != null || o.font || o.b) && it.text && it.type !== "table") { const k = K().textLook(it, W), want = o.size || z0, F = L().type(measure), room = it.type === "shape" ? it.w - 16 : it.w, fits = (z) => F.fit(it.text, room, it.h, z, 8, k.font, k.b) >= z; if (o.size && !fits(want) && it.type === "text") { const need = F.lines(it.text, want, k.font, k.b, it.w - 10) * want * 1.2 + 12, up = k.valign === "bottom" ? need - it.h : 0, below = s.items.filter((q) => q !== it && q.type !== "shape" && q.x < it.x + it.w && q.x + q.w > it.x && q.y >= it.y + it.h - 4).sort((a, b) => a.y - b.y)[0], free = (below ? below.y : W.h - 16) - it.y; if (up ? it.y - up > 8 : need <= free) { if (up) it.y = Math.round(it.y - up); it.h = Math.round(need); } } const z = F.fit(it.text, room, it.h, want, 8, k.font, k.b); st.size = z; if (o.size) said.push(z > z0 ? "bigger" : z < z0 ? "smaller" : "the same size (no room for more)"); }
        if (said.length) did.push(`${nm(o.slide)}: ${said.join(", ")}`);
      } else if (o.op === "add") {
        const a = o.item, w = Math.round((a.w || (a.type === "text" ? 0.5 : 0.18)) * W.w), hh = Math.round((a.h || (a.type === "text" ? 0.12 : 0.18)) * W.h), b = a.x != null && a.y != null ? { x: Math.round(a.x * W.w), y: Math.round(a.y * W.h), w, h: hh } : L().corner(s.items, w, hh, W.w, W.h), it = Object.assign({ id: K().uid(), type: a.type, text: a.text || "" }, b);
        if (a.type === "shape") { it.shape = a.shape; it.fill = a.fill || T0().accent; if (it.text) it.st = { size: a.size || 26, color: a.color || L().best(it.fill), b: !!a.b }; } else { it.st = { size: a.size || 28, color: a.color || (L().ratio(T0().text, K().bgOf(s, W)) > 3 ? T0().text : L().best(K().bgOf(s, W))), b: !!a.b, align: ["left", "center", "right"].includes(a.align) ? a.align : "left" }; it.st.size = L().type(measure).fit(it.text, it.w, it.h, it.st.size, 10, T0().font, it.st.b); } s.items.push(it); did.push(`${nm(o.slide)}: ${it.text ? `"${cut(it.text)}"` : "a " + it.shape} added`);
      } else if (o.op === "look" || o.op === "insert") {
        const old = s ? L().contentOf(s) : {}, c = withPhoto(Object.assign({}, old, o.content)); if (o.content.points && !o.content.points2 && o.content.look !== "compare") c.points2 = []; if (o.content.look && o.content.look !== "number" && !o.content.number && c.number) { c.points = [c.number].concat(c.points || []); c.number = ""; }
        const i = s ? W.slides.indexOf(s) : Math.min(W.slides.length, o.after), r = L().make(c, W, { i, n: W.slides.length, pictures: pics || !!c.photoSrc, look: o.content.look, measure }); if (s) { r.slide.id = s.id; if (!r.slide.notes) r.slide.notes = s.notes || ""; W.slides[i] = r.slide; did.push(`${nm(o.slide)}: a new look (${r.look})`); } else { const prev = o.after > 0 ? W.slides.findIndex((q) => q.id === snap0[o.after - 1]) : -1; W.slides.splice(prev + 1, 0, r.slide); did.push(`a new slide ${prev + 2} (${r.look}${c.title ? `: "${cut(c.title)}"` : ""})`); } jobs.push(...(await finish(W, r.slide, r, c, notes)));
      } else if (o.op === "redesign") {
        if (o.theme) setTheme(W, o.theme); const r = L().redesign(W, { only: o.only || null, looks: o.looks, extra: o.extra, motif: o.motif, pictures: pics, measure }), before = W.slides; W.slides = r.slides; for (const s2 of W.slides) if (!before.includes(s2)) jobs.push(...(await finish(W, s2, { arts: r.arts.filter((q) => q.slide === s2.id), pics: r.pics.filter((q) => q.slide === s2.id) }, null, notes))); const n = W.slides.filter((s2) => !before.includes(s2)).length; if (n) did.push(`${n === W.slides.length ? "all " + n : n} slide${n > 1 ? "s" : ""} designed again - every word kept`); if (n < (o.only || W.slides).length) notes.push(`${(o.only || W.slides).length - n} slide(s) left as they were (empty, or more on them than a look can hold)`);
      } else if (o.op === "remove") { if (W.slides.length > 1) { W.slides.splice(W.slides.indexOf(s), 1); did.push(`${nm(o.slide)} taken out`); }
      } else if (o.op === "move") { K().moveSlide(W, W.slides.indexOf(s), o.to); did.push(`${nm(o.slide)} is now slide ${W.slides.indexOf(s) + 1}`);
      } else if (o.op === "bg") { const T = o.slides.map(at).filter(Boolean); for (const q of T) { q.bg = o.color; for (const it of q.items) if (it.type === "text" && it.text && it.w * it.h && !q.items.some((z) => z !== it && (z.type === "shape" || z.type === "image") && q.items.indexOf(z) < q.items.indexOf(it) && z.x <= it.x + 4 && z.y <= it.y + 4 && z.x + z.w >= it.x + it.w - 4 && z.y + z.h >= it.y + it.h - 4) && L().ratio(K().textLook(it, W).color, o.color) < 3) it.st = Object.assign({}, it.st || {}, { color: L().best(o.color) }); } did.push(`${many(o.slides)}: the background ${o.color}`);
      } else if (o.op === "logo") { const n = await putLogo(W, o.slides.map(at).filter(Boolean), o, notes); if (n) did.push(`your logo on ${many(o.slides)}`);
      } else if (o.op === "words") {
        const lg = s.items.find((q) => /^media:logo/.test(q.src || "")), B = s.items.filter((q) => q !== lg && (String(q.text || "").trim() || (q.type !== "shape" && q.type !== "text"))).map((q) => { const k = q.type === "text" ? K().textLook(q, W) : null, hh = k ? Math.min(q.h, L().type(measure).lines(q.text, k.size, k.font, k.b, q.w - 10) * k.size * 1.2 + 10) : q.h, y0 = k && k.valign === "bottom" ? q.y + q.h - hh : k && k.valign === "middle" ? q.y + (q.h - hh) / 2 : q.y; return [y0, y0 + hh]; }).sort((a, b) => a[0] - b[0]); let y = 0, best = { y: Math.round(W.h * 0.5), h: 0 }; for (const [a, b] of B.concat([[W.h, W.h]])) { if (a - y > best.h) best = { y, h: a - y }; y = Math.max(y, b); }
        const same = s.items.find((q) => q.type === "text" && String(q.text || "").replace(/\s+/g, " ").trim().toLowerCase() === o.text.toLowerCase()); if (same) { s.items.splice(s.items.indexOf(same), 1); if (best.h < W.h * 0.34) best = { y: Math.round(W.h * 0.42), h: Math.round(W.h * 0.58) }; } const ok = best.h >= W.h * 0.22, bx = ok ? best : { y: Math.round(W.h * 0.5), h: Math.round(W.h * 0.5) }, it = { id: K().uid(), type: "image", x: 0, y: bx.y, w: W.w, h: Math.max(60, bx.h), src: "", fit: "fill", text: "" }; vanishInto(W, s, it, o.text, o.color); if (ok) s.items.push(it); else s.items.unshift(it); if (lg && lg.y + lg.h > it.y) { Object.assign(lg, L().corner(s.items.filter((q) => q !== lg), lg.w, lg.h, W.w, W.h)); s.items.splice(s.items.indexOf(lg), 1); s.items.push(lg); } did.push(`${nm(o.slide)}: "${cut(o.text)}" running back to the vanishing point`);
      } else if (o.op === "photo" || o.op === "picture") {
        let it = s.items.find((q) => q.type === "image" && q.role === "pic") || s.items.filter((q) => q.type === "image" && !/^media:logo/.test(q.src || "")).sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (o.op === "picture" && !pics) { notes.push("no AI picture: no image style is picked in the prompt docker"); continue; }
        if (!it) { const c = Object.assign(L().contentOf(s), { picture: "x" }), r = L().make(c, W, { i: W.slides.indexOf(s), n: W.slides.length, pictures: true, look: c.points.length ? "split" : "picture", measure }); r.slide.id = s.id; r.slide.notes = s.notes || ""; W.slides[W.slides.indexOf(s)] = r.slide; it = r.slide.items.find((q) => q.type === "image"); if (!it) { notes.push(`${nm(o.slide)} has no room for a picture`); continue; } }
        if (o.op === "photo") { if (await photoInto(W, it, o.src, notes)) did.push(`${nm(o.slide)}: your picture`); } else { it.src = ""; it.role = "pic"; jobs.push({ slide: s.id, item: it.id, prompt: o.prompt + ". No text, no words, no letters." }); did.push(`${nm(o.slide)}: a new picture`); }
      } else if (o.op === "notes") { s.notes = o.text; did.push(`${nm(o.slide)}: speaker notes`); } else if (o.op === "transition") { for (const q of o.slides.map(at).filter(Boolean)) q.transition = o.to; did.push(`${many(o.slides)}: ${o.to}`); }
    }
    if (h.St.changes !== (seen == null ? h.St.changes : seen)) throw new Error("the slides were changed meanwhile - ask me again");
    if (did.length) { const cur = h.St.cur, id = (h.slide() || {}).id; h.step(); const C = K().clean(W), d = h.St.deck; Object.assign(d.media, W.media); d.theme = C.theme; if (C.brand) d.brand = C.brand; else delete d.brand; d.slides = C.slides; const i = d.slides.findIndex((s) => s.id === id); const first = ops.map((o) => (o.slide != null ? d.slides.findIndex((s) => s.id === snap0[o.slide]) : -1)).find((k) => k >= 0); h.go(first != null ? first : i >= 0 ? i : Math.min(cur, d.slides.length - 1)); h.changed(); MARK = { n: h.St.undo.length, changes: h.St.changes, is: JSON.stringify(h.St.deck.slides.map((s) => [s.id, s.notes, s.items.map((i) => Object.assign({}, i, { src: "", fit: "" }))])) }; h.msg("🎨 " + did[0] + (did.length > 1 ? ` + ${did.length - 1} more` : "") + " - Ctrl+Z takes it back"); if (jobs.length && AI()) AI().queuePictures(jobs); }
    return { title: h.St.name, did, notes, pictures: jobs.length, count: h.St.deck.slides.length };
  }
  async function undo() { await show(); const h = H(); if (!MARK || h.St.undo.length < MARK.n) throw new Error("there is no change of mine on these slides to take back"); const bare = () => JSON.stringify(h.St.deck.slides.map((s) => [s.id, s.notes, s.items.map((i) => Object.assign({}, i, { src: "", fit: "" }))])); if (h.St.changes !== MARK.changes && bare() !== MARK.is) throw new Error("the slides were changed since - Ctrl+Z takes the steps back one by one");
    const got = {}; for (const s of h.St.deck.slides) for (const it of s.items) if (it.type === "image" && it.src) got[it.id] = [it.src, it.fit];      // an AI picture that came meanwhile stays
    while (h.St.undo.length >= MARK.n) h.undo(); let late = 0; for (const s of h.St.deck.slides) for (const it of s.items) if (it.type === "image" && !it.src && got[it.id]) { it.src = got[it.id][0]; it.fit = got[it.id][1]; late++; } if (late) h.changed(); MARK = null; return { title: h.St.name, did: `"${h.St.name}" is back as it was before my last change` }; }
  async function act(a) {
    try {
      if (a.do === "slides_state") { await show(); return { ok: true, result: JSON.stringify(state()) }; } if (a.do === "slides_build") return { ok: true, result: JSON.stringify(await build(a.deck || {})) };
      if (a.do === "slides_apply") return { ok: true, result: JSON.stringify(await apply(a.ops || [], a.seen)) }; if (a.do === "slides_undo") return { ok: true, result: JSON.stringify(await undo()) }; return { ok: false, why: "Slides does not know " + a.do };
    } catch (e) { return { ok: false, why: String((e && e.message) || e) }; }
  }
  root.H3SlideKevin = { act, snap, state, logoOf };
})(typeof window !== "undefined" ? window : globalThis);
