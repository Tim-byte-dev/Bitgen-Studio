// bitGen Studio — lib/ltx360Addon.js (3.188.1): Settings ▸ Add-ons ▸ 🌐 360 video LoRA (LTX 2.3).
//
// Tim: "can we add lora to addons? and automate it's dl and rename in the right folder". The 360 LoRA 🌐 360 video
// (lib/ltx360.js) needs, from Civitai (civitai.com/models/2327337, "360 degree panoramic shot (LTX 2.3)" by Ragamuffin20):
// ⤓ Install asks Civitai for the model's newest version (GET /api/v1/models/2327337 - lib/civitai.api), downloads it
// through lib/civitai.download (the Civitai key in Settings ▸ General ▸ Civitai when Civitai asks for one) straight into
// ComfyUI's loras folder (the folder you set for LoRAs, else ComfyUI's own) under the name the 360 switch looks for:
// LTX2.3_360vr.safetensors (download {as}) - nothing to move or rename by hand. Its log follows the download.
// 🗑 Remove deletes it (and the card files lib/civitai writes beside it). The page states no licence - said here too.
//   status() -> {installed, note}   install(log, deps) -> {ok, error}   remove(log) -> {ok}   find() -> {abs, name} | null
"use strict";
const fs = require("fs");
const path = require("path");
const X = require("./ltx360");

const MODEL_ID = 2327337;

/** the LoRA in ComfyUI's loras folders: its own name first, else one named like it (the worker's rule) */
function find(scan) {
  let sc = scan;
  if (!sc) { try { sc = require("./modelCards").comfyScan(); } catch { sc = { categories: {} }; } }
  const files = (((sc.categories || {}).loras || {}).files || []).filter((f) => f && !f.dir);
  const base = (f) => String(f.name || "").replace(/\\/g, "/").split("/").pop();
  const own = files.find((f) => base(f).toLowerCase() === X.LORA.toLowerCase());
  const rx = new RegExp(X.LORA_RE, "i");
  const hit = own || files.find((f) => rx.test(base(f)) && /ltx/i.test(String(f.name)));
  return hit ? { abs: path.join(hit.root || "", hit.name), name: hit.name, size: hit.size || 0 } : null;
}

function status() {
  const f = find();
  return { installed: !!f, note: f ? `ready: ${f.name} in ComfyUI's loras - the prompt docker's 🌐 360 switch uses it. ${X.LICENCE}` : "not installed" };
}

/** the newest version of the model (Civitai's API) -> {id, name} | {error} */
async function newestVersion(civ) {
  let m = null;
  try { m = await civ.api("/models/" + MODEL_ID); } catch (e) { return { error: "Civitai did not answer (" + (e.message || e) + ")" }; }
  const v = ((m && m.modelVersions) || [])[0];
  return v && v.id ? { id: v.id, name: v.name || String(v.id) } : { error: "Civitai has no version of the 360 LoRA (model " + MODEL_ID + ")" };
}

async function install(log, deps) {
  const d = deps || {};
  const civ = d.civitai || require("./civitai");
  const have = (d.find || find)();
  if (have && !d.again) { log(`[ok] already there: ${have.name}`, false); return { ok: true }; }
  log(`[..] asking Civitai for "360 degree panoramic shot (LTX 2.3)" (civitai.com/models/${MODEL_ID})`, false);
  const v = await newestVersion(civ);
  if (v.error) return { ok: false, error: v.error };
  log(`[..] version ${v.name} - downloading into ComfyUI's loras as ${X.LORA} (643 MB)`, false);
  const r = civ.download({ version_id: v.id, as: X.LORA, title: "360 degree panoramic shot (LTX 2.3)" });
  if (!r || r.error || !r.download) return { ok: false, error: (r && r.error) || "the download did not start" };
  const id = r.download.id, wait = d.wait || ((ms) => new Promise((ok) => setTimeout(ok, ms)));
  let last = -1;
  for (let i = 0; i < (d.maxPolls || 20000); i++) {
    const cur = (civ.downloads() || []).find((x) => x.id === id) || r.download;
    if (cur.status === "done") {
      log(`[ok] ${cur.file || X.LORA} in ${cur.dest ? path.dirname(cur.dest) : "ComfyUI's loras"}${cur.note ? " - " + cur.note : ""}`, false);
      if (cur.file && cur.file !== X.LORA) log(`[warn] a different file named ${X.LORA} was already there - this one is ${cur.file} (the 360 switch finds it by its name too)`, true);
      log("[ok] the prompt docker's 🌐 360 switch (LTX 2.3 style) uses it now. " + X.LICENCE, false);
      return { ok: true };
    }
    if (cur.status === "failed") return { ok: false, error: cur.error || "the download failed" };
    const pc = cur.total ? Math.floor((cur.got / cur.total) * 10) * 10 : -1;
    if (pc > last) { last = pc; if (pc >= 0) log(`… ${pc} %`, false); }
    await wait(1000);
  }
  return { ok: false, error: "the download is still running - see Settings ▸ Models ▸ Civitai downloads" };
}

async function remove(log) {
  const f = find();
  if (!f) { log("[ok] not there - nothing to remove", false); return { ok: true }; }
  const stem = f.abs.replace(/\.[^.]+$/, "");
  for (const p of [f.abs, stem + ".bitgen.json", ...[".png", ".jpg", ".jpeg", ".webp", ".mp4"].map((e) => stem + ".preview" + e)]) {
    try { if (fs.existsSync(p)) { fs.unlinkSync(p); log(`[ok] deleted ${p}`, false); } } catch (e) { return { ok: false, error: `could not delete ${p}: ${e.message}` }; }
  }
  return { ok: true };
}

module.exports = { MODEL_ID, find, status, newestVersion, install, remove };
