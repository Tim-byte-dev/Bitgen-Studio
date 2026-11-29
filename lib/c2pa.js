// bitGen Studio — lib/c2pa.js (3.30.0, EDITOR-GAP Round 1 item 7): 🔏 CONTENT CREDENTIALS on export. The 📤 Export
// dialog's switch (tl.c2pa) -> what the compile signs into the master and every format made from it (scripts/c2pa_sign.py,
// run at the end of scripts/deliver.py finish) with C2PA Tool (lib/binTools.js "c2pa").
// The record says: made with bitGen Studio <version>, when, and - when any of the movie came from the app's AI renders
// (the Gallery's output folder, not your own imported video) - that AI made it (IPTC digital source type:
// trainedAlgorithmicMedia when all of it, compositeWithTrainedAlgorithmicMedia when some).
// Signed with YOUR certificate + key when you set them (📤 ▸ 🔏 ▸ signer), else with the TEST certificate C2PA ships with
// c2patool: the record is complete and readable, but viewers show the signer as untrusted - said in the dialog and log.
//   ALGS, DST, normalize(o) -> {on, ai, cert, key, alg} | null      aiOf(t) -> {ai, total, level: all | some | none}
//   manifest({version, level, when}) -> the manifest (no signer)    (pure)
//   forJob(o, t, deps {exe, sample}) -> null | {missing: true} | {tool, manifest, alg, sign_cert, private_key, test}
"use strict";
const fs = require("fs");
const path = require("path");

const ALGS = ["es256", "es384", "es512", "ps256", "ps384", "ps512", "ed25519"];
const IPTC = "http://cv.iptc.org/newscodes/digitalsourcetype/";
const DST = { all: IPTC + "trainedAlgorithmicMedia", some: IPTC + "compositeWithTrainedAlgorithmicMedia" };
const AI = ["auto", "yes", "no"];
const bad = (m) => Object.assign(new Error(m), { status: 400 });

/** the dialog's settings -> a clean copy (null = off). Your own signer: both files, existing, or neither */
function normalize(o) {
  if (!o || o.on !== true) return null;
  const out = { on: true, ai: AI.includes(o.ai) ? o.ai : "auto", cert: "", key: "", alg: ALGS.includes(o.alg) ? o.alg : "es256" };
  const cert = String(o.cert || "").trim(), key = String(o.key || "").trim();
  if (cert || key) {
    if (!cert || !key) throw bad("🔏 Content Credentials: your own signer needs both the certificate (.pem) and its private key");
    for (const [f, what] of [[cert, "certificate"], [key, "private key"]]) {
      if (!path.isAbsolute(f) || !fs.existsSync(f) || !fs.statSync(f).isFile()) throw bad(`🔏 Content Credentials: the ${what} ${f} is not there`);
      if (fs.statSync(f).size > 256 * 1024) throw bad(`🔏 Content Credentials: ${path.basename(f)} is too big for a ${what}`);
    }
    out.cert = cert; out.key = key;
  }
  return out;
}
/** how much of the movie came from the app's AI renders: V1 + the video layers, a clip whose src is not "video" (your
 *  imported video) is a render (the output folder) */
function aiOf(t) {
  const clips = [].concat(Array.isArray(t && t.video) ? t.video : [], ...((t && t.video_layers) || []).map((L) => (L && Array.isArray(L.clips) ? L.clips : [])));
  const vids = clips.filter((c) => c && typeof c === "object" && c.name);
  const ai = vids.filter((c) => c.src !== "video").length;
  return { ai, total: vids.length, level: !ai ? "none" : ai === vids.length ? "all" : "some" };
}
/** the C2PA manifest (claim v1, like c2patool's own sample): created by bitGen Studio, AI-made when it was */
function manifest(m) {
  const o = m || {}, version = String(o.version || "0"), when = o.when || new Date().toISOString();
  const act = { action: "c2pa.created", softwareAgent: "bitGen Studio " + version, when };
  if (DST[o.level]) act.digitalSourceType = DST[o.level];
  return {
    claim_version: 1,
    claim_generator_info: [{ name: "bitGen Studio", version }],
    title: o.title || "bitGen Studio export",
    assertions: [{ label: "c2pa.actions", data: { actions: [act] } }],
  };
}
function forJob(o, t, deps) {
  const n = normalize(o);
  if (!n) return null;
  const d = deps || {};
  let exe = d.exe, dir = d.dir;
  if (exe === undefined) { const B = require("./binTools"); exe = B.exe("c2pa"); dir = B.dir("c2pa"); }
  if (!exe) return { missing: true };
  const a = aiOf(t), level = n.ai === "yes" ? (a.level === "none" ? "some" : a.level) : n.ai === "no" ? "none" : a.level;
  let version = d.version; if (!version) { try { version = require("../package.json").version; } catch { version = "0"; } }
  const own = !!(n.cert && n.key);
  const cert = own ? n.cert : path.join(dir, "sample", "es256_certs.pem"), key = own ? n.key : path.join(dir, "sample", "es256_private.key");
  if (!own && (!fs.existsSync(cert) || !fs.existsSync(key))) return { missing: true, why: "C2PA Tool's test certificate is missing - reinstall it (Settings ▸ Add-ons)" };
  return { tool: exe, manifest: manifest({ version, level }), level, alg: own ? n.alg : "es256", sign_cert: cert, private_key: key, test: !own, ai_clips: a.ai, clips: a.total };
}

module.exports = { ALGS, DST, AI, normalize, aiOf, manifest, forJob };
