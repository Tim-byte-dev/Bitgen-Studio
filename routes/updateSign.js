// bitGen Studio — routes/updateSign.js (3.605.0): THE KEY THAT SIGNS UPDATES (lib/updateSign.js), AND THE SAVED API KEYS IN A FILE WITH A PASSWORD
// (lib/secrets.js). On this computer only - never from a paired phone (lib/localGuard.js). A password is used and forgotten, never stored or logged.
//   GET  /api/update/sign                  {has, pub, kid, made, known, on}     known = this bitGen accepts it; on = updates must be signed
//   POST /api/update/sign/make             {pass, spare}  -> {pub, kid, file?}   a spare is only handed over, not kept here
//   POST /api/update/sign/copy             -> {file}      still locked with its password
//   POST /api/update/sign/load             {pass, file}
//   POST /api/update/sign/look             {version}      -> {version, commit, root, files, fingerprint}
//   POST /api/update/sign/do               {version, pass, root} -> {signature}
//   GET  /api/keys/kept                    {how, shut, why, names[]}
//   POST /api/keys/take                    {pass} -> {file} | /api/keys/bring {pass, file} -> {names[]}
"use strict";
const S = require("../lib/updateSign"), core = require("../lib/core"), X = require("../lib/setupExec");
const gitBin = () => { try { const SR = require("../lib/setupRun"); return X.which("git", SR.runtimeDirs()) || ""; } catch { return X.which("git") || ""; } };
function mount(app) {
  const H = (f) => async (req, res) => { try { res.json(await f(req.body || {})); } catch (e) { res.status(400).json({ error: String((e && e.message) || e) }); } };
  const here = () => { const git = gitBin(); if (!git) throw new Error("git is not installed here"); return { git, dir: core.BASE }; };
  app.get("/api/update/sign", H(async () => S.keyInfo()));
  app.post("/api/update/sign/make", H(async (b) => S.makeKey(b.pass, b.spare === true)));
  app.post("/api/update/sign/copy", H(async () => ({ file: S.copyKey() })));
  app.post("/api/update/sign/load", H(async (b) => S.loadKey(b.pass, b.file)));
  app.post("/api/update/sign/look", H(async (b) => S.look(b.version, here())));
  app.post("/api/update/sign/do", H(async (b) => ({ signature: await S.sign(b.pass, b.version, Object.assign({ root: b.root }, here())) })));
  const store = () => require("../lib/secrets").store(core.BASE);
  app.get("/api/keys/kept", H(async () => Object.assign(store().kept(), { names: store().names() })));
  app.post("/api/keys/take", H(async (b) => ({ file: store().takeAway(b.pass) })));
  app.post("/api/keys/bring", H(async (b) => { const names = store().bringIn(b.pass, b.file); core.setConfig(require("../lib/secrets").put(core.getConfig(), store().read())); return { names }; }));
}
module.exports = { mount };
