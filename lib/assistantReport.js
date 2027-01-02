// bitGen Studio — lib/assistantReport.js (3.399.0): 📄 "SAM, GIVE ME A REPORT" - what she did and what she recommends, as a PDF.
// Tim (15 Dec, the promised next step after 📱 find my phone): "Sam, give me a report" -> a PDF of what she did (her decisions / cards /
// actions log) and what she recommends, saved + opened.
//
// WHERE IT COMES FROM (nothing new is asked of Tim):
//   her actions log (lib/assistantLog.js)          the cards Tim decided (agreed / moved / declined / draft / sent / not now), briefs, reports
//   her own history (<character>/bitgen/history)  what she offered: "(suggested for the calendar: …)", "(looked up on the web: …)",
//                                                 "(routes: …)" lines characterMind.talk keeps under her answers - so a report covers the
//                                                 days BEFORE the log existed too; Tim's messages counted per day
//   the quick prompt's talk with her              her decision lines from before the log (a lone "assistant" turn = a card decided)
//   📅 the calendar (next 7 days)                 what's coming, clashes, tentative ones
//   ✉ the Mail docker's local copy                unread / important mail (lib/assistantMail.js inbox - what she sees)
//   🧺 / 📦 inventory (Home + My business)          the open shopping list, what's low and not on it, what she added
//   💲 lib/googleUsage.js                          what Google cost in the period (Tim watches costs)
// WHAT SHE RECOMMENDS: "Needs you" - worked out from the facts (always right: never an invented email or event), and, when she has an
// LLM, "My suggestions" + the opening paragraph in her own words (SUMMARY: / RECOMMEND: lines, only from the facts given).
//
//   isAsk(text)                 a request for the report ("Sam, give me a report", "report for this week please", "weekly report")
//   range(text, now)            {from, to, label, days} - today / yesterday / this week / last week / this month / last month /
//                               last N days / N weeks / a fortnight / everything; else the last 7 days
//   histItems(days, speaks, from, to)  her offers out of .hist days [{date, file}] -> {suggested, searched, routes, talks}
//   gather(o)                   every fact above for one assistant -> facts
//   recommend(facts)            ["Needs you" lines] (pure)
//   factsText(facts)            the facts as plain lines (her LLM reads them)
//   parseLlm(text)              {summary, recommend: []} (pure)
//   make(core, o)               gather -> her words (o.complete stand-in) -> lib/assistantReportPdf.js -> projects/<p>/pdf/ (lib/pdfStore.js)
//                               -> {ok, line, report: {file, url, label, from, to, did, needs, pages}}; logged as kind "report"
"use strict";
const fs = require("fs");
const path = require("path");

const one = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n || 400);
const asDate = (v) => (v instanceof Date ? v : new Date(v == null ? Date.now() : v));
const sod = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const DAYN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWords = (d) => `${DAYN[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
const clock = (d) => { const h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

/* ------------------------------ the ask ------------------------------ */
const ABOUT_HER = /^(?:what|you|your|the\s+(?:last|past)|this|last|today|yesterday|everything|all|the\s+week|the\s+month)\b/;
// 3.527.0: the word before "report" that is still HER report ("give me a full report") - "the weather report", "an audit report" are not; and the
// things that make it a report Tim writes or talks about ("I need to write a report for TEQSA", "did you send the report to Ann?")
const HER_WORD = /^(?:a|an|the|my|your|sam's|samantha's|me|us|this|that|another|new|full|short|quick|brief|proper|little|pdf|activity|status|daily|weekly|fortnightly|monthly|yesterday's|today's|week's|month's|latest|updated|her|please|get|make|give|do|run|want|need|\d+[- ]days?|day|morning|usual|regular|and|of|for)$/;
const PERIOD = /^(?:me|us|tim|this|last|the\s+(?:last|past|week|month|day|fortnight)|today|yesterday|everything|all|a\s+(?:week|month|fortnight)|\d|two|please|now|my\s+(?:week|month|day)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/;
function isAsk(text) {
  const t = String(text || "").toLowerCase().replace(/[’']/g, "'");
  if (!/\breport\b/.test(t) || /\breport\s+card\b/.test(t)) return false;
  const before = /([\w'-]+)\s+report\b/.exec(t); if (before && !HER_WORD.test(before[1])) return false;
  const whose = /\breport\s+(?:for|to|from|by)\s+(.{0,30})/.exec(t); if (whose && !PERIOD.test(whose[1].trim())) return false;
  if (/\b(?:i|we)(?:'m|'ve|'ll| am| are)?\s+(?:\w+\s+)?(?:have|has|need|must|should|got|going|writing|working|finishing|supposed)\b(?!\s+(?:a|an|the|your|my|another)\s+(?:\w+\s+)?report\b)/.test(t) || /\bhelp\s+me\b|\bremind\b|\bdid\s+(?:you|i|we|\w+)\b|\bwho\b|\breport\s+(?:is|was|due|needs?|has|that|i|we)\b/.test(t)) return false;
  const about = /\breport\s+(?:on|about)\s+(.{0,30})/.exec(t);
  if (about && !ABOUT_HER.test(about[1].trim())) return false;   // "make the report on enrolments shorter" is a chat, not her report
  return /\b(?:give|make|write|send|prepare|create|run|do|get|need|want|show|generate|produce|draw\s+up|put\s+together|email|pdf)\b[^.?!\n]{0,40}\breport\b/.test(t)
    || /^\W*(?:(?:hey|hi|ok|okay)\W+)?(?:sam\w*\W+)?(?:a\s+|my\s+|your\s+)?(?:pdf\s+|weekly\s+|daily\s+|monthly\s+)?report\b/.test(t)
    || /\bcan\s+(?:i|we)\s+(?:have|see)\b[^.?!\n]{0,30}\breport\b/.test(t) || /\breport\s+(?:please|pls|for)\b/.test(t)
    || /\b(?:weekly|daily|monthly|pdf|activity)\s+report\b/.test(t);
}
function range(text, now0) {
  const now = asDate(now0), t = String(text || "").toLowerCase(), today = sod(now), to = new Date(now.getTime() + 1000);
  const back = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
  const mon = back((today.getDay() + 6) % 7);
  let m;
  if (/\b(?:everything|all\s+(?:of\s+it|time)|ever|since\s+the\s+start)\b/.test(t)) return { from: new Date(0), to, label: "everything so far", days: 0 };
  if (/\byesterday\b/.test(t)) return { from: back(1), to: today, label: "yesterday", days: 1 };
  if (/\btoday\b/.test(t)) return { from: today, to, label: "today", days: 1 };
  if (/\blast\s+week\b/.test(t)) return { from: new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - 7), to: mon, label: "last week", days: 7 };
  if (/\bthis\s+week\b|\bweek\s+so\s+far\b/.test(t)) return { from: mon, to, label: "this week", days: Math.round((today - mon) / 864e5) + 1 };
  if (/\blast\s+month\b/.test(t)) return { from: new Date(today.getFullYear(), today.getMonth() - 1, 1), to: new Date(today.getFullYear(), today.getMonth(), 1), label: "last month", days: 30 };
  if (/\bthis\s+month\b|\bmonth\s+so\s+far\b|\bmonthly\b/.test(t)) return { from: new Date(today.getFullYear(), today.getMonth(), 1), to, label: "this month", days: today.getDate() };
  if (/\bfortnight\b|\b(?:two|2)\s+weeks\b/.test(t)) return { from: back(13), to, label: "the last 2 weeks", days: 14 };
  if ((m = /\b(\d{1,2})\s+weeks?\b/.exec(t))) { const n = Math.min(52, Math.max(1, +m[1])); return { from: back(n * 7 - 1), to, label: `the last ${n} week${n > 1 ? "s" : ""}`, days: n * 7 }; }
  if ((m = /\b(\d{1,3})\s+days?\b/.exec(t))) { const n = Math.min(366, Math.max(1, +m[1])); return { from: back(n - 1), to, label: n === 1 ? "today" : `the last ${n} days`, days: n }; }
  if (/\bdaily\b/.test(t)) return { from: today, to, label: "today", days: 1 };
  return { from: back(6), to, label: "the last 7 days", days: 7 };
}

/* ------------------------------ what she offered (her history) ------------------------------ */
// "3:05:12 pm" on a date -> a Date
function at(date, time) {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])m$/i.exec(String(time || "").trim()), [y, mo, d] = String(date).split("-").map(Number);
  if (!m || !y) return new Date(y || 1970, (mo || 1) - 1, d || 1);
  let h = +m[1] % 12; if (/p/i.test(m[4])) h += 12;
  return new Date(y, mo - 1, d, h, +m[2], +(m[3] || 0));
}
/** "Leave - all staff - Tue 29 Dec, 3:00 pm - 4:00 pm" -> [title, when] (3.527.0: it was cut at the LAST " - ", inside the time, so a card Tim had
 *  agreed to was still listed as waiting on him) */
function cutWhen(s) { const m = /^(.*?) - ((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d{1,2} [A-Z][a-z]{2}\b.*)$/.exec(s); if (m) return [m[1], m[2]]; const k = s.lastIndexOf(" - "); return k > 0 ? [s.slice(0, k), s.slice(k + 3)] : [s, ""]; }
const inR = (t, from, to) => +t >= +from && +t < +to;
function histItems(days, speaks, from0, to0) {
  const M = require("./characterMind"), from = asDate(from0), to = asDate(to0);
  const out = { suggested: [], searched: [], routes: [], talks: 0 };
  const lo = ymd(from), hi = ymd(to);
  for (const d of days || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date)) || d.date < lo || d.date > hi) continue;
    let txt = ""; try { txt = typeof d.text === "string" ? d.text : fs.readFileSync(d.file, "utf8"); } catch (e) { continue; }
    for (const tn of M.splitTurns(txt)) {
      const t = at(d.date, tn.time); if (!inR(t, from, to)) continue;
      if (/^you$/i.test(tn.who)) { out.talks++; continue; }
      if (speaks && tn.who.toLowerCase() !== String(speaks).toLowerCase()) continue;
      let m;
      if ((m = /\(suggested for the calendar: ([^\n]*)\)\s*$/m.exec(tn.text))) for (const s of m[1].split("; ")) { const c = cutWhen(s); out.suggested.push({ t: t.toISOString(), title: one(c[0], 200), when: one(c[1], 80) }); }
      if ((m = /\(looked up on the web: ([^\n]*)\)\s*$/m.exec(tn.text))) for (const s of m[1].split("; ")) { const x = /^\[\d+\]\s*(.*?)\s+(https?:\/\/\S+)$/.exec(s.trim()); out.searched.push({ t: t.toISOString(), title: one(x ? x[1] : s, 200), url: x ? x[2] : "" }); }
      if ((m = /\(routes: ([^\n]*)\)\s*$/m.exec(tn.text))) for (const s of m[1].split("; ")) out.routes.push({ t: t.toISOString(), title: one(s, 200) });
    }
  }
  return out;
}
/** her decision lines in the quick prompt's talk from before the log: a lone "assistant" turn (no user turn just before it) */
function earlierLines(talk, from0, to0, before) {
  const from = asDate(from0), to = asDate(to0), out = [];
  (talk || []).forEach((m, i) => {
    if (!m || m.role !== "assistant" || !m.t) return;
    const prev = talk[i - 1]; if (prev && prev.role === "user") return;
    const t = new Date(m.t); if (!inR(t, from, to) || (before && +t >= +new Date(before))) return;
    out.push({ t: t.toISOString(), text: one(m.text, 300) });
  });
  return out;
}

/* ------------------------------ every fact ------------------------------ */
function clashes(occs) {
  const timed = (occs || []).filter((o) => !o.allDay), C = require("./calendar"), out = [];
  for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length; j++) {
    const a = timed[i], b = timed[j];
    if (C.toDate(a.start) < C.toDate(b.end) && C.toDate(b.start) < C.toDate(a.end)) out.push({ a: a.title, b: b.title, when: C.fmtWhen(b).split(" - ")[0] });
  }
  return out.slice(0, 6);
}
function gather(o) {
  const x = o || {}, now = asDate(x.now), r = x.range || range(x.text, now), name = String(x.name || "").trim();
  const Ch = require("./characters"), M = require("./characterMind"), L = require("./assistantLog");
  const p = x.profile || Ch.readProfile(name, x.project) || { name };
  const speaks = M.speaker(p), dir = x.dir || (() => { try { return M.mindDir(p.name, x.project); } catch (e) { return ""; } })();
  const log = (x.log || ((nm, q) => L.read(nm, q)))(p.name, { project: x.project, from: r.from, to: r.to });
  const firstLog = (x.log ? null : L.read(p.name, { project: x.project })[0]) || log[0] || null;
  let days = []; try { days = x.days || (dir ? M.historyDays(dir) : []); } catch (e) { days = []; }
  const H = histItems(days, speaks, r.from, r.to);
  let talk = []; try { talk = x.talk || require("./quickChat").history("char:" + p.name); } catch (e) { talk = []; }
  const earlier = earlierLines(talk, r.from, r.to, firstLog && firstLog.t);
  const by = (k) => log.filter((e) => e.kind === k);
  const did = { agreed: by("agreed"), moved: by("moved"), declined: by("declined"), draft: by("draft"), sent: by("sent"), mailno: by("mailno"), shifted: by("shifted"), cancelled: by("cancelled"),
    brief: by("brief"), reports: by("report"), suggested: H.suggested, searched: H.searched, routes: H.routes, earlier };
  // what she offered that Tim never decided (by title, any case)
  const decided = new Set(log.filter((e) => ["agreed", "moved", "declined"].includes(e.kind)).map((e) => e.title.toLowerCase()));
  const seen = new Set(); const openCards = [];
  // 3.527.0: nor one whose time has gone by, nor one that is in the calendar already (put there by hand)
  let there = new Set(); try { const K = require("./calendar"), d0 = K.dayStr(now); there = new Set((x.calendar || require("./calendarStore").range(d0, K.addDays(d0, 120))).map((e) => String(e.title || "").toLowerCase())); } catch (e) { /* no calendar */ }
  const gone = (s) => { if (!s.when) return false; const w = require("./calendar").parseWhen(s.when, new Date(s.t)); return w.ok && require("./calendar").toDate(w.end) <= now; };
  let expired = 0;
  for (const s of H.suggested) { const k = s.title.toLowerCase(); if (decided.has(k) || seen.has(k) || there.has(k)) continue; seen.add(k); if (gone(s)) { expired++; continue; } openCards.push(s); }
  // 📅 the next 7 days
  let coming = []; try { coming = x.calendar || require("./assistantCal").calendarFor(now); } catch (e) { coming = []; }
  const C = require("./calendar");
  const upcoming = coming.slice(0, 40).map((c) => ({ title: one(c.title, 160), when: C.fmtWhen(c), place: one(c.location, 80), tentative: c.status === "tentative", cal: c.calName && c.calName !== "My calendar" ? c.calName : "" }));
  // ✉ what she sees
  let mail = []; try { mail = x.mail || require("./assistantMail").inbox({ now }); } catch (e) { mail = []; }
  mail = mail.map((m) => ({ from: one(m.from, 120), subject: one(m.subject, 160), level: m.level || 0, why: one(m.why, 140), seen: !!m.seen, date: m.date }));
  // 🧺 / 📦 Home + My business
  const stock = [];
  try {
    const I = require("./inventory");
    for (const s of x.stockSets || [{ id: "home", name: "Home" }, { id: "main", name: "My business" }]) {
      const v = x.stock ? x.stock[s.id] : I.get(s.id); if (!v) continue;
      const open = (v.list || []).filter((l) => !l.done), samAdded = (v.list || []).filter((l) => l.by === "sam" && inR(new Date(l.added), r.from, r.to));
      if (!(v.items || []).length && !open.length) continue;
      stock.push({ id: s.id, name: s.name, open: open.map((l) => one(l.name, 80)), low: (v.lowNotListed || []).map((i) => one(i.name, 80)), samAdded: samAdded.map((l) => one(l.name, 80)) });
    }
  } catch (e) { /* no inventory */ }
  // 💲 Google in the period
  let google = null; try { google = x.google || require("./googleUsage").forRange(+r.from, +r.to); } catch (e) { google = null; }
  return { name: p.name, speaks, role: x.role || "Executive assistant", label: r.label, from: r.from.toISOString(), to: r.to.toISOString(), made: now.toISOString(),
    did, talks: H.talks, openCards, expired, upcoming, clashes: clashes(coming), mail, stock, google };
}
const didCount = (f) => ["agreed", "moved", "declined", "shifted", "cancelled", "draft", "sent", "mailno", "brief", "suggested", "searched", "routes", "earlier"].reduce((n, k) => n + ((f.did && f.did[k]) || []).length, 0);

/* ------------------------------ her recommendations ------------------------------ */
const listOf = (a, n) => { const x = a.slice(0, n); return x.length <= 1 ? x.join("") : x.slice(0, -1).join(", ") + " and " + x[x.length - 1] + (a.length > n ? ` (+${a.length - n} more)` : ""); };
function recommend(f) {
  const out = [];
  for (const s of (f.openCards || []).slice(0, 4)) out.push(`Decide on "${s.title}" - I suggested it${s.when ? " for " + s.when : ""} and it is not in the calendar yet.`);
  if ((f.openCards || []).length > 4) out.push(`${f.openCards.length - 4} more of my calendar suggestions are still waiting on you.`);
  const imp = (f.mail || []).filter((m) => m.level >= 2);
  for (const m of imp.slice(0, 3)) out.push(`Reply to ${m.from.replace(/\s*<[^>]*>$/, "")} about "${m.subject}"${m.why ? " (" + m.why + ")" : ""}.`);
  const unread = (f.mail || []).filter((m) => m.level < 2 && !m.seen).length;
  if (unread) out.push(`${unread} other unread email${unread > 1 ? "s" : ""} from the last two weeks - worth a skim.`);
  const drafts = ((f.did && f.did.draft) || []).map((d) => d.title);
  if (drafts.length) out.push(`Check your Drafts: I saved ${drafts.length === 1 ? "a reply" : drafts.length + " replies"} there (${listOf(drafts, 3)}) - nothing goes out until you press Send.`);
  for (const c of (f.clashes || []).slice(0, 3)) out.push(`Sort out the clash on ${c.when}: "${c.a}" and "${c.b}" overlap.`);
  const tent = (f.upcoming || []).filter((u) => u.tentative);
  for (const u of tent.slice(0, 3)) out.push(`Confirm or drop "${u.title}" (${u.when}) - it is still tentative.`);
  for (const s of f.stock || []) {
    if (s.low.length) out.push(`${s.name}: running low on ${listOf(s.low, 4)} - not on the shopping list yet.`);
    if (s.open.length) out.push(`${s.name}: ${s.open.length} thing${s.open.length > 1 ? "s" : ""} on the shopping list (${listOf(s.open, 4)}).`);
  }
  return out;
}

/* ------------------------------ the facts for her LLM ------------------------------ */
function factsText(f) {
  const L = [`REPORT PERIOD: ${f.label} (${dayWords(new Date(f.from)).replace(/ \d{4}$/, "")} to ${dayWords(new Date(f.made))}).`];
  const d = f.did || {}, line = (head, arr, fn) => { if (arr && arr.length) L.push(head + ":\n" + arr.slice(0, 15).map((e) => "- " + fn(e)).join("\n") + (arr.length > 15 ? `\n- (+${arr.length - 15} more)` : "")); };
  L.push(`Tim talked to you ${f.talks} time${f.talks === 1 ? "" : "s"} in this period.`);
  line("EVENTS YOU PUT IN HIS CALENDAR (he agreed)", d.agreed, (e) => `${e.title}${e.when ? " - " + e.when : ""}`);
  line("EVENTS HE MOVED TO ANOTHER TIME", d.moved, (e) => `${e.title}${e.when ? " - " + e.when : ""}`);
  line("EVENTS ALREADY THERE THAT YOU MOVED FOR HIM", d.shifted, (e) => `${e.title}${e.when ? " - now " + e.when : ""}`);
  line("EVENTS YOU TOOK OUT FOR HIM", d.cancelled, (e) => `${e.title}${e.when ? " - was " + e.when : ""}`);
  line("EVENTS HE SAID NO TO", d.declined, (e) => e.title);
  line("MAIL REPLIES YOU SAVED IN DRAFTS", d.draft, (e) => e.title);
  line("MAIL REPLIES SENT FROM THE PHONE", d.sent, (e) => e.title);
  line("REPLIES HE DID NOT WANT", d.mailno, (e) => e.title);
  line("THINGS YOU LOOKED UP ON THE WEB", d.searched, (e) => e.title);
  line("ROUTES YOU WORKED OUT", d.routes, (e) => e.title);
  if ((d.brief || []).length) L.push(`MORNING BRIEFS YOU WROTE: ${d.brief.length}.`);
  line("YOUR SUGGESTIONS STILL WAITING ON HIM", f.openCards, (e) => `${e.title}${e.when ? " - " + e.when : ""}`);
  line("COMING UP (NEXT 7 DAYS)", f.upcoming, (e) => `${e.when}: ${e.title}${e.place ? " (" + e.place + ")" : ""}${e.tentative ? " [tentative]" : ""}`);
  line("CLASHES", f.clashes, (e) => `${e.when}: ${e.a} / ${e.b}`);
  line("HIS MAIL (unread or important)", f.mail, (e) => `${e.from} - "${e.subject}"${e.level >= 2 ? " [important]" : ""}`);
  for (const s of f.stock || []) L.push(`${s.name.toUpperCase()} SHOPPING: on the list ${s.open.length ? s.open.join(", ") : "nothing"}; low and not listed ${s.low.length ? s.low.join(", ") : "nothing"}.`);
  if (f.google && f.google.any) L.push(`GOOGLE MAPS COST IN THE PERIOD: US$${(f.google.usd || 0).toFixed(2)} (${f.google.routes || 0} routes, ${f.google.dynmap || 0} map loads).`);
  return L.join("\n\n");
}
const ASK = "Write Tim's report - his PDF of what you did and what you recommend. Use ONLY the facts below: never invent an event, an email, a "
  + "number or a thing you did. Answer in exactly this shape, nothing else:\n"
  + "SUMMARY: <2 to 4 sentences, as you, talking to Tim - what the period was like and what matters most now>\n"
  + "RECOMMEND: <one thing you recommend he does, one sentence>\n(up to 4 RECOMMEND lines; skip any that only repeat a fact - say why it matters or what to do)";
function parseLlm(text) {
  const out = { summary: "", recommend: [] };
  let cur = null;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const l = raw.replace(/^[\s*_`>•-]+/, "").replace(/[*_`]+\s*$/, "").trim(); if (!l) continue;
    let m;
    if ((m = /^\**summary\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "s"; out.summary = m[1].trim(); continue; }
    if ((m = /^\**recommend(?:ation)?s?\**\s*:\s*\**\s*(.*)$/i.exec(l))) { cur = "r"; if (m[1].trim() && out.recommend.length < 4) out.recommend.push(one(m[1], 300)); continue; }
    if (cur === "s" && !out.recommend.length) out.summary += " " + l;
  }
  out.summary = one(out.summary, 900);
  return out;
}
/** without an LLM: a plain opening paragraph */
function plainSummary(f, needs) {
  const d = f.did || {}, n = (k) => (d[k] || []).length, bits = [];
  if (n("shifted") + n("cancelled")) bits.push(`${n("shifted") + n("cancelled")} event${n("shifted") + n("cancelled") > 1 ? "s" : ""} moved or taken out`);
  if (n("agreed") + n("moved")) bits.push(`${n("agreed") + n("moved")} event${n("agreed") + n("moved") > 1 ? "s" : ""} into your calendar`);
  if (n("draft") + n("sent")) bits.push(`${n("draft") + n("sent")} mail repl${n("draft") + n("sent") > 1 ? "ies" : "y"}`);
  if (n("searched")) bits.push(`${n("searched")} thing${n("searched") > 1 ? "s" : ""} looked up`);
  if (n("routes")) bits.push(`${n("routes")} route${n("routes") > 1 ? "s" : ""}`);
  const did = bits.length ? `For ${f.label}: ${listOf(bits, 4)}.` : `A quiet stretch for ${f.label} - nothing much went through me.`;
  return did + " " + (needs ? `${needs} thing${needs > 1 ? "s" : ""} need${needs > 1 ? "" : "s"} you - they're at the end.` : "Nothing is waiting on you right now.");
}
function sayLine(rep, rnd) {
  const n = rep.did, k = rep.needs, r = rnd == null ? Math.random() : rnd;
  const tail = k ? ` ${k} thing${k > 1 ? "s" : ""} need${k > 1 ? "" : "s"} you - they're at the end.` : " Nothing's waiting on you.";
  const lines = [
    `Here's your report for ${rep.label} - ${n} thing${n === 1 ? "" : "s"} I did.${tail} It's open now and saved as "${rep.file}".`,
    `Done - your report for ${rep.label} is open. ${n} thing${n === 1 ? "" : "s"} from me.${tail} I've saved it in the project's PDF folder too.`,
    `Report's ready for ${rep.label}.${tail} It's open, and kept as "${rep.file}" if you need it again.`,
  ];
  return lines[Math.min(lines.length - 1, Math.floor(r * lines.length))];
}

/* ------------------------------ make it ------------------------------ */
async function make(core, o) {
  const x = o || {}, now = asDate(x.now), Ch = require("./characters"), M = require("./characterMind");
  const name = String(x.name || "").trim() || (require("./assistantCal").find(x.project) || "");
  const p = Ch.readProfile(name, x.project);
  if (!p) throw Object.assign(new Error(name ? "no character " + name : "no assistant yet - add Sam first (🎭 ▸ 🗂 Add your assistant)"), { status: 404 });
  const r = range(x.text, now);
  const f = gather(Object.assign({}, x, { name: p.name, profile: p, now, range: r }));
  const needs = recommend(f);
  let words = { summary: "", recommend: [] }, llmNote = "";
  if (x.llm) {
    try {
      const complete = x.complete || ((y) => require("./llmChat").complete(core, y));
      const dir = M.mindDir(p.name, x.project);
      const a = await complete({ personal: true, messages: [{ role: "system", content: M.systemPrompt(p, { files: M.readFiles(dir) }, now) }, { role: "user", content: ASK + "\n\n" + factsText(f) + (needs.length ? "\n\nALREADY LISTED AS NEEDING HIM (do not repeat these):\n" + needs.map((l) => "- " + l).join("\n") : "") }],
        llm_file: x.llm, temperature: 0.5, max_tokens: 500, think: "low" });
      if (a && a.ok && !a.fromReasoning) words = parseLlm(M.cleanReply(a.text, p));
      else llmNote = (a && a.error) || "";
    } catch (e) { llmNote = e.message; }
  }
  const did = didCount(f);
  const rep = Object.assign({}, f, { summary: words.summary || plainSummary(f, needs.length), byLlm: !!words.summary, needs: needs, mine: words.recommend });
  const bytes = Buffer.from(await require("./assistantReportPdf").pdf(rep));
  const S = x.store || require("./pdfStore"), d = now;
  const saved = S.save(`${f.speaks} report ${ymd(d)} ${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`, bytes);
  const report = { file: saved.name, url: "/api/pdf/file/" + encodeURIComponent(saved.name), label: r.label, from: f.from, to: f.to, did, needs: needs.length, mine: words.recommend.length, size: saved.size, byLlm: rep.byLlm };
  const line = sayLine({ label: r.label, did, needs: needs.length, file: saved.name }, x.rnd);
  try { require("./assistantLog").log(p.name, { kind: "report", title: `Report for ${r.label}`, detail: saved.name }, { project: x.project, now }); } catch (e) { /* the report is made */ }
  return { ok: true, name: p.name, speaks: f.speaks, line, report, note: llmNote };
}

module.exports = { cutWhen, isAsk, range, at, histItems, earlierLines, clashes, gather, didCount, recommend, factsText, ASK, parseLlm, plainSummary, sayLine, make, dayWords, clock };
