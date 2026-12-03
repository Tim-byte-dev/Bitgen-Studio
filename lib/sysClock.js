// lib/sysClock.js — 3.160.0: THE DATE AND TIME FOR THE LLM. Tim: "tell my llm the date and time of my system".
//   The chat's system message (routes/index.js /api/chat) and the 🗣 voice assistant (lib/appVoice.js note) get one line:
//     NOW (the user's computer): Thursday, 3 December 2026, 7:42 pm - time zone Australia/Brisbane (UTC+10:00).
//   The page sends its own clock (static/index.html chatCtx.now = clientNow()): {ms, tz, offset} - the browser's time zone and
//   UTC offset. The server's clock is the time (it is this computer's; a page whose clock is off by more than a day is not
//   believed); the page's zone says where the user is (a phone on the LAN may be in another zone than the PC). No page
//   clock = the server's own zone.
//   clean(raw) -> {tz, offset} | null · line(now, client) -> the text · note(client) = "\n\n" + line (pure but for Date.now)
"use strict";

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

/** the line for `now` (ms) as the user's computer shows it */
function line(now, client) {
  const c = clean(client), t = Number.isFinite(+now) ? +now : Date.now();
  const when = c && c.ms != null && Math.abs(c.ms - t) < DAY ? c.ms : t;           // the page's clock when it is believable
  let tz = c && c.tz ? c.tz : "", off = c && c.offset != null ? c.offset : null;
  if (!tz && off == null) { try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { tz = ""; } off = -new Date(when).getTimezoneOffset(); }
  let text = "";
  const fmt = { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true };
  try { text = new Intl.DateTimeFormat("en-AU", tz ? Object.assign({ timeZone: tz }, fmt) : Object.assign({ timeZone: "UTC" }, fmt)).format(tz ? new Date(when) : new Date(when + (off || 0) * 60000)); }
  catch { text = new Date(when).toISOString(); }
  if (tz && off == null) {                                                         // the offset of that zone at that time
    try { const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(new Date(when)).find((x) => x.type === "timeZoneName"); const m = /GMT([+-])(\d\d):?(\d\d)?/.exec(p ? p.value : ""); off = m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)) : 0; } catch { off = 0; }
  }
  const zone = tz ? `time zone ${tz} (UTC${sign(off || 0)})` : `UTC${sign(off || 0)}`;
  return `NOW (the user's computer): ${text.replace(/\s+/g, " ").replace(" at ", ", ")} - ${zone}. `
    + "Use this for today, now, dates, ages, how long until or since something - do not guess the date.";
}
/** the system-message block */
const note = (client) => "\n\n" + line(Date.now(), client);

module.exports = { clean, line, note };
