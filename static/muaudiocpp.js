/* bitGen Studio — static/muaudiocpp.js (3.357.0): Settings ▸ Audio ▸ Music styles for a model that runs on audio.cpp, not ComfyUI
   (🎵 ACE Music V1 Flash - lib/musicArch.json engine "audiocpp"). Tim: "can you add this as one of our music models please".
   H3MuAudiocpp.paint(arch, style): the ComfyUI-only rows (workflow, VAE, text encoders, steps / cfg / sampler / scheduler, ▶ Start
   ComfyUI) hide; the Model override becomes a pick of the arch's GGUF files (its `models`), and the add-on's state is shown.
   Any other arch puts every row back. */
(function (root) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const rowOf = (el) => el && (el.closest("div[style*='margin-top']") || el.parentElement);
  // each id -> what hides: "self" (the element), "cell" (its grid cell - steps / cfg share a row with Duration), "row" (its block)
  const COMFY_ONLY = { s_muwf: "row", s_muvaecombo: "row", s_mute: "self", s_musteps: "cell", s_mucfg: "cell", s_musampler: "grid", s_mucmbar: "self", s_mucmstatus: "self" };
  function rows() { return Object.keys(COMFY_ONLY).map((id) => { const e = $(id), how = COMFY_ONLY[id]; if (!e) return null; return how === "self" ? e : how === "cell" ? e.parentElement : how === "grid" ? e.closest(".grid3") : rowOf(e); }).filter(Boolean); }
  function paint(arch, s) {
    const on = !!(arch && arch.engine === "audiocpp");
    for (const r of rows()) r.classList.toggle("hidden", on);
    let pick = $("s_muggufpick");
    const combo = $("s_mumodelcombo"), lab = $("s_mumodellabel"), inp = $("s_mumodel");
    if (!combo || !inp) return on;
    if (!on) { if (pick) { pick.remove(); if (/\.gguf$/i.test(inp.value)) inp.value = ""; } combo.classList.remove("hidden"); if (lab && lab.dataset.was) { lab.innerHTML = lab.dataset.was; delete lab.dataset.was; } return false; }
    combo.classList.add("hidden");
    if (lab && !lab.dataset.was) { lab.dataset.was = lab.innerHTML; lab.innerHTML = 'Model <span class="dimflag">the GGUF audio.cpp loads - Settings ▸ Add-ons ▸ 🎵 ACE Music V1 Flash downloads the ones you tick</span>'; }
    if (!pick) { pick = document.createElement("select"); pick.id = "s_muggufpick"; pick.title = "Which ACE Music V1 Flash GGUF this style renders with"; combo.after(pick);
      pick.addEventListener("change", () => { inp.value = pick.value; inp.dispatchEvent(new Event("input", { bubbles: true })); try { root.musicDirty = true; } catch { /* */ } }); }
    const list = arch.models || [arch.model_hint].filter(Boolean), v = String((s || {}).model || inp.value || arch.model_hint || "");
    pick.innerHTML = list.map((f) => `<option value="${f}"${f === v ? " selected" : ""}>${f}</option>`).join("");
    if (!list.includes(v) && list.length) pick.value = list[0];
    inp.value = pick.value;
    fetch("/api/addons").then((r) => r.json()).then((j) => {
      const a = (j && j.addons) || []; const me = a.find((x) => x.id === "acemusic");
      const st = $("s_munote"); if (!st || !me || $("s_muarch").value !== arch.id) return;
      st.textContent = (arch.note || "") + " — add-on: " + (me.installed ? "ready" : "not installed yet (Settings ▸ Add-ons ▸ 🎵 ACE Music V1 Flash)");
    }).catch(() => {});
    return true;
  }
  /** 3.366.0: which engine renders a music style - its ARCH's (lib/musicArch.json), as the server decides (lib/styles.js: "the
   *  catalogue's engine field is the truth"); a saved music style always says engine "comfy". Tim pressed Generate on ACE Music V1
   *  Flash and got "Model will be refused by ComfyUI ... wanted: a diffusion_models (unet_name)" - the page started ComfyUI and
   *  checked the GGUF against its lists. arch = the style's arch from /api/musicarchs (one with another id is ignored). Pure. */
  function engineOf(style, arch) {
    const s = style || {};
    if (arch && arch.id && arch.id === s.arch && arch.engine) return String(arch.engine);
    return String(s.engine || "comfy");
  }
  root.H3MuAudiocpp = { paint, engineOf, COMFY_ONLY };
})(window);
