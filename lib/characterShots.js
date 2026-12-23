// lib/characterShots.js - 3.439.0 🤳 A CHARACTER SENDS SELFIES ON ITS OWN, AND WHEN ASKED (Tim, 17 Dec: "if the character may message button is
// on then allow the character to send selfie pictures or selfie videos when they choose to. they can generate without my approval 3 pictures
// and or videos in 1 hour if i don't respond. if i ask for a selfie or a picture or a pic, they can automatically send one to queue , if i ask
// for a vid or video they can send a video selfie to the queue to start generating automatically.").
//
//   ASKED   asked(text) -> "image" | "video" | "" - Tim asked for one ("send me a selfie / a pic / a picture", "a video?"): the talk answers
//           shot {kind, asked: true} and the page queues its 🤳 / 🎥 at once (his asking is his OK - 💌 on or off).
//   OWN     with 💌 (may message first) on, the character CHOOSES: in a reply (a SHOT: line - parseShot) or, while Tim is away, on its own
//           (the page's 💌 tick: due() -> POST /api/characters/selfie {own: true} - it may answer SKIP). Not asked = at most PER_HOUR (3) in
//           the last hour SINCE TIM'S LAST MESSAGE to it (his answer starts the count again), OWN_GAP_MIN between the ones it sends while he
//           is away, only HOURS (the 💌 hours: 9 am - 9 pm).
//   The log: bitgen/initiative.json {sent: [...], shots: [{at, kind, asked}]} (lib/characterInitiative.js keeps its "sent" beside it).
"use strict";
const fs = require("fs");
const path = require("path");

const PER_HOUR = 3, OWN_GAP_MIN = 15, HOUR = 3600e3;
const M = () => require("./characterMind");
const C = () => require("./characters");
const I = () => require("./characterInitiative");

/* ------------------------------------------------------------------ pure */
const VERB = "(?:send|show|take|snap|shoot|film|record|make|give|share|post|text|need|want|'d like|would like|wanna|love|got|have)";
const ASKQ = "(?:can|could|would|will|may)\\s+(?:i|you|we)\\s+(?:have|get|see|send|take|make|film|record)";
const PIC = "(?:selfie|selfies|pic|pics|picture|photo|snap|snapshot)", VID = "(?:vid|vids|video|videos|clip|video selfie)";
const RE = (noun) => new RegExp(`(?:\\b(?:${VERB}|${ASKQ})\\b[^.?!\\n]{0,40}?\\b(?:a|an|another|one|me|us|some|new|quick|little)?\\s*(?:\\w+\\s+){0,3}?${noun}\\b|^\\s*(?:a\\s+|another\\s+)?${noun}(?:\\s+(?:please|pls|plz|of you|now))*\\s*[?!.]*\\s*$)`, "i");
const RE_VID = RE(VID), RE_PIC = RE(PIC);
/** did Tim ask for a picture / a video of them? -> "image" | "video" | "" (pure) */
function asked(text) {
  const t = String(text || "").trim(); if (!t) return "";
  try { if (require("./characterAlbum").wants(t)) return ""; } catch (e) { /* no album */ }
  // 3.527.0: a picture that is somebody's or something else's ("send me a picture of the invoice", "the photo Ann sent", "a video link for the
  // meeting") is not a selfie
  if (/\b(?:pics?|pictures?|photos?|snaps?|images?|vids?|videos?|clips?)\s+(?:of|from|in|on|with|attached to)\s+(?:\w+(?:'s)?\s+){0,3}(?:invoice|bill|receipt|e-?mail|mail|inbox|attachment|document|letter|contract|statement|form|report|quote|ticket|text|message|calendar|agenda|meeting|website|brochure|whiteboard)s?\b/i.test(t)
    || /\bvid(?:eo)?\s+(?:links?|calls?|meetings?|conferenc\w*|chats?)\b/i.test(t) || /\bthe\s+(?:pics?|pictures?|photos?|images?|videos?)\s+(?:that\s+|which\s+)?(?!you\b|i\b)[\w'-]+(?:\s+\w+)?\s+(?:sent|emailed|texted|took|attached|posted|shared)\b/i.test(t)) return "";
  if (/\b(?:the|that|this|your last|last)\s+(?:selfie|pic|picture|photo|video|vid)\s+(?:you|was|is|looks)\b/i.test(t)) return "";   // about one already sent
  if (RE_VID.test(t)) return "video";
  if (RE_PIC.test(t)) return "image";
  return "";
}
/** a reply's "SHOT: selfie | video" line (it chose to send one) -> {text without it, kind} (pure) */
function parseShot(reply) {
  let kind = "";
  const text = String(reply || "").replace(/^[\s*_>]*shot\**\s*:\s*\**\s*(video selfie|video|vid|selfie|photo|picture|pic|none|no)\b.*$/gim, (m, k) => {
    if (!kind) kind = /^(video selfie|video|vid)$/i.test(k) ? "video" : /^(none|no)$/i.test(k) ? "" : "image"; return "";
  }).replace(/\n{3,}/g, "\n\n").trim();
  return { text, kind };
}
/** how many not-asked shots it may still send now: PER_HOUR less those in the last hour since Tim's last message (pure) */
function left(shots, lastYou, now) {
  const t = +(now || Date.now()), from = Math.max(t - HOUR, +lastYou || 0);
  return Math.max(0, PER_HOUR - (shots || []).filter((s) => !s.asked && +new Date(s.at) > from && +new Date(s.at) <= t).length);
}
/** the line the talk gets while it may send one of its own */
function ownBlock(n) {
  return `SELFIES: you may send Tim a selfie or a short video selfie of yourself when YOU want to show him something (where you are, what you are doing, `
    + `something you made) - not every time, only when it fits. To send one, end your reply with a line "SHOT: selfie" or "SHOT: video" (it is taken after `
    + `your words). You can send ${n} more this hour without him answering.`;
}
/** the line the talk gets when Tim asked for one */
function askedBlock(kind) {
  return `Tim asked you for a ${kind === "video" ? "VIDEO SELFIE" : "SELFIE"} - it is being taken right now and comes right after your words. Answer with one short, `
    + "natural line as yourself (\"sure, one sec!\") - do not describe the picture and do not say you cannot send pictures.";
}

/* ------------------------------------------------------------------ the folder */
const logPath = (name, project) => path.join(M().mindDir(name, project), "initiative.json");
function readLog(name, project) { try { const j = JSON.parse(fs.readFileSync(logPath(name, project), "utf8")); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } }
/** a shot it sent into the log (asked = Tim asked) */
function record(name, o, project) {
  const x = o || {}, f = logPath(name, project), j = readLog(name, project);
  j.sent = Array.isArray(j.sent) ? j.sent : []; j.shots = (Array.isArray(j.shots) ? j.shots : []).concat([{ at: new Date(x.at || Date.now()).toISOString(), kind: x.kind === "video" ? "video" : "image", asked: !!x.asked }]).slice(-50);
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(j));
  return j.shots[j.shots.length - 1];
}
/** the time of Tim's last line to it (its history) - 0 when none */
function lastYou(dir) {
  let days = []; try { days = M().historyDays(dir).filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date)).sort((a, b) => a.date.localeCompare(b.date)).slice(-3); } catch (e) { days = []; }
  let last = 0;
  for (const h of days) { let t = ""; try { t = fs.readFileSync(h.file, "utf8"); } catch (e) { t = ""; } for (const x of require("./timeSense").turnTimes(h.date, t)) if (/^you$/i.test(x.who) && +x.at > last) last = +x.at; }
  return last;
}
/** {on, left, ok, why} for its own shots now */
function stateOf(name, project, now) {
  const p = C().readProfile(String(name || ""), project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const d = now || new Date(), j = readLog(p.name, project), dir = M().mindDir(p.name, project);
  const on = !!(p.initiative && p.initiative.on), n = left(j.shots || [], lastYou(dir), d);
  const own = (j.shots || []).filter((s) => !s.asked).map((s) => +new Date(s.at)).sort((a, b) => b - a)[0] || 0;
  const H = I().HOURS, h = d.getHours();
  const why = !on ? "off" : !p.llm_file ? "no LLM of its own" : (h < H[0] || h >= H[1]) ? "outside the hours" : n <= 0 ? `${PER_HOUR} already this hour without an answer` : "";
  return { name: p.name, on, left: n, ok: !why, why, gapOk: !own || +d - own >= OWN_GAP_MIN * 60e3 };
}
/** the characters that may send one of their own while Tim is away (the page's 💌 tick) */
function due(project, now) {
  let L = []; try { L = C().list(project) || []; } catch (e) { L = []; }
  return L.filter((p) => p.initiative && p.initiative.on).map((p) => p.name).filter((n) => { try { const s = stateOf(n, project, now); return s.ok && s.gapOk; } catch (e) { return false; } });
}

module.exports = { PER_HOUR, OWN_GAP_MIN, asked, parseShot, left, ownBlock, askedBlock, record, lastYou, stateOf, due, readLog };
