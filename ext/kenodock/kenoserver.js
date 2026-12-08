/* bitGen Studio — ext/kenodock/kenoserver.js (3.266.1): 🎱 KENO's DAILY CSV, kept on this PC (the extension's own server part - ext.json
 * "server", mounted by lib/extensions.js; server.js is never touched). Tim: "save append each game to a daily csv file".
 *   <install>/keno/keno-YYYY-MM-DD.csv - one line per game (kenocore.js CSV_HEAD / csvRow): every scheduled ⏰ draw (type "draw" - logged
 *   here on the server's own clock once the Keno docker has been opened this run, so the file is complete even while the docker is not
 *   showing) and every ticket / quick draw played (type "play" - its picks, hits, bet, win, credits). The drawn numbers are ALWAYS worked out
 *   here from the seed (kenocore.draw) - never taken from the page. (.gitignore + scripts/make_zips.sh leave keno/ out.)
 *   POST /api/keno/hello                    -> {dir, file, started}   (starts the draw log for this run)
 *   POST /api/keno/play {kind, seed, picks, bet, win, credits, note} -> {file}
 *   GET  /api/keno/days                     -> {dir, days [{day, file, size}]}
 *   GET  /api/keno/csv?day=YYYY-MM-DD       -> the file (a download)
 *   setDir(d) / tick(now) / logDraws(from, to) for the tests. */
"use strict";
const fs = require("fs");
const path = require("path");
const K = require("./kenocore.js");

let DIR = null;
const dir = () => DIR || path.join(require("../../lib/core").BASE, "keno");
function setDir(d) { DIR = d || null; LAST = 0; }
const fileOf = (day) => path.join(dir(), `keno-${day}.csv`);
const DAY_RE = /^\d{4}-\d\d-\d\d$/, SEED_RE = /^[\w :.+-]{1,40}$/;
/** one game -> its day's file (the header first in a new file) -> the file */
function append(e) {
  const line = K.csvRow(e), day = line.slice(0, 10), f = fileOf(day);
  fs.mkdirSync(dir(), { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, K.CSV_HEAD + "\n");
  fs.appendFileSync(f, line + "\n");
  return f;
}
/** the last scheduled draw already in a day's file (ms) - 0 = none */
function lastLogged(ms) {
  try {
    const lines = fs.readFileSync(fileOf(K.seedOf(ms).slice(0, 10)), "utf8").trim().split(/\r?\n/);
    for (let i = lines.length - 1; i > 0; i--) { const c = lines[i].split(","); if (c[2] === "draw") return new Date(c[4].replace(" ", "T")).getTime() || 0; }
  } catch (e) { /* no file yet */ }
  return 0;
}
/** every scheduled draw in (from, to] into the CSV -> how many */
function logDraws(from, to) {
  let n = 0;
  for (let t = K.nextSlot(from); t <= to && n < 200; t = K.nextSlot(t)) { const seed = K.seedOf(t); append({ type: "draw", kind: "⏰", seed, drawn: K.draw(seed) }); n++; }
  return n;
}
let LAST = 0, TIMER = null, STARTED = 0;
function tick(now) {
  const t = now || Date.now();
  if (!LAST) LAST = Math.max(lastLogged(t), K.slotOf(t));   // from this run on (and never twice after a restart)
  const n = logDraws(LAST, t); if (n) LAST = K.slotOf(t);
  return n;
}
function start() { if (!TIMER) { STARTED = Date.now(); tick(); TIMER = setInterval(() => { try { tick(); } catch (e) { /* the disk said no - next time */ } }, 10000); if (TIMER.unref) TIMER.unref(); } return STARTED; }
/** a played game from the page -> checked, its numbers from its seed */
function play(b) {
  const kind = b.kind === "⏰" ? "⏰" : "⚡", seed = String(b.seed || "");
  if (!SEED_RE.test(seed)) throw Object.assign(new Error("a seed is a date + time"), { status: 400 });
  const picks = Array.isArray(b.picks) ? b.picks.map(Number) : [];
  if (!K.validPicks(picks)) throw Object.assign(new Error("1-10 different numbers of 1-80"), { status: 400 });
  const drawn = K.draw(seed), bet = Math.max(0, Math.min(1e6, Math.round(+b.bet || 0))), r = K.payout(picks, drawn, bet);
  const credits = Number.isFinite(+b.credits) ? Math.round(+b.credits) : "";
  return append({ type: "play", kind, seed, drawn, picks, hits: r.hits, bet, win: r.win, credits, note: String(b.note || "").replace(/[\r\n,"]/g, " ").slice(0, 40), at: Date.now() });
}
function mount(app) {
  const express = require("express"), json = express.json({ limit: "8kb" });
  const wrap = (f) => (req, res) => { try { res.json(f(req.body || {}, req)); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } };
  app.post("/api/keno/hello", json, wrap(() => ({ dir: dir(), file: fileOf(K.seedOf(Date.now()).slice(0, 10)), started: start() })));
  app.post("/api/keno/play", json, wrap((b) => ({ file: play(b) })));
  app.get("/api/keno/days", wrap(() => { let days = []; try { days = fs.readdirSync(dir()).filter((f) => /^keno-\d{4}-\d\d-\d\d\.csv$/.test(f)).sort().reverse().map((f) => ({ day: f.slice(5, 15), file: f, size: fs.statSync(path.join(dir(), f)).size })); } catch (e) { days = []; } return { dir: dir(), days }; }));
  app.get("/api/keno/csv", (req, res) => {
    const day = String(req.query.day || ""); if (!DAY_RE.test(day)) return res.status(400).json({ error: "day = YYYY-MM-DD" });
    const f = fileOf(day); if (!fs.existsSync(f)) return res.status(404).json({ error: `no games on ${day}` });
    res.download(f, path.basename(f));
  });
}
module.exports = { mount, append, play, tick, logDraws, lastLogged, start, setDir, dir };
