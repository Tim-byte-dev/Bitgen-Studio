// 3.189.0 🧽 AI plate: lib/plateFill.clean, lib/plateAddon (find / status / install / remove with stand-ins), the
// add-on + the catalog entry, 🩹 Remove's Way "ltx" (ext/timelinedock/tlvfill.js pure half) and its dispatch in
// lib/sceneTools.fill -> scripts/plate_fill.py. Pure - no server.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };

(async () => {
  const X = require("../lib/plateFill");
  let c = X.clean({});
  t(c.prompt === X.PROMPT && c.short === 544 && c.seed === -1 && c.strength === 0.7, "defaults " + JSON.stringify(c));
  c = X.clean({ prompt: "  a wall\n with ivy ", short: 704, seed: 12.7, strength: 5 });
  t(c.prompt === "a wall with ivy" && c.short === 704 && c.seed === 12 && c.strength === 1, "made safe " + JSON.stringify(c));
  t(X.clean({ short: 900 }).short === 544 && X.clean({ seed: -5 }).seed === -1 && X.clean({ prompt: "x".repeat(900) }).prompt.length === 600, "limits");

  // the catalog + the add-on list
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, "lib", "modelCatalog.json"), "utf8")).models;
  const m = cat.find((x) => x.id === X.CATALOG_ID);
  t(m && m.file === X.LORA && m.dest === "comfy/loras" && /Lightricks\/LTX-2\.3-22b-IC-LoRA-In-Outpainting/.test(m.repo) && m.size > 1e9, "catalog entry");
  const A = require("../lib/addons");
  const a = (A.LIST || []).find((x) => x.id === "plate");
  t(a && /AI plate/.test(a.label) && typeof a.install === "function" && typeof a.remove === "function", "the add-on is listed");

  // the add-on with stand-ins
  const P = require("../lib/plateAddon");
  const scan = (names) => ({ categories: { loras: { files: names.map((n) => ({ name: n, root: "/c/loras", size: 1 })) } } });
  t(P.find(scan(["other.safetensors"])) === null, "not there");
  t(P.find(scan(["ltx/" + X.LORA])).name === "ltx/" + X.LORA, "its own name in a subfolder");
  t(P.find(scan(["LTX23_InOutpaint_v2.safetensors"])).name === "LTX23_InOutpaint_v2.safetensors", "a renamed copy");
  t(P.status(scan([X.LORA])).installed && !P.status(scan([])).installed, "status");
  const logs = [];
  const log = (s) => logs.push(s);
  let r = await P.install(log, { place: { models: "" } });
  t(!r.ok && /ComfyUI's folder/.test(r.error), "no ComfyUI folder");
  let asked = null;
  r = await P.install(log, { place: { models: "/c/models" }, find: () => null, python: "py",
    download: async (mm, o) => { asked = { mm, o }; o.onProgress({ got: 5, total: 10 }); return { ok: true }; } });
  t(r.ok && asked && asked.mm.id === X.CATALOG_ID && asked.o.paths.comfyModels === "/c/models", "downloads the catalog entry into ComfyUI's models");
  t(logs.some((l) => /50 %/.test(l)) && logs.some((l) => /restart ComfyUI/.test(l)), "progress + the restart hint");
  r = await P.install(log, { place: { models: "/c/models" }, find: () => null, python: "py", download: async () => ({ ok: false, error: "HTTP 403" }) });
  t(!r.ok && /gated/.test(r.error) && /accept its licence/.test(r.error), "a gated refusal explained");
  r = await P.install(log, { place: { models: "/c/models" }, find: () => ({ name: X.LORA }), download: async () => { throw new Error("no"); } });
  t(r.ok, "already there - no download");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "t3189-")), f = path.join(tmp, X.LORA);
  fs.writeFileSync(f, "x");
  r = await P.remove(log, { find: () => ({ abs: f, name: X.LORA }) });
  t(r.ok && !fs.existsSync(f), "remove deletes the file");
  fs.rmSync(tmp, { recursive: true, force: true });

  // 🩹 Remove's Way
  const V = require("../ext/timelinedock/tlvfill.js");
  const f1 = V.clean({ method: "ltx", short: 768, seed: 3, prompt: "brick wall" });
  t(f1.method === "ltx" && f1.short === 768 && f1.seed === 3, "the Way kept");
  t(JSON.stringify(V.ltxOf(f1)) === JSON.stringify({ prompt: "brick wall", short: 768, seed: 3 }), "the request's ltx part");
  t(V.ltxOf(V.clean({ method: "auto" })) === null && V.clean({ method: "nope" }).method === "auto", "other Ways untouched");
  const src = fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "tlvfill.js"), "utf8");
  t(/<option value="ltx"[^>]*>🧽 AI plate/.test(src) && /ltx: ltxOf\(f\)/.test(src) && /id="tlpVfPrompt"/.test(src) && /id="tlpVfShort"/.test(src), "the panel's row");

  const st = fs.readFileSync(path.join(ROOT, "lib", "sceneTools.js"), "utf8");
  t(/\["spatial", "ltx"\]\.includes\(o\.method\)/.test(st) && /scripts\("plate_fill\.py"\)/.test(st) && /require\("\.\/plateFill"\)\.clean\(o\.ltx\)/.test(st), "sceneTools dispatches the Way");
  t(!/plate/i.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")), "nothing in server.js");
  t(fs.existsSync(path.join(ROOT, "scripts", "plate_fill.py")) && fs.existsSync(path.join(ROOT, "scripts", "plate_graph.py")), "the scripts ship");

  console.log(`test-3189: ${ok} ok, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
