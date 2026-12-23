// bitGen Studio — lib/assistantReportPdf.js (3.399.0): 📄 Sam's report as a REAL PDF, made on the server with pdf-lib (MIT, the copy the
// app already ships - static/vendor/pdf-lib.min.js, as lib/invoicePdf.js). Pure: pdf(rep) -> Uint8Array, rep = lib/assistantReport.js
// gather() + {summary, byLlm, needs: [lines], mine: [lines]}.
// A4, the standard PDF fonts (Helvetica) - a character they cannot show (an emoji) is left out, never a "?".
//   the head: "Report from Sam", her full name + role, the period and when it was made
//   In short (her words, or a plain paragraph without an LLM) · At a glance (six numbers) · What I did (calendar / mail / looked up /
//   routes / briefs / earlier lines) · What I recommend (Needs you + My suggestions) · Coming up (7 days) · Your mail · Shopping & stock ·
//   Costs (Google in the period) · a footer with page n of m. Pages are added when a section runs on.
"use strict";
let PL = null;
const lib = () => PL || (PL = require("../static/vendor/pdf-lib.min.js"));
const DAYN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayW = (d) => `${DAYN[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
const clock = (d) => { const h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

/** what a standard font can show: odd spaces -> space, a few look-alikes kept, the rest (emoji) dropped */
function safer(font) {
  const ok = new Map();
  return (s) => {
    const t = String(s == null ? "" : s).replace(/[\t    ]/g, " ").replace(/\r/g, "").replace(/[←-⇿⌀-⏿☀-➿️‍]|[\ud800-\udfff]/g, "");
    let out = "";
    for (const ch of t) {
      if (ch === "\n") { out += ch; continue; }
      if (!ok.has(ch)) { let y = true; try { font.encodeText(ch); } catch (e) { y = false; } ok.set(ch, y); }
      if (ok.get(ch)) out += ch;
    }
    return out.replace(/ {2,}/g, " ");
  };
}
function wrap(font, safe, text, size, w) {
  const out = [];
  for (const para of safe(text).split("\n")) {
    let line = "";
    for (const word of para.trim().split(/ +/)) {
      if (!word) continue;
      const t = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(t, size) <= w || !line) line = t; else { out.push(line); line = word; }
      while (font.widthOfTextAtSize(line, size) > w && line.length > 1) { let k = line.length - 1; while (k > 1 && font.widthOfTextAtSize(line.slice(0, k), size) > w) k--; out.push(line.slice(0, k)); line = line.slice(k); }
    }
    out.push(line);
  }
  return out;
}

async function pdf(rep) {
  const { PDFDocument, StandardFonts, rgb } = lib(), R = rep || {};
  const P = await PDFDocument.create();
  const who = R.speaks || R.name || "Sam";
  P.setTitle(`Report from ${who} - ${R.label || ""}`.trim()); P.setAuthor(R.name || who); P.setCreator("bitGen Studio"); P.setProducer("bitGen Studio (pdf-lib)");
  P.setSubject("What your assistant did and what she recommends");
  const F = { r: await P.embedFont(StandardFonts.Helvetica), b: await P.embedFont(StandardFonts.HelveticaBold), i: await P.embedFont(StandardFonts.HelveticaOblique) };
  const SAFE = { r: safer(F.r), b: safer(F.b), i: safer(F.i) };
  const INK = rgb(0.13, 0.12, 0.1), DIM = rgb(0.42, 0.4, 0.36), TIGER = rgb(0.96, 0.62, 0.17), DARK = rgb(0.2, 0.16, 0.1), RULE = rgb(0.88, 0.84, 0.77), SOFT = rgb(0.99, 0.96, 0.9), RED = rgb(0.69, 0.19, 0.16);
  const W = 595.28, H = 841.89, M = 50, CW = W - 2 * M, BOTTOM = 60;
  let pg = null, y = 0;
  const pages = [];
  const newPage = () => { pg = P.addPage([W, H]); pages.push(pg); y = H - M; };
  const text = (s, x, yy, size, f, color) => { const k = f === F.b ? "b" : f === F.i ? "i" : "r"; const t = SAFE[k](s); pg.drawText(t, { x, y: yy, size, font: f, color: color || INK }); return f.widthOfTextAtSize(t, size); };
  const need = (h) => { if (y - h < BOTTOM) { newPage(); } };
  const para = (s, o) => {
    const x = o || {}, size = x.size || 10.5, f = x.font || F.r, lead = size * 1.38, ind = x.indent || 0, k = f === F.b ? "b" : f === F.i ? "i" : "r";
    const lines = wrap(f, SAFE[k], s, size, CW - ind - (x.bullet ? 12 : 0));
    lines.forEach((l, i) => {
      need(lead);
      if (i === 0 && x.bullet) { pg.drawCircle({ x: M + ind + 3, y: y - size * 0.35, size: 1.8, color: x.dot || TIGER }); }
      text(l, M + ind + (x.bullet ? 12 : 0), y - size, size, f, x.color);
      y -= lead;
    });
    y -= x.after == null ? 2 : x.after;
  };
  const heading = (s) => {
    need(40); y -= 10;
    pg.drawRectangle({ x: M, y: y - 17, width: 4, height: 17, color: TIGER });
    text(s, M + 12, y - 13.5, 13.5, F.b, DARK); y -= 24;
    pg.drawLine({ start: { x: M, y: y + 2 }, end: { x: W - M, y: y + 2 }, thickness: 0.6, color: RULE }); y -= 8;
  };
  const sub = (s) => { need(26); y -= 4; text(s, M, y - 10.5, 10.5, F.b, DIM); y -= 17; };
  const bullets = (arr, fn, o) => { for (const e of arr) para(fn(e), Object.assign({ bullet: true, after: 1 }, o || {})); };

  newPage();
  // the head
  pg.drawRectangle({ x: 0, y: H - 118, width: W, height: 118, color: SOFT });
  pg.drawRectangle({ x: 0, y: H - 121, width: W, height: 3, color: TIGER });
  text(`Report from ${who}`, M, H - 62, 24, F.b, DARK);
  text(`${R.name && R.name !== who ? R.name + " - " : ""}${R.role || "Executive assistant"}`, M, H - 82, 11, F.r, DIM);
  const from = new Date(R.from || Date.now()), made = new Date(R.made || Date.now()), right = (s, yy, size, f, c) => { const k = f === F.b ? "b" : "r"; const t = SAFE[k](s); text(t, W - M - f.widthOfTextAtSize(t, size), yy, size, f, c); };
  right(`For ${R.label || "the last 7 days"}`, H - 58, 12, F.b, DARK);
  right(+from > 0 ? `${dayW(from)} to ${dayW(made)}` : `everything up to ${dayW(made)}`, H - 75, 9.5, F.r, DIM);
  right(`Made ${dayW(made)} at ${clock(made)}`, H - 89, 9.5, F.r, DIM);
  y = H - 140;

  heading("In short");
  para(R.summary || "", { size: 11.5, font: R.byLlm ? F.i : F.r, after: 6 });

  // at a glance
  const d = R.did || {}, n = (k) => (d[k] || []).length;
  const glance = [["Talks", R.talks || 0], ["Calendar", n("agreed") + n("moved") + n("shifted") + n("cancelled")], ["Mail", n("draft") + n("sent")], ["Looked up", n("searched")], ["Routes", n("routes")], ["Needs you", (R.needs || []).length]];
  need(70); y -= 6;
  const bw = (CW - 5 * 8) / 6;
  glance.forEach(([k, v], i) => {
    const x = M + i * (bw + 8), hot = k === "Needs you" && v > 0;
    pg.drawRectangle({ x, y: y - 52, width: bw, height: 52, color: hot ? rgb(1, 0.93, 0.85) : SOFT, borderColor: hot ? TIGER : RULE, borderWidth: 0.8 });
    const t = String(v), tw = F.b.widthOfTextAtSize(t, 20); text(t, x + (bw - tw) / 2, y - 27, 20, F.b, hot ? RED : DARK);
    const lw = F.r.widthOfTextAtSize(k, 8.5); text(k, x + (bw - lw) / 2, y - 44, 8.5, F.r, DIM);
  });
  y -= 66;

  heading("What I did");
  let any = false;
  const cal = [].concat((d.agreed || []).map((e) => ({ w: "Added", e })), (d.moved || []).map((e) => ({ w: "Added at another time", e })), (d.shifted || []).map((e) => ({ w: "Moved", e })), (d.cancelled || []).map((e) => ({ w: "Took out", e })), (d.declined || []).map((e) => ({ w: "Left out (you said no)", e })));
  if (cal.length) { any = true; sub("Your calendar"); bullets(cal, (c) => `${c.w}: "${c.e.title}"${c.e.when ? " - " + c.e.when : ""}${c.e.via === "phone" ? " (from the phone)" : ""}`); }
  const mail = [].concat((d.draft || []).map((e) => ({ w: "Saved a reply in Drafts", e })), (d.sent || []).map((e) => ({ w: "Sent a reply (from the phone)", e })), (d.mailno || []).map((e) => ({ w: "Left it (you said not now)", e })));
  if (mail.length) { any = true; sub("Your mail"); bullets(mail, (c) => `${c.w}: "${c.e.title}"`); }
  if (n("suggested")) { any = true; sub("Suggestions I made"); para(`I offered ${n("suggested")} calendar suggestion${n("suggested") > 1 ? "s" : ""}${(R.openCards || []).length ? ` - ${R.openCards.length} still waiting on you (below)` : R.expired ? ` - ${R.expired} passed without a decision` : " - you decided on all of them"}.`, { after: 2 }); }
  if (n("searched")) { any = true; sub("Looked up on the web"); bullets((d.searched || []).slice(0, 25), (e) => `${e.title}${e.url ? "  " + e.url.replace(/^https?:\/\//, "").slice(0, 60) : ""}`); }
  if (n("routes")) { any = true; sub("Routes I worked out"); bullets((d.routes || []).slice(0, 25), (e) => e.title); }
  if (n("brief")) { any = true; sub("Morning briefs"); para(`${n("brief")} morning brief${n("brief") > 1 ? "s" : ""}: ${(d.brief || []).map((e) => dayW(new Date(e.t)).replace(/ \d{4}$/, "")).join(", ")}.`); }
  if (n("earlier")) { any = true; sub("From our chats (before I kept a log)"); bullets((d.earlier || []).slice(0, 25), (e) => `${dayW(new Date(e.t)).replace(/ \d{4}$/, "")}: ${e.text}`); }
  if (!any) para(`Nothing went through me for ${R.label || "this period"}${R.talks ? ` - we talked ${R.talks} time${R.talks > 1 ? "s" : ""}, but no cards, mail or look-ups` : ""}.`, { font: F.i, color: DIM });

  heading("What I recommend");
  if ((R.needs || []).length) { sub("Needs you"); bullets(R.needs, (l) => l, { dot: RED }); }
  if ((R.mine || []).length) { sub("My suggestions"); bullets(R.mine, (l) => l); }
  if (!(R.needs || []).length && !(R.mine || []).length) para("Nothing needs you right now - enjoy the quiet.", { font: F.i, color: DIM });

  heading("Coming up - the next 7 days");
  if ((R.upcoming || []).length) bullets(R.upcoming, (u) => `${u.when}: ${u.title}${u.place ? " (" + u.place + ")" : ""}${u.tentative ? " - tentative" : ""}${u.cal ? " - " + u.cal : ""}`);
  else para("Nothing in the calendar for the next 7 days.", { font: F.i, color: DIM });
  if ((R.clashes || []).length) { sub("Clashes"); bullets(R.clashes, (c) => `${c.when}: "${c.a}" and "${c.b}" overlap`, { dot: RED }); }

  heading("Your mail");
  if ((R.mail || []).length) bullets(R.mail, (m) => `${m.level >= 2 ? "Important - " : m.seen ? "" : "Unread - "}${m.from.replace(/\s*<[^>]*>$/, "")}: "${m.subject}"${m.why ? " (" + m.why + ")" : ""}`, { dot: undefined });
  else para("Nothing unread or flagged in the last two weeks (as of the Mail docker's last sync).", { font: F.i, color: DIM });

  if ((R.stock || []).length) {
    heading("Shopping & stock");
    for (const s of R.stock) {
      sub(s.name);
      para(`On the list: ${s.open.length ? s.open.join(", ") : "nothing"}.`, { after: 1 });
      if (s.low.length) para(`Running low, not on the list: ${s.low.join(", ")}.`, { color: RED, after: 1 });
      if (s.samAdded.length) para(`I added: ${s.samAdded.join(", ")}.`, { after: 1 });
    }
  }
  if (R.google && R.google.any) {
    heading("Costs");
    para(`Google Maps in this period: US$${(R.google.usd || 0).toFixed(2)} - ${R.google.routes || 0} route${R.google.routes === 1 ? "" : "s"}, ${R.google.dynmap || 0} map load${R.google.dynmap === 1 ? "" : "s"}${R.google.billable ? "" : " (inside Google's free monthly calls)"}.`);
  }
  // the footer on every page
  pages.forEach((p, i) => {
    const s = SAFE.r(`bitGen Studio - ${who}'s report for ${R.label || ""} - page ${i + 1} of ${pages.length}`);
    p.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: RULE });
    p.drawText(s, { x: (W - F.r.widthOfTextAtSize(s, 8)) / 2, y: 28, size: 8, font: F.r, color: DIM });
  });
  return await P.save();
}

module.exports = { pdf, safer, wrap };
