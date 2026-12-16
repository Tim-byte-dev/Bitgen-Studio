/* bitGen Studio — static/phonelogs.js (3.406.0): 💬 TEXTS + 📞 CALLS in the 📱 Phone docker (window.H3PhoneLogs).
 * The bitGen app sends them when ⚙ Settings ▸ 💬 Texts + 📞 calls to the PC is ticked there (off until then - mobile/www/lib/logsync.js);
 * they are kept on this PC only (lib/phoneLogs.js, routes/phoneLogs.js). Tabs over the docker: 📍 Where (the map - as before) · 💬 Texts
 * · 📞 Calls.
 *   💬 TEXTS   your conversations, newest first (unread counts); click one = its messages, yours on the right; 🔎 a name, number or words
 *   📞 CALLS   every call (in / out / missed …, how long), All / Missed / In / Out; 🔎 a name or number
 *   🗑         forget them all here (asks first) - the phone keeps its own; it sends them again next time if the switch is still on
 *   Only Sam is ever told about them, and only when you ask her ("any texts from Lili?", "who called this morning?").
 * Pure (Node: scripts/test-phonelogs406.js): ago, callLine, durText. */
(function (root) {
  "use strict";
  function durText(s) { var n = Math.round(+s || 0); return n < 60 ? n + " s" : Math.floor(n / 60) + " min" + (n % 60 ? " " + (n % 60) + " s" : ""); }
  function ago(at, now) {
    var d = new Date(+at), n = new Date(now || Date.now()), p = function (x) { return (x < 10 ? "0" : "") + x; }, t = p(d.getHours()) + ":" + p(d.getMinutes());
    if (d.toDateString() === n.toDateString()) return t;
    var y = new Date(n); y.setDate(n.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "yesterday " + t;
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + t;
  }
  var ICON = { in: "↙", out: "↗", missed: "✗", rejected: "⊘", blocked: "⛔", voicemail: "📼" };
  function callLine(c, now) { return (ICON[c.kind] || "·") + " " + (c.name || c.num || "unknown") + " · " + ago(c.at, now) + (c.dur ? " · " + durText(c.dur) : c.kind === "missed" ? " · missed" : ""); }
  var pure = { durText: durText, ago: ago, callLine: callLine };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  var doc = root.document, $ = function (id) { return doc.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var S = { tab: "where", q: "", kind: "", open: "", data: null };
  var api = function (u, method) { return root.fetch(u, method ? { method: method } : {}).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; }); }); };
  var CSS = ".phtabs{display:flex;gap:4px;margin-bottom:6px}.phtabs button{flex:none}.phtabs button.on{box-shadow:inset 0 -2px 0 var(--tiger,#f59e2c)}"
    + "#phLogs{display:flex;flex-direction:column;gap:6px;min-height:0;flex:1;overflow:hidden}#phLogs .plbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}"
    + "#phLogs .pllist{overflow:auto;flex:1;min-height:120px;display:flex;flex-direction:column;gap:2px}"
    + "#phLogs .plrow{display:flex;gap:8px;align-items:baseline;padding:5px 6px;border-radius:6px;cursor:pointer;border:1px solid transparent}#phLogs .plrow:hover{border-color:var(--line,#3a342a)}"
    + "#phLogs .plrow b{white-space:nowrap}#phLogs .plrow .pv{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.8}#phLogs .plrow .tm{font-size:11px;opacity:.6;white-space:nowrap}"
    + "#phLogs .un{padding:0 5px;border-radius:8px;background:#e07bb0;color:#fff;font-size:10px}"
    + "#phLogs .plmsg{max-width:80%;padding:5px 8px;border-radius:8px;background:var(--panel-2,#26221b);white-space:pre-wrap;overflow-wrap:anywhere}#phLogs .plmsg.out{align-self:flex-end;background:rgba(245,166,35,.16)}"
    + "#phLogs .plmsg .tm{display:block;font-size:10px;opacity:.6;margin-top:2px}#phLogs .plcall.missed b{color:#e66}#phLogs .plnote{font-size:12px;opacity:.75}";

  function dock() { return $("phDock"); }
  function setTab(t) {
    S.tab = t; var d = dock(); if (!d) return;
    [].forEach.call(d.children, function (c) { if (c.classList.contains("phtabs")) return; if (c.id === "phLogs") { c.hidden = t === "where"; return; }
      if (t === "where") { if (c.dataset.plHid) { c.style.display = c.dataset.plDisp || ""; delete c.dataset.plHid; } } else if (!c.dataset.plHid) { c.dataset.plDisp = c.style.display; c.dataset.plHid = "1"; c.style.display = "none"; } });
    [].forEach.call(d.querySelectorAll(".phtabs [data-pltab]"), function (b) { b.classList.toggle("on", b.dataset.pltab === t); b.setAttribute("aria-selected", b.dataset.pltab === t ? "true" : "false"); });
    if (t === "where") { if (root.H3PhoneDock && root.H3PhoneDock.refresh) try { root.H3PhoneDock.refresh(); } catch (e) { /* fine */ } return; }
    S.open = ""; load();
  }
  function note(t) { var n = $("plNote"); if (n) n.textContent = t || ""; }
  function load() {
    return api("/api/phone/logs?q=" + encodeURIComponent(S.q)).then(function (j) { S.data = j; paint(); }, function (e) { note("✗ " + e.message); });
  }
  function head(kindBar) {
    var st = (S.data && S.data.state) || {};
    return '<div class="plbar"><input type="search" id="plQ" placeholder="🔎 a name, number' + (S.tab === "texts" ? " or words" : "") + '" value="' + esc(S.q) + '" style="flex:1;min-width:140px">'
      + (kindBar ? '<select id="plKind" title="Which calls"><option value="">All</option><option value="missed">✗ Missed</option><option value="in">↙ In</option><option value="out">↗ Out</option><option value="rejected">⊘ Rejected</option></select>' : "")
      + '<button type="button" class="ghost" id="plForget" title="Forget all the texts and calls on this PC (the phone keeps its own; it sends them again next time if its switch is on)">🗑</button></div>'
      + '<div class="plnote" id="plNote">' + (st.synced ? "From the bitGen app · " + (st.sms || 0) + " texts, " + (st.calls || 0) + " calls · last sent " + esc(ago(st.synced)) : "Nothing yet. In the bitGen app on your phone: ⚙ Settings ▸ 💬 Texts + 📞 calls to the PC (then build the new APK if the switch is not there).") + "</div>";
  }
  function paint() {
    var box = $("phLogs"); if (!box || S.tab === "where") return;
    var j = S.data || { threads: [], calls: [] }, q = $("plQ") && doc.activeElement === $("plQ");
    if (S.tab === "texts" && S.open) {
      box.innerHTML = head(false) + '<div class="plbar"><button type="button" class="ghost" id="plBack">‹ Back</button><b id="plWho"></b></div><div class="pllist" id="plList">reading…</div>';
      api("/api/phone/logs/thread?key=" + encodeURIComponent(S.open)).then(function (t) {
        var L = $("plList"); if (!L) return; var M = t.messages || [], last = M[M.length - 1] || {};
        $("plWho").textContent = (M.find(function (m) { return m.name; }) || {}).name || last.addr || "";
        L.innerHTML = M.map(function (m) { return '<div class="plmsg ' + (m.box === "out" ? "out" : "in") + '">' + esc(m.body) + '<span class="tm">' + esc(ago(m.at)) + "</span></div>"; }).join("") || "(none)";
        L.scrollTop = L.scrollHeight;
      }, function (e) { note("✗ " + e.message); });
      return;
    }
    if (S.tab === "texts") {
      box.innerHTML = head(false) + '<div class="pllist" id="plList" role="list">' + (j.threads || []).map(function (t) {
        return '<div class="plrow" role="listitem" tabindex="0" data-plkey="' + esc(t.key) + '"><b>' + esc(t.name || t.addr) + "</b>" + (t.unread ? '<span class="un">' + t.unread + "</span>" : "")
          + '<span class="pv">' + (t.last.box === "out" ? "you: " : "") + esc(t.last.body) + '</span><span class="tm">' + esc(ago(t.last.at)) + "</span></div>"; }).join("") + "</div>";
    } else {
      var calls = (j.calls || []).filter(function (c) { return !S.kind || c.kind === S.kind; });
      box.innerHTML = head(true) + '<div class="pllist" id="plList" role="list">' + calls.map(function (c) {
        return '<div class="plrow plcall ' + esc(c.kind) + '" role="listitem"><b>' + esc((ICON[c.kind] || "·") + " " + (c.name || c.num || "unknown")) + '</b><span class="pv">' + esc(c.name ? c.num : "") + '</span><span class="tm">' + esc(ago(c.at) + (c.dur ? " · " + durText(c.dur) : "")) + "</span></div>"; }).join("") + "</div>";
      if ($("plKind")) $("plKind").value = S.kind;
    }
    if (q && $("plQ")) { var e = $("plQ"); e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
  }
  var qT = null;
  function wire(box) {
    box.addEventListener("click", function (e) {
      var r = e.target.closest("[data-plkey]"); if (r) { S.open = r.dataset.plkey; paint(); return; }
      if (e.target.id === "plBack") { S.open = ""; paint(); return; }
      if (e.target.id === "plForget") {
        var ask = typeof root.appConfirm === "function" ? root.appConfirm("Forget all the texts and calls kept on this PC? The phone keeps its own - it sends them again next time if its switch is still on.", "📱 Phone") : Promise.resolve(false);
        Promise.resolve(ask).then(function (ok) { if (!ok) return; return api("/api/phone/logs", "DELETE").then(function () { S.open = ""; return load(); }).then(function () { note("🗑 forgotten on this PC"); }); }).catch(function (x) { note("✗ " + x.message); });
      }
    });
    box.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.dataset && e.target.dataset.plkey) { S.open = e.target.dataset.plkey; paint(); } });
    box.addEventListener("input", function (e) { if (e.target.id !== "plQ") return; S.q = e.target.value; clearTimeout(qT); qT = setTimeout(function () { S.open = ""; load(); }, 300); });
    box.addEventListener("change", function (e) { if (e.target.id === "plKind") { S.kind = e.target.value; paint(); } });
  }
  function start(tries) {
    var d = dock(); if (!d) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 250); return; }
    if (d.querySelector(".phtabs")) return;
    if (!$("plCss")) { var st = doc.createElement("style"); st.id = "plCss"; st.textContent = CSS; doc.head.appendChild(st); }
    var tabs = doc.createElement("div"); tabs.className = "phtabs"; tabs.setAttribute("role", "tablist");
    tabs.innerHTML = '<button type="button" class="ghost on" data-pltab="where" role="tab" aria-selected="true" title="Where your phones are - the map">📍 Where</button>'
      + '<button type="button" class="ghost" data-pltab="texts" role="tab" aria-selected="false" title="Your phone\'s texts (sent by the bitGen app when you tick it there)">💬 Texts</button>'
      + '<button type="button" class="ghost" data-pltab="calls" role="tab" aria-selected="false" title="Your phone\'s call log">📞 Calls</button>';
    tabs.addEventListener("click", function (e) { var b = e.target.closest("[data-pltab]"); if (b) setTab(b.dataset.pltab); });
    var box = doc.createElement("div"); box.id = "phLogs"; box.hidden = true;
    d.insertBefore(tabs, d.firstChild); d.appendChild(box); wire(box);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { start(0); }); else start(0);
  root.H3PhoneLogs = Object.assign({ tab: setTab, load: load, state: function () { return S; } }, pure);
})(typeof window !== "undefined" ? window : globalThis);
