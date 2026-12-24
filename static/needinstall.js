/* bitGen Studio — static/needinstall.js (2.740.0): A PART THAT IS NOT INSTALLED YET - asked, then installed, in place
 * (window.H3NeedInstall).
 *
 * Tim (verbatim): "Create stopped at the split: demucs is not installed — press Install in the Stems dock , if a model
 * needs to be installed show the download/cancel msgbox and download the model instead of asking user to find install"
 *
 *   ensure(which, why) -> Promise<true = installed (now), false = not>   which = demucs | whisper (POST /api/audio/install
 *                 knows them) | h3sheet (2.870.0 - a Settings ▸ Add-ons add-on: /api/addons/h3sheet/install + /api/addons/job)
 *                 | matte (3.420.0 - the AI cut-out: its own install / status addresses)
 *                 | h3long (2.872.0 - the same way) | longcat (2.918.0) | crossview (3.409.0 - 🎥 New angle) | sing_seedvc / sing_soulx / sing_rvc (2.965.0 - one item of
 *                 the singvoice add-on: {items: [..]} sent with the install);
 *                 why = what it is needed for, said in the box. Installed already (GET its status) = true at
 *                 once - the box is never shown for nothing.
 *   THE MESSAGE BOX  the same as the models-not-found one (static/modelsfound.js): what is missing, what it does, its
 *                 size, where it goes. ⬇ Download queues the install (the job the Stems / Speech dockers' Install buttons
 *                 run) and shows its progress bar and last log line until it is done - then the caller goes on by itself.
 *                 Cancel (or Esc, or Enter - it has the focus: a 2 GB download is never one stray key away) = false; an
 *                 install already running keeps going in the Queue.
 *   status(which) -> Promise<bool>   is it installed
 *   3.5.0 (Tim: "can u add https://hanshengchen.com/blog/pi-h3/ , when asking the user to download, let user choose which model
 *   to dl"): a part with choose: true lists its add-on's items (GET /api/addons) as ticks in the box - the ones it must have
 *   ticked and locked, the ones already here marked ✓, the rest as the add-on suggests (or opts.pick) - and ⬇ Download sends
 *   the ticked ones. ensure(which, why, opts) - opts = {pick: [item ids ticked first], ready: fn(status json) -> bool (is
 *   what THIS render needs there - else the box opens though the add-on counts as installed)}. pickedOf(items, pick) (pure). */
(function (root) {
  "use strict";
  var doc = root.document;
  var PARTS = {
    demucs: { name: "Song separation (demucs)", desc: "Splits a song into its layers - vocals, drums, bass and the rest.",
      hint: "about 2.5 GB: PyTorch and Meta's demucs, installed once into venvs/demucs; its model (about 80 MB) comes with the first split",
      status: "/api/stems" },
    whisper: { name: "Speech to text (Whisper)", desc: "Hears the words that are sung or spoken.",
      hint: "about 2 GB: PyTorch and faster-whisper, installed once into venvs/whisper; its model comes with the first use",
      status: "/api/asr" },
    // 2.870.0: an add-on (Settings ▸ Add-ons) - installed by /api/addons/<addon>/install, followed on /api/addons/job
    h3sheet: { name: "H3 Character Sheet Designer", desc: "Makes the character sheet: the designer's node pack in ComfyUI and the MiniMax H3 Image model that draws it.",
      hint: "about 28 GB: the node pack (under 1 MB) and MiniMax H3 Image (transformer + VAE) into ComfyUI's models, plus the MiniMax H3 text encoder if the video has not brought it yet; ComfyUI 0.45 or newer, restarted once afterwards",
      status: "/api/charsheet/h3", addon: "h3sheet" },
    // 2.872.0: H3 Long Video (Settings ▸ Add-ons ▸ H3 Long Video)
    h3long: { name: "H3 Long Video", desc: "Chains MiniMax H3 shots into one long video - each shot starts from the last frame of the one before.",
      hint: "about 21 GB: the H3-LongVideos node pack (from its own page), PlagueKind's and NVIDIA's VFX node packs, and MATLOWAI's fused turbo MiniMax H3 model, plus the MiniMax H3 text encoder and VAEs if you do not have them; ComfyUI restarted once afterwards",
      status: "/api/h3long", addon: "h3long" },
    // 2.890.0: PAN 2 (Settings ▸ Add-ons ▸ PAN 2)
    pan2: { name: "PAN 2", desc: "MBZUAI's world model: your words (or a first picture + words) become a video of up to 20 seconds.",
      hint: "about 38 GB: the int8 PAN 2 model, its Qwen3.5 9B text encoder and the Wan 2.2 VAE into ComfyUI's models; ComfyUI 0.46.0 or newer, restarted once afterwards",
      status: "/api/pan2", addon: "pan2" },
    // 2.918.0: LongCat Avatar 1.6 (Settings ▸ Add-ons ▸ LongCat Avatar 1.6)
    longcat: { name: "LongCat Avatar 1.6", desc: "Makes a person talk or sing to a sound: Meituan's LongCat-Video-Avatar in ComfyUI.",
      hint: "about 28 GB: the LongCat Avatar node pack, the int8 model (16 GB), its two LoRAs, Whisper large-v3 and Wan 2.1's text encoder + VAE (skipped when you have them) into ComfyUI; ComfyUI restarted once afterwards",
      status: "/api/longcat", addon: "longcat" },
    // 2.932.0: the Garment designer (Settings ▸ Add-ons ▸ Garment designer)
    // 3.478.0: 🎼 12 stems (Settings ▸ Add-ons ▸ 🎼 12 stems - DeFormer); choose = its two models as ticks
    deformer: { name: "12 stems (DeFormer)", desc: "Splits a song into up to 12 instrument layers - drums, bass, vocals, piano, guitars, wind, keys, strings and more. Non-commercial use only (CC BY-NC 4.0).",
      hint: "about 3 GB: PyTorch in its own Python and DeFormer-M (610 MB; -S is 184 MB). The weights are gated: accept their terms on huggingface.co/facebook/DeFormer and put your token in Settings ▸ Paths ▸ Hugging Face first",
      status: "/api/deformer", addon: "deformer", choose: true },
    // 3.531.0: 🧍 Humanoit (Settings ▸ Add-ons ▸ 🧍 Humanoit); choose = the character data are a tick of their own (Epic's terms)
    humanoit: { name: "Humanoit (3D character editor)", desc: "Makes 3D people - body, face, hair, sewn clothes - for the Sketcher. Its code is MIT; its character data hold MetaHuman data of Epic Games.",
      hint: "about 350 MB, needs Node.js 22.12 or newer. Read Epic's terms first (unrealengine.com/eula/unrealengine) and tick the character data only if you accept them - the editor cannot make a character without them",
      status: "/api/humanoit", addon: "humanoit", choose: true },
    // 2.965.0: 🎤 Sing in my voice - one engine of the add-on at a time (its item)
    sing_seedvc: { name: "Seed-VC (singing voice conversion)", desc: "Sings the vocal again in your voice from a 10-30 second clip of it - the notes and feeling stay the song's.",
      hint: "about 7.5 GB: its code (GPL-3.0, from its own repository), PyTorch and its packages in their own Python, and its singing model (~1.5 GB, on the first use)",
      status: "/api/sing/status?engine=seedvc", addon: "singvoice", items: ["seedvc"] },
    sing_soulx: { name: "SoulX-Singer SVC (singing voice conversion)", desc: "Sings the vocal again in your voice from a 10-30 second clip of it.",
      hint: "about 9.5 GB: its code (Apache-2.0), PyTorch and its packages in their own Python, its SVC model (2.8 GB), its pitch tracker and Whisper base",
      status: "/api/sing/status?engine=soulx", addon: "singvoice", items: ["soulx"] },
    sing_rvc: { name: "RVC through Applio (singing voice conversion)", desc: "Trains a model of your voice on about 10 minutes of it, then sings any vocal in that voice.",
      hint: "about 9 GB: Applio (MIT), PyTorch and its packages in their own Python, its pretrained voices, rmvpe and contentvec",
      status: "/api/sing/status?engine=rvc", addon: "singvoice", items: ["rvc"] },
    // 2.994.0: ⛰ Panorama depth (Settings ▸ Add-ons ▸ ⛰ Panorama depth (PaGeR)) - the weights are NON-COMMERCIAL
    pager: { name: "⛰ Panorama depth (PaGeR) - non-commercial use only", desc: "Finds the shape of a 360° panorama - how far away everything is, the ground, the sky - for a walk-in depth view and a stereo 360 for VR. Its model weights are CC BY-NC 4.0: for NON-COMMERCIAL use only (personal, research, education) - not for paid or commercial work.",
      hint: "about 11 GB, once: the PaGeR code (Apache-2.0), PyTorch and its packages in their own Python, its weights (~5 GB, CC BY-NC 4.0) and CLIP ViT-B-32; an NVIDIA card with 12 GB or more",
      status: "/api/panodepth", addon: "pager" },
    // 3.5.0: π pi-H3 (Settings ▸ Add-ons ▸ π pi-H3) - the user ticks which adapters to download
    pih3: { name: "pi-H3 (MiniMax H3 in 2 or 4 steps)", desc: "MiniMax H3 distilled to 2 or 4 steps - text, a first frame, a last frame or both into video with sound, the frames made without a VAE decode.",
      hint: "tick what to download below - the ComfyUI-piFlow nodes, the adapter(s) you want (2.2 GB int8 / 3.8 GB bf16 each) and MiniMax H3's FL2VA model, text encoder and VAEs when you do not have them yet (~46 GB); ComfyUI 0.45 or newer, restarted once afterwards",
      status: "/api/pih3", addon: "pih3", choose: true },
    // 3.380.0: 🖼 Ideogram 4.6 (Settings ▸ Add-ons) - the int8 or bf16 model, its text encoder, Magic Prompt LoRA, the FLUX.2 VAE
    ideogram46: { name: "🖼 Ideogram 4.6", desc: "Draws pictures with words spelled right - signs, logos, posters - and edits pictures, keeping what you did not ask to change.",
      hint: "tick what to download below - about 18 GB with the int8 model (a 24 GB card); the Hugging Face repo is gated: accept its terms with the account of your token (Settings ▸ Paths ▸ Hugging Face). Ideogram 4.6 Non-Commercial licence: non-commercial use, and commercial use under US$1M yearly revenue. ComfyUI 0.48.0 or newer",
      status: "/api/ideogram", addon: "ideogram46", choose: true },
    garment: { name: "Garment designer (GarmentCode)", desc: "Makes sewing patterns - tops, hoodies, dresses, skirts, trousers - to the mannequin's or your own measurements.",
      hint: "about 150 MB: GarmentCode's pattern programs (MIT) and numpy, scipy and matplotlib in their own Python - no graphics card needed",
      status: "/api/garment", addon: "garment" },
    // 3.409.0: 🎥 New angle (Settings ▸ Add-ons ▸ 🎥 New angle) - the turbo LoRA can be left out (Quality Full)
    crossview: { name: "🎥 New angle (H3 CrossView-Warp)", desc: "Re-shoots a clip from another camera position: MoGe-2 measures its depth, the CrossView Warp node reprojects it, Cseti's CrossView-Warp LoRA for MiniMax H3 paints the new view.",
      hint: "about 3.4 GB: the CrossView Warp node pack (under 1 MB), the CrossView-Warp LoRA (596 MB), MoGe-2 (662 MB) and the DMD 8-step turbo LoRA (2.1 GB, for Quality Fast) into ComfyUI's models - plus MiniMax H3 Ref2VA if you do not have it; ComfyUI restarted once afterwards",
      status: "/api/crossview/status", addon: "crossview", choose: true },
    // 3.420.0: 🖼 the AI matte (rembg + BiRefNet in venvs/matte - lib/matte.js) - the designer's website photos take the background away
    // with it (static/photoprep.js); also Select ▸ Subject's and the path layers' matte. Installed by POST <install>, followed on <status>
    matte: { name: "AI cut-out (rembg + BiRefNet)", desc: "Finds the product in a photo and takes the background away - soft edges, hair and glass kept.",
      hint: "about 1 GB: rembg and onnxruntime (the GPU one with an NVIDIA card) into venvs/matte, and the BiRefNet model (about 900 MB) into models/rembg",
      status: "/api/photoprep/status", install: "/api/photoprep/install" },
    // 3.433.0: 🧠 the meaning model (lib/embedder.js) - a specialist's memory and library searched by meaning too
    meaning: { name: "🧠 Meaning model (nomic-embed-text v1.5)", desc: "Lets the specialists find things by what they mean, not only by the words - \"that soggy pup\" finds \"the black dog in the rain\".",
      hint: "about 146 MB, once: nomic-embed-text v1.5 (Q8_0 GGUF, Apache-2.0) into your LLM folder's embed folder; it runs on llama.cpp on the CPU, so it never takes graphics memory",
      status: "/api/memory/meaning/status", install: "/api/memory/meaning/install" },
    // 3.410.0: 🎥 New angle's ✨ Sharper is 16 GB mode's second pass (Settings ▸ Add-ons ▸ 16 GB mode - its files; its node packs
    // are in Settings ▸ ComfyUI ▸ 16 GB mode)
    vram16: { name: "16 GB mode's second pass (✨ Sharper)", desc: "A latent upscale and two refine steps with the DMD and 2K refiner LoRAs - what makes a MiniMax H3 take sharper.",
      hint: "about 4.3 GB: the Ref2VA Acc 8-step LoRA, the DMD Ref2VA 8-step LoRA, the Open-H3 2K refiner LoRA and the H3 latent upscaler into ComfyUI's models; the node packs (DENO, the H3 latent upscaler nodes) from Settings ▸ ComfyUI ▸ 16 GB mode",
      status: "/api/vram16", addon: "vram16" },
    // 3.37.0: 🎯 focus / 🙂 face retouch on a clip (Settings ▸ Add-ons ▸ 🎯 Focus & face retouch) - one part at a time
    look_depth: { name: "🎯 Focus - Depth Anything V2 Small", desc: "Finds how far everything in the picture is, so what you point at stays sharp and the rest is blurred by its distance - and so ✨ Relight's lights fall on the picture's real shape.",
      hint: "about 190 MB, once: onnxruntime, OpenCV and numpy in their own Python (~90 MB, shared with face retouch) and the depth model (99 MB, Apache-2.0); it runs on the CPU",
      status: "/api/clipfx/look/status?part=depth", addon: "look", items: ["depth"] },
    look_face: { name: "🙂 Face retouch - YuNet", desc: "Finds the faces in each frame, so only their skin is smoothed, brightened and warmed.",
      hint: "about 90 MB, once: onnxruntime, OpenCV and numpy in their own Python (shared with focus) and OpenCV's face detector (0.2 MB, MIT); it runs on the CPU",
      status: "/api/clipfx/look/status?part=face", addon: "look", items: ["face"] },
    // 3.57.0: 📷 camera RAW files in the image editor (Settings ▸ Add-ons ▸ 📷 RAW files)
    raw: { name: "📷 RAW files (rawpy with LibRaw)", desc: "Opens camera RAW files - CR3, NEF, ARW, DNG, RAF and the rest - in the image editor, with the white balance, exposure and highlights taken from the RAW data.",
      hint: "about 60 MB, once: rawpy (MIT) with LibRaw (LGPL-2.1 / CDDL-1.0) and numpy in their own Python; it runs on the CPU",
      status: "/api/imageedit/raw/status", addon: "raw" },
    // 3.35.0: ✨ media search's vision model (Settings ▸ Add-ons ▸ WeVisOne-VL) - pick the size, only that one downloads
    vision: { name: "Vision model (WeVisOne-VL)", desc: "Looks at your pictures and videos once and writes down what is in them, so 🔎 Search finds a shot by its content.",
      hint: "pick one below - from 2.2 GB (2B Q4_K_M + its projector) to 5.6 GB (4B Q8_0 + projector), into your vision models folder (Settings ▸ LLM); it runs on llama.cpp on the vision GPU",
      status: "/api/mediafind/vision", addon: "wevisone", choose: true },
    // 3.118.0: the local LLM (Settings ▸ Add-ons ▸ LLM) - ✨ palettes from words (Recolor Artwork) and anything else that asks it
    llm: { name: "LLM (the local language model)", desc: "Writes for you on this computer, offline - here: colour palettes from your words.",
      hint: "pick one below - from about 3 GB (Qwen3 4B) to 29 GB; it goes into the LLM folder (Settings ▸ LLM) and runs on llama.cpp",
      status: "/api/palette/llm", addon: "llm", choose: true },
    // 3.30.0: ready-made command-line tools (Settings ▸ Add-ons ▸ RIFE / C2PA Tool)
    // 3.33.0: 🗣 who speaks when (Settings ▸ Add-ons ▸ 🗣 Speaker detection)
    speakers: { name: "🗣 Speaker detection", desc: "Tells the voices apart, so each caption knows who says it.",
      hint: "about 2 GB, once: PyTorch and SpeechBrain in their own Python, and the voice fingerprint model (speechbrain/spkrec-ecapa-voxceleb, Apache-2.0, ~80 MB); it runs on the CPU too",
      status: "/api/captions/speakers/status", addon: "speakers" },
    // 3.32.0: 👄 lip sync engines (Settings ▸ Add-ons ▸ 👄 Lip sync) - only the one picked is downloaded
    lipsync_latentsync16: { name: "👄 LatentSync 1.6 (lip sync)", desc: "Moves the mouth in the picture to the dubbed words - the sharpest teeth and lips.",
      hint: "about 11 GB, once: LatentSync's code (Apache-2.0) and PyTorch in their own Python, and the 1.6 model; an NVIDIA card with 18 GB or more",
      status: "/api/lipsync/status?engine=latentsync16", addon: "lipsync", items: ["latentsync16"] },
    lipsync_latentsync15: { name: "👄 LatentSync 1.5 (lip sync)", desc: "Moves the mouth in the picture to the dubbed words.",
      hint: "about 11 GB, once (6 GB of it shared with 1.6): LatentSync's code and PyTorch in their own Python, and the 1.5 model; an NVIDIA card with 8 GB or more",
      status: "/api/lipsync/status?engine=latentsync15", addon: "lipsync", items: ["latentsync15"] },
    lipsync_musetalk: { name: "👄 MuseTalk 1.5 (lip sync)", desc: "Moves the mouth in the picture to the dubbed words - the fastest.",
      hint: "about 10 GB, once: MuseTalk's code (MIT), PyTorch and OpenMMLab in their own Python, and its models; OpenMMLab's mmcv may need building on some systems",
      status: "/api/lipsync/status?engine=musetalk", addon: "lipsync", items: ["musetalk"] },
    rife: { name: "RIFE (AI in-between frames)", desc: "Draws new frames between the ones a clip has, for smooth slow motion (Speed ▸ Frames ▸ AI).",
      hint: "one program and its model from github.com/nihui/rife-ncnn-vulkan (MIT) - about 32 MB on Windows; runs on any graphics card with Vulkan, else the CPU",
      status: "/api/bintools/rife", addon: "rife" },
    c2pa: { name: "C2PA Tool (Content Credentials)", desc: "Signs a C2PA record into the exported movie: made with bitGen Studio, when, and whether AI made any of it.",
      hint: "one program from github.com/contentauth/c2pa-rs (MIT or Apache-2.0) - about 11 MB; until you set your own certificate it signs with C2PA's test certificate (shown as untrusted)",
      status: "/api/bintools/c2pa", addon: "c2pa" },
  };
  var open = null;                                       // one box at a time: a second ask for the same part shares it
  /** 3.5.0: which items start ticked (pure): the needed ones; of the rest, opts.pick if given, else the add-on's defaults;
   *  an item already here is not downloaded again (unticked, shown ✓) */
  function pickedOf(items, pick) {
    return (items || []).filter(function (i) {
      if (i.present) return false;
      if (i.need) return true;
      return Array.isArray(pick) && pick.length ? pick.indexOf(i.id) >= 0 : !!i.dflt;
    }).map(function (i) { return i.id; });
  }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function log(t) { try { if (typeof root.logLine === "function") root.logLine("[install] " + t); } catch (e) { /* no console */ } }
  function css() {
    if (doc.getElementById("nicss")) return;
    var s = el("style"); s.id = "nicss";
    s.textContent = "dialog.nidlg{width:min(620px,94vw);max-height:86vh;padding:14px 16px;display:flex;flex-direction:column;gap:8px}"
      + "dialog.nidlg:not([open]){display:none}"
      + ".nidlg h2{margin:0;font-size:1rem}"
      + ".nidlg .niwhy{font-size:.8rem;margin:0}"
      + ".nidlg .nipart{padding:8px 10px;border:1px solid var(--line);border-radius:6px;display:flex;flex-direction:column;gap:3px}"
      + ".nidlg .niname{font-weight:600;font-size:.82rem}"
      + ".nidlg .nidoes,.nidlg .nisize{font-size:.74rem;opacity:.85}"
      + ".nidlg .nibar{height:6px;border-radius:3px;background:var(--line);overflow:hidden;display:none}"
      + ".nidlg .nibar i{display:block;height:100%;width:0;background:var(--tiger);transition:width .4s}"
      + ".nidlg .nibar.busy i{width:35%;animation:niSlide 1.4s ease-in-out infinite}"
      + "@keyframes niSlide{0%{margin-left:-35%}100%{margin-left:100%}}"
      + "@media (prefers-reduced-motion: reduce){.nidlg .nibar.busy i{animation:none;width:100%;opacity:.5}}"
      + ".nidlg .niline{font-family:var(--mono);font-size:.7rem;opacity:.8;min-height:1.2em;word-break:break-all}"
      + ".nidlg .nierr{font-size:.76rem;color:#e66}"
      + ".nidlg .rowbtns{display:flex;gap:6px;justify-content:flex-end}"
      + ".nidlg .nipick{display:flex;flex-direction:column;gap:3px;margin-top:4px;max-height:40vh;overflow:auto}"
      + ".nidlg .nipick label{display:flex;gap:6px;align-items:flex-start;font-size:.76rem;cursor:pointer}"
      + ".nidlg .nipick label.off{opacity:.65;cursor:default}"
      + ".nidlg .nipick .nisub{opacity:.75;font-size:.7rem}";
    doc.head.appendChild(s);
  }
  function status(which) {
    var P = PARTS[which];
    if (!P) return Promise.resolve(true);
    return root.fetch(P.status).then(function (r) { return r.json(); }).then(function (j) { return !!(j && j.installed); }).catch(function () { return true; });  // cannot tell = let the caller try
  }
  function lastLine(lines) {
    for (var i = lines.length - 1; i >= 0; i--) { var t = String(lines[i] || "").trim(); if (t) return t.length > 160 ? t.slice(0, 157) + "…" : t; }
    return "";
  }
  /** queue the install and follow its job; resolves {ok, error} */
  /** 2.870.0: an add-on part - its Settings ▸ Add-ons install, followed line by line; resolves {ok, error} */
  function installAddon(P, ui) {
    var items = ui && ui.items ? ui.items() : P.items;   // 3.5.0: the ticked ones (a choose part)
    return root.fetch("/api/addons/" + encodeURIComponent(P.addon) + "/install", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(items ? { items: items } : {}) })   // 2.965.0: one item of an add-on
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.error || !j.ok) throw new Error(j.error || "the install could not be started");
        log("installing " + P.addon + " (Settings ▸ Add-ons)");
        var from = 0, lines = [];
        return new Promise(function (resolve) {
          (function tick() {
            if (ui.gone()) { resolve({ ok: false, error: "closed" }); return; }
            root.fetch("/api/addons/job?from=" + from).then(function (r) { return r.json(); }).then(function (jj) {
              if (Array.isArray(jj.lines)) { lines = lines.concat(jj.lines).slice(-40); from = jj.next || from; }
              var t = lastLine(lines), m = /(\d+) %$/.exec(t);
              ui.progress(m ? +m[1] : null, t);
              var st = jj.job && jj.job.state;
              if (st === "done") { resolve({ ok: true }); return; }
              if (st && st !== "running") { resolve({ ok: false, error: (jj.job.error || "the install failed") }); return; }
              setTimeout(tick, 1500);
            }).catch(function () { setTimeout(tick, 2500); });
          })();
        });
      });
  }
  /* 3.27.1 (Tim: "when loading or installing anything show the busy animation"): the activity pill (static/busy.js) while
     the install runs - its percent as it comes; the box closed (the install goes on in the Queue) = the pill goes */
  function install(which, ui) {
    var B = root.H3Busy && root.H3Busy.begin ? root.H3Busy : null, nm = "Installing " + ((PARTS[which] || {}).name || which);
    var id = B ? B.begin(nm, { now: true }) : 0;
    var ui2 = Object.assign({}, ui, { progress: function (pct, text) { if (B) B.update(id, nm + (pct != null ? " " + Math.round(pct) + " %" : "")); return ui.progress(pct, text); } });
    return install0(which, ui2).then(function (r) { if (B) B.end(id, r && r.ok ? true : r && r.error === "closed" ? null : false); return r; },
      function (e) { if (B) B.end(id, false); throw e; });
  }
  /** 3.420.0: a part with its own install address - POST it, then follow its status ({installed, installing {state, error, log}}) */
  function installPoll(P, ui) {
    return root.fetch(P.install, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(function (r) { return r.json(); }).then(function () {
      return new Promise(function (resolve) {
        (function tick() {
          if (ui.gone()) { resolve({ ok: false, error: "closed" }); return; }
          root.fetch(P.status).then(function (r) { return r.json(); }).then(function (j) {
            var ins = j.installing || {}, lines = ins.log || [];
            if (j.installed) { resolve({ ok: true }); return; }
            if (ins.state === "error") { resolve({ ok: false, error: "the install failed - " + (ins.error || lastLine(lines)) }); return; }
            ui.progress(null, lastLine(lines) || "installing…");
            setTimeout(tick, 1500);
          }).catch(function () { setTimeout(tick, 2500); });
        })();
      });
    });
  }
  function install0(which, ui) {
    if (PARTS[which] && PARTS[which].addon) return installAddon(PARTS[which], ui);
    if (PARTS[which] && PARTS[which].install) return installPoll(PARTS[which], ui);
    return root.fetch("/api/audio/install", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ which: which }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.error || !j.id) throw new Error(j.error || "the install could not be queued");
        log("installing " + which + " - job " + j.id);
        var from = 0, lines = [];
        return new Promise(function (resolve) {
          (function tick() {
            if (ui.gone()) { resolve({ ok: false, error: "closed", job: j.id }); return; }
            root.fetch("/api/jobs/" + encodeURIComponent(j.id) + "?log_from=" + from).then(function (r) { return r.json(); }).then(function (jj) {
              if (Array.isArray(jj.log)) { lines = lines.concat(jj.log).slice(-40); from = jj.log_next || from; }
              var pct = jj.progress && typeof jj.progress.pct === "number" ? jj.progress.pct : null;
              ui.progress(pct, jj.status === "queued" ? "waiting in the Queue…" : lastLine(lines));
              if (jj.status === "done") { resolve({ ok: true }); return; }
              if (jj.status && jj.status !== "running" && jj.status !== "queued") { resolve({ ok: false, error: (jj.status === "cancelled" ? "cancelled" : "the install failed") + (lastLine(lines) ? " - " + lastLine(lines) : " - see the console") }); return; }
              setTimeout(tick, 1500);
            }).catch(function () { setTimeout(tick, 2500); });
          })();
        });
      });
  }
  /** 3.5.0: the add-on's items as ticks (a choose part) -> the box's list element + items() */
  function picker(P, opts) {
    var box = el("div", "nipick"); box.id = "niPick";
    var state = { list: [] };
    root.fetch("/api/addons").then(function (r) { return r.json(); }).then(function (j) {
      var a = ((j && j.addons) || []).find(function (x) { return x.id === P.addon; });
      var items = (a && a.items) || [];
      var on = pickedOf(items, opts && opts.pick);
      items.forEach(function (i) {
        var lb = el("label"), cb = el("input"), tx = el("span");
        cb.type = "checkbox"; cb.value = i.id; cb.dataset.item = i.id;
        cb.checked = on.indexOf(i.id) >= 0;
        if (i.need || i.present) { cb.disabled = true; lb.className = "off"; }
        tx.textContent = (i.present ? "✓ " : "") + i.label + (i.size ? " - " + i.size : "") + (i.present ? " (already here)" : i.need ? " (needed)" : "");
        var sub = el("div", "nisub"); sub.textContent = i.for || "";
        var col = el("span"); col.appendChild(tx); col.appendChild(sub);
        lb.appendChild(cb); lb.appendChild(col); box.appendChild(lb);
        state.list.push({ item: i, cb: cb });
      });
      if (!items.length) box.textContent = "(the add-on's list did not load - ⬇ Download installs its usual set)";
    }).catch(function () { box.textContent = "(the add-on's list did not load - ⬇ Download installs its usual set)"; });
    return { el: box, items: function () {
      if (!state.list.length) return P.items || null;
      return state.list.filter(function (x) { return x.cb.checked && !x.item.present; }).map(function (x) { return x.item.id; });
    } };
  }
  function ask(which, why, opts) {
    var P = PARTS[which];
    css();
    return new Promise(function (resolve) {
      var d = el("dialog", "nidlg"); d.id = "niDlg"; d.setAttribute("aria-labelledby", "niTitle");
      d.dataset.which = which;
      // (the words are written with textContent, so the UI translations - scripts/ui-dynamic.js - collect them)
      var h = el("h2"); h.id = "niTitle"; h.textContent = "⬇ " + P.name + " is not installed yet";
      var w = el("p", "niwhy"); w.textContent = why || ("This needs " + P.name + ".");
      var part = el("div", "nipart"), nm = el("div", "niname"), ds = el("div", "nidoes"), sz = el("div", "nisize");
      nm.textContent = P.name; ds.textContent = P.desc; sz.textContent = "Download: " + P.hint + ".";
      part.appendChild(nm); part.appendChild(ds); part.appendChild(sz);
      var pick = P.choose ? picker(P, opts) : null;           // 3.5.0: choose what to download
      if (pick) part.appendChild(pick.el);
      var bar = el("div", "nibar"), fill = el("i"); bar.appendChild(fill);
      var line = el("div", "niline", ""), err = el("div", "nierr", "");
      var btns = el("div", "rowbtns");
      var no = el("button", "ghost"); no.type = "button"; no.id = "niCancel"; no.textContent = "Cancel";
      var go = el("button", "ghost muPri"); go.type = "button"; go.id = "niGo"; go.textContent = "⬇ Download";
      go.style.cssText = "border-color:var(--tiger);color:var(--tiger)";
      btns.appendChild(no); btns.appendChild(go);
      [h, w, part, bar, line, err, btns].forEach(function (x) { d.appendChild(x); });
      doc.body.appendChild(d);
      var done = false, closed = false;
      function finish(v) { if (done) return; done = true; closed = true; try { d.close(); } catch (e) { /* closed */ } d.remove(); open = null; resolve(v); }
      d.addEventListener("cancel", function (e) { e.preventDefault(); finish(false); });
      no.onclick = function () { if (go.disabled) log(P.name + " - the install keeps going in the Queue"); finish(false); };
      go.onclick = function () {
        go.disabled = true; go.textContent = "⏳ Downloading…"; err.textContent = "";
        bar.style.display = "block"; bar.classList.add("busy");
        no.textContent = "Close";
        no.title = "Close this box - the install keeps going in the Queue";
        install(which, {
          items: pick ? pick.items : null,
          gone: function () { return closed; },
          progress: function (pct, text) {
            if (pct != null) { bar.classList.remove("busy"); fill.style.width = Math.max(2, Math.min(100, pct)) + "%"; }
            line.textContent = text || "";
          },
        }).then(function (r) {
          if (closed) return;
          if (r.ok) { bar.classList.remove("busy"); fill.style.width = "100%"; line.textContent = "✓ " + P.name + " installed"; test("ni_installed", which); setTimeout(function () { finish(true); }, 400); return; }
          go.disabled = false; go.textContent = "⬇ Try again"; no.textContent = "Cancel"; bar.classList.remove("busy");
          err.textContent = "✗ " + r.error;
        }).catch(function (e) {
          if (closed) return;
          go.disabled = false; go.textContent = "⬇ Try again"; no.textContent = "Cancel"; bar.classList.remove("busy");
          err.textContent = "✗ " + ((e && e.message) || e);
        });
      };
      try { d.showModal(); } catch (e) { d.setAttribute("open", ""); }
      no.focus();                                        // Enter = Cancel
      test("ni_ask", which);
    });
  }
  function test(k, v) { try { if (root.H3TestEvent) root.H3TestEvent(k, v); } catch (e) { /* the 🧪 list */ } }
  function ensure(which, why, opts) {
    if (!PARTS[which]) return Promise.resolve(true);
    var ready = opts && typeof opts.ready === "function" ? root.fetch(PARTS[which].status).then(function (r) { return r.json(); }).then(function (j) { return !!opts.ready(j || {}); }).catch(function () { return true; })
      : status(which);
    return ready.then(function (ok) {
      if (ok) return true;
      if (open && open.which === which) return open.p;
      var p = ask(which, why, opts);
      open = { which: which, p: p };
      return p;
    });
  }
  root.H3NeedInstall = { ensure: ensure, status: status, PARTS: PARTS, pickedOf: pickedOf };
})(typeof window !== "undefined" ? window : globalThis);
