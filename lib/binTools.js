// bitGen Studio — lib/binTools.js (3.30.0): ready-made COMMAND-LINE TOOLS the app downloads once into <install>/tools/<id>
// (Settings ▸ Add-ons, or the Download / Cancel box when a feature needs one). Each is a portable program from its own
// GitHub release - no Python, no CUDA, no account:
//   rife   RIFE ncnn Vulkan (nihui/rife-ncnn-vulkan, MIT) - AI in-between frames for slow motion (a clip's Speed ▸ Frames ▸
//          AI). Runs on any graphics card through Vulkan (NVIDIA, AMD, Intel), else the CPU. Only the program, its OpenMP
//          runtime (Windows) and the rife-v4.6 model are kept from the release.
//   c2pa   C2PA Tool (contentauth/c2pa-rs, MIT OR Apache-2.0) - Content Credentials signed into an exported movie.
// Both are pinned (tried with this app); a zip / tar.gz downloaded by hand can be installed instead (offline).
//   TOOLS, platformOf(p), assetFor(id, plat) -> {url, name, size}, keepOf(id, rel) -> the path kept | null (pure)
//   untar(buf) -> [{name, data}]  (a .tar or .tar.gz - ustar, GNU long names, pax paths)
//   dir(id) / exe(id) / status(id) / install(id, log, opts {zip}, deps {download}) / remove(id, log)
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const core = require("./core");

const TOOLS = {
  rife: {
    label: "RIFE (AI in-between frames)", version: "20221029", repo: "nihui/rife-ncnn-vulkan", licence: "MIT",
    exe: { win32: "rife-ncnn-vulkan.exe", linux: "rife-ncnn-vulkan", darwin: "rife-ncnn-vulkan" },
    asset: { win32: "rife-ncnn-vulkan-20221029-windows.zip", linux: "rife-ncnn-vulkan-20221029-ubuntu.zip", darwin: "rife-ncnn-vulkan-20221029-macos.zip" },
    size: { win32: "about 32 MB download (about 17 MB kept)", linux: "about 430 MB download - every RIFE model is in it (about 17 MB kept)", darwin: "a large download (about 17 MB kept)" },
    keep: (rel, plat) => (rel === TOOLS.rife.exe[plat] || /^(vcomp140\.dll|LICENSE|README\.md)$/.test(rel) || /^rife-v4\.6\/flownet\.(bin|param)$/.test(rel)),
    url: (a) => `https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/${a}`,
  },
  c2pa: {
    label: "C2PA Tool (Content Credentials)", version: "0.26.72", repo: "contentauth/c2pa-rs", licence: "MIT OR Apache-2.0",
    exe: { win32: "c2patool.exe", linux: "c2patool", darwin: "c2patool" },
    asset: { win32: "c2patool-v0.26.72-x86_64-pc-windows-msvc.zip", linux: "c2patool-v0.26.72-x86_64-unknown-linux-gnu.tar.gz", darwin: "c2patool-v0.26.72-universal-apple-darwin.zip" },
    size: { win32: "about 11 MB download", linux: "about 11 MB download", darwin: "about 20 MB download" },
    // the program + its README; sample/ holds C2PA's own TEST signing certificate (used until you set your own)
    keep: (rel, plat) => (rel === TOOLS.c2pa.exe[plat] || rel === "README.md" || /^sample\/(es256_certs\.pem|es256_private\.key)$/.test(rel)),
    url: (a) => `https://github.com/contentauth/c2pa-rs/releases/download/c2patool-v0.26.72/${a}`,
  },
};
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const platformOf = (p) => (p === "win32" || p === "darwin" ? p : "linux");
function tool(id) { const t = TOOLS[id]; if (!t) throw bad("no tool called " + id, 404); return t; }
function assetFor(id, plat) { const t = tool(id), p = platformOf(plat || process.platform), name = t.asset[p]; return { name, url: t.url(name), size: t.size[p] }; }
/** an archive entry -> the path it is kept at (its top folder taken off), or null (not needed) */
function keepOf(id, rel, plat) {
  const t = tool(id), p = platformOf(plat || process.platform);
  const parts = String(rel || "").replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts.length < 2 || parts.some((x) => x === "..")) return null;
  const r = parts.slice(1).join("/");
  return t.keep(r, p) ? r : null;
}
/** a .tar (or .tar.gz) -> its regular files */
function untar(buf) {
  let b = buf; if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b);
  const out = []; let i = 0, longName = null;
  const str = (o, n) => b.toString("utf8", o, o + n).replace(/\0.*$/s, "");
  while (i + 512 <= b.length) {
    if (b.subarray(i, i + 512).every((x) => x === 0)) break;
    const size = parseInt(str(i + 124, 12).trim() || "0", 8) || 0, type = String.fromCharCode(b[i + 156] || 48);
    let name = str(i, 100); const prefix = b.toString("latin1", i + 257, i + 262) === "ustar" ? str(i + 345, 155) : "";
    if (prefix) name = prefix + "/" + name;
    const data = b.subarray(i + 512, i + 512 + size);
    if (type === "L") longName = data.toString("utf8").replace(/\0.*$/s, "");
    else if (type === "x") {                         // a pax header: "<len> path=<name>\n" records
      const m = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(data.toString("utf8"));
      if (m) longName = m[1];
    } else if (type === "0" || type === "\0" || type === "7") { out.push({ name: longName || name, data: Buffer.from(data) }); longName = null; }
    else if (type !== "g") longName = null;
    i += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

let BASE_DIR = null;
const setBase = (d) => { BASE_DIR = d; };
const dir = (id) => path.join(BASE_DIR || core.BASE, "tools", id);
function exe(id) { const t = tool(id), f = path.join(dir(id), t.exe[platformOf(process.platform)]); return fs.existsSync(f) ? f : null; }
function status(id) {
  const t = tool(id), f = exe(id); let v = null; try { v = JSON.parse(fs.readFileSync(path.join(dir(id), "version.json"), "utf8")); } catch { v = null; }
  return { id, installed: !!f, exe: f, version: f ? ((v && v.version) || t.version) : "", label: t.label, note: f ? `${t.label} ${(v && v.version) || t.version} in ${dir(id)}` : "not installed" };
}
/** an archive (buffer) -> the kept files into dir(id) (into <id>.new, swapped in when it is complete) */
function unpack(id, buf, name, log) {
  const lg = log || (() => {}), t = tool(id), plat = platformOf(process.platform);
  let ents;
  if (/\.zip$/i.test(name) || (buf[0] === 0x50 && buf[1] === 0x4b)) {
    const Z = require("./unzip");
    try { ents = Z.entries(buf).filter((e) => !/\/$/.test(e.name)).map((e) => ({ name: e.name, get: () => Z.read(buf, e) })); } catch (e) { return { ok: false, error: "not a zip: " + e.message }; }
  } else {
    try { ents = untar(buf).map((e) => ({ name: e.name, get: () => e.data })); } catch (e) { return { ok: false, error: "not a .tar.gz: " + e.message }; }
  }
  const nu = dir(id) + ".new"; fs.rmSync(nu, { recursive: true, force: true }); fs.mkdirSync(nu, { recursive: true });
  let n = 0;
  for (const e of ents) {
    const rel = keepOf(id, e.name, plat); if (!rel) continue;
    const dest = path.join(nu, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, e.get()); n++;
    if (rel === t.exe[plat] && plat !== "win32") fs.chmodSync(dest, 0o755);
  }
  if (!fs.existsSync(path.join(nu, t.exe[plat]))) { fs.rmSync(nu, { recursive: true, force: true }); return { ok: false, error: `this archive has no ${t.exe[plat]} for this computer - pick ${assetFor(id).name}` }; }
  fs.writeFileSync(path.join(nu, "version.json"), JSON.stringify({ version: t.version, from: name, installed_at: Date.now() }, null, 2));
  fs.rmSync(dir(id), { recursive: true, force: true }); fs.renameSync(nu, dir(id));
  lg(`[ok] ${n} file(s) kept in ${dir(id)}`, false);
  return { ok: true, files: n };
}
async function install(id, log, opts, deps) {
  const lg = log || (() => {}), o = opts || {}, d = deps || {}, t = tool(id);
  fs.mkdirSync(path.dirname(dir(id)), { recursive: true });
  if (o.zip) { lg(`[..] unpacking ${path.basename(o.zip)}`, false); const r = unpack(id, fs.readFileSync(o.zip), path.basename(o.zip), lg); if (r.ok) lg(`[ok] ${t.label} installed`, false); return r.ok ? { ok: true } : r; }
  const a = assetFor(id), tmp = path.join(os.tmpdir(), "bitgen-" + a.name);
  lg(`[..] downloading ${t.label} ${t.version} (${a.size}) from ${a.url}`, false);
  const dl = d.download || require("./setupExec").download; let last = -10;
  const r = await dl(a.url, tmp, { onProgress: (p) => { const pct = p.total ? Math.floor(p.got / p.total * 100) : 0; if (pct >= last + 10) { last = pct; lg(`[..] ${pct}%`, false); } } });
  if (!r || !r.ok) return { ok: false, error: `the download failed (${(r && r.error) || "no answer"}) - try again, or download ${a.name} from https://github.com/${t.repo}/releases and install that file` };
  let u; try { u = unpack(id, fs.readFileSync(tmp), a.name, lg); } finally { try { fs.rmSync(tmp, { force: true }); } catch { /* fine */ } }
  if (u.ok) lg(`[ok] ${t.label} ${t.version} installed`, false);
  return u.ok ? { ok: true, version: t.version } : u;
}
function remove(id, log) {
  const lg = log || (() => {}); tool(id);
  try { fs.rmSync(dir(id), { recursive: true, force: true }); } catch (e) { return { ok: false, error: e.message }; }
  lg(`[ok] removed ${dir(id)}`, false); return { ok: true };
}

module.exports = { TOOLS, platformOf, assetFor, keepOf, untar, setBase, dir, exe, status, unpack, install, remove };
