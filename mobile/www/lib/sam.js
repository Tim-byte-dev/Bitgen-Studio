/* bitGen app — www/lib/sam.js (bitGen Studio 3.389.0): 🗂 SAM ON THE PHONE - talk with her, your 📅 calendar and your ✉ mail (window.BGSam).
 * Tim (15 Dec, verbatim): "can i talk to sam using my phone, can you make the phone app version for email and calendar please. can i add a
 * voice to sam?"
 * Everything is the PC's (the paired key; on the Wi-Fi, through Cloudflare or the relay - app.js api()):
 *   💬 Sam       GET /api/assistant (her name; none -> 🗂 Make Sam: POST /api/assistant/ensure), GET /api/quick/history?ctx=char:<name>
 *                (ONE conversation with the PC's ✨ quick prompt), type or 🎙 (app.js record + POST /api/app/voice dictate) -> POST
 *                /api/quick/talk {name, text} -> her answer + her cards: 📅 ✓ Agree / ✗ Not now (POST /api/assistant/decide - the PC adds
 *                the event and she says so in her words), ✉ ✍ Draft the reply (POST /api/mail/<acc>/ai/reply) -> 💾 Drafts / 📤 Send
 *                (asked first). 🔊 her voice: POST /api/characters/speak -> /passets/sound/<file> played here; no voice on the PC (or
 *                OmniVoice not installed) -> the phone's own voice reads it. 🔊 ▸ Her voice: describe it (POST
 *                /api/characters/voice/<name>/design).
 *   📅 Calendar  the next 14 days, every calendar (GET /api/calendar/events), by day; ＋ New: what + when in words (POST
 *                /api/calendar/parse -> POST /api/calendar/event into My calendar); a tap opens one: ✕ Delete (asked).
 *   ✉ Mail       your ✉ accounts (GET /api/mail/accounts), the inbox (↻ POST /api/mail/<id>/sync, GET …/list), a tap reads one (GET
 *                …/message; marked read), ✍ Draft a reply (AI) / ✏ Write one -> 💾 Save to Drafts / 📤 Send (asked: "Send to …?") ,
 *                🗂 Ask Sam about it.
 * 3.395.0: 🗺 routes - 📍 the phone's position goes with each question (on unless turned off; never kept), 🗺 buttons open Google Maps.
 * 3.393.0: 🌐 she can look things up on the web (the PC's guarded search) - her sources under her answer, a tap opens one.
 * Pure (Node: scripts/test-app389.js): pad, ymd, dayLabel, timeOf, groupDays(events, now), fromOf, mailWhen, replySubject, bareAddr.
 */
(function (root) {
  "use strict";
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function dateOf(s) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(s || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) : null; }
  /** "Today · Tue 15 Dec" / "Tomorrow · Wed 16 Dec" / "Fri 18 Dec" */
  function dayLabel(day, now) {
    var d = dateOf(day), n = now || new Date(); if (!d) return String(day || "");
    var k = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
    var s = DAYS[d.getDay()] + " " + d.getDate() + " " + MONS[d.getMonth()];
    return k === 0 ? "Today · " + s : k === 1 ? "Tomorrow · " + s : s;
  }
  /** "10:00 am" / "all day" */
  function timeOf(start, allDay) {
    if (allDay || !/T\d{2}:\d{2}/.test(String(start || ""))) return "all day";
    var d = dateOf(start), h = d.getHours();
    return (h % 12 || 12) + ":" + pad(d.getMinutes()) + " " + (h < 12 ? "am" : "pm");
  }
  /** the events (lib/calendarStore range: {title, start, end, allDay, location, status, calName, cal, uid, repeat}) by day, in time order */
  function groupDays(events, now) {
    var by = {}, keys = [];
    (events || []).forEach(function (e) {
      var k = String(e.start || "").slice(0, 10); if (!dateOf(k)) return;
      if (!by[k]) { by[k] = []; keys.push(k); }
      by[k].push({ time: timeOf(e.start, e.allDay), title: e.title || "(no title)", where: e.location || "", cal: e.calName || "", calId: e.cal || "personal", uid: e.uid || "", tentative: e.status === "tentative", repeat: !!e.repeat, start: e.start, allDay: !!e.allDay });
    });
    keys.sort();
    return keys.map(function (k) {
      var L = by[k].sort(function (a, b) { return (a.allDay ? 0 : 1) - (b.allDay ? 0 : 1) || String(a.start).localeCompare(String(b.start)); });
      return { day: k, label: dayLabel(k, now), items: L };
    });
  }
  /** a sender as people read it: "Ann Doe" / "ann@uni.edu.au" */
  function fromOf(f) {
    if (!f) return "";
    if (typeof f === "string") { var m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>/.exec(f); return m ? (m[1].trim() || m[2]) : f.trim(); }
    if (Array.isArray(f)) return f.map(fromOf).join(", ");
    return f.name || f.address || "";
  }
  /** the address alone, for To: (a comma in a name never splits it) */
  function bareAddr(f) {
    if (!f) return "";
    if (typeof f === "string") { var m = /<([^>]+)>/.exec(f); return (m ? m[1] : f).trim(); }
    if (Array.isArray(f)) return bareAddr(f[0]);
    return f.address || "";
  }
  /** "9:41 am" today, "Mon 14 Dec" this year, "14 Dec 2025" before */
  function mailWhen(iso, now) {
    var d = new Date(iso), n = now || new Date(); if (isNaN(d)) return "";
    if (d.toDateString() === n.toDateString()) return timeOf(ymd(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()));
    return d.getFullYear() === n.getFullYear() ? DAYS[d.getDay()] + " " + d.getDate() + " " + MONS[d.getMonth()] : d.getDate() + " " + MONS[d.getMonth()] + " " + d.getFullYear();
  }
  /** 3.400.0: a Google Maps link -> {to, mode} for 📍 Follow (null without a destination) */
  function routeOf(u) {
    var m = /[?&]destination=([^&#]*)/.exec(String(u || "")), t = /[?&]travelmode=([a-z]+)/.exec(String(u || ""));
    var to = m ? decodeURIComponent(m[1].replace(/\+/g, " ")).trim() : ""; return to ? { to: to, mode: t ? t[1] : "driving" } : null;
  }
  function replySubject(s) { s = String(s || "").trim(); return /^re:/i.test(s) ? s : "Re: " + s; }
  /** 3.408.0 (Tim: "if sam gives me a phone number to call and i am in the phone app can i click the number to make the call using the normal
   *  phone?"): a reply cut into its words and its PHONE NUMBERS -> [{t} | {t, num}] (num = digits and a leading +, for tel:). A number is
   *  8 - 15 digits written the way people write them (+61 2 6123 4567, (02) 6123 4567, 0412 345 678, 1300 123 456), a 13 xx xx line
   *  or 000; never a date (2026-12-20), a time, a price ($500) or a percentage. Pure. */
  function telParts(text) {
    var s = String(text == null ? "" : text), out = [], at = 0, re = /\+?\(?\d[\d ()\-\u00a0]{1,22}\d|\b000\b/g, m;
    while ((m = re.exec(s))) {
      var raw = m[0].replace(/[\s\-(]+$/, ""), i = m.index, digits = raw.replace(/[^\d]/g, ""), before = s.slice(Math.max(0, i - 1), i), after = s.charAt(i + raw.length);
      var ok = (digits.length >= 8 && digits.length <= 15) || /^13\d{4}$/.test(digits) || raw === "000";
      var after2 = s.charAt(i + raw.length + 1), before2 = s.charAt(i - 2);
      if (ok && (/[$€£¥#\d]/.test(before) || (/[.:\/]/.test(before) && /\d/.test(before2)) || /[%\d]/.test(after) || (/[.:\/]/.test(after) && /\d/.test(after2))
        || /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw) || /^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(raw))) ok = false;   // a decimal, a time, a date, a price
      if (ok && /\b(?:ABN|ACN|ARBN|TFN|BSB|acc(?:oun)?t|card|ref(?:erence)?|order|invoice|booking|confirmation|no\.?|number)\s*[:#]?\s*$/i.test(s.slice(Math.max(0, i - 16), i)) && !/\b(?:phone|call|ring|mobile|tel|contact)\b/i.test(s.slice(Math.max(0, i - 30), i))) ok = false;   // an ABN, an account or a booking number
      if (ok && !/^\+/.test(raw) && /^\d{4}(\s*-\s*|\s+)\d{4}$/.test(raw) && /^(19|20)\d\d/.test(digits)) ok = false;   // "2025 - 2026" years
      if (!ok) continue;
      if (i > at) out.push({ t: s.slice(at, i) });
      out.push({ t: raw, num: (raw.charAt(0) === "+" ? "+" : "") + digits });
      at = i + raw.length; re.lastIndex = at;
    }
    if (at < s.length) out.push({ t: s.slice(at) });
    return out;
  }
  var pure = { telParts: telParts, routeOf: routeOf, pad: pad, ymd: ymd, dayLabel: dayLabel, timeOf: timeOf, groupDays: groupDays, fromOf: fromOf, bareAddr: bareAddr, mailWhen: mailWhen, replySubject: replySubject };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  /* ======================================================================== the page */
  var X = null, $ = function (id) { return document.getElementById(id); };
  var st = { part: "chat", name: "", speaks: "", msgs: [], voice: true, busy: false, acc: "", mail: [], open: null, toldVoice: false, audio: null };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function note(t, cls) { var m = $("samMsg"); if (m) { m.textContent = t || ""; m.className = "msg " + (cls || ""); } }
  function lsGet(k, d) { try { var v = localStorage.getItem("bg.sam." + k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem("bg.sam." + k, v); } catch (e) { /* fine */ } }

  function part(p) {
    st.part = p; lsSet("part", p);
    ["chat", "cal", "mail", "shop"].forEach(function (n) { $("sam-" + n).hidden = n !== p; });   // 3.391.0: 🧺 (lib/shop.js)
    [].forEach.call(document.querySelectorAll("#samSeg button"), function (b) { b.classList.toggle("on", b.dataset.p === p); });
    note("");
    if (p === "chat") loadChat(); else if (p === "cal") loadCal(); else if (p === "shop") { if (root.BGShop) root.BGShop.open(); } else loadMail();
  }
  function open() { if (!X) return; part(st.part || "chat"); }

  /* ---------------------------------------------------------------- 💬 her */
  function who() {
    if (st.name) return Promise.resolve(st.name);
    return X.api("/api/assistant").then(function (j) { st.name = (j && j.name) || ""; st.speaks = (j && j.speaksAs) || st.name; paintWho(); return st.name; });
  }
  function paintWho() {
    $("samMake").hidden = !!st.name; $("samBar").hidden = !st.name;
    $("samWho").textContent = st.name ? "🗂 " + (st.speaks || st.name) : "";
    $("samText").placeholder = st.name ? "Message " + (st.speaks || st.name) + "…" : "";
    $("samTab").textContent = st.speaks || "Sam";
  }
  function loadChat() {
    return who().then(function (n) {
      if (!n) { $("samLog").innerHTML = ""; note("No assistant on your PC yet - 🗂 Make Sam."); return; }
      return X.api("/api/quick/history?ctx=" + encodeURIComponent("char:" + n)).then(function (j) { st.msgs = (j.messages || []).slice(-60).map(function (m) { if (m.mail && !m.replies) m.replies = m.mail; return m; }); paint(); });   // 3.527.0: the cards kept with her words
    }).catch(function (e) { note(e.message, "bad"); });
  }
  function bubble(m) {
    var d = el("div", "t " + (m.role === "user" ? "you" : "pc"));
    if (m.role !== "user") d.appendChild(el("div", "who", "🗂 " + (st.speaks || st.name)));
    d.appendChild(wordsEl(m.text || ""));   // 3.408.0: 📞 her phone numbers tappable
    if (m.typing) { d.classList.add("typing"); d.querySelector(".words").innerHTML = esc((st.speaks || st.name) + " is typing") + '<span class="dots"><i></i><i></i><i></i></span>'; }
    (m.cards || []).forEach(function (s) { d.appendChild(eventCard(s)); });
    (m.changes || []).forEach(function (c) { d.appendChild(changeCard(c)); });               // 3.527.0: an event already there moved / taken out
    (m.replies || []).forEach(function (r) { d.appendChild(mailCard(r)); });
    if ((m.sources || []).length) d.appendChild(sourcesEl(m.sources));                    // 3.393.0: 🌐 where her answer came from
    if ((m.maps || []).length) d.appendChild(mapsEl(m.maps));                             // 3.395.0: 🗺 the route in Google Maps
    if (m.report && /^[^\/\\]+\.pdf$/i.test(String(m.report.file || ""))) d.appendChild(reportEl(m.report));   // 3.399.0: 📄 her report
    return d;
  }
  function paint() {
    var L = $("samLog"); L.innerHTML = "";
    st.msgs.forEach(function (m) { L.appendChild(bubble(m)); });
    var last = L.lastChild; if (last && last.scrollIntoView) last.scrollIntoView({ block: "end" });
  }
  function send(text) {
    var t = String(text || "").trim(); if (!t || st.busy || !st.name) return;
    st.busy = true; $("samText").value = ""; X.hush(); stopAudio();
    st.msgs.push({ role: "user", text: t }); var me = { role: "assistant", typing: true, text: "" }; st.msgs.push(me); paint();
    where().then(function (loc) { return X.api("/api/quick/talk", { method: "POST", json: loc ? { name: st.name, text: t, loc: loc } : { name: st.name, text: t }, timeout: 300000 }); }).then(function (j) {
      me.typing = false;
      if (!j || j.ok === false) { me.text = "⚠ " + ((j && j.error) || "no answer"); paint(); return; }
      me.text = j.reply || ""; me.cards = j.suggestions || []; me.changes = j.changes || []; me.replies = j.replies || []; me.sources = j.sources || []; me.maps = j.maps || []; me.report = j.report || null; paint();
      speakHer(me.text);
    }, function (e) { me.typing = false; me.text = "⚠ " + e.message; paint(); }).then(function () { st.busy = false; });
  }
  /* 3.408.0: 📞 her words with each phone number a link - a tap opens the phone's own dialer with it (PhoneLog.dial - Intent.ACTION_DIAL;
   * an app built before 3.408.0: a plain tel: link). Nothing is called until you press call in the phone app. */
  function wordsEl(text) {
    var w = el("div", "words");
    telParts(text).forEach(function (p) {
      if (!p.num) { w.appendChild(document.createTextNode(p.t)); return; }
      var a = el("a", "tel", p.t); a.href = "tel:" + p.num; a.title = "Call " + p.t + " - opens your phone app with the number";
      a.onclick = function (e) { e.preventDefault(); dial(p.num); };
      w.appendChild(a);
    });
    return w;
  }
  function dial(num) {
    var P = root.Capacitor && root.Capacitor.Plugins, L = P && P.PhoneLog;
    var plain = function () { try { root.location.href = "tel:" + num; } catch (e) { /* no dialer */ } };
    if (L && typeof L.dial === "function") { L.dial({ number: num }).catch(plain); return; }
    plain();
  }
  /* 3.393.0: 🌐 her sources - a tap opens the page in the phone's browser */
  function sourcesEl(list) {
    var w = el("div", "samsrc", "🌐 ");
    list.forEach(function (x, i) { if (!/^https?:\/\//i.test(String(x.url || ""))) return; var a = el("button", "src", "[" + x.n + "] " + String(x.title || x.url).slice(0, 60)); a.type = "button"; a.onclick = function () { window.open(x.url, "_blank"); }; if (i) w.appendChild(document.createTextNode(" · ")); w.appendChild(a); });
    return w;
  }
  /* 3.399.0: 📄 her report (a PDF on the PC, its project's pdf folder) - a tap brings it to the phone and opens it (X.openPdf) */
  function reportEl(rep) {
    var w = el("div", "sammaps"), b = el("button", "btn small", "📄 Open the report" + (rep.label ? " - " + rep.label : "")); b.type = "button";
    b.onclick = function () {
      if (!X.openPdf) { note("Update the app to open reports here (Settings ▸ Update).", "bad"); return; }
      b.disabled = true; var was = b.textContent; b.textContent = "📄 …";
      X.openPdf(rep.file).then(function () { b.textContent = was; }, function (e) { b.textContent = was; note("The report did not open: " + ((e && e.message) || e), "bad"); }).then(function () { b.disabled = false; });
    };
    w.appendChild(b); return w;
  }
  /* 3.395.0: 🗺 a route - a tap opens Google Maps (the Maps app) */
  function mapsEl(list) {
    var w = el("div", "sammaps");
    list.forEach(function (x) { if (!/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&/.test(String(x.url || ""))) return; var b = el("button", "btn small", "🗺 " + String(x.label || "the route").slice(0, 50)); b.type = "button"; b.title = x.summary || ""; b.onclick = function () { window.open(x.url, "_blank"); }; w.appendChild(b);
      // 3.400.0: 📍 Follow - the same place, from where the phone is, on the app's own 🗺 Map with its GPS (lib/nav.js)
      var q = routeOf(x.url); if (q && X.follow) { var f = el("button", "btn small", "📍 Follow"); f.type = "button"; f.title = "Follow it on the 🗺 Map from where you are"; f.onclick = function () { X.follow(q.to, q.mode); }; w.appendChild(f); } });
    return w;
  }
  /** 3.395.0: 📍 the phone's position for this one question (null when off, refused or slow) - never kept by the PC */
  function where() {
    if (!st.loc || !navigator.geolocation) return Promise.resolve(null);
    return new Promise(function (ok) {
      var done = false, fin = function (v) { if (!done) { done = true; ok(v); } };
      setTimeout(function () { fin(null); }, 9000);
      navigator.geolocation.getCurrentPosition(function (p) { fin({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); },
        function (e) { if (!st.toldLoc) { st.toldLoc = true; note("📍 No position from the phone (" + (e && e.code === 1 ? "location is not allowed for bitGen - Android ▸ Settings ▸ Apps ▸ bitGen ▸ Permissions" : "it did not answer") + ") - Sam uses your home address."); } fin(null); },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 120000 });
    });
  }
  /* 🔊 her voice from the PC, else the phone's */
  function stopAudio() { if (st.audio) { try { st.audio.pause(); } catch (e) { /* fine */ } st.audio = null; } }
  function speakHer(text) {
    if (!st.voice || !String(text || "").trim()) return;
    note("🔊 " + (st.speaks || st.name) + " is speaking…");
    X.api("/api/characters/speak", { method: "POST", json: { name: st.name, text: text }, timeout: 240000 }).then(function (j) {
      return X.soundUrl(j.name).then(function (u) { stopAudio(); st.audio = new Audio(u); note(""); return st.audio.play(); });
    }).catch(function (e) {
      if (!st.toldVoice) { st.toldVoice = true; note("Her own voice is not ready on your PC (" + e.message + ") - the phone's voice reads it. 🔊 ▸ Her voice to set one."); }
      else note("");
      X.speak(text);
    });
  }
  /* 📅 her event cards */
  function eventCard(s) {
    var c = el("div", "samcard"); c.appendChild(el("div", "ct", "📅 " + (s.title || "")));
    c.appendChild(el("div", "cw", s.error ? "⚠ " + s.error : (s.said || s.when || "") + (!s.allDay && s.remind != null ? " · ⏰ " + (+s.remind ? s.remind + " min before" : "at the start") : "")));
    if (s.done) { c.appendChild(el("div", "cd", s.done)); return c; }
    if (!s.error && s.clash) c.appendChild(el("div", "cw", "⚠ same time as " + s.clash));
    var row = el("div", "row"), ok = el("button", "btn small go", "✓ Agree"), mv = el("button", "btn small", "✎ Another time"), no = el("button", "btn small", "✗ Not now");
    ok.type = no.type = mv.type = "button"; ok.disabled = !!s.error;
    ok.onclick = function () { decide(s, "ok"); }; no.onclick = function () { decide(s, "no"); };
    mv.onclick = function () { another(c, function (words) { return { text: words + (s.minutes && !/ for /i.test(words) ? " for " + s.minutes + " min" : ""), clash: true }; }, function (r) { s.start = r.start; s.end = r.end; s.allDay = r.allDay; s.said = r.said; s.repeat = r.repeat || null; decide(s, "move"); }); };
    row.appendChild(ok); row.appendChild(mv); row.appendChild(no); c.appendChild(row); return c;
  }
  /** 3.527.0: ✎ Another time - in words, said back by the PC (as on the PC's card) */
  function another(c, body, go) {
    if (c.querySelector(".samwhen")) { c.querySelector(".samwhen").focus(); return; }
    var i = el("input", "samwhen"), said = el("div", "cw", ""), b = el("button", "btn small go", "✓ That time"), got = null, t = 0, n = 0;
    i.placeholder = "when, in words: tuesday at 3pm"; i.setAttribute("aria-label", "Another time, in words"); b.type = "button"; b.disabled = true;
    i.oninput = function () {
      clearTimeout(t); got = null; b.disabled = true; var my = ++n, w = i.value.trim(); if (!w) { said.textContent = ""; return; }
      t = setTimeout(function () { X.api("/api/calendar/parse", { method: "POST", json: body(w) }).then(function (r) { if (my !== n) return; if (!r.ok) { said.textContent = "⚠ " + (r.error || "?"); return; } got = r; b.disabled = false; said.textContent = "→ " + r.said + (r.clash ? " ⚠ same time as " + r.clash : ""); }, function (e) { said.textContent = "⚠ " + e.message; }); }, 350);
    };
    b.onclick = function () { if (got) go(got); };
    c.appendChild(i); c.appendChild(said); c.appendChild(b); i.focus();
  }
  /** 3.527.0: 📅 an event that is in the calendar already - moved or taken out */
  function changeCard(s) {
    var c = el("div", "samcard"), cancel = s.act === "cancel"; c.appendChild(el("div", "ct", "📅 " + (cancel ? "Take out: " : "Move: ") + (s.title || "")));
    c.appendChild(el("div", "cw", cancel ? s.was : s.was + " → " + (s.error ? "⚠ " + s.error : s.said)));
    if (s.repeat && !s.done) c.appendChild(el("div", "cw", "(only this time - the others stay)"));
    if (s.done) { c.appendChild(el("div", "cd", s.done)); return c; }
    if (!s.error && s.clash) c.appendChild(el("div", "cw", "⚠ same time as " + s.clash));
    var row = el("div", "row"), ok = el("button", "btn small go", cancel ? "✓ Take it out" : "✓ Move it"), mv = el("button", "btn small", "✎ Another time"), no = el("button", "btn small", "✗ Leave it");
    ok.type = no.type = mv.type = "button"; ok.disabled = !cancel && !!s.error;
    ok.onclick = function () { decide(s, cancel ? "cancel" : "shift"); }; no.onclick = function () { decide(s, "keep"); };
    mv.onclick = function () { another(c, function (words) { return { text: words, event: { uid: s.uid, occ: s.occ } }; }, function (r) { s.start = r.start; s.end = r.end; s.allDay = r.allDay; s.said = r.said; decide(s, "shift"); }); };
    row.appendChild(ok); if (!cancel) row.appendChild(mv); row.appendChild(no); c.appendChild(row); return c;
  }
  function decide(s, kind) {
    if (s.busy) return Promise.resolve(); s.busy = true;                                  // 3.527.0: two quick taps put the event in twice
    var b = { name: st.name, kind: kind, title: s.title, id: s.id || "" };
    if (/^(ok|move|shift)$/.test(kind)) { b.start = s.start; b.end = s.end; b.allDay = !!s.allDay; b.said = s.said; b.remind = s.allDay || s.remind == null ? null : s.remind; if (s.repeat && kind !== "shift") b.repeat = s.repeat; }
    if (/^(shift|cancel)$/.test(kind)) { b.uid = s.uid; b.occ = s.occ; }
    return X.api("/api/assistant/decide", { method: "POST", json: b }).then(function (j) {
      s.busy = false;
      if (j.already) { s.done = j.done || "✓"; paint(); return; }
      s.done = { ok: "✓ in your calendar", move: "✓ in your calendar", no: "✗ not added", shift: "✓ moved", cancel: "✓ taken out", keep: "✗ left as it is" }[kind] || "✓"; st.msgs.push({ role: "assistant", text: j.line }); paint(); speakHer(j.line);
    }, function (e) { s.busy = false; note(e.message, "bad"); });
  }
  /* ✉ her reply cards */
  function mailCard(r) {
    var c = el("div", "samcard"); c.appendChild(el("div", "ct", "✉ " + (r.subject || ""))); c.appendChild(el("div", "cw", "Reply to " + (r.from || "") + (r.ask ? " - " + r.ask : "")));
    if (r.done) { c.appendChild(el("div", "cd", r.done)); return c; }
    var row = el("div", "row"), dr = el("button", "btn small go", "✍ Draft it"), no = el("button", "btn small", "✗ Not now");
    dr.type = no.type = "button";
    dr.onclick = function () {
      dr.disabled = true; dr.textContent = "✍ drafting…";
      X.api("/api/mail/" + encodeURIComponent(r.acc) + "/ai/reply", { method: "POST", json: { folder: "INBOX", uid: r.uid, ask: r.ask || "" }, timeout: 300000 }).then(function (j) {
        row.hidden = true; c.appendChild(composer({ acc: r.acc, inReplyTo: r.messageId || "", replyTo: { folder: "INBOX", uid: r.uid }, to: r.email || r.from, subject: replySubject(r.subject), text: j.body || "", done: function (how) {
          r.done = how === "sent" ? "📤 sent" : "💾 in your Drafts";
          X.api("/api/assistant/decide", { method: "POST", json: { name: st.name, kind: how === "sent" ? "sent" : "draft", title: r.subject, id: r.id || "" } }).then(function (k) { st.msgs.push({ role: "assistant", text: k.line }); paint(); speakHer(k.line); }, function () { paint(); });
        } }));
      }, function (e) { dr.disabled = false; dr.textContent = "✍ Draft it"; note(e.message, "bad"); });
    };
    no.onclick = function () { X.api("/api/assistant/decide", { method: "POST", json: { name: st.name, kind: "mailno", title: r.subject, id: r.id || "" } }).then(function (j) { r.done = "✗ not now"; st.msgs.push({ role: "assistant", text: j.line }); paint(); }, function (e) { note(e.message, "bad"); }); };
    row.appendChild(dr); row.appendChild(no); c.appendChild(row); return c;
  }
  /** a reply box: the text to edit, 💾 Save to Drafts, 📤 Send (asked first) - o {acc, to, subject, text, inReplyTo, done(how)} */
  function composer(o) {
    var w = el("div", "samcomp");
    var to = el("input"); to.value = o.to || ""; to.setAttribute("aria-label", "To"); to.placeholder = "To";
    var su = el("input"); su.value = o.subject || ""; su.setAttribute("aria-label", "Subject"); su.placeholder = "Subject";
    var tx = el("textarea"); tx.rows = 7; tx.value = o.text || ""; tx.setAttribute("aria-label", "The reply");
    var row = el("div", "row"), sv = el("button", "btn small", "💾 Save to Drafts"), se = el("button", "btn small go", "📤 Send"), m = el("p", "msg");
    sv.type = se.type = "button";
    function body() { return { to: to.value.trim(), subject: su.value.trim(), text: tx.value, inReplyTo: o.inReplyTo || undefined, references: o.inReplyTo ? [o.inReplyTo] : undefined, replyTo: o.replyTo || undefined }; }
    sv.onclick = function () {
      if (!tx.value.trim()) { m.textContent = "Nothing to save yet."; return; }
      X.api("/api/mail/" + encodeURIComponent(o.acc) + "/draft", { method: "POST", json: body(), timeout: 60000 }).then(function () { w.innerHTML = ""; w.appendChild(el("div", "cd", "💾 in your Drafts")); if (o.done) o.done("draft"); }, function (e) { m.textContent = "⚠ " + e.message; });
    };
    se.onclick = function () {
      var b = body(); if (!b.to || !b.text.trim()) { m.textContent = "It needs an address and some words."; return; }
      if (!window.confirm("Send this to " + b.to + "?")) return;                          // sending is always asked (Tim)
      se.disabled = true;
      X.api("/api/mail/" + encodeURIComponent(o.acc) + "/send", { method: "POST", json: b, timeout: 90000 }).then(function () { w.innerHTML = ""; w.appendChild(el("div", "cd", "📤 sent")); if (o.done) o.done("sent"); }, function (e) { se.disabled = false; m.textContent = "⚠ " + e.message; });
    };
    w.appendChild(to); w.appendChild(su); w.appendChild(tx); row.appendChild(sv); row.appendChild(se); w.appendChild(row); w.appendChild(m);
    return w;
  }
  function mic() {
    if (st.busy) return;
    X.record($("samMic"), "🎙", function (blob) {
      if (!blob) { note("Nothing was heard - tap 🎙 and speak."); return; }
      note("🎙 Your PC is listening to it…");
      X.sendVoice(blob, "dictate").then(function (j) { note(""); if (j.heard) send(j.heard); else note("Nothing was heard - try again a little closer.", "bad"); }, function (e) { note(e.message, "bad"); });
    }, "🎙 …");
  }
  function voiceBox() {
    var b = $("samVoiceBox"); b.hidden = !b.hidden; if (b.hidden) return;
    X.api("/api/characters/voice/" + encodeURIComponent(st.name)).then(function (v) {
      $("samVoiceNow").textContent = v.how === "none" ? "No voice yet - the phone's voice reads her answers." : "Her voice: " + (v.voice || v.clip || v.how) + (v.how === "clip" ? " (her voice clip)" : "");
    }, function (e) { $("samVoiceNow").textContent = "⚠ " + e.message; });
  }
  function saveVoice() {
    var d = $("samVoiceDesc").value.trim(); if (!d) { $("samVoiceNow").textContent = "Describe it first - e.g. female, middle-aged, moderate pitch, australian accent"; return; }
    X.api("/api/characters/voice/" + encodeURIComponent(st.name) + "/design", { method: "POST", json: { instruct: d } }).then(function () {
      $("samVoiceNow").textContent = "✓ Saved - she'll use it from her next answer."; speakHer("Hi Tim, it's " + (st.speaks || st.name) + ". This is how I sound now.");
    }, function (e) { $("samVoiceNow").textContent = "⚠ " + e.message; });
  }

  /* ---------------------------------------------------------------- 📅 calendar */
  function loadCal() {
    var now = new Date(), to = new Date(now.getTime() + 14 * 86400000);
    return X.api("/api/calendar/events?from=" + ymd(now) + "&to=" + ymd(to) + "T23:59").then(function (j) {
      var G = groupDays(j.events || [], now), box = $("samCalList"); box.innerHTML = "";
      if (!G.length) { box.appendChild(el("p", "hint", "Nothing in the next two weeks.")); return; }
      G.forEach(function (g) {
        box.appendChild(el("h3", "samday", g.label));
        g.items.forEach(function (it) {
          var r = el("div", "samev" + (it.tentative ? " tent" : "")), top = el("div", "et");
          top.appendChild(el("span", "tm", it.time)); top.appendChild(el("span", "tt", it.title + (it.repeat ? " ↻" : "")));
          r.appendChild(top);
          if (it.where || (it.cal && it.cal !== "My calendar") || it.tentative) r.appendChild(el("div", "ew", [it.where, it.cal && it.cal !== "My calendar" ? it.cal : "", it.tentative ? "tentative" : ""].filter(Boolean).join(" · ")));
          r.onclick = function () {
            if (r.querySelector(".row")) return;
            var row = el("div", "row"), del = el("button", "btn small danger", "✕ Delete"); del.type = "button"; del.style.marginTop = "6px";
            del.onclick = function (e) { e.stopPropagation(); if (!window.confirm("Delete \"" + it.title + "\"" + (it.repeat ? " (every time it repeats)" : "") + "?")) return;
              X.api("/api/calendar/event/delete", { method: "POST", json: { cal: it.calId, uid: it.uid } }).then(loadCal, function (er) { note(er.message, "bad"); }); };
            row.appendChild(del); r.appendChild(row);
          };
          box.appendChild(r);
        });
      });
    }).catch(function (e) { note(e.message, "bad"); });
  }
  var parsed = null, pt = 0;
  function whenTyped() {
    clearTimeout(pt); parsed = null; $("samNewSave").disabled = true;
    var t = $("samNewWhen").value.trim(); if (!t) { $("samNewSaid").textContent = ""; return; }
    pt = setTimeout(function () {
      X.api("/api/calendar/parse", { method: "POST", json: { text: t } }).then(function (j) {
        if (j.error || !j.start) { $("samNewSaid").textContent = "⚠ " + (j.error || "say when - tuesday at 3pm, tomorrow 9:30, 20 dec 2pm"); return; }
        parsed = j; $("samNewSaid").textContent = "→ " + (j.said || j.start); $("samNewSave").disabled = !$("samNewTitle").value.trim();
      }, function (e) { $("samNewSaid").textContent = "⚠ " + e.message; });
    }, 350);
  }
  function saveNew() {
    var t = $("samNewTitle").value.trim(); if (!t || !parsed) return;
    X.api("/api/calendar/event", { method: "POST", json: { cal: "personal", event: { title: t, start: parsed.start, end: parsed.end, allDay: !!parsed.allDay } } }).then(function () {
      $("samNewTitle").value = ""; $("samNewWhen").value = ""; $("samNewSaid").textContent = ""; parsed = null; $("samNew").hidden = true; note("📅 \"" + t + "\" is in your calendar", "ok"); loadCal();
    }, function (e) { note(e.message, "bad"); });
  }

  /* ---------------------------------------------------------------- ✉ mail */
  function loadMail(sync) {
    return X.api("/api/mail/accounts").then(function (j) {
      var A = j.accounts || [], sel = $("samAcc");
      if (!A.length) { $("samMailList").innerHTML = ""; $("samMailList").appendChild(el("p", "hint", "No mail accounts on your PC - add one in bitGen Studio's ✉ Mail docker (⚙ Accounts).")); sel.hidden = true; return; }
      if (!st.acc || !A.some(function (a) { return a.id === st.acc; })) st.acc = lsGet("acc", "") && A.some(function (a) { return a.id === lsGet("acc", ""); }) ? lsGet("acc", "") : A[0].id;
      sel.hidden = A.length < 2; sel.innerHTML = A.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === st.acc ? " selected" : "") + ">" + esc(a.name && a.name !== a.email ? a.name + " - " + a.email : a.email) + "</option>"; }).join("");
      var go = sync ? X.api("/api/mail/" + encodeURIComponent(st.acc) + "/sync", { method: "POST", json: { folder: "INBOX", limit: 60 }, timeout: 120000 }) : Promise.resolve();
      if (sync) note("↻ checking the inbox…");
      return go.then(function () { return X.api("/api/mail/" + encodeURIComponent(st.acc) + "/list?folder=INBOX"); }).then(function (k) { note(""); st.mail = (k.msgs || []).slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).slice(0, 60); paintMail(); });
    }).catch(function (e) { note(e.message, "bad"); });
  }
  function paintMail() {
    var box = $("samMailList"); box.innerHTML = "";
    if (!st.mail.length) { box.appendChild(el("p", "hint", "The inbox is empty here - ↻ to check it.")); return; }
    st.mail.forEach(function (m) {
      var r = el("div", "sammail" + (m.seen ? "" : " unread")), top = el("div", "mt");
      top.appendChild(el("span", "mf", (m.ai && m.ai.level >= 2 ? "⚑ " : "") + fromOf(m.from))); top.appendChild(el("span", "md", mailWhen(m.date)));
      r.appendChild(top); r.appendChild(el("div", "ms", m.subject || "(no subject)")); if (m.snippet) r.appendChild(el("div", "mn", m.snippet));
      r.onclick = function () { readMail(m, r); };
      box.appendChild(r);
    });
  }
  function readMail(m, r) {
    var old = r.querySelector(".mread"); if (old) { old.remove(); return; }
    var w = el("div", "mread", "…"); r.appendChild(w);
    X.api("/api/mail/" + encodeURIComponent(st.acc) + "/message?folder=INBOX&uid=" + encodeURIComponent(m.uid), { timeout: 60000 }).then(function (b) {
      w.textContent = ""; w.onclick = function (e) { e.stopPropagation(); };
      w.appendChild(el("div", "mh", "From " + fromOf(b.from || m.from) + " · " + mailWhen(b.date || m.date)));
      w.appendChild(el("div", "mb", String(b.text || "").trim().slice(0, 20000) || "(this email has no plain text - open it on the PC)"));
      if (!m.seen) { m.seen = true; r.classList.remove("unread"); X.api("/api/mail/" + encodeURIComponent(st.acc) + "/flags", { method: "POST", json: { folder: "INBOX", uid: m.uid, seen: true } }).catch(function () { /* fine */ }); }
      var row = el("div", "row"), ai = el("button", "btn small go", "✍ Draft a reply"), mine = el("button", "btn small", "✏ Write one"), ask = el("button", "btn small", "🗂 Ask " + (st.speaks || "Sam"));
      ai.type = mine.type = ask.type = "button";
      var addComp = function (text) { row.hidden = true; w.appendChild(composer({ acc: st.acc, to: bareAddr(b.replyTo && b.replyTo.length ? b.replyTo : b.from || m.from), subject: replySubject(b.subject || m.subject), text: text || "", inReplyTo: b.messageId || m.messageId || "", replyTo: { folder: "INBOX", uid: m.uid } })); };
      ai.onclick = function () { ai.disabled = true; ai.textContent = "✍ drafting…"; X.api("/api/mail/" + encodeURIComponent(st.acc) + "/ai/reply", { method: "POST", json: { folder: "INBOX", uid: m.uid, ask: "" }, timeout: 300000 }).then(function (j) { addComp(j.body || ""); }, function (e) { ai.disabled = false; ai.textContent = "✍ Draft a reply"; note(e.message, "bad"); }); };
      mine.onclick = function () { addComp(""); };
      ask.onclick = function () { part("chat"); setTimeout(function () { send("What do you make of the email from " + fromOf(b.from || m.from) + " about \"" + (b.subject || m.subject || "") + "\"?"); }, 300); };
      row.appendChild(ai); row.appendChild(mine); if (st.name) row.appendChild(ask); w.appendChild(row);
    }, function (e) { w.textContent = "⚠ " + e.message; });
  }

  /* ---------------------------------------------------------------- wiring */
  function mount(ctx) {
    X = ctx; st.part = lsGet("part", "chat"); st.voice = lsGet("voice", "1") !== "0";
    [].forEach.call(document.querySelectorAll("#samSeg button"), function (b) { b.onclick = function () { part(b.dataset.p); }; });
    $("samSend").onclick = function () { send($("samText").value); };
    $("samText").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send($("samText").value); } });
    $("samMic").onclick = mic;
    var vb = $("samVoice"); vb.classList.toggle("on", st.voice); vb.textContent = st.voice ? "🔊" : "🔇";
    vb.onclick = function () { st.voice = !st.voice; lsSet("voice", st.voice ? "1" : "0"); vb.classList.toggle("on", st.voice); vb.textContent = st.voice ? "🔊" : "🔇"; if (!st.voice) { X.hush(); stopAudio(); } };
    $("samVoiceSet").onclick = voiceBox; $("samVoiceSave").onclick = saveVoice;
    st.loc = lsGet("loc", "1") !== "0"; var lb = $("samLoc");                                 // 3.395.0: 📍 on unless turned off
    if (lb) { lb.classList.toggle("on", st.loc); lb.onclick = function () { st.loc = !st.loc; lsSet("loc", st.loc ? "1" : "0"); lb.classList.toggle("on", st.loc); note(st.loc ? "📍 Your position goes with each question (for routes and buses) - never saved." : "📍 Off - Sam uses your home address."); }; }
    $("samMake").onclick = function () { X.api("/api/assistant/ensure", { method: "POST", json: {} }).then(function (j) { st.name = j.name; st.speaks = j.speaksAs || j.name; paintWho(); loadChat(); }, function (e) { note(e.message, "bad"); }); };
    $("samCalNew").onclick = function () { $("samNew").hidden = !$("samNew").hidden; if (!$("samNew").hidden) $("samNewTitle").focus(); };
    $("samNewWhen").addEventListener("input", whenTyped); $("samNewTitle").addEventListener("input", function () { $("samNewSave").disabled = !(parsed && $("samNewTitle").value.trim()); });
    $("samNewSave").onclick = saveNew; $("samCalRe").onclick = function () { loadCal(); };
    $("samAcc").onchange = function () { st.acc = $("samAcc").value; lsSet("acc", st.acc); loadMail(); };
    $("samMailRe").onclick = function () { loadMail(true); };
  }
  root.BGSam = { mount: mount, open: open, part: part, send: send, state: function () { return st; }, pure: pure, wordsEl: wordsEl, dial: dial };   // 3.408.0: 📞
})(typeof window !== "undefined" ? window : this);
