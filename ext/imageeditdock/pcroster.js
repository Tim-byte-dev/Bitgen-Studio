/* pcroster.js — 📅 A STAFF CALENDAR FROM A SPREADSHEET (3.361.0), window.PCRoster / E.roster.
 *
 * Tim (verbatim): "I would like to be able to upload an excel file with staff availability and have bitgen draw up a calendar for a
 * specified period this can be done in image editor on multiple pages and composed into a pdf with the reference logo and background".
 *
 *   File ▸ 📅 Staff Calendar from a Spreadsheet… (and 📅 on the icon bar): an .xlsx / .csv of availability (staff × dates, dates × staff,
 *   a Mon … Sun pattern, or a row per shift / leave - lib/rosterSheet.js works out which, POST /api/roster/read), the PERIOD (from - to),
 *   the layout - 🗓 Month calendar (who is on each day, a page a month) or 📋 Week roster (staff × days, a page a week) - the page (A4 / A3 /
 *   Letter, landscape / portrait), the title, the LOGO and the BACKGROUND (a picture from the References docker, a saved business profile's
 *   logo, a file, or a plain colour), the accent colour, week start, "show who is off" -> a document of PAGES (pcpages.js), each page:
 *   Background, Panel (a vector card), Logo, Title and Period (type layers - real text in the PDF) and ONE "Calendar" layer with the
 *   grid, the days, who is on and the legend drawn at the page's dpi (pick 300 dpi for print). One layer, not a hundred: every editor
 *   layer is a page-sized canvas (A4 at 150 dpi = 9 MB), and a hundred a page over several pages ran a browser out of memory.
 *   "📄 Make the PDF" exports it at once (⤓ Export… otherwise). Change a setting and make it again - the dialog remembers them.
 *   3.362.0 (Tim: "can we do it per staff member as well so it can be an easy lookup"): 👤 Per staff member - a page per person per month
 *   (their shift big in every day, their days tinted in their colour, off / leave shaded red, a count of days on / off), a Contents page
 *   first (every name with its page numbers); Staff ▾ = everyone or one person (their own PDF to hand them). Over 12 pages the Panel and
 *   Logo are painted into the Calendar layer (4 layers a page, not 6 - memory).
 *   3.362.0 CASUALS (Tim: "add availability for casuals"): staff[i].casual (lib/rosterSheet.js tells them) - listed after the rostered staff,
 *   a hollow RING instead of a dot, "Available" instead of a shift when the cell says only that, "Unavailable" (not red - it is not leave),
 *   left out of the "Off:" line, "(casual)" by their name, a key; Casuals ▾ included / left out / only casuals (who can I call in?).
 *   3.363.0 TIMES (Tim: "also add times available for each day unless the day is not available"): every available day shows its times -
 *   the cell's own (9-5, 9am-5pm, 09:00-17:00, 0900-1700, from 10, until 3pm - all read and written one way: 9am–5pm or 09:00–17:00), else
 *   the person's usual hours (an Hours column), else your shift names (AM = 9am–1pm …), else the usual hours set in the dialog - those
 *   marked * with a key, so a guess never passes for what the sheet said. Off / unavailable days show no times. A person's page totals
 *   the hours.
 *   3.371.0 (offered 13 Dec, 3.362.0's next step): 👤 Per staff member ▸ Staff ▾ "Everyone - a PDF each": each person's own pages
 *   (no Contents) made, exported as their own PDF ("<title> - <name> <from> to <to>.pdf", also in the project's dtp folder) and closed
 *   again one after another (one document open at a time - memory), then ONE .zip of all the PDFs is downloaded - to send each person
 *   their roster. One busy pill for the whole run, the count in it.
 *   Each staff member has a colour (a dot by their name in every day, the legend); a day with more people than fit says "+3 more".
 * Pure (Node: scripts/test-roster361.js): addDays, wdayOf, monthsIn, weeksIn, monthWeeks, periodLabel, fitText1, cellPlan, planPages,
 * geometry, layoutMonth, layoutWeek, rectSub, lineSub, circleSub.
 */
(function (root) {
  "use strict";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const pad = (n) => String(n).padStart(2, "0");
  const toD = (s) => new Date(Date.parse(s + "T00:00:00Z")), ofD = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const addDays = (s, n) => ofD(new Date(toD(s).getTime() + n * 86400000)), wdayOf = (s) => toD(s).getUTCDay();
  const dayOf = (s) => +s.slice(8, 10), monOf = (s) => +s.slice(5, 7), yearOf = (s) => +s.slice(0, 4);
  /** the months a period touches -> [{y, m}] */
  function monthsIn(from, to) { const out = []; let y = yearOf(from), m = monOf(from); while (y * 12 + m <= yearOf(to) * 12 + monOf(to) && out.length < 60) { out.push({ y, m }); m++; if (m > 12) { m = 1; y++; } } return out; }
  /** the weeks a period touches (their first day, weekStart 1 = Monday) */
  function weeksIn(from, to, ws) { const out = []; let d = addDays(from, -((wdayOf(from) - (ws == null ? 1 : ws) + 7) % 7)); while (d <= to && out.length < 120) { out.push(d); d = addDays(d, 7); } return out; }
  /** a month as weeks of 7 days (the days before / after it included) */
  function monthWeeks(y, m, ws) { const first = `${y}-${pad(m)}-01`, last = ofD(new Date(Date.UTC(y, m, 0))); return weeksIn(first, last, ws).map((s) => Array.from({ length: 7 }, (_, i) => addDays(s, i))); }
  /** "1 – 31 March 2027", "28 Feb – 6 Mar 2027", "29 Dec 2026 – 4 Jan 2027" */
  function periodLabel(a, b) {
    const M = (s, long) => (long ? MONTHS : MONTHS.map((x) => x.slice(0, 3)))[monOf(s) - 1];
    if (yearOf(a) !== yearOf(b)) return `${dayOf(a)} ${M(a)} ${yearOf(a)} – ${dayOf(b)} ${M(b)} ${yearOf(b)}`;
    if (monOf(a) !== monOf(b)) return `${dayOf(a)} ${M(a)} – ${dayOf(b)} ${M(b)} ${yearOf(b)}`;
    return a === b ? `${dayOf(a)} ${M(a, true)} ${yearOf(a)}` : `${dayOf(a)} – ${dayOf(b)} ${M(a, true)} ${yearOf(a)}`;
  }
  /** a one-line text that fits maxW (… cut) */
  function fitText1(str, maxW, size, measure) {
    const s = String(str || ""); if (measure(s, size) <= maxW) return s;
    let lo = 0, hi = s.length; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (measure(s.slice(0, mid).trimEnd() + "…", size) <= maxW) lo = mid; else hi = mid - 1; }
    return lo ? s.slice(0, lo).trimEnd() + "…" : "…";
  }
  /* ---- 3.363.0: times */
  const AVAIL_RE = /^(|✓|✔|☑|yes|y|available|avail|a|on|true|1|work|working|in)$/i;
  const TOK = "(?:(\\d{1,2})[:.](\\d{2})|(\\d{3,4})|(\\d{1,2}))\\s*(am|pm|a\\.m\\.|p\\.m\\.|a|p)?";
  const RANGE_RE = new RegExp(TOK + "\\s*(?:-|–|—|to|till|until)\\s*" + TOK, "i"), FROM_RE = new RegExp("(?:from|after|start(?:ing)?(?: at)?)\\s+" + TOK + "|" + TOK + "\\s*\\+|" + TOK + "\\s+onwards?", "i"), TILL_RE = new RegExp("(?:until|till|to|before|up to)\\s+" + TOK, "i");
  /** a matched time token (m: the 5 groups from `at`) -> {h, m, ap} | null */
  function tokOf(g, at) {
    let h, mi = 0; if (g[at] != null) { h = +g[at]; mi = +g[at + 1]; } else if (g[at + 2] != null) { const t = g[at + 2]; h = +t.slice(0, t.length - 2); mi = +t.slice(-2); } else if (g[at + 3] != null) h = +g[at + 3]; else return null;
    const ap = g[at + 4] ? (/^p/i.test(g[at + 4]) ? "pm" : "am") : ""; if (!(h >= 0 && h <= 24 && mi >= 0 && mi < 60)) return null; return { h, m: mi, ap };
  }
  const to24 = (t) => (t.ap === "pm" && t.h < 12 ? t.h + 12 : t.ap === "am" && t.h === 12 ? 0 : t.h) * 60 + t.m;
  /** a text's times -> {from, to} in minutes (either may be null: "from 10", "until 3pm") | null (pure) */
  function parseTimes(text) {
    const s0 = String(text || ""), r = RANGE_RE.exec(s0);
    if (r) {
      const a = tokOf(r, 1), b = tokOf(r, 6); if (!a || !b) return null;
      if (!a.ap && b.ap) { const am = Object.assign({}, a, { ap: b.ap }); if (to24(am) < to24(b)) a.ap = b.ap; }   // "9-5pm" = 9am, "1-5pm" = 1pm
      if (a.ap && !b.ap) { const bm = Object.assign({}, b, { ap: a.ap }); b.ap = to24(bm) > to24(a) ? a.ap : a.ap === "am" ? "pm" : "am"; }   // "9am-5" = 5pm
      let f = to24(a), t = to24(b);
      if (!a.ap && !b.ap) { if (a.h <= 6 && b.h <= 12 && a.h < b.h) { f += 720; t += 720; } else if (t <= f && b.h < 12) t += 720; }   // "1-5" = 1pm-5pm, "9-5" = 9am-5pm
      return { from: f, to: t, label: s0.replace(r[0], "").replace(/^[\s,:;·\-–]+|[\s,:;·\-–]+$/g, "") };
    }
    const fr = FROM_RE.exec(s0); if (fr) { const g = [fr[0]].concat(fr.slice(1)), k0 = [1, 6, 11].find((k) => g[k] != null || g[k + 2] != null || g[k + 3] != null), a = tokOf(g, k0); if (a) { const f = a.ap ? to24(a) : (a.h <= 6 ? a.h + 12 : a.h) * 60 + a.m; return { from: f, to: null, label: s0.replace(fr[0], "").trim() }; } }
    const tl = TILL_RE.exec(s0); if (tl) { const b = tokOf(tl, 1); if (b) { const t = b.ap ? to24(b) : (b.h <= 8 ? b.h + 12 : b.h) * 60 + b.m; return { from: null, to: t, label: s0.replace(tl[0], "").trim() }; } }
    return null;
  }
  /** minutes -> "9am" / "9:30am" / "12pm" (12) or "09:00" (24) */
  function fmtTime(mins, fmt) { const h = Math.floor(mins / 60) % 24, m = mins % 60; if (fmt === "24") return `${pad(h)}:${pad(m)}`; const h12 = h % 12 || 12; return `${h12}${m ? ":" + pad(m) : ""}${h < 12 ? "am" : "pm"}`; }
  function fmtRange(t, fmt) { return t.from != null && t.to != null ? `${fmtTime(t.from, fmt)}–${fmtTime(t.to, fmt)}` : t.from != null ? `from ${fmtTime(t.from, fmt)}` : t.to != null ? `until ${fmtTime(t.to, fmt)}` : ""; }
  /** "AM = 9am-1pm, PM = 1pm-5pm" -> {am: {from, to}, pm: …} (pure) */
  function parseShifts(text) { const out = {}; String(text || "").split(/[,;\n]+/).forEach((part) => { const m = /^\s*([^=:]+?)\s*[=:]\s*(.+)$/.exec(part); if (!m) return; const t = parseTimes(m[2]); if (t) out[m[1].trim().toLowerCase()] = { from: t.from, to: t.to }; }); return out; }
  /** an available day's text for display: its own times (formatted), else the person's hours, a shift's, or the usual hours (* = assumed)
   *  -> {text, from, to, assumed} (pure) */
  function timeText(q, st, o) {
    const x = o || {}, fmt = x.timeFmt === "24" ? "24" : "12", raw = String((q && q.text) || "").trim();
    if (x.times === false) return { text: raw };
    const own = parseTimes(raw); if (own) { const r = fmtRange(own, fmt); return { text: own.label ? own.label + " " + r : r, from: own.from, to: own.to }; }
    const sh = x.shifts && x.shifts[raw.toLowerCase()]; if (sh) return { text: (raw ? raw + " " : "") + fmtRange(sh, fmt), from: sh.from, to: sh.to };
    if (AVAIL_RE.test(raw) || /^\d+(\.\d+)? h$/.test(raw)) {
      const ph = st && st.hours ? parseTimes(st.hours) : null; if (ph) return { text: (/ h$/.test(raw) ? raw + " · " : "") + fmtRange(ph, fmt), from: ph.from, to: ph.to };
      const u = x.usual; if (u && u.from != null) return { text: (/ h$/.test(raw) ? raw + " · " : "") + fmtRange(u, fmt) + "*", from: u.from, to: u.to, assumed: true };
    }
    const half = x.usual && x.usual.from != null && /^(am|morning|pm|afternoon|arvo)$/i.test(raw) ? (/^(am|morning)$/i.test(raw) ? { from: x.usual.from, to: Math.min(x.usual.to, 720) } : { from: Math.max(x.usual.from, 720), to: x.usual.to }) : null;
    if (half && half.to > half.from) return { text: raw + " " + fmtRange(half, fmt) + "*", from: half.from, to: half.to, assumed: true };
    return { text: raw };
  }
  /** 3.362.0: the roster with casuals included (rostered staff first), left out ("exclude") or alone ("only") (pure) */
  function filterStaff(roster, mode) {
    const all = roster.staff || [], staff = all.filter((x) => !x.casual).concat(all.filter((x) => x.casual)).filter((x) => (mode === "exclude" ? !x.casual : mode === "only" ? x.casual : true));
    const ix = new Map(staff.map((x, i) => [x.name, i])), days = {}, ord = (a, b) => ix.get(a.name) - ix.get(b.name);
    for (const [d, v] of Object.entries(roster.days || {})) days[d] = { on: v.on.filter((q) => ix.has(q.name)).sort(ord), off: v.off.filter((q) => ix.has(q.name)).sort(ord) };
    return Object.assign({}, roster, { staff, days });
  }
  const isCas = (roster, name) => { const x = (roster.staff || []).find((y) => y.name === name); return !!(x && x.casual); };
  /** who goes in a day cell: lines that fit `cap`, else the first ones + "+k more" */
  function cellPlan(day, cap, opts) {
    const o = opts || {}, on = (day && day.on) || [], cas = o.casual || (() => false), off = o.showOff && day && day.off && day.off.length ? day.off.filter((q) => !cas(q.name)) : [];   // a casual's "no" is not leave
    const offLine = off.length ? "Off: " + off.map((q) => q.name + (q.text && q.text !== "Off" ? " (" + q.text + ")" : "")).join(", ") : "", offShort = off.length ? "Off: " + off.map((q) => q.name).join(", ") : "";
    const room = Math.max(1, cap - (offLine ? 1 : 0));
    const lines = on.length <= room ? on : on.slice(0, Math.max(0, room - 1));
    return { lines: lines.map((q) => Object.assign({ name: q.name, text: q.text }, cas(q.name) ? { casual: true } : {})), more: on.length - lines.length, off: offLine, offShort };
  }
  /* ---- vector pieces (pcpath.js sub-paths: corners with their handles on them) */
  const P = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y, smooth: false });
  const rectSub = (x, y, w, h) => ({ closed: true, op: "add", pts: [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)] });
  const lineSub = (x1, y1, x2, y2) => ({ closed: false, op: "add", pts: [P(x1, y1), P(x2, y2)] });
  function circleSub(cx, cy, r) {
    const k = 0.5523 * r, a = (x, y, ix, iy, ox, oy) => ({ x, y, ix, iy, ox, oy, smooth: true });
    return { closed: true, op: "add", pts: [a(cx, cy - r, cx - k, cy - r, cx + k, cy - r), a(cx + r, cy, cx + r, cy - k, cx + r, cy + k), a(cx, cy + r, cx + k, cy + r, cx - k, cy + r), a(cx - r, cy, cx - r, cy + k, cx - r, cy - k)] };
  }
  /** the pages of a roster: a month each (month), or a week each × as many staff as fit (week) */
  function planPages(roster, o, perPage) {
    const ws = o.weekStart == null ? 1 : o.weekStart;
    if (o.layout === "person") {   // 3.362.0: a page per person per month, a Contents page first
      const who = o.only ? roster.staff.filter((x) => x.name === o.only) : roster.staff, months = monthsIn(roster.from, roster.to), out = [];
      if (who.length > 1 && o.index !== false) out.push({ kind: "index", from: roster.from, to: roster.to, name: "Contents" });
      who.forEach((st) => months.forEach(({ y, m }) => { const a = `${y}-${pad(m)}-01`, e = ofD(new Date(Date.UTC(y, m, 0))); out.push({ kind: "person", staff: st, y, m, from: a < roster.from ? roster.from : a, to: e > roster.to ? roster.to : e, name: `${st.name} - ${MONTHS[m - 1]} ${y}` }); }));
      return out;
    }
    if (o.layout === "week") {
      const staff = roster.staff || [], n = Math.max(1, perPage || staff.length || 1), chunks = []; for (let i = 0; i < Math.max(1, staff.length); i += n) chunks.push(staff.slice(i, i + n));
      const out = []; weeksIn(roster.from, roster.to, ws).forEach((w) => chunks.forEach((c, k) => { const a = w < roster.from ? roster.from : w, e = addDays(w, 6), b = e > roster.to ? roster.to : e;
        out.push({ kind: "week", start: w, from: a, to: b, staff: c, name: `Week of ${dayOf(w)} ${MONTHS[monOf(w) - 1].slice(0, 3)} ${yearOf(w)}` + (chunks.length > 1 ? ` (${k + 1}/${chunks.length})` : "") }); }));
      return out;
    }
    return monthsIn(roster.from, roster.to).map(({ y, m }) => { const a = `${y}-${pad(m)}-01`, e = ofD(new Date(Date.UTC(y, m, 0))); return { kind: "month", y, m, from: a < roster.from ? roster.from : a, to: e > roster.to ? roster.to : e, name: `${MONTHS[m - 1]} ${y}` }; });
  }
  /** the page's areas in px (k = px per mm): margins, the header (logo + title), the grid, the legend */
  function geometry(W, H, k, o) {
    const m = 10 * k, hh = Math.max(14 * k, Math.min(26 * k, H * 0.11)), logoW = o.logo ? Math.min(hh * 2.4, W * 0.28) : 0;
    const lg = o.legendRows ? o.legendRows * 6.5 * k + 2 * k : 0;
    return { m, hh, logo: { x: m, y: m, w: logoW, h: hh }, textX: m + (logoW ? logoW + 6 * k : 0), grid: { x: m, y: m + hh + 5 * k, w: W - 2 * m, h: H - 2 * m - hh - 5 * k - lg - (lg ? 3 * k : 0) }, legend: { x: m, y: H - m - lg, w: W - 2 * m, h: lg }, panel: { x: m * 0.5, y: m * 0.5, w: W - m, h: H - m } };
  }
  const INK = "#1f2933", MUTED = "#6b7280", LINE = "#c5cad3", OUT = "#eef0f3", WEEKEND = "#f6f7f9", OFFBG = "#fbeaea";
  const T = (name, group, str, x, y, size, extra) => Object.assign({ type: "text", name, group, str, x: Math.round(x), y: Math.round(y), size: Math.max(6, Math.round(size)), font: "Segoe UI", weight: 400, italic: false, color: INK, align: "left", leading: 1.22 }, extra || {});
  const SH = (name, group, subs, extra) => Object.assign({ type: "shape", name, group, subs, fill: "#000000", fillOn: true, stroke: "#000000", strokeW: 0, strokeOn: false, opacity: 1 }, extra || {});
  /** the header + panel + legend every page has */
  function frame(pg, roster, o, G, k, W, H, measure, out) {
    if (o.panel !== false) out.push(Object.assign(SH("Panel", "Header", [rectSub(G.panel.x, G.panel.y, G.panel.w, G.panel.h)], { fill: "#ffffff", opacity: o.panelOpacity == null ? 0.93 : o.panelOpacity })));
    if (o.logo) out.push({ type: "image", role: "logo", name: "Logo", group: "Header", box: G.logo });
    const tsize = G.hh * 0.42, maxW = W - G.m - G.textX;
    out.push(T("Title", "Header", fitText1(o.title || "Staff availability", maxW, tsize, (s, z) => measure(s, z, 700)), G.textX, G.m + G.hh * 0.06, tsize, { weight: 700 }));
    out.push(T("Period", "Header", o.periodText || (pg.kind === "month" ? `${MONTHS[pg.m - 1]} ${pg.y}  ·  ${periodLabel(pg.from, pg.to)}` : periodLabel(pg.from, pg.to)), G.textX, G.m + G.hh * 0.06 + tsize * 1.25, G.hh * 0.22, { color: MUTED }));
    if (o.legendRows && pg.kind === "month") {
      const s = 3.4 * k, r = s * 0.36; let x = G.legend.x, y = G.legend.y + 1.5 * k;
      const lab = (st) => st.name + (st.casual ? " (casual)" : ""), items = roster.staff.map((st) => ({ st, label: lab(st) }));
      if (roster.staff.some((st) => st.casual)) items.push({ key: "○ casual = available to call in" });
      for (const it of items) { const label = it.key || it.label, w = (it.key ? 0 : r * 2 + 1.6 * k) + measure(label, s, 400) + 6 * k; if (x + w > G.legend.x + G.legend.w && x > G.legend.x) { x = G.legend.x; y += 6.5 * k; }
        if (it.key) { out.push(T("Key", "Legend", label, x, y, s, { color: MUTED, italic: true })); x += w; continue; }
        out.push(Object.assign(SH("● " + it.st.name, "Legend", [circleSub(x + r, y + s * 0.62, r)], ring(it.st, r)), { legendOf: it.st.name }));
        out.push(T(it.st.name, "Legend", label, x + r * 2 + 1.6 * k, y, s)); x += w; }
    }
  }
  /** a staff member's dot: filled, or a ring for a casual (3.362.0) */
  const ring = (st, r) => (st && st.casual ? { fill: "#ffffff", strokeOn: true, stroke: st.color, strokeW: Math.max(1.5, r * 0.5) } : { fill: st ? st.color : "#888888" });
  /** how many legend rows the staff names need across width w */
  function legendRows(staff, w, k, measure) {
    let rows = staff.length ? 1 : 0, x = 0; const s = 3.4 * k, r = s * 0.36, labels = staff.map((st) => [r * 2 + 1.6 * k, st.name + (st.casual ? " (casual)" : "")]);
    if (staff.some((st) => st.casual)) labels.push([0, "○ casual = available to call in"]);
    for (const [d, l] of labels) { const sw = d + measure(l, s, 400) + 6 * k; if (x + sw > w && x > 0) { rows++; x = 0; } x += sw; }
    return rows;
  }
  /** 🗓 a month page's layers (page px, bottom first) */
  function layoutMonth(pg, roster, opts, W, H, k, measure) {
    const o = Object.assign({ weekStart: 1, showOff: true, accent: "#2b7bd9" }, opts), ws = o.weekStart;
    const G = geometry(W, H, k, Object.assign({}, o, { legendRows: legendRows(roster.staff, W - 20 * k, k, measure) })), out = [];
    frame(pg, roster, Object.assign({}, o, { legendRows: legendRows(roster.staff, W - 20 * k, k, measure) }), G, k, W, H, measure, out);
    const weeks = monthWeeks(pg.y, pg.m, ws), gx = G.grid.x, gy = G.grid.y, cw = G.grid.w / 7, hw = 7 * k, ch = (G.grid.h - hw) / weeks.length;
    out.push(SH("Weekday band", "Calendar", [rectSub(gx, gy, G.grid.w, hw)], { fill: o.accent }));
    for (let i = 0; i < 7; i++) out.push(T(WD[(ws + i) % 7], "Calendar", WD[(ws + i) % 7], gx + cw * i + cw / 2, gy + hw * 0.2, hw * 0.56, { color: "#ffffff", weight: 700, align: "center" }));
    const inP = (d) => d >= pg.from && d <= pg.to && monOf(d) === pg.m, cell = (r, c) => ({ x: gx + cw * c, y: gy + hw + ch * r });
    const outs = [], wkd = [];
    weeks.forEach((wk, r) => wk.forEach((d, c) => { const b = cell(r, c); if (!inP(d)) outs.push(rectSub(b.x, b.y, cw, ch)); else if (wdayOf(d) === 0 || wdayOf(d) === 6) wkd.push(rectSub(b.x, b.y, cw, ch)); }));
    if (wkd.length) out.push(SH("Weekends", "Calendar", wkd, { fill: WEEKEND }));
    if (outs.length) out.push(SH("Days outside the period", "Calendar", outs, { fill: OUT }));
    const ln = []; for (let r = 0; r <= weeks.length; r++) ln.push(lineSub(gx, gy + hw + ch * r, gx + G.grid.w, gy + hw + ch * r)); for (let c = 0; c <= 7; c++) ln.push(lineSub(gx + cw * c, gy + hw, gx + cw * c, gy + hw + ch * weeks.length));
    out.push(SH("Grid lines", "Calendar", ln, { fillOn: false, strokeOn: true, stroke: LINE, strokeW: Math.max(1, 0.3 * k) }));
    let assumedAny = false; const dots = {}, pd = 1.6 * k, nsz = Math.min(ch * 0.17, 5 * k, cw * 0.2), sMinP = 1.9 * k, sMaxP = Math.min(3.3 * k, nsz * 0.8);
    // 3.362.0: ONE text size for the page - the busiest day's (not below 1.9 mm; a day still busier says "+k more") - so cells match
    let sPage = sMaxP; weeks.forEach((wk) => wk.forEach((d) => { if (!inP(d)) return; const day = roster.days[d] || { on: [], off: [] }, n = day.on.length + (o.showOff && day.off.some((q) => !isCas(roster, q.name)) ? 1 : 0); if (n) sPage = Math.min(sPage, (ch - pd * 0.7 - nsz * 1.3 - pd * 0.6) / (n * 1.22)); }));
    sPage = Math.max(sMinP, sPage);
    weeks.forEach((wk, r) => wk.forEach((d, c) => {
      if (monOf(d) !== pg.m) return;
      const b = cell(r, c), on = inP(d); out.push(T(String(dayOf(d)), "Days", String(dayOf(d)), b.x + pd, b.y + pd * 0.7, nsz, { weight: 700, color: on ? INK : "#a0a7b1", day: d }));
      if (!on) return;
      const day = roster.days[d] || { on: [], off: [] }, top = b.y + pd * 0.7 + nsz * 1.3, avail = b.y + ch - pd * 0.6 - top;
      const n = day.on.length + (o.showOff && day.off.some((q) => !isCas(roster, q.name)) ? 1 : 0); if (!n || avail <= 0) return;
      const sMin = sMinP; let s = sPage;
      const cap = Math.max(1, Math.floor(avail / (s * 1.22))), plan = cellPlan(day, cap, Object.assign({}, o, { casual: (nm) => isCas(roster, nm) })), r0 = s * 0.33, tx = b.x + pd + r0 * 2 + 1.1 * k, maxW = b.x + cw - pd * 0.7 - tx;
      const lineOf = (q) => { const tt = timeText(q, roster.staff.find((x) => x.name === q.name), o); if (tt.assumed) assumedAny = true; return q.name + (tt.text ? " · " + tt.text : ""); };
      const widest = Math.max(1, ...plan.lines.map((q) => measure(lineOf(q), s, 400))); if (widest > maxW) s = Math.max(sMin, s * maxW / widest);
      const strs = plan.lines.map((q) => fitText1(lineOf(q), maxW, s, (t, z) => measure(t, z, 400))); if (plan.more > 0) strs.push(`+${plan.more} more`);
      if (strs.length) out.push(T("Who's on " + d, "Who's on", strs.join("\n"), tx, top, s, { day: d }));
      plan.lines.forEach((q, i) => { const st = roster.staff.find((x) => x.name === q.name); (dots[q.name] = dots[q.name] || { st, color: st ? st.color : o.accent, subs: [], r: r0 }).subs.push(circleSub(b.x + pd + r0, top + s * 1.22 * i + s * 0.58, r0)); });
      const ow = cw - pd * 1.7, om = (t, z) => measure(t, z, 400), offStr = plan.off && (om(plan.off, s * 0.92) <= ow ? plan.off : plan.offShort);   // the reasons dropped before the names are cut
      if (plan.off) out.push(T("Off " + d, "Who's on", fitText1(offStr, ow, s * 0.92, om), b.x + pd, top + s * 1.22 * strs.length, s * 0.92, { italic: true, color: MUTED, day: d }));
    }));
    for (const [name, v] of Object.entries(dots)) out.push(SH("● " + name + " - days", "Who's on", v.subs, v.st ? ring(v.st, v.r) : { fill: v.color }));
    if (assumedAny) out.push(T("Times key", "Legend", "* usual hours - the sheet gave no times for that day", G.legend.x + G.legend.w, G.legend.y + G.legend.h - 3.2 * k, 2.6 * k, { color: MUTED, italic: true, align: "right" }));
    return { layers: out, geo: G };
  }
  /** 👤 one person's month (3.362.0): their name as the title, the weekday band in their colour, their shift big in each day */
  function layoutPerson(pg, roster, opts, W, H, k, measure) {
    const o = Object.assign({ weekStart: 1, showOff: true, accent: "#2b7bd9" }, opts), ws = o.weekStart, st = pg.staff, out = [];
    const G = geometry(W, H, k, Object.assign({}, o, { legendRows: 1 }));
    frame(pg, roster, Object.assign({}, o, { title: st.name + (st.casual ? " (casual)" : ""), legendRows: 0, periodText: `${o.title || "Staff availability"}  ·  ${MONTHS[pg.m - 1]} ${pg.y}  ·  ${periodLabel(pg.from, pg.to)}` }), G, k, W, H, measure, out);
    const weeks = monthWeeks(pg.y, pg.m, ws), gx = G.grid.x, gy = G.grid.y, cw = G.grid.w / 7, hw = 7 * k, ch = (G.grid.h - hw) / weeks.length;
    out.push(SH("Weekday band", "Calendar", [rectSub(gx, gy, G.grid.w, hw)], { fill: st.color }));
    for (let i = 0; i < 7; i++) out.push(T(WD[(ws + i) % 7], "Calendar", WD[(ws + i) % 7], gx + cw * i + cw / 2, gy + hw * 0.2, hw * 0.56, { color: "#ffffff", weight: 700, align: "center" }));
    const inP = (d) => d >= pg.from && d <= pg.to && monOf(d) === pg.m, cell = (r, c) => ({ x: gx + cw * c, y: gy + hw + ch * r });
    const mine = (d) => { const x = roster.days[d] || { on: [], off: [] }; return { on: x.on.find((q) => q.name === st.name), off: x.off.find((q) => q.name === st.name) }; };
    const onS = [], offS = [], outS = []; let nOn = 0, nOff = 0, nNone = 0;
    weeks.forEach((wk, r) => wk.forEach((d, c) => { const b = cell(r, c); if (!inP(d)) { outS.push(rectSub(b.x, b.y, cw, ch)); return; } const v = mine(d); if (v.on) { onS.push(rectSub(b.x, b.y, cw, ch)); nOn++; } else if (v.off) { if (!st.casual) offS.push(rectSub(b.x, b.y, cw, ch)); nOff++; } else nNone++; }));
    if (onS.length) out.push(SH("Days on", "Calendar", onS, { fill: st.color, opacity: 0.14 }));
    if (offS.length) out.push(SH("Off / leave", "Calendar", offS, { fill: OFFBG }));
    if (outS.length) out.push(SH("Days outside the period", "Calendar", outS, { fill: OUT }));
    const ln = []; for (let r = 0; r <= weeks.length; r++) ln.push(lineSub(gx, gy + hw + ch * r, gx + G.grid.w, gy + hw + ch * r)); for (let c = 0; c <= 7; c++) ln.push(lineSub(gx + cw * c, gy + hw, gx + cw * c, gy + hw + ch * weeks.length));
    out.push(SH("Grid lines", "Calendar", ln, { fillOn: false, strokeOn: true, stroke: LINE, strokeW: Math.max(1, 0.3 * k) }));
    const pd = 1.6 * k, nsz = Math.min(ch * 0.17, 5 * k, cw * 0.2); let mins = 0, assumedAny = false;
    weeks.forEach((wk, r) => wk.forEach((d, c) => {
      if (monOf(d) !== pg.m) return;
      const b = cell(r, c), on = inP(d); out.push(T(String(dayOf(d)), "Days", String(dayOf(d)), b.x + pd, b.y + pd * 0.7, nsz, { weight: 700, color: on ? INK : "#a0a7b1", day: d }));
      if (!on) return;
      const v = mine(d); if (!v.on && !(v.off && o.showOff)) return;
      const tt = v.on ? timeText(v.on, st, o) : null; if (tt && tt.from != null && tt.to != null) mins += ((tt.to - tt.from) + 1440) % 1440 || 0; if (tt && tt.assumed) assumedAny = true;   // a night shift (10pm–6am) runs past midnight
      const str = v.on ? tt.text || "Available" : st.casual ? "Unavailable" : v.off.text || "Off", maxW = cw - 2 * pd; let z = Math.min(ch * 0.26, 7 * k); const w = measure(str, z, 700); if (w > maxW) z = Math.max(2 * k, z * maxW / w);
      out.push(T((v.on ? "On " : "Off ") + d, "Who's on", fitText1(str, maxW, z, (t, q) => measure(t, q, 700)), b.x + cw / 2, b.y + ch * 0.58 - z / 2, z, { align: "center", weight: v.on ? 700 : 400, italic: !v.on, color: v.on ? INK : st.casual ? MUTED : "#b03a3a", day: d }));
    }));
    const hrs = mins ? `  ·  ${Math.round(mins / 6) / 10} h` : "", star = assumedAny ? "   (* usual hours - the sheet gave no times)" : "";
    out.push(T("Summary", "Legend", st.casual ? `${st.name} (casual): available ${nOn} day${nOn === 1 ? "" : "s"}${hrs}  ·  unavailable ${nOff}${nNone ? `  ·  ${nNone} not given` : ""}  ·  ${periodLabel(pg.from, pg.to)}${star}` : `${st.name}: ${nOn} day${nOn === 1 ? "" : "s"} on${hrs}  ·  ${nOff} off / leave${nNone ? `  ·  ${nNone} not given` : ""}  ·  ${periodLabel(pg.from, pg.to)}${star}`, G.legend.x, G.legend.y + 1.5 * k, 3.4 * k, { color: MUTED }));
    return { layers: out, geo: G, counts: { on: nOn, off: nOff, none: nNone, minutes: mins } };
  }
  /** the Contents page (3.362.0): every person with their colour and their page numbers, in columns */
  function layoutIndex(pg, roster, opts, W, H, k, measure, pages) {
    const o = Object.assign({ accent: "#2b7bd9" }, opts), out = [], G = geometry(W, H, k, Object.assign({}, o, { legendRows: 0 }));
    frame(pg, roster, Object.assign({}, o, { legendRows: 0, periodText: `Contents  ·  ${periodLabel(roster.from, roster.to)}  ·  ${roster.staff.length} staff` }), G, k, W, H, measure, out);
    const list = [], P = pages || []; roster.staff.forEach((st) => { const nums = P.map((x, i) => (x.kind === "person" && x.staff.name === st.name ? i + 1 : 0)).filter(Boolean); if (nums.length) list.push({ st, nums }); });
    const z = 4.4 * k, rowH = z * 1.9, perCol = Math.max(1, Math.floor(G.grid.h / rowH)), cols = Math.min(4, Math.ceil(list.length / perCol)), colW = Math.min(G.grid.w / Math.max(1, cols), 140 * k), r0 = z * 0.38;
    out.push(SH("Contents band", "Calendar", [rectSub(G.grid.x, G.grid.y - 2.5 * k, G.grid.w, 0.6 * k)], { fill: o.accent }));
    list.forEach((e, i) => {
      const c = Math.floor(i / perCol), r = i % perCol, x = G.grid.x + colW * c, y = G.grid.y + rowH * r + rowH * 0.2;
      const pgs = e.nums.length > 1 ? `pages ${e.nums[0]}–${e.nums[e.nums.length - 1]}` : `page ${e.nums[0]}`, pw = measure(pgs, z * 0.86, 400);
      out.push(Object.assign(SH("● " + e.st.name, "Calendar", [circleSub(x + r0, y + z * 0.6, r0)], ring(e.st, r0))));
      out.push(T(e.st.name, "Calendar", fitText1(e.st.name + (e.st.casual ? " (casual)" : ""), colW - pw - r0 * 2 - 9 * k, z, (t, q) => measure(t, q, 700)), x + r0 * 2 + 2 * k, y, z, { weight: 700 }));
      out.push(T("Pages " + e.st.name, "Calendar", pgs, x + colW - 4 * k, y + z * 0.12, z * 0.86, { align: "right", color: MUTED }));
    });
    return { layers: out, geo: G };
  }
  /** how many staff rows fit a week page */
  function weekCapacity(W, H, k, o) { const G = geometry(W, H, k, o); return Math.max(3, Math.floor((G.grid.h - 10 * k) / (6.5 * k))); }
  /** 📋 a week page's layers: staff down, the 7 days across */
  function layoutWeek(pg, roster, opts, W, H, k, measure) {
    const o = Object.assign({ showOff: true, accent: "#2b7bd9" }, opts), G = geometry(W, H, k, o), out = [];
    frame(pg, roster, o, G, k, W, H, measure, out);
    const staff = pg.staff || roster.staff, gx = G.grid.x, gy = G.grid.y, nw = G.grid.w * 0.22, cw = (G.grid.w - nw) / 7, hw = 10 * k, rh = Math.min(18 * k, (G.grid.h - hw) / Math.max(1, staff.length));
    const days = Array.from({ length: 7 }, (_, i) => addDays(pg.start, i)), inP = (d) => d >= pg.from && d <= pg.to;
    out.push(SH("Header band", "Calendar", [rectSub(gx, gy, G.grid.w, hw)], { fill: o.accent }));
    out.push(T("Staff", "Calendar", "Staff", gx + 2 * k, gy + hw * 0.28, hw * 0.4, { color: "#ffffff", weight: 700 }));
    days.forEach((d, i) => out.push(T(WD[wdayOf(d)] + " " + d, "Calendar", `${WD[wdayOf(d)]}\n${dayOf(d)} ${MONTHS[monOf(d) - 1].slice(0, 3)}`, gx + nw + cw * i + cw / 2, gy + hw * 0.1, hw * 0.36, { color: "#ffffff", weight: 700, align: "center", leading: 1.12 })));
    const zebra = [], offs = [], outs = [];
    staff.forEach((st, r) => { const y = gy + hw + rh * r; if (r % 2) zebra.push(rectSub(gx, y, G.grid.w, rh)); days.forEach((d, i) => { const x = gx + nw + cw * i; if (!inP(d)) outs.push(rectSub(x, y, cw, rh)); else if (!st.casual && (roster.days[d] || { off: [] }).off.some((q) => q.name === st.name)) offs.push(rectSub(x, y, cw, rh)); }); });
    if (zebra.length) out.push(SH("Rows", "Calendar", zebra, { fill: WEEKEND }));
    if (offs.length) out.push(SH("Off / leave", "Calendar", offs, { fill: OFFBG }));
    if (outs.length) out.push(SH("Days outside the period", "Calendar", outs, { fill: OUT }));
    const ln = [], bottom = gy + hw + rh * staff.length; for (let r = 0; r <= staff.length; r++) ln.push(lineSub(gx, gy + hw + rh * r, gx + G.grid.w, gy + hw + rh * r));
    ln.push(lineSub(gx, gy + hw, gx, bottom)); for (let c = 0; c <= 7; c++) ln.push(lineSub(gx + nw + cw * c, gy + hw, gx + nw + cw * c, bottom));
    out.push(SH("Grid lines", "Calendar", ln, { fillOn: false, strokeOn: true, stroke: LINE, strokeW: Math.max(1, 0.3 * k) }));
    const firstCas = staff.findIndex((st) => st.casual); if (firstCas > 0) out.push(SH("Casuals line", "Calendar", [lineSub(gx, gy + hw + rh * firstCas, gx + G.grid.w, gy + hw + rh * firstCas)], { fillOn: false, strokeOn: true, stroke: MUTED, strokeW: Math.max(2, 0.6 * k) }));
    let assumedAny = false; const s0 = Math.max(1.8 * k, Math.min(4.2 * k, rh * 0.34)), dotR = s0 * 0.36;
    staff.forEach((st, r) => {
      const y = gy + hw + rh * r, ty = y + (rh - s0) / 2;
      out.push(Object.assign(SH("● " + st.name, "Who's on", [circleSub(gx + 2 * k + dotR, y + rh / 2, dotR)], ring(st, dotR))));
      out.push(T(st.name, "Who's on", fitText1(st.name + (st.casual ? " (casual)" : ""), nw - 4 * k - dotR * 2 - 1.4 * k, s0, (t, z) => measure(t, z, 700)), gx + 2 * k + dotR * 2 + 1.4 * k, ty, s0, { weight: 700 }));
      days.forEach((d, i) => {
        if (!inP(d)) return; const day = roster.days[d] || { on: [], off: [] }, on = day.on.find((q) => q.name === st.name), off = day.off.find((q) => q.name === st.name);
        if (!on && !(off && o.showOff)) return;
        const tt = on ? timeText(on, st, o) : null; if (tt && tt.assumed) assumedAny = true;
        const str = on ? tt.text || (st.casual ? "Available" : "✓") : st.casual ? "Unavailable" : off.text || "Off", maxW = cw - 2 * k; let s = s0; const w = measure(str, s, 400); if (w > maxW) s = Math.max(1.8 * k, s * maxW / w);
        out.push(T(st.name + " " + d, "Who's on", fitText1(str, maxW, s, (t, z) => measure(t, z, 400)), gx + nw + cw * i + cw / 2, y + (rh - s) / 2, s, { align: "center", color: on ? INK : st.casual ? MUTED : "#b03a3a", italic: !on, day: d }));
      });
    });
    out.push(T("Key", "Legend", "✓ available   ·   shaded red = off / leave   ·   grey = outside the period" + (staff.some((st) => st.casual) ? "   ·   ○ casual = available to call in" : "") + (assumedAny ? "   ·   * usual hours - the sheet gave no times" : ""), gx, Math.min(H - G.m - 4 * k, bottom + 3 * k), 2.6 * k, { color: MUTED }));
    return { layers: out, geo: G };
  }
  const pure = { parseTimes, fmtTime, fmtRange, parseShifts, timeText, filterStaff, INK, MONTHS, WD, addDays, wdayOf, monthsIn, weeksIn, monthWeeks, periodLabel, fitText1, cellPlan, planPages, geometry, legendRows, layoutMonth, layoutWeek, layoutPerson, layoutIndex, weekCapacity, rectSub, lineSub, circleSub };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const busyRun = (label, fn) => (root.H3Busy && root.H3Busy.task ? root.H3Busy.task(label, fn) : fn());
  const loadImg = (src) => new Promise((ok) => { if (!src) { ok(null); return; } const i = new root.Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function install(E) {
    const { S, doc, say } = E, D = E.D || root.PCDoc, Q = root.PCPath;
    if (!E.ui || !E.ui.addCmd || !doc || E.roster) return;
    const ctxM = (E.newCanvas ? E.newCanvas(8, 8) : doc.createElement("canvas")).getContext("2d");
    const FONT = (D && D.FONT_STACK && D.FONT_STACK["Segoe UI"]) || "'Segoe UI', system-ui, sans-serif";
    const measure = (s, z, w) => { ctxM.font = `${w || 400} ${Math.max(1, z)}px ${FONT}`; return ctxM.measureText(String(s)).width; };
    let last = null;   // {file, buf, roster, sheet, sheets}
    async function read(file, buf, q) {
      const u = "/api/roster/read?" + new URLSearchParams(Object.assign({ name: file.name || "roster.xlsx" }, q || {})).toString();
      const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: buf });
      const j = await r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })); if (!j.ok) throw new Error(j.error || "the spreadsheet could not be read");
      last = { file, buf, roster: j.roster, sheet: j.sheet, sheets: j.sheets || [], casualSheet: j.casualSheet || "", preview: j.preview }; return last;
    }
    /** the pictures to choose a logo / background from: the References docker, saved business profiles' logos */
    async function sources() {
      const refs = []; try { (root.H3Refs ? root.H3Refs.images() : []).forEach((x) => { if (x && x.url) refs.push({ label: "🖼 " + (x.name || "reference"), url: x.url }); }); } catch (e) { /* none */ }
      const biz = []; try { const j = await (await root.fetch("/api/business/profiles")).json(); (j.profiles || []).forEach((p) => { if (p.logo_url) biz.push({ label: "🏢 " + (p.company || p.name || "business") + " logo", url: p.logo_url, colour: (p.colours || p.colors || [])[0] }); }); } catch (e) { /* none */ }
      return { refs, biz };
    }
    /** BUILD: the pages, each its layers (one undo step a page), then the PDF if asked */
    async function build(roster0, o) {
      let roster = roster0;
      if (!E.pages || !root.PCPages) throw new Error("the editor's pages are not here (pcpages.js)");
      const CP = root.PCPages, spec = CP.cleanPage({ preset: o.preset || "A4", orient: o.orient || "landscape", dpi: o.dpi || 150 }), px = CP.pagePx(spec), W = px.w, H = px.h, k = spec.dpi / 25.4;
      roster = filterStaff(roster, o.casuals);   // 3.362.0: casuals included (after the rostered staff), left out, or alone
      if (!roster.staff.length) throw new Error(o.casuals === "only" ? "there are no casuals in this sheet" : "there is nobody to show");
      const [logo, bgImg] = await Promise.all([loadImg(o.logo), loadImg(o.bgPicture)]);
      const oo = Object.assign({}, o, { logo: !!logo });
      const pages = planPages(roster, oo, o.layout === "week" ? weekCapacity(W, H, k, oo) : 0);
      if (!pages.length) throw new Error("the period has no days");
      if (pages.length > 120) throw new Error(`that is ${pages.length} pages - pick a shorter period`);
      const compact = pages.length > 12;   // 3.362.0: many pages - Panel + Logo painted into the Calendar layer (every layer is a page-sized canvas)
      E.pages.newDocument(spec, pages.length, o.title || "Staff calendar");
      for (let i = 0; i < pages.length; i++) {
        const pg = pages[i]; E.pages.go(i); E.pages.rename(i, pg.name);
        const bg = S.layers[0], g = bg.canvas.getContext("2d"); g.fillStyle = o.bgColor || "#ffffff"; g.fillRect(0, 0, W, H);
        if (bgImg) { const iw = bgImg.naturalWidth, ih = bgImg.naturalHeight, s = Math.max(W / iw, H / ih); g.drawImage(bgImg, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); }
        bg.name = "Background"; bg.ver = (bg.ver || 0) + 1;
        const lo = Object.assign({}, oo, { panelOpacity: bgImg ? 0.92 : o.bgColor && !/^#?f{3,6}$/i.test(o.bgColor) ? 0.95 : 1 });
        const lay = pg.kind === "index" ? layoutIndex(pg, roster, lo, W, H, k, measure, pages) : (pg.kind === "person" ? layoutPerson : pg.kind === "week" ? layoutWeek : layoutMonth)(pg, roster, lo, W, H, k, measure);
        addLayers(lay.layers, logo, `📅 ${pg.name}`, compact);
      }
      E.pages.go(0); try { E.pages.showPanel(); } catch (e) { /* fine */ }
      if (!S.userView && E.fitView) E.fitView();
      say(`📅 ${pages.length} page${pages.length > 1 ? "s" : ""} (${o.layout === "person" ? "a person a month" + (pages[0].kind === "index" ? ", Contents first" : "") : o.layout === "week" ? "a week each" : "a month each"}), ${o.layout === "person" && o.only ? o.only : roster.staff.length + " staff"}, ${periodLabel(roster.from, roster.to)} - every page editable; ⤓ Export… or 📄 Make the PDF`);
      if (o.pdf && E.dtpOut && E.dtpOut.exportDoc) await E.dtpOut.exportDoc("pdf", { name: (o.title || "Staff calendar") + " " + roster.from + " to " + roster.to });
      return { pages: pages.map((p) => p.name), size: [W, H], dpi: spec.dpi };
    }
    /** 3.371.0: 👤 a PDF each - every person's own document made, exported and closed in turn, then one .zip of the PDFs downloaded.
        -> {people, files: [names], zip} */
    async function buildEach(roster0, o, progress) {
      const who = filterStaff(roster0, o.casuals).staff.map((x) => x.name);
      if (!who.length) throw new Error(o.casuals === "only" ? "there are no casuals in this sheet" : "there is nobody to show");
      if (!E.dtpOut || !E.dtpOut.exportDoc) throw new Error("the PDF export (pcdtpout.js) is not here");
      const files = [], base = o.title || "Staff availability";
      for (let i = 0; i < who.length; i++) {
        const name = who[i], stem = `${base} - ${name} ${roster0.from} to ${roster0.to}`;
        if (progress) progress(i, who.length, name);
        await build(roster0, Object.assign({}, o, { layout: "person", only: name, pdf: false, title: base }));
        const r = await E.dtpOut.exportDoc("pdf", { name: stem, download: false, keepBytes: true });
        const live = E.docs && E.docs.list().find((x) => x.live); if (live) { try { E.docs.closeNow(live.id); } catch (e) { /* fine */ } }
        if (!r || !r.bytes) throw new Error(`the PDF for ${name} could not be made`);
        files.push({ name: (r.name || stem + ".pdf").replace(/[\\/:*?"<>|]/g, "_"), data: r.bytes, deflate: false });
      }
      if (!root.BgZip) await new Promise((ok, no) => { const sc = doc.createElement("script"); sc.src = "/static/bgzip.js"; sc.onload = ok; sc.onerror = () => no(new Error("could not load the zip maker")); doc.head.appendChild(sc); });
      const zip = await root.BgZip.zipAsync(files), zname = `${base} - ${who.length} people ${roster0.from} to ${roster0.to}.zip`.replace(/[\\/:*?"<>|]/g, "_");
      const a = doc.createElement("a"); a.href = root.URL.createObjectURL(new root.Blob([zip], { type: "application/zip" })); a.download = zname; doc.body.appendChild(a); a.click();
      setTimeout(() => { root.URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      say(`📅 ${who.length} PDFs - one each (${who.slice(0, 4).join(", ")}${who.length > 4 ? " …" : ""}) - downloaded as ${zname}; each is in the project's dtp folder too`);
      return { people: who, files: files.map((f) => f.name), zip: zname, size: zip.length };
    }
    /** the calendar body (every piece not in the Header) drawn into ONE canvas - paths from their sub-paths, texts line by line */
    function paintBody(g, list) {
      for (const d of list) {
        if (d.type === "shape") {
          g.save(); g.globalAlpha = d.opacity == null ? 1 : d.opacity; g.beginPath();
          for (const sb of d.subs) { const P0 = sb.pts[0]; g.moveTo(P0.x, P0.y); for (let i = 1; i <= sb.pts.length - (sb.closed ? 0 : 1); i++) { const a = sb.pts[i - 1], q = sb.pts[i % sb.pts.length]; if (a.ox === a.x && a.oy === a.y && q.ix === q.x && q.iy === q.y) g.lineTo(q.x, q.y); else g.bezierCurveTo(a.ox, a.oy, q.ix, q.iy, q.x, q.y); } if (sb.closed) g.closePath(); }
          if (d.fillOn) { g.fillStyle = d.fill; g.fill(); }
          if (d.strokeOn && d.strokeW > 0) { g.strokeStyle = d.stroke; g.lineWidth = d.strokeW; g.lineCap = "square"; g.stroke(); }
          g.restore();
        } else if (d.type === "text") {
          g.save(); g.font = `${d.italic ? "italic " : ""}${d.weight || 400} ${d.size}px ${FONT}`; g.fillStyle = d.color; g.textAlign = d.align || "left"; g.textBaseline = "top";
          String(d.str).split("\n").forEach((ln, i) => g.fillText(ln, d.x, d.y + i * d.size * (d.leading || 1.2))); g.restore();
        }
      }
    }
    /** the page's layers: the Header pieces as their own layers (Panel, Logo, Title, Period), the rest as one Calendar layer - ONE undo step */
    function addLayers(listAll, logo, label, compact) {
      const flat = (d) => compact && (d.name === "Panel" || d.type === "image");   // compact: these go into the Calendar layer
      const made = [], list = listAll.filter((d) => d.group === "Header" && !flat(d)), body = listAll.filter((d) => d.group !== "Header" || (compact && d.name === "Panel"));
      for (const d of list) {
        let L;
        if (d.type === "text") { L = E.makeLayer(d.name, S.w, S.h, "text"); L.text = Object.assign({}, D.TEXT_DEFAULT, { str: d.str, x: d.x, y: d.y, size: d.size, font: d.font, weight: d.weight, italic: d.italic, color: d.color, align: d.align, leading: d.leading }); }
        else if (d.type === "shape") { L = E.makeLayer(d.name, S.w, S.h, "shape"); L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: d.subs }, fill: d.fill, fillOn: d.fillOn, stroke: d.stroke, strokeW: d.strokeW, strokeOn: d.strokeOn, dash: false }); if (Q && Q.syncShape) Q.syncShape(L.shape); L.opacity = d.opacity == null ? 1 : d.opacity; }
        else if (d.type === "image") { if (!logo) continue; L = E.makeLayer(d.name, S.w, S.h, "pixel"); const b = d.box, iw = logo.naturalWidth, ih = logo.naturalHeight, s = Math.min(b.w / iw, b.h / ih); L.canvas.getContext("2d").drawImage(logo, b.x, b.y + (b.h - ih * s) / 2, iw * s, ih * s); }
        if (!L) continue;
        if (D.rasterize && L.type !== "pixel") D.rasterize(L);
        made.push(L);
      }
      const panelL = made.find((L) => L.name === "Panel"), Cal = E.makeLayer("Calendar", S.w, S.h, "pixel"), cg = Cal.canvas.getContext("2d"); paintBody(cg, body); Cal.ver = 1;
      const lg = compact && logo && listAll.find((d) => d.type === "image"); if (lg) { const b = lg.box, iw = logo.naturalWidth, ih = logo.naturalHeight, s = Math.min(b.w / iw, b.h / ih); cg.drawImage(logo, b.x, b.y + (b.h - ih * s) / 2, iw * s, ih * s); }
      made.splice(panelL ? made.indexOf(panelL) + 1 : 0, 0, Cal);
      E.structOp(label, () => { S.layers.push(...made); S.active = S.layers.indexOf(Cal); });
      return made.length;
    }
    /** File ▸ 📅 Staff Calendar from a Spreadsheet… */
    async function dialog() {
      const old = doc.getElementById("pcRosterDlg"); if (old) old.remove();
      const src = await sources(), saved = (E.store && E.store.get("roster", {})) || {};
      const d = doc.createElement("div"); d.id = "pcRosterDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:8%;transform:translateX(-50%);z-index:9000;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:8px;padding:12px 14px;width:min(560px,94vw);max-height:84vh;overflow:auto;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      const opt = (L, v) => L.map((x) => `<option value="${String(x.url || x[0]).replace(/"/g, "&quot;")}"${(x.url || x[0]) === v ? " selected" : ""}>${x.label || x[1]}</option>`).join("");
      const pics = src.refs.concat(src.biz);
      d.innerHTML = `<div style="font-weight:600;font-size:13px;margin-bottom:6px">📅 Staff calendar from a spreadsheet</div>
        <div style="color:#a59c8a;margin-bottom:8px">An .xlsx or .csv of who is available: staff down and dates (or Mon … Sun) across, dates down and staff across, or a row per shift / leave (Name, Date, Start, End).</div>
        <div class="kxrow"><input type="file" id="rsFile" accept=".xlsx,.csv,.tsv,.txt"><select id="rsSheet" hidden title="The sheet in the workbook"></select></div>
        <div id="rsInfo" style="min-height:18px;margin:4px 0;color:#9fd29f"></div>
        <div class="kxrow"><span style="width:62px">Period</span><input type="date" id="rsFrom"> – <input type="date" id="rsTo"> <button type="button" class="ghost" id="rsMonth" title="The month the sheet starts in">This month</button></div>
        <div class="kxrow"><span style="width:62px">Layout</span><select id="rsLayout"><option value="month">🗓 Month calendar - who is on each day (a page a month)</option><option value="week">📋 Week roster - staff × days (a page a week)</option><option value="person">👤 Per staff member - a page each a month, Contents first (easy lookup)</option></select><select id="rsOnly" title="Everyone, or one person - their own calendar to hand them" hidden><option value="">Everyone</option></select></div>
        <div class="kxrow"><span style="width:62px">Page</span><select id="rsPreset">${["A4", "A3", "Letter", "Legal", "Tabloid"].map((p) => `<option${p === (saved.preset || "A4") ? " selected" : ""}>${p}</option>`).join("")}</select><select id="rsOrient"><option value="landscape">Landscape</option><option value="portrait"${saved.orient === "portrait" ? " selected" : ""}>Portrait</option></select>
          <select id="rsDpi">${[150, 200, 300].map((x) => `<option value="${x}"${x === (+saved.dpi || 150) ? " selected" : ""}>${x} dpi</option>`).join("")}</select></div>
        <div class="kxrow"><span style="width:62px">Title</span><input id="rsTitle" style="flex:1" value="${String(saved.title || "Staff availability").replace(/"/g, "&quot;")}"></div>
        <div class="kxrow"><span style="width:62px">Logo</span><select id="rsLogo" style="flex:1"><option value="">(none)</option>${opt(pics, saved.logo)}<option value="__file">From a file…</option></select></div>
        <div class="kxrow"><span style="width:62px">Background</span><select id="rsBg" style="flex:1"><option value="">Plain colour</option>${opt(src.refs, saved.bg)}<option value="__file">From a file…</option></select><input type="color" id="rsBgCol" value="${saved.bgColor || "#ffffff"}" title="The plain colour (or round the picture)"></div>
        <div class="kxrow"><span style="width:62px">Accent</span><input type="color" id="rsAccent" value="${saved.accent || (src.biz[0] && src.biz[0].colour) || "#2b7bd9"}"> <label><input type="checkbox" id="rsMon"${saved.weekStart === 0 ? "" : " checked"}> Weeks start on Monday</label> <label><input type="checkbox" id="rsOff"${saved.showOff === false ? "" : " checked"}> Show who is off</label></div>
        <div class="kxrow"><span style="width:62px">Times</span><select id="rsTfmt" title="How times are written"><option value="12">9am–5pm</option><option value="24"${saved.timeFmt === "24" ? " selected" : ""}>09:00–17:00</option><option value="off"${saved.times === false ? " selected" : ""}>As the sheet has them</option></select>
          <label title="For an available day the sheet gives no times for (✓, yes, available) - shown with a * and a key, so it is never taken for what the sheet said"><input type="checkbox" id="rsUsualOn"${saved.usualOn === false ? "" : " checked"}> Usual hours</label> <input type="time" id="rsUsFrom" value="${saved.usFrom || "09:00"}"> – <input type="time" id="rsUsTo" value="${saved.usTo || "17:00"}"></div>
        <div class="kxrow"><span style="width:62px">Shifts</span><input id="rsShifts" style="flex:1" value="${String(saved.shiftsText || "").replace(/"/g, "&quot;")}" placeholder="your shift names, e.g. Early = 6am-2pm, Late = 2pm-10pm, AM = 9am-1pm"></div>
        <div class="kxrow"><span style="width:62px">Casuals</span><select id="rsCas" title="Casual staff - available to call in, not rostered (a Type column, '(casual)' by a name, a 'Casuals' heading row or a Casuals sheet)"><option value="">Included - after the rostered staff, ○ rings</option><option value="exclude"${saved.casuals === "exclude" ? " selected" : ""}>Left out</option><option value="only"${saved.casuals === "only" ? " selected" : ""}>Only casuals - who can I call in?</option></select></div>
        <div class="kxrow"><label><input type="checkbox" id="rsPdf"${saved.pdf === false ? "" : " checked"}> 📄 Make the PDF when it is done</label></div>
        <div id="rsErr" style="color:#ff8a8a;min-height:16px"></div>
        <div class="kxrow" style="justify-content:flex-end;gap:6px"><button class="ghost" id="rsCancel">Cancel</button><button id="rsGo" disabled>📅 Make the calendar</button></div>
        <input type="file" id="rsPick" accept="image/*" hidden>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id), err = (t) => { $("rsErr").textContent = t || ""; };
      d.querySelectorAll("input,select").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
      $("rsLayout").value = ["week", "person"].includes(saved.layout) ? saved.layout : "month";
      const onlyShow = () => { $("rsOnly").hidden = $("rsLayout").value !== "person" || !last; };
      const onlyFill = () => { const v = $("rsOnly").value; $("rsOnly").innerHTML = '<option value="">Everyone - one PDF, Contents first</option><option value="__each"' + (v === "__each" ? " selected" : "") + '>Everyone - a PDF each (one .zip)</option>' + (last ? last.roster.staff.map((x) => `<option${x.name === v ? " selected" : ""}>${x.name.replace(/</g, "&lt;")}</option>`).join("") : ""); onlyShow(); };
      $("rsLayout").addEventListener("change", onlyShow);
      const files = {};   // a picked file per select (object URL)
      const pickFor = (sel) => { sel.addEventListener("change", () => { if (sel.value !== "__file") return; const p = $("rsPick"); p.onchange = () => { const f = p.files && p.files[0]; if (!f) { sel.value = ""; return; } const u = URL.createObjectURL(f); files[sel.id] = u; const o2 = doc.createElement("option"); o2.value = u; o2.textContent = "📁 " + f.name; sel.insertBefore(o2, sel.lastElementChild); sel.value = u; p.value = ""; }; p.click(); }); };
      pickFor($("rsLogo")); pickFor($("rsBg"));
      const info = (L) => { onlyFill(); const nc = L.roster.staff.filter((x) => x.casual).length; const r = L.roster, ly = { grid: "staff down, dates across", "grid-t": "dates down, staff across", weekly: "a weekly pattern (Mon … Sun)", list: "a row per shift / leave" }[r.layout];
        $("rsInfo").textContent = `✓ ${L.file.name}${L.sheet ? " ▸ " + L.sheet : ""}: ${ly} - ${r.staff.length} staff (${r.staff.slice(0, 6).map((s) => s.name).join(", ")}${r.staff.length > 6 ? " …" : ""})${nc ? `, ${nc} casual${L.casualSheet ? ` (the "${L.casualSheet}" sheet added)` : ""}` : ""}, ${periodLabel(r.from, r.to)}${r.notes.length ? " - " + r.notes.join("; ") : ""}`; };
      const reread = async (q) => { err(""); const f = last && last.file; if (!f) return; try { await busyRun("📅 Reading the staff availability", () => read(f, last.buf, q)); info(last); $("rsGo").disabled = false; } catch (e) { err(e.message); $("rsGo").disabled = true; } };
      $("rsFile").onchange = async () => {
        const f = $("rsFile").files && $("rsFile").files[0]; if (!f) return; err("");
        try { const buf = await f.arrayBuffer(); await busyRun("📅 Reading the staff availability", () => read(f, buf, {})); }
        catch (e) { err(e.message); $("rsGo").disabled = true; return; }
        $("rsFrom").value = last.roster.from; $("rsTo").value = last.roster.to; info(last); $("rsGo").disabled = false;
        const sh = $("rsSheet"); sh.hidden = last.sheets.length < 2; sh.innerHTML = last.sheets.map((s) => `<option${s === last.sheet ? " selected" : ""}>${s}</option>`).join("");
      };
      $("rsSheet").onchange = () => reread({ sheet: $("rsSheet").value });
      const period = () => { if ($("rsFrom").value && $("rsTo").value) reread({ sheet: last && last.sheet || "", from: $("rsFrom").value, to: $("rsTo").value }); };
      $("rsFrom").onchange = period; $("rsTo").onchange = period;
      $("rsMonth").onclick = () => { const base = (last && last.roster.from) || new Date().toISOString().slice(0, 10), y = +base.slice(0, 4), m = +base.slice(5, 7); $("rsFrom").value = `${y}-${pad(m)}-01`; $("rsTo").value = ofD(new Date(Date.UTC(y, m, 0))); period(); };
      $("rsCancel").onclick = () => d.remove();
      $("rsGo").onclick = async () => {
        if (!last) return err("pick the spreadsheet first");
        const o = { layout: $("rsLayout").value, only: $("rsLayout").value === "person" ? $("rsOnly").value : "", preset: $("rsPreset").value, orient: $("rsOrient").value, dpi: +$("rsDpi").value, title: $("rsTitle").value.trim() || "Staff availability",
          logo: $("rsLogo").value === "__file" ? "" : $("rsLogo").value, bgPicture: $("rsBg").value === "__file" ? "" : $("rsBg").value, bgColor: $("rsBgCol").value, accent: $("rsAccent").value,
          weekStart: $("rsMon").checked ? 1 : 0, showOff: $("rsOff").checked, casuals: $("rsCas").value, pdf: $("rsPdf").checked,
          timeFmt: $("rsTfmt").value === "24" ? "24" : "12", times: $("rsTfmt").value !== "off", usualOn: $("rsUsualOn").checked, usFrom: $("rsUsFrom").value, usTo: $("rsUsTo").value, shiftsText: $("rsShifts").value.trim() };
        const hm = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(v || ""); return m ? +m[1] * 60 + +m[2] : null; };
        o.usual = o.usualOn && hm(o.usFrom) != null && hm(o.usTo) != null ? { from: hm(o.usFrom), to: hm(o.usTo) } : null; o.shifts = parseShifts(o.shiftsText);
        try { E.store.set("roster", Object.assign({}, o, { logo: /^blob:/.test(o.logo) ? "" : o.logo, bg: /^blob:/.test(o.bgPicture) ? "" : o.bgPicture })); } catch (e) { /* fine */ }
        d.remove();
        if (o.only === "__each") {   // 3.371.0: a PDF each - one busy pill, the count in it
          const B = root.H3Busy, id = B && B.begin ? B.begin("📅 A PDF for each person") : null; let ok = false;
          try { await buildEach(last.roster, Object.assign({}, o, { only: "" }), (i, n, name) => { say(`📅 ${i + 1} / ${n}: ${name}`); if (id != null && B.update) B.update(id, `📅 A PDF each - ${i + 1} / ${n}: ${name}`); }); ok = true; }
          catch (e) { say("📅 " + (e.message || e)); }
          finally { if (id != null && B.end) B.end(id, ok); }
          return;
        }
        try { await busyRun("📅 Drawing the staff calendar", () => build(last.roster, o)); } catch (e) { say("📅 " + (e.message || e)); }
      };
      return d;
    }
    E.ui.addCmd("file.roster", "📅 Staff Calendar from a Spreadsheet…", "", () => { dialog(); }, {});
    const F = E.ui.MENUS.find(([x]) => x === "File"); if (F) { const it = F[1], at = it.indexOf("file.newpages"); it.splice(at >= 0 ? at + 1 : it.length, 0, "file.roster"); }
    E.roster = { dialog, read, build, buildEach, last: () => last };
  }
  root.PCRoster = Object.assign({ install }, pure);
})(typeof window !== "undefined" ? window : globalThis);
