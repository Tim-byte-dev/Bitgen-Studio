"use strict";
/**
 * bitGen Studio — lib/testerChecks.js (3.191.0): 🧪 THE TESTERS' CHECKLIST - what each release added, ✓ / ✗ per item.
 *
 * Tim (verbatim): "in the tester callout add a list of items you add in each release and user clicks x or tick to say if
 * it works if it doesn't work the flyout an input to describe the problem. if problems are checked record in a log file
 * as working. i will upload the log file after tests are done. if user doesn't check or x then that item remains open"
 *
 *   misc/test-items.json       {versions: {"<ver>": [{id, text, where}]}} - every release adds its own (the ritual)
 *   logs/tester-checks.json    the answers: {"<ver>#<id>": {state: works|broken, note, at}} - none = still open
 *   logs/tester-log.txt        the log Tim uploads: one line per answer, "✓ WORKS" / "✗ BROKEN … problem: …" /
 *                              "↺ OPEN again", with the version, the item and the time; a summary at the top
 * list(version) -> {version, items [{version, id, text, where, state: open|works|broken, note, at}], open, works,
 *   broken, log}   (the releases up to this version, newest first)
 * mark({version, id, state, note}) -> the item ({error} when unknown / a ✗ without words)
 * logText() -> the log with a fresh summary at the top (what is open, works, broken)
 * opts.base (tests): the folder holding misc/ and logs/ (default the app's).
 */
const fs = require("fs");
const path = require("path");

const STATES = ["works", "broken", "open"];
const baseOf = (o) => (o && o.base) || require("./core").BASE;
const files = (o) => { const b = baseOf(o); return { items: path.join(b, "misc", "test-items.json"), dir: path.join(b, "logs"),
  state: path.join(b, "logs", "tester-checks.json"), log: path.join(b, "logs", "tester-log.txt") }; };
/** "3.190.0" vs "3.189.10": -1 / 0 / 1 */
function cmp(a, b) {
  const x = String(a).split(".").map((n) => parseInt(n, 10) || 0), y = String(b).split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; }
  return 0;
}
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
function catalog(o) {
  const j = readJson(files(o).items, {});
  const v = (j && j.versions) || {};
  const out = {};
  for (const [ver, arr] of Object.entries(v)) {
    if (!/^\d+\.\d+\.\d+$/.test(ver) || !Array.isArray(arr)) continue;
    out[ver] = arr.filter((it) => it && /^[\w-]{1,40}$/.test(String(it.id || "")) && it.text).map((it) => ({ id: String(it.id), text: String(it.text).slice(0, 300), where: String(it.where || "").slice(0, 160) }));
  }
  return out;
}
const versionNow = () => { try { return require("../package.json").version; } catch { return "0.0.0"; } };
const stamp = (t) => new Date(t).toISOString().replace("T", " ").slice(0, 19) + " UTC";

function list(version, o) {
  const cur = /^\d+\.\d+\.\d+$/.test(String(version || "")) ? String(version) : versionNow();
  const cat = catalog(o), st = readJson(files(o).state, {});
  const vers = Object.keys(cat).filter((v) => cmp(v, cur) <= 0).sort((a, b) => cmp(b, a));
  const items = [];
  for (const v of vers) for (const it of cat[v]) {
    const a = st[v + "#" + it.id];
    items.push({ version: v, ...it, state: a && (a.state === "works" || a.state === "broken") ? a.state : "open", note: (a && a.note) || "", at: (a && a.at) || 0 });
  }
  const n = (s) => items.filter((x) => x.state === s).length;
  return { version: cur, items, open: n("open"), works: n("works"), broken: n("broken"), log: files(o).log };
}

function header() {
  return "bitGen Studio — the testers' log (🧪 ▸ each release's items, ✓ works / ✗ broken). Upload this file after testing.\n"
    + "Each line: time | version | item | answer | what it is [| problem: …]\n\n";
}
function mark(a, o) {
  const x = a || {};
  const v = String(x.version || ""), id = String(x.id || ""), state = String(x.state || "");
  if (!STATES.includes(state)) return { error: "state is works, broken or open" };
  const it = (catalog(o)[v] || []).find((i) => i.id === id);
  if (!it) return { error: `no item ${id} in ${v}` };
  const note = String(x.note == null ? "" : x.note).replace(/\s+/g, " ").trim().slice(0, 800);
  if (state === "broken" && note.length < 3) return { error: "say what is wrong (a few words) - then ✗ saves it" };
  const F = files(o);
  fs.mkdirSync(F.dir, { recursive: true });
  const st = readJson(F.state, {});
  const key = v + "#" + id, at = Date.now();
  if (state === "open") delete st[key]; else st[key] = { state, note: state === "broken" ? note : "", at };
  fs.writeFileSync(F.state, JSON.stringify(st, null, 1));
  if (!fs.existsSync(F.log)) fs.writeFileSync(F.log, header());
  const ans = state === "works" ? "✓ WORKS" : state === "broken" ? "✗ BROKEN" : "↺ OPEN again";
  fs.appendFileSync(F.log, [stamp(at), v, id, ans, it.text].join(" | ") + (state === "broken" ? " | problem: " + note : "") + "\n");
  return { ok: true, item: { version: v, ...it, state, note: state === "broken" ? note : "", at: state === "open" ? 0 : at } };
}

/** the log as Tim uploads it: a summary of every item now (open / works / broken) above the answers in order */
function logText(version, o) {
  const L = list(version, o);
  const lines = L.items.map((i) => `  ${i.state === "works" ? "✓" : i.state === "broken" ? "✗" : "·"} ${i.version} ${i.id}: ${i.text}`
    + (i.state === "broken" ? ` - problem: ${i.note}` : i.state === "open" ? " (open)" : ""));
  let body = "";
  try { body = fs.readFileSync(files(o).log, "utf8").replace(header(), ""); } catch { body = ""; }
  return header() + `Summary at ${stamp(Date.now())} - bitGen Studio ${L.version}: ${L.works} work, ${L.broken} broken, ${L.open} open\n`
    + lines.join("\n") + "\n\nAnswers, in order:\n" + (body || "(none yet)\n");
}

module.exports = { list, mark, logText, cmp, catalog, files, STATES };
