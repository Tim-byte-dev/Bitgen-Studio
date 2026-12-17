/* bitGen Studio — static/chatwhen.js (3.438.0): WHEN A CHAT MESSAGE WAS SAID (window.H3ChatWhen). Tim (17 Dec, verbatim): "add the time to the
 * conversation if it is today, say yesterday at 12:50 : Sam   if yesterday. otherwide use date and time, use date format dd mmm yyyy".
 *   when(at, now)        "12:50" today · "yesterday at 12:50" · "15 Dec 2026 12:50" (24-hour clock)
 *   label(at, who, now)  "12:50 : Sam"
 *   day(at)              "17 Dec 2026" (the album's day headings)
 * Used by the prompt chat (index.html chatAdd, ext/chatdock/chattabs.js), the ✨ quick prompt (static/quickchat.js) and the 📔 album.
 * The labels are written again every minute (a message from 11:58 pm says "yesterday at 23:58" after midnight). Pure. */
(function (root) {
  "use strict";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p2 = (n) => String(n).padStart(2, "0");
  const hm = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const mid = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  /** "17 Dec 2026" */
  function day(at) { const d = new Date(+at); return isFinite(d) ? `${p2(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}` : ""; }
  function when(at, now) {
    const d = new Date(+at), n = now ? new Date(+now) : new Date();
    if (!at || !isFinite(d)) return "";
    const days = Math.round((mid(n) - mid(d)) / 86400000);
    return days === 0 ? hm(d) : days === 1 ? `yesterday at ${hm(d)}` : `${day(at)} ${hm(d)}`;
  }
  function label(at, who, now) { const w = when(at, now); return w ? `${w} : ${who}` : String(who || ""); }
  const api = { when, label, day, MON };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.H3ChatWhen = api;
  /* every minute: the labels that carry a time (data-at) written again */
  root.setInterval(() => {
    for (const e of root.document.querySelectorAll("[data-at][data-who]")) { const t = label(+e.dataset.at, e.dataset.who); if (e.textContent !== t) e.textContent = t; }
  }, 60000);
})(typeof window !== "undefined" ? window : globalThis);
