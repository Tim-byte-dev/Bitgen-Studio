/* bitGen Studio — static/lorasaves.js (3.522.0): 💾 THE SAVES OF A LoRA RUN in 🎓 ▸ Run & samples (window.H3LoraSaves).
 * Tim: "in lora creator keep lora saves (lora_500) etc. and show list to user, show delete button and save button to each saved lora ,
 * sometimes a lora is better after 2000 steps than 3000 so allow the user to choose the one that suits them, save it to the last saved
 * folder if the save button is pressed, if shift+save button let user choose the folder to save in and filename."
 *   each save     its step, the pictures the run made at that step (click = big; ← → there = the same prompt at every step), its size
 *   💾 Save       a copy into the last folder a LoRA was saved in (first: ComfyUI's loras/trained); Shift+click = folder and name
 *   🗑 Delete     that file (asks)
 * The box is one element that stays while the pane around it is painted again (every 2.5 s in a run). lib/loraSaves.js, routes/loraSaves.js.
 * mount(place, job, {live, say, key})  refresh()  info() */
(function (root) {
  "use strict";
  var doc = root.document; if (!doc) return;
  var S = { job: null, box: null, st: null, at: 0, busy: "", o: {}, oldOpen: false, n: 0 };
  var E = encodeURIComponent;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mb(n) { return n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : n >= 1048576 ? Math.round(n / 1048576) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function post(u, b) { return root.fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return { error: "no answer (" + r.status + ")" }; }); }, function (e) { return { error: e.message }; }); }
  function say(t, c) { if (S.o.say) S.o.say(t, c); }
  function here() { return !!(root.FileDialog && root.FileDialog.local); }
  function css() {
    if (doc.getElementById("lsvCss")) return; var c = doc.createElement("style"); c.id = "lsvCss";
    c.textContent = "#ltSaves{margin-top:8px}.lsv{display:flex;gap:8px;align-items:center;padding:4px 6px;border:1px solid var(--line,#3a342a);border-radius:7px;margin-top:4px;flex-wrap:wrap}"
      + ".lsv b{flex:0 0 118px;font-size:.78rem}.lsv .lsvp{display:flex;gap:3px;flex:1 1 150px;flex-wrap:wrap;align-items:center}.lsv img,.lsv video{width:64px;height:64px;object-fit:cover;border-radius:4px;cursor:zoom-in;background:#111}"
      + ".lsv .lsvi{flex:0 1 230px;font-size:.68rem;color:var(--dim,#999);word-break:break-word}.lsv .lsvi i{font-style:normal;color:#7c7;display:block}.lsv button{white-space:nowrap}.lsv.busy{opacity:.6}.lsv .lsvs{border-color:var(--tiger,#f59e2c)!important}";
    doc.head.appendChild(c);
  }
  function stepName(s) { return s.final ? "The end" + (s.step != null ? " · " + s.step : "") : "Step " + s.step; }
  function url(p) { return "/api/lorasaves/" + E(S.job) + "/sample?run=" + E(p.run) + "&file=" + E(p.file); }
  function row(s, run) {
    var id = run + "|" + s.file, near = s.sample_step != null && s.sample_step !== s.step;
    return '<div class="lsv' + (S.busy === id ? " busy" : "") + '" data-run="' + esc(run) + '" data-file="' + esc(s.file) + '"><b title="' + esc(s.file) + '">' + esc(stepName(s)) + "</b>"
      + '<span class="lsvp">' + s.samples.map(function (p) { return (/\.(mp4|webm)$/i.test(p.file) ? '<video muted preload="metadata" src="' : '<img loading="lazy" alt="" src="') + esc(url(p)) + '" data-n="' + p.n + '" title="Sample ' + (p.n + 1) + " at step " + s.sample_step + ' - click to see it big, then ← → for the other steps">' + (/\.(mp4|webm)$/i.test(p.file) ? "</video>" : ""); }).join("")
      + (near ? '<span class="lnote">(at step ' + s.sample_step + ")</span>" : s.samples.length ? "" : '<span class="lnote">no sample</span>') + "</span>"
      + '<span class="lsvi">' + mb(s.size) + " · " + esc(new Date(s.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))
      + s.saved.map(function (p) { return '<i title="' + esc(p) + '">✓ saved as ' + esc(p.split(/[\\/]/).pop()) + "</i>"; }).join("") + "</span>"
      + (s.whole ? '<button type="button" class="ghost lsvs" data-do="save" title="💾 A copy of this one into ' + esc(S.st.to.dir || "a folder you pick") + " - Shift+click: choose the folder and the file name" + '">💾 Save</button>' : '<span class="lnote">being written…</span>')
      + '<button type="button" class="ghost" data-do="del" title="Delete this save (' + mb(s.size) + ') - copies you made with 💾 stay">🗑 Delete</button></div>';
  }
  function paint() {
    var b = S.box, st = S.st; if (!b) return;
    if (!st || (!st.saves.length && !st.old.length)) { b.innerHTML = ""; return; }
    b.innerHTML = "<b>💾 The LoRA at each save</b> " + (st.saves.length ? '<span class="lnote">' + st.saves.length + (st.saves.length === 1 ? " save" : " saves") + ", " + mb(st.size) + "</span>" : "")
      + '<div class="lnote">More steps are not always better: compare the pictures and 💾 the one that suits you. It goes into <span id="ltSaveTo" title="The last folder a LoRA was saved in">' + esc(st.to.dir || "the folder you pick") + "</span> · Shift+click 💾 = choose the folder and the name</div>"
      + st.saves.map(function (s) { return row(s, ""); }).join("")
      + (st.old.length ? '<details id="ltSavesOld"' + (S.oldOpen ? " open" : "") + '><summary class="lnote" style="cursor:pointer;margin-top:6px">Earlier runs (' + st.old.length + ")</summary>" + st.old.map(function (r) {
        return '<div class="lnote" style="margin-top:6px">the run of ' + esc(new Date(r.at).toLocaleString()) + " · " + mb(r.size) + "</div>" + r.saves.map(function (s) { return row(s, r.run); }).join(""); }).join("") + "</details>" : "");
    var d = b.querySelector("#ltSavesOld"); if (d) d.ontoggle = function () { S.oldOpen = d.open; };
  }
  function refresh() {
    var job = S.job, n = ++S.n; if (!job) return Promise.resolve(null); S.at = Date.now();
    return root.fetch("/api/lorasaves/" + E(job)).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }).then(function (st) {
      if (!st || job !== S.job || n !== S.n) return null;
      var same = S.st && JSON.stringify(S.st) === JSON.stringify(st); S.st = st; if (!same) paint(); return st;
    });
  }
  function savesOf(run) { return !S.st ? [] : run ? (S.st.old.filter(function (r) { return r.run === run; })[0] || { saves: [] }).saves : S.st.saves; }
  /** the same prompt at every step of that run, opened at this one */
  function big(run, file, n) {
    var items = [], at = 0;
    savesOf(run).forEach(function (s) { var p = s.samples.filter(function (x) { return x.n === n; })[0]; if (!p) return; if (s.file === file) at = items.length; items.push({ url: url(p), kind: /\.(mp4|webm)$/i.test(p.file) ? "video" : "image", name: S.job + " - " + stepName(s) + (s.sample_step !== s.step ? " (sample of step " + s.sample_step + ")" : "") }); });
    if (items.length && typeof root.lbOpen === "function") root.lbOpen(items, at);
  }
  function download(run, file) { var a = doc.createElement("a"); a.href = "/api/lorasaves/" + E(S.job) + "/file?run=" + E(run) + "&file=" + E(file); a.download = ""; doc.body.appendChild(a); a.click(); a.remove(); say("⬇ the LoRA goes to this device's downloads", "lok"); }
  function save(run, file, ask) {
    var s = savesOf(run).filter(function (x) { return x.file === file; })[0], job = S.job; if (!s || S.busy) return Promise.resolve(null);
    if (!here()) { download(run, file); return Promise.resolve(null); }
    var name = job + "_" + (s.step != null ? s.step : "final") + ".safetensors";
    var where = ask ? root.FileDialog.open({ mode: "save", title: "Save the LoRA (" + stepName(s).toLowerCase() + ")", key: "lt-save", name: name, start: S.st.to.dir || undefined, filters: [{ label: "LoRA", exts: [".safetensors"] }] }) : Promise.resolve({});
    return where.then(function (w) {
      if (!w) return null;
      S.busy = run + "|" + file; paint(); say("💾 saving " + stepName(s).toLowerCase() + "…");
      var send = function (over) { return post("/api/lorasaves/" + E(job) + "/save", { file: file, run: run, dest: w.path || undefined, overwrite: over }); };
      return send(!!w.overwrite).then(function (r) {   // a name typed without .safetensors can meet a file the dialog did not see
        if (!r.exists || !root.H3Ask) return r;
        return root.H3Ask.ok(r.error + ". Replace it?", "Replace the LoRA?").then(function (y) { return y ? send(true) : { cancelled: true }; });
      }).then(function (r) {
        S.busy = ""; paint();
        if (r.need_dir) return save(run, file, true);
        if (r.cancelled) { say("not saved", "lwarn"); return null; }
        if (r.error) { say("💾 " + r.error, "lbad"); return r; }
        say(r.same ? "💾 it is there already: " + r.path : "💾 saved: " + r.path + (r.comfy ? " - pick it in any LoRA list" : " (ComfyUI does not look in that folder)"), "lok");
        if (r.comfy) { try { if (typeof root.loadComfyModels === "function") root.loadComfyModels(true); } catch (e) { /* the pickers read it when they open */ } }   // the LoRA pickers have it at once
        return refresh().then(function () { return r; });
      });
    });
  }
  function del(run, file) {
    var s = savesOf(run).filter(function (x) { return x.file === file; })[0], job = S.job; if (!s || S.busy) return;
    var newest = !run && !savesOf("").some(function (x) { return x !== s && x.at > s.at; });
    var t = "Delete " + job + " - " + stepName(s).toLowerCase() + " (" + mb(s.size) + ")? This cannot be undone." + (s.saved.length ? " The copy you saved stays." : " You have not saved a copy of it.") + (newest ? " It is the run's newest save: ▶ Start would go on from the one before it." : "");
    Promise.resolve(root.H3Ask && root.H3Ask.ok ? root.H3Ask.ok(t, "🗑 Delete this save?") : false).then(function (y) {
      if (!y) return;
      post("/api/lorasaves/" + E(job) + "/delete", { file: file, run: run }).then(function (r) { if (r.error) say("🗑 " + r.error, "lbad"); else say("🗑 " + stepName(s).toLowerCase() + " deleted - " + mb(r.freed) + " free again", "lok"); refresh(); });
    });
  }
  function make() {
    css(); var b = doc.createElement("div"); b.id = "ltSaves";
    b.addEventListener("click", function (e) {
      var r = e.target.closest(".lsv"); if (!r) return; var run = r.dataset.run, file = r.dataset.file, k = e.target.closest("[data-do]");
      if (k) { if (k.dataset.do === "save") save(run, file, e.shiftKey); else del(run, file); return; }
      if (e.target.dataset.n != null) big(run, file, +e.target.dataset.n);
    });
    return b;
  }
  /** put the box at `place`; read again when it is another job, or 8 s after the last time while a run goes on */
  function mount(place, job, o) {
    S.o = o || {}; if (!S.box) S.box = make();
    if (S.job !== job) { S.job = job; S.st = null; S.at = 0; S.oldOpen = false; S.busy = ""; paint(); }
    place.appendChild(S.box);
    var key = String(S.o.key || ""); if (key !== S.key || !S.st || (S.o.live && Date.now() - S.at > 8000)) { S.key = key; if (Date.now() - S.at > 700 || !S.st) refresh(); }
  }
  root.H3LoraSaves = { mount: mount, refresh: refresh, save: save, info: function () { return { job: S.job, st: S.st, busy: S.busy }; } };
})(typeof window !== "undefined" ? window : globalThis);
