// bitGen Studio — lib/humanoitAddon.js (3.531.0): Settings ▸ Add-ons ▸ 🧍 Humanoit - a 3D character editor (body, face, hair, sewn clothes, animation) whose
// characters walk into the Sketcher. Tim (24 Dec, verbatim): "can we add tgis to sketcher, https://github.com/azakhary/humanoit/tree/main".
//
// Humanoit (Avetis Zakharyan; github.com/azakhary/humanoit): its CODE is MIT. Its CHARACTER DATA is not: 83 MB from humanoit.dev that hold MetaHuman data of
// Epic Games, under Epic's Unreal Engine End User License Agreement. bitGen ships neither. The code is fetched at the version bitGen was checked with (PIN);
// the character data only when the user ticks that they have read and accept Epic's terms - Humanoit's own setup asks for the same and gets that answer.
// The install, into <app>/humanoit/:
//   code/   the repository at PIN, its packages (npm ci), its editor built (npm run build:web)      home/   the character data      inbox/  exports on the way in
// Then misc/humanoit_serve.mjs runs it on http://127.0.0.1:5850/editor (the browser: Chrome or Edge) and takes its exported .glb; lib/humanoitRig.js makes each
// one ready for the Sketcher (models3d/<name>_humanoit.glb - exported again = the same character, changed).
//   paths / missing / status / install / remove      start() / stop() / running()      take() -> what came in, converted      bring(buf, name) -> {model, name, info}
"use strict";
const fs = require("fs"), path = require("path");
const core = require("./core"), X = require("./setupExec");

const REPO = "https://github.com/azakhary/humanoit", PIN = "933db0b9be735772aaec8ba076e97b060e168213", PORT = 5850, NEED = [22, 12];
const TERMS = "https://www.unrealengine.com/eula/unrealengine";
const LINKS = [{ label: "Humanoit (GitHub, code MIT)", url: REPO, kind: "pack", dest: "humanoit/code" }, { label: "Epic's Unreal Engine terms (for the character data)", url: TERMS, kind: "model", dest: "humanoit/home" }, { label: "Humanoit's own list of licences", url: REPO + "/blob/main/LICENSES.md", kind: "pack", dest: "humanoit/code" }];
const ITEMS = [
  { id: "code", label: "The editor (its code, MIT) and its packages", for: "github.com/azakhary/humanoit - needs Node.js 22.12 or newer", need: true, dflt: true, size: "about 300 MB" },
  { id: "data", label: "The character data - tick ONLY if you have read Epic's terms and accept them", for: "83 MB from humanoit.dev. They hold MetaHuman data of Epic Games under the Unreal Engine End User License Agreement (the link below). The editor cannot make a character without them", need: false, dflt: false, size: "83 MB" }];
const NOTICE = "Humanoit by Avetis Zakharyan. A character you export carries Epic's terms too - read them before you sell or share it.";

function paths(base) {
  const b = base || process.env.BITGEN_ADDON_BASE || core.BASE, dir = path.join(b, "humanoit"), code = path.join(dir, "code"), home = path.join(dir, "home");
  return { dir, code, home, inbox: path.join(dir, "inbox"), start: path.join(code, "scripts", "start-editor.mjs"), built: path.join(code, "output", "web", "editor.html"), model: path.join(home, "PrivateAssets", "CharacterRuntime", "sha256.json"), mats: path.join(home, "PrivateAssets", "Materials", "manifest.json"), marker: (id) => path.join(dir, id + ".ok") };
}
const has = (p) => { try { return fs.statSync(p).size > 0; } catch (e) { return false; } }, read = (p) => { try { return fs.readFileSync(p, "utf8").trim(); } catch (e) { return ""; } };
const haveCode = (base) => { const p = paths(base); return has(p.start) && read(p.marker("built")) === PIN && has(p.built); }, haveData = (base) => { const p = paths(base); return has(p.model) && has(p.mats); };
function missing(base) { const out = []; if (!haveCode(base)) out.push({ id: "code", what: "the editor", how: "Install" }); if (!haveData(base)) out.push({ id: "data", what: "its character data", how: "read Epic's terms, tick it, Install" }); return out; }
function status(base) {
  const m = missing(base), items = ITEMS.map((it) => Object.assign({}, it, { present: it.id === "code" ? haveCode(base) : haveData(base) }));
  return { installed: !m.length, items, running: !!running(), url: running() ? running().url : "", note: !m.length ? "ready - Sketcher ▸ 🧍 Humanoit. " + NOTICE : !fs.existsSync(paths(base).dir) ? "not installed. " + NOTICE : "almost: " + m.map((x) => `${x.what} (${x.how})`).join("; ") + ". " + NOTICE };
}
/** Node 22.12+ and its npm: {node, npm (the .js of it), v} | {error} */
async function nodeTools(ctx) {
  const c = ctx || {}, node = c.node || X.which("node", require("./setupRun").runtimeDirs()); if (!node) return { error: "Node.js was not found - install the LTS version from nodejs.org, then Install again" };
  let v = ""; await (c.run || X.run)(node, ["--version"], { log: (l) => { const m = /^v(\d+\.\d+\.\d+)/.exec(String(l).trim()); if (m) v = m[1]; }, env: process.env, timeout: 20000 });
  const [a, b] = v.split(".").map(Number); if (!(a > NEED[0] || (a === NEED[0] && b >= NEED[1]))) return { error: `Humanoit needs Node.js ${NEED.join(".")} or newer - this computer has ${v || "none that answers"}. Install the LTS version from nodejs.org, then Install again` };
  let real = node; try { real = fs.realpathSync(node); } catch (e) { /* as it is */ }
  const cands = [real, node].flatMap((n) => [path.join(path.dirname(n), "node_modules", "npm", "bin", "npm-cli.js"), path.join(path.dirname(n), "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")]), npm = c.npm || cands.find(has); if (!npm) return { error: "npm was not found beside Node.js - install the LTS version from nodejs.org, then Install again" };
  return { node, npm, v };
}
function envFor(ctx, node) { const e = Object.assign({}, (ctx && ctx.env) || process.env), k = Object.keys(e).find((x) => x.toUpperCase() === "PATH") || "PATH"; e[k] = [path.dirname(node), e[k] || ""].join(path.delimiter); delete e.NODE_ENV; e.NODE_OPTIONS = "--max-old-space-size=6144"; /* its build needs more than the 2 GB Node takes on a small computer */ delete e.ELECTRON_RUN_AS_NODE; e.HUMANOIT_EDITOR_ORIGIN = ""; e.CI = "1"; return e; }
/** the repository exactly at PIN (GitHub's zip of that commit) */
async function fetchCode(dest, log) {
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "bghum-")), zip = path.join(tmp, "h.zip"), SP = require("./setupPacks");
  try {
    log(`[..] ${REPO} (version ${PIN.slice(0, 7)})`, false); const r = await X.download(`https://codeload.github.com/azakhary/humanoit/zip/${PIN}`, zip, {}); if (!r.ok) return { ok: false, error: r.error };
    const out = path.join(tmp, "x"); require("./unzip").extract(zip, out); const top = fs.readdirSync(out), src = top.length === 1 ? path.join(out, top[0]) : out;
    if (fs.existsSync(dest) && !SP.safeRm(dest, log)) return { ok: false, error: "the older version could not be replaced - close Humanoit and try again" };
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.cpSync(src, dest, { recursive: true }); return { ok: true };
  } finally { SP.safeRm(tmp, log); }
}
async function install(ctx) {
  const c = ctx || {}, log = c.log || (() => {}), run = c.run || X.run, p = paths(c.base), picks = Array.isArray(c.picks) ? c.picks : ["code"];
  log("[!!] " + NOTICE, false); stop();
  const t = await (c.tools || nodeTools)(c); if (t.error) return { ok: false, error: t.error };
  log(`[ok] Node.js ${t.v}`, false); const env = envFor(c, t.node), at = { log, env, cwd: p.code };
  fs.mkdirSync(p.dir, { recursive: true });
  if (!has(p.start) || read(p.marker("code")) !== PIN) { const r = await (c.fetchCode || fetchCode)(p.code, log); if (!r.ok || !has(p.start)) return { ok: false, error: "could not fetch Humanoit: " + (r.error || "its editor is not in it") }; fs.writeFileSync(p.marker("code"), PIN); }
  else log("[ok] the code is there", false);
  if (read(p.marker("packages")) !== PIN) { log("[..] its packages (npm ci)", false); if (await run(t.node, [t.npm, "ci", "--include=dev", "--no-audit", "--no-fund"], Object.assign({ timeout: 20 * 60000 }, at)) !== 0) return { ok: false, error: "npm could not install its packages - see the log above" }; fs.writeFileSync(p.marker("packages"), PIN); }
  if (!haveCode(c.base)) { log("[..] building the editor (about a minute)", false); if (await run(t.node, [t.npm, "run", "build:web"], Object.assign({ timeout: 15 * 60000 }, at)) !== 0 || !has(p.built)) return { ok: false, error: "the editor did not build - see the log above" }; fs.writeFileSync(p.marker("built"), PIN); }
  if (haveData(c.base)) log("[ok] the character data is there", false);
  else if (!picks.includes("data")) return { ok: false, missing: missing(c.base), error: `the editor is ready, but it cannot make a character yet: open ${TERMS}, read Epic's terms, and if you accept them tick "The character data" and Install again. (Without them you can still bring in a .glb: Sketcher ▸ 🧍 Humanoit ▸ 📂)` };
  else {
    log(`[..] the character data (83 MB) - you ticked that you have read and accept ${TERMS}`, false); fs.mkdirSync(p.home, { recursive: true });
    if (await run(t.node, [path.join(p.code, "scripts", "local-setup.mjs"), "--home", p.home, "--accept-terms"], Object.assign({ timeout: 30 * 60000 }, at)) !== 0 || !haveData(c.base)) return { ok: false, missing: missing(c.base), error: "the character data did not come (from humanoit.dev) - see the log above, then Install again" };
  }
  log("[ok] 🧍 Humanoit is installed. Sketcher ▸ 🧍 Humanoit ▸ ▶ Open the editor", false); return { ok: true };
}
function remove(base) {
  return async (log) => { stop(); await new Promise((r) => setTimeout(r, 300)); const d = paths(base).dir; log(`[..] removing ${d} (your characters in the projects stay)`, false); return require("./setupPacks").safeRm(d, log) ? { ok: true } : { ok: false, error: `could not remove ${d} - close Humanoit and try again` }; };
}

/* ---- running */
let R = null;
const running = () => (R && R.ready && R.child.exitCode == null ? { url: R.url } : null);
async function start(o) {
  const x = o || {}, p = paths(x.base); if (running()) return running(); if (R && R.wait) return R.wait;
  if (!x.force) { const m = missing(x.base); if (m.length) throw Object.assign(new Error("🧍 Humanoit is not installed yet: " + m.map((q) => q.what).join(" and ")), { status: 409, needs: "humanoit" }); }
  const t = await (x.tools || nodeTools)(x); if (t.error) throw Object.assign(new Error(t.error), { status: 409 });
  const real = (d) => { fs.mkdirSync(d, { recursive: true }); return fs.realpathSync(d); }, port = x.port || PORT, tail = [];
  const child = require("child_process").spawn(t.node, [path.join(__dirname, "..", "misc", "humanoit_serve.mjs"), real(p.code), real(p.home), real(p.inbox), String(port)], { env: envFor(null, t.node), windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  const me = R = { child, ready: false, url: `http://127.0.0.1:${port}/editor` };
  me.wait = new Promise((ok, no) => {
    const end = setTimeout(() => { child.kill(); no(new Error("Humanoit did not start in a minute: " + tail.slice(-3).join(" / "))); }, 60000);
    const see = (d) => { const s = String(d); s.split(/\r?\n/).filter(Boolean).forEach((l) => tail.push(l.slice(0, 300))); if (/^ready /m.test(s)) { clearTimeout(end); me.ready = true; me.wait = null; ok(running()); } };
    child.stdout.on("data", see); child.stderr.on("data", see); child.on("error", (e) => { clearTimeout(end); if (R === me) R = null; no(e); });
    child.on("exit", () => { clearTimeout(end); if (R === me) R = null; if (!me.ready) no(new Error("Humanoit did not start: " + (tail.slice(-3).join(" / ") || "no reason given"))); });
  });
  return me.wait;
}
function stop() { if (!R) return false; const c = R.child; R = null; try { c.stdin.end(); c.kill(); } catch (e) { /* gone */ } return true; }

/* ---- what comes in */
/** an exported .glb -> the project's 3D models, ready to pose; the same name again = the same character */
function bring(buf, name0) {
  const name = String(name0 || "Character").replace(/\.glb$/i, "").replace(/[-_ ](?:game|animation|humanoit)$/i, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 50) || "Character", r = require("./humanoitRig").convert(buf);
  const s = require("./m3d").saveModel(name.replace(/ /g, "_") + "_humanoit.glb", r.glb); return { model: s.name, name, info: r.info };
}
function take(base) {
  const d = paths(base).inbox, out = []; let L = []; try { L = fs.readdirSync(d).filter((f) => /\.glb$/i.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)); } catch (e) { return out; }
  for (const f of L) { const file = path.join(d, f), name = f.replace(/^\d+-\d+-/, ""); try { out.push(bring(fs.readFileSync(file), name)); } catch (e) { out.push({ name: name.replace(/\.glb$/i, ""), error: String((e && e.message) || e) }); } try { fs.unlinkSync(file); } catch (e) { /* taken again next time */ } }
  return out;
}
module.exports = { REPO, PIN, PORT, TERMS, LINKS, ITEMS, NOTICE, paths, missing, status, nodeTools, install, remove, start, stop, running, bring, take };
