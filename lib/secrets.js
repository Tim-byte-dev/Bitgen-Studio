// bitGen Studio — lib/secrets.js (2.748.0): THE USER'S API KEYS, ENCRYPTED, IN settings/.
//
// Tim: "save the users api keys in a file in a folder called settings, maybe encrypt the keys and decrptt them when
// using the app. so user doesn't need to add them with new updates".
//
//   settings/keys.json     {v: 1, alg: "aes-256-gcm", keys: {"hf.token": "v1:<base64 iv|tag|text>", ...}} - each key
//                          encrypted on its own (AES-256-GCM, Node's own crypto - nothing imported)
//   settings/keys.lock     3.605.0 (Tim: "apparently we have the encryption key next to the encrypted api's"): how this computer
//                          keeps the key that opens them (lib/keyGuard.js: locked to the Windows sign-in, the Mac's Keychain, a
//                          Linux keyring, else a file in the home folder). Before, the key itself lay open in settings/keys.master:
//                          at the first start it is replaced by a NEW key, locked, and the open one deleted, so an old copy of it
//                          opens nothing written since. Another install of the same user on this computer: copy the settings
//                          folder, as before. Another computer: takeAway(password) -> a locked file, bringIn(password, file) there
//                          (Settings > General). Went back to an older bitGen for a while: its keys.master and the keys it put aside
//                          (keys.json.unreadable) are taken together again
//   Neither is in the repo (.gitignore), so a git pull, the in-app update or a new zip leaves them where they are.
//   custom.settings no longer holds a key: lib/settings.js takes them out before it writes (strip) and puts them back,
//   decrypted, when it loads (put) - the rest of the app reads config.hf.token etc. as before. A key found in
//   custom.settings (an install from before) moves here at the first start.
//   What it protects: the keys are not plain text in a settings file, a backup of it or a file shared to help someone.
//   Since 3.605.0 also a copied install folder, a backup, a lost disk, another user of this computer.
//   What it cannot: the app must open them without asking you anything, so a program that runs as you on this computer can
//   ask for them as bitGen does - the same as any app that remembers a key.
//
//   PATHS                  the settings that are keys (dotted paths in the config)
//   pick(cfg) / strip(cfg) / put(cfg, map)    pure
//   store(base) -> {read(), update(names, map), file, master, names()}
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// the API keys and tokens the app saves (rgpu.ssh.key is the PATH of a key file, not a key)
const PATHS = ["hf.token", "civitai.token", "engine.runpod.api_key", "rgpu.runpod.key", "remote.key", "remote.active.rk", "remote.relay.secret", "remote.relay.key", "rgpu.openrouter.key", "websearch.brave.key", "maps.google.key"];   // 3.395.0: + the Google Routes API key (lib/maps.js)   // 2.753.0: + OpenRouter; 2.885.0: + Brave Search; 2.913.0: the app's relay key + this PC's relay secret
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
// 2.757.0: Settings ▸ API - each API's key lives at apis.<id>.key (lib/apis.js); the ids are this app's own (4-20 a-z 0-9)
const API_KEY = /^apis\.[a-z0-9]{4,20}\.key$/;
// 2.759.0: a pod's Jupyter password (lib/podModels.js - the one bitGen set when it created the pod, or one pasted)
const POD_KEY = /^rgpu\.pod_jupyter\.[A-Za-z0-9]{4,40}$/;
// 2.795.0: 🧩 Model manager ▸ ＋ Add source - each source's key at sources.<id>.key (lib/apiSources.js)
const SRC_KEY = /^sources\.[a-z0-9]{4,20}\.key$/;
// 2.818.0: ✉ Mail - each mail account's password at mail.accounts.<id>.pass (lib/mailStore.js)
const MAIL_KEY = /^mail\.accounts\.[a-z0-9]{4,20}\.pass$/;
const isKeyPath = (p) => PATHS.includes(p) || API_KEY.test(p) || POD_KEY.test(p) || SRC_KEY.test(p) || MAIL_KEY.test(p);
/** every key path a config holds: the fixed ones + one per API in Settings ▸ API */
function pathsOf(cfg) {
  const out = PATHS.slice(), apis = isObj(cfg) && isObj(cfg.apis) ? cfg.apis : {};
  for (const id of Object.keys(apis)) { const p = "apis." + id + ".key"; if (API_KEY.test(p)) out.push(p); }
  const src = isObj(cfg) && isObj(cfg.sources) ? cfg.sources : {};   // 2.795.0
  for (const id of Object.keys(src)) { const p = "sources." + id + ".key"; if (SRC_KEY.test(p)) out.push(p); }
  const ma = isObj(cfg) && isObj(cfg.mail) && isObj(cfg.mail.accounts) ? cfg.mail.accounts : {};   // 2.818.0
  for (const id of Object.keys(ma)) { const p = "mail.accounts." + id + ".pass"; if (MAIL_KEY.test(p)) out.push(p); }
  const pj = isObj(cfg) && isObj(cfg.rgpu) && isObj(cfg.rgpu.pod_jupyter) ? cfg.rgpu.pod_jupyter : {};   // 2.759.0
  for (const id of Object.keys(pj)) { const p = "rgpu.pod_jupyter." + id; if (POD_KEY.test(p)) out.push(p); }
  return out;
}

function getAt(o, p) { let x = o; for (const k of p.split(".")) { if (!isObj(x)) return undefined; x = x[k]; } return x; }
/** the keys set in a config -> {path: value} (empty ones left out) */
function pick(cfg, paths) {
  const out = {};
  for (const p of paths || pathsOf(cfg)) { const v = getAt(cfg, p); if (typeof v === "string" && v.trim()) out[p] = v; }
  return out;
}
/** a copy of a config with the keys taken out (the field gone, not "") */
function strip(cfg, paths) {
  const c = cfg === undefined ? cfg : JSON.parse(JSON.stringify(cfg));
  for (const p of paths || pathsOf(cfg)) {
    const ks = p.split("."), last = ks.pop();
    let x = c; for (const k of ks) { if (!isObj(x)) { x = null; break; } x = x[k]; }
    if (isObj(x) && last in x) delete x[last];
  }
  return c;
}
/** put the keys into a config (in place; objects made as needed) -> cfg */
function put(cfg, map) {
  for (const [p, v] of Object.entries(map || {})) {
    if (!isKeyPath(p)) continue;
    if (API_KEY.test(p) && !(isObj(cfg.apis) && isObj(cfg.apis[p.split(".")[1]]))) continue;   // 2.757.0: a removed API's key is not brought back
    if (MAIL_KEY.test(p) && !(isObj(cfg.mail) && isObj(cfg.mail.accounts) && isObj(cfg.mail.accounts[p.split(".")[2]]))) continue;   // 2.818.0: nor a removed mail account's
    const ks = p.split("."), last = ks.pop();
    let x = cfg; for (const k of ks) { if (!isObj(x[k])) x[k] = {}; x = x[k]; }
    x[last] = v;
  }
  return cfg;
}

function encrypt(master, text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", master, iv);
  const ct = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  return "v1:" + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
function decrypt(master, s) {
  const m = /^v1:([A-Za-z0-9+/=]+)$/.exec(String(s || ""));
  if (!m) throw new Error("not an encrypted key");
  const b = Buffer.from(m[1], "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", master, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

function writeSafe(p, text) {
  const tmp = p + ".tmp";
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, p);
  try { fs.chmodSync(p, 0o600); } catch { /* Windows */ }
}

/** the store in <base>/settings - ONE per folder (the settings and the Community sign-in share it; two copies would each
 *  rewrite the file from their own cache and drop the other's key) */
const STORES = new Map();
function store(base, opts) {
  const dir = path.resolve(base, "settings");
  if (!STORES.has(dir)) STORES.set(dir, makeStore(dir, opts));
  return STORES.get(dir);
}
function makeStore(dir, opts) {
  const o = opts || {};
  const file = path.join(dir, "keys.json"), master = path.join(dir, "keys.master");
  const log = o.log || ((m) => console.log("[keys] " + m));
  const KG = o.guard || require("./keyGuard");
  let cache = null, shut = {}, held = null, why = "";     // shut = entries that could not be opened now: they are kept as they stand, never dropped
  function ensureDir() { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); try { fs.chmodSync(dir, 0o700); } catch { /* Windows */ } }
  const text = (f) => { try { return fs.readFileSync(f, "utf8").trim(); } catch { return ""; } };
  const lock = path.join(dir, "keys.lock"), next = lock + ".next", jsonOf = (f) => { try { const j = JSON.parse(fs.readFileSync(f, "utf8")); return j && isObj(j.keys) ? j : null; } catch { return null; } }, fileOf = () => jsonOf(file);
  const keep = (rec) => JSON.stringify(Object.assign({ note: "how this computer keeps the key that opens keys.json (lib/keyGuard.js) - it is of no use on another one" }, rec), null, 2) + "\n";
  const writeKeys = (mk, map) => { const keys = Object.assign({}, shut); for (const [p, v] of Object.entries(map).sort()) keys[p] = encrypt(mk, v); ensureDir(); writeSafe(file, JSON.stringify({ v: 1, alg: "aes-256-gcm", note: "bitGen Studio's API keys, each encrypted. To take them to another computer: Settings > General > Take my keys along", kid: KG.kid(mk), keys }, null, 2) + "\n"); };
  /** the open key of a bitGen before 3.605.0: written over, then deleted */
  function wipe() { try { const fd = fs.openSync(master, "r+"); try { fs.writeSync(fd, "0".repeat(64), 0); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } } catch { /* not there */ } try { fs.unlinkSync(master); } catch { /* not there */ } }
  const plain = () => { const t = text(master); return /^[0-9a-f]{64}$/.test(t) ? Buffer.from(t, "hex") : null; }, recOf = (f) => { try { const r = JSON.parse(text(f)); return r && r.v === 2 ? r : null; } catch { return null; } };
  /** the key -> 32 bytes | null (none yet); throws when there is one that does not open now */
  function masterKey(make) {
    if (held) return held;
    const want = (fileOf() || {}).kid, b = recOf(next), r = recOf(lock);
    if (b && want && b.kid === want) { const k = KG.open(b); fs.renameSync(next, lock); wipe(); return (held = k); }      // stopped between "keys.json written" and "the lock moved"
    if (r && want && r.kid === want) { const k = KG.open(r); wipe(); return (held = k); }
    const o0 = plain(); if (o0 && !want) return (held = o0); if (r) return (held = KG.open(r)); if (o0) return (held = o0);
    if (!make) return null;
    ensureDir(); const k = crypto.randomBytes(32); writeSafe(lock, keep(KG.wrap(k))); return (held = k);
  }
  /** an open keys.master: a new key, locked; everything encrypted again with it; then the open one is gone. Wherever this stops, the keys open with one of the two */
  function lockUp(map) {
    if (!plain()) return map;
    // what an older bitGen put aside because it did not know the lock
    const aside = jsonOf(file + ".unreadable"), r0 = recOf(lock); if (aside && r0 && aside.kid === r0.kid) { try { const k = KG.open(r0), m = {}; for (const [p, v] of Object.entries(aside.keys)) m[p] = decrypt(k, v); map = Object.assign(m, map); } catch (e) { log("the keys an older bitGen put aside could not be opened: " + (e.message || e)); } }
    try { const k = crypto.randomBytes(32), rec = KG.wrap(k); ensureDir(); writeSafe(next, keep(rec)); writeKeys(k, map); fs.renameSync(next, lock); wipe(); held = k; if (aside && r0 && aside.kid === r0.kid) { try { fs.unlinkSync(file + ".unreadable"); } catch { /* fine */ } } log(`the key that opens your API keys is now kept by ${({ windows: "Windows (your sign-in)", mac: "the Keychain", linux: "the desktop's keyring", file: "a file in your home folder" })[rec.how]} and no longer lies open in settings`); }
    catch (e) { why = String(e.message || e); log("the key that opens your API keys could not be locked away: " + why + " - they work as before"); }
    return map;
  }
  /** -> {path: value}, decrypted; a key that cannot be opened is left out (and said once) */
  function read() {
    if (cache) return Object.assign({}, cache);
    { const q = jsonOf(file + ".unreadable"), r = recOf(lock); if (q && r && q.kid === r.kid && !fs.existsSync(file) && !plain()) { try { fs.renameSync(file + ".unreadable", file); } catch { /* fine */ } } }   // an older bitGen put it aside and saved nothing itself
    const j = fileOf(), keys = j ? j.keys : {}; shut = {}; why = ""; let out = {};
    if (Object.keys(keys).length) {
      let mk = null; try { mk = masterKey(false); } catch (e) { why = String(e.message || e); shut = Object.assign({}, keys); log(`your saved API keys cannot be opened now (${why}). They are kept; ${e.busy ? "start bitGen Studio again" : "if this is another computer, bring them in with Settings > General > Bring keys in, or add them again"}`); }
      if (!mk && !why) {
        log(`${file} is there but ${lock} is not - the keys cannot be opened; kept as keys.json.unreadable, add them again`);
        try { fs.renameSync(file, file + ".unreadable"); } catch { /* fine */ }
      } else if (mk) {
        for (const [p, v] of Object.entries(keys)) {
          try { out[p] = decrypt(mk, v); } catch { shut[p] = v; log(`the saved ${p} could not be opened (keys.master changed?) - add it again`); }
        }
        if (!Object.keys(shut).length) out = lockUp(out);
      }
    } else out = lockUp({});
    cache = out;
    return Object.assign({}, out);
  }
  /** set the keys named (a name missing / empty in map = removed); the others stay. -> changed? */
  function update(names, map) {
    const cur = read(), nx = Object.assign({}, cur); let gone = false;
    for (const n of names) { const v = (map || {})[n]; if (typeof v === "string" && v.trim()) { nx[n] = v; if (shut[n]) { delete shut[n]; gone = true; } } else delete nx[n]; }   // one that is shut is not "removed" because the app could not see it
    if (!gone && JSON.stringify(Object.entries(nx).sort()) === JSON.stringify(Object.entries(cur).sort())) return false;
    if (!Object.keys(nx).length && !fs.existsSync(file)) { cache = nx; return false; }
    let mk = null; try { mk = masterKey(true); } catch (e) {
      // the old ones stay shut, and a new key is saved now: what cannot be opened goes aside, whole, with the record of its key
      const at = ".shut-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19); try { fs.copyFileSync(file, file + at); fs.copyFileSync(lock, lock + at); } catch { /* fine */ }
      log(`kept what could not be opened as keys.json${at}`); shut = {}; const k = crypto.randomBytes(32); writeSafe(lock, keep(KG.wrap(k))); mk = held = k;
    }
    writeKeys(mk, nx);
    cache = nx;
    return true;
  }
  /** how they are kept, for the settings page (never a value) */
  function kept() { read(); const r = recOf(lock); return { how: plain() ? "open" : r ? r.how : "", shut: Object.keys(shut).length, why }; }
  /** all keys in a file locked with a password -> {app, type, box} | bring them in -> how many */
  function takeAway(pass) { if (String(pass || "").length < 10) throw new Error("the password needs 10 characters or more"); const m = read(); if (!Object.keys(m).length) throw new Error("there are no saved keys yet"); return { app: "bitGen Studio", type: "keys", box: KG.sealWith(pass, JSON.stringify({ at: new Date().toISOString(), keys: m })) }; }
  function bringIn(pass, j) { if (!j || j.type !== "keys" || !j.box) throw new Error("this is not a bitGen keys file"); let m = {}; try { m = JSON.parse(KG.openWith(pass, j.box)).keys || {}; } catch (e) { throw new Error(e.message); } const names = Object.keys(m).filter((k) => typeof m[k] === "string"); update(names, m); return names; }
  return { read, update, kept, takeAway, bringIn, file, master, lock, dir, names: () => Object.keys(read()), _drop: () => { cache = null; held = null; } };
}

module.exports = { PATHS, API_KEY, POD_KEY, MAIL_KEY, isKeyPath, pathsOf, pick, strip, put, encrypt, decrypt, store };
