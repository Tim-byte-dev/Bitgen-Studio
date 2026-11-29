#!/usr/bin/env node
/* bitGen Studio — 3.27.1: a Daz product whose .duf and data/*.dsf are in DIFFERENT content folders (lib/dazLib.js
 * searchRoots / dataIndex / missingWhy), and the ACTIVITY PILL's rules (static/busy.js wordsFor) + its install hooks.
 * Tim: "the daz horse still doesn't load in the viewport, is this because it is in a different library folder? when loading or
 * installing anything show the busy animation". Our own made-up DOLL (test-981) - no Daz content. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
(async () => {
  const D = require(path.join(ROOT, "lib/dazLib.js")), core = require(path.join(ROOT, "lib/core.js"));
  const t981 = fs.readFileSync(path.join(__dirname, "test-981.js"), "utf8");
  const { makeDoll } = new Function("require", "path", "fs", t981.slice(t981.indexOf("const pt = "), t981.indexOf("(async () => {")) + "; return { makeDoll };")(require, path, fs);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daz32710_"));
  // the whole doll made in a scratch library, then split: the load file in "Content" (D:\daz3d\Content), its data + textures
  // in "Public Lib" (the library Daz's installer used)
  const full = path.join(tmp, "full"); makeDoll(full);
  const lib = path.join(tmp, "Content"), other = path.join(tmp, "Public Lib");
  const duf = JSON.parse(fs.readFileSync(path.join(full, "People/Doll/Doll.duf"), "utf8")); delete duf.asset_info;
  fs.mkdirSync(path.join(lib, "Animals", "Doll Horse"), { recursive: true });
  fs.writeFileSync(path.join(lib, "Animals", "Doll Horse", "Doll Horse.duf"), JSON.stringify(duf));
  fs.cpSync(path.join(full, "data"), path.join(other, "data"), { recursive: true });
  if (fs.existsSync(path.join(full, "Runtime"))) fs.cpSync(path.join(full, "Runtime"), path.join(other, "Runtime"), { recursive: true });
  const realCfg = core.getConfig;
  let cfgRoots = [lib];
  core.getConfig = () => ({ daz_library: { roots: cfgRoots } });
  const FIG = "/data/Test%20Co/Doll/Doll.dsf#Doll";
  try {
    D._regText = ""; D._reset();
    check("libRootOf: the folder above a file that has data/ (none for the split .duf; the data library for its .dsf)",
      D.libRootOf(path.join(lib, "Animals/Doll Horse/Doll Horse.duf")) === null && D.libRootOf(path.join(other, "data/Test Co/Doll/Doll.dsf")) === path.resolve(other));
    // 1. the data library is nowhere bitGen knows: the miss says where it looked and what to do
    let err = null; try { await D.build({ root: lib, rel: "Animals/Doll Horse/Doll Horse.duf" }); } catch (e) { err = e; }
    check("data in a library bitGen does not know: the build says the data file is missing, which file, where it looked, and to add that folder in 📚 ▸ Folders",
      err && err.status === 404 && /data file is missing/.test(err.message) && err.message.includes("data/Test Co/Doll/Doll.dsf") && err.message.includes(path.resolve(lib))
      && /📚 ▸ Folders/.test(err.message) && /Content Directory Manager/.test(err.message), err && err.message);
    // 2. Daz Studio knows the other library (its Content Directory Manager - the registry): found without the user doing anything
    D._regText = "\r\nHKEY_CURRENT_USER\\Software\\DAZ\\Studio4\r\n    ContentDir0    REG_SZ    " + lib + "\r\n    ContentDir1    REG_SZ    " + other + "\r\n"; D._reset();
    check("searchRoots: the folders set first, then Daz Studio's own libraries", JSON.stringify(D.searchRoots(path.join(lib, "x.duf"))) === JSON.stringify([path.resolve(lib), path.resolve(other)]), D.searchRoots(path.join(lib, "x.duf")));
    check("resolve: the figure's data found in the OTHER library", (D.resolve(FIG, path.join(lib, "Animals/Doll Horse/Doll Horse.duf")) || {}).file === path.join(path.resolve(other), "data/Test Co/Doll/Doll.dsf"));
    const out = await D.build({ root: lib, rel: "Animals/Doll Horse/Doll Horse.duf" });
    check("the horse whose data is in another library BUILDS (rigged: its bones, its figure piece)", out && out.info && out.info.pieces[0].kind === "figure" && out.info.bones > 3, out && out.info && { pieces: out.info.pieces, bones: out.info.bones, w: out.info.warnings });
    if (out && out.file) try { fs.unlinkSync(out.file); } catch (e) { /* fine */ }
    // 3. the data library set in 📚 ▸ Folders (no registry - a Mac, or set by hand)
    D._regText = ""; cfgRoots = [lib, other]; D._reset();
    check("the data library added in 📚 ▸ Folders: found", !!D.resolve(FIG, path.join(lib, "Animals/Doll Horse/Doll Horse.duf")));
    // 4. a product folder renamed / moved inside data/ (and different letter case): found by its path, then its file name
    cfgRoots = [lib, other]; D._reset();
    fs.renameSync(path.join(other, "data", "Test Co"), path.join(other, "data", "test co moved"));
    const byName = D.fileOfUrl(FIG, path.join(lib, "Animals/Doll Horse/Doll Horse.duf"));
    check("a moved product folder: the data file found by its name under data/", byName && /Doll\.dsf$/.test(byName) && byName.includes("test co moved"), byName);
    check("…a caller's own folder list stays exact (no look-up by name)", D.fileOfUrl(FIG, null, [other]) === null);
    // 5. only an encrypted copy (Daz Connect): says so
    fs.renameSync(path.join(other, "data", "test co moved", "Doll", "Doll.dsf"), path.join(other, "data", "test co moved", "Doll", "Doll.dsf.enc")); D._reset();
    err = null; try { await D.build({ root: lib, rel: "Animals/Doll Horse/Doll Horse.duf" }); } catch (e) { err = e; }
    check("only a Daz Connect (.dsf.enc) copy: 'it is encrypted' - only Daz Studio can read it", err && /encrypted/.test(err.message) && /Doll\.dsf\.enc/.test(err.message), err && err.message);
    // 6. the .duf's OWN library (it has data/) is looked in even when only another folder is set
    const solo = path.join(tmp, "Solo"); makeDoll(solo); cfgRoots = [lib]; D._reset();
    check("the asking file's own library (a data/ folder above it) is looked in, though not set", D.searchRoots(path.join(solo, "People/Doll/Doll.duf")).includes(path.resolve(solo))
      && (D.resolve(FIG, path.join(solo, "People/Doll/Doll.duf")) || {}).file === path.join(path.resolve(solo), "data/Test Co/Doll/Doll.dsf"));
  } catch (e) { check("crashed: " + (e && e.stack || e), false); }
  finally { core.getConfig = realCfg; D._regText = null; D._reset(); fs.rmSync(tmp, { recursive: true, force: true }); }

  /* ---------------- the activity pill (static/busy.js) */
  const B = require(path.join(ROOT, "static/busy.js"));
  const w = (m, u, b) => B.wordsFor(m, u, b === undefined ? undefined : JSON.stringify(b));
  check("wordsFor: the Daz build with the character's name", w("POST", "/api/dazlib/build", { name: "Daz Horse 3", root: "D:/x" }) === "Building the character: Daz Horse 3");
  check("wordsFor: reading the Daz library, a 3D model file, a project / timeline load",
    w("GET", "/api/dazlib/scan?kind=figure") === "Reading the Daz library" && w("GET", "/models3d/Horse_daz.glb") === "Loading the 3D model"
    && w("POST", "/api/projects/load", { name: "default" }) === "Loading: default" && w("POST", "/api/timelines/switch", { name: "main" }) === "Loading: main");
  check("wordsFor: installs and downloads (POST), an add-on by its path", w("POST", "/api/addons/h3sheet/install", {}) === "Installing: h3sheet" && w("POST", "/api/audio/install", { which: "demucs" }) === "Installing: demucs"
    && /^Downloading/.test(w("POST", "/api/models/download", { name: "x.gguf" })));
  check("wordsFor: polling, status, logs, thumbnails, job checks, plain reads and static files show nothing",
    ["/api/jobs/12", "/api/addons/job?from=3", "/api/stems", "/api/addons/h3sheet/status", "/api/dazlib/thumb?root=a", "/static/busy.js", "/api/jobs/9?log_from=4", "/api/daz/live/poll"].every((u) => w("GET", u) === "")
    && w("GET", "/api/audio/install") === "" && w("POST", "/api/vorec/start") === "", ["/api/jobs/12", "/api/daz/live/poll"].map((u) => w("GET", u)));
  const bs = fs.readFileSync(path.join(ROOT, "static/busy.js"), "utf8"), ib = fs.readFileSync(path.join(ROOT, "static/installbtn.js"), "utf8"), ni = fs.readFileSync(path.join(ROOT, "static/needinstall.js"), "utf8");
  check("busy.js wraps the page's fetch once (same arguments and answer) and shows the pill after a delay", /root\.fetch = wf/.test(bs) && /!root\.fetch\._h3act/.test(bs) && /f0\.apply\(this, arguments\)/.test(bs) && /DELAY = 350/.test(bs));
  check("install buttons (H3Install start / end) and the install box (H3NeedInstall) show the pill for the whole install",
    /H3Busy\.begin\(s\.words/.test(ib) && /H3Busy\.end\(s\.act, !!ok\)/.test(ib) && /B\.begin\(nm, \{ now: true \}\)/.test(ni) && /install0\(which, ui2\)/.test(ni));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
