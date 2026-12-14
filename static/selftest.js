/* bitGen Studio — static/selftest.js (3.365.0): 🔬 SELF-TEST - bitGen tries each release's checklist by itself, shows you
 * what it did, and you confirm it.
 * Tim (verbatim): "is there a way i can automate tests? get bitgen to do the tests automatically, show me the result of the
 * tests it did and i confirm that it worked?" + "yes please build it that way, but also only make visible to user admin".
 *
 *   ADMIN ONLY    the 🔬 button (status bar, after 🧪) shows only when GET /api/selftest/admin says this PC is signed in to the
 *                 bitGen Community as an admin; the scripts are loaded only then, and every /api/selftest route refuses others.
 *   THE SCRIPTS   static/selftest/st-*.js register one script per checklist item (misc/test-items.json) with
 *                 H3SelfTest.register({version, id, feature, needs, run(t)}) - the script does what the item says and checks what
 *                 came out; H3SelfTest.manual(version, id, reason) for one a person has to do (print and fold, install a
 *                 compiler) - shown as ✋ with the reason, never quietly left out. An item with neither says "no script yet".
 *   t (a run)     t.check(name, ok, got) · t.log(words) · t.shot(label, canvas | "editor" | "window") · t.skip(reason) (needs a
 *                 model, the LLM, an empty Sketcher …) · t.waitFor(fn, ms, what) · t.sleep(ms) · t.editor() (opens the image
 *                 editor; every document the run opens is closed after it and yours comes back to the front) · t.stub(obj,
 *                 name, fn) (put back after - e.g. Generate, so a run never queues GPU work) · t.json(url, body) · t.after(fn)
 *   RUN           ▶ Run all not run / ▶ Run again what failed / ▶ on one item; ■ Stop. ☐ While idle: after 10 minutes with no
 *                 mouse or keys (and nothing rendering) it runs what has not run - a key or a click stops it at once (that run
 *                 is thrown away, not saved).
 *   RESULTS       failures first, then what waits for your ✓ / ✗ (then not run, skipped, by hand, confirmed): what it did (the log), each check with what it got, the screenshots, the time. ✓ Confirm
 *                 or ✗ + what is wrong -> the testers' checklist (logs/tester-log.txt) and, by the item's feature, the website's
 *                 ✓ Tested / ⚠ Problem reported (sent via the Community; queued while offline).
 *   window.H3SelfTest {register, manual, refresh, open, close, run, runAll, stop, state, rows}
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const IDLE_MS = 10 * 60 * 1000, IDLE_KEY = "h3.selftest.idle";
  const SCRIPTS = ["st-roster.js", "st-qr.js", "st-llmchat.js", "st-box.js", "st-manual.js", "st-music.js", "st-sheet.js", "st-imageedit.js", "st-sketcher.js", "st-websearch.js"];   // 3.366.0: + st-music.js; 3.367.0: + st-sheet.js; 3.370.0: + st-imageedit.js; 3.371.0: + st-sketcher.js
  const S = { admin: false, loaded: false, scen: new Map(), manual: new Map(), results: [], counts: null, queue: 0, items: [], open: false,
    running: null, stopAsked: false, idleOn: false, lastInput: Date.now(), openRow: "", filter: "", msg: "" };
  const key = (v, id) => v + "#" + id;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  try { S.idleOn = localStorage.getItem(IDLE_KEY) === "1"; } catch (e) { /* no storage */ }

  /* ---------------- the registry ---------------- */
  function register(sc) { if (sc && sc.version && sc.id && typeof sc.run === "function") S.scen.set(key(sc.version, sc.id), sc); }
  function manual(version, id, reason, feature) { S.manual.set(key(version, id), { version, id, reason: String(reason || ""), feature: feature || "" }); }

  class Skip extends Error {}
  class Stopped extends Error {}

  /* ---------------- one run ---------------- */
  function shrink(src, max) {
    const w = src.width || 1, h = src.height || 1, k = Math.min(1, (max || 1280) / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  }
  async function windowShot() {
    const sh = window.h3shell && window.h3shell.capture && window.h3shell.capture.shot;
    if (!sh) return null;                                                  // a browser: no silent screen capture - the picture's own canvas instead
    const buf = await sh({ target: "window" });
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf && buf.data ? buf.data : buf || []);
    if (!u8.length) return null;
    const img = await createImageBitmap(new Blob([u8], { type: "image/png" }));
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0);
    return c;
  }
  function makeT(sc, R, after) {
    const t = {
      check(name, ok, got) { R.checks.push({ name: String(name), ok: !!ok, got: got === undefined ? undefined : got }); t.log((ok ? "✓ " : "✗ ") + name); return !!ok; },
      log(words) { R.log.push(new Date().toLocaleTimeString() + "  " + String(words)); },
      skip(reason) { throw new Skip(String(reason || "needs something this PC does not have")); },
      stopped() { if (S.stopAsked) throw new Stopped("stopped"); },
      async sleep(ms) { const end = Date.now() + ms; while (Date.now() < end) { t.stopped(); await sleep(Math.min(200, end - Date.now())); } },
      async waitFor(fn, ms, what) {
        const end = Date.now() + (ms || 10000);
        for (;;) { t.stopped(); let v = null; try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() > end) throw new Error("waited " + Math.round((ms || 10000) / 1000) + " s for " + (what || "it")); await sleep(150); }
      },
      async shot(label, what) {
        try {
          let c = what;
          if (what === "editor") c = window.imageEditorInstance && imageEditorInstance.E.S.w ? imageEditorInstance.E.flatten() : null;
          else if (what === "window" || !what) c = await windowShot();
          if (!c) { t.log("(no screenshot of " + (what || "the window") + " here)"); return; }
          if (R.shots.length < 8) R.shots.push({ label: String(label || ""), url: shrink(c, 1280) });
        } catch (e) { t.log("(screenshot failed: " + (e.message || e) + ")"); }
      },
      stub(obj, name, fn) { const had = Object.prototype.hasOwnProperty.call(obj, name), old = obj[name]; obj[name] = fn; after.push(() => { if (had) obj[name] = old; else delete obj[name]; }); },
      after(fn) { after.push(fn); },
      async json(url, body, ms) {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || 120000);
        try { const r = await fetch(url, body === undefined ? { signal: ctl.signal } : { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); j._status = r.status; return j; } finally { clearTimeout(tm); }
      },
      /** the image editor open (its docker shown); the documents open now are remembered - the ones the run opens are closed after it */
      async editor() {
        const d = $("imageeditdock");
        if (!t._ed) {
          t._ed = { gone: !!(d && d.classList.contains("dockgone")), collapsed: !!(d && d.classList.contains("collapsed")) };
          if (t._ed.gone && window.toggleDockGone) toggleDockGone("imageeditdock", "tIE");
          if (d && d.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("imageeditdock");
        }
        if (window.mountImageEditor) mountImageEditor();
        const E = await t.waitFor(() => window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.docs && imageEditorInstance.E, 30000, "the image editor");
        if (!t._docs) {
          t._docs = { ids: E.docs.list().map((x) => x.id), live: E.docs.live(), blank: !E.docs.list().length };
          after.push(() => {
            const keep = new Set(t._docs.ids);
            for (const x of E.docs.list()) if (!keep.has(x.id)) { try { E.docs.closeNow(x.id); } catch (e) { /* gone */ } }
            if (t._docs.live && E.docs.list().some((x) => x.id === t._docs.live)) { try { E.docs.activate(t._docs.live); } catch (e) { /* fine */ } }
            const dk = $("imageeditdock");
            if (t._ed.collapsed && dk && !dk.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("imageeditdock");
            if (t._ed.gone && dk && !dk.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("imageeditdock", "tIE");
          });
        }
        return E;
      },
    };
    return t;
  }
  /** one item -> its result, saved (a stopped run is thrown away) */
  async function runOne(v, id) {
    const sc = S.scen.get(key(v, id)), it = S.items.find((x) => x.version === v && x.id === id) || {};
    if (!sc) return null;
    const R = { version: v, id, title: it.text || sc.title || id, feature: sc.feature || "", status: "pass", reason: "", checks: [], log: [], shots: [], at: Date.now(), ms: 0 };
    const after = [], t = makeT(sc, R, after), t0 = performance.now();
    S.running = { v, id }; paint();
    t.log("start: " + (it.text || id).slice(0, 160));
    if (Array.isArray(sc.needs) && sc.needs.length) t.log("needs: " + sc.needs.join(", "));
    let stopped = false;
    try {
      await sc.run(t);
      if (S.stopAsked) throw new Stopped("stopped");                     // ■ Stop while it ran: thrown away, not saved
      if (!R.checks.length) { R.status = "error"; R.reason = "the script checked nothing"; }
      else if (R.checks.some((c) => !c.ok)) R.status = "fail";
    } catch (e) {
      if (e instanceof Stopped) stopped = true;
      else if (e instanceof Skip) { R.status = "skip"; R.reason = e.message; t.log("skipped: " + e.message); }
      else { R.status = "error"; R.reason = String((e && e.message) || e).slice(0, 380); t.log("error: " + R.reason); }
    }
    for (const fn of after.reverse()) { try { await fn(); } catch (e) { t.log("(putting back failed: " + (e.message || e) + ")"); } }
    R.ms = Math.round(performance.now() - t0);
    S.running = null;
    if (stopped) { S.msg = "■ stopped - " + id + " was not saved"; paint(); return null; }
    const r = await fetch("/api/selftest/result", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(R) }).then((x) => x.json()).catch((e) => ({ error: String(e) }));
    if (r.error) S.msg = "✗ not saved: " + r.error;
    await load();
    return r.result || null;
  }
  /** several in turn (what = "notrun" | "failed" | [keys]) - one busy pill for all of them */
  async function runAll(what, opts) {
    if (S.running || S.batch) return;
    const res = new Map(S.results.map((r) => [key(r.version, r.id), r]));
    const list = Array.isArray(what) ? what : rows().filter((r) => r.scen && (what === "failed" ? r.res && /fail|error/.test(r.res.status) : !r.res)).map((r) => r.key);
    if (!list.length) { S.msg = what === "failed" ? "nothing failed" : "everything with a script has run"; paint(); return; }
    S.stopAsked = false; S.batch = { n: list.length, i: 0, idle: !!(opts && opts.idle) };
    const pill = window.H3Busy ? H3Busy.begin("🔬 Self-test", { now: true }) : null;
    try {
      for (const k of list) {
        if (S.stopAsked) break;
        S.batch.i++;
        const [v, id] = k.split("#");
        if (pill) H3Busy.update(pill, "🔬 Self-test · " + id + " (" + S.batch.i + " of " + S.batch.n + ")");
        paint();
        await runOne(v, id);
        void res;
      }
    } finally {
      if (pill) H3Busy.end(pill, !S.stopAsked);
      const n = S.batch.i; S.batch = null;
      if (!S.stopAsked) S.msg = "ran " + n + " - " + (S.counts ? S.counts.waiting + " waiting for your ✓ / ✗" : "");
      S.stopAsked = false; paint(); paintBtn();
    }
  }
  function stop() { if (S.running || S.batch) { S.stopAsked = true; paint(); } }

  /* ---------------- idle ---------------- */
  const input = () => { S.lastInput = Date.now(); if (S.batch && S.batch.idle) stop(); };
  ["pointerdown", "keydown", "wheel"].forEach((ev) => window.addEventListener(ev, input, true));
  setInterval(() => {
    if (!S.admin || !S.idleOn || S.running || S.batch || Date.now() - S.lastInput < IDLE_MS) return;
    if (window.H3Busy && H3Busy.isBusy && H3Busy.isBusy()) return;                 // a render / install is going - wait
    if (!rows().some((r) => r.scen && !r.res)) return;
    ensureLoaded().then(() => runAll("notrun", { idle: true }));
  }, 30000);

  /* ---------------- data ---------------- */
  async function ensureLoaded() {
    if (S.loaded) return;
    S.loaded = true;
    for (const f of SCRIPTS) {
      await new Promise((res) => { const s = document.createElement("script"); s.src = "/static/selftest/" + f + "?v=" + Date.now(); s.onload = res; s.onerror = res; document.head.appendChild(s); });
    }
    const it = await fetch("/api/tester/items").then((r) => r.json()).catch(() => null);
    S.items = (it && it.items) || [];
  }
  async function load() {
    const j = await fetch("/api/selftest/results").then((r) => r.json()).catch(() => null);
    if (j && j.results) { S.results = j.results; S.counts = j.counts; S.queue = j.queue; }
    paint(); paintBtn();
  }
  // failures, then what waits for your ✓ / ✗, then not run, skipped, by hand, and last what you already confirmed
  const RANK = { fail: 0, error: 1, waiting: 2, none: 3, skip: 4, manual: 5, pass: 6 };
  const rankOf = (r) => (r.res && r.status === "pass" && !r.res.confirmed ? RANK.waiting : RANK[r.status]);
  /** every item that has a script or a manual note (and every item of those releases): {key, version, id, text, scen, man, res, status} - failures first */
  function rows() {
    const res = new Map(S.results.map((r) => [key(r.version, r.id), r]));
    const vers = new Set([...S.scen.values(), ...S.manual.values()].map((x) => x.version));
    const out = S.items.filter((i) => vers.has(i.version)).map((i, n) => {
      const k = key(i.version, i.id), scen = S.scen.get(k), man = S.manual.get(k), r = res.get(k) || null;
      const status = r ? r.status : scen ? "none" : "manual";
      return { key: k, version: i.version, id: i.id, text: i.text, where: i.where, scen, man, res: r, status, n,
        reason: r ? r.reason : man ? man.reason : scen ? "" : "no script yet - try it by hand (🧪 checklist)" };
    });
    const vk = (v) => v.split(".").reduce((a, x) => a * 10000 + Number(x), 0);
    return out.filter((r) => !S.filter || r.version === S.filter).sort((a, b) => (rankOf(a) - rankOf(b)) || (vk(b.version) - vk(a.version)) || (a.n - b.n));
  }

  /* ---------------- confirm ---------------- */
  async function confirm(r, ok, note) {
    const j = await fetch("/api/selftest/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: r.version, id: r.id, ok, note: note || "" }) })
      .then((x) => x.json()).catch((e) => ({ error: String(e) }));
    if (j.error) { S.msg = "✗ " + j.error; paint(); return j; }
    const sent = j.sent || {};
    S.msg = (ok ? "✓ confirmed " : "✗ saved ") + r.id + " - in the testers' log" + (j.result && j.result.feature ? sent.sent ? "; the website will say " + (ok ? "✓ Tested" : "⚠ Problem reported") : "; the website report waits (" + (sent.error || "offline") + ")" : "");
    if (window.H3TesterBar && H3TesterBar.refresh) H3TesterBar.refresh();
    await load();
    return j;
  }

  /* ---------------- the screen ---------------- */
  function css() {
    if ($("stCss")) return;
    const s = document.createElement("style"); s.id = "stCss";
    s.textContent = "#tSelf.ask{color:var(--tiger,#f59e2c);font-weight:600}"
      + "#stBox{position:fixed;z-index:9998;left:50%;top:6vh;transform:translateX(-50%);width:min(940px,94vw);max-height:86vh;display:flex;flex-direction:column;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.5);font-size:12.5px}"
      + "#stBox header{display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line,#444)}#stBox header h4{margin:0;flex:1;font-size:14px}"
      + "#stBox .bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:7px 12px;border-bottom:1px solid var(--line,#444)}#stBox .msg{padding:4px 12px;opacity:.85;min-height:16px}"
      + "#stList{flex:1;min-height:0;overflow:auto;padding:4px 12px 12px}.stRow{border-bottom:1px dashed rgba(255,255,255,.08)}.stHead{display:flex;gap:8px;align-items:flex-start;padding:5px 0;cursor:pointer}"
      + ".stHead .ic{width:22px;text-align:center}.stHead .tx{flex:1}.stHead .wh{opacity:.6;font-size:11px}.stHead .an{font-size:11px;white-space:nowrap}"
      + ".st-fail .ic,.st-error .ic{color:#ff7b6b}.st-pass .ic{color:#5fd27a}.st-skip .ic,.st-manual .ic{color:#e8c25a}.stOpen{padding:4px 0 10px 30px}"
      + ".stChecks{margin:4px 0;padding:0;list-style:none}.stChecks li{padding:2px 0}.stChecks .got{opacity:.7;font-size:11px;word-break:break-all}.stChecks .no{color:#ff9d8f}"
      + ".stLog{white-space:pre-wrap;font:11px/1.35 ui-monospace,monospace;opacity:.8;max-height:160px;overflow:auto;background:rgba(0,0,0,.2);padding:6px;border-radius:4px}"
      + ".stShots{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.stShots figure{margin:0;max-width:280px}.stShots img{max-width:280px;max-height:180px;border:1px solid var(--line,#444);cursor:zoom-in}.stShots figcaption{font-size:11px;opacity:.75}"
      + ".stAns{display:flex;gap:6px;flex-wrap:wrap;align-items:flex-start;margin-top:6px}.stAns textarea{flex:1;min-width:220px;min-height:40px}";
    document.head.appendChild(s);
  }
  const ICON = { pass: "✓", fail: "✗", error: "⚠", skip: "⏭", manual: "✋", none: "○" };
  const WORD = { pass: "passed", fail: "failed", error: "went wrong", skip: "skipped", manual: "by hand", none: "not run" };
  function paintBtn() {
    let b = $("tSelf");
    if (!S.admin) { if (b) b.remove(); close(); return; }
    if (!b) {
      const sb = $("statusbar"); if (!sb) return;
      b = document.createElement("button"); b.id = "tSelf"; b.type = "button"; b.setAttribute("aria-haspopup", "dialog");
      b.onclick = () => (S.open ? close() : open());
      const after = $("tTest") || $("tCm"); if (after && after.parentNode === sb) after.after(b); else sb.appendChild(b);
    }
    const w = S.counts ? S.counts.waiting : 0;
    b.textContent = S.running ? "🔬 …" : "🔬" + (w ? " " + w + " to confirm" : "");
    b.classList.toggle("ask", w > 0);
    b.title = "🔬 Self-test (admins only): bitGen tries each release's checklist by itself - look at what it did and ✓ / ✗ it";
  }
  function close() { S.open = false; const x = $("stBox"); if (x) x.remove(); }
  async function open() {
    if (!S.admin) return;
    close(); css(); S.open = true;                                        // one window, never two
    const box = document.createElement("div"); box.id = "stBox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Self-test");
    box.innerHTML = '<header><h4>🔬 Self-test - bitGen tries each item by itself; you look and confirm</h4><button type="button" id="stX" title="Close">✕</button></header>'
      + '<div class="bar"><select id="stVer" title="Which release"></select><button type="button" id="stRunNew">▶ Run all not run</button><button type="button" id="stRunBad">▶ Run again what failed</button>'
      + '<button type="button" id="stStop">■ Stop</button><label title="After 10 minutes with no mouse or keys (and nothing rendering) it runs what has not run; a key or click stops it"><input type="checkbox" id="stIdle"> While idle</label><span id="stCount"></span></div>'
      + '<div class="msg" id="stMsg"></div><div id="stList" role="list"></div>';
    document.body.appendChild(box);
    $("stX").onclick = close;
    $("stRunNew").onclick = () => runAll("notrun");
    $("stRunBad").onclick = () => runAll("failed");
    $("stStop").onclick = stop;
    $("stIdle").checked = S.idleOn;
    $("stIdle").onchange = (e) => { S.idleOn = e.target.checked; try { localStorage.setItem(IDLE_KEY, S.idleOn ? "1" : "0"); } catch (x) { /* fine */ } };
    $("stVer").onchange = (e) => { S.filter = e.target.value; paint(); };
    $("stList").textContent = "loading the scripts…"; if (S.openRow) S.scrollTo = S.openRow;
    await ensureLoaded(); await load();
  }
  function detail(r) {
    const x = r.res, d = document.createElement("div"); d.className = "stOpen";
    let h = '<div class="wh">' + esc(r.where || "") + "</div>";
    if (r.man && !x) h += "<p>✋ " + esc(r.man.reason) + "</p>";
    else if (!r.scen && !x) h += "<p>No script for this one yet - try it by hand from the 🧪 checklist.</p>";
    if (x) {
      h += "<p>" + ICON[x.status] + " <b>" + WORD[x.status] + "</b> · " + new Date(x.at).toLocaleString() + " · " + (x.ms / 1000).toFixed(1) + " s" + (x.feature ? " · feature: " + esc(x.feature) : "") + (x.reason ? "<br>" + esc(x.reason) : "") + "</p>";
      if (x.checks.length) h += '<ul class="stChecks">' + x.checks.map((c) => "<li" + (c.ok ? "" : ' class="no"') + ">" + (c.ok ? "✓ " : "✗ ") + esc(c.name) + (c.got ? '<div class="got">got: ' + esc(c.got) + "</div>" : "") + "</li>").join("") + "</ul>";
      if (x.shots.length) h += '<div class="stShots">' + x.shots.map((s) => '<figure><img alt="' + esc(s.label) + '" src="/api/selftest/shot/' + encodeURIComponent(s.file) + '"><figcaption>' + esc(s.label) + "</figcaption></figure>").join("") + "</div>";
      h += '<details><summary>What it did (' + x.log.length + " lines)</summary><div class=\"stLog\">" + esc(x.log.join("\n")) + "</div></details>";
      if (x.confirmed) h += "<p>" + (x.confirmed.ok ? "✓ you confirmed it" : "✗ you said: " + esc(x.confirmed.note)) + " · " + new Date(x.confirmed.at).toLocaleString() + (x.feature ? x.confirmed.sent ? " · on the website" : " · the website report waits to be sent" : "") + "</p>";
    }
    d.innerHTML = h;
    const ans = document.createElement("div"); ans.className = "stAns";
    if (r.scen) { const b = document.createElement("button"); b.type = "button"; b.textContent = "▶ Run this"; b.disabled = !!(S.running || S.batch); b.onclick = () => runAll([r.key]); ans.appendChild(b); }
    if (x && /pass|fail|error/.test(x.status)) {
      const ok = document.createElement("button"); ok.type = "button"; ok.className = "primary"; ok.textContent = "✓ Confirm - it worked"; ok.onclick = () => confirm(r, true);
      const no = document.createElement("button"); no.type = "button"; no.textContent = "✗ It did not";
      const ta = document.createElement("textarea"); ta.placeholder = "What is wrong (a few words)"; ta.maxLength = 600; ta.hidden = true;
      const save = document.createElement("button"); save.type = "button"; save.textContent = "Save ✗"; save.hidden = true;
      no.onclick = () => { ta.hidden = false; save.hidden = false; ta.focus(); };
      save.onclick = () => { if (ta.value.trim().length < 3) { ta.focus(); return; } confirm(r, false, ta.value.trim()); };
      ans.append(ok, no, ta, save);
    }
    d.appendChild(ans);
    d.querySelectorAll(".stShots img").forEach((im) => { im.onclick = () => window.open(im.src, "_blank"); });
    return d;
  }
  function paint() {
    paintBtn();
    if (!S.open || !$("stList")) return;
    const all = rows();
    const vs = [...new Set(S.items.filter((i) => [...S.scen.values(), ...S.manual.values()].some((x) => x.version === i.version)).map((i) => i.version))];
    const sel = $("stVer"); if (sel.options.length !== vs.length + 1) sel.innerHTML = '<option value="">every release</option>' + vs.map((v) => "<option>" + esc(v) + "</option>").join("");
    sel.value = S.filter;
    const busy = !!(S.running || S.batch);
    $("stRunNew").disabled = busy; $("stRunBad").disabled = busy; $("stStop").disabled = !busy;
    const c = S.counts || {};
    $("stCount").textContent = "✗ " + ((c.fail || 0) + (c.error || 0)) + " · ✓ " + (c.pass || 0) + " · ⏭ " + (c.skip || 0) + " · waiting for you " + (c.waiting || 0) + (S.queue ? " · " + S.queue + " website report(s) waiting" : "");
    $("stMsg").textContent = S.batch ? "running " + (S.running ? S.running.id : "") + " (" + S.batch.i + " of " + S.batch.n + ")" + (S.stopAsked ? " - stopping…" : "") : S.msg;
    const L = $("stList"); L.innerHTML = "";
    if (!all.length) { L.textContent = "No self-test scripts were found."; return; }
    for (const r of all) {
      const row = document.createElement("div"); row.className = "stRow st-" + r.status; row.setAttribute("role", "listitem");
      const isRun = S.running && key(S.running.v, S.running.id) === r.key;
      const an = r.res && r.res.confirmed ? (r.res.confirmed.ok ? "✓ confirmed" : "✗ you: problem") : r.res && /pass|fail|error/.test(r.res.status) ? "waiting for you" : "";
      const head = document.createElement("div"); head.className = "stHead";
      head.innerHTML = '<span class="ic">' + (isRun ? "⏳" : ICON[r.status]) + '</span><span class="tx">' + esc(r.text) + '<div class="wh">' + esc(r.version) + " · " + esc(r.id) + " · " + WORD[r.status] + (r.reason ? " - " + esc(r.reason) : "") + '</div></span><span class="an">' + an + "</span>";
      head.onclick = () => { S.openRow = S.openRow === r.key ? "" : r.key; S.scrollTo = S.openRow; paint(); };
      row.appendChild(head);
      L.appendChild(row);
      if (S.openRow === r.key) { row.appendChild(detail(r)); if (S.scrollTo === r.key) { S.scrollTo = ""; setTimeout(() => row.scrollIntoView({ block: "nearest" }), 0); } }
    }
  }

  /* ---------------- who sees it ---------------- */
  async function refresh() {
    const j = await fetch("/api/selftest/admin").then((r) => r.json()).catch(() => null);
    S.admin = !!(j && j.admin);
    if (S.admin) { await load(); } else { S.results = []; }
    paintBtn();
  }
  window.H3SelfTest = { register, manual, refresh, open, close, run: runOne, runAll, stop, rows, state: S, _makeT: makeT };
  const start = () => { refresh(); setInterval(refresh, 10 * 60 * 1000); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 2500)); else setTimeout(start, 2500);
})();
