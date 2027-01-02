// bitGen Studio — lib/keyGuard.js (3.605.0): THE KEY THAT OPENS THE API KEYS DOES NOT LIE OPEN BESIDE THEM ANY MORE.
//
// Tim (2 Jan 2027, verbatim): "apparently we have the encryption key next to the encrypted api's". settings/keys.json held the
// API keys encrypted, settings/keys.master the 32 bytes that open them, as plain text: whoever copied the folder had both.
//
//   Now keys.master holds no key that can be used elsewhere. What keeps it, by computer:
//     windows    DPAPI: locked to your Windows sign-in on this computer (the same lock browsers use). The locked form stands in keys.master;
//                copied to another computer, or read by another user of this one, it opens nothing
//     mac        the login Keychain; keys.master only says which entry
//     linux      the desktop's keyring (secret-tool, when there is one); keys.master only says which entry
//     file       none of these answers (a server without a desktop): a file in your home folder, outside bitGen's (0600)
//   What it cannot do: a program that already runs as YOU on this computer can ask for it as bitGen does. Every app that remembers
//   a key without asking you has that limit.
//   Nothing is thrown away before it was opened again: wrap() locks, unlocks and compares; only then the caller writes.
//
//   wrap(key, o)       32 bytes -> {v: 2, how, kid, blob}        o = {how: [...] to choose from, run: a stand-in for the tests}
//   open(rec, o)       -> the 32 bytes | throws (with .busy = true when the computer's own store did not answer: try again later)
//   kid(key)           a short name of a key that says nothing about it
//   sealWith(pass, text) / openWith(pass, box)    a text locked with a password (scrypt + AES-256-GCM): keys carried to another computer
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const { spawnSync } = require("child_process");

const SERVICE = "bitGen Studio keys", MS = 20000;
const kid = (k) => crypto.createHash("sha256").update("bitgen-kid:").update(k).digest("hex").slice(0, 16);
const run0 = (cmd, args, input, env) => spawnSync(cmd, args, { input, encoding: "utf8", timeout: MS, windowsHide: true, env: env || process.env });
const fail = (m, busy) => Object.assign(new Error(m), { busy: !!busy });

/* ---- windows: PowerShell 5 is part of every Windows; its full path, so that nothing else called powershell is run. The key goes through stdin, never on the command line */
const PS = () => path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
const psCode = (verb) => `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadLine()); $o=[Security.Cryptography.ProtectedData]::${verb}($b,$null,'CurrentUser'); [Console]::Out.Write([Convert]::ToBase64String($o))`;
function dpapi(verb, b64, run) {
  const r = run(PS(), ["-NoProfile", "-NonInteractive", "-Command", psCode(verb)], b64 + "\n");
  const out = String(r.stdout || "").trim();
  if (r.status !== 0 || !/^[A-Za-z0-9+/=]{20,}$/.test(out)) throw fail("Windows did not " + (verb === "Protect" ? "lock" : "unlock") + " the key: " + (r.error ? r.error.message : String(r.stderr || "").trim().split("\n")[0] || "no answer"), !!r.error);
  return out;
}
/* ---- mac: `security -i` reads its command from stdin, so the key is never on a command line */
function keychain(run) {
  const S = "/usr/bin/security";
  return {
    put(id, hex) { const r = run(S, ["-i"], `add-generic-password -U -a ${id} -s "${SERVICE}" -w ${hex}\n`); if (r.status !== 0 || /error|fail/i.test(String(r.stderr || ""))) throw fail("the Keychain did not take the key: " + String(r.stderr || (r.error || {}).message || "").trim().split("\n")[0], !!r.error); },
    get(id) { const r = run(S, ["find-generic-password", "-a", id, "-s", SERVICE, "-w"]), v = String(r.stdout || "").trim(); if (r.status !== 0 || !/^[0-9a-f]{64}$/.test(v)) throw fail("the Keychain has no such entry, or it is locked", !!r.error || r.status !== 44); return v; },
  };
}
/* ---- linux */
function keyring(run) {
  return {
    put(id, hex) { if (!process.env.DBUS_SESSION_BUS_ADDRESS && run === run0) throw fail("no desktop keyring here"); const r = run("secret-tool", ["store", "--label=" + SERVICE, "bitgen-key", id], hex); if (r.status !== 0) throw fail("the keyring did not take the key", !!r.error); },
    get(id) { const r = run("secret-tool", ["lookup", "bitgen-key", id]), v = String(r.stdout || "").trim(); if (!/^[0-9a-f]{64}$/.test(v)) throw fail("the keyring did not give the key", true); return v; },
  };
}
/* ---- a file in the home folder */
const homeDir = () => process.env.BITGEN_KEY_DIR || (process.platform === "win32" ? path.join(process.env.LOCALAPPDATA || os.homedir(), "bitGen Studio", "keys") : path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "bitgen-studio", "keys"));
const homeFile = {
  put(id, hex) { const d = homeDir(); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); const f = path.join(d, id + ".key"); fs.writeFileSync(f + ".tmp", hex + "\n", { mode: 0o600 }); fs.renameSync(f + ".tmp", f); },
  get(id) { let v = ""; try { v = fs.readFileSync(path.join(homeDir(), id + ".key"), "utf8").trim(); } catch (e) { throw fail("its file is not in " + homeDir()); } if (!/^[0-9a-f]{64}$/.test(v)) throw fail("its file in " + homeDir() + " is damaged"); return v; },
};

const WAYS = {
  windows: (run) => ({ wrap: (k) => dpapi("Protect", k.toString("base64"), run), open: (b) => Buffer.from(dpapi("Unprotect", b, run), "base64") }),
  mac: (run) => ({ wrap: (k) => { keychain(run).put(kid(k), k.toString("hex")); return ""; }, open: (b, id) => Buffer.from(keychain(run).get(id), "hex") }),
  linux: (run) => ({ wrap: (k) => { keyring(run).put(kid(k), k.toString("hex")); return ""; }, open: (b, id) => Buffer.from(keyring(run).get(id), "hex") }),
  file: () => ({ wrap: (k) => { homeFile.put(kid(k), k.toString("hex")); return ""; }, open: (b, id) => Buffer.from(homeFile.get(id), "hex") }),
};
const waysHere = () => ({ win32: ["windows", "file"], darwin: ["mac", "file"], linux: ["linux", "file"] }[process.platform] || ["file"]);
function wrap(key, o) {
  const q = o || {}, why = [];
  for (const how of q.how || waysHere()) {
    try { const w = WAYS[how](q.run || run0), rec = { v: 2, how, kid: kid(key), blob: w.wrap(key) }, back = w.open(rec.blob, rec.kid); if (!back.equals(key)) throw fail("it came back different"); if (why.length) rec.why = why.join("; ").slice(0, 200); return rec; } catch (e) { why.push(how + ": " + e.message); }
  }
  throw fail("no safe place for the key on this computer (" + why.join("; ") + ")");
}
function open(rec, o) {
  if (!rec || rec.v !== 2 || !WAYS[rec.how] || !/^[0-9a-f]{16}$/.test(String(rec.kid))) throw fail("keys.master is not something bitGen wrote");
  const k = WAYS[rec.how]((o && o.run) || run0).open(String(rec.blob || ""), rec.kid); if (k.length !== 32 || kid(k) !== rec.kid) throw fail("the key that came back is another one"); return k;
}

/* ---- locked with a password */
const SC = { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
function sealWith(pass, text) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(String(pass).normalize("NFKC"), salt, 32, SC), iv), ct = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  return { v: 1, kdf: "scrypt", N: SC.N, r: SC.r, p: SC.p, salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: ct.toString("base64") };
}
function openWith(pass, b) {
  if (!b || b.v !== 1 || b.kdf !== "scrypt" || b.N !== SC.N || b.r !== SC.r || b.p !== SC.p) throw fail("this is not a file bitGen locked");
  const B = (x) => Buffer.from(String(x || ""), "base64"), d = crypto.createDecipheriv("aes-256-gcm", crypto.scryptSync(String(pass).normalize("NFKC"), B(b.salt), 32, SC), B(b.iv)); d.setAuthTag(B(b.tag));
  try { return Buffer.concat([d.update(B(b.data)), d.final()]).toString("utf8"); } catch (e) { throw fail("the password is not right"); }
}
module.exports = { wrap, open, kid, sealWith, openWith, waysHere, homeDir, WAYS: Object.keys(WAYS) };
