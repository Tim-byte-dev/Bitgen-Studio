// bitGen Studio — lib/comfyGate.js (3.507.0): A QUEUE JOB THAT NEEDS ComfyUI STARTS IT.
// Tim (22 Dec): "the bake button (bake checkpoint) is not doing anything - the lora was created successfully" - ⧉ Bake is done by ComfyUI,
// which was not running: the job stopped at once with "start it first". Now the queue starts ComfyUI and waits for its API first.
//   gate(job, deps) -> {wait, note} while it starts | {error} it cannot be had | null = go           (lib/core.js pump; lora_merge jobs)
"use strict";
const MODES = new Set(["lora_merge"]), MAX = 5 * 60000;
async function step(R, C) {
  try {
    const s = await C.status();
    if (s.reachable) { R.up = true; return; }
    if (s.managed) { R.seen = true; return; }                       // its process is there, the API not yet
    if (R.asked) { if (R.seen || Date.now() - R.asked > 15000) R.error = "ComfyUI was started but went away again - Settings ▸ ComfyUI shows why"; return; }
    R.asked = Date.now();
    const r = await C.ensure({ force: true });
    if (r && r.error) R.error = "ComfyUI could not be started: " + r.error;
  } catch (e) { R.error = "ComfyUI could not be started: " + ((e && e.message) || e); }
}
function gate(job, deps) {
  if (!job || !MODES.has(String((job.params || {}).mode || ""))) return null;
  const ft = (job.params || {}).ft || {}; if (ft.compressed && ft.direct) return null;        // 3.510.0: merged without the server (scripts/bake_model.py)
  const C = (deps && deps.comfy) || require("./comfy"), max = (deps && deps.max) || MAX;
  const R = job._comfy || (job._comfy = { at: Date.now(), up: false, error: "", busy: false });
  if (R.up) return null;
  if (R.error) return { error: R.error };
  if (Date.now() - R.at > max) return { error: `ComfyUI did not answer in ${Math.round(max / 60000)} min - Settings ▸ ComfyUI shows its log` };
  if (!R.busy) { R.busy = true; step(R, C).then(() => { R.busy = false; }); }
  return { wait: (deps && deps.every) || 1000, note: "starting ComfyUI first - it does this job…" };
}
module.exports = { gate, MODES };
