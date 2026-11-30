#!/usr/bin/env node
/* bitGen Studio — 3.57.0: 📷 CAMERA RAW FILES (IMAGE-EDITOR-GAP Round 3 item 11) - the page's pure parts (pcraw.js), the
 * server half (lib/rawImage.js: options, the temp store, open / develop / white-balance pick with a stand-in for the
 * Python), the add-on (lib/rawAddon.js) and the wiring. LibRaw itself: scripts/test-rawdevelop.py (a real DNG).
 * Tim (verbatim): "continue please" */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
process.env.BITGEN_RAW_TMP = fs.mkdtempSync(path.join(os.tmpdir(), "rawtmp-"));   // its own temp folder (prune must not see the app's)
const P = require(path.join(X, "pcraw.js")), RI = require(path.join(ROOT, "lib", "rawImage.js")), RA = require(path.join(ROOT, "lib", "rawAddon.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

(async () => {
  /* ---- pcraw.js (pure) */
  check("RAW_EXT is lib/rawImage.js's EXT, item for item", JSON.stringify(P.RAW_EXT) === JSON.stringify(RI.EXT) && RI.EXT.length >= 35);
  check("isRaw: CR3, NEF, ARW, DNG, RAF, ORF, RW2 (any case) - not PNG / JPEG / PSD", ["a.CR3", "b.nef", "c.ARW", "d.dng", "e.raf", "f.orf", "g.RW2", "h.pef"].every(P.isRaw) && !["a.png", "b.jpg", "c.psd", "d", ""].some(P.isRaw) && ["x.cr3", "y.NEF"].every(RI.isRaw));
  const o1 = P.optsFor({ wb: "tungsten", kelvin: 9999, ev: 0.333 }, 1024);
  check("optsFor: a named light = Custom with its own temperature + tint; a preview = max; EV to 0.01", o1.wb === "custom" && o1.kelvin === 2850 && o1.tint === 0 && o1.max === 1024 && o1.ev === 0.33 && !("gain" in o1), o1);
  const o2 = P.optsFor({ wb: "custom", kelvin: 4321, tint: -12, space: "prophoto" }, 0, 2.5);
  check("…Custom keeps your temperature + tint; Open (no preview) carries the preview's brightness (gain) when auto is on", o2.wb === "custom" && o2.kelvin === 4321 && o2.tint === -12 && o2.gain === 2.5 && !o2.max && o2.space === "prophoto", o2);
  check("…auto brightness off = no gain sent; As shot / Auto pass through; no space = sRGB", !("gain" in P.optsFor({ auto: false }, 0, 2)) && P.optsFor({ wb: "auto" }).wb === "auto" && P.optsFor({}).wb === "shot" && P.optsFor({}).space === "srgb");
  check("presetOf: 5500 K +10 = Daylight, 2850 K 0 = Tungsten, anything else = custom", P.presetOf(5500, 10) === "daylight" && P.presetOf(2850, 0) === "tungsten" && P.presetOf(5000, 0) === "custom");
  check("shutterText: 1/250 s, 1/8 s, 2 s; metaLine: size · ISO · shutter · aperture · focal · lens",
    P.shutterText(0.004) === "1/250 s" && P.shutterText(0.125) === "1/8 s" && P.shutterText(2) === "2 s" && P.shutterText(0) === ""
    && P.metaLine({ w: 6000, h: 4000, meta: { iso: 200, shutter: 0.004, aperture: 2.8, focal: 35, lens: "Prime 35" } }) === "6000 × 4000 · ISO 200 · 1/250 s · f/2.8 · 35 mm · Prime 35"
    && P.metaLine({ w: 10, h: 5, meta: { iso: 0 } }) === "10 × 5");
  check("WB_PRESETS: As shot, Auto, six named lights, Custom", P.WB_PRESETS.map((p) => p[0]).join() === "shot,auto,daylight,cloudy,shade,tungsten,fluorescent,flash,custom");

  /* ---- lib/rawImage.js cleanOpts (pure) */
  const c = RI.cleanOpts({ wb: "nope", kelvin: 99999, tint: -900, ev: 7.777, highlights: "strong", noise: "x", demosaic: "dcb", space: "clay", max: 10, bits: 16, gain: 3, auto: false, soft: false, evil: "rm -rf" });
  check("cleanOpts: only known choices (else the first), every number in its range, nothing else passed",
    c.wb === "shot" && c.kelvin === 25000 && c.tint === -150 && c.ev === 5 && c.highlights === "strong" && c.noise === "off" && c.demosaic === "dcb" && c.space === "clay" && c.max === 64 && c.bits === 16 && c.gain === 3 && c.auto === false && c.soft === false && !("evil" in c), c);
  const c0 = RI.cleanOpts({});
  check("…defaults: As shot, 5500 K, 0 EV, auto + soft on, clip, AHD, sRGB, full size, 8 bits", c0.wb === "shot" && c0.kelvin === 5500 && c0.ev === 0 && c0.auto && c0.soft && c0.highlights === "clip" && c0.demosaic === "ahd" && c0.space === "srgb" && c0.max === 0 && c0.bits === 8 && !("gain" in c0), c0);

  /* ---- open / develop / wb with a stand-in for raw_develop.py (it writes what the real one writes) */
  const calls = [];
  const exec = (cmd, args, o, cb) => {
    calls.push({ cmd, args: args.slice(), env: o.env });
    const [, op, src, out, extra] = args;
    if (!fs.existsSync(src)) return cb(Object.assign(new Error("x"), { code: 2 }), "", "FileNotFoundError: " + src);
    if (op === "info") {
      if (/bad/.test(fs.readFileSync(src, "utf8"))) return cb(Object.assign(new Error("x"), { code: 2 }), "", "LibRawFileUnsupportedError: Unsupported file format or not RAW file");
      fs.writeFileSync(extra + ".jpg", "JPEGTHUMB");
      fs.writeFileSync(out, JSON.stringify({ w: 6000, h: 4000, flip: 0, colors: 3, shot: { mul: [2, 1, 1.5, 1], kelvin: 5100, tint: 3 }, thumb: path.basename(extra) + ".jpg", meta: { iso: 100 } }));
      return cb(null, '{"w": 6000, "h": 4000}\n', "");
    }
    if (op === "develop") { const o2 = JSON.parse(fs.readFileSync(extra, "utf8")); fs.writeFileSync(out, Buffer.from("PNG" + JSON.stringify(o2))); return cb(null, "noise\n" + JSON.stringify({ w: o2.max || 6000, h: 400, gain: 1.7, mul: [2, 1, 1.5, 1] }) + "\n", ""); }
    if (op === "wbpick") { fs.writeFileSync(out, JSON.stringify(+args[4] > 0.8 ? { ok: false, error: "that spot is too dark or too bright - pick a mid grey" } : { ok: true, mul: [1.8, 1, 1.4, 1], kelvin: 5600, tint: -4 })); return cb(null, "{}", ""); }
    return cb(Object.assign(new Error("x"), { code: 2 }), "", "unknown");
  };
  const deps = { python: "/py", script: "/s/raw_develop.py", exec };
  const before = fs.readdirSync(RI.dir()).length;
  const op = await RI.open(Buffer.from("RAWDATA"), "IMG_0001.CR3", deps);
  check("open: an id, the info from LibRaw, the camera's preview URL; the file kept under its own extension", /^[a-f0-9]{16}$/.test(op.id) && op.info.w === 6000 && op.info.shot.kelvin === 5100 && op.thumb === "/api/imageedit/raw/thumb?id=" + op.id
    && fs.existsSync(path.join(RI.dir(), op.id + ".cr3")), op);
  check("…raw_develop.py info <in> <out.json> <thumb>, with PYTHONUTF8", calls[0].cmd === "/py" && calls[0].args[0] === "/s/raw_develop.py" && calls[0].args[1] === "info" && calls[0].env.PYTHONUTF8 === "1");
  check("thumb(id): the camera's JPEG", RI.thumb(op.id).type === "image/jpeg" && String(RI.thumb(op.id).buffer) === "JPEGTHUMB");
  const dv = await RI.develop(op.id, { wb: "custom", kelvin: 3000, max: 1024, junk: 1 }, deps);
  const sent = JSON.parse(String(dv.png).slice(3));
  check("develop: the CLEANED options go to the script (junk dropped); the PNG back; meta = the script's last line + the options", sent.kelvin === 3000 && sent.max === 1024 && !("junk" in sent) && dv.meta.gain === 1.7 && dv.meta.w === 1024 && dv.meta.opts.wb === "custom", dv.meta);
  check("…its temp options / PNG are removed afterwards (only the RAW, info and thumbnail stay)", fs.readdirSync(RI.dir()).filter((n) => n.startsWith(op.id)).sort().join() === [op.id + ".cr3", op.id + "_info.json", op.id + "_thumb.jpg"].sort().join());
  const wb = await RI.wbPick(op.id, 0.3, 0.4, deps);
  check("wbPick: x, y (0..1) to the script -> {mul, kelvin, tint}", wb.kelvin === 5600 && wb.tint === -4 && wb.mul[0] === 1.8 && calls[calls.length - 1].args.slice(4).join() === "0.3,0.4");
  let e1 = null; try { await RI.wbPick(op.id, 0.9, 0.5, deps); } catch (e) { e1 = e; }
  check("…a blown-out spot = a 400 that says to pick a mid grey", e1 && e1.status === 400 && /mid grey/.test(e1.message));
  check("close(id): the RAW and everything of it gone; an unknown id afterwards = 404 'open it again'", RI.close(op.id) && fs.readdirSync(RI.dir()).every((n) => !n.startsWith(op.id)) && await RI.develop(op.id, {}, deps).then(() => false, (e) => e.status === 404 && /open it again/.test(e.message)));
  let e2 = null; try { await RI.open(Buffer.from("bad"), "x.nef", deps); } catch (e) { e2 = e; }
  check("open: LibRaw cannot read it = 422 with LibRaw's own line; nothing left behind", e2 && e2.status === 422 && /Unsupported file format/.test(e2.message) && fs.readdirSync(RI.dir()).length === before, e2 && e2.message);
  let e3 = null; try { await RI.open(Buffer.from("x"), "photo.png", deps); } catch (e) { e3 = e; }
  check("open: not a RAW name = 400 (the list of kinds said)", e3 && e3.status === 400 && /not a camera RAW file/.test(e3.message));
  let e4 = null; try { await RI.open(Buffer.from("x"), "a.dng", { addon: { present: () => false } }); } catch (e) { e4 = e; }
  check("open: the add-on not installed = 409 need \"raw\" (before anything is written)", e4 && e4.status === 409 && e4.need === "raw" && fs.readdirSync(RI.dir()).length === before);
  let e5 = null; try { RI.thumb("../../etc/passwd"); } catch (e) { e5 = e; }
  check("ids are 16 hex characters only (no paths)", e5 && e5.status === 400 && RI.close("../x") === false);
  // prune: the newest four stay, anything older than 3 hours goes
  const ids = [];
  for (let i = 0; i < 6; i++) { const r = await RI.open(Buffer.from("RAW" + i), `p${i}.arw`, deps); ids.push(r.id); const t = (Date.now() - (6 - i) * 60000) / 1000; fs.utimesSync(path.join(RI.dir(), r.id + ".arw"), t, t); }
  RI.prune();
  const left = ids.filter((id) => fs.existsSync(path.join(RI.dir(), id + ".arw")));
  check("prune: past the newest four RAW files the oldest go (with their info / thumbnails)", left.join() === ids.slice(2).join() && !fs.existsSync(path.join(RI.dir(), ids[0] + "_info.json")), left.length);
  const old = Date.now() / 1000 - 4 * 3600; fs.utimesSync(path.join(RI.dir(), ids[5] + ".arw"), old, old); RI.prune();
  check("…and one older than 3 hours goes", !fs.existsSync(path.join(RI.dir(), ids[5] + ".arw")));
  ids.forEach((id) => RI.close(id));

  /* ---- lib/rawAddon.js */
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "rawaddon-"));
  const saved = process.env.RAW_PY; delete process.env.RAW_PY;
  check("rawAddon status: not installed - it downloads the first time a RAW file is opened", RA.status(base).installed === false && /first time you open a RAW file/.test(RA.status(base).note));
  const runs = [];
  const fakeRun = async (cmd, args, o) => { runs.push([cmd].concat(args).join(" ")); if (args[0] === "-c") o.log("LibRaw 0.22.2"); return 0; };
  const venvFor = async (ctx, o) => { const py = require(path.join(ROOT, "lib", "speechAddons.js")).venvPy(o.venv); fs.mkdirSync(path.dirname(py), { recursive: true }); fs.writeFileSync(py, "#!"); return { python: py, want: o.want, range: o.range }; };
  const log = []; const ir = await RA.install((l) => log.push(l), { base, run: fakeRun, venvFor, machine: { python: "/usr/bin/python3", gpu: {}, env: {} } });
  check("install: its own venv (3.10 - 3.13), pip install rawpy numpy, then `import rawpy` proves it", ir.ok && runs.some((r) => /-m pip install rawpy>=0\.19 numpy/.test(r)) && runs.some((r) => /-c import rawpy/.test(r)), { ir, runs });
  check("…the marker keeps LibRaw's version; status = ready (with it)", fs.readFileSync(RA.paths(base).marker, "utf8") === "LibRaw 0.22.2" && RA.status(base).installed && /LibRaw 0\.22\.2/.test(RA.status(base).note));
  const ir2 = await RA.install(() => {}, { base, run: async (cmd, args) => (args[0] === "-m" ? 1 : 0), venvFor, machine: { python: "/p", gpu: {}, env: {} } });
  check("install: pip failing = an error and NOT ready (the marker taken away first)", !ir2.ok && /pip could not install rawpy/.test(ir2.error) && !RA.present(base));
  process.env.RAW_PY = "/some/python"; check("RAW_PY (a Python with rawpy) counts as installed and is the runtime", RA.present(base) && RA.runtime(base).python === "/some/python");
  if (saved === undefined) delete process.env.RAW_PY; else process.env.RAW_PY = saved;
  fs.rmSync(base, { recursive: true, force: true });

  /* ---- wiring */
  const src = read("ext/imageeditdock/pcraw.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
  const routes = read("routes/imageEditAi.js"), addons = read("lib/addons.js"), ni = read("static/needinstall.js"), busy = require(path.join(ROOT, "static", "busy.js"));
  check("ext.json: pcraw.js right after pcicc.js; installed after PCIcc in imageedit.js", ext.indexOf("pcraw.js") === ext.indexOf("pcicc.js") + 1 && ie.indexOf("PCRaw.install(E)") > ie.indexOf("PCIcc.install(E)"));
  check("File ▸ Open (#ieFile) takes RAW files (accept + a capture listener; .jxl kept), a RAW dropped on the picture too, and File ▸ 📷 Open Camera RAW…",
    /ief\.addEventListener\("change"[\s\S]{0,200}isRaw\(f\.name\)[\s\S]{0,80}stopImmediatePropagation/.test(src) && /\[\"\.jxl\"\]\.concat\(RAW_EXT/.test(src) && /addEventListener\("drop"/.test(src) && /addCmd\("file\.openraw", "📷 Open Camera RAW…"/.test(src));
  check("not installed: the Download / Cancel box (H3NeedInstall \"raw\"), then once more - never a pointer to Settings", /H3NeedInstall\.ensure\(e\.need/.test(src) && /open\(file, asLayer, true\)/.test(src) && /raw: \{ name: "📷 RAW files/.test(ni) && /status: "\/api\/imageedit\/raw\/status", addon: "raw"/.test(ni));
  check("routes: status, open (raw bytes, 400 MB), thumb, develop (X-Raw-Meta), wb, close - in routes/imageEditAi.js, not server.js",
    ["/api/imageedit/raw/status", "/api/imageedit/raw/open", "/api/imageedit/raw/thumb", "/api/imageedit/raw/develop", "/api/imageedit/raw/wb", "/api/imageedit/raw/close"].every((u) => routes.includes('"' + u + '"')) && /X-Raw-Meta/.test(routes) && !/rawImage/.test(read("misc/server.js")));
  check("Settings ▸ Add-ons ▸ 📷 RAW files (lib/addons.js → lib/rawAddon.js)", /id: "raw", label: "📷 RAW files/.test(addons) && /require\("\.\/rawAddon"\)\.install\(log\)/.test(addons));
  check("the waiting pill: \"Reading the RAW file\" (open), \"Developing the RAW file\" (develop / wb)", /^Reading the RAW file/.test(busy.wordsFor("POST", "/api/imageedit/raw/open?name=a.nef")) && busy.workWords("POST", "/api/imageedit/raw/develop") === "Developing the RAW file" && busy.workWords("POST", "/api/imageedit/raw/wb") === "Developing the RAW file");
  check("the preview: the newest develop only (seq), a wide space shown as sRGB (PCIcc.transform); Open = the whole file with the preview's gain; the document gets the space's profile",
    /my !== seq/.test(src) && /I\.transform\(I\.spaceOf\(space\), I\.spaceOf\("srgb"\)\)/.test(src) && /optsFor\(s\.o, 0, s\.gain\)/.test(src) && /E\.icc\.setProfile\(E\.icc\.spaceOf\(space\)\)/.test(src));
  fs.rmSync(process.env.BITGEN_RAW_TMP, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); process.exit(1); });
