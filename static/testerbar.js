/* bitGen Studio — static/testerbar.js (3.185.0): 🧪 DOES THIS VERSION WORK? - a tester's verdict, from the status bar.
 * Tim (verbatim): "update only versions verified working by a registered tester" + "i think 1 tester is ok to release".
 *   For a bitGen Community tester only (💬 Community ▸ ⋯ ▸ 🧪 Testing): a 🧪 button after 💬 Community. Lit ("🧪 3.185.0?")
 *   until you said whether this version works; a click opens a small box: ✓ Works / ✗ Broken, a note, the testers' tally.
 *   One tester's ✓ (and no ✗) releases the version to everyone - the repo's stable branch moves onto it within ~30 minutes.
 *   ✗ Broken holds it back for everyone; the 🐞 button there opens the bug report (with the logs) to say what broke.
 *   window.H3TesterBar {refresh, open, close, state}
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const S = { tester: false, version: "", release: null, verified: null, open: false };
  const call = (a, b) => fetch("/api/community/call/" + a, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) }).then((r) => r.json()).catch(() => ({ ok: false, error: "bitGen Studio did not answer" }));
  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null) continue; if (k === "text") e.textContent = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v); }
    for (const c of [].concat(kids || [])) if (c != null) e.append(c);
    return e;
  }
  function css() {
    if ($("tbCss")) return;
    const s = el("style", { id: "tbCss" });
    s.textContent = "#tTest.ask{color:var(--tiger,#f59e2c);font-weight:600}#tbBox{position:fixed;z-index:9998;bottom:34px;width:310px;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:8px;padding:10px;box-shadow:0 8px 24px #0009}"
      + "#tbBox h4{margin:0 0 6px;font-size:13px}#tbBox textarea{width:100%;box-sizing:border-box;min-height:52px;margin:6px 0}#tbBox .row{display:flex;gap:6px;flex-wrap:wrap}#tbBox .hint{opacity:.75;font-size:11px;margin-top:6px}";
    document.head.appendChild(s);
  }
  function paintBtn() {
    let b = $("tTest");
    if (!S.tester) { if (b) b.remove(); close(); return; }
    if (!b) {
      const sb = $("statusbar"); if (!sb) return;
      b = el("button", { id: "tTest", type: "button", "aria-haspopup": "dialog", onclick: () => (S.open ? close() : open()) });
      const after = $("tCm"); if (after && after.parentNode === sb) after.after(b); else sb.appendChild(b);
    }
    const mine = S.release ? S.release.mine : null;
    b.classList.toggle("ask", mine === null);
    b.textContent = mine === null ? "🧪 " + S.version + "?" : mine ? "🧪 ✓" : "🧪 ✗";
    b.title = mine === null ? "You are a tester: does bitGen Studio " + S.version + " work? Click to say - one tester's ✓ releases it to everyone"
      : "You said " + S.version + (mine ? " works" : " is broken") + " - click to change it or see the other testers";
  }
  function close() { S.open = false; const x = $("tbBox"); if (x) x.remove(); }
  function open() {
    close(); css(); S.open = true;
    const r = S.release || { ok: 0, broken: 0, mine: null, notes: [] };
    const note = el("textarea", { id: "tbNote", placeholder: "What you tried (optional) - for ✗: what broke", maxlength: "600" });
    const go = async (works) => {
      const j = await call("release_verdict", { version: S.version, works, note: note.value.trim() });
      if (!j.ok) { $("tbMsg").textContent = "✗ " + (j.error || "not sent"); return; }
      S.release = j.release; S.verified = j.verified; paintBtn(); open();
      $("tbMsg").textContent = works ? (j.release.verified ? "✓ thanks - " + S.version + " goes to everyone (within ~30 minutes)" : "✓ thanks - kept") : "✗ thanks - " + S.version + " is held back; 🐞 to say what broke";
    };
    const box = el("div", { id: "tbBox", role: "dialog", "aria-label": "Does this version work?" }, [
      el("h4", { text: "🧪 Does bitGen Studio " + S.version + " work?" }),
      el("div", { class: "hint", "data-tally": "1", text: "Testers so far: ✓ " + r.ok + "  ✗ " + r.broken + (r.state ? " · " + r.state : "") + (S.verified ? " · everyone has " + S.verified.version : "")
        + (r.mine === true ? " · you said it works" : r.mine === false ? " · you said it is broken" : "") }),
      note,
      el("div", { class: "row" }, [
        el("button", { type: "button", id: "tbWorks", class: "primary", title: "It works - one tester's ✓ releases it to everyone", text: "✓ Works", onclick: () => go(true) }),
        el("button", { type: "button", id: "tbBroken", class: "ghost", title: "Something broke - nobody else gets it until it is fixed", text: "✗ Broken", onclick: () => go(false) }),
        el("button", { type: "button", class: "ghost", title: "Open the 🐞 bug report (it sends the logs too)", text: "🐞", onclick: () => { if (window.H3BugReport && window.H3BugReport.open) window.H3BugReport.open(); else { const bt = $("s_bug"); if (bt) bt.click(); } } }),
        el("button", { type: "button", class: "ghost", text: "Close", onclick: close })]),
      el("div", { id: "tbMsg", class: "hint", "aria-live": "polite" }),
      ...(r.notes || []).filter((n) => n.note).slice(0, 4).map((n) => el("div", { class: "hint", text: (n.ok ? "✓ @" : "✗ @") + n.handle + ": " + n.note }))]);
    document.body.appendChild(box);
    const b = $("tTest"); if (b) { const q = b.getBoundingClientRect(); box.style.left = Math.max(6, Math.min(window.innerWidth - 320, q.left)) + "px"; box.style.bottom = Math.max(6, window.innerHeight - q.top + 6) + "px"; }
    const k = (e) => { if (e.key === "Escape" && S.open) { close(); document.removeEventListener("keydown", k, true); } }; document.addEventListener("keydown", k, true);
  }
  async function refresh() {
    try {
      const me = await call("me");
      S.tester = !!(me && me.ok && me.tester);
      if (S.tester) {
        if (!S.version) { const i = await fetch("/api/update/info").then((r) => r.json()).catch(() => ({})); S.version = String(i.version || ""); }
        const st = S.version ? await call("release_status", { version: S.version }) : null;
        if (st && st.ok) { S.release = st.release; S.verified = st.verified; }
      }
    } catch (e) { /* offline - nothing shown */ }
    paintBtn();
  }
  window.H3TesterBar = { refresh, open, close, state: () => S };
  const boot = () => { let n = 0; const wait = () => ($("tCm") || n++ > 50 ? refresh() : setTimeout(wait, 200)); wait(); setInterval(refresh, 10 * 60000); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
