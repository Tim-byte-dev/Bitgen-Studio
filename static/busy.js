/* bitGen Studio — static/busy.js (2.596.0): A BUTTON SHOWS WHAT IT IS DOING while it does it (window.H3Busy).
 *
 * Tim (verbatim): "when updating, loading saving, onlclick show the action is being done".
 *   run(btn, opts, fn)   the click's work: the button turns into "⏳ <doing>…" (spinning, disabled, aria-busy - a second
 *                        click does nothing), the status line (opts.status) says it with the seconds counting; fn(say)
 *                        may call say("loading Qwen3.8 27B") to change the words. Done = "✓ <done>" for a moment, then the
 *                        button comes back; an error = "✗ <message>" on the status line. -> fn's result (or throws)
 *   wrap(btn, opts)      the button's own onclick (set by index.html) run through run() - opts as above
 *   isBusy(btn)
 * opts = {doing: "Saving", done: "Saved", status: element | id, hold: ms (1400)}. Pure (Node): label(doing, s).
 *
 * 3.27.1 THE ACTIVITY PILL (Tim: "when loading or installing anything show the busy animation"): a spinning pill at the
 * bottom of the window (#h3Activity, above everything, never in the way of the pointer) with what is being done and the
 * seconds counting - several at once stack.
 *   begin(words) -> token · update(token, words) · end(token, ok)   by hand (installs: static/installbtn.js, needinstall.js)
 *   task(words, promise | fn) -> its result                         a piece of work, shown while it runs
 *   BY ITSELF: a fetch() that loads, builds, opens, imports, converts, downloads or installs (wordsFor) and takes longer
 *   than DELAY ms shows the pill until its answer comes - status / polling / list / picture calls never do.
 *   activity() -> [{words, s}] (tests). Pure (Node): wordsFor(method, url, body).
 * 3.32.0 THE RULE (Tim: "make a rule to show waiting animation for installs or downloads"): an install or a download NEVER
 * runs without the pill. A call that starts one in the background (the Add-ons job: POST /api/addons/<id>/install |
 * remove | install-zip, /api/bintools/<id>/install-zip, /api/solidcraft/install...) keeps its pill up - with the job's
 * last line - until the job is finished (followJob, GET /api/addons/job), unless the page already shows an install pill of
 * its own (needinstall.js, installbtn.js). Pure (Node): followsJob(method, url) - which calls start a job to follow.
 * scripts/test-busyrule-33200.js holds every install / download route of the app to it. */
(function (root) {
  "use strict";
  function label(doing, s) { return String(doing || "Working") + "…" + (s >= 2 ? " " + s + " s" : ""); }
  /* ---- which calls are loading / installing work (pure) */
  var QUIET = /\/(status|ping|poll|live|inbox|jobs?|progress|thumbs?|thumb|log|logs|events|health|queue|stats?|gpu|cpu|watch|tick|beat|heartbeat)(\b|\/|\?|$)|[?&](log_)?from=|\/api\/addons\/job/i;
  var RULES = [
    [/\/api\/addons\/[^/]+\/remove\b/i, "Removing"],                     // 3.32.0: an add-on taken off (the job is followed)
    [/install|\/setup\b|\/repair\b|\/update\b/i, "Installing"],
    [/download|\/pull\b|\/fetchmodel|\/get-model/i, "Downloading"],
    [/\/api\/dazlib\/build/i, "Building the character"],
    [/\/api\/dazlib\/scan|\/api\/dazlib\/dials/i, "Reading the Daz library"],
    [/\/(build|bake|compile|render-?preview)\b/i, "Building"],
    [/import/i, "Importing"],
    [/\/(load|open|switch|restore|reopen)\b/i, "Loading"],
    [/adopt/i, "Adding to the project"],
    [/convert|transcode|\/proxy\b|\/proxies\b/i, "Converting"]
  ];
  var MODEL3D = /\.(glb|gltf|fbx|obj|usdz?|vrm|ply|stl|dae|3ds)(\?|#|$)/i;
  /** a request -> the words the pill shows ("" = not a loading / installing call) */
  function wordsFor(method, url, body) {
    var u = String(url || ""), m = String(method || "GET").toUpperCase(), path = u.replace(/^[a-z]+:\/\/[^/]+/i, "");
    if (!path) return "";
    if (MODEL3D.test(path) && m === "GET") return "Loading the 3D model";
    if (path.indexOf("/api/") !== 0 && path.indexOf("api/") !== 0) return "";
    if (QUIET.test(path)) return "";
    var w = "";
    for (var i = 0; i < RULES.length && !w; i++) if (RULES[i][0].test(path.split("?")[0])) w = RULES[i][1];
    if (!w) return "";
    if (m === "GET" && /^(Installing|Downloading|Building|Building the character|Importing|Converting)$/.test(w) && !/\/api\/dazlib\//.test(path)) return "";   // a GET there reads a state
    var nm = "";
    if (typeof body === "string" && body.length < 20000 && body.charAt(0) === "{") {
      try { var j = JSON.parse(body); nm = j.name || j.label || j.which || j.addon || j.model || (j.rel ? String(j.rel).split("/").pop().replace(/\.[a-z0-9]+$/i, "") : "") || ""; } catch (e) { nm = ""; }
    }
    if (!nm) { var q = /[?&](name|which|addon|model)=([^&#]+)/i.exec(path); if (q) { try { nm = decodeURIComponent(q[2].replace(/\+/g, " ")); } catch (e) { nm = q[2]; } } }
    if (!nm) { var am = /\/api\/(?:addons|bintools)\/([^/?]+)\//.exec(path); if (am) nm = am[1]; }   // 3.32.0: the add-on's id
    nm = String(nm || "").replace(/\s+/g, " ").trim().slice(0, 40);
    return nm ? w + ": " + nm : w;
  }
  /** 3.32.0: a call that starts the background Add-ons job (its pill stays up until the job is done) */
  var JOBCALL = /\/api\/(addons\/[^/?]+\/(install|reinstall|remove|install-zip)|bintools\/[^/?]+\/install-zip|solidcraft\/install(-zip)?)(\?|$)/i;
  function followsJob(method, url) {
    var p = String(url || "").replace(/^[a-z]+:\/\/[^/]+/i, "");
    if (p.charAt(0) !== "/") p = "/" + p;
    return String(method || "GET").toUpperCase() === "POST" && JOBCALL.test(p);
  }
  if (typeof module !== "undefined" && module.exports && typeof document === "undefined") { module.exports = { label: label, wordsFor: wordsFor, followsJob: followsJob }; return; }

  function css() {
    if (document.getElementById("h3busyCss")) return;
    var st = document.createElement("style"); st.id = "h3busyCss";
    st.textContent = ".h3busy{opacity:.85;cursor:progress!important}.h3spin{display:inline-block;width:.8em;height:.8em;border:2px solid currentColor;border-right-color:transparent;"
      + "border-radius:50%;vertical-align:-1px;margin-right:5px;animation:h3spin .8s linear infinite}@keyframes h3spin{to{transform:rotate(360deg)}}"
      + ".h3ok{color:var(--ok,#4c4)!important}.h3bad{color:var(--bad,#e55)!important}";
    document.head.appendChild(st);
  }
  var el = function (x) { return typeof x === "string" ? document.getElementById(x) : x || null; };
  function isBusy(btn) { return !!(btn && btn.dataset.h3busy === "1"); }
  function run(btn, opts, fn) {
    var o = opts || {};
    if (!btn || isBusy(btn)) return Promise.resolve(null);
    css();
    var keep = btn.innerHTML, words = o.doing || "Working", t0 = Date.now(), st = el(o.status), stKeep = st ? st.textContent : "";
    btn.dataset.h3busy = "1"; btn.disabled = true; btn.classList.add("h3busy"); btn.setAttribute("aria-busy", "true");
    var paint = function () {
      var s = Math.floor((Date.now() - t0) / 1000);
      btn.innerHTML = '<span class="h3spin"></span>' + label(words, s).replace(/[<&]/g, "");
      if (st) { st.classList.remove("h3ok", "h3bad"); st.textContent = "⏳ " + label(words, s); }
    };
    paint();
    var tick = setInterval(paint, 1000);
    var say = function (w) { if (w) { words = String(w); paint(); } };
    var back = function (cls, txt, ms) {
      clearInterval(tick);
      btn.innerHTML = txt; btn.classList.remove("h3busy"); btn.classList.add(cls);
      setTimeout(function () { btn.innerHTML = keep; btn.classList.remove(cls); btn.disabled = false; btn.removeAttribute("aria-busy"); delete btn.dataset.h3busy; }, ms);
    };
    return Promise.resolve().then(function () { return fn(say); }).then(function (r) {
      var s = Math.round((Date.now() - t0) / 1000);
      back("h3ok", "✓ " + (o.done || "Done"), o.hold || 1400);
      if (st && st.textContent.indexOf("⏳") === 0) { st.classList.add("h3ok"); st.textContent = "✓ " + (o.done || "Done") + (s >= 2 ? " (" + s + " s)" : ""); setTimeout(function () { st.classList.remove("h3ok"); if (o.restoreStatus) st.textContent = stKeep; }, 2500); }
      return r;
    }, function (e) {
      back("h3bad", "✗ " + (o.failed || "Failed"), 1800);
      if (st) { st.classList.add("h3bad"); st.textContent = "✗ " + ((e && e.message) || e); }
      throw e;
    });
  }
  function wrap(btn, opts) {
    var b = el(btn);
    if (!b || b.dataset.h3wrap) return false;
    var orig = b.onclick;
    if (typeof orig !== "function") return false;
    b.dataset.h3wrap = "1";
    b.onclick = function (ev) { var self = this; return run(b, opts, function () { return orig.call(self, ev); }).catch(function () { /* shown */ }); };
    return true;
  }
  /* ---- 3.27.1 the activity pill */
  var DELAY = 350, acts = [], seq = 0, pill = null, ptick = 0;
  function pillCss() {
    if (document.getElementById("h3actCss")) return;
    var st = document.createElement("style"); st.id = "h3actCss";
    st.textContent = "#h3Activity{position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:2147483000;pointer-events:none;display:flex;flex-direction:column;gap:6px;align-items:center}"
      + "#h3Activity .h3act{display:flex;align-items:center;gap:10px;padding:9px 18px;border-radius:999px;background:rgba(24,21,17,.94);color:var(--text,#e8e2d6);"
      + "border:1px solid var(--tiger,#f59e2c);box-shadow:0 6px 24px rgba(0,0,0,.55);font:600 .95rem system-ui,sans-serif;white-space:nowrap;max-width:80vw;overflow:hidden;text-overflow:ellipsis}"
      + "#h3Activity .h3act .h3ring{width:1.1em;height:1.1em;flex:none;border:3px solid var(--tiger,#f59e2c);border-right-color:transparent;border-radius:50%;animation:h3spin .8s linear infinite}"
      + "#h3Activity .h3act.ok{border-color:var(--ok,#4c4)}#h3Activity .h3act.bad{border-color:var(--bad,#e55);color:var(--bad,#f88)}#h3Activity .h3act.ok .h3ring,#h3Activity .h3act.bad .h3ring{display:none}"
      + "@keyframes h3spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){#h3Activity .h3act .h3ring{animation-duration:2.4s}}";
    document.head.appendChild(st);
  }
  function paintPill() {
    if (!document.body) return;
    var live = acts.filter(function (a) { return a.shown; });
    if (!pill) { pillCss(); pill = document.createElement("div"); pill.id = "h3Activity"; pill.setAttribute("role", "status"); pill.setAttribute("aria-live", "polite"); document.body.appendChild(pill); }
    pill.innerHTML = live.slice(0, 4).map(function (a) {
      var s = Math.floor((Date.now() - a.t0) / 1000), txt = a.state ? (a.state === "ok" ? "✓ " : "✗ ") + a.words : label(a.words, s);
      return '<div class="h3act' + (a.state ? " " + a.state : "") + '"><span class="h3ring"></span><span>' + txt.replace(/[<&]/g, "") + "</span></div>";
    }).join("") + (live.length > 4 ? '<div class="h3act">+ ' + (live.length - 4) + " more…</div>" : "");
    pill.hidden = !live.length;
    if (live.some(function (a) { return !a.state; })) { if (!ptick) ptick = setInterval(paintPill, 1000); }
    else if (ptick) { clearInterval(ptick); ptick = 0; }
  }
  function begin(words, o) {
    var a = { id: ++seq, words: String(words || "Working"), t0: Date.now(), shown: false, state: "" };
    acts.push(a);
    a.timer = setTimeout(function () { a.shown = true; paintPill(); }, o && o.now ? 0 : DELAY);
    return a.id;
  }
  function find(id) { for (var i = 0; i < acts.length; i++) if (acts[i].id === id) return acts[i]; return null; }
  function update(id, words) { var a = find(id); if (a && words) { a.words = String(words); if (a.shown) paintPill(); } }
  function end(id, ok) {
    var a = find(id); if (!a || a.state) return;
    clearTimeout(a.timer);
    var gone = function () { acts = acts.filter(function (x) { return x !== a; }); paintPill(); };
    if (!a.shown || ok === null) { gone(); return; }                  // null: it goes on elsewhere (the Queue) - just gone
    a.state = ok === false ? "bad" : "ok"; paintPill();
    setTimeout(gone, ok === false ? 1800 : 700);
  }
  function task(words, work) {
    var id = begin(words);
    return Promise.resolve().then(typeof work === "function" ? work : function () { return work; })
      .then(function (r) { end(id, true); return r; }, function (e) { end(id, false); throw e; });
  }
  /* 3.32.0: the Add-ons job followed - one pill with its last line, gone when the job is done (or failed) */
  var following = 0;
  function followJob(words, f) {
    if (following) return;
    var own = acts.some(function (a) { return !a.state && /^(Installing|Downloading|Removing)/.test(a.words) && !a.auto; });
    if (own) return;                                      // the page shows its own install pill (needinstall / installbtn)
    var id = begin(words, { now: true }); following = id;
    var A = find(id); if (A) A.auto = true;
    var from = 0, misses = 0;
    var tick = function () {
      f("/api/addons/job?from=" + from).then(function (r) { return r.json(); }).then(function (j) {
        misses = 0;
        if (!j || !j.job) { end(id, true); following = 0; return; }
        from = j.next || from;
        var last = (j.lines || []).filter(function (l) { return String(l).trim(); }).pop();
        if (last) update(id, words + " - " + String(last).replace(/^\[[a-z.!]+\]\s*/i, "").slice(0, 60));
        if (j.job.state === "running") { setTimeout(tick, 1200); return; }
        end(id, j.job.state === "done"); following = 0;
      }).catch(function () { if (++misses > 5) { end(id, null); following = 0; } else setTimeout(tick, 2500); });
    };
    setTimeout(tick, 600);
  }
  function activity() { return acts.filter(function (a) { return !a.state; }).map(function (a) { return { words: a.words, s: Math.floor((Date.now() - a.t0) / 1000), shown: a.shown }; }); }
  // BY ITSELF: loading / installing calls (the page's fetch, kept exactly - same arguments, same answer)
  if (typeof root.fetch === "function" && !root.fetch._h3act) {
    var f0 = root.fetch;
    var wf = function (input, init) {
      var w = "";
      try {
        var url = typeof input === "string" ? input : (input && input.url) || String(input || "");
        var method = (init && init.method) || (input && typeof input === "object" && input.method) || "GET";
        if (!(init && init.h3quiet)) w = wordsFor(method, url, init && init.body);
      } catch (e) { w = ""; }
      var p = f0.apply(this, arguments);
      if (!w) return p;
      var id = begin(w), follow = false;
      try { follow = followsJob((init && init.method) || "GET", typeof input === "string" ? input : (input && input.url) || ""); } catch (e) { follow = false; }
      p.then(function (r) { end(id, !!(r && r.ok)); if (follow && r && r.ok) followJob(w, f0); }, function () { end(id, false); });
      return p;
    };
    wf._h3act = true; wf._orig = f0;
    root.fetch = wf;
  }
  root.H3Busy = { run: run, wrap: wrap, isBusy: isBusy, label: label, wordsFor: wordsFor, followsJob: followsJob, followJob: followJob, begin: begin, update: update, end: end, task: task, activity: activity };
})(typeof window !== "undefined" ? window : globalThis);
