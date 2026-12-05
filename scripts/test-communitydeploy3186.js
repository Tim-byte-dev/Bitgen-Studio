#!/usr/bin/env node
/* bitGen Studio 3.186.0 — misc/community-deploy.sh: THE COMMUNITY SERVER ONTO THE WEBSITE BY ITSELF.
 * Tim: "can you bring the folders into the website automatically?". A scratch git repo with a community/ folder, a fake
 * lftp (a folder plays the FTP server - it records every command and the password it was given) and a tiny web server
 * playing api.php?a=info. Checked: the files at REF go up (not README / notes / *.md / a config.php), the website's own
 * config.php stays, nothing is deleted, the password never on the command line, the marker makes a second run a no-op,
 * a change uploads again, a failed check fails the job and writes no marker, no secrets = nothing done; and the two
 * workflows call it (stable.yml after the move, community.yml for the test host). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawn, execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bg-cdep-"));
const repo = path.join(tmp, "repo"), remote = path.join(tmp, "remote"), logf = path.join(tmp, "lftp.log");
fs.mkdirSync(path.join(repo, "community", "lib"), { recursive: true }); fs.mkdirSync(path.join(repo, "community", "notes"), { recursive: true });
fs.mkdirSync(path.join(repo, "misc"), { recursive: true });
fs.copyFileSync(path.join(ROOT, "misc", "community-deploy.sh"), path.join(repo, "misc", "community-deploy.sh"));
const put = (rel, s) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), s); };
put("package.json", JSON.stringify({ version: "3.186.0" }));
put("community/api.php", "<?php // api v1\n"); put("community/relay.php", "<?php // relay\n"); put("community/.htaccess", "Require all denied\n");
put("community/lib/db.php", "<?php // db\n"); put("community/README.md", "# readme\n"); put("community/API.md", "# api\n");
put("community/notes/x.json", "{}"); put("community/config.sample.php", "<?php return [];\n");
const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", env: Object.assign({}, process.env, { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" }) });
git("init", "-q", "-b", "main"); git("add", "-A"); git("commit", "-qm", "one");

// the fake lftp: -u USER --env-password -e "cmd; cmd; bye" HOST - remote paths live under $FAKE_REMOTE
const fake = path.join(tmp, "lftp");
fs.writeFileSync(fake, `#!/usr/bin/env node
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2), R = process.env.FAKE_REMOTE;
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ argv: a, pw: process.env.LFTP_PASSWORD || "" }) + "\\n");
const cmds = a[a.indexOf("-e") + 1].split(";").map((s) => s.trim()).filter(Boolean);
const cp = (s, d) => { for (const e of fs.readdirSync(s, { withFileTypes: true })) { const f = path.join(s, e.name), t = path.join(d, e.name);
  if (e.isDirectory()) { fs.mkdirSync(t, { recursive: true }); cp(f, t); } else if (e.name !== "config.php") fs.copyFileSync(f, t); } };
for (const c of cmds) {
  const w = c.split(/\\s+/);
  if (w[0] === "cat") { const f = path.join(R, w[1]); if (!fs.existsSync(f)) { process.stderr.write("No such file\\n"); process.exit(1); } process.stdout.write(fs.readFileSync(f)); }
  else if (w[0] === "mkdir") fs.mkdirSync(path.join(R, w[w.length - 1]), { recursive: true });
  else if (w[0] === "mirror") { if (c.includes("--delete")) process.exit(9); const d = path.join(R, w[w.length - 1]); fs.mkdirSync(d, { recursive: true }); cp(w[w.length - 2], d); }
  else if (w[0] === "put") { const d = path.join(R, w[2]); fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(w[3], path.join(d, path.basename(w[3]))); }
}
`, { mode: 0o755 });

let answer = '{"ok":true,"name":"bitGen Community"}';
const srv = http.createServer((q, r) => { r.writeHead(200, { "Content-Type": "application/json" }); r.end(answer); });
srv.listen(0, "127.0.0.1", async () => {
  const SITE = "http://127.0.0.1:" + srv.address().port + "/bitgen-community/api.php";
  // async (a spawnSync would block this process - and with it the web server the script's curl asks)
  const run = (env) => new Promise((res) => { fs.writeFileSync(logf, ""); let out = "";
    const c = spawn("bash", ["misc/community-deploy.sh"], { cwd: repo,
      env: Object.assign({}, process.env, { LFTP: fake, FAKE_REMOTE: remote, FAKE_LOG: logf, FTP_HOST: "ftp.example.com", FTP_USER: "bgftp", FTP_PASS: "s3cret pw", FTP_DIR: "httpdocs/bitgen-community", SITE, REF: "main" }, env || {}) });
    c.stdout.on("data", (d) => { out += d; }); c.stderr.on("data", (d) => { out += d; });
    c.on("close", (code) => res({ code, out, calls: fs.readFileSync(logf, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) })); });
  const D = path.join(remote, "httpdocs", "bitgen-community"), has = (f) => fs.existsSync(path.join(D, f));
  try {
    let r = await run({ FTP_HOST: "" });
    check("no FTP login in the secrets: nothing done, exit 0, says so", r.code === 0 && /website was not updated/.test(r.out) && r.calls.length === 0, r);
    // the website already has its own config.php + a database the job must never touch
    fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(path.join(D, "config.php"), "<?php // the real password\n"); fs.writeFileSync(path.join(D, "old.php"), "x");
    r = await run();
    const tree = git("rev-parse", "main:community").trim();
    check("first run: uploaded - api.php, relay.php, .htaccess, lib/db.php, config.sample.php", r.code === 0 && ["api.php", "relay.php", ".htaccess", "lib/db.php", "config.sample.php"].every(has), r.out);
    check("…not README.md / API.md / notes/", !has("README.md") && !has("API.md") && !has("notes"));
    check("…the website's config.php and its other files stay (nothing deleted, no --delete)", fs.readFileSync(path.join(D, "config.php"), "utf8").includes("the real password") && has("old.php") && !r.calls.some((c) => c.argv.join(" ").includes("--delete")));
    check("…the marker .bitgen-tree = the git tree of community/ at REF; api.php?a=info checked", fs.readFileSync(path.join(D, ".bitgen-tree"), "utf8").trim() === tree && /answers/.test(r.out), r.out);
    check("…the password only in LFTP_PASSWORD (--env-password), never on the command line", r.calls.length >= 3 && r.calls.every((c) => c.pw === "s3cret pw" && c.argv.includes("--env-password") && !c.argv.join(" ").includes("s3cret")), r.calls.map((c) => c.argv.slice(0, 3)));
    check("…FTPS forced and the certificate checked", r.calls.every((c) => /ftp:ssl-force true/.test(c.argv.join(" ")) && /ssl:verify-certificate yes/.test(c.argv.join(" "))));
    r = await run();
    check("second run, nothing changed: 'already has this community/' - one look, no upload", r.code === 0 && /already has this community/.test(r.out) && r.calls.length === 1, r);
    put("community/api.php", "<?php // api v2\n"); git("commit", "-qam", "two");
    r = await run();
    check("community/ changed on main: uploaded again (api v2), the marker moves", r.code === 0 && fs.readFileSync(path.join(D, "api.php"), "utf8").includes("v2") && fs.readFileSync(path.join(D, ".bitgen-tree"), "utf8").trim() === git("rev-parse", "main:community").trim(), r.out);
    put("community/api.php", "<?php // api v3\n"); git("commit", "-qam", "three"); answer = "<html>500</html>";
    const before = fs.readFileSync(path.join(D, ".bitgen-tree"), "utf8");
    r = await run();
    check("the check fails (no {\"ok\":true}): the job fails and the marker stays - the next run uploads again", r.code !== 0 && /did not answer/.test(r.out) && fs.readFileSync(path.join(D, ".bitgen-tree"), "utf8") === before, r.out);
    answer = '{"ok":true}';
    r = await run({ REF: "main~2" });
    check("REF = an older commit: THAT version's files go up (git's copy, not the working folder)", r.code === 0 && fs.readFileSync(path.join(D, "api.php"), "utf8").includes("v1"), r.out);
    r = await run({ DRY: "1", FORCE: "1" });
    check("DRY=1: lists the files, uploads nothing", r.code === 0 && /DRY: would upload/.test(r.out) && !r.calls.some((c) => /mirror/.test(c.argv.join(" "))), r.out);
    r = await run({ FTP_INSECURE: "1", FORCE: "1" });
    check("FTP_INSECURE=1 (a self-signed FTP certificate): ssl:verify-certificate no", r.code === 0 && r.calls.every((c) => /ssl:verify-certificate no/.test(c.argv.join(" "))));
    // the workflows
    const st = fs.readFileSync(path.join(ROOT, ".github", "workflows", "stable.yml"), "utf8"), cm = fs.readFileSync(path.join(ROOT, ".github", "workflows", "community.yml"), "utf8");
    check("stable.yml: a website job after the move - origin/stable through misc/community-deploy.sh, the BGC_FTP_* secrets", /website:\n\s+needs: move/.test(st) && st.includes("REF=origin/stable bash misc/community-deploy.sh") && st.includes("secrets.BGC_FTP_PASS") && st.includes("apt-get install -y -qq lftp"));
    check("community.yml: main's community/ changes -> the test host; by hand test / live, a ref, force", /paths: \["community\/\*\*"\]/.test(cm) && cm.includes("secrets.BGC_TEST_FTP_PASS") && cm.includes("options: [test, live]") && cm.includes("bash misc/community-deploy.sh"));
    check("nothing of it in misc/server.js", !fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8").includes("community-deploy"));
  } catch (e) { check("the run finished", false, String(e && e.stack || e)); }
  finally { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
});
