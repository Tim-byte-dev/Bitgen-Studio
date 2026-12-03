// lib/sysClock.js — THE DATE AND TIME FOR THE LLM.
//   3.160.0 (Tim: "tell my llm the date and time of my system"): one line in the chat's system message (and the 🗣 voice note).
//   3.161.0 (Tim: "the llm thinks it was in 2023. can we use python to get the date and time from my pc and give it to the
//   llm"): the PC's own clock read by Python (scripts/pc_now.py - the worker Python, config.python; the standard library only)
//   = the date, the time, the UTC offset and the zone name as the PC says it. The line now goes at the TOP of the system
//   message AND, short, onto the end of the user's latest message (the copy sent - the saved chat is untouched): a small local
//   model reads the end of the prompt best, and a model trained years ago believes its training over a note buried in a long
//   system message. It says outright that the year is <year> and that this beats what the model remembers.
//   pcNow(deps) -> {ms, local, iso, offset, tzname, year, from: "python" | "node"} (Python, else Node - never throws; cached 30 s)
//   clean(raw) · parts / line / short (now, client, pc) · note(client, pc) (pure but for Date.now)
"use strict";
const path = require("path");

const DAY = 864e5;
const okTz = (tz) => { try { if (!tz || !/^[A-Za-z0-9_+\-/]{1,64}$/.test(tz)) return false; new Intl.DateTimeFormat("en-AU", { timeZone: tz }); return true; } catch { return false; } };

/** the page's clock -> {ms, tz, offset} | null (offset = minutes EAST of UTC, as the page's -getTimezoneOffset()) */
function clean(raw) {
  const r = raw && typeof raw === "object" ? raw : null; if (!r) return null;
  const off = Number(r.offset), ms = Number(r.ms);
  const o = { tz: okTz(String(r.tz || "")) ? String(r.tz) : "", offset: Number.isFinite(off) && Math.abs(off) <= 14 * 60 ? Math.round(off) : null, ms: Number.isFinite(ms) ? ms : null };
  return o.tz || o.offset != null ? o : null;
}
const sign = (m) => (m < 0 ? "-" : "+") + String(Math.floor(Math.abs(m) / 60)).padStart(2, "0") + ":" + String(Math.abs(m) % 60).padStart(2, "0");
const FMT = { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true };
/** "Thursday 3 December 2026, 7:42 pm" for `when` at a fixed offset (minutes east of UTC) */
function atOffset(when, off) {
  try { return new Intl.DateTimeFormat("en-AU", Object.assign({ timeZone: "UTC" }, FMT)).format(new Date(when + (off || 0) * 60000)).replace(/\s+/g, " ").replace(" at ", ", "); }
  catch { return new Date(when + (off || 0) * 60000).toISOString().replace("T", " ").slice(0, 16); }
}
const yearAt = (when, off) => new Date(when + (off || 0) * 60000).getUTCFullYear();

/** what to say: {text, year, zone} - the PC's clock (Python) first, else the page's zone / offset, else this computer's (Node) */
function parts(now, client, pc) {
  const t = Number.isFinite(+now) ? +now : Date.now();
  if (pc && Number.isFinite(+pc.offset)) {
    const off = Math.round(+pc.offset);
    return { text: atOffset(t, off), year: yearAt(t, off), zone: (pc.tzname ? pc.tzname + " " : "") + "(UTC" + sign(off) + ")" };
  }
  const c = clean(client);
  const when = c && c.ms != null && Math.abs(c.ms - t) < DAY ? c.ms : t;           // the page's clock when it is believable
  let tz = c && c.tz ? c.tz : "", off = c && c.offset != null ? c.offset : null;
  if (!tz && off == null) { try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { tz = ""; } off = -new Date(when).getTimezoneOffset(); }
  if (tz && off == null) {                                                         // the offset of that zone at that time
    try { const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(new Date(when)).find((x) => x.type === "timeZoneName"); const m = /GMT([+-])(\d\d):?(\d\d)?/.exec(p ? p.value : ""); off = m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)) : 0; } catch { off = 0; }
  }
  return { text: atOffset(when, off || 0), year: yearAt(when, off || 0), zone: tz ? `time zone ${tz} (UTC${sign(off || 0)})` : `UTC${sign(off || 0)}` };
}

/** the system-message line */
function line(now, client, pc) {
  const p = parts(now, client, pc);
  return `NOW (read from the user's computer clock): ${p.text} - ${p.zone}. The current year is ${p.year}. `
    + `Your training data is older than this - when a date, a year, "today", "now", someone's age or how long until / since something comes up, use THIS date, not what you remember, and never say it is an earlier year. `
    + `(The bracketed "[My computer's clock: …]" at the end of the user's message is added by the app, not typed by the user - use it, do not mention it unless asked.)`;
}
/** the short reminder put on the end of the user's latest message */
const short = (now, client, pc) => { const p = parts(now, client, pc); return `[My computer's clock: ${p.text}, ${p.zone}. The year is ${p.year}.]`; };
/** the system-message block (kept for 3.160's callers) */
const note = (client, pc) => "\n\n" + line(Date.now(), client, pc);

/* ---- the PC's clock through Python (scripts/pc_now.py) ---- */
let cache = null;
function nodeNow() {
  const d = new Date(), off = -d.getTimezoneOffset();
  let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { tz = ""; }
  return { ms: d.getTime(), offset: off, tzname: tz, year: d.getFullYear(), local: atOffset(d.getTime(), off), from: "node" };
}
/** deps (tests): {python, run(python, args) -> Promise<stdout>, now()} */
function pcNow(deps) {
  const d = deps || {}, t = d.now ? d.now() : Date.now();
  if (cache && t - cache.at < 30000) return Promise.resolve(cache.v);
  let py = d.python;
  if (!py) { try { py = require("./core").getConfig().python; } catch { py = ""; } }
  py = py || (process.platform === "win32" ? "python" : "python3");
  const script = path.join(__dirname, "..", "scripts", "pc_now.py");
  const run = d.run || ((exe, args) => new Promise((ok, no) => require("child_process").execFile(exe, args, { timeout: 8000, windowsHide: true, env: Object.assign({}, process.env, { PYTHONUTF8: "1" }) }, (e, out) => (e ? no(e) : ok(String(out))))));
  return Promise.resolve().then(() => run(py, [script])).then((out) => {
    const j = JSON.parse(String(out).trim().split(/\r?\n/).pop());
    if (!Number.isFinite(+j.offset) || !Number.isFinite(+j.ms)) throw new Error("not a clock");
    const v = { ms: +j.ms, local: String(j.local || ""), iso: String(j.iso || ""), offset: Math.round(+j.offset), tzname: String(j.tzname || "").slice(0, 64), year: +j.year || null, from: "python" };
    cache = { at: t, v }; return v;
  }).catch(() => { const v = nodeNow(); cache = { at: t, v }; return v; });
}
/** the last clock read (for a caller that cannot wait - the voice note), or null */
const lastPc = () => (cache ? cache.v : null);
const _reset = () => { cache = null; };

module.exports = { clean, parts, line, short, note, pcNow, lastPc, nodeNow, _reset };
