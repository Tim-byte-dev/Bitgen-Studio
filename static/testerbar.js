/* bitGen Studio — static/testerbar.js (3.185.0): 🧪 DOES THIS VERSION WORK? - a tester's verdict, from the status bar.
 * Tim (verbatim): "update only versions verified working by a registered tester" + "i think 1 tester is ok to release".
 *   For a bitGen Community tester only (💬 Community ▸ ⋯ ▸ 🧪 Testing): a 🧪 button after 💬 Community. Lit ("🧪 3.185.0?")
 *   until you said whether this version works; a click opens a small box: ✓ Works / ✗ Broken, a note, the testers' tally.
 *   One tester's ✓ (and no ✗) releases the version to everyone - the repo's stable branch moves onto it within ~30 minutes.
 *   ✗ Broken holds it back for everyone; the 🐞 button there opens the bug report (with the logs) to say what broke.
 *   3.191.0 (Tim: "in the tester callout add a list of items you add in each release and user clicks x or tick to say if it
 *   works if it doesn't work the flyout an input to describe the problem. if problems are checked record in a log file as
 *   working. i will upload the log file after tests are done. if user doesn't check or x then that item remains open"):
 *   the box lists what each release added (misc/test-items.json, lib/testerChecks.js) - ✓ = works, ✗ = a flyout asks what is
 *   wrong (Save ✗ needs words), ↺ = open again; unanswered items stay open (the 🧪 button counts them). Every answer goes into
 *   logs/tester-log.txt - 📄 Log file opens it (a summary on top), ⤓ downloads it to upload.
 *   window.H3TesterBar {refresh, open, close, state, mark}
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const S = { tester: false, version: "", release: null, verified: null, open: false, checks: null, onlyOpen: false };
  const getChecks = () => fetch("/api/tester/items" + (S.version ? "?version=" + encodeURIComponent(S.version) : "")).then((r) => r.json()).catch(() => null);
  async function mark(it, state, note) {
    const r = await fetch("/api/tester/mark", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: it.version, id: it.id, state, note: note || "" }) })
      .then((x) => x.json()).catch(() => ({ error: "bitGen Studio did not answer" }));
    if (r.error) return r;
    S.checks = await getChecks(); paintBtn();
    return r;
  }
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
      + "#tbBox h4{margin:0 0 6px;font-size:13px}#tbBox textarea{width:100%;box-sizing:border-box;min-height:52px;margin:6px 0}#tbBox .row{display:flex;gap:6px;flex-wrap:wrap}#tbBox .hint{opacity:.75;font-size:11px;margin-top:6px}"
      + "#tbBox{width:400px!important;max-height:78vh;overflow:auto}#tbList{margin:6px 0;border-top:1px solid var(--line,#444)}#tbList h5{margin:8px 0 3px;font-size:12px;opacity:.85}"
      + ".tbIt{display:flex;gap:6px;align-items:flex-start;padding:3px 0;border-bottom:1px dashed rgba(255,255,255,.07)}.tbIt .tx{flex:1;font-size:12px}.tbIt .wh{opacity:.6;font-size:10.5px}"
      + ".tbIt button{padding:1px 7px;min-width:26px}.tbIt.works .tx{opacity:.7}.tbIt.works .st{color:#5fd27a}.tbIt.broken .st{color:#ff7b6b}.tbIt .pr{color:#ff9d8f;font-size:11px}"
      + ".tbFly{margin:2px 0 6px 18px}.tbFly textarea{min-height:44px!important;margin:3px 0!important}";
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
    const nOpen = S.checks && S.checks.open ? S.checks.open : 0;
    b.textContent = (mine === null ? "🧪 " + S.version + "?" : mine ? "🧪 ✓" : "🧪 ✗") + (nOpen ? " · " + nOpen + " open" : "");
    b.classList.toggle("ask", mine === null || nOpen > 0);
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
      // 3.605.0: a version goes to everybody checked AND signed; on the computer with the key the ✓ goes straight on to the signature
      const sg = window.H3Secure ? await H3Secure.signInfo() : {};
      if (works && j.release.verified && sg.on) { let w = ""; const done = sg.has && await H3Secure.sign(S.version, call, (t) => { w = t; }); $("tbMsg").textContent = done ? "✓ thanks - checked and signed, " + S.version + " goes to everyone (within ~30 minutes)" : "✓ thanks - checked. " + (w || "It goes to everyone once it is signed" + (sg.has ? ": 💬 Community ▸ 🧪 ▸ Release now" : "")); return; }
      $("tbMsg").textContent = works ? (j.release.verified ? "✓ thanks - " + S.version + " goes to everyone (within ~30 minutes)" : "✓ thanks - kept") : "✗ thanks - " + S.version + " is held back; 🐞 to say what broke";
    };
    const box = el("div", { id: "tbBox", role: "dialog", "aria-label": "Does this version work?" }, [
      el("h4", { text: "🧪 Does bitGen Studio " + S.version + " work?" }),
      checklist(),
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
    const b = $("tTest"); if (b) { const q = b.getBoundingClientRect(); box.style.left = Math.max(6, Math.min(window.innerWidth - 410, q.left)) + "px"; box.style.bottom = Math.max(6, window.innerHeight - q.top + 6) + "px"; }
    const k = (e) => { if (e.key === "Escape" && S.open) { close(); document.removeEventListener("keydown", k, true); } }; document.addEventListener("keydown", k, true);
  }
  /** what each release added - a row per item: ✓ / ✗ (a flyout asks what is wrong) / ↺; open ones stay open */
  function checklist() {
    const C = S.checks;
    const wrap = el("div", { id: "tbList" });
    if (!C || !C.items || !C.items.length) { wrap.append(el("div", { class: "hint", text: "No checklist for this version." })); return wrap; }
    const head = el("div", { class: "row", style: "align-items:center;margin-top:6px" }, [
      el("b", { style: "flex:1;font-size:12px", text: "What's new to try: " + C.open + " open · ✓ " + C.works + " · ✗ " + C.broken }),
      el("label", { class: "hint", style: "margin:0" }, [el("input", { type: "checkbox", id: "tbOnlyOpen", onchange: (e) => { S.onlyOpen = e.target.checked; open(); } }), " open only"])]);
    wrap.append(head);
    if (S.onlyOpen) wrap.querySelector("#tbOnlyOpen").checked = true;
    let ver = "";
    for (const it of C.items) {
      if (S.onlyOpen && it.state !== "open") continue;
      if (it.version !== ver) { ver = it.version; wrap.append(el("h5", { text: ver + (ver === S.version ? " (this version)" : "") })); }
      const row = el("div", { class: "tbIt " + it.state, "data-item": it.version + "#" + it.id });
      const fly = el("div", { class: "tbFly", hidden: "" });
      const tx = el("div", { class: "tx" }, [it.text, it.where ? el("div", { class: "wh", text: "↳ " + it.where }) : null,
        it.state === "broken" && it.note ? el("div", { class: "pr", text: "✗ " + it.note }) : null]);
      const st = el("span", { class: "st", text: it.state === "works" ? "✓" : it.state === "broken" ? "✗" : "·", title: it.state });
      const say = (t) => { const m = $("tbMsg"); if (m) m.textContent = t; };
      const yes = el("button", { type: "button", class: it.state === "works" ? "primary" : "ghost", "data-works": "1", title: "It works", text: "✓",
        onclick: async () => { const r = await mark(it, "works"); if (r.error) say("✗ " + r.error); else { open(); say("✓ logged as working: " + it.id); } } });
      const no = el("button", { type: "button", class: it.state === "broken" ? "primary" : "ghost", "data-broken": "1", title: "It does not work - say what is wrong", text: "✗",
        onclick: () => {
          if (!fly.hidden) { fly.hidden = true; return; }
          fly.innerHTML = "";
          const ta = el("textarea", { placeholder: "What is wrong? What you did, what happened, what you expected", maxlength: "800" });
          ta.value = it.note || "";
          fly.append(ta, el("div", { class: "row" }, [
            el("button", { type: "button", class: "primary", "data-save": "1", text: "Save ✗", onclick: async () => {
              const r = await mark(it, "broken", ta.value);
              if (r.error) { say("✗ " + r.error); ta.focus(); } else { open(); say("✗ logged as broken: " + it.id); } } }),
            el("button", { type: "button", class: "ghost", text: "Cancel", onclick: () => { fly.hidden = true; } })]));
          fly.hidden = false; ta.focus();
        } });
      const back = it.state !== "open" ? el("button", { type: "button", class: "ghost", "data-reopen": "1", title: "Open again (not answered)", text: "↺",
        onclick: async () => { const r = await mark(it, "open"); if (r.error) say("✗ " + r.error); else open(); } }) : null;
      row.append(...[st, tx, yes, no, back].filter(Boolean));
      wrap.append(row, fly);
    }
    wrap.append(el("div", { class: "row", style: "margin-top:6px" }, [
      el("a", { class: "ghost", id: "tbLog", href: "/api/tester/log", target: "_blank", rel: "noopener", title: "The log of your answers (a summary on top) - " + (C.log || ""), text: "📄 Log file" }),
      el("a", { class: "ghost", id: "tbLogDl", href: "/api/tester/log?download=1", download: "tester-log.txt", title: "Download it to upload", text: "⤓ Download" }),
      el("span", { class: "hint", style: "margin:0", text: C.log ? "saved in " + C.log : "" })]));
    return wrap;
  }
  async function refresh() {
    try {
      const me = await call("me");
      S.tester = !!(me && me.ok && me.tester);
      if (S.tester) {
        if (!S.version) { const i = await fetch("/api/update/info").then((r) => r.json()).catch(() => ({})); S.version = String(i.version || ""); }
        const st = S.version ? await call("release_status", { version: S.version }) : null;
        if (st && st.ok) { S.release = st.release; S.verified = st.verified; }
        S.checks = await getChecks();
      }
    } catch (e) { /* offline - nothing shown */ }
    paintBtn();
  }
  window.H3TesterBar = { refresh, open, close, state: () => S, mark };
  const boot = () => { let n = 0; const wait = () => ($("tCm") || n++ > 50 ? refresh() : setTimeout(wait, 200)); wait(); setInterval(refresh, 10 * 60000); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
