// bitGen Studio — lib/imageEditAi.js (3.48.0, IMAGE-EDITOR-GAP Round 1 item 4): the image editor's server helpers -
// 🧹 Layer Cleanup's names (the local vision model looks at each layer) and 🔏 Content Credentials signed into an exported
// picture (C2PA Tool, as the timeline's export does - lib/c2pa.js).
//   parseDataUrl(s) -> {mime, ext, buffer} | null       (PNG / JPEG / WebP, at most MAX_PIC bytes)       (pure)
//   cleanName(text) -> a layer name (2-4 words, no quotes / full stop / "a picture of") | ""            (pure)
//   nameLayers(items [{id, data}], describe?) -> [{id, name}]   describe = lib/captioner.describe by default
//   imageManifest({version, ai, title, edited}) -> the C2PA manifest (created by bitGen Studio; AI-made when ai)  (pure)
//   signImage(buffer, ext, {ai, title}, deps?) -> the signed bytes (c2patool <in> -m <manifest> -o <out> -f)
//   3.52.0 (Round 2 item 6, ✨ Relight): depthImage(buffer, deps?) -> the picture's depth as a PNG (16 bits over R = high,
//   G = low; nearer = bigger) - scripts/image_depth.py with Depth Anything V2 Small in the 🎯 Focus add-on's venv
//   (lib/lookAddon.js). Not installed = a 409 with need "look_depth" (the page's Download / Cancel box installs it).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_PIC = 6 * 1024 * 1024;
const MAX_LAYERS = 40;
const NAME_PROMPT = "This is one layer of a picture being edited. Name the layer by what is on it in 2 to 4 plain words "
  + "(for example: Red car, Sky, Woman in blue dress, Logo text, Shadow). Answer with the name only.";
const bad = (m, status) => Object.assign(new Error(m), { status: status || 400 });

function parseDataUrl(s) {
  const m = /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(s || ""));
  if (!m) return null;
  const buffer = Buffer.from(m[3].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > MAX_PIC) return null;
  return { mime: m[1], ext: m[2] === "jpeg" ? "jpg" : m[2], buffer };
}

function cleanName(text) {
  let t = String(text || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean) || "";
  t = t.replace(/^(name|layer name|layer)\s*[:\-–]\s*/i, "").replace(/[*_`"“”‘’«»]/g, "").replace(/^(this is |it is |it's )/i, "")
    .replace(/^(a |an |the )?(picture|photo|image|layer) (of|showing|with) /i, "").replace(/^(a |an )/i, "").replace(/[.!?;:,]+$/g, "").replace(/\s+/g, " ").trim();
  const words = t.split(" ").filter(Boolean).slice(0, 4);
  t = words.join(" ").slice(0, 40).trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

async function nameLayers(items, describe) {
  const list = (Array.isArray(items) ? items : []).slice(0, MAX_LAYERS);
  if (!list.length) throw bad("no layers to name");
  const files = [], ids = [];
  for (const it of list) {
    const p = parseDataUrl(it && it.data); if (!p) continue;
    files.push({ buffer: p.buffer, mimetype: p.mime, originalname: "layer." + p.ext, prompt: NAME_PROMPT, max_tokens: 40 });
    ids.push(String(it.id));
  }
  if (!files.length) throw bad("the layers' pictures did not arrive");
  const run = describe || ((f) => require("./captioner").describe(require("./core"), f));
  const said = await run(files);
  return ids.map((id, i) => ({ id, name: cleanName(said && said[i]) }));
}

function imageManifest(o) {
  const C = require("./c2pa"), m = C.manifest({ version: o && o.version, level: o && o.ai ? "some" : "none", title: (o && o.title) || "bitGen Studio picture" });
  if (o && o.edited) m.assertions[0].data.actions.push({ action: "c2pa.edited", softwareAgent: "bitGen Studio " + String(o.version || "0") });
  return m;
}

async function signImage(buffer, ext, o, deps) {
  const d = deps || {};
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw bad("no picture to sign");
  if (buffer.length > 64 * 1024 * 1024) throw bad("the picture is too big to sign here (64 MB)");
  const e = String(ext || "png").toLowerCase().replace(/^\./, "");
  if (!["png", "jpg", "jpeg", "webp"].includes(e)) throw bad("Content Credentials go into PNG, JPEG or WebP pictures");
  let exe = d.exe, dir = d.dir;
  if (exe === undefined) { const B = require("./binTools"); exe = B.exe("c2pa"); dir = B.dir("c2pa"); }
  if (!exe) throw bad("🔏 C2PA Tool is not installed - Settings ▸ Add-ons ▸ C2PA Tool", 409);
  const cert = path.join(dir || "", "sample", "es256_certs.pem"), key = path.join(dir || "", "sample", "es256_private.key");
  if (!fs.existsSync(cert) || !fs.existsSync(key)) throw bad("C2PA Tool's test certificate is missing - reinstall it (Settings ▸ Add-ons)", 409);
  let version = d.version; if (!version) { try { version = require("../package.json").version; } catch { version = "0"; } }
  const m = imageManifest({ version, ai: !!(o && o.ai), title: (o && o.title) || "picture." + e, edited: true });
  Object.assign(m, { alg: "es256", sign_cert: cert, private_key: key });
  const tmp = fs.mkdtempSync(path.join(d.tmp || os.tmpdir(), "c2pa_img_"));
  const src = path.join(tmp, "in." + e), out = path.join(tmp, "out." + e), mf = path.join(tmp, "manifest.json");
  try {
    fs.writeFileSync(src, buffer); fs.writeFileSync(mf, JSON.stringify(m));
    const run = d.run || ((cmd, args) => new Promise((res) => require("child_process").execFile(cmd, args, { timeout: 120000, windowsHide: true },
      (err, so, se) => res({ code: err ? (err.code || 1) : 0, msg: String(se || so || (err && err.message) || "") }))));
    const r = await run(exe, [src, "-m", mf, "-o", out, "-f"]);
    if (r.code !== 0 || !fs.existsSync(out) || !fs.statSync(out).size) throw bad("C2PA Tool could not sign it: " + String(r.msg).slice(0, 200), 500);
    return { buffer: fs.readFileSync(out), test: true };
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ } }
}

async function depthImage(buffer, deps) {
  const d = deps || {};
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw bad("no picture to find the depth of");
  if (buffer.length > 64 * 1024 * 1024) throw bad("the picture is too big (64 MB)");
  const A = d.addon || require("./lookAddon");
  if (!d.python && !A.present("depth")) throw Object.assign(bad("the depth model (Depth Anything V2 Small) is not installed", 409), { need: "look_depth" });
  const P = A.paths();
  const tmp = fs.mkdtempSync(path.join(d.tmp || os.tmpdir(), "ie_depth_"));
  const src = path.join(tmp, "in.png"), out = path.join(tmp, "depth.png");
  try {
    fs.writeFileSync(src, buffer);
    const script = d.script || path.join(__dirname, "..", "scripts", "image_depth.py");
    const env = Object.assign({}, process.env, { PYTHONUTF8: "1" }, d.env || {});
    const r = await new Promise((res) => require("child_process").execFile(d.python || P.python, [script, src, out, P.depth], { timeout: 300000, windowsHide: true, env },
      (err, so, se) => res({ code: err ? (err.code || 1) : 0, msg: String(se || so || (err && err.message) || "") })));
    if (r.code !== 0 || !fs.existsSync(out) || !fs.statSync(out).size) throw bad("the depth model could not run: " + (String(r.msg).trim().split(/\r?\n/).filter(Boolean).pop() || "it stopped").slice(0, 200), 500);
    return fs.readFileSync(out);
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ } }
}

module.exports = { MAX_PIC, MAX_LAYERS, NAME_PROMPT, parseDataUrl, cleanName, nameLayers, imageManifest, signImage, depthImage };
