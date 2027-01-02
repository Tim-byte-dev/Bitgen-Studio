// bitGen Studio — lib/updater.js (2.540.5): ⟳ UPDATE bitGen Studio FROM GITHUB (Settings ▸ General ▸ Updates).
//
// Tim: "add an update button to update bitgen from github". Two kinds of install:
//   GIT    the folder is a clone (Tim's D:\Bitgen-Studio from the repo): fetch, then the branch is moved to GitHub's
//          (reset --hard origin/<branch>) - after a COPY of every tracked file you changed goes to
//          backups/update-<time>/, and your own files the app writes (quick_prompts.json) are put back after. A folder
//          with commits of its own (a developer's repo, ahead of GitHub) is refused - git is for that.
//   ZIP    installed from the full zip (no .git): GitHub's zip of the branch, its files copied over the app's; your
//          projects, settings, models, venvs, ComfyUI are not in the repo so they are never touched; files the repo
//          deleted stay (harmless).
//   Then, when they changed: npm install (package-lock.json), pip install -r requirements.txt (the app's Python).
//   A restart finishes it (Electron: ⟳ Restart now; a browser: close the window running start.bat and start again).
//
//   3.185.0 (Tim: "update only versions verified working by a registered tester. when user clones the repo or installs only
//   the verified components will be available to them"): TWO BRANCHES - main gets every release (the testers' updates),
//   stable only the versions a tester verified (.github/workflows/stable.yml moves it). This install follows stable, or main
//   when the Community says it is a tester (lib/adminGate.js); update.branch in config.json (a developer) or a clone on
//   another branch keeps that. stable not on GitHub yet = main. A copy NEWER than stable (it was on main; or an admin held
//   a version back) is moved back to stable - GitHub's own commits only, never a developer's.
//   3.605.0 (Tim: "can we have digital signing in place so if git gets hacked it doesn't hack everyone"): what came down is checked
//   against a signature BEFORE one file is replaced (lib/updateSign.js; the keys: lib/updateKeys.js, none yet = not switched on).
//   "verified" takes signed versions only. A tester (main) / a developer's branch gets versions nobody has signed yet: then the job
//   stops and asks, with the files' fingerprint to compare (job().ask, answer(yes)); the automatic update never goes past that.
//   info()               {version, mode, repo, branch, channel, auto, dir}
//   check()              {current, latest, newer, behind, commits[], mode, error}
//   start() / job()      one update at a time; job {state running | done | error, lines[], from, to, restart}
//   pure: cmpVersion(a, b), repoOf(url), USER_FILES
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const core = require("./core");
const X = require("./setupExec");
const SIGN = require("./updateSign");

const DEFAULT_REPO = "Tim-byte-dev/bitgen-studio", DEFAULT_BRANCH = "main", STABLE = "stable", TEST = "main";
// files the app WRITES that the repo also carries - kept as they are on this machine
// 2.591.0: in misc/ now - the root one of an older install is kept too (lib/miscMigrate.js moves it into misc/ at start)
const USER_FILES = ["misc/quick_prompts.json", "quick_prompts.json"];
const BASE = () => core.BASE;

/** "2.540.4" vs "2.540.10" -> -1 / 0 / 1 */
function cmpVersion(a, b) {
  const pa = String(a || "0").split(/[.+-]/).map((x) => parseInt(x, 10) || 0), pb = String(b || "0").split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}
/** a GitHub remote URL -> "owner/repo" | "" */
function repoOf(url) {
  const m = /github\.com[/:]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(String(url || "").trim());
  return m ? `${m[1]}/${m[2]}` : "";
}
function localVersion(base) { try { return JSON.parse(fs.readFileSync(path.join(base || BASE(), "package.json"), "utf8")).version || ""; } catch { return ""; } }
function cfg() { const u = (core.getConfig() || {}).update || {}; return { repo: String(u.repo || "").trim(), branch: String(u.branch || "").trim() }; }
function gitBin() {
  try { const SR = require("./setupRun"); return X.which("git", SR.runtimeDirs()) || ""; } catch { return X.which("git") || ""; }
}
// 2.747.0: the check stays well inside the server's 5-minute request limit; the update's own download has an hour
const LS_MS = 30000, CHECK_FETCH_MS = 60000, UPDATE_FETCH_MS = 60 * 60000;
const GIT_ENV = () => Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" });

/** run git and collect its stdout lines -> {code, out[]} */
async function git(args, opts) {
  const o = opts || {}, out = [];
  const code = await (o.run || X.run)(o.git || gitBin(), ["-c", "gc.auto=0"].concat(args), { cwd: o.cwd || BASE(), env: GIT_ENV(), timeout: o.timeout || 10 * 60000,
    log: (l, err) => { const cmd = /^> /.test(l); if (!err && !cmd) out.push(l); if (o.log && (o.echo || (err && !cmd))) o.log(l, err); } });
  return { code, out };
}

/** what this install is */
function info(base) {
  const b = base || BASE();
  const isGit = fs.existsSync(path.join(b, ".git"));
  const c = cfg();
  let repo = c.repo || "", branch = c.branch || "";
  if (isGit) {
    try {
      const conf = fs.readFileSync(path.join(b, ".git", "config"), "utf8");
      const m = /\[remote "origin"\][^[]*?url\s*=\s*(\S+)/.exec(conf);
      if (m && !repo) repo = repoOf(m[1]);
      const head = fs.readFileSync(path.join(b, ".git", "HEAD"), "utf8").trim();
      const hb = /^ref: refs\/heads\/(.+)$/.exec(head);
      if (hb && !branch && hb[1] !== STABLE && hb[1] !== TEST) branch = hb[1];   // 3.185.0: another branch = a developer's, kept
    } catch { /* fall back */ }
  }
  // 3.185.0: the channel - a tester follows main (every release), everyone else stable (the verified ones)
  const auto = !branch, tester = auto ? (() => { try { return require("./adminGate").isTester(); } catch { return false; } })() : false;
  return { version: localVersion(b), mode: isGit ? "git" : "zip", repo: repo || DEFAULT_REPO, branch: branch || (tester ? TEST : STABLE),
    channel: auto ? (tester ? "testing" : "verified") : "fixed", auto, tester, dir: b, git: isGit ? !!gitBin() : null };
}
/** 3.185.0: stable not on GitHub yet (before its first verified version) = main, as before; the tester answer asked first */
async function settle(I, o) {
  if (!I.auto) return I;
  if (!o.noGate) {
    const t = await require("./adminGate").testerNow(4000).catch(() => false);
    if (t !== I.tester) { I.tester = t; I.branch = t ? TEST : STABLE; I.channel = t ? "testing" : "verified"; }
  }
  if (I.branch === STABLE) {
    let none = false;
    if (I.mode === "git" && (o.git || gitBin())) {                       // a clone: ask its own remote (a few bytes)
      const ls = await git(["ls-remote", "--heads", "origin", STABLE], { cwd: I.dir, run: o.run, git: o.git, timeout: LS_MS });
      none = ls.code === 0 && !ls.out.some((l) => /refs\/heads\/stable\s*$/.test(l));
    } else {
      const r = await (o.getJson || X.getJson)(`https://raw.githubusercontent.com/${I.repo}/${STABLE}/package.json`, { "Cache-Control": "no-cache" });
      none = r.status === 404;
    }
    if (none) { I.branch = TEST; I.note = "GitHub has no stable branch yet - main"; }
  }
  return I;
}

/** is there something newer on GitHub? */
async function check(opts) {
  const o = opts || {};
  const I = await settle(info(o.base), o);
  const res = { current: I.version, latest: "", newer: false, behind: 0, ahead: 0, commits: [], mode: I.mode, repo: I.repo, branch: I.branch, channel: I.channel, error: "" };
  const get = o.getJson || X.getJson;
  const r = await get(`https://raw.githubusercontent.com/${I.repo}/${I.branch}/package.json`, { "Cache-Control": "no-cache" });
  if (r.status === 200 && r.json && r.json.version) res.latest = String(r.json.version);
  else res.error = r.status === 404 ? `${I.repo} (${I.branch}) has no package.json on GitHub - is the repo public and the branch right?` : `could not reach GitHub (${r.error || "HTTP " + r.status})`;
  if (I.mode === "git" && (o.git || gitBin())) {
    // 2.747.0 (Tim's "failed to fetch"): the check is ONE web request, and the server drops a request after 5 min (Node's
    // requestTimeout) - a full `git fetch` here (every release ~13 MB of PDFs) on a slow line or a few releases behind
    // ran past it. So: GitHub's newest commit first (ls-remote, a few bytes); the commits are only counted when they are
    // here already or a SHORT fetch brings them; otherwise "newer" stands and ⤓ Update now (a background job, no limit)
    // downloads them.
    const G = (args, t) => git(args, { cwd: I.dir, run: o.run, git: o.git, timeout: t });
    const ls = await G(["ls-remote", "origin", "refs/heads/" + I.branch], LS_MS);
    const sha = ((/^([0-9a-f]{40})\s/m.exec(ls.out.join("\n")) || [])[1]) || "";
    const head = ((await G(["rev-parse", "HEAD"], LS_MS)).out[0] || "").trim();
    let ref = "";
    if (sha && sha === head) ref = "HEAD";
    else if (sha && (await G(["cat-file", "-e", sha + "^{commit}"], LS_MS)).code === 0) ref = sha;
    else {
      const f = await G(["fetch", "--quiet", "origin", I.branch], CHECK_FETCH_MS);
      if (f.code === 0) ref = sha && (await G(["cat-file", "-e", sha + "^{commit}"], LS_MS)).code === 0 ? sha : "FETCH_HEAD";
      else if (sha) { res.behind = 1; res.more = true; res.note = "GitHub has newer commits - ⤓ Update now downloads them"; }
      else if (!res.error) res.error = ls.code === -2 || f.code === -2 ? "GitHub did not answer in time - check the network" : "git could not reach GitHub - check the network";
    }
    if (ref && ref !== "HEAD") {
      const b = await G(["rev-list", "--left-right", "--count", `HEAD...${ref}`], LS_MS);
      const m = /(\d+)\s+(\d+)/.exec(b.out.join(" "));
      if (m) { res.ahead = +m[1]; res.behind = +m[2]; }
      const lg = await G(["log", "--oneline", "--no-decorate", "-n", "30", `HEAD..${ref}`], LS_MS);
      res.commits = lg.out.filter(Boolean);
    }
  }
  // 3.605.0: signed? (the files themselves are checked when they are here)
  if (keysOf(o).length && res.latest) { const q = await SIGN.fetchFor(res.latest, { getJson: get, repo: I.repo, keys: keysOf(o) }); res.signed = !!q.st; if (!q.st) res.unsigned = q.why; }
  res.newer = res.latest ? cmpVersion(res.latest, res.current) > 0 || res.behind > 0 : res.behind > 0;
  // 3.185.0: this copy is NEWER than the verified one (it followed main, or an admin held a version back) - ⤓ Update goes back
  if (I.auto && I.branch === STABLE && res.latest && cmpVersion(res.latest, res.current) < 0) {
    res.back = true; res.newer = true;
    res.note = `${res.current} is not verified - ⤓ Update goes back to ${res.latest}, the newest version a tester checked`;
  }
  return res;
}

/* ---------------- 3.605.0: is it ours? */
const keysOf = (o) => (o && o.keys) || require("./updateKeys");
/** tree = what came down {root, version} -> {ok} | {ok: false, error}. Nothing has been replaced yet */
async function gate(ctx, tree) {
  const { log, I } = ctx, keys = ctx.keys || [], fp = SIGN.fingerprint(tree.root);
  const q = await SIGN.fetchFor(tree.version, { getJson: ctx.getJson || X.getJson, repo: I.repo, keys }), d = q.st ? SIGN.decide(tree, q.st, SIGN.seen(I.dir)) : { ok: false, why: q.why };
  if (d.ok) { log(`[ok] signed by ${q.by}: these are the files of ${tree.version} (${fp})`, false); ctx.signed = q.st; return { ok: true }; }
  if (I.channel === "verified") return { ok: false, error: `${tree.version || "this version"} was NOT put in place: ${d.why}. Your bitGen Studio is as it was. If it stays like this, look at the Discussions on tigerart.com.au before you do anything else` };
  log(`[warn] ${tree.version || "this version"}: ${d.why}. Its fingerprint: ${fp}`, true);
  if (!ctx.ask) return { ok: false, error: `${tree.version || "the new version"} is not signed (${d.why}) - by itself bitGen Studio takes only signed versions; press Update now to decide yourself` };
  if (!(await ctx.ask({ version: tree.version, why: d.why, fingerprint: fp }))) return { ok: false, error: "stopped - nothing was changed" };
  log("[..] you said the fingerprint is right", false); return { ok: true };
}

/* ---------------- the update */
function stamp() { return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19); }
function readSafe(p) { try { return fs.readFileSync(p); } catch { return null; } }

/** git mode: back up changes, move to origin/<branch>, put the user's files back -> {ok, error, changed[]} */
async function updateGit(ctx) {
  const { log, I } = ctx, o = { cwd: I.dir, run: ctx.run, git: ctx.git, log };
  if (!(ctx.git || gitBin())) return { ok: false, error: "git is not installed here - install Git, or update from the full zip" };
  log(`[..] fetching ${I.repo} (${I.branch})`, false);
  // 3.185.0: the branch named in full - a clone made of main alone (or an older one) has no origin/stable otherwise
  const spec = (br) => `+refs/heads/${br}:refs/remotes/origin/${br}`;
  if ((await git(["fetch", "--progress", "origin", spec(I.branch)], Object.assign({ echo: true, timeout: UPDATE_FETCH_MS }, o))).code !== 0) return { ok: false, error: "git fetch failed - check the network" };
  const cnt = await git(["rev-list", "--left-right", "--count", `HEAD...origin/${I.branch}`], o);
  const m = /(\d+)\s+(\d+)/.exec(cnt.out.join(" ")); const ahead = m ? +m[1] : 0, behind = m ? +m[2] : 0;
  let back = false;
  if (ahead > 0) {
    // 3.185.0: ahead of stable with GitHub's OWN commits (it followed main; a version was held back) = back to the verified one
    let ours = true;
    if (I.auto && I.branch !== TEST && (await git(["fetch", "--quiet", "origin", spec(TEST)], Object.assign({ timeout: UPDATE_FETCH_MS }, o))).code === 0)
      ours = (await git(["merge-base", "--is-ancestor", "HEAD", "origin/" + TEST], o)).code !== 0;
    if (ours) return { ok: false, error: `this folder has ${ahead} commit(s) of its own that are not on GitHub - it is a developer's copy; update it with git (pull / merge) instead` };
    back = true;
    log(`[..] this copy is newer than the verified version (${ahead} commit(s) not checked by a tester yet) - going back to ${I.branch}`, false);
  }
  if (!behind && !back) { log("[ok] already up to date with GitHub", false); return { ok: true, changed: [], upToDate: true }; }
  const before = (await git(["rev-parse", "HEAD"], o)).out[0] || "";
  let to = `origin/${I.branch}`;
  if ((ctx.keys || []).length) {
    to = ((await git(["rev-parse", "--verify", to + "^{commit}"], o)).out[0] || "").trim(); if (!/^[0-9a-f]{40,64}$/.test(to)) return { ok: false, error: "git does not say which commit came down" };
    log("[..] checking the signature", false);
    let t; try { t = await SIGN.treeOfGit(ctx.git || gitBin(), I.dir, to); } catch (e) { return { ok: false, error: "what came down cannot be checked, so nothing was changed: " + (e.message || e) }; }
    const g = await gate(ctx, t); if (!g.ok) return g;
  }
  // the tracked files changed on this machine -> a copy first (the user's own files are put back after)
  const st = await git(["status", "--porcelain", "--untracked-files=no"], o);
  const changed = st.out.map((l) => l.slice(3).trim().replace(/^"|"$/g, "")).filter(Boolean);
  const keep = {};
  for (const f of USER_FILES) { const b = readSafe(path.join(I.dir, f)); if (b) keep[f] = b; }
  const others = changed.filter((f) => !USER_FILES.includes(f));
  if (others.length) {
    const bk = path.join(I.dir, "backups", "update-" + stamp());
    for (const f of others) {
      const src = path.join(I.dir, f), dst = path.join(bk, f);
      try { if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); } } catch { /* next */ }
    }
    log(`[warn] ${others.length} app file(s) you changed are replaced by GitHub's - a copy is in ${bk}: ${others.slice(0, 8).join(", ")}${others.length > 8 ? " …" : ""}`, true);
  }
  log(back ? `[..] moving to GitHub's ${I.branch} (the verified version)` : `[..] moving to GitHub's ${I.branch} (${behind} new commit(s))`, false);
  if ((await git(["reset", "--hard", to], Object.assign({ echo: true }, o))).code !== 0) return { ok: false, error: "git reset failed - see the log" };
  for (const f of Object.keys(keep)) { try { fs.writeFileSync(path.join(I.dir, f), keep[f]); } catch { /* read-only? */ } }
  const diff = await git(["diff", "--name-only", before, "HEAD"], o);
  return { ok: true, changed: diff.out.filter(Boolean) };
}

/** zip mode: GitHub's zip of the branch over the app (the user's files kept) -> {ok, error, changed[]} */
async function updateZip(ctx) {
  const { log, I } = ctx;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bgupd-"));
  try {
    const url = `https://codeload.github.com/${I.repo}/zip/refs/heads/${I.branch}`;
    log(`[..] downloading ${url}`, false);
    const zip = path.join(tmp, "repo.zip");
    const r = await (ctx.download || X.download)(url, zip, {});
    if (!r.ok) return { ok: false, error: `download failed (${r.error || r.status})` };
    const out = path.join(tmp, "x");
    require("./unzip").extract(zip, out);
    const tops = fs.readdirSync(out); const top = tops.length === 1 ? path.join(out, tops[0]) : out;
    if (!fs.existsSync(path.join(top, "package.json")) || !(fs.existsSync(path.join(top, "misc", "server.js")) || fs.existsSync(path.join(top, "server.js")))) return { ok: false, error: "the download does not look like bitGen Studio (no package.json / misc/server.js)" };
    if ((ctx.keys || []).length) {
      log("[..] checking the signature", false);
      let t; try { t = SIGN.treeOfDir(top); } catch (e) { return { ok: false, error: "what came down cannot be checked, so nothing was changed: " + (e.message || e) }; }
      const g = await gate(ctx, t); if (!g.ok) return g;
    }
    const changed = [];
    const walk = (rel) => {
      for (const e of fs.readdirSync(path.join(top, rel), { withFileTypes: true })) {
        const r2 = rel ? rel + "/" + e.name : e.name;
        if (e.isDirectory()) { if (r2 === ".git") continue; walk(r2); continue; }
        const dst = path.join(I.dir, ...r2.split("/"));
        if (USER_FILES.includes(r2) && fs.existsSync(dst)) continue;          // the user's own copy stays
        const nb = fs.readFileSync(path.join(top, ...r2.split("/"))), ob = readSafe(dst);
        if (ob && ob.equals(nb)) continue;
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, nb); changed.push(r2);
      }
    };
    walk("");
    log(`[ok] ${changed.length} file(s) updated`, false);
    return { ok: true, changed };
  } finally { require("./setupPacks").safeRm(tmp, log); }
}

/** after the files: npm / pip when their lists changed */
async function deps(ctx, changed) {
  const { log, I } = ctx, run = ctx.run || X.run;
  let SR = null; try { SR = require("./setupRun"); } catch { SR = null; }
  const env = SR ? SR.env() : process.env;
  if (changed.some((f) => f === "package-lock.json" || f === "package.json")) {
    const npm = X.which("npm", SR ? SR.runtimeDirs() : []);
    if (npm) {
      log("[..] the Node packages changed - npm install", false);
      const c = await run(npm, ["install", "--omit=dev", "--no-audit", "--no-fund"], { cwd: I.dir, env, log, shell: X.IS_WIN, timeout: 20 * 60000 });
      if (c !== 0) log("[warn] npm install did not finish - run start.bat again (it installs them)", true);
    } else log("[warn] the Node packages changed but npm was not found - start.bat installs them on the next start", true);
  }
  const reqF = changed.includes("misc/requirements.txt") ? "misc/requirements.txt" : changed.includes("requirements.txt") ? "requirements.txt" : "";   // 2.591.0: misc/
  if (reqF && fs.existsSync(path.join(I.dir, ...reqF.split("/")))) {
    const py = SR ? SR.appPython() : "";
    if (py) {
      log("[..] the Python packages changed - pip install -r requirements.txt", false);
      const c = await run(py, ["-m", "pip", "install", "-r", path.join(I.dir, ...reqF.split("/")), "--progress-bar", "off"], { cwd: I.dir, env, log, timeout: 30 * 60000 });
      if (c !== 0) log("[warn] pip install -r requirements.txt did not finish - see above", true);
    }
  }
}

let J = null, answerTo = null;
function job() { return J; }
/** the answer to job().ask */
function answer(yes) { if (!J || !J.ask || !answerTo) return { error: "nothing was asked" }; const f = answerTo; answerTo = null; J.ask = null; f(yes === true); return { ok: true }; }
function start(opts) {
  const o = opts || {};
  if (J && J.state === "running") return { error: "an update is already running" };
  const I = info(o.base);
  J = { state: "running", lines: [], from: I.version, to: "", mode: I.mode, branch: I.branch, restart: false, error: "", started: Date.now() };
  const me = J;
  const log = (l, err) => { me.lines.push((err ? "! " : "") + String(l)); if (me.lines.length > 3000) me.lines.splice(0, me.lines.length - 3000); };
  const ctx = { log, I, run: o.run, git: o.git, download: o.download, getJson: o.getJson, keys: keysOf(o),
    ask: o.auto ? null : (q) => new Promise((ok) => { me.ask = q; answerTo = ok; }) };
  (async () => {
    await settle(I, o); me.branch = I.branch;                               // 3.185.0: testing (main) or verified (stable)
    log(`[..] bitGen Studio ${I.version} - ${I.mode === "git" ? "a git clone" : "installed from a zip"} of ${I.repo} (${I.branch}${I.auto ? I.channel === "testing" ? " - you are a tester: every new version" : " - the versions a tester verified" : ""})`, false);
    if (I.note) log("[..] " + I.note, false);
    // 3.427.0: the root files the app hides (lib/rootHide.js) are shown first - git, the zip's copies and npm (its own process) write
    // them, and Windows will not overwrite a hidden file; the restart hides them again
    try { const shown = require("./rootHide").showFiles(I.dir || BASE()); if (shown.length) log(`[..] showed ${shown.length} hidden file(s) in the install folder for the update`); } catch (e) { /* fine */ }
    const r = I.mode === "git" ? await updateGit(ctx) : await updateZip(ctx);
    if (!r.ok) throw new Error(r.error);
    if (r.changed && r.changed.length) await deps(ctx, r.changed);
    if (ctx.signed) SIGN.keepSeen(I.dir, ctx.signed);
    me.to = localVersion(I.dir);
    me.restart = !!(r.changed && r.changed.length);
    if (!r.upToDate && r.changed && r.changed.length) { try { require("./updateCache").updated(I.dir || BASE()); } catch (e) { /* fine */ } }   // 3.257.0: the cache is cleared at the next start
    me.state = "done";
    log(r.upToDate ? `[done] already the newest (${me.to})` : `[done] updated ${me.from} -> ${me.to}${me.restart ? " - restart bitGen Studio to finish" : ""}`, false);
  })().catch((e) => { me.state = "error"; me.error = String((e && e.message) || e); log("[failed] " + me.error, true); });
  return { ok: true };
}

module.exports = { LS_MS, CHECK_FETCH_MS, UPDATE_FETCH_MS, DEFAULT_REPO, DEFAULT_BRANCH, STABLE, TEST, settle, USER_FILES, cmpVersion, repoOf, info, check, start, job, answer, gate, updateGit, updateZip, localVersion, _reset: () => { J = null; } };
