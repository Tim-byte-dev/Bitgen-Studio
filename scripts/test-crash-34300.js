// bitGen Studio 3.43.0 - crash recovery (EDITOR-GAP Round 3 item 4): lib/durableFile.js (a save cut off halfway leaves
// the last good copy), lib/timelines.js on it, the project file's writers on it, and the page's autosave wiring
// (static/autosave.js, static/index.html). The browser side - a crash after / before the autosave, a cut-off file - is
// scripts/test-crash-34300-ui.js.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const DF = require(path.join(ROOT, "lib", "durableFile.js"));
const TL = require(path.join(ROOT, "lib", "timelines.js"));
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, cond, got) => {
  if (cond) { pass++; console.log("PASS: " + n); }
  else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); }
};
const T = fs.mkdtempSync(path.join(os.tmpdir(), "crash34300_"));

/* ---------------- durable files */
{
  const f = path.join(T, "a.json");
  DF.writeJson(f, { v: 1 });
  check("a first save: the file, no .tmp left", DF.readJson(f).v === 1 && !fs.existsSync(f + ".tmp"));
  DF.writeJson(f, { v: 2 });
  check("the next save keeps the last good copy as .bak", DF.readJson(f).v === 2 && JSON.parse(fs.readFileSync(f + ".bak", "utf8")).v === 1);
  fs.writeFileSync(f, '{"v": 3, "clips": [1, 2');              // the app died halfway through writing
  const i = DF.readJsonInfo(f);
  check("a cut-off file reads as its .bak (not as nothing)", i.data && i.data.v === 1 && i.from === "bak", i);
  DF.writeJson(f, { v: 4 });
  check("saving over a cut-off file does not copy it onto the good .bak", DF.readJson(f).v === 4 && JSON.parse(fs.readFileSync(f + ".bak", "utf8")).v === 1);
  fs.writeFileSync(f + ".tmp", "half");                        // a save that died before its rename
  check("a .tmp left by a dead save is ignored (the file is read), and the next save replaces it", DF.readJson(f).v === 4 && (DF.writeJson(f, { v: 5 }), DF.readJson(f).v === 5) && !fs.existsSync(f + ".tmp"));
  fs.unlinkSync(f);
  check("the file gone (died between the two renames): its .bak", DF.readJson(f) && DF.readJson(f).v === 4);
  check("nothing readable at all = null", DF.readJson(path.join(T, "none.json")) === null);
}
/* ---------------- timelines on it */
{
  const P = path.join(T, "proj");
  fs.mkdirSync(P, { recursive: true });
  TL.write(P, "main", { video: [{ name: "a.mp4" }] });
  TL.write(P, "main", { video: [{ name: "a.mp4" }, { name: "b.mp4" }] });
  const file = path.join(P, TL.DIR, "main.json");
  fs.writeFileSync(file, '{"video": [{"name": "a.m');
  const t = TL.read(P, "main");
  check("a cut-off timeline file reads as the last good one (it used to read as an empty timeline)", t && t.video.length === 1 && t.video[0].name === "a.mp4", t);
  TL.write(P, "main", { video: [{ name: "c.mp4" }] });
  const d = TL.attach(P, { timeline: "main" });
  check("attach gives the timeline and when its file was written (tl_at - the page compares it after a crash)", d.tl.video[0].name === "c.mp4" && d.tl_at > Date.now() - 60000 && d.tl_at <= Date.now() + 1000, { tl_at: d.tl_at });
  check("no timeline file = time 0", TL.savedAt(P, "nope") === 0);
}
/* ---------------- the wiring */
{
  const RT = read("routes", "index.js"), IX = read("static", "index.html"), AS = read("static", "autosave.js");
  check("every writer of the project's .prj saves it crash-safe (none writes it directly)",
    !/fs\.writeFileSync\(core\.prjPath/.test(RT + read("routes", "bgfiles.js") + read("lib", "projects.js") + read("lib", "scenes.js") + read("lib", "chapterRefs.js"))
    && (RT.match(/durableFile\.writeJson\(core\.prjPath/g) || []).length === 2, (RT.match(/durableFile\.writeJson\(core\.prjPath/g) || []).length);
  check("the project is read crash-safe (a cut-off .prj = its .bak)", /data = durableFile\.readJson\(core\.prjPath\(core\.getProject\(\)\)\)/.test(RT));
  check("index.html loads autosave.js; tlSave hands every edit to it; a reset cancels it", /<script src="\/static\/autosave\.js"><\/script>/.test(IX)
    && /function tlSave\(\) \{ store\.set\("tl", JSON\.stringify\(tl\)\); if \(window\.H3Autosave\) H3Autosave\.edited\(\);(?: if \(window\.TlRender && TlRender\.touch\) TlRender\.touch\(\);)? \}/.test(IX) && /tlSave\(\); if \(window\.H3Autosave\) H3Autosave\.cancel\(\);/.test(IX));
  check("at start the browser's newer copy is kept (applyProjectState) and saved at once (the boot)", /const keepLocal = !!\(d\.tl && window\.H3Autosave && H3Autosave\.preferLocal\(d\)\);/.test(IX) && /tl = keepLocal \? tl : d\.tl;/.test(IX) && /H3Autosave\.flush\(\);/.test(IX));
  check("autosave: the timeline 1.5 s after the last edit (8 s at most), the project every 30 s, nothing before the boot's project is in",
    /DEBOUNCE = 1500, MAXWAIT = 8000, PROJECT_EVERY = 30000/.test(AS) && /activate: false/.test(AS) && /if \(!ready\(\)\) return;/.test(AS) && /window\.H3_PROJECT_READY/.test(AS));
  check("server.js untouched", !/durableFile|autosave/.test(read("misc", "server.js")));
}
fs.rmSync(T, { recursive: true, force: true });
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
