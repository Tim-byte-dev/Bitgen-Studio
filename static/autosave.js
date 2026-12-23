/* bitGen Studio — static/autosave.js (3.43.0): CRASH-SAFE AUTOSAVE - the timeline to the disk a moment after every
 * edit, the rest of the project every 30 s, and after a crash the newest copy wins. window.H3Autosave.
 *
 * EDITOR-GAP Round 3 item 4 (Tim: "can u do 3 and 4?" - the crash recovery check). Before: every timeline edit went
 * to this browser's storage only; the disk got it when the app closed normally (a beacon on beforeunload) or on 💾
 * Save. After a crash, a power cut or a force-quit the next start read the project's files - the edits since the last
 * clean exit were gone, and the browser's copy was overwritten with the old one.
 * Now:
 *   edited()       (tlSave calls it) stamps the browser copy {project, timeline, at} and saves the timeline to
 *                  projects/<p>/timelines/<name>.json 1.5 s after the last edit (at most 8 s while edits keep coming) -
 *                  POST /api/timelines/<name> {activate: false}; the server writes it crash-safe (lib/durableFile.js)
 *   project state  every 30 s, when it changed: POST /api/projects/save (the prompt, the reference settings ... - the
 *                  same body the close-time beacon sends)
 *   preferLocal(d) at start: the browser's copy is kept when it is for this project + timeline and newer than the file
 *                  (a crash between an edit and its save) - then saved to the disk at once
 *   cancel()       a project switch / reset: nothing pending is sent
 * Nothing is saved before the boot's project is in (window.H3_PROJECT_READY) - the boot's own tlSave calls must not
 * stamp or overwrite anything.
 */
(function () {
  "use strict";
  var DEBOUNCE = 1500, MAXWAIT = 8000, PROJECT_EVERY = 30000;
  var timer = 0, first = 0, sending = false, again = false, cancelled = false, last = { ok: 0, err: "" }, lastProj = "";
  function get(k) { try { return localStorage.getItem("h3." + k); } catch (e) { return null; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem("h3." + k); else localStorage.setItem("h3." + k, v); } catch (e) { /* full / private */ } }
  function tlNameNow() { try { return typeof tlName !== "undefined" && tlName ? tlName : "main"; } catch (e) { return "main"; } }
  function projNow() { var el = document.getElementById("projname"); return el ? el.textContent : ""; }
  function ready() { return !!window.H3_PROJECT_READY; }

  function schedule(now) {
    cancelled = false;
    var t = Date.now(); if (!first) first = t;
    clearTimeout(timer);
    timer = setTimeout(send, now ? 0 : Math.min(DEBOUNCE, Math.max(0, first + MAXWAIT - t)));
  }
  function send() {
    timer = 0; first = 0;
    if (cancelled) return;
    if (sending) { again = true; return; }
    var body, name = tlNameNow();
    try { body = JSON.stringify({ tl: tl, activate: false }); } catch (e) { return; }
    sending = true;
    fetch("/api/timelines/" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: body.length < 60000 })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); last = { ok: Date.now(), err: "", name: name }; }); })
      .catch(function (e) { last.err = String((e && e.message) || e); })
      .then(function () { sending = false; if (again) { again = false; schedule(true); } });
  }
  /** a timeline edit (tlSave): stamp the browser copy, save to the disk shortly */
  function edited() {
    if (!ready()) return;
    put("tl.meta", JSON.stringify({ proj: projNow(), name: tlNameNow(), at: Date.now() }));
    schedule(false);
  }
  /** at start: keep the browser's copy instead of the file's? (this project + timeline, and newer than the file) */
  function preferLocal(d, proj) {
    var m = null; try { m = JSON.parse(get("tl.meta") || "null"); } catch (e) { m = null; }
    if (!m || !get("tl") || !d) return false;
    return m.proj === (proj != null ? proj : projNow()) && m.name === (d.timeline || "main") && +m.at > (+d.tl_at || 0) + 1000;
  }
  function cancel() { cancelled = true; clearTimeout(timer); timer = 0; first = 0; put("tl.meta", null); }

  // the rest of the project (prompt, references' settings, the negative prompt ...) every 30 s when it changed
  setInterval(function () {
    if (!ready() || cancelled || typeof projectState !== "function") return;
    try { if (typeof skipUnloadSave !== "undefined" && skipUnloadSave) return; } catch (e) { /* not there */ }
    var d, s;
    try { d = projectState(); delete d.references; s = JSON.stringify({ data: d }); } catch (e) { return; }
    if (s === lastProj) return;
    var first = !lastProj; lastProj = s;
    if (first) return;                                   // the first look only remembers how it was at start
    fetch("/api/projects/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: s }).catch(function () { lastProj = ""; });
  }, PROJECT_EVERY);

  /** 3.524.0: what is still waiting goes to the disk NOW -> a promise (rejected in words when it could not be saved). Another timeline was
   *  opened within 1.5 s of an edit: the edit was gone - the waiting save then wrote the new one */
  function settle() {
    if (!timer && !sending) return Promise.resolve();
    var t0 = Date.now(); if (timer) { clearTimeout(timer); send(); }
    return new Promise(function (ok, no) {
      (function look() {
        if (timer || sending) { if (Date.now() - t0 > 15000) return no(new Error("the open timeline is still being saved")); setTimeout(look, 40); return; }
        if (last.err) no(new Error("the open timeline could not be saved (" + last.err + ")")); else ok();
      })();
    });
  }
  window.H3Autosave = { settle: settle, edited: edited, flush: function () { schedule(true); }, preferLocal: preferLocal, cancel: cancel,
                        status: function () { return last; }, pending: function () { return !!timer || sending; } };
})();
