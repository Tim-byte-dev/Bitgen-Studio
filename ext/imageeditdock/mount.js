/* bitGen Studio — imageeditdock's app glue (2.223.14). imageedit.js (in this
   folder) owns the canvas and tools; THIS file is the bridge that gives it
   the app: where a dropped picture comes from (the core's dragPayload/refs,
   read at call time), how a result saves into the project, how the ✨ AI
   panel's requests become image jobs (2.332.0: /api/aiedit), and the
   docker's own Regenerate-style dropdown. The core
   boot/loadStyles call window.mountImageEditor / window.paintIeStyles when
   present — remove this folder and they no-op. */
(function () {
  function $(id) { return document.getElementById(id); }

/* ================= image editor dock (2.108.0) =================
   static/imageedit.js owns the canvas and the tools; this glue gives it the
   app: where a dropped gallery/asset/ref picture comes from, how to save a
   result into the project, and how an infill request becomes an image job. */
let imageEditor = null;
/* The editor's Infill style (2.109.0, by instruction: "use this style for
   inpaint in image editor dock"): its own dropdown, listing only styles whose
   inpaint path resolves, defaulting to the built-in "FLUX Fill inpaint". */
function ieStyleId() {
  const sel = document.getElementById("ieStyle");
  return sel && sel.value ? sel.value : "";
}
function paintIeStyles() {
  const sel = document.getElementById("ieStyle"); if (!sel) return;
  const list = (styleList || []).filter((st) => styleInpaintCapable[st.id]);
  const want = sel.value || store.get("ie.style", "") || ((list.find((st) => /flux fill inpaint/i.test(st.name)) || {}).id) || "";
  sel.innerHTML = list.length ? list.map((st) => `<option value="${st.id}">${st.name}</option>`).join("")
                              : `<option value="">(no inpaint-capable image style)</option>`;
  if (list.some((st) => st.id === want)) sel.value = want; else if (list.length) sel.value = list[0].id;
  // 2.332.0: the ✨ AI panel's Edit-model list follows the same style reloads
  if (imageEditor && imageEditor.paintEngines) imageEditor.paintEngines();
}
function mountImageEditor() {
  ieWatchMode();                                                                       // 2.431.0
  if (imageEditor || !window.ImageEdit || !$("ieHost")) return;
  imageEditor = window.ImageEdit.mount($("ieHost"), {
    onOpen: (name) => { if ($("ieName")) $("ieName").textContent = name || ""; },
    // 2.539.0: the References docker's pictures for the ✨ AI panel's "reference" dropdown [{i, name, url, role, desc, file}]
    refList: () => (window.H3Refs ? window.H3Refs.images() : []),
    dropUrl: () => {
      const d = dragPayload;
      if (!d) return null;
      if (d.type === "output" && d.kind === "images") return { url: `/outputs/${encodeURIComponent(d.name)}`, name: d.name };
      if (d.type === "asset" && d.kind === "images") return { url: `/passets/images/${encodeURIComponent(d.name)}`, name: d.name };
      // 2.539.0: a reference picture comes in as a LAYER when a picture is open (named by its description)
      if (d.type === "refimg" && refs[d.refIndex]) return { url: refs[d.refIndex].url, name: (refs[d.refIndex].desc || "").trim() || (refs[d.refIndex].file || {}).name || "reference", asLayer: true };
      return null;
    },
    // 2.604.0: 💾 Save to Images - the temp copy (all visible layers, PNG), then the flattened picture in the format
    // picked -> Images (Assets) + the Gallery (routes/imageSave.js)
    saveFlat: async (tmpBlob, blob, name, ext) => {
      try {
        let tmp = "";
        if (tmpBlob) {
          const t = await (await fetch("/api/imagesave/tmp?name=" + encodeURIComponent(name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: tmpBlob })).json();
          if (t.error) return { error: "the temp copy: " + t.error };
          tmp = t.tmp;
        }
        const r = await fetch("/api/imagesave?name=" + encodeURIComponent(name) + "&ext=" + encodeURIComponent(ext || "png") + (tmp ? "&tmp=" + encodeURIComponent(tmp) : ""), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: blob });
        const j = await r.json();
        refreshAssets(); refreshGallery();
        return j;
      } catch (e) { return { error: e.message }; }
    },
    save: async (blob, name) => {
      const fd = new FormData(); fd.append("file", blob, name); fd.append("hint", "images");
      try {
        const up = await (await fetch("/api/passets", { method: "POST", body: fd })).json();
        refreshAssets(); refreshGallery();
        return up && up.name;
      } catch { return null; }
    },
    // 2.332.0: the editor's ✨ AI (routes/aiedit.js) - engines for the
    // Edit-model dropdown, one request that queues N results, each awaited
    engines: async () => {
      const r = await fetch("/api/aiedit/engines");
      return r.ok ? r.json() : null;
    },
    mainPrompt: () => ($("prompt") ? $("prompt").value.trim() : ""),
    // 2.333.0: ◈ control layers - the ControlNet models ComfyUI has, and a
    // layer's "From image" (the type's preprocessor as a job)
    controlnets: async () => {
      const r = await fetch("/api/aiedit/controlnets");
      return r.ok ? r.json() : null;
    },
    preprocess: async (blob, type, say) => {
      if (window.H3PodRoute && H3PodRoute.ready) await H3PodRoute.ready("image", "");   // 2.807.0: line art etc. run in ComfyUI here - started first
      const fd = new FormData(); fd.append("image", blob, "picture.png"); fd.append("type", type);
      const r = await fetch("/api/aiedit/preprocess", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) { say(j.error || "refused"); return null; }
      await refreshJobs(); selectJob(j.job);
      // 2.574.0: the step while it runs
      const st = await awaitJob(j.job, (jj) => { if (jj.status === "running" && window.H3Steps) say("⟲ " + type + " from the picture" + window.H3Steps.tag(jj.progress)); });
      if (st !== "done") { say("From image " + st + " - see the job log (comfyui_controlnet_aux installed?)"); return null; }
      const jj = await (await fetch(`/api/jobs/${j.job}`)).json();
      const out = (jj.outputs && jj.outputs[0]) || jj.output;
      return out ? `/outputs/${encodeURIComponent(out)}?v=${Date.now()}` : null;
    },
    aiedit: async (req, say) => {
      if (!req.style_id) { say(req.mode === "edit" ? "pick an edit style in the prompt docker (✏ Edit)" : "pick an image style in the prompt docker (Settings → Image makes more)"); return null; }
      if (!req.prompt && req.mode !== "remove") { say(req.mode === "edit" ? "write the edit instruction first" : "write what should appear in the selection first"); return null; }
      // 2.807.0: this computer's ComfyUI started first (it was not - "cannot reach ComfyUI at http://127.0.0.1:8188"); a pod render skips it
      if (!req.live && window.H3PodRoute && H3PodRoute.ready && !(await H3PodRoute.ready("image", req.style_id))) { say("ComfyUI is not running and could not be started - Settings ▸ ComfyUI"); return null; }
      const fd = new FormData();
      fd.append("crop", req.crop, "crop.png");
      if (req.mask) fd.append("mask", req.mask, "mask.png");
      if (Array.isArray(req.refs) && req.refs.length) {                  // 2.556.0: up to two References docker pictures + their numbers
        req.refs.forEach((b, i) => fd.append(`ref${i}`, b, `ref${i}.png`));
        fd.append("ref_desc", (req.ref_descs || [])[0] || "");          // the first one's, as 2.539.0 sent it
        fd.append("ref_nums", JSON.stringify(req.ref_nums || [])); fd.append("ref_descs", JSON.stringify(req.ref_descs || []));
      } else if (req.ref) { fd.append("ref0", req.ref, "ref.png"); fd.append("ref_desc", req.ref_desc || ""); }   // 2.539.0: the References docker's picture
      if (req.rgba) fd.append("rgba", req.rgba, "hole.png");
      for (const k of ["mode", "prompt", "style_id", "strength", "count", "width", "height"]) fd.append(k, String(req[k] == null ? "" : req[k]));
      if (req.exact) fd.append("exact", "1");                           // 2.698.0: the output at width x height (Basic Settings' Size), not the picture's
      if (req.ovr) fd.append("ovr", String(req.ovr));                    // 2.806.0: Basic Settings' Override rides along (🟧 ✨ Generate)
      // 2.556.0: the editor's 2.552-2.555 settings - they never left the browser before (this list did not carry them):
      // Krita's mask sizes, no selection, fill with the edit model + its style + the fill kind
      for (const k of ["mask_grow", "mask_feather", "whole", "fill_edit", "edit_style_id", "fill_kind", "live", "live_id", "live_steps", "seed"]) if (req[k] != null && req[k] !== "") fd.append(k, String(req[k]));
      if (req.mode !== "remove" && window.H3Neg && H3Neg.get()) fd.append("negative", H3Neg.get());   // 2.419.0: ⊖ the negative docker
      // 2.333.0: the ◈ control layers - one picture each + their settings
      if (req.controls && req.controls.length) {
        req.controls.forEach((c, i) => fd.append(`ctl${i}`, c.blob, `ctl${i}.png`));
        fd.append("controls", JSON.stringify(req.controls.map(({ blob, ...c }) => c)));
      }
      const r = await fetch("/api/aiedit", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) { say(j.error || "refused"); return null; }
      if (req.live) return j;                                          // 2.588.0: ⚡ live - not in the queue docker, no job picked
      say(`${j.mode}: ${j.jobs.length} render(s) queued (${String(j.workflow).split("/").pop()})…`);
      await refreshJobs(); if (j.jobs[0]) selectJob(j.jobs[0].id);
      return j;
    },
    // 2.390.0: ✨ Compose - the picked layers as Picture 1..3 for an edit model (routes/aiedit.js /api/aiedit/compose)
    compose: async (req, say) => {
      if (!req.style_id) { say("pick an edit style in the prompt docker (Qwen Image Edit 2511 ...)"); return null; }
      if (window.H3PodRoute && H3PodRoute.ready && !(await H3PodRoute.ready("image", req.style_id))) { say("ComfyUI is not running and could not be started - Settings ▸ ComfyUI"); return null; }   // 2.807.0
      const fd = new FormData();
      req.pics.forEach((b, i) => fd.append(`pic${i}`, b, `pic${i}.png`));
      fd.append("names", JSON.stringify(req.names || []));
      if (Array.isArray(req.scene_refs)) fd.append("scene_refs", JSON.stringify(req.scene_refs));   // 2.546.0: a Blender scene + the References docker's pictures
      for (const k of ["prompt", "style_id", "count", "width", "height"]) fd.append(k, String(req[k] == null ? "" : req[k]));
      const r = await fetch("/api/aiedit/compose", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) { say(j.error || "refused"); return null; }
      say(`compose: ${j.jobs.length} render(s) queued (${j.workflow})…`);
      await refreshJobs(); if (j.jobs[0]) selectJob(j.jobs[0].id);
      return j;
    },
    // 2.390.0: layers -> the reference dock's Image tab (Generate in the prompt docker uses them as <Picture n>)
    toRefs: (items) => {
      let n = 0;
      for (const it of items || []) {
        const file = new File([it.blob], it.name || "layer.png", { type: "image/png" });
        refs.push({ file, url: URL.createObjectURL(file), subject: typeof nextFreeSubject === "function" ? nextFreeSubject() : 1, role: "person", roleOther: "" });
        n++;
      }
      if (typeof normalizeSubjects === "function") normalizeSubjects();
      if (typeof renderTray === "function") renderTray();
      // the reference dock is a side dock: shown if it was hidden (the statusbar's References button does the same)
      if ($("app") && $("app").classList.contains("no-refs") && $("tRefs")) $("tRefs").click();
      const tab = document.querySelector('#reftabs [data-rtab="img"]'); if (tab) tab.click();
      return n;
    },
    // 2.574.0: onStep(text) - called with "step n of total" while the job runs (a docker's own line shows it)
    awaitResult: async (id, say, onStep) => {
      const st = await awaitJob(id, onStep && window.H3Steps ? (jj) => { if (jj.status === "running") onStep(window.H3Steps.text(jj.progress)); } : undefined);
      if (st !== "done") { say("a render " + st + " - see the job log"); return null; }
      const jj = await (await fetch(`/api/jobs/${id}`)).json();
      const out = (jj.outputs && jj.outputs[0]) || jj.output;
      return out ? `/outputs/${encodeURIComponent(out)}?v=${Date.now()}` : null;
    },
  });
}

window.mountImageEditor = mountImageEditor;
/* 2.339.0: another window opens a picture here (the swap dialog's LTX Ripple
   first frames: 🖌 touch it up, 💾 Save -> Image assets, ⤓ back in the dialog) */
window.ieOpenUrl = function (url, name) {
  const d = $("imageeditdock"); if (!d) return false;
  if (d.classList.contains("dockgone") && typeof toggleDockGone === "function") toggleDockGone("imageeditdock", "tIE");
  else if (d.classList.contains("collapsed") && typeof toggleCollapse === "function") toggleCollapse("imageeditdock");
  mountImageEditor();
  if (!imageEditor) return false;
  imageEditor.load(url, name || "picture.png");
  return true;
};
/* 2.431.0 (Tim: "when the editor is open the prompt docker changes to image mode - all generated images are sent to
   the open canvas as a layer"):
   - the editor docker ON SCREEN (shown, not collapsed) -> the prompt docker's Generate mode is 🖼 Image (the mode it was
     in is kept - h3.ie.modeWas - and comes back when the editor closes, unless it was changed meanwhile); a chip beside
     the mode says where the pictures go
   - every picture a Generate makes while the editor is open (the queue's image / graph renders - core's generateOne
     calls window.H3OnGenerated) lands on the document in front as a NEW LAYER named after the prompt (scaled down to
     fit, centred); no document open = it opens as one. The gallery keeps it as always. */
const IE_PICS = /\.(png|jpe?g|webp|bmp|jxl)$/i;
/* 2.917.0 (Tim: "when the image-editor is closed and prompt docker is in edit mode, use the reference images as the images to
   edit/compose"): closed is more than ✕ / minimized - a layout's 👁 off (dockoff), a workspace hiding it, the docker group /
   floating window it sits in hidden, a tab behind another: any way it is not drawn counts (the ▾ then works from the
   References docker's pictures) */
function ieOnScreen() {
  const d = $("imageeditdock");
  if (!d || d.classList.contains("dockgone") || d.classList.contains("collapsed") || d.classList.contains("dockoff")) return false;
  if (d.closest(".dockoff,.ws-hide,.dockgone")) return false;   // its docker group / window gone
  return d.getClientRects().length > 0;                 // display:none on it or anything it sits in
}
window.ieOnScreen = ieOnScreen;      // 2.543.0: the prompt docker's ▾ asks (pcimgop / pcpromptlink) - it was never global, so they always saw "open"
const iePref = {
  get: (k, d) => { try { const v = localStorage.getItem("h3." + k); return v == null ? d : v; } catch { return d; } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem("h3." + k); else localStorage.setItem("h3." + k, v); } catch { /* private */ } },
};
function ieChip(on) {
  const sel = $("genModeSel"); if (!sel) return;
  let c = $("pdToCanvas");
  if (!c) {
    c = document.createElement("span"); c.id = "pdToCanvas";
    c.title = "The image editor is open: Generate makes pictures and each one lands on its canvas as a new layer (the gallery keeps them too)";
    c.style.cssText = "font-size:.66rem;color:var(--tiger,#f59e2c);border:1px solid var(--tiger,#f59e2c);border-radius:8px;padding:0 6px;margin-left:4px;white-space:nowrap;align-self:center";
    c.textContent = "→ ▦ canvas";
    sel.insertAdjacentElement("afterend", c);
  }
  c.hidden = !on;
}
/* only a CHANGE counts (the editor opened / closed by hand): the state it boots in is left alone - a page that loads
   with the editor already open keeps the mode it was kept in (h3.genmode: Image when it was switched before) */
let ieWasOpen = null, ieBootT = 0;
function ieBooting() {
  let ready = false; try { ready = typeof dsReady !== "undefined" && !!dsReady; } catch (e) { ready = false; }
  if (!ready) return true;
  if (!ieBootT) ieBootT = Date.now();
  return Date.now() - ieBootT < 1500;                          // the saved layout lands just after
}
function ieFollowMode() {
  const sel = $("genModeSel"); if (!sel) return;
  const open = ieOnScreen();
  if (ieBooting()) { ieWasOpen = open; ieChip(open && sel.value === "image"); setTimeout(ieFollowMode, 400); return; }
  if (ieWasOpen === null) {
    ieWasOpen = open;
    // this browser switched to Image for the editor before and it is still open: Image again (a reload)
    const was0 = iePref.get("ie.modeWas", null);
    if (open && was0 !== null && sel.value !== "image") { sel.value = "image"; if (sel.onchange) sel.onchange(); }
    else if (!open && was0 !== null) iePref.set("ie.modeWas", null);
  }
  if (open !== ieWasOpen) {
    ieWasOpen = open;
    const was = iePref.get("ie.modeWas", null);
    if (open) {                                                // opened: remember the mode, switch to Image
      iePref.set("ie.modeWas", sel.value === "image" ? "" : sel.value);
      if (sel.value !== "image") { sel.value = "image"; if (sel.onchange) sel.onchange(); }
    } else if (was !== null) {                                 // closed: the mode it was in, unless it was changed meanwhile
      if (was && sel.value === "image" && [...sel.options].some((o) => o.value === was)) { sel.value = was; if (sel.onchange) sel.onchange(); }
      iePref.set("ie.modeWas", null);
    }
  }
  ieChip(open && sel.value === "image");
}
let ieModeT = null;
function ieWatchMode() {
  const d = $("imageeditdock"); if (!d || d.dataset.modeWatch) return;
  d.dataset.modeWatch = "1";
  if (typeof MutationObserver === "function") new MutationObserver(() => { clearTimeout(ieModeT); ieModeT = setTimeout(ieFollowMode, 60); }).observe(d, { attributes: true, attributeFilter: ["class"] });
  const sel = $("genModeSel"); if (sel) sel.addEventListener("change", () => ieChip(ieOnScreen() && sel.value === "image"));
  ieFollowMode();
}
/** the pictures of a finished render -> the canvas, one layer each */
window.H3OnGenerated = async function (info) {
  // 3.528.0: a design's own AI picture lands in its layer also when the editor is not showing now (it was lost, the piece kept its plain background)
  const ours = !!(info && imageEditor && window.PCDesign && window.PCDesign.wants && window.PCDesign.wants(info));
  if (!info || (!ours && !ieOnScreen())) return 0;
  mountImageEditor();
  if (!imageEditor || !imageEditor.E) return 0;
  let outs = info.outputs;
  if (!outs) {
    try { const jj = await (await fetch(`/api/jobs/${encodeURIComponent(info.job)}`)).json(); outs = (jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]).filter(Boolean); }
    catch { return 0; }
  }
  const pics = (outs || []).filter((n) => IE_PICS.test(String(n)));
  const E = imageEditor.E, base = String(info.text || "").replace(/\s+/g, " ").trim().slice(0, 40) || "generated";
  let n = 0; const pend0 = E.pending ? E.pending.items.length : 0;
  for (const name of pics) {
    const img = await new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.crossOrigin = "anonymous"; im.src = `/outputs/${encodeURIComponent(name)}?v=${Date.now()}`; });
    if (!img) continue;
    const label = "✨ " + base + (pics.length > 1 ? " " + (n + 1) : "");
    if (E.S.w && window.PCDesign && window.PCDesign.takeGenerated(E, info, img)) { n++; if (ours) break; continue; }   // (one picture per layer)
    if (ours) continue;   //   // 3.349.0: 🎨 a design's AI picture -> into its own layer (pcdesign.js)
    if (E.S.w && E.aiFill && E.aiFill.takeGenerated(img, label)) { n++; continue; }   // 2.834.0: made at the canvas's shape = over the whole canvas
    if (E.S.w && E.pending && E.pending.take && !E.pending.auto) {   // 3.370.0: into ⏳ Pending like the editor's own renders
      const c = E.newCanvas(E.S.w, E.S.h), g = c.getContext("2d"), k = Math.min(1, E.S.w / img.naturalWidth, E.S.h / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k; g.imageSmoothingQuality = "high"; g.drawImage(img, (E.S.w - w) / 2, (E.S.h - h) / 2, w, h);
      if (E.pending.take(c, { prompt: base, label: "✨ Generate" })) { n++; continue; }
    }
    if (E.S.w) E.addImageLayer(img, label); else E.openImage(img, name);
    n++;
  }
  const pend = E.pending ? E.pending.items.length - pend0 : 0;
  if (pend && pend === n) { E.say(`${n} generated picture${n > 1 ? "s" : ""} waiting in ⏳ Pending - ✔ Apply puts ${n > 1 ? "them" : "it"} in`); return n; }
  if (n) E.say(`${n} generated picture${n > 1 ? "s" : ""} added to ${E.S.name || "the canvas"} as ${n > 1 ? "layers" : "a layer"}`);
  return n;
};
/** the mode the user picked (not the editor's Image) - what the project keeps (core's project state asks) */
window.ieModeKept = function () { const w = iePref.get("ie.modeWas", null); return w ? w : null; };
// the live editor (tests, and the console when something looks wrong)
Object.defineProperty(window, "imageEditorInstance", { get: () => imageEditor, configurable: true });
window.paintIeStyles = paintIeStyles;
window.ieStyleId = ieStyleId;
})();
