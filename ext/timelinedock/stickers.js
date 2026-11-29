/* bitGen Studio — ext/timelinedock/stickers.js (3.29.0): 😀 STICKERS, EMOJI AND GIFS ON THE TIMELINE (window.TlStickers).
 * EDITOR-GAP R1.6: "Stickers / emoji / GIF overlay library (local, searchable)" (Tim: "continue with next catchup item").
 *
 *   😀 on the timeline's menu bar opens the library (a dialog with a title bar, the timeline usable under it):
 *     🔍 search     one box for everything: emoji by their Unicode names, bitGen's stickers by name and tags, yours by
 *                   file name and the tags you give them - with words typed, every source is searched at once
 *     😀 Emoji      every emoji (Unicode 16 list up to Emoji 15), by group; drawn by the computer's own emoji font
 *     ✨ Stickers   bitGen's own drawings (arrows, callouts, badges, shapes) in any colour; a badge's word can be changed
 *     📁 Mine       YOUR stickers - the <projects>/Stickers folder, the same for every project: PNG, JPEG, WebP, SVG, GIF,
 *                   APNG. ⬆ Import (or drop files on the list), 🏷 tags, ✕ deletes (kept in Stickers/.deleted). ▶ = animated
 *     🕘 Recent     the last ones you used
 *   Click one: it goes on the timeline at the position marker, on a NEW layer, a third of the picture high in the middle -
 *   picked, so the canvas's Move tool places, sizes and turns it at once. A still -> an image layer; an animated GIF / APNG ->
 *   a looping transparent clip on a video layer (lib/stickers.js converts it once) that moves in the preview and the movie.
 *   ⏱ Length = how long it stays (an animated one is made that long).
 * Pure (Node: scripts/test-stickers-32900.js): scaleFor, trimBox, searchAll, emojiTiles.
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  /** the tf.scale that makes a clip `frac` of the picture's height: an image's own size is its width capped at the picture's
   *  width (clipTransform.js), a video layer's its pixel size */
  function scaleFor(kind, w, h, W, H, frac) {
    if (!(w > 0 && h > 0 && W > 0 && H > 0)) return 1;
    const dw = kind === "image" ? Math.min(w, W) : w, dh = h * dw / w;
    return Math.max(0.02, Math.min(8, Math.round(((frac || 1 / 3) * H / dh) * 10000) / 10000));
  }
  /** the box round what is drawn (alpha > 8) in RGBA pixels -> {x, y, w, h} (null: nothing drawn), with `pad` px kept */
  function trimBox(px, w, h, pad) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const p = pad || 0; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(w - 1, x1 + p); y1 = Math.min(h - 1, y1 + p);
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  const words = (q) => String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  /** every word of the search starts a word of the text ("cat" finds "cat face", not "location") */
  const matcher = (q) => { const R = words(q).map((w) => new RegExp("(^|[^\\p{L}\\p{N}])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "u")); return (h) => R.every((r) => r.test(h)); };
  /** the emoji list (H3EmojiList) -> tiles [{k: "emoji", id: the emoji, label, group}], the Component group left out */
  function emojiTiles(E, group) {
    if (!E) return [];
    return E.list.filter((x) => E.groups[x[2]] !== "Component" && (group == null || group === "" || x[2] === +group)).map((x) => ({ k: "emoji", id: x[0], label: x[1], group: E.groups[x[2]], sub: E.subs[x[3]] }));
  }
  /** one search over every source -> {emoji, pack, mine} each the matching tiles (every word of q in the name / tags) */
  function searchAll(q, E, pack, mine, max) {
    const m = max || 300, hit = matcher(q);
    const em = emojiTiles(E).filter((t) => hit((t.label + " " + t.sub + " " + t.group).toLowerCase())).slice(0, m);
    const pk = (pack || []).filter((s) => hit((s.name + " " + s.tags + " " + s.id).toLowerCase())).map((s) => ({ k: "pack", id: s.id, label: s.name }));
    const mn = (mine || []).filter((s) => hit((s.name + " " + (s.tags || []).join(" ") + (s.anim ? " gif animated" : "")).toLowerCase())).map((s) => ({ k: "mine", id: s.name, label: s.name, anim: s.anim, type: s.type }));
    return { emoji: em, pack: pk, mine: mn };
  }
  const pure = { scaleFor, trimBox, searchAll, emojiTiles, matcher };
  if (typeof module === "object" && module.exports) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Twemoji Mozilla", "EmojiOne Color", sans-serif';
  const KEY = "h3.stickers";
  const st = { tab: "emoji", group: 0, mine: [], dir: "", dlg: null, busy: false, last: null,
    prefs: (() => { try { return Object.assign({ col: "#f59e2c", word: "", len: 4, recent: [] }, JSON.parse(root.localStorage.getItem(KEY) || "{}")); } catch (e) { return { col: "#f59e2c", word: "", len: 4, recent: [] }; } })() };
  const save = () => { try { root.localStorage.setItem(KEY, JSON.stringify(st.prefs)); } catch (e) { /* private mode */ } };
  function ready() { try { return !!(root.TlDlg && root.TlCanvas && typeof tl !== "undefined" && typeof mkLayer === "function"); } catch (e) { return false; } }
  function ph() { try { return typeof playhead === "number" && isFinite(playhead) ? playhead : 0; } catch (e) { return 0; } }
  function say(t, bad) { const m = $("tstkMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8a80" : ""; } }
  function script(src, name) {
    if (root[name]) return Promise.resolve(root[name]);
    return new Promise((ok, no) => { const s = doc.createElement("script"); s.src = src + "?v=" + encodeURIComponent((root.H3_VERSION || "") + ""); s.onload = () => (root[name] ? ok(root[name]) : no(new Error(src + " did not load"))); s.onerror = () => no(new Error(src + " is missing")); doc.head.appendChild(s); });
  }
  const data = () => Promise.all([script("/static/emojilist.js", "H3EmojiList"), script("/static/stickerpack.js", "H3StickerPack")]);
  async function jfetch(u, o) { const r = await fetch(u, o); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || ("HTTP " + r.status)); return j; }
  async function loadMine() { try { const j = await jfetch("/api/stickers"); st.mine = j.items || []; st.dir = j.dir || ""; } catch (e) { st.mine = []; say("⚠ your stickers could not be read: " + e.message, true); } }

  /* ---- drawing a sticker to a PNG */
  function trimmedPng(cv) {
    const g = cv.getContext("2d"), px = g.getImageData(0, 0, cv.width, cv.height).data, b = trimBox(px, cv.width, cv.height, 6);
    if (!b) throw new Error("nothing was drawn - this computer's emoji font may not have it");
    const o = doc.createElement("canvas"); o.width = b.w; o.height = b.h; o.getContext("2d").drawImage(cv, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    return new Promise((ok, no) => o.toBlob((bl) => (bl ? ok(bl) : no(new Error("the picture could not be made"))), "image/png"));
  }
  function emojiPng(ch) {
    const cv = doc.createElement("canvas"); cv.width = 640; cv.height = 640;
    const g = cv.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "480px " + EMOJI_FONT; g.fillText(ch, 320, 340);
    return trimmedPng(cv);
  }
  function svgPng(svg, size) {
    return new Promise((ok, no) => {
      const im = new Image(); im.onload = () => { const cv = doc.createElement("canvas"); cv.width = cv.height = size || 768; cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); trimmedPng(cv).then(ok, no); };
      im.onerror = () => no(new Error("the SVG could not be drawn")); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }
  /* ---- onto the timeline */
  /** a tile -> the project file: {kind: image | video, name, w, h, dur} */
  async function asset(t) {
    const len = Math.max(0.5, Math.min(60, +st.prefs.len || 4));
    if (t.k === "emoji") return jfetch("/api/stickers/still?name=" + encodeURIComponent("emoji " + (t.label || "")), { method: "POST", headers: { "Content-Type": "image/png" }, body: await emojiPng(t.id) });
    if (t.k === "pack") { const svg = root.H3StickerPack.svgOf(t.id, t.col || st.prefs.col, t.word != null ? t.word : (st.prefs.word || undefined)); return jfetch("/api/stickers/still?name=" + encodeURIComponent(t.id), { method: "POST", headers: { "Content-Type": "image/png" }, body: await svgPng(svg) }); }
    if (t.k === "mine" && t.type === "svg") { const r = await fetch("/api/stickers/file/" + encodeURIComponent(t.id)); if (!r.ok) throw new Error("the SVG could not be read"); return jfetch("/api/stickers/still?name=" + encodeURIComponent(t.id), { method: "POST", headers: { "Content-Type": "image/png" }, body: await svgPng(await r.text(), 1024) }); }
    return jfetch("/api/stickers/use", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: t.id, secs: len }) });
  }
  /** a tile on the timeline at the marker (or `at`), on a new layer, picked -> {clip, layer} */
  async function place(t, at) {
    if (st.busy) return null;
    st.busy = true; say("⏳ " + (t.anim ? "making the animation (once)…" : "putting it on…"));
    try {
      const a = await (root.H3Busy && root.H3Busy.task ? root.H3Busy.task("Adding the sticker" + (t.label ? ": " + String(t.label).slice(0, 30) : ""), () => asset(t)) : asset(t));
      const S = root.TlCanvas.state, start = Math.round((at != null ? at : ph()) * 1000) / 1000, len = Math.max(0.5, Math.min(60, +st.prefs.len || 4));
      let clip, L;
      if (a.kind === "video") {
        const dur = +a.dur || len;
        clip = { name: a.name, src: "video", start, in: 0, out: Math.min(dur, len), dur, opacity: 1, sticker: t.k, tf: { x: 0, y: 0, scale: scaleFor("video", a.w, a.h, S.W, S.H), rot: 0 } };
        L = mkLayer("V" + (tl.vlayers.length + 2), [clip]); tl.vlayers.push(L);
      } else {
        clip = { name: a.name, start, len, opacity: 1, sticker: t.k, tf: { x: 0, y: 0, scale: scaleFor("image", a.w, a.h, S.W, S.H), rot: 0 } };
        L = mkLayer("I" + (tl.images.length + 1), [clip]); tl.images.push(L);
      }
      if (typeof tlSave === "function") tlSave();
      if (typeof renderTimeline === "function") renderTimeline();
      try { const C = root.TlCanvas; C.select(clip, C.layerOf(clip)); C.mark(); } catch (e) { /* picked when the canvas is there */ }
      const r = { k: t.k, id: t.id, label: t.label, anim: !!t.anim, type: t.type || "" };
      if (t.k === "pack") { r.col = t.col || st.prefs.col; if (st.prefs.word) r.word = st.prefs.word; }
      st.prefs.recent = [r].concat((st.prefs.recent || []).filter((x) => !(x.k === r.k && x.id === r.id && x.col === r.col && x.word === r.word))).slice(0, 40); save();
      say("😀 " + (t.label || a.name) + " on " + L.name + " at " + start.toFixed(2) + " s" + (a.kind === "video" ? " (animated, " + (+clip.out).toFixed(1) + " s - it loops)" : "") + " - drag it on the canvas with Move to place it");
      st.last = { clip, layer: L.name, asset: a };
      if (st.tab === "recent") paint();
      return st.last;
    } catch (e) { say("⚠ " + (e && e.message || e), true); return null; }
    finally { st.busy = false; }
  }

  /* ---- the dialog */
  const CSS = "#tlStkDlg .tstk-tabs{display:flex;gap:4px;flex-wrap:wrap}#tlStkDlg .tstk-tabs button.on{border-color:var(--tiger,#f59e2c);color:var(--tiger,#f59e2c)}"
    + "#tlStkDlg .tstk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:4px;max-height:46vh;overflow:auto;padding:2px;min-height:120px}"
    + "#tlStkDlg .tstk-t{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;border:1px solid var(--line,#3a342a);border-radius:8px;background:rgba(255,255,255,.04);cursor:pointer;padding:3px;overflow:hidden}"
    + "#tlStkDlg .tstk-t:hover{border-color:var(--tiger,#f59e2c);background:rgba(245,158,44,.1)}#tlStkDlg .tstk-t img{max-width:100%;max-height:100%;object-fit:contain}"
    + "#tlStkDlg .tstk-e{font-size:38px;line-height:1;font-family:" + EMOJI_FONT.replace(/"/g, "'") + "}"
    + "#tlStkDlg .tstk-a{position:absolute;left:3px;top:2px;font-size:10px;background:#000a;color:#fff;border-radius:4px;padding:0 3px}"
    + "#tlStkDlg .tstk-x,#tlStkDlg .tstk-g{position:absolute;top:1px;width:20px;height:20px;padding:0;border:0;border-radius:4px;background:#000b;color:#fff;font-size:11px;display:none;cursor:pointer}"
    + "#tlStkDlg .tstk-x{right:1px}#tlStkDlg .tstk-g{right:23px}#tlStkDlg .tstk-t:hover .tstk-x,#tlStkDlg .tstk-t:hover .tstk-g{display:block}"
    + "#tlStkDlg .tstk-h{grid-column:1/-1;font-size:.7rem;color:var(--dim,#9a917f);padding:4px 2px 0}#tlStkDlg .tstk-chips{display:flex;gap:3px;flex-wrap:wrap}#tlStkDlg .tstk-chips button{padding:1px 7px;font-size:.68rem}"
    + "#tlStkDlg .tstk-chips button.on{border-color:var(--tiger,#f59e2c);color:var(--tiger,#f59e2c)}#tlStkDlg .tstk-grid.drop{outline:2px dashed var(--tiger,#f59e2c)}";
  function tileHtml(t) {
    const a = ' data-k="' + t.k + '" data-id="' + esc(t.id) + '" title="' + esc(t.label + (t.anim ? " (animated)" : "")) + '"';
    if (t.k === "emoji") return '<button type="button" class="tstk-t"' + a + '><span class="tstk-e">' + esc(t.id) + "</span></button>";
    if (t.k === "pack") { const svg = root.H3StickerPack.svgOf(t.id, t.col || st.prefs.col, t.word != null ? t.word : (st.prefs.word || undefined)); return '<button type="button" class="tstk-t"' + a + (t.col ? ' data-col="' + esc(t.col) + '"' : "") + (t.word ? ' data-word="' + esc(t.word) + '"' : "") + '><img alt="" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '"></button>'; }
    return '<button type="button" class="tstk-t"' + a + ' data-anim="' + (t.anim ? 1 : 0) + '" data-type="' + esc(t.type || "") + '"><img alt="" loading="lazy" src="/api/stickers/file/' + encodeURIComponent(t.id) + '">' + (t.anim ? '<span class="tstk-a">▶ GIF</span>' : "")
      + (t.k === "mine" && !t.recent ? '<span class="tstk-g" role="button" title="🏷 Tags (what a search finds it by)">🏷</span><span class="tstk-x" role="button" title="✕ Delete (kept in Stickers/.deleted)">✕</span>' : "") + "</button>";
  }
  function paint() {
    const E = root.H3EmojiList, P = root.H3StickerPack, q = ($("tstkQ") || {}).value || "", g = $("tstkGrid"); if (!g || !E || !P) return;
    Array.prototype.forEach.call(doc.querySelectorAll("#tlStkDlg .tstk-tabs button"), (b) => b.classList.toggle("on", b.dataset.tab === st.tab && !q.trim()));
    const tools = $("tstkTools");
    let html = "";
    if (q.trim()) {
      const r = searchAll(q, E, P.STICKERS, st.mine), n = r.emoji.length + r.pack.length + r.mine.length;
      tools.innerHTML = '<span class="fx-dim">' + n + " found for “" + esc(q.trim()) + "” - everywhere (clear the search for the tabs)</span>";
      if (r.mine.length) html += '<div class="tstk-h">📁 Mine (' + r.mine.length + ")</div>" + r.mine.map(tileHtml).join("");
      if (r.pack.length) html += '<div class="tstk-h">✨ Stickers (' + r.pack.length + ")</div>" + r.pack.map(tileHtml).join("");
      if (r.emoji.length) html += '<div class="tstk-h">😀 Emoji (' + r.emoji.length + (r.emoji.length >= 300 ? "+" : "") + ")</div>" + r.emoji.map(tileHtml).join("");
      if (!n) html = '<div class="tstk-h">Nothing found - try another word (emoji use their Unicode names: “red heart”, “thumbs up”, “party popper”)</div>';
    } else if (st.tab === "emoji") {
      tools.innerHTML = '<div class="tstk-chips">' + E.groups.map((n, i) => n === "Component" ? "" : '<button type="button" class="ghost' + (i === st.group ? " on" : "") + '" data-g="' + i + '">' + esc(n) + "</button>").join("") + "</div>";
      html = emojiTiles(E, st.group).map(tileHtml).join("");
    } else if (st.tab === "pack") {
      tools.innerHTML = '<label>Colour <input type="color" id="tstkCol" value="' + esc(st.prefs.col) + '"></label> <label title="The word on a badge (NEW, SALE, LIVE, LABEL, Hi!, a number …) - empty: its own">Word <input id="tstkWord" maxlength="14" style="width:110px" placeholder="its own" value="' + esc(st.prefs.word) + '"></label>';
      html = P.STICKERS.map((s) => tileHtml({ k: "pack", id: s.id, label: s.name })).join("");
    } else if (st.tab === "mine") {
      tools.innerHTML = '<button type="button" id="tstkImp">⬆ Import…</button><input type="file" id="tstkFile" multiple accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.apng" hidden> <span class="fx-dim" title="' + esc(st.dir) + '">📁 ' + esc(st.dir || "Stickers") + " - put files there or drop them here</span>";
      html = st.mine.length ? st.mine.map((s) => tileHtml({ k: "mine", id: s.name, label: s.name + (s.tags && s.tags.length ? " - " + s.tags.join(", ") : ""), anim: s.anim, type: s.type })).join("")
        : '<div class="tstk-h">No stickers of your own yet - ⬆ Import PNG, WebP, SVG or GIF files (or drop them here); they stay for every project.</div>';
    } else {
      tools.innerHTML = '<span class="fx-dim">The last ones you used (this computer)</span>';
      const R = (st.prefs.recent || []).filter((x) => x.k !== "mine" || st.mine.some((m) => m.name === x.id));
      html = R.length ? R.map((x) => tileHtml(Object.assign({ recent: true }, x))).join("") : '<div class="tstk-h">Nothing used yet.</div>';
    }
    g.innerHTML = html;
    wireTools();
  }
  function wireTools() {
    Array.prototype.forEach.call(doc.querySelectorAll("#tstkTools .tstk-chips button"), (b) => { b.onclick = () => { st.group = +b.dataset.g; paint(); $("tstkGrid").scrollTop = 0; }; });
    const c = $("tstkCol"); if (c) c.oninput = () => { st.prefs.col = c.value; save(); clearTimeout(st.ct); st.ct = setTimeout(paint, 120); };
    const w = $("tstkWord"); if (w) w.onchange = () => { st.prefs.word = w.value.trim(); save(); paint(); };
    const imp = $("tstkImp"), f = $("tstkFile"); if (imp && f) { imp.onclick = () => f.click(); f.onchange = () => { importFiles(f.files); f.value = ""; }; }
  }
  async function importFiles(files) {
    const L = Array.from(files || []); if (!L.length) return;
    let n = 0; const errs = [];
    for (const fl of L) {
      try { await jfetch("/api/stickers/import?name=" + encodeURIComponent(fl.name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: fl }); n++; }
      catch (e) { errs.push(fl.name + ": " + e.message); }
    }
    await loadMine(); st.tab = "mine"; if ($("tstkQ")) $("tstkQ").value = ""; paint();
    say((n ? "📁 " + n + " sticker(s) added to your Stickers folder" : "") + (errs.length ? (n ? " · " : "") + "⚠ " + errs.join(" · ") : ""), !!errs.length);
  }
  function tileOf(b) {
    return { k: b.dataset.k, id: b.dataset.id, label: b.title.replace(/ \(animated\)$/, ""), anim: b.dataset.anim === "1", type: b.dataset.type || "", col: b.dataset.col || undefined, word: b.dataset.word != null ? b.dataset.word : undefined };
  }
  async function gridClick(e) {
    const b = e.target.closest(".tstk-t"); if (!b) return;
    const t = tileOf(b);
    if (e.target.closest(".tstk-x")) {
      e.stopPropagation();
      const ok = typeof appConfirm === "function" ? await appConfirm("Delete the sticker " + t.id + "? (it is kept in Stickers/.deleted)") : true; if (!ok) return;
      try { await jfetch("/api/stickers/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: t.id }) }); await loadMine(); paint(); say("✕ " + t.id + " deleted"); } catch (er) { say("⚠ " + er.message, true); }
      return;
    }
    if (e.target.closest(".tstk-g")) {
      e.stopPropagation();
      const cur = (st.mine.find((m) => m.name === t.id) || {}).tags || [];
      const v = typeof askText === "function" ? await askText("Tags for " + t.id, "Words a search finds it by, separated by commas", cur.join(", ")) : root.prompt("Tags", cur.join(", "));
      if (v == null) return;
      try { await jfetch("/api/stickers/tags", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: t.id, tags: v }) }); await loadMine(); paint(); say("🏷 " + t.id + " tagged"); } catch (er) { say("⚠ " + er.message, true); }
      return;
    }
    place(t);
  }
  function build() {
    if (!$("tlStkCss")) { const s = doc.createElement("style"); s.id = "tlStkCss"; s.textContent = CSS; doc.head.appendChild(s); }
    st.dlg = root.TlDlg.make({ id: "tlStkDlg", title: "Stickers, emoji and GIFs", width: 700 });
    st.dlg.body.innerHTML = '<div class="fx-row"><input id="tstkQ" type="search" placeholder="🔍 Search stickers, emoji and GIFs (heart, arrow, party, sale …)" style="flex:1" autocomplete="off">'
      + '<label title="How long it stays on the timeline (an animated one is made that long)">⏱ <input id="tstkLen" type="number" min="0.5" max="60" step="0.5" style="width:60px" value="' + (+st.prefs.len || 4) + '"> s</label></div>'
      + '<div class="fx-row tstk-tabs"><button type="button" class="ghost" data-tab="emoji">😀 Emoji</button><button type="button" class="ghost" data-tab="pack">✨ Stickers</button><button type="button" class="ghost" data-tab="mine">📁 Mine</button><button type="button" class="ghost" data-tab="recent">🕘 Recent</button></div>'
      + '<div class="fx-row" id="tstkTools"></div><div class="tstk-grid" id="tstkGrid" role="list"></div><div class="fx-dim" id="tstkMsg" role="status" style="min-height:1.2em;margin-top:4px"></div>';
    st.dlg.foot.innerHTML = '<span class="fx-dim" style="flex:1">Click one: it goes on a new layer at the position marker - then Move it on the canvas</span><button type="button" id="tstkDone">Done</button>';
    $("tstkDone").onclick = () => st.dlg.close();
    Array.prototype.forEach.call(st.dlg.body.querySelectorAll(".tstk-tabs button"), (b) => { b.onclick = () => { st.tab = b.dataset.tab; $("tstkQ").value = ""; paint(); }; });
    let qt = 0; $("tstkQ").oninput = () => { clearTimeout(qt); qt = setTimeout(paint, 160); };
    $("tstkQ").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape" && $("tstkQ").value) { e.preventDefault(); $("tstkQ").value = ""; paint(); } };
    $("tstkLen").onchange = () => { st.prefs.len = Math.max(0.5, Math.min(60, +$("tstkLen").value || 4)); $("tstkLen").value = st.prefs.len; save(); };
    const g = $("tstkGrid");
    g.addEventListener("click", gridClick);
    g.addEventListener("dragover", (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) { e.preventDefault(); g.classList.add("drop"); } });
    g.addEventListener("dragleave", () => g.classList.remove("drop"));
    g.addEventListener("drop", (e) => { g.classList.remove("drop"); if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); importFiles(e.dataTransfer.files); } });
  }
  async function open(tab) {
    if (!ready()) return null;
    if (!st.dlg) build();
    if (tab) st.tab = tab;
    st.dlg.open();
    say("⏳ loading the library…");
    try { await Promise.all([data(), loadMine()]); say(""); } catch (e) { say("⚠ " + e.message, true); }
    paint();
    setTimeout(() => { const q = $("tstkQ"); if (q) q.focus(); }, 30);
    return st.dlg;
  }
  function boot() {
    if (!ready()) { setTimeout(boot, 300); return; }
    root.TlDlg.button("tlStkBtn", "😀", "Stickers, emoji and GIFs: a library to search - click one to put it on the timeline", () => open());
  }
  root.TlStickers = Object.assign({ open, place, paint, state: st, reload: async () => { await loadMine(); paint(); } }, pure);
  boot();
})(typeof window !== "undefined" ? window : globalThis);
