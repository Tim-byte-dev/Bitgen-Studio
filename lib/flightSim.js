// bitGen Studio — lib/flightSim.js (3.568.0): MICROSOFT FLIGHT SIMULATOR 2024 ON THIS COMPUTER. Tim (29 Dec, verbatim): "Add a button in Aerospace panel ->
// push to ms FlightSim 2024. if install path is unknown show folder select to select install folder for ms flightsim. add an input in settings->general with an
// icon only folder select button for ms flightsim 2024".
//   where(dir)      the simulator's folders from a folder somebody picked (the game, its packages, Community, the one with UserCfg.opt), or by itself when dir is
//                   empty -> {ok, dir, community, packages, game, steam, found} | {ok: false, error}
//   sdk(dir)        its development kit -> {ok, dir, tool} | {ok: false, error}. The simulator only takes aircraft its own tool has built (fspackagetool.exe)
//   state()         both, what is set, whether this is Windows, whether the simulator is running, what was pushed
//   save({dir, sdk}) kept in the settings (config.flightsim); a folder that is not the simulator's is refused with the reason
//   push(zip, o)    the project the page put together (ppaerosim.js) unpacked, built, linked into the simulator's Community folder -> the job, polled with job()
//                   o.inside: only written, to be built in the simulator itself (Project Editor), when Microsoft's launcher does not let the tool start it (3.590.0)
//   finish(pack)    what was built there is linked like the tool's own work
//   remove(pack)    the link taken out again; the project stays
// The simulator's own files are never touched: a junction (a link to a folder) is made in Community and only a junction made here is replaced or removed.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), core = require("./core"), ROOT = path.join(__dirname, "..");
const bad = (m, s) => { const e = new Error(m); e.status = s || 400; return e; }, isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }, isFile = (p) => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } };
const OPT = "UserCfg.opt", EXE = "FlightSimulator2024.exe", STORE = ["Packages", "Microsoft.Limitless_8wekyb3d8bbwe", "LocalCache"], TOOL = ["Tools", "bin", "fspackagetool.exe"];
const cfg = () => (core.getConfig() || {}).flightsim || {};
/** where the simulator keeps its settings for this Windows user: Steam's copy, the Store's copy */
const homes = () => [[process.env.APPDATA && path.join(process.env.APPDATA, "Microsoft Flight Simulator 2024"), true], [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, ...STORE), false]].filter((q) => q[0] && isFile(path.join(q[0], OPT))).map(([dir, steam]) => ({ dir, steam, t: fs.statSync(path.join(dir, OPT)).mtimeMs })).sort((a, b) => b.t - a.t);   // both there: the one used last
/** UserCfg.opt says where the packages are:  InstalledPackagesPath "D:\MSFS2024" */
function packagesOf(dir) { try { const m = /^\s*InstalledPackagesPath\s+"(.+)"/m.exec(fs.readFileSync(path.join(dir, OPT), "utf8")); return m ? m[1].trim() : ""; } catch (e) { return ""; } }
/** aircraft made for 2024 only belong in Community2024 where there is one; both are read */
const communityIn = (p) => ["Community2024", "Community"].map((n) => path.join(p, n)).find(isDir) || "";
const steamy = (p) => /[\\/]steamapps[\\/]/i.test(p);
function where(dir) {
  const d = String(dir || "").trim().replace(/^"|"$/g, "").replace(/[\\/]+$/, ""), H = homes(), fromHome = (h, x) => { const p = packagesOf(h.dir), c = p && communityIn(p); return c ? Object.assign({ ok: true, dir: d || p, community: c, packages: p, game: "", steam: h.steam, found: !d }, x) : null; };
  if (!d) { for (const h of H) { const r = fromHome(h); if (r) return r; } return { ok: false, error: H.length ? "The simulator's settings name a packages folder that is not there. Pick the folder yourself." : "Microsoft Flight Simulator 2024 was not found for this Windows user. Pick its folder." }; }
  if (!isDir(d)) return { ok: false, error: "There is no folder " + d };
  const own = (c, p, x) => Object.assign({ ok: true, dir: d, community: c, packages: p, game: "", steam: H.length === 1 ? H[0].steam : steamy(d), found: false }, x);
  if (/^community(2024)?$/i.test(path.basename(d))) return own(d, path.dirname(d));
  if (isFile(path.join(d, OPT))) { const p = packagesOf(d), c = p && communityIn(p); return c ? own(c, p, { steam: H.some((h) => h.dir === d) ? H.find((h) => h.dir === d).steam : /[\\/]Roaming[\\/]/i.test(d) }) : { ok: false, error: "The settings in that folder name a packages folder that is not there: " + (p || "none") }; }
  if (communityIn(d)) return own(communityIn(d), d);
  for (const n of ["Packages", "LocalCache", path.join("LocalCache", "Packages")]) { const p = path.join(d, n); if (communityIn(p)) return own(communityIn(p), p); }
  // the game itself: its packages are where its settings say
  const game = [d, path.join(d, "Content")].find((p) => isFile(path.join(p, EXE))); if (game) { const h = H.find((q) => q.steam === steamy(game)) || H[0], r = h && fromHome(h, { dir: d, game, found: false, steam: steamy(game) || h.steam }); return r || { ok: false, error: "That is the simulator, but it has not been started for this Windows user yet: start it once, then try again. Or pick its packages folder (it has a folder Community in it)." }; }
  return { ok: false, error: "That folder is not Microsoft Flight Simulator 2024. Pick the folder with " + EXE + " in it, or its packages folder (the one that has a folder Community)." };
}
let REG; const windows = () => process.platform === "win32" || !!process.env.BITGEN_FLIGHTSIM_TEST;
/** the kit's installer sets a variable for the whole computer; a program that was already open does not have it yet */
function fromRegistry() { if (process.platform !== "win32") return ""; if (REG != null) return REG; try { const t = cp.execFileSync("reg", ["query", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment", "/v", "MSFS2024_SDK"], { encoding: "utf8", windowsHide: true, timeout: 5000 }), m = /MSFS2024_SDK\s+REG_\w+\s+(.+)/.exec(t); return (REG = m ? m[1].trim() : ""); } catch (e) { return ""; } }
function sdk(dir) {
  const tool = (d) => { if (!d) return null; const q = String(d).trim().replace(/^"|"$/g, ""), up = [q, path.join(q, "MSFS 2024 SDK"), path.dirname(path.dirname(q))]; for (const p of up) if (isFile(path.join(p, ...TOOL))) return { ok: true, dir: p, tool: path.join(p, ...TOOL) }; return null; };
  if (dir) return tool(dir) || { ok: false, error: "The simulator's SDK is not in that folder: there is no " + TOOL.join("\\") + " in it." };
  for (const d of [cfg().sdk, process.env.MSFS2024_SDK, fromRegistry(), process.env.BITGEN_FLIGHTSIM_TEST ? "" : "C:\\MSFS 2024 SDK"]) { const r = tool(d); if (r) return r; }
  return { ok: false, error: "The simulator's SDK (its free building kit) is not installed." };
}
/** null = cannot tell */
function running() { if (process.platform !== "win32") return process.env.BITGEN_FLIGHTSIM_TEST === "running"; try { return new RegExp(EXE, "i").test(cp.execFileSync("tasklist", ["/FI", "IMAGENAME eq " + EXE, "/NH"], { encoding: "utf8", windowsHide: true, timeout: 8000 })); } catch (e) { return null; } }
/** short, because Windows and the simulator's tool stop at 260 letters */
const home = () => { const d = path.join(ROOT, "flightsim"); return process.platform === "win32" && d.length > 60 && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "bitGenSim") : d; };
const linkOf = (p) => { try { return fs.lstatSync(p).isSymbolicLink() ? fs.readlinkSync(p) : ""; } catch (e) { return null; } };   // null = nothing there, "" = something real
const mine = (t) => !!t && path.resolve(t).toLowerCase().startsWith(path.resolve(home()).toLowerCase() + path.sep);
function pushed() { const w = where(cfg().dir); if (!w.ok) return []; try { return fs.readdirSync(w.community).filter((n) => /^bitgen-(aircraft|airport)-/.test(n) && mine(linkOf(path.join(w.community, n)))).map((n) => ({ pack: n, name: n.replace(/^bitgen-(aircraft|airport)-/, "").replace(/-/g, " ") })); } catch (e) { return []; } }
function state() { const c = cfg(), w = where(c.dir), k = sdk(c.sdk && sdk(c.sdk).ok ? c.sdk : ""); return { windows: windows(), set: { dir: c.dir || "", sdk: c.sdk || "" }, sim: w, sdk: k, running: windows() ? running() : false, pushed: pushed(), job: job() }; }
function save(o) {
  const all = core.getConfig() || {}, c = Object.assign({}, all.flightsim); if (o && o.dir != null) { const d = String(o.dir).trim(); if (d) { const w = where(d); if (!w.ok) throw bad(w.error); c.dir = w.dir; } else delete c.dir; } if (o && o.sdk != null) { const d = String(o.sdk).trim(); if (d) { const k = sdk(d); if (!k.ok) throw bad(k.error); c.sdk = k.dir; } else delete c.sdk; }
  all.flightsim = c; core.setConfig(all); return state();
}
/* ---------------- building */
let J = null; const job = () => (J ? { id: J.id, title: J.title, pack: J.pack, stage: J.stage, lines: J.lines.slice(-400), done: J.done, ok: J.ok, error: J.error, at: J.at, inside: J.inside, file: J.file, launcher: J.launcher } : null);
const line = (t) => { String(t).split(/\r?\n/).forEach((l) => { const s = l.replace(/\x1b\[[0-9;]*m/g, "").trimEnd(); if (s) J.lines.push(s.slice(0, 500)); }); if (J.lines.length > 3000) J.lines.splice(0, 1000); };
function push(zip, o) {
  if (J && !J.done) throw bad("An aircraft is being built already: " + J.title, 409); if (!windows()) throw bad("The simulator runs on Windows only. Save the project instead and build it there.");
  const w = where(cfg().dir), k = o && o.inside ? { ok: true } : sdk(); if (!w.ok) throw bad(w.error, 428); if (!k.ok) throw bad(k.error, 424); if (!(o && o.inside) && running()) throw bad("The simulator is running. Close it, then try again: its own tool has to start it to build.", 409);
  const Z = require("./unzip"); let E; try { E = Z.entries(zip); } catch (e) { throw bad("the project did not arrive whole"); } if (!E.length || E.length > 2000 || E.some((e) => Z.unsafe(e.name))) throw bad("the project did not arrive whole");
  const proj = E[0].name.split("/")[0], pack = ((E.map((e) => /^[^/]+\/PackageDefinitions\/(bitgen-(?:aircraft|airport)-[a-z0-9-]+)\.xml$/.exec(e.name)).find(Boolean)) || [])[1]; if (!/^Bitgen_[A-Za-z0-9_]{1,60}$/.test(proj) || !pack || E.some((e) => !e.name.startsWith(proj + "/"))) throw bad("that is not an aircraft from bitGen");
  J = { id: Date.now().toString(36), title: String((o && o.title) || proj).slice(0, 80), pack, stage: "write", lines: [], done: false, ok: false, error: "", at: "", inside: !!(o && o.inside), file: "", launcher: false };
  build(zip, E, Z, proj, w, k).catch((e) => { J.error = e.message; line("✖ " + e.message); J.done = true; }); return job();
}
const unlink = (link) => { if (linkOf(link)) { try { fs.rmdirSync(link); } catch (e) { fs.unlinkSync(link); } } };
function put(out, link, w) { unlink(link); try { fs.symlinkSync(out, link, "junction"); } catch (e) { throw new Error("It is built, but the link in " + w.community + " could not be made (" + e.message + "). Copy the folder " + out + " there yourself."); } }
const hex = (c) => (c > 65535 || c < 0 ? "0x" + (c >>> 0).toString(16).toUpperCase() : String(c)), refused = (c) => c != null && [0x87e5, 0x87e0, 0x8015].includes(((c >>> 0) >>> 16) & 0xffff);   // the Store's and Xbox's own error families
/** what the simulator's builder wrote about it: in the project, and where the simulator keeps its own files. Only what is newer than the start */
function logs(dir, t0) {
  const L = [], seen = (d, deep) => { let E = []; try { E = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } E.forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) { if (deep > 0) seen(p, deep - 1); return; } if (!/^(builderlog\w*\.txt|_?rpt\w*\.(xml|txt)|\w*errors?\.(txt|log|xml))$/i.test(e.name)) return; try { const st = fs.statSync(p); if (st.mtimeMs >= t0 - 2000 && st.size) L.push([st.mtimeMs, p]); } catch (x) { /* gone */ } }); };
  seen(dir, 3); homes().forEach((h) => { seen(h.dir, 0); seen(path.join(path.dirname(h.dir), "LocalState"), 0); }); const o = []; L.sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([, p]) => { o.push("--- " + p); try { const t = fs.readFileSync(p, "utf8").split(/\r?\n/).filter((x) => x.trim()); o.push(...t.slice(-25)); } catch (e) { o.push("(could not be read)"); } }); return o;
}
/** built in the simulator's own Project Editor: found, and linked like the tool's work */
function finish(pack) {
  if (!/^bitgen-(?:aircraft|airport)-[a-z0-9-]+$/.test(String(pack || ""))) throw bad("which aircraft?"); if (J && !J.done) throw bad("An aircraft is being built just now: " + J.title, 409); const w = where(cfg().dir); if (!w.ok) throw bad(w.error, 428); let best = null; let D = []; try { D = fs.readdirSync(home()); } catch (e) { /* none */ } D.forEach((n) => { const o = path.join(home(), n, "Packages", pack), l = path.join(o, "layout.json"); if (isFile(l)) { const t = fs.statSync(l).mtimeMs; if (!best || t > best.t) best = { t, o }; } });
  if (!best) throw bad("It is not built yet: there is no Packages\\" + pack + " in its folder. In the simulator's Project Editor press Build All and wait until it says it has finished.", 404); const link = path.join(w.community, pack), was = linkOf(link); if (was === "") throw bad(link + " is a real folder, not made by bitGen. It is left alone: move it away yourself, then try again."); put(best.o, link, w); if (J && J.pack === pack) { J.ok = true; J.done = true; J.error = ""; J.stage = "done"; J.at = w.community; } return { ok: true, pack, at: w.community };
}
async function build(zip, E, Z, proj, w, k) {
  const dir = path.join(home(), proj), src = path.join(dir, "PackageSources"), link = path.join(w.community, J.pack), was = linkOf(link); if (was === "") throw new Error(link + " is a real folder, not made by bitGen. It is left alone: move it away yourself, then try again.");
  // what an earlier push of the same aircraft left: its sources (a part that is gone now must not stay) and what was built of them
  [src, path.join(dir, "Packages"), path.join(dir, "_PackageInt"), path.join(dir, "PackagesMetadata")].forEach((p) => fs.rmSync(p, { recursive: true, force: true })); let n = 0; for (const e of E) { const f = path.join(home(), e.name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Z.read(zip, e, 512 * 1024 * 1024)); n++; } line(n + " files written to " + dir);
  J.file = path.join(dir, proj + ".xml"); if (J.inside) { J.stage = "inside"; J.done = true; return; }
  J.stage = "build"; const t0 = Date.now(), args = [path.join(dir, proj + ".xml"), "-nopause", "-rebuild"].concat(w.steam ? ["-forcesteam"] : []); line("Building with " + k.tool + (w.steam ? " (the Steam version)" : "")); line("The simulator starts by itself for a minute or more. Leave it alone.");
  // did the simulator itself ever run? When it did not, it was the launcher that refused, and the aircraft has nothing to do with it
  let ran = null; const look = setInterval(() => { if (ran) return; const r = running(); if (r) line("The simulator has started."); if (r != null) ran = r; }, 4000);   // null: it was over before anybody could look
  const code = await new Promise((ok, no) => { const p = cp.spawn(k.tool, args, { cwd: dir, windowsHide: false, stdio: ["ignore", "pipe", "pipe"] }); J.pid = p.pid; p.stdout.on("data", (d) => line(d)); p.stderr.on("data", (d) => line(d)); p.on("error", (e) => no(new Error("The simulator's tool could not be started: " + e.message))); p.on("close", ok); }).finally(() => clearInterval(look));
  const out = path.join(dir, "Packages", J.pack); if (!isFile(path.join(out, "layout.json"))) { unlink(link); logs(dir, t0).forEach(line); J.launcher = refused(code) || (ran === false && process.platform === "win32"); throw new Error(J.launcher ? "Microsoft's launcher did not let the building tool start the simulator (" + hex(code) + "). The aircraft was not looked at yet, so it is not to blame. Build it inside the simulator instead: the button below." : "Nothing was built (the tool ended with " + hex(code) + "). The lines above say why."); }
  J.stage = "link"; put(out, link, w); J.at = w.community; J.ok = true; J.done = true; J.stage = "done"; line(/^bitgen-airport-/.test(J.pack) ? "✓ In the simulator: the world map, " + J.title + "." : "✓ In the simulator: Free Flight, " + J.title + ", manufacturer bitGen.");
}
function remove(pack) { if (!/^bitgen-(?:aircraft|airport)-[a-z0-9-]+$/.test(String(pack || ""))) throw bad("which aircraft?"); const w = where(cfg().dir); if (!w.ok) throw bad(w.error); const link = path.join(w.community, pack), t = linkOf(link); if (t === null) throw bad("it is not in the simulator", 404); if (!mine(t)) throw bad("That folder was not made by bitGen. It is left alone."); try { fs.rmdirSync(link); } catch (e) { fs.unlinkSync(link); } return state(); }
module.exports = { where, sdk, state, save, push, job, finish, remove, running, home, refused, logs };
