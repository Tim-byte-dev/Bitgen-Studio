// bitGen Studio — lib/assistantLog.js (3.399.0): 🗂 WHAT SAM DID - her actions log, the first half of her 📄 report (lib/assistantReport.js).
// Tim (15 Dec): "Sam, give me a report" -> a PDF of what she did and what she recommends. Until now what she did lived only in words
// (her decision lines in the quick prompt's talk, "(suggested for the calendar: …)" in her .hist); this keeps each thing as a line too.
//   <character>/bitgen/actions.jsonl - one JSON object a line: {t (ISO), kind, title, detail?, when?, via?}
//   KINDS  agreed (an event she put in the calendar) | moved (… at another time) | declined (Tim said no to an event) |
//          draft (a mail reply saved in Drafts) | sent (… sent from the phone) | mailno (a reply Tim did not want) |
//          suggested (an event card she offered) | mailsuggested (a reply card she offered) | searched (she looked on the web) |
//          shifted / cancelled / kept (3.527.0: an event already in the calendar moved, taken out, or left after she offered that) |
//          route (she worked out a route) | brief (her ☀ morning brief) | report (a 📄 report she made)
//   log(name, entry, {project, now})   append one line (never throws - a log line is never worth a failed answer) -> the entry | null
//   read(name, {project, from, to})   the lines in [from, to) (Dates / ms), oldest first -> [entry]
//   fromDecision(kind)                  lib/assistantDecide.js's kinds (ok / move / no / draft / sent / mailno) -> a log kind
// The file is trimmed to the newest 5000 lines when it passes 6000 (years of a busy assistant).
"use strict";
const fs = require("fs");
const path = require("path");

const KINDS = ["agreed", "moved", "declined", "draft", "sent", "mailno", "shifted", "cancelled", "kept", "suggested", "mailsuggested", "searched", "route", "brief", "report"];
const DECIDED = { ok: "agreed", move: "moved", no: "declined", draft: "draft", sent: "sent", mailno: "mailno", shift: "shifted", cancel: "cancelled", keep: "kept" };   // 3.527.0: an event already there moved / taken out / left
const KEEP = 5000, TRIM_AT = 6000;
const one = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
let DIR_FN = null;   // tests: name -> folder
function fileOf(name, project) {
  const d = DIR_FN ? DIR_FN(name) : require("./characterMind").mindDir(name, project);
  return path.join(d, "actions.jsonl");
}
const fromDecision = (k) => DECIDED[k] || "";
function clean(e, now) {
  const x = e || {}, kind = KINDS.includes(x.kind) ? x.kind : "";
  if (!kind) return null;
  const out = { t: (now instanceof Date ? now : new Date(now || Date.now())).toISOString(), kind, title: one(x.title, 200) };
  if (x.detail) out.detail = one(x.detail, 400);
  if (x.when) out.when = one(x.when, 60);
  if (x.via) out.via = one(x.via, 20);
  return out;
}
function log(name, entry, o) {
  const opt = o || {}, nm = String(name || "").trim(), e = clean(entry, opt.now);
  if (!nm || !e) return null;
  try {
    if (!DIR_FN && !require("./characters").readProfile(nm, opt.project)) return null;   // no such character: no folder made for it
    const f = fileOf(nm, opt.project); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.appendFileSync(f, JSON.stringify(e) + "\n", "utf8");
    if (fs.statSync(f).size > TRIM_AT * 120) {   // cheap check first; count only when the file is big
      const L = fs.readFileSync(f, "utf8").split("\n").filter(Boolean);
      if (L.length > TRIM_AT) { fs.writeFileSync(f + ".part", L.slice(-KEEP).join("\n") + "\n"); fs.renameSync(f + ".part", f); }
    }
    return e;
  } catch (err) { return null; }
}
const ms = (v) => (v == null ? null : v instanceof Date ? v.getTime() : typeof v === "number" ? v : +new Date(v));
function read(name, o) {
  const opt = o || {}, from = ms(opt.from), to = ms(opt.to);
  let txt = ""; try { txt = fs.readFileSync(fileOf(String(name || "").trim(), opt.project), "utf8"); } catch (e) { return []; }
  const out = [];
  for (const l of txt.split("\n")) {
    if (!l.trim()) continue;
    let e; try { e = JSON.parse(l); } catch (err) { continue; }
    const t = +new Date(e && e.t);
    if (!e || !KINDS.includes(e.kind) || !(t > 0)) continue;
    if (from != null && t < from) continue;
    if (to != null && t >= to) continue;
    out.push(e);
  }
  return out.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
}
module.exports = { KINDS, DECIDED, KEEP, TRIM_AT, fromDecision, clean, log, read, fileOf, setDir: (f) => { DIR_FN = f || null; } };
