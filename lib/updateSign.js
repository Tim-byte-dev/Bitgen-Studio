// bitGen Studio — lib/updateSign.js (3.605.0): AN UPDATE IS PUT IN PLACE ONLY WHEN TIM SIGNED IT.
//
// Tim (2 Jan 2027, verbatim): "when we do an update, can we have digital signing in place so if git gets hacked it doesn't hack everyone".
// Before, an install trusted whatever GitHub gave it. Now a statement says "version 3.606.0 is these files", signed (Ed25519) with a key
// that is not on GitHub; lib/updater.js checks it after the download and BEFORE one file is replaced. Who owns GitHub, or the website, can
// stop updates, not send false ones.
//
//   {v: 1, version, commit, root, at, key, sig}     root = the SHA-256 over every file's path and SHA-256 (line ends made the same, so a
//                                                   clone and GitHub's zip give one number). One letter changed, a file added or left
//                                                   out = another number
//   treeOfGit(git, dir, ref) / treeOfDir(dir)       -> {root, files, version}
//   fingerprint(root)                               the number for people: 8F3A-22C1-90BE-77D0-1A2B
//   verify(st, keys)                                the statement is one of ours -> the key's name | throws
//   fetchFor(version, o)                            asked at the Community's server, then at GitHub's "signatures" branch: a statement proves
//                                                   itself, so it does not matter who hands it over
//   decide(tree, st, o)                             -> {ok, signed, why}: right version, right files, not older than what was accepted here
//                                                   before (somebody handing out an old version with its old, true signature)
//   The key (Community > Testing > Signing, on the computer that signs): makeKey(pass, spare) / keyInfo() / copyKey() / loadKey(pass, j) /
//   sign(pass, version, o). It lies in the home folder, outside this one, locked with the password (lib/keyGuard.js sealWith).
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { spawn } = require("child_process");
const KG = require("./keyGuard");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), VER = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, HEX = /^[0-9a-f]{64}$/;

/* ---------------- the files -> one number */
function fileSum(b) { if (!b.subarray(0, 8000).includes(0) && b.includes("\r\n")) b = Buffer.from(b.toString("latin1").replace(/\r\n/g, "\n"), "latin1"); return sha(b); }
function rootOf(list) { const a = list.map((f) => [Buffer.from(f.path, "utf8"), f.sum]).sort((x, y) => Buffer.compare(x[0], y[0])), h = crypto.createHash("sha256").update("bitgen-tree/1\n"); for (const [p, s] of a) h.update(String(p.length)).update(" ").update(p).update(" ").update(s).update("\n"); return h.digest("hex"); }
const versionIn = (b) => { try { return String(JSON.parse(b.toString("utf8")).version || ""); } catch { return ""; } };
function bytes(git, args, cwd, input) { return new Promise((res, rej) => { const c = spawn(git, args, { cwd, windowsHide: true }), out = []; let err = ""; c.stdout.on("data", (d) => out.push(d)); c.stderr.on("data", (d) => { err += d; }); c.on("error", rej); c.on("close", (code) => code === 0 ? res(Buffer.concat(out)) : rej(new Error("git " + args[0] + ": " + err.trim().split("\n")[0]))); if (input) { c.stdin.on("error", () => {}); c.stdin.end(input); } }); }
async function treeOfGit(git, dir, ref) {
  const ls = (await bytes(git, ["ls-tree", "-r", "-z", "--full-tree", ref], dir)).toString("utf8").split("\0").filter(Boolean).map((l) => { const m = /^(\d{6}) (\w+) ([0-9a-f]{40,64})\t([\s\S]+)$/.exec(l); if (!m || m[2] !== "blob" || !/^100(644|755)$/.test(m[1])) throw new Error("something that is not a plain file is in it: " + l.slice(0, 120)); return { id: m[3], path: m[4] }; });
  // one git for all of them; what comes back is read as it comes (200 MB would not have to be held)
  return new Promise((res, rej) => {
    const c = spawn(git, ["cat-file", "--batch"], { cwd: dir, windowsHide: true }); let i = 0, head = null, have = [], n = 0, version = "", err = "";
    const take = (k) => { const b = have.length === 1 ? have[0] : Buffer.concat(have), a = b.subarray(0, k); have = [b.subarray(k)]; n -= k; return a; };
    c.stdout.on("data", (d) => { have.push(d); n += d.length; for (;;) {
      if (head === null) { const b = have.length === 1 ? have[0] : Buffer.concat(have); have = [b]; const e = b.indexOf(10); if (e < 0) return; const m = /^([0-9a-f]+) blob (\d+)$/.exec(take(e + 1).toString("latin1").trim()); if (!m || !ls[i] || m[1] !== ls[i].id) { err = "git gave another file than the one asked for"; c.kill(); return; } head = +m[2]; }
      if (n < head + 1) return; const b = take(head + 1).subarray(0, head); ls[i].sum = fileSum(b); if (ls[i].path === "package.json") version = versionIn(b); i++; head = null; } });
    c.on("error", rej); c.on("close", () => err || i !== ls.length ? rej(new Error(err || "git stopped after " + i + " of " + ls.length + " files")) : res({ root: rootOf(ls), files: ls.length, version }));
    c.stdin.on("error", () => {}); c.stdin.end(ls.map((f) => f.id).join("\n") + "\n");
  });
}
function treeOfDir(dir) {
  const list = []; let version = ""; const walk = (rel) => { for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) { const r = rel ? rel + "/" + e.name : e.name; if (e.isDirectory()) { if (r !== ".git") walk(r); continue; } if (!e.isFile()) throw new Error("something that is not a plain file is in it: " + r); const b = fs.readFileSync(path.join(dir, ...r.split("/"))); list.push({ path: r, sum: fileSum(b) }); if (r === "package.json") version = versionIn(b); } };
  walk(""); return { root: rootOf(list), files: list.length, version };
}
const fingerprint = (root) => String(root || "").slice(0, 20).toUpperCase().replace(/(.{4})(?=.)/g, "$1-");

/* ---------------- the statement */
const said = (s) => Buffer.from(`bitgen-update/1\n${s.version}\n${s.commit}\n${s.root}\n${s.at}\n`, "utf8");
const PRE = Buffer.from("302a300506032b6570032100", "hex");                 // an Ed25519 public key's fixed beginning
const pubOf = (b64) => { const r = Buffer.from(String(b64 || ""), "base64"); if (r.length !== 32) throw new Error("not a public key"); return crypto.createPublicKey({ key: Buffer.concat([PRE, r]), format: "der", type: "spki" }); };
const kidOf = (b64) => sha(Buffer.from(b64, "base64")).slice(0, 8).toUpperCase();
function plainSt(s) { if (!s || s.v !== 1 || !VER.test(String(s.version)) || !/^[0-9a-f]{40,64}$/.test(String(s.commit)) || !HEX.test(String(s.root)) || !Number.isSafeInteger(s.at) || s.at <= 0 || !/^[A-Za-z0-9+/]{86}==$/.test(String(s.sig))) throw new Error("this is not a signature of an update"); return { v: 1, version: s.version, commit: s.commit, root: s.root, at: s.at, key: String(s.key || "").slice(0, 8), sig: s.sig }; }
function verify(st, keys) { const s = plainSt(st); for (const k of keys) { let ok = false; try { ok = crypto.verify(null, said(s), pubOf(k.pub), Buffer.from(s.sig, "base64")); } catch { ok = false; } if (ok) return k.name || kidOf(k.pub); } throw new Error("the signature is not from a key this bitGen knows"); }
const ASK = ["https://tigerart.com.au/bitgen-community/api.php?a=signature&v=%v", "https://raw.githubusercontent.com/%r/signatures/%v.json"];
/** -> {st, by} | {st: null, why} */
async function fetchFor(version, o) {
  let why = "version " + version + " has not been signed yet"; if (!VER.test(String(version))) return { st: null, why: "no version number" };
  for (const u of ASK) { const r = await o.getJson(u.replace("%v", version).replace("%r", o.repo), { "Cache-Control": "no-cache" }).catch((e) => ({ status: 0, error: String(e.message || e) })); const s = r && r.status === 200 && r.json ? (r.json.v === 1 ? r.json : r.json.signature) : null; if (!s) continue; try { const by = verify(s, o.keys); if (s.version !== version) throw new Error("the signature is for " + s.version); return { st: plainSt(s), by }; } catch (e) { why = String(e.message || e); } }
  return { st: null, why };
}
/** seen = the time of the newest statement accepted here */
function decide(tree, st, seen) {
  if (!st) return { ok: false, why: "it is not signed" }; if (st.version !== tree.version) return { ok: false, why: `the signature is for ${st.version}, the files say ${tree.version || "nothing"}` };
  if (st.root !== tree.root) return { ok: false, why: "the files are not the ones that were signed (" + fingerprint(tree.root) + ", signed " + fingerprint(st.root) + ")" };
  if (st.at < (seen || 0)) return { ok: false, why: `it was signed on ${new Date(st.at).toISOString().slice(0, 10)}, before the version you have - to go back to it, it has to be signed again` };
  return { ok: true };
}
const seenFile = (base) => path.join(base, "settings", "update-seen.json");
const seen = (base) => { try { return +JSON.parse(fs.readFileSync(seenFile(base), "utf8")).at || 0; } catch { return 0; } };
function keepSeen(base, st) { try { if (st.at <= seen(base)) return; fs.mkdirSync(path.dirname(seenFile(base)), { recursive: true }); fs.writeFileSync(seenFile(base), JSON.stringify({ at: st.at, version: st.version }) + "\n"); } catch { /* read-only */ } }

/* ---------------- the key that signs: on one computer, and a stick */
const keyFile = () => path.join(KG.homeDir(), "signing-key.json");
const readKey = () => { try { const j = JSON.parse(fs.readFileSync(keyFile(), "utf8")); return j && j.type === "signing-key" && j.pub && j.box ? j : null; } catch { return null; } };
function writeKey(j) { const f = keyFile(); fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f + ".tmp", JSON.stringify(j, null, 2) + "\n", { mode: 0o600 }); fs.renameSync(f + ".tmp", f); }
const view = (j, keys) => j ? { has: true, pub: j.pub, kid: kidOf(j.pub), made: j.made, known: keys.some((k) => k.pub === j.pub) } : { has: false };
function keyInfo(keys) { const k = keys || require("./updateKeys"); return Object.assign(view(readKey(), k), { on: k.length > 0, file: keyFile() }); }
function passOk(p) { if (String(p || "").length < 12) throw new Error("the password needs 12 characters or more - four words are good"); }
function makeKey(pass, spare) {
  passOk(pass); if (!spare && readKey()) throw new Error("there is a signing key on this computer already");
  const p = crypto.generateKeyPairSync("ed25519"), pub = p.publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("base64"), j = { app: "bitGen Studio", type: "signing-key", note: "signs bitGen Studio's updates; locked with a password. Keep a copy on a USB stick, never on GitHub, a website or in a chat", pub, made: new Date().toISOString(), box: KG.sealWith(pass, p.privateKey.export({ type: "pkcs8", format: "pem" })) };
  privOf(pass, j); if (!spare) writeKey(j); return { pub, kid: kidOf(pub), file: spare ? j : undefined };      // opened again before anybody relies on it
}
function privOf(pass, j) { const k = crypto.createPrivateKey(KG.openWith(pass, j.box)), pub = crypto.createPublicKey(k).export({ type: "spki", format: "der" }).subarray(-32).toString("base64"); if (pub !== j.pub) throw new Error("this file's two halves do not belong together"); return k; }
function copyKey() { const j = readKey(); if (!j) throw new Error("there is no signing key on this computer"); return j; }
function loadKey(pass, j) { if (!j || j.type !== "signing-key" || !j.box) throw new Error("this is not a bitGen signing key"); privOf(pass, j); if (readKey() && readKey().pub !== j.pub) throw new Error("there is another signing key on this computer"); writeKey({ app: j.app, type: j.type, note: j.note, pub: j.pub, made: j.made, box: j.box }); return { pub: j.pub, kid: kidOf(j.pub) }; }

/** the commit of a version in THIS clone: what runs here when it is that one, else the last one of it in its history */
async function commitOf(git, dir, version) {
  const t = async (...a) => (await bytes(git, a, dir)).toString("utf8").trim(), at = async (c) => versionIn(await bytes(git, ["show", c + ":package.json"], dir).catch(() => Buffer.alloc(0))), head = await t("rev-parse", "HEAD"); if (await at(head) === version) return head;
  const n = await t("log", "HEAD", "--max-count=1", "--format=%H", `-S"version": "${version}"`, "--", "package.json"); if (!n) throw new Error(`this copy has never been ${version} - update to it first`); const c = await at(n) === version ? n : await t("rev-parse", n + "^"); if (await at(c) !== version) throw new Error("the commit of " + version + " was not found"); return c;
}
/** what would be signed -> {version, commit, root, files, fingerprint} */
async function look(version, o) { if (!VER.test(String(version))) throw new Error("type a version like 3.605.0"); if (!fs.existsSync(path.join(o.dir, ".git"))) throw new Error("only a git clone can sign - this copy was installed from a zip"); const commit = await commitOf(o.git, o.dir, version), t = await treeOfGit(o.git, o.dir, commit); return { version, commit, root: t.root, files: t.files, fingerprint: fingerprint(t.root) }; }
async function sign(pass, version, o) { const j = readKey(); if (!j) throw new Error("there is no signing key on this computer"); const key = privOf(pass, j), l = await look(version, o); if (o.root && o.root !== l.root) throw new Error("the files changed since you looked - look again"); const s = { v: 1, version, commit: l.commit, root: l.root, at: o.now || Date.now(), key: kidOf(j.pub) }; s.sig = crypto.sign(null, said(s), key).toString("base64"); verify(s, [{ pub: j.pub }]); return s; }

module.exports = { fileSum, rootOf, treeOfGit, treeOfDir, fingerprint, pubOf, kidOf, verify, plainSt, fetchFor, decide, seen, keepSeen, keyInfo, makeKey, copyKey, loadKey, look, sign, commitOf, ASK, keyFile };

/* node lib/updateSign.js print [ref]            the fingerprint of a commit of this repo (what is given with each release)
 * node lib/updateSign.js keys                   how many keys there are
 * node lib/updateSign.js check <file> <version>  GitHub's own job, before it moves "stable": a true signature, of the files of its commit -> the commit */
if (require.main === module) (async () => {
  const [cmd, a, b] = process.argv.slice(2), keys = process.env.BITGEN_UPDATE_KEYS ? JSON.parse(process.env.BITGEN_UPDATE_KEYS) : require("./updateKeys");
  if (cmd === "print") { const t = await treeOfGit("git", process.cwd(), a || "HEAD"); console.log(t.version + "  " + fingerprint(t.root) + "  (" + t.files + " files)"); } else if (cmd === "keys") console.log(keys.length);
  else if (cmd === "check") { const j = JSON.parse(fs.readFileSync(a, "utf8")), s = plainSt(j.v === 1 ? j : j.signature); verify(s, keys); if (s.version !== b) throw new Error("the signature is for " + s.version); const d = decide(await treeOfGit("git", process.cwd(), s.commit), s, 0); if (!d.ok) throw new Error(d.why); fs.writeFileSync(a, JSON.stringify(s) + "\n"); console.log(s.commit); }
  else throw new Error("print | keys | check <file> <version>");
})().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
