// bitGen Studio — lib/selfTest.js (3.365.0): 🔬 SELF-TEST - what bitGen tried by itself, and the admin's answer to it.
//
// Tim (verbatim): "is there a way i can automate tests? get bitgen to do the tests automatically, show me the result of the
// tests it did and i confirm that it worked?" + "yes please build it that way, but also only make visible to user admin".
//
//   The page (static/selftest.js) runs a release's checklist items (misc/test-items.json) by itself - each item's script does
//   what the item says and checks what came out - and sends here what happened: the checks with what it got, its log and up
//   to 8 screenshots. The admin looks at it and answers:
//     ✓ Confirm      the item is marked ✓ works in the testers' checklist (lib/testerChecks.js - logs/tester-log.txt), and
//                    the item's feature (its English name in docs/FEATURES.md) is sent to the bitGen Community
//                    (feature_report) -> tigerart.com.au ▸ Features says ✓ Tested
//     ✗ + a note     marked ✗ broken there with the note; the website says ⚠ Problem reported
//   Offline / signed out: the report waits in logs/selftest-queue.json and goes with the next flush() (each confirm, each
//   open of the results).
//
//   logs/selftest.json          {"<version>#<id>": {version, id, title, feature, status, checks[], log[], shots[], at, ms, reason, confirmed}}
//   logs/selftest-shots/*.jpg   the screenshots (a run's old ones are removed when it runs again)
//
//   status: pass (every check passed) | fail (a check failed) | error (the script threw) | skip (needs something - a model, the
//   LLM - its reason says what) | manual (no script: a person has to do it - the reason says why)
//
// Pure (Node: scripts/test-selftest365.js): key, clean, order, counts. opts.base (tests): the folder holding misc/ and logs/.
"use strict";
const fs = require("fs");
const path = require("path");

const STATUS = ["pass", "fail", "error", "skip", "manual"];
const RANK = { fail: 0, error: 1, skip: 2, manual: 3, pass: 4 };
const MAX_SHOTS = 8, MAX_SHOT_BYTES = 2 * 1024 * 1024, MAX_CHECKS = 60, MAX_LOG = 200;

let BASE_DIR = null;                              // tests: setBase(dir)
const baseOf = (o) => (o && o.base) || BASE_DIR || require("./core").BASE;
function setBase(d) { BASE_DIR = d || null; }
let CALL = null;                                  // tests: setCall(fn) - the Community call
function setCall(f) { CALL = f || null; }
const files = (o) => { const b = baseOf(o); return { dir: path.join(b, "logs"), state: path.join(b, "logs", "selftest.json"), shots: path.join(b, "logs", "selftest-shots"), queue: path.join(b, "logs", "selftest-queue.json") }; };
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 1)); };
const str = (v, n) => String(v == null ? "" : v).slice(0, n);
const VER = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, ID = /^[a-z0-9][a-z0-9-]{0,60}$/i;

/* ================================ pure ================================ */
const key = (v, id) => v + "#" + id;
/** a run the page sent -> the record kept (sizes clipped, unknown status = error) | {error} */
function clean(r) {
  const x = r || {};
  const version = str(x.version, 20), id = str(x.id, 64);
  if (!VER.test(version) || !ID.test(id)) return { error: "a run needs its item's version (3.365.0) and id" };
  let status = STATUS.includes(x.status) ? x.status : "error";
  const checks = (Array.isArray(x.checks) ? x.checks : []).slice(0, MAX_CHECKS).map((c) => ({ name: str(c && c.name, 300), ok: !!(c && c.ok), got: c && c.got !== undefined ? str(typeof c.got === "string" ? c.got : JSON.stringify(c.got), 600) : "" }));
  if (status === "pass" && checks.some((c) => !c.ok)) status = "fail";               // never "passed" with a failed check
  if (status === "pass" && !checks.length) status = "error";                          // nor with nothing checked
  return {
    version, id, status, checks,
    title: str(x.title, 300), feature: str(x.feature, 120), reason: str(x.reason, 400),
    log: (Array.isArray(x.log) ? x.log : []).slice(-MAX_LOG).map((l) => str(l, 300)),
    at: Number(x.at) > 0 ? Math.round(Number(x.at)) : Date.now(), ms: Math.max(0, Math.round(Number(x.ms) || 0)),
  };
}
/** failures first, then errors, skipped, manual, passed; within each the newest version first, then the item order */
function order(list) {
  const vk = (v) => String(v).split(".").reduce((a, n) => a * 10000 + Number(n || 0), 0);
  return list.slice().sort((a, b) => (RANK[a.status] - RANK[b.status]) || (vk(b.version) - vk(a.version)) || ((a.n || 0) - (b.n || 0)));
}
function counts(list) {
  const c = { pass: 0, fail: 0, error: 0, skip: 0, manual: 0, confirmed: 0, waiting: 0 };
  for (const r of list) { c[r.status]++; if (r.confirmed) c.confirmed++; else if (r.status === "pass" || r.status === "fail" || r.status === "error") c.waiting++; }
  return c;
}

/* ================================ files ================================ */
/** every kept run, ordered (failures first) + the counts + reports still waiting to be sent */
function list(o) {
  const F = files(o), st = readJson(F.state, {});
  const items = Object.values(st);
  return { results: order(items), counts: counts(items), queue: readJson(F.queue, []).length };
}
function get(version, id, o) { return readJson(files(o).state, {})[key(version, id)] || null; }

/** a run from the page -> kept (its screenshots written; a run of the same item replaces the last one, its answer cleared) */
function save(r, o) {
  const rec = clean(r);
  if (rec.error) return rec;
  const F = files(o), st = readJson(F.state, {}), k = key(rec.version, rec.id), old = st[k];
  fs.mkdirSync(F.shots, { recursive: true });
  for (const f of (old && old.shots) || []) { try { fs.unlinkSync(path.join(F.shots, path.basename(String((f && f.file) || f)))); } catch (e) { /* gone */ } }
  rec.shots = [];
  const shots = (r && Array.isArray(r.shots) ? r.shots : []).slice(0, MAX_SHOTS);
  shots.forEach((s, i) => {
    const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String((s && s.url) || s || ""));
    if (!m) return;
    const buf = Buffer.from(m[2], "base64");
    if (!buf.length || buf.length > MAX_SHOT_BYTES) return;
    const name = (rec.version + "-" + rec.id + "-" + i + "-" + rec.at).replace(/[^a-z0-9.-]/gi, "_") + (m[1] === "png" ? ".png" : ".jpg");
    fs.writeFileSync(path.join(F.shots, name), buf);
    rec.shots.push({ file: name, label: str(s && s.label, 120) });
  });
  rec.confirmed = null;
  st[k] = rec; writeJson(F.state, st);
  return { ok: true, result: rec };
}
/** a screenshot's path (only names this module wrote) | null */
function shotPath(name, o) {
  const n = path.basename(String(name || ""));
  if (!/^[a-z0-9._-]+\.(jpg|png)$/i.test(n)) return null;
  const f = path.join(files(o).shots, n);
  return fs.existsSync(f) ? f : null;
}

/** the admin's answer: {version, id, ok, note} -> the checklist marked, the website report queued (and sent if it can be) */
async function confirm(a, o) {
  const x = a || {}, version = str(x.version, 20), id = str(x.id, 64), ok = x.ok === true;
  const note = str(x.note, 600).replace(/\s+/g, " ").trim();
  const F = files(o), st = readJson(F.state, {}), rec = st[key(version, id)];
  if (!rec) return { error: "no self-test of " + id + " in " + version + " - run it first" };
  if (!ok && note.length < 3) return { error: "say what is wrong (a few words) - then ✗ saves it" };
  const TC = (o && o.testerChecks) || require("./testerChecks");
  const how = rec.status === "pass" ? "self-test passed " + rec.checks.length + " checks" : "self-test " + rec.status;
  const m = TC.mark({ version, id, state: ok ? "works" : "broken", note: ok ? how + ", confirmed" : note + " (" + how + ")" }, Object.assign({}, o, { base: baseOf(o) }));
  if (m && m.error) return m;
  rec.confirmed = { ok, note: ok ? "" : note, at: Date.now(), sent: false };
  st[key(version, id)] = rec; writeJson(F.state, st);
  if (rec.feature) {
    const q = readJson(F.queue, []).filter((r) => r.feature !== rec.feature);
    q.push({ feature: rec.feature, version, works: ok, item: id, note: ok ? how : note });
    writeJson(F.queue, q);
  }
  const sent = await flush(o);
  return { ok: true, result: get(version, id, o), sent };
}

/** the waiting reports -> the Community (admins only there too). {sent, left, error?}; a refused one (not admin, bad) is dropped with its error kept */
async function flush(o) {
  const F = files(o), q = readJson(F.queue, []);
  if (!q.length) return { sent: 0, left: 0 };
  const call = (o && o.call) || CALL || ((a, b) => require("./community").call(a, b));
  const left = []; let sent = 0, error = "";
  for (const r of q) {
    let j = null;
    try { j = await call("feature_report", r); } catch (e) { j = { ok: false, network: true, error: String(e.message || e) }; }
    if (j && j.ok) {
      sent++;
      const st = readJson(F.state, {}), rec = st[key(r.version, r.item)];
      if (rec && rec.confirmed) { rec.confirmed.sent = true; writeJson(F.state, st); }
    } else {
      error = (j && j.error) || "not sent";
      const status = j && j.status;
      if (j && (j.network || !status || status >= 500 || status === 401)) left.push(r);   // try again later
    }
  }
  writeJson(F.queue, left);
  return Object.assign({ sent, left: left.length }, error ? { error } : {});
}

module.exports = { STATUS, MAX_SHOTS, key, clean, order, counts, list, get, save, shotPath, confirm, flush, files, setBase, setCall };
