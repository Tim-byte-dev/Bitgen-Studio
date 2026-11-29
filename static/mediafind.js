/* bitGen Studio — static/mediafind.js (3.35.0, EDITOR-GAP Round 2 item 3): 🔎 AI SEARCH OF ALL MEDIA, ★ RATINGS, 🏷 TAGS,
 * SMART BINS - in the Assets dock (window.H3MediaFind).
 *
 * Tim: "go next" -> "AI search of all media ("the shot with the red car at night") + ratings / tags / smart bins".
 *   🔎 THE BOX    at the top of the Assets dock: type what is in the shot - it searches every picture, video and sound in
 *                 the Assets (project + global) AND the Gallery: their names, tags, the vision model's descriptions, the
 *                 prompt they were made with and the words said in them. Also ★3, #tag, type:video, in:gallery, is:pick,
 *                 days:7, "two words", -word (lib/mediaSearch.js). Results replace the tabs until the box is empty (Esc).
 *   ✨ INDEX      the vision model looks at every file not described yet (Download / Cancel box first when it is not
 *                 installed - THE RULE: the pill shows while it loads and works); ⏹ stops it. Shift+✨ = look again at all.
 *   ★ / ⚑ / 🏷   the ☆ badge on a tile (or right-click ▸ ★ Rate, flag, tags…) opens the rate box: 1-5 stars, ⚑ pick,
 *                 ✕ reject, your tags, the description. KEYS 1 … 5 / 0 with the pointer over the dock rate the selected
 *                 assets (or the tile under the pointer) - they win over the app's own 1 / 2 there.
 *   SMART BINS   chips under the box: four built in (★4, picks, this week, not described) and yours (＋ Save = the
 *                 search in the box); a bin is a saved search, so it fills itself.
 * install(ctx)   ctx = {assetItem(kind, a), assets() -> {images, video, sound}, setDrag(p), ask(title, label, value),
 *                confirm(msg), note(msg)}    decorate()  the badges on the dock's tiles (index.html calls it after a paint)
 * search(q) · index(o) · rate(keys, n) · edit(keys, at) · menuItems(list) (AssetGroups' right-click) · state
 * Server: routes/mediaFind.js. Pure (Node): stars(n), badge(e), tileKey(src, kind, name), urlOf(r). */
(function (root) {
  "use strict";
  var S = { q: "", meta: {}, bins: [], status: null, job: "", ctx: null, hover: null, timer: 0, seq: 0, results: [] };
  function stars(n) { n = Math.max(0, Math.min(5, +n || 0)); return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); }
  function badge(e) { e = e || {}; return (e.flag === "pick" ? "⚑" : e.flag === "reject" ? "✕" : "") + (e.rating ? "★" + e.rating : ""); }
  function tileKey(src, kind, name) { return (src === "output" ? "output" : kind) + "/" + name; }
  function urlOf(r) { return r.src === "output" ? "/outputs/" + encodeURIComponent(r.name) : "/passets/" + r.kind + "/" + encodeURIComponent(r.name); }
  var pure = { stars: stars, badge: badge, tileKey: tileKey, urlOf: urlOf };
  if (typeof document === "undefined") { root.H3MediaFind = pure; if (typeof module !== "undefined") module.exports = pure; return; }

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function api(url, body, method) {
    var o = body !== undefined ? { method: method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : method ? { method: method } : {};
    return fetch(url, o).then(function (r) { return r.json().then(function (j) { if (!r.ok && !j.error) j.error = "HTTP " + r.status; return j; }); });
  }
  function note(m) { try { if (S.ctx && S.ctx.note) S.ctx.note(m); } catch (e) { /* no note */ } }
  function css() {
    if ($("mfcss")) return;
    var s = el("style"); s.id = "mfcss";
    s.textContent = "#mfBar{display:flex;gap:4px;padding:4px 6px 2px}"
      + "#mfQ{flex:1;min-width:0;font-size:.74rem;padding:3px 6px}"
      + "#mfBar button{flex:none;padding:2px 7px;font-size:.74rem}"
      + "#mfBins{display:flex;flex-wrap:wrap;gap:3px;padding:2px 6px 3px}"
      + "#mfBins .mfchip{font-size:.64rem;padding:1px 7px;border:1px solid var(--line);border-radius:10px;background:var(--panel-2);cursor:pointer;display:inline-flex;gap:4px;align-items:center}"
      + "#mfBins .mfchip.on{border-color:var(--tiger);color:var(--tiger)}"
      + "#mfBins .mfchip .mfx{opacity:.6} #mfBins .mfchip .mfx:hover{opacity:1}"
      + "#mfStat{font-size:.62rem;opacity:.75;padding:0 7px 3px;min-height:1em}"
      + "#assetsdock.mf-on #assettabs,#assetsdock.mf-on #assetscroll,#assetsdock.mf-on #agBar{display:none}"
      + "#mfResults{display:none;flex:1;overflow:auto;padding:4px 6px}"
      + "#assetsdock.mf-on #mfResults{display:block}"
      + ".mfrow{display:grid;grid-template-columns:92px 1fr;gap:6px;padding:4px 0;border-bottom:1px solid var(--line);align-items:start}"
      + ".mfrow .aitem{margin:0}"
      + ".mfrow .mftxt{font-size:.66rem;line-height:1.3;min-width:0}"
      + ".mfrow .mfnm{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
      + ".mfrow .mfwhere{opacity:.65;font-weight:400;margin-left:4px}"
      + ".mfrow .mfsn{opacity:.85;margin-top:2px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}"
      + ".mfrow .mftg{opacity:.7;margin-top:2px;color:var(--tiger)}"
      + ".mfrow .mfrate{cursor:pointer;color:#e8b33a;letter-spacing:1px;user-select:none}"
      + ".mfrow .mfrate .off{opacity:.35}"
      + ".aitem .an .mfst{flex:none;color:#e8b33a;font-size:.62rem;cursor:pointer;padding:0 2px}"
      + ".aitem .an .mfst.none{opacity:0} .aitem:hover .an .mfst.none{opacity:.6}"
      + "dialog.mfdlg{width:min(420px,92vw);padding:12px 14px;display:flex;flex-direction:column;gap:7px}"
      + "dialog.mfdlg:not([open]){display:none}"
      + ".mfdlg h2{margin:0;font-size:.9rem} .mfdlg .mfsr{display:flex;gap:2px;font-size:1.3rem;color:#e8b33a}"
      + ".mfdlg .mfsr button{background:none;border:0;cursor:pointer;color:inherit;font-size:inherit;padding:0 2px}"
      + ".mfdlg .mfsr button.off{opacity:.3} .mfdlg .rowbtns{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}"
      + ".mfdlg .mfflags button.on{border-color:var(--tiger);color:var(--tiger)}"
      + ".mfdlg .mfdesc{font-size:.7rem;opacity:.85;max-height:28vh;overflow:auto;white-space:pre-wrap}"
      + ".mfdlg label{font-size:.72rem}";
    document.head.appendChild(s);
  }

  /* ---------- the box, the chips, the status line */
  function build() {
    var dock = $("assetsdock");
    if (!dock || $("mfBar")) return;
    css();
    var head = dock.querySelector(".dockhead");
    var bar = el("div"); bar.id = "mfBar";
    var q = el("input"); q.id = "mfQ"; q.type = "search"; q.spellcheck = false; q.autocomplete = "off";
    q.placeholder = "🔎 Search all media - what is in it, ★3, #tag, type:video";
    q.title = "Searches every picture, video and sound in the Assets and the Gallery - what is in them (the vision model's descriptions), their tags, prompts and the words said. Also ★3 · #tag · type:video · in:gallery · is:pick · days:7 · \"two words\" · -word. Esc clears.";
    var go = el("button", "ghost", "✨"); go.id = "mfIndex"; go.type = "button";
    go.title = "✨ Index for search - the vision model describes every picture and video not described yet (and the words said, when Speech to text is installed). Shift+click: look at all of them again";
    bar.appendChild(q); bar.appendChild(go);
    var bins = el("div"); bins.id = "mfBins";
    var stat = el("div"); stat.id = "mfStat"; stat.setAttribute("aria-live", "polite");
    var res = el("div", "scroll"); res.id = "mfResults"; res.setAttribute("data-lb-group", ""); res.setAttribute("data-dockscroll", "");
    var after = head ? head.nextSibling : dock.firstChild;
    [bar, bins, stat].forEach(function (n) { dock.insertBefore(n, after); });
    dock.appendChild(res);
    q.addEventListener("input", function () { clearTimeout(S.timer); S.timer = setTimeout(function () { search(q.value); }, 220); });
    q.addEventListener("keydown", function (e) { if (e.key === "Escape") { q.value = ""; search(""); q.blur(); e.stopPropagation(); } /* out of the box: 1 … 5 rate again */ if (e.key === "Enter") { clearTimeout(S.timer); search(q.value); } });
    go.addEventListener("click", function (e) { if (S.job) return stopJob(); index({ force: !!e.shiftKey }); });
    dock.addEventListener("mouseover", function (e) { var t = e.target.closest && e.target.closest("[data-agkey],[data-mfkey]"); S.hover = t || null; S.over = true; });
    dock.addEventListener("mouseleave", function () { S.hover = null; S.over = false; });
    dock.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".mfst,.mfrate");
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var host = b.closest("[data-agkey],[data-mfkey]");
      if (host) edit([keyOfEl(host)], b);
    }, true);
  }
  function keyOfEl(t) { if (t.dataset.mfkey) return t.dataset.mfkey; return t.dataset.agkey; }   // agkey = "<kind>/<name>" = the index key
  function status() {
    return api("/api/mediafind/status").then(function (j) {
      S.status = j;
      if (j.running && !S.job) follow(j.running);
      paintStat();
      return j;
    }).catch(function () { return null; });
  }
  function paintStat(extra) {
    var s = $("mfStat"), j = S.status;
    if (!s) return;
    if (extra) { s.textContent = extra; return; }
    if (!j || j.error) { s.textContent = ""; return; }
    s.textContent = j.described + " of " + j.total + " described" + (j.rated ? " · " + j.rated + " rated" : "")
      + (j.pending ? " · ✨ " + j.pending + " to index" : j.total ? " · all indexed" : "")
      + (S.q ? " · " + S.results.length + " found" : "");
  }
  function bins() {
    return api("/api/mediafind/bins").then(function (j) { S.bins = (j && j.bins) || []; paintBins(); }).catch(function () { /* none */ });
  }
  function paintBins() {
    var box = $("mfBins"); if (!box) return;
    box.innerHTML = "";
    S.bins.forEach(function (b) {
      var c = el("span", "mfchip" + (S.q.trim() === b.q ? " on" : "")); c.dataset.bin = b.id; c.title = b.q;
      c.appendChild(el("span", "", b.name));
      if (!b.builtin) {
        var x = el("span", "mfx", "✕"); x.title = "Delete this smart bin"; x.dataset.binx = b.id;
        x.addEventListener("click", function (e) {
          e.stopPropagation();
          Promise.resolve(S.ctx.confirm ? S.ctx.confirm("Delete the smart bin \"" + b.name + "\"? (the files stay)") : true).then(function (ok) {
            if (!ok) return;
            api("/api/mediafind/bins/" + encodeURIComponent(b.id), undefined, "DELETE").then(function (j) { if (j.error) note("⚠ " + j.error); bins(); });
          });
        });
        c.appendChild(x);
      }
      c.addEventListener("click", function () { var q = $("mfQ"); q.value = b.q; search(b.q); });
      box.appendChild(c);
    });
    if (S.q.trim() && !S.bins.some(function (b) { return b.q === S.q.trim(); })) {
      var add = el("span", "mfchip", "＋ Save as smart bin"); add.id = "mfSaveBin";
      add.title = "Keep this search as a smart bin - it fills itself as files are rated, tagged and described";
      add.addEventListener("click", function () {
        var qq = S.q.trim();
        Promise.resolve(S.ctx.ask ? S.ctx.ask("Smart bin", "Name", qq.slice(0, 40)) : qq).then(function (name) {
          if (name == null || !String(name).trim()) return;
          api("/api/mediafind/bins", { name: String(name).trim(), q: qq }).then(function (j) { if (j.error) note("⚠ " + j.error); bins(); });
        });
      });
      box.appendChild(add);
    }
  }

  /* ---------- search + the results */
  function search(q) {
    S.q = String(q == null ? "" : q);
    var dock = $("assetsdock");
    var seq = ++S.seq;
    if (!S.q.trim()) {
      if (dock) dock.classList.remove("mf-on");
      var rb = $("mfResults"); if (rb) rb.innerHTML = "";
      S.results = []; paintBins(); paintStat();
      return Promise.resolve([]);
    }
    if (dock) dock.classList.add("mf-on");
    return api("/api/mediafind/search?q=" + encodeURIComponent(S.q)).then(function (j) {
      if (seq !== S.seq) return S.results;
      S.results = (j && j.results) || [];
      S.results.forEach(function (r) { S.meta[r.key] = { rating: r.rating, flag: r.flag, tags: r.tags || [], auto: r.auto || [], desc: r.desc || "" }; });
      paintResults(j && j.error);
      paintBins(); paintStat();
      return S.results;
    });
  }
  function durOf(r) {
    if (r.src === "output") return 0;
    var a = S.ctx && S.ctx.assets ? S.ctx.assets() : null;
    var hit = a && a[r.kind] ? a[r.kind].find(function (x) { return x.name === r.name; }) : null;
    return hit ? hit.duration || 0 : 0;
  }
  function outTile(r) {
    var t = el("div", "aitem" + (r.kind === "sound" ? " snd" : "")), url = urlOf(r);
    t.dataset.lbUrl = url; t.dataset.lbKind = r.kind === "images" ? "image" : r.kind === "video" ? "video" : "audio"; t.dataset.lbName = r.name;
    if (r.kind === "images") t.innerHTML = '<img loading="lazy">';
    else if (r.kind === "video") t.innerHTML = '<video preload="metadata" muted></video>';
    var an = el("div", "an"); an.appendChild(el("span", "", (r.kind === "sound" ? "🔊 " : "") + r.name)); t.appendChild(an);
    var m = t.querySelector("img,video"); if (m) m.src = url;
    t.draggable = true;
    t.addEventListener("dragstart", function (ev) {
      if (r.kind === "video") ev.dataTransfer.setData("text/h3clip", JSON.stringify({ name: r.name, duration: 5 }));
      ev.dataTransfer.setData("text/plain", r.name);
      ev.dataTransfer.effectAllowed = "copy";
      if (S.ctx && S.ctx.setDrag) S.ctx.setDrag({ type: "output", kind: r.kind, name: r.name, duration: 5, where: "" });
    });
    t.addEventListener("dragend", function () { setTimeout(function () { if (S.ctx && S.ctx.setDrag) S.ctx.setDrag(null); }, 50); });
    if (r.kind === "video") { t.addEventListener("mouseenter", function () { m.play().catch(function () {}); }); t.addEventListener("mouseleave", function () { m.pause(); m.currentTime = 0; }); }
    return t;
  }
  function paintResults(err) {
    var box = $("mfResults"); if (!box) return;
    box.innerHTML = "";
    if (err) { box.appendChild(el("span", "modehint", "⚠ " + err)); return; }
    if (!S.results.length) {
      var h = el("span", "modehint", "Nothing found for that." + (S.status && S.status.pending ? " ✨ indexes " + S.status.pending + " file(s) not described yet - then search again." : ""));
      box.appendChild(h); return;
    }
    S.results.forEach(function (r) {
      var row = el("div", "mfrow"); row.dataset.mfkey = r.key; row.dataset.mfkind = r.kind; row.dataset.mfsrc = r.src;
      var tile = r.src === "output" || !S.ctx || !S.ctx.assetItem ? outTile(r) : S.ctx.assetItem(r.kind, { name: r.name, duration: durOf(r), mtime: r.mtime });
      row.appendChild(tile);
      var tx = el("div", "mftxt");
      var nm = el("div", "mfnm", r.name); nm.title = r.name;
      nm.appendChild(el("span", "mfwhere", r.src === "output" ? "🖼 Gallery" : (r.scope === "global" ? "🌐 " : "📁 ") + { images: "Image", video: "Video", sound: "Sound" }[r.kind]));
      tx.appendChild(nm);
      tx.appendChild(rateEl(r.key));
      if (r.snippet) tx.appendChild(el("div", "mfsn", r.snippet));
      var tg = (r.tags || []).concat(r.auto || []);
      if (tg.length) tx.appendChild(el("div", "mftg", tg.slice(0, 10).map(function (t) { return "#" + t; }).join(" ")));
      row.appendChild(tx);
      box.appendChild(row);
    });
  }
  function rateEl(key) {
    var e = S.meta[key] || {}, n = +e.rating || 0;
    var s = el("div", "mfrate"); s.title = "Rate, flag and tag (1 … 5 / 0 with the pointer here)"; s.dataset.rate = key;
    for (var i = 1; i <= 5; i++) s.appendChild(el("span", i <= n ? "" : "off", "★"));
    if (e.flag) s.appendChild(el("span", "", " " + (e.flag === "pick" ? "⚑" : "✕")));
    return s;
  }

  /* ---------- badges on the dock's own tiles */
  function decorate() {
    var tiles = document.querySelectorAll("#assetscroll [data-agkey]");
    if (!tiles.length) return Promise.resolve();
    return api("/api/mediafind/meta").then(function (j) {
      ((j && j.items) || []).forEach(function (e) { S.meta[e.key] = { rating: e.rating, flag: e.flag, tags: e.tags, auto: e.auto, desc: e.desc }; });
      Array.prototype.forEach.call(document.querySelectorAll("#assetscroll [data-agkey]"), paintBadge);
    }).catch(function () { /* no badges */ });
  }
  function paintBadge(t) {
    var an = t.querySelector(".an"); if (!an) return;
    var b = an.querySelector(".mfst");
    if (!b) { b = el("span", "mfst"); b.title = "★ Rate, ⚑ flag, 🏷 tags (or 1 … 5 / 0 with the pointer here)"; an.appendChild(b); }
    var e = S.meta[t.dataset.agkey] || {}, txt = badge(e);
    b.textContent = txt || "☆"; b.classList.toggle("none", !txt);
  }
  function repaintKeys(keys) {
    keys.forEach(function (k) {
      var sel = window.CSS && CSS.escape ? CSS.escape(k) : k;
      Array.prototype.forEach.call(document.querySelectorAll('#assetscroll [data-agkey="' + sel + '"]'), paintBadge);
      var row = document.querySelector('#mfResults [data-mfkey="' + sel + '"]');
      if (row) { var old = row.querySelector(".mfrate"); if (old) old.replaceWith(rateEl(k)); }
    });
  }
  function setMeta(keys, m) {
    return api("/api/mediafind/meta", Object.assign({ keys: keys }, m)).then(function (j) {
      if (j.error) { note("⚠ " + j.error); return j; }
      (j.items || []).forEach(function (e) { S.meta[e.key] = { rating: e.rating || 0, flag: e.flag || "", tags: e.tags || [], auto: e.auto || [], desc: (S.meta[e.key] || {}).desc || e.desc || "" }; });
      repaintKeys(keys);
      status();
      return j;
    });
  }
  function rate(keys, n) { return setMeta(keys, { rating: n }); }

  /* ---------- the rate box */
  function edit(keys, at) {
    css();
    var old = $("mfDlg"); if (old) old.remove();
    var one = keys.length === 1 ? S.meta[keys[0]] || {} : {};
    var d = el("dialog", "mfdlg"); d.id = "mfDlg";
    var h = el("h2", "", keys.length === 1 ? keys[0].replace(/^[^/]+\//, "") : keys.length + " files"); d.appendChild(h);
    var st = { rating: keys.length === 1 ? +one.rating || 0 : null, flag: keys.length === 1 ? one.flag || "" : null };
    var sr = el("div", "mfsr"); sr.id = "mfStars";
    var paint = function () {
      Array.prototype.forEach.call(sr.querySelectorAll("button"), function (b) { b.classList.toggle("off", !(st.rating >= +b.dataset.n)); });
      Array.prototype.forEach.call(fl.querySelectorAll("button"), function (b) { b.classList.toggle("on", st.flag === b.dataset.flag); });
    };
    for (var i = 1; i <= 5; i++) { var b = el("button", "", "★"); b.type = "button"; b.dataset.n = i; b.title = i + " star" + (i > 1 ? "s" : ""); b.onclick = function () { st.rating = +this.dataset.n === st.rating ? 0 : +this.dataset.n; paint(); }; sr.appendChild(b); }
    d.appendChild(sr);
    var fl = el("div", "rowbtns mfflags"); fl.style.justifyContent = "flex-start";
    [["pick", "⚑ Pick"], ["reject", "✕ Reject"], ["", "No flag"]].forEach(function (f) {
      var b2 = el("button", "ghost", f[1]); b2.type = "button"; b2.dataset.flag = f[0]; b2.onclick = function () { st.flag = f[0]; paint(); }; fl.appendChild(b2);
    });
    d.appendChild(fl);
    var lb = el("label", "", keys.length === 1 ? "🏷 Tags (commas between them)" : "🏷 Add tags to all of them (commas between them)");
    var tg = el("input"); tg.id = "mfTags"; tg.type = "text"; tg.value = keys.length === 1 ? (one.tags || []).join(", ") : "";
    lb.appendChild(el("br")); lb.appendChild(tg); d.appendChild(lb);
    if (keys.length === 1 && (one.auto || []).length) d.appendChild(el("div", "mfdesc", "✨ from the vision model: " + one.auto.map(function (t) { return "#" + t; }).join(" ")));
    if (keys.length === 1) d.appendChild(el("div", "mfdesc", one.desc ? one.desc : "Not described yet - ✨ Describe looks at it with the vision model."));
    var btns = el("div", "rowbtns");
    var again = el("button", "ghost", "✨ Describe"); again.type = "button"; again.id = "mfAgain";
    again.title = "The vision model looks at " + (keys.length === 1 ? "it" : "them") + " again";
    again.onclick = function () { d.close(); d.remove(); index({ keys: keys, force: true }); };
    var cancel = el("button", "ghost", "Cancel"); cancel.type = "button"; cancel.onclick = function () { d.close(); d.remove(); };
    var ok = el("button", "", "Save"); ok.type = "button"; ok.id = "mfSave";
    ok.onclick = function () {
      var m = {};
      if (st.rating != null) m.rating = st.rating;
      if (st.flag != null) m.flag = st.flag;
      if (keys.length === 1) m.tags = tg.value; else if (tg.value.trim()) m.add = tg.value;
      d.close(); d.remove();
      setMeta(keys, m).then(function () { if (S.q.trim()) search(S.q); });
    };
    btns.appendChild(again); btns.appendChild(cancel); btns.appendChild(ok); d.appendChild(btns);
    d.addEventListener("keydown", function (e) {
      if (/^[0-5]$/.test(e.key) && e.target !== tg) { st.rating = +e.key; paint(); e.preventDefault(); }
      if (e.key === "Enter" && e.target === tg) { ok.click(); e.preventDefault(); }
    });
    document.body.appendChild(d);
    paint();
    d.showModal();
    ok.focus();
    return d;
  }
  /** AssetGroups' right-click menu (static/assetgroups.js) - [label, fn] */
  function menuItems(list) {
    var keys = (list || []).map(function (x) { return x.kind + "/" + x.name; });
    if (!keys.length) return [];
    return [["★ Rate, flag, tags…", function () { edit(keys); }],
            ["✨ Describe for search", function () { index({ keys: keys, force: true }); }]];
  }

  /* ---------- ✨ the index job */
  function index(o) {
    o = o || {};
    if (S.job) return Promise.resolve(false);
    var need = root.H3NeedInstall && H3NeedInstall.ensure
      ? H3NeedInstall.ensure("vision", "✨ Search finds a shot by what is in it - a vision model looks at your pictures and videos once and writes down what it sees. Without it the search still knows names, tags, prompts and the words said.")
      : Promise.resolve(true);
    return need.then(function (vis) {
      return api("/api/mediafind/index", { keys: o.keys || null, force: !!o.force, vision: !!vis });
    }).then(function (j) {
      if (!j || j.error) { note("⚠ " + ((j && j.error) || "the index did not start")); return false; }
      return follow(j.id);
    });
  }
  function follow(id) {
    S.job = id;
    var go = $("mfIndex"); if (go) { go.textContent = "⏹"; go.title = "Stop indexing"; }
    var B = root.H3Busy && H3Busy.begin ? H3Busy : null, words = "Indexing media for search";
    var tok = B ? B.begin(words, { now: true }) : 0;
    return new Promise(function (resolve) {
      (function tick() {
        api("/api/mediafind/index/" + encodeURIComponent(id)).then(function (j) {
          if (j.error && !j.state) throw new Error(j.error);
          var line = (j.log || []).slice(-1)[0] || "";
          var w = words + (j.total ? " " + j.done + " / " + j.total : "") + (j.step === "looking" ? " - the vision model" : j.step === "listening" ? " - the words said" : "");
          if (B) B.update(tok, w);
          paintStat("✨ " + (j.total ? j.done + " / " + j.total + " - " : "") + line);
          if (j.state === "running") { setTimeout(tick, 1200); return; }
          if (B) B.end(tok, j.state === "done" ? true : j.state === "cancelled" ? null : false);
          end();
          if (j.state === "error") note("⚠ indexing stopped: " + j.error);
          resolve(j);
        }).catch(function () { setTimeout(tick, 2500); });
      })();
    });
    function end() {
      S.job = "";
      if (go) { go.textContent = "✨"; go.title = "✨ Index for search - the vision model describes every picture and video not described yet. Shift+click: look at all of them again"; }
      status().then(function () { if (S.q.trim()) search(S.q); decorate(); });
    }
  }
  function stopJob() { if (S.job) return api("/api/mediafind/index/" + encodeURIComponent(S.job) + "/cancel", {}); }

  /* ---------- keys: 1 … 5 / 0 over the dock */
  function onKey(e) {
    if (!S.over || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[0-5]$/.test(e.key)) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable) || $("mfDlg")) return;
    var keys = [];
    var AG = root.AssetGroups;
    var inResults = $("assetsdock") && $("assetsdock").classList.contains("mf-on");
    if (!inResults && AG && AG.state && AG.state.sel && AG.state.sel.size) AG.state.sel.forEach(function (v) { keys.push(v.kind + "/" + v.name); });
    else if (S.hover) keys.push(keyOfEl(S.hover));
    if (!keys.length) return;
    e.preventDefault(); e.stopPropagation();
    rate(keys, +e.key);
  }

  function install(ctx) {
    S.ctx = ctx || {};
    build();
    window.addEventListener("keydown", onKey, true);
    status(); bins();
  }
  root.H3MediaFind = Object.assign({ install: install, decorate: decorate, search: search, index: index, rate: rate, edit: edit,
                                     menuItems: menuItems, status: status, bins: bins, state: S }, pure);
})(typeof window !== "undefined" ? window : globalThis);
