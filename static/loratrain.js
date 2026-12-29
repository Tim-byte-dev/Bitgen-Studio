/* bitGen Studio — static/loratrain.js (2.520.0): 🎓 THE LoRA TRAINER, a floating docker (window.H3LoraTrain).
 * Tim (verbatim): "build a lora floating docker for creating lora's like ai toolkit by ostris. keep our theme."
 *   🎓 LoRA (statusbar)   shows / hides it (a SecFloat docker: float it, dock it beside / inside another)
 *   ai-toolkit            ready ✓, or ⚙ Install ai-toolkit (a queue job: the repo, its venv, PyTorch for this card)
 *   JOB tab               base model (Z-Image Turbo, FLUX.1, Qwen-Image, SDXL, SD 1.5, Chroma, Wan 2.1 - what each needs
 *                         vs your card), model path, trigger word (+ into the captions), rank / alpha, steps, learning
 *                         rate, batch, optimizer, resolutions, caption dropout, flip, low VRAM, quantize, save every /
 *                         keep, samples every + their prompts ([trigger]), notes; 💾 Save; 📄 YAML (the ai-toolkit config
 *                         it makes - ✎ edit it and Use my YAML, ↺ back to the generated one)
 *   DATASET tab           ＋ pictures from this computer, 🖼 from the gallery, ✨ captions from the vision model (the empty
 *                         ones / all), every picture with its caption (saved as you leave the box), ✕ removes it
 *   RUN tab               ▶ Start training (a queue job), its step / total, loss, the last log lines, ⏹ Stop; the
 *                         checkpoints, the sample pictures as they come; the finished LoRA lands in ComfyUI's loras
 *                         folder (trained/<name>) - the 🧩 Model manager shows it; ⤓ Export job (.zip) for another
 *                         machine (a RunPod pod - Settings -> Remote generation)
 * 2.521.0 (Tim: "can we add a checkpoint finetune option to the lora creator docker to build on existing llm, vision and
 *   image models? reccomend the best base models for the tasks"): every job has a TYPE (the Job tab's first row) -
 *     🎨 LoRA (pictures / video)           as before; a finished picture LoRA can be ⧉ BAKED into its base model (a new
 *                                         checkpoint - ComfyUI does it, any card)
 *     🧱 Checkpoint fine-tune (pictures)   every weight of a picture model (ai-toolkit's full fine-tune: Lumina 2, Flex.1,
 *                                         FLUX.2 klein, SDXL) -> ComfyUI's diffusion_models/trained
 *     💬 LLM fine-tune (the assistant)     Unsloth on your chats (typed here or imported JSONL / JSON / CSV) -> a .gguf in
 *                                         the LLM folder
 *     👁 Vision fine-tune (the captioner)  Unsloth on pictures + the answer for each -> .gguf + mmproj in the vision folder
 *   the base models are marked ★ (the recommended ones for each kind) with what each needs vs your card
 * Pure (Node: scripts/test-lora520.js, test-finetune521.js): fitText, stepText, lossOf, kindOf, presetsOf, chatToJsonl,
 * isFt, doneText.
 */
(function (root) {
  "use strict";
  function fitText(pre, gpu) {
    if (!pre) return "";
    if (!pre.vram_gb) return "how much VRAM it needs is not known (ai-toolkit gives no figure) - 🩺 Check compares it with your card";
    if (!gpu || !gpu.vram_gb) return "needs about " + pre.vram_gb + " GB of VRAM (no NVIDIA card found here - Export the job for a bigger machine)";
    return gpu.vram_gb >= pre.vram_gb ? "needs about " + pre.vram_gb + " GB - your " + gpu.name + " has " + gpu.vram_gb + " GB ✓"
      : "needs about " + pre.vram_gb + " GB - your " + gpu.name + " has " + gpu.vram_gb + " GB: try Low VRAM, or Export the job for a bigger machine";
  }
  function stepText(p) { return p && p.total ? "step " + p.step + " / " + p.total + " (" + Math.round(p.step / p.total * 100) + " %)" : ""; }
  function lossOf(lines) { for (var i = (lines || []).length - 1; i >= 0; i--) { var m = /loss[:= ]\s*([0-9.eE+-]+)/.exec(lines[i]); if (m) return +m[1]; } return null; }
  var KINDS = [{ id: "lora", label: "🎨 LoRA (pictures / video - ai-toolkit)" }, { id: "ckpt", label: "🧱 Checkpoint fine-tune (pictures - every weight)" },
    { id: "llm", label: "💬 LLM fine-tune (the assistant - Unsloth)" }, { id: "vision", label: "👁 Vision fine-tune (the captioner - Unsloth)" }];
  function isFt(k) { return k === "llm" || k === "vision"; }
  function kindOf(j) { return (j && (j.kind || (j.settings && j.settings.kind))) || "lora"; }
  /** the base models a kind picks from (st = /api/loratrain) */
  function presetsOf(st, kind) {
    if (!st) return [];
    if (isFt(kind)) return ((st.ft || {})[kind]) || [];
    return (st.presets || []).filter(function (p) { return !!p.full === (kind === "ckpt"); });
  }
  /** an LLM job's examples as chat.jsonl text */
  function chatToJsonl(list) {
    return (list || []).filter(function (c) { return c && c.messages && c.messages.some(function (m) { return m.role === "user" && String(m.content).trim(); }) && c.messages.some(function (m) { return m.role === "assistant" && String(m.content).trim(); }); })
      .map(function (c) { return JSON.stringify({ messages: c.messages.filter(function (m) { return String(m.content).trim(); }) }); }).join("\n");
  }
  /** the Run tab's "it is in place" line for a finished job */
  function doneText(kind, inst) {
    if (!inst || !inst.file) return "";
    if (kind === "llm") return "✓ the model is in the LLM folder: " + inst.file + " - Settings -> LLM picks it for the assistant";
    if (kind === "vision") return "✓ the vision model is in " + inst.file + (inst.mmproj ? " (+ its mmproj)" : " - no mmproj was made") + " - Settings -> LLM -> Vision model picks it";
    if (kind === "ckpt") return inst.cat === "checkpoints" ? "✓ the fine-tuned checkpoint is in ComfyUI: " + inst.file + " - Load Checkpoint"
      : inst.cat === "" ? "✓ trained: " + inst.file + " (ComfyUI cannot read this model's format yet)" : "✓ the fine-tuned model is in ComfyUI: " + inst.file + " - Load Diffusion Model";
    return "✓ the LoRA is in ComfyUI: " + inst.file;
  }
  /** 3.496.0: the ai-toolkit line - found how, checked, or why not (a = /api/loratrain's aitk, lib/aitkFind.js) */
  function aitkText(a) {
    if (!a) return { cls: "lwarn", text: "ai-toolkit: unknown" };
    var pr = a.probe || {};
    if (a.state === "ready") return { cls: "lok", text: "ai-toolkit ✓ " + (pr.torch ? "PyTorch " + pr.torch : "") + (pr.gpu ? " · " + pr.gpu : "") + (a.how ? " · " + a.how : "") + (pr.warn ? " ⚠ " + pr.warn : "") };
    if (a.state === "checking") return { cls: "lwarn", text: "ai-toolkit found (" + (a.how || a.python) + ") - checking that it starts…" };
    if (a.state === "broken") return { cls: "lbad", text: "ai-toolkit is here (" + (a.how || a.python) + ") but " + a.why };
    if (a.state === "no-python") return { cls: "lwarn", text: a.why };
    return { cls: "lwarn", text: "ai-toolkit is not installed" + (a.dir ? " (looked in " + a.dir + ")" : "") };
  }
  /** 🩺 the checks as lines */
  function checkLines(r) {
    var mark = { ok: "✓", warn: "⚠", bad: "✗" };
    return ((r && r.checks) || []).map(function (c) { return { cls: c.level === "ok" ? "lok" : c.level === "bad" ? "lbad" : "lwarn", text: (mark[c.level] || "·") + " " + c.what + (c.detail ? ": " + c.detail : "") }; });
  }
  var pure = { aitkText: aitkText, checkLines: checkLines, fitText: fitText, stepText: stepText, lossOf: lossOf, KINDS: KINDS, isFt: isFt, kindOf: kindOf, presetsOf: presetsOf, chatToJsonl: chatToJsonl, doneText: doneText };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  var CSS = ".ltd{display:flex;flex-direction:column;gap:6px;height:100%;min-height:0;font-size:.76rem}"
    + ".ltd .lbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.ltd .lbar select{max-width:220px}"
    + ".ltd .ltabs{display:flex;gap:4px}.ltd .ltabs button.on{border-color:var(--tiger,#f59e2c);color:var(--tiger,#f59e2c)}"
    + ".ltd .lpane{flex:1;min-height:0;overflow:auto;display:none}.ltd .lpane.on{display:block}"
    + ".ltd .lform{display:grid;grid-template-columns:150px 1fr 150px 1fr;gap:5px 10px;align-items:center}"
    + ".ltd .lform h5{grid-column:1/-1;margin:8px 0 0;color:var(--tiger,#f59e2c);font-size:.72rem;text-transform:uppercase;letter-spacing:.06em}"
    + ".ltd .lform .wide{grid-column:2/-1}.ltd .lform textarea{min-height:56px;width:100%}.ltd .lform input[type=number]{width:100%}"
    + ".ltd .lnote{color:var(--dim,#999);font-size:.7rem}.ltd .lwarn{color:#e6a23c}.ltd .lok{color:#7c7}.ltd .lbad{color:#e66}"
    + ".ltd .lgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px}"
    + ".ltd .lim{border:1px solid var(--line,#3a342a);border-radius:7px;overflow:hidden;background:var(--panel,#1b1814);display:flex;flex-direction:column;position:relative}"
    + ".ltd .lim img{width:100%;aspect-ratio:1/1;object-fit:cover;background:#111}.ltd .lim textarea{border:0;border-top:1px solid var(--line,#3a342a);min-height:58px;font-size:.7rem;resize:vertical;background:transparent;color:inherit}"
    + ".ltd .lim .lx{position:absolute;top:3px;right:3px;padding:0 5px;background:rgba(0,0,0,.6)}.ltd .lim [data-view]{cursor:zoom-in}"
    + "#ltTrainOn{display:flex;flex-wrap:wrap;gap:3px;align-items:center;margin:2px 0 4px}#ltTrainOn img,#ltTrainOn video{width:44px;height:44px;object-fit:cover;border-radius:4px}"
    + ".ltd .lref{position:relative;display:inline-block;width:38px;height:38px;flex:0 0 auto}.ltd .lref img,.ltd .lim .lref img{width:38px;height:38px;aspect-ratio:auto;object-fit:cover;border-radius:4px;cursor:zoom-in}.ltd .lref button{position:absolute;top:-3px;right:-3px;padding:0 3px;font-size:.6rem;line-height:1.3;background:rgba(0,0,0,.75)}.ltd .lrefs{display:inline-flex;gap:4px;flex:0 0 auto}.ltd .lbef{display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding:4px 5px}.ltd .lbef .ghost{font-size:.66rem;padding:1px 6px}"
    + ".ltd .lim video{width:100%;aspect-ratio:1/1;object-fit:cover;background:#111}"
    + ".ltd .lprog{height:6px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}.ltd .lprog>i{display:block;height:100%;background:var(--tiger,#f59e2c);width:0}"
    + ".ltd .llog{font:11px/1.35 ui-monospace,monospace;background:#0b0b0b;border:1px solid var(--line,#333);border-radius:6px;max-height:140px;overflow:auto;padding:4px 6px;white-space:pre-wrap}"
    + ".ltd .lsamp{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:4px}.ltd .lsamp img{width:100%;border-radius:5px}"
    + ".ltd .lpick{border:1px solid var(--tiger,#f59e2c);border-radius:7px;padding:6px;margin-bottom:6px}.ltd .lpick .lgrid{grid-template-columns:repeat(auto-fill,minmax(90px,1fr))}"
    + ".ltd .lpick label{display:flex;flex-direction:column;gap:2px;font-size:.62rem;word-break:break-all}.ltd .lpick img{width:100%;aspect-ratio:1/1;object-fit:cover}"
    + ".ltd .lchat{border:1px solid var(--line,#3a342a);border-radius:7px;padding:5px 6px;margin-bottom:6px;background:var(--panel,#1b1814);position:relative}"
    + ".ltd .lchat .lturn{display:grid;grid-template-columns:72px 1fr;gap:4px;align-items:start;margin-top:3px}.ltd .lchat .lturn b{font-size:.66rem;color:var(--dim,#999);padding-top:4px}"
    + ".ltd .lchat textarea{width:100%;min-height:38px;font-size:.72rem;resize:vertical}.ltd .lchat .lx{position:absolute;top:3px;right:3px;padding:0 5px}"
    + ".ltd .lbake{border:1px solid var(--tiger,#f59e2c);border-radius:7px;padding:6px;margin-top:8px}.ltd .lbake select{max-width:340px}";
  var S = { st: null, job: null, tab: "job", ds: [], chat: [], run: null, runJob: null, timer: null, pick: null, chatT: null, bases: null,
    ref: null, sets: [], caps: [], use: "", capT: null };   // 3.497.0: the dataset open in the Dataset tab (lib/trainSets.js ref), every dataset, the captioners
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function jget(u) { return fetch(u).then(function (r) { return r.json().then(function (j) { if (!r.ok && !j.error) j.error = "HTTP " + r.status; return j; }); }); }
  function jsend(m, u, b) { return fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b === undefined ? undefined : JSON.stringify(b) }).then(function (r) { return r.json().then(function (j) { if (!r.ok && !j.error) j.error = "HTTP " + r.status; return j; }); }); }
  function say(t, cls) { var m = $("ltMsg"); if (m) { m.textContent = t || ""; m.className = "lnote " + (cls || ""); } }
  function E(k) { return encodeURIComponent(k); }
  function cur() { return S.job ? (S.st.jobs || []).find(function (j) { return j.name === S.job; }) : null; }

  function load() {
    return jget("/api/loratrain").then(function (st) {
      if (st.error) { say(st.error, "lbad"); return; }
      if (!st || !Array.isArray(st.jobs)) return;   // no trainer answer (offline / an old server)
      S.st = st;
      if (!S.job && st.jobs.length) S.job = st.jobs[0].name;
      if (S.job && !cur()) S.job = st.jobs.length ? st.jobs[0].name : null;
      if (!S.ref) { var keep = ""; try { keep = localStorage.getItem("h3.lt.ref") || ""; } catch (e) { keep = ""; } S.ref = cur() && kindOf(cur()) !== "llm" ? jobRef(cur()) : keep || null; }
      // 3.523.0: the page was opened (again) while this job trains -> its run is followed
      var lv = root.H3TrainBar && H3TrainBar.running && H3TrainBar.running();
      if (lv && lv.job && lv.name === S.job && !S.runJob) { S.runJob = { id: lv.job, status: "running", log: [] }; follow(); }
      paint();
      loadDs();
      loadSets();
    });
  }
  function loadDs() {
    if (!S.job && !S.ref) { S.ds = []; S.chat = []; paintDs(); return Promise.resolve(); }
    if (S.job && kindOf(cur()) === "llm") return jget("/api/loratrain/chat/" + E(S.job)).then(function (d) { S.chat = Array.isArray(d) ? d : []; S.ds = []; paintDs(); paintTabs(); });
    if (!S.ref) { S.ds = []; paintDs(); paintTabs(); return Promise.resolve(); }
    var want = S.ref;
    return jget("/api/trainsets/files?ref=" + E(want)).then(function (d) { if (want !== S.ref) return; S.ds = Array.isArray(d) ? d : []; paintDs(); paintTabs(); paintSets(); });
  }
  function paint() {
    var st = S.st; if (!st || !$("ltBody")) return;
    var ic = { lora: "🎨", ckpt: "🧱", llm: "💬", vision: "👁" };
    $("ltJob").innerHTML = (st.jobs.length ? "" : '<option value="">- no jobs yet -</option>') + st.jobs.map(function (j) { var k = kindOf(j); return '<option value="' + esc(j.name) + '"' + (j.name === S.job ? " selected" : "") + ">" + (ic[k] || "") + " " + esc(j.name) + " (" + (k === "llm" ? (j.examples || 0) + " chats" : j.images + " pictures") + ")</option>"; }).join("");
    var a = st.aitk, u = st.unsloth || {}, ft = isFt(kindOf(cur()));
    // 2.601.0 (Tim: "if an addon/package/model has been installed change the button to reinstall" + "let the user know
    // the status next to the button and disable the button when download/install starts"): installed = ⟳ Reinstall;
    // while the install job runs the button is disabled with its status beside it (and this line is left alone)
    var eng = ft ? "Unsloth" : "ai-toolkit", ready = ft ? u.ready : a.ready;
    if (!(S.inst && S.inst.eng === eng && $("ltInstall"))) {
      var at = aitkText(a);
      $("ltAitk").innerHTML = (ft ? (ready ? '<span class="lok">' + eng + " ✓</span>" + (!u.convert ? ' <span class="lwarn">(no GGUF converter - ⟳ Reinstall)</span>' : "") : '<span class="lwarn">' + eng + " is not installed</span>")
          : '<span class="' + at.cls + '">' + esc(at.text) + "</span>")
        + (ft ? "" : ' <button class="ghost" id="ltAitkDir" type="button" title="An ai-toolkit you installed yourself (its own installer, run_windows.bat, an easy-install script…) - pick its folder (the one with run.py)">📁 Use my own…</button>'
          + (a.state === "broken" || a.state === "ready" ? ' <button class="ghost" id="ltAitkRe" type="button" title="Check again that it starts (after you fixed or updated it yourself)">⟳ Check again</button>' : ""))
        + ' <button class="ghost" id="ltInstall" type="button" title="' + (ft ? "A queue job: Unsloth in its own Python (uv, PyTorch for your card) + llama.cpp\'s GGUF converter (~8 GB)" : "A queue job: the ai-toolkit repo, its own Python with PyTorch for your card, its requirements (~10 GB)") + '">⚙ Install ' + eng + "</button>";
      if (window.H3Install) window.H3Install.set($("ltInstall"), !!ready);
      if ($("ltAitkDir")) $("ltAitkDir").onclick = function () {
        H3Ask.text("Use my own ai-toolkit", "Its folder - the one with run.py (empty = bitGen's own, next to the app)", a.dir || "").then(function (d) {
          if (d === null) return;
          jsend("POST", "/api/loratrain/aitk", { dir: d }).then(function (r) { if (r.error) say(r.error, "lbad"); else { say("ai-toolkit: " + (r.how || r.dir) + " - checking that it starts…", "lok"); load(); } });
        });
      };
      if ($("ltAitkRe")) $("ltAitkRe").onclick = function () { jsend("POST", "/api/loratrain/aitk/recheck", {}).then(function () { say("checking ai-toolkit again…", "lok"); load(); }); };
      if (!ft && a.state === "checking") { clearTimeout(S.pollAitk); S.pollAitk = setTimeout(function () { if (!S.inst) load(); }, 4000); }
      $("ltInstall").onclick = function () {
        var b = $("ltInstall"), en = ft ? "unsloth" : "aitoolkit";
        if (window.H3Install) window.H3Install.start(b, "Starting the " + eng + " install…"); else b.disabled = true;
        jsend("POST", "/api/loratrain/install", { engine: en }).then(function (j) {
          var id = j && (j.job && j.job.id || j.id);
          if (j.error || !id) { if (window.H3Install) window.H3Install.end(b, false, j.error || "could not start"); else b.disabled = false; say(j.error || "could not start", "lbad"); return; }
          say("⚙ installing " + eng + " - the full log is in the Queue (it takes a while)", "lok");
          S.inst = { eng: eng, id: id };
          if (window.H3Install) window.H3Install.job(b, id, { doing: "Installing " + eng + "…", done: eng + " installed", after: function () { S.inst = null; say(""); load(); } });   // 3.496.1: the "installing" line went on after the install ended
        });
      };
    }
    paintTabs(); paintForm(); paintRun();
  }
  /** 2.585.0: the preference pairs' line (Dataset) - the count and whether this job learns from them */
  function paintPrefInfo() {
    var pj = cur(); if (!$("ltPrefInfo") || !pj) return;
    $("ltPrefInfo").textContent = (pj.prefs || 0) + " pairs" + (pj.settings.objective && pj.settings.objective !== "sft" ? " - this job learns from them (" + pj.settings.objective.toUpperCase() + ")" : " - Job ▸ Learn from ▸ Preferences uses them");
  }
  function paintTabs() {
    paintPrefInfo();
    ["job", "dataset", "run"].forEach(function (t) { var b = document.querySelector('.ltd [data-ltab="' + t + '"]'); if (b) b.classList.toggle("on", S.tab === t); var p = $("ltP_" + t); if (p) p.classList.toggle("on", S.tab === t); });
    var b = document.querySelector('.ltd [data-ltab="dataset"]'); if (b) b.textContent = "Dataset (" + (S.job && kindOf(cur()) === "llm" ? S.chat.length : S.ds.length) + ")";
    // the picture tools vs the chat tools
    var llm = !!S.job && kindOf(cur()) === "llm";
    if ($("ltDsPics")) $("ltDsPics").style.display = llm ? "none" : "";
    if ($("ltDsChat")) $("ltDsChat").style.display = llm ? "" : "none";
    var vis = kindOf(cur()) === "vision";
    if ($("ltCap")) $("ltCap").textContent = vis ? "✨ Answer the empty ones" : "✨ Caption the empty ones";
    if ($("ltCap")) $("ltCap").title = vis ? "The vision model you have now writes a first answer (your instruction) for every picture without one - then correct them" : "The vision model writes a caption for every picture without one";
  }
  function opt(list, v) { return list.map(function (x) { var id = x.id != null ? x.id : x, lb = x.label != null ? x.label : x; return '<option value="' + esc(id) + '"' + (String(id) === String(v) ? " selected" : "") + ">" + esc(lb) + "</option>"; }).join(""); }
  function kindRow(k) {
    return '<label for="ltKind">Type</label><select id="ltKind" class="wide" title="What this job trains">' + opt(KINDS, k) + "</select>";
  }
  function preOpts(list, v) {
    var one = function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === v ? " selected" : "") + ">" + (p.rec ? "★ " : "") + (p.gated ? "🔒 " : "") + esc(p.label) + (p.vram_gb ? " - " + p.vram_gb + " GB" : "") + "</option>"; };
    var main = list.filter(function (p) { return !p.generic; }), more = list.filter(function (p) { return p.generic; });
    return main.map(one).join("") + (more.length ? '<optgroup label="More of ai-toolkit\'s own models">' + more.map(one).join("") + "</optgroup>" : "");
  }
  function paintForm() {
    var host = $("ltP_job"); if (!host || !S.st) return;
    var j = cur();
    if (!j) { host.innerHTML = '<div class="lnote">＋ New job to start: give it a name (letters, digits, _ -), then pick its Type - a picture LoRA, a checkpoint fine-tune, or a fine-tune of the assistant (LLM) or the vision model.</div>'; return; }
    var k = kindOf(j);
    if (isFt(k)) return paintFtForm(host, j, k);
    var s = j.settings, list = presetsOf(S.st, k), pre = list.find(function (p) { return p.id === s.preset; }) || list[0];
    var full = k === "ckpt";
    var res = [512, 768, 1024, 1280].map(function (r) { return '<label style="display:inline-flex;gap:3px;align-items:center;margin-right:8px"><input type="checkbox" data-res="' + r + '"' + (s.resolutions.indexOf(r) >= 0 ? " checked" : "") + ">" + r + "</label>"; }).join("");
    host.innerHTML = '<div class="lform">'
      + "<h5>Model</h5>" + kindRow(k)
      // 3.515.0 (Tim: "other loras should be able to be made too, not just character loras")
      + '<label for="ltSubj">It learns</label><select id="ltSubj" class="wide" title="What the pictures have in common. It decides what ✨ writes in the captions (the thing it learns is left out - that is the trigger word\'s job) and the sample prompts a job starts with">' + opt((S.st.subjects || []).concat([{ id: "", label: "Something else" }]), s.subject || "") + "</select>"
      + '<span></span><span class="lnote" id="ltSubjTip" style="grid-column:2/-1">' + esc((subjOf(s.subject) || {}).tip || "Pick what it learns: the captions and the sample prompts are made for it.") + "</span>"
      + '<label for="ltPre">Base model</label><select id="ltPre" class="wide">' + preOpts(list, s.preset) + "</select>"
      + '<span></span><span class="lnote ' + (S.st.gpu && S.st.gpu.vram_gb >= pre.vram_gb ? "lok" : "lwarn") + '" style="grid-column:2/-1">' + esc(fitText(pre, S.st.gpu)) + (pre.gated ? " · 🔒 gated: accept its licence on Hugging Face with your token's account" : "") + (pre.note ? "<br>" + esc(pre.note) : "") + "</span>"
      // 3.498.0 (Tim: "automatically download model file if not selected. add a model select button to the model input"): blank = ai-toolkit
      // downloads the base model itself on the first run; 📄 / 📂 = one on this PC
      + '<label for="ltPath">Model</label><div class="wide" style="display:flex;gap:6px;align-items:center"><input id="ltPath" style="flex:1" placeholder="blank = ' + esc(pre.repo || (pre.model || {}).name_or_path || "the base model") + ' - downloaded by itself on the first run" value="' + esc(s.model_path) + '" title="Blank: ai-toolkit downloads the base model from Hugging Face on the first run (🩺 Check says how big). Or a model on this PC - its folder (Hugging Face / diffusers layout) or a .safetensors file - or another Hugging Face repo">'
      + '<button type="button" class="ghost" id="ltPathFile" title="A model file on this PC (.safetensors)">📄 File…</button><button type="button" class="ghost" id="ltPathDir" title="A model folder on this PC (the Hugging Face / diffusers layout - model_index.json, transformer/, text_encoder/ …)">📂 Folder…</button>'
      + '<button type="button" class="ghost" id="ltPathClr" title="Back to the download"' + (s.model_path ? "" : ' style="display:none"') + '>✕</button></div>'
      + '<span></span><span class="lnote" id="ltPathNote" style="grid-column:2/-1">' + esc(s.model_path ? "a model of yours - nothing is downloaded for the base model" : "nothing picked: " + (pre.repo || "the base model") + " is downloaded by itself on the first run") + "</span>"
      + '<label for="ltTrig">Trigger word</label><input id="ltTrig" placeholder="' + (full ? "optional - a word that calls up what it learns" : "e.g. t1m_style (a made-up word)") + '" value="' + esc(s.trigger) + '">'
      + '<label title="On ▶ Start, every caption without it gets it in front"><input type="checkbox" id="ltTic"' + (s.trigger_in_captions ? " checked" : "") + "> into every caption</label><span></span>"
      + (full ? "<h5>Full fine-tune</h5>"
        + '<label><input type="checkbox" id="ltSwap"' + (s.param_swap ? " checked" : "") + "> Parameter swapping</label>"
        + '<span class="lnote">trains part of the weights each step - much less VRAM, slower (ai-toolkit, adafactor only)</span>'
        + '<label for="ltSwapF">Swapping factor</label><input id="ltSwapF" type="number" min="0.05" max="1" step="0.05" value="' + s.swap_factor + '" title="1.0 = every weight each step, lower = less VRAM">'
        + '<span class="lnote" style="grid-column:3/5">every weight of the model is trained: a NEW model (diffusion_models/trained), not an add-on - a small learning rate, fewer steps</span>'
        : "<h5>Network</h5>"
        + '<label for="ltRank">Rank (linear)</label><input id="ltRank" type="number" min="1" max="256" value="' + s.rank + '">'
        + '<label for="ltAlpha">Alpha</label><input id="ltAlpha" type="number" min="1" max="256" value="' + s.alpha + '">')
      + "<h5>Training</h5>"
      + '<label for="ltSteps">Steps</label><input id="ltSteps" type="number" min="50" max="100000" step="50" value="' + s.steps + '">'
      + '<label for="ltLr">Learning rate</label><input id="ltLr" type="number" min="0.000001" max="0.01" step="0.000001" value="' + s.lr + '">'
      + '<label for="ltBatch">Batch size</label><input id="ltBatch" type="number" min="1" max="16" value="' + s.batch + '">'
      + '<label for="ltOpt">Optimizer</label><select id="ltOpt"' + (full ? ' disabled title="a full fine-tune trains with adafactor"' : "") + ">" + opt(S.st.optimizers, s.optimizer) + "</select>"
      + '<label>Resolutions</label><div class="wide" id="ltRes">' + res + "</div>"
      + '<label for="ltDrop">Caption dropout</label><input id="ltDrop" type="number" min="0" max="0.5" step="0.01" value="' + s.caption_dropout + '">'
      + '<label><input type="checkbox" id="ltFlip"' + (s.flip ? " checked" : "") + "> flip pictures</label><span></span>"
      // 3.498.0 (Tim: "add option for cpu/ram offloading")
      + "<h5>Memory</h5>"
      + '<label title="ai-toolkit keeps parts of the model on the CPU while it loads and moves them to the card as they are needed"><input type="checkbox" id="ltLow"' + (s.low_vram ? " checked" : "") + "> Low VRAM (CPU offloading)</label>"
      + '<label style="grid-column:3/5"><input type="checkbox" id="ltQuant"' + (s.quantize ? " checked" : "") + "> Quantize the model (8-bit - less VRAM)</label>"
      + '<label title="' + (pre.offload ? "The model\'s layers wait in RAM and come to the card one at a time as they are needed - much less VRAM, slower; you need the RAM for them" : "ai-toolkit offers layer offloading only for some models - not this one (Low VRAM still helps)") + '"><input type="checkbox" id="ltOff"' + (s.layer_offload && pre.offload ? " checked" : "") + (pre.offload ? "" : " disabled") + "> RAM offloading (layers)</label>"
      + '<div style="grid-column:2/5;display:flex;gap:10px;align-items:center;flex-wrap:wrap" id="ltOffBox">'
      + (pre.offload ? '<label class="lnote" for="ltOffTr">transformer</label><input id="ltOffTr" type="number" min="0" max="100" step="5" value="' + s.offload_tr + '" style="width:64px"' + (s.layer_offload ? "" : " disabled") + '><span class="lnote">%</span>'
        + '<label class="lnote" for="ltOffTe">text encoder</label><input id="ltOffTe" type="number" min="0" max="100" step="5" value="' + s.offload_te + '" style="width:64px"' + (s.layer_offload ? "" : " disabled") + '><span class="lnote">% of the layers in RAM</span>'
        : '<span class="lnote">not offered for this model by ai-toolkit</span>') + "</div>"
      + "<h5>Saving and samples</h5>"
      + '<label for="ltSave">Save every (steps)</label><input id="ltSave" type="number" min="50" step="50" value="' + s.save_every + '">'
      + '<label for="ltKeep">Keep the last</label><div style="display:flex;gap:8px;align-items:center"><input id="ltKeep" type="number" min="1" max="100" value="' + s.keep + '" style="width:70px"' + (s.keep_all !== false && !full ? " disabled" : "") + ">"
      // 3.522.0 (Tim: "keep lora saves (lora_500) etc."): a full fine-tune's saves are whole models - 3 at most
      + (full ? '<span class="lnote">3 at most - each is a whole model</span>' : '<label title="Every numbered save stays on the disk - compare them in Run & samples and 💾 the one that suits. Off: ai-toolkit deletes all but the last ones as it goes"><input type="checkbox" id="ltKeepAll"' + (s.keep_all !== false ? " checked" : "") + "> keep every save</label>") + "</div>"
      + '<label for="ltSampEvery">Samples every</label><input id="ltSampEvery" type="number" min="0" step="50" value="' + s.sample_every + '" title="0 = no samples">'
      + "<span></span><span></span>"
      // 3.498.0 (Tim: "seperate the sample prompts into individual inputs, allow user to add , remove prompts")
      + '<label>Sample prompts</label><div class="wide" id="ltSPs">' + s.sample_prompts.map(function (p, i) { return spRow(p, (s.sample_refs || [])[i], pre.refs, j.name); }).join("")
      + '<button type="button" class="ghost" id="ltSPAdd" title="Another sample picture made with this prompt every Samples-every steps (8 at most)"' + (s.sample_prompts.length >= 8 ? " disabled" : "") + '>＋ Add a prompt</button><span class="lnote"> [trigger] = your trigger word' + (pre.refs && pre.refs.sample ? " · 🖼＋ = " + (pre.refs.first ? "the picture the clip starts from" : pre.refs.need ? "the picture to edit (needed)" : "reference pictures (up to " + pre.refs.sample + ")") : "") + "</span></div>"
      + '<label for="ltNotes">Notes</label><textarea id="ltNotes" class="wide" style="min-height:36px">' + esc(s.notes) + "</textarea>"
      + "</div>" + cfgBar(j, "📄 YAML", "ai-toolkit's own config - every key it knows works here");
    wireForm(host);
  }
  /* 3.507.0 (Tim: "for edit models allow user to add reference images to the prompt inputs"): the pictures beside each prompt */
  function refThumbs(refs, kind, job) {
    if (!kind || !kind.sample) return "";
    return (refs || []).slice(0, kind.sample).map(function (f) { return '<span class="lref" data-ref="' + esc(f) + '"><img alt="' + esc(f) + '" title="' + esc(f) + ' - click: see it" src="/api/loratrain/ref/' + E(job) + "/" + E(f) + '"><button type="button" data-refrm title="Take this picture off">✕</button></span>'; }).join("")
      + ((refs || []).length < kind.sample ? '<button type="button" class="ghost" data-refadd title="' + (kind.first ? "The picture this sample clip starts from" : "A picture this prompt works on - from the project's outputs or anywhere on this PC") + '">🖼＋</button>' : "");
  }
  function pickPics(title, multi) {
    if (!root.FileDialog || !FileDialog.open) { say("the Open dialog is not ready yet - try again in a moment", "lwarn"); return Promise.resolve([]); }
    return FileDialog.open({ mode: "file", multi: multi, key: "lt-ref", title: title, start: S.refAt || (S.st && S.st.outputs_dir) || undefined, filters: [{ label: "Pictures", exts: [".png", ".jpg", ".jpeg", ".webp"] }] })
      .then(function (r) { var p = r ? r.paths && r.paths.length ? r.paths : r.path ? [r.path] : [] : []; if (p[0]) S.refAt = String(p[0]).replace(/[\\/][^\\/]*$/, ""); return p; });
  }
  function rowRefs(row) { return [].slice.call(row.querySelectorAll("[data-ref]")).map(function (x) { return x.dataset.ref; }); }
  function setRowRefs(row, refs) { var k = curKind(); row.querySelector(".lrefs").innerHTML = refThumbs(refs, k, S.job); save(); }
  function curKind() { var j = cur(); if (!j) return null; var p = presetsOf(S.st, kindOf(j)).find(function (x) { return x.id === ($("ltPre") ? $("ltPre").value : j.settings.preset); }); return (p && p.refs) || null; }
  function spRow(p, refs, kind, job) { return '<div class="lsp" style="display:flex;gap:4px;margin-bottom:3px;align-items:center"><span class="lrefs">' + refThumbs(refs, kind, job) + '</span><input type="text" class="ltSP" style="flex:1" placeholder="e.g. [trigger] portrait, soft window light" value="' + esc(p || "") + '"><button type="button" class="ghost" data-sprm title="Remove this prompt">✕</button></div>'; }
  function paintFtForm(host, j, k) {
    var s = j.settings, list = presetsOf(S.st, k), pre = list.find(function (p) { return p.id === s.preset; }) || list[0];
    var full = s.method === "full";
    var mlab = { lora: "LoRA (16-bit) - merged into the model", qlora: "QLoRA (4-bit) - less VRAM", full: "Full fine-tune - every weight (≈4x the VRAM)" };
    host.innerHTML = '<div class="lform">'
      + "<h5>Model</h5>" + kindRow(k)
      + '<label for="ltPre">Base model</label><select id="ltPre" class="wide">' + preOpts(list, s.preset) + "</select>"
      + '<span></span><span class="lnote ' + (S.st.gpu && S.st.gpu.vram_gb >= pre.vram_gb ? "lok" : "lwarn") + '" style="grid-column:2/-1">' + esc(fitText(pre, S.st.gpu)) + " · " + esc(pre.licence || "") + (pre.note ? "<br>" + esc(pre.note) : "") + "</span>"
      + '<label for="ltPath">Model path</label><input id="ltPath" class="wide" placeholder="' + esc(pre.model) + ' (blank = this; a Hugging Face repo or a local folder)" value="' + esc(s.model_path) + '">'
      + '<label for="ltMethod">Method</label><select id="ltMethod" class="wide">' + opt(pre.methods.map(function (m) { return { id: m, label: mlab[m] || m }; }), s.method) + "</select>"
      // 2.585.0: what an LLM learns from - the answers you want (SFT) or your choices "this, not that" (DPO / ORPO)
      + (k === "llm" ? '<label for="ltObj">Learn from</label><select id="ltObj" class="wide" title="Examples = the chats in Dataset; Preferences = the pairs from 🔁 Compare LLMs (the reply you picked vs each one you did not)">'
        + opt([{ id: "sft", label: "Examples - the answers you want (SFT)" }, { id: "dpo", label: "Preferences - this, not that (DPO)" }, { id: "orpo", label: "Preferences - ORPO (no reference model, less VRAM)" }], s.objective || "sft") + "</select>"
        + (s.objective && s.objective !== "sft" ? '<label for="ltBeta">Beta</label><input id="ltBeta" type="number" min="0.01" max="1" step="0.01" value="' + (s.beta || 0.1) + '" title="how far it may move from the base model to prefer the picked replies - 0.1 is the usual; higher = stays closer to the base">'
          + '<span class="lnote" style="grid-column:3/5">' + (cur() && cur().prefs ? cur().prefs + " pairs" : "no pairs yet") + " - Dataset ▸ ⤒ From 🔁 Compare LLMs</span>" : "") : "")
      + (full ? "" : '<label for="ltRank">LoRA rank</label><input id="ltRank" type="number" min="1" max="256" value="' + s.rank + '"><label for="ltAlpha">Alpha</label><input id="ltAlpha" type="number" min="1" max="512" value="' + s.alpha + '">')
      + "<h5>Training</h5>"
      + '<label for="ltEpochs">Epochs</label><input id="ltEpochs" type="number" min="1" max="100" value="' + (s.epochs || 2) + '" title="times through every example">'
      + '<label for="ltMax">Max steps</label><input id="ltMax" type="number" min="0" max="1000000" value="' + s.max_steps + '" title="0 = the epochs decide">'
      + '<label for="ltLr">Learning rate</label><input id="ltLr" type="number" min="0.000001" max="0.01" step="0.000001" value="' + s.lr + '">'
      + '<label for="ltBatch">Batch size</label><input id="ltBatch" type="number" min="1" max="16" value="' + s.batch + '">'
      + '<label for="ltAcc">Gradient accumulation</label><input id="ltAcc" type="number" min="1" max="64" value="' + s.grad_accum + '">'
      + '<label for="ltSeq">Max length (tokens)</label><input id="ltSeq" type="number" min="256" max="32768" step="256" value="' + s.max_seq + '">'
      + '<label for="ltWarm">Warm-up steps</label><input id="ltWarm" type="number" min="0" max="10000" value="' + s.warmup + '">'
      + '<label for="ltSaveE">Checkpoint every</label><input id="ltSaveE" type="number" min="0" step="50" value="' + s.save_every + '" title="steps - 0 = only the end">'
      + "<h5>" + (k === "llm" ? "The assistant" : "The vision model") + "</h5>"
      + (k === "vision" ? '<label for="ltInstr">Instruction</label><textarea id="ltInstr" class="wide" placeholder="the question every picture answers">' + esc(s.instruction) + "</textarea>" : "")
      + '<label for="ltSys">System prompt</label><textarea id="ltSys" class="wide" placeholder="optional - who the model is, how it answers (added to every example)">' + esc(s.system) + "</textarea>"
      + '<label for="ltQ">Model file size</label><select id="ltQ">' + opt((S.st.quants || []).map(function (q) { return { id: q, label: q.toUpperCase() + (q === "q4_k_m" ? " (small, the usual)" : q === "q8_0" ? " (near-lossless)" : q === "f16" ? " (full size)" : "") }; }), s.quant) + "</select>"
      + '<span class="lnote" style="grid-column:3/5">' + (k === "llm" ? "the .gguf goes into the LLM folder" : "the .gguf + its mmproj go into the vision folder") + "</span>"
      + '<label for="ltNotes">Notes</label><textarea id="ltNotes" class="wide" style="min-height:36px">' + esc(s.notes) + "</textarea>"
      + "</div>" + cfgBar(j, "📄 Config", "Unsloth's run as JSON (scripts/ft_unsloth.py) - edit any value");
    wireForm(host);
    $("ltMethod").onchange = function () { save().then(function () { paint(); }); };
    if ($("ltObj")) $("ltObj").onchange = function () { save().then(function () { paint(); paintRun(); }); };
  }
  function cfgBar(j, label, hint) {
    return '<div class="lbar" style="margin-top:8px"><button type="button" id="ltSaveBtn">💾 Save</button><button type="button" class="ghost" id="ltYamlBtn">' + label + (j.custom_yaml ? " (yours)" : "") + "</button></div>"
      + '<div id="ltYaml" style="display:none;margin-top:6px"><textarea id="ltYamlTxt" spellcheck="false" style="width:100%;min-height:260px;font:11px/1.35 ui-monospace,monospace"></textarea>'
      + '<div class="lbar"><button type="button" class="ghost" id="ltYamlUse" title="Start with this instead of the one made from the form">✎ Use mine</button><button type="button" class="ghost" id="ltYamlReset">↺ Back to the generated one</button>'
      + '<span class="lnote">' + esc(hint) + "</span></div></div>";
  }
  function subjOf(id) { return (S.st.subjects || []).find(function (x) { return x.id === id; }) || null; }
  /** the sample prompts are still ones bitGen wrote (not yours) - then they follow what it learns */
  function ownSamples(l) { var k = JSON.stringify(l); return !l.length || k === JSON.stringify((S.st.defaults || {}).sample_prompts) || (S.st.subjects || []).some(function (x) { return JSON.stringify(x.samples) === k; }); }
  function wireForm(host) {
    if ($("ltSubj")) $("ltSubj").onchange = function () { var s = formSettings(), n = subjOf(s.subject), l = s.sample_prompts.filter(Boolean); if (n && ownSamples(l) && !s.sample_refs.some(function (x) { return x.length; })) s.sample_prompts = n.samples; postSettings(s).then(function () { paint(); }); };
    $("ltKind").onchange = function () { var s = formSettings(); s.kind = $("ltKind").value; s.preset = ""; s.steps = 0; s.lr = 0; s.method = ""; postSettings(s).then(function () { paint(); loadDs(); }); };
    $("ltPre").onchange = function () { save().then(function () { paint(); }); };
    // 3.498.0: 📄 / 📂 a model on this PC (bitGen's Open dialog), ✕ back to the download
    var pathSet = function (v) { $("ltPath").value = v || ""; save().then(function () { paint(); }); };
    var pick = function (mode) {
      if (!root.FileDialog || !FileDialog.open) { $("ltPath").focus(); say("type the model's path (a folder or a .safetensors file)", "lwarn"); return; }
      FileDialog.open({ mode: mode, multi: false, key: "lt-model", title: mode === "dir" ? "The model's folder" : "The model file",
        filters: mode === "dir" ? null : [{ label: "Models", exts: [".safetensors", ".ckpt", ".pt", ".bin", ".gguf"] }, { label: "All files", exts: [] }] })
        .then(function (r) { if (!r) return; var p = mode === "dir" ? r.path : (r.paths || [])[0] || r.path; if (p) pathSet(p); });
    };
    if ($("ltKeepAll")) $("ltKeepAll").addEventListener("change", function () { $("ltKeep").disabled = $("ltKeepAll").checked; });   // 3.522.0
    if ($("ltPathFile")) $("ltPathFile").onclick = function () { pick("file"); };
    if ($("ltPathDir")) $("ltPathDir").onclick = function () { pick("dir"); };
    if ($("ltPathClr")) $("ltPathClr").onclick = function () { pathSet(""); };
    if ($("ltPath")) $("ltPath").addEventListener("change", function () { save().then(function () { paint(); }); });
    if ($("ltOff")) $("ltOff").onchange = function () { ["ltOffTr", "ltOffTe"].forEach(function (id) { if ($(id)) $(id).disabled = !$("ltOff").checked; }); save(); };
    ["ltOffTr", "ltOffTe"].forEach(function (id) { if ($(id)) $(id).addEventListener("change", function () { save(); }); });
    // 3.498.0: the sample prompts one by one
    if ($("ltSPs")) {
      var sps = $("ltSPs");
      sps.addEventListener("click", function (e) {
        var row = e.target.closest(".lsp");
        if (row && e.target.hasAttribute("data-refadd")) {
          var room = curKind().sample - rowRefs(row).length;
          pickPics("Reference picture for this prompt", room > 1).then(function (p) { if (!p.length) return null; return jsend("POST", "/api/loratrain/ref/" + E(S.job), { paths: p.slice(0, room) }).then(function (r) { if (r.error) { say(r.error, "lbad"); return; } setRowRefs(row, rowRefs(row).concat(r.files)); }); });
          return;
        }
        if (row && e.target.hasAttribute("data-refrm")) { var gone = e.target.closest("[data-ref]"), all0 = [].slice.call(row.querySelectorAll("[data-ref]")); setRowRefs(row, rowRefs(row).filter(function (_f, i) { return all0[i] !== gone; })); return; }
        if (row && e.target.tagName === "IMG") { viewOne(e.target.src, e.target.alt); return; }
        if (e.target.hasAttribute("data-sprm")) { e.target.closest(".lsp").remove(); $("ltSPAdd").disabled = false; save(); }
      });
      sps.addEventListener("change", function (e) { if (e.target.classList.contains("ltSP")) save(); });
      $("ltSPAdd").onclick = function () {
        var n = sps.querySelectorAll(".ltSP").length; if (n >= 8) return;
        $("ltSPAdd").insertAdjacentHTML("beforebegin", spRow("", [], curKind(), S.job));
        var all = sps.querySelectorAll(".ltSP"); all[all.length - 1].focus();
        $("ltSPAdd").disabled = n + 1 >= 8;
      };
    }
    $("ltSaveBtn").onclick = function () { save().then(function (r) { if (r && !r.error) say("💾 saved", "lok"); }); };
    $("ltYamlBtn").onclick = function () {
      var box = $("ltYaml"); var on = box.style.display === "none"; box.style.display = on ? "" : "none";
      if (on) save().then(function () { return jget("/api/loratrain/yaml/" + E(S.job)); }).then(function (y) { $("ltYamlTxt").value = (y && y.yaml) || ""; });
    };
    $("ltYamlUse").onclick = function () { jsend("POST", "/api/loratrain/yaml/" + E(S.job), { yaml: $("ltYamlTxt").value }).then(function (r) { if (r.error) { say(r.error, "lbad"); return; } say("✎ yours is used at ▶ Start", "lok"); load(); }); };
    $("ltYamlReset").onclick = function () { jsend("POST", "/api/loratrain/yaml/" + E(S.job), { yaml: "" }).then(function () { return jget("/api/loratrain/yaml/" + E(S.job)); }).then(function (y) { $("ltYamlTxt").value = y.yaml || ""; say("↺ made from the form again"); load(); }); };
    host.querySelectorAll("input,select,textarea").forEach(function (el) { el.addEventListener("keydown", function (e) { e.stopPropagation(); }); });
  }
  function formSettings() {
    var j = cur(); if (!j || !$("ltPre")) return j ? Object.assign({}, j.settings) : null;
    var v = function (id) { return $(id) ? $(id).value : undefined; };
    var k = kindOf(j);
    if (isFt(k)) {
      return { name: j.name, kind: k, preset: v("ltPre"), model_path: v("ltPath"), method: v("ltMethod"), rank: $("ltRank") ? +v("ltRank") : j.settings.rank, alpha: $("ltAlpha") ? +v("ltAlpha") : j.settings.alpha,
        epochs: +v("ltEpochs"), max_steps: +v("ltMax"), lr: +v("ltLr"), batch: +v("ltBatch"), grad_accum: +v("ltAcc"), max_seq: +v("ltSeq"), warmup: +v("ltWarm"),
        save_every: +v("ltSaveE"), instruction: $("ltInstr") ? v("ltInstr") : "", system: v("ltSys"), quant: v("ltQ"), notes: v("ltNotes"),
        objective: $("ltObj") ? v("ltObj") : j.settings.objective, beta: $("ltBeta") ? +v("ltBeta") : j.settings.beta };
    }
    return { name: j.name, kind: k, subject: $("ltSubj") ? v("ltSubj") : j.settings.subject, preset: v("ltPre"), model_path: v("ltPath"), trigger: v("ltTrig"), trigger_in_captions: $("ltTic").checked,
      rank: $("ltRank") ? +v("ltRank") : j.settings.rank, alpha: $("ltAlpha") ? +v("ltAlpha") : j.settings.alpha, steps: +v("ltSteps"), lr: +v("ltLr"), batch: +v("ltBatch"), optimizer: v("ltOpt"),
      resolutions: [].slice.call(document.querySelectorAll("#ltRes input:checked")).map(function (c) { return +c.dataset.res; }),
      caption_dropout: +v("ltDrop"), flip: $("ltFlip").checked, low_vram: $("ltLow").checked, quantize: $("ltQuant").checked,
      layer_offload: $("ltOff") ? $("ltOff").checked : j.settings.layer_offload, offload_tr: $("ltOffTr") ? +v("ltOffTr") : j.settings.offload_tr, offload_te: $("ltOffTe") ? +v("ltOffTe") : j.settings.offload_te,
      param_swap: $("ltSwap") ? $("ltSwap").checked : false, swap_factor: $("ltSwapF") ? +v("ltSwapF") : 0.9,
      save_every: +v("ltSave"), keep: +v("ltKeep"), keep_all: $("ltKeepAll") ? $("ltKeepAll").checked : true, sample_every: +v("ltSampEvery"), sample_prompts: [].slice.call(document.querySelectorAll("#ltSPs .ltSP")).map(function (i) { return i.value.trim(); }),
      sample_refs: [].slice.call(document.querySelectorAll("#ltSPs .lsp")).map(rowRefs), notes: v("ltNotes") };
  }
  function postSettings(s) {
    var j0 = cur(); if (s && s.dataset === undefined && j0 && j0.name === s.name) s.dataset = j0.settings.dataset || "";   // 3.497.0: the Job form does not carry it
    return jsend("POST", "/api/loratrain/job", { settings: s }).then(function (r) { if (r.error) say(r.error, "lbad"); else { S.st.jobs = r.jobs; } return r; }); }
  function save() {
    var s = formSettings(); if (!s) return Promise.resolve(null);
    // a new base model starts from its own steps / learning rate
    var j = cur(); if (j && s.preset !== j.settings.preset) { s.steps = 0; s.lr = 0; s.method = ""; }
    if (j && isFt(s.kind) && (s.method !== j.settings.method || (s.objective || "sft") !== (j.settings.objective || "sft"))) s.lr = 0;   // 2.585.0: preferences want a smaller rate
    return postSettings(s);
  }
  /** ＋ New job (static/trainnew.js): its name, what it learns, its pictures - new ones go to datasets/<name> (3.515.0) */
  function newJob() {
    return Promise.resolve(loadSets()).then(function () { return H3TrainNew.ask({ subjects: S.st.subjects, sets: S.sets, open: S.ref, pickFolder: pickFolder }); }).then(function (o) {
      if (!o) return null;
      return (o.fresh ? jsend("POST", "/api/trainsets", { name: o.dataset.slice(3) }) : Promise.resolve({})).then(function (d) {
        if (d.error) { say(d.error, "lbad"); return null; }
        if (d.sets) S.sets = d.sets;
        return jsend("POST", "/api/loratrain/job", { settings: { name: o.name, subject: o.subject, dataset: d.ref || o.dataset } }).then(function (r) {
          if (r.error) { say(r.error, "lbad"); return null; }
          S.job = r.settings.name; S.st.jobs = r.jobs; S.tab = "job"; S.runJob = null; openSet(jobRef(cur())); paint();
          say("＋ " + S.job + " - pick its base model" + (cur().images ? "; it trains on " + setLabel(S.ref) + " (" + cur().images + ")" : ", then add pictures in Dataset - they go to " + S.ref.replace(/^ds:/, "datasets/")), "lok");
          return S.job;
        });
      });
    });
  }
  /** 3.497.0 (Tim: "no job yet + pictures should create a dataset not job"): ＋ Pictures… / 🖼 From the gallery / a drop with NO dataset
   *  open make a DATASET first (its name asked), then do what was clicked. (3.496.1 made a job.) */
  function withSet(fn) {
    if (S.ref) { fn(); return; }
    var ask = root.H3Panels && H3Panels.ask ? H3Panels.ask("New dataset", "Pictures go into a dataset - a name for it (letters, digits, spaces, . _ -). Any training job can then train on it.", "my_dataset") : Promise.resolve("my_dataset");
    Promise.resolve(ask).then(function (n) {
      if (!n) return;
      jsend("POST", "/api/trainsets", { name: n }).then(function (r) {
        if (r.error) { say(r.error, "lbad"); return; }
        S.sets = r.sets || S.sets; openSet(r.ref); say("📁 " + n + " - a new dataset", "lok"); fn();
      });
    });
  }
  /** the job's dataset ref ("" = its own folder -> job:<name>) */
  function jobRef(j) { return j ? (j.settings.dataset || "job:" + j.name) : null; }
  function setLabel(ref) { var x = (S.sets || []).find(function (t) { return t.ref === ref; }); return x ? x.label : ref && /^job:/.test(ref) ? "🎓 " + ref.slice(4) + " (the job's own pictures)" : ref ? ref.replace(/^ds:/, "📁 ").replace(/^dir:(.*)-[0-9a-f]{6}$/, "📂 $1").replace(/^aitk:/, "🧰 ") : "-"; }
  function loadSets() {
    return jget("/api/trainsets").then(function (r) {
      if (!r || r.error) return;
      S.sets = r.sets || []; S.caps = r.captioners || []; S.use = r.use || ""; S.aitkSets = r.aitk_sets || "";
      paintSets();
      jget("/api/trainsets/captioning").then(function (c) { if (c && c.busy && !S.capT) pollCap(); });
    });
  }
  /** 3.519.0 (Tim: "add folder select to dataset choice in lora creator so i can use a dataset from previously installed ai-toolkit"): a folder
   *  picked -> {refs, sets} | {error} | null (closed). An ai-toolkit's own folder = the datasets in it */
  function pickFolder() {
    if (!root.FileDialog || !FileDialog.open) return Promise.resolve({ error: "the Open dialog is not ready yet - try again in a moment" });
    return FileDialog.open({ mode: "dir", multi: false, key: "lt-set", title: "The dataset's folder (or an ai-toolkit: every dataset in it)", start: S.aitkSets || undefined }).then(function (r) {
      var p = r && (r.path || (r.paths || [])[0]); if (!p) return null;
      return jsend("POST", "/api/trainsets/folder", { path: p }).then(function (x) { if (!x.error) S.sets = x.sets; return x; });
    });
  }
  function openSet(ref) { if (ref !== S.ref) say(""); S.ref = ref || null; try { localStorage.setItem("h3.lt.ref", S.ref || ""); } catch (e) { /* private window */ } paintSets(); loadDs(); }
  function paintSets() {
    var sel = $("ltSet"); if (!sel) return;
    var list = (S.sets || []).slice();
    if (S.ref && !list.some(function (t) { return t.ref === S.ref; })) list.unshift({ ref: S.ref, label: setLabel(S.ref), count: S.ds.length });
    sel.innerHTML = (S.ref ? "" : '<option value="">- no dataset open -</option>') + list.map(function (t) { return '<option value="' + esc(t.ref) + '"' + (t.ref === S.ref ? " selected" : "") + ">" + esc(t.label) + " (" + (t.count || 0) + ")</option>"; }).join("");
    if ($("ltSetDel")) { $("ltSetDel").disabled = !(S.ref && /^(ds|dir):/.test(S.ref)); $("ltSetDel").title = S.ref && /^dir:/.test(S.ref) ? "Take this folder off the list (the folder itself is not touched)" : "Remove this dataset (its folder is moved into datasets/.removed - not deleted)"; }
    if ($("ltSetMove")) $("ltSetMove").style.display = S.ref && /^job:/.test(S.ref) ? "" : "none";   // 3.515.0
    if ($("ltSetRen")) $("ltSetRen").disabled = !(S.ref && /^ds:/.test(S.ref));   // 3.500.0: a character's / location's is named by it
    var j = cur(), note = "";
    if (j && kindOf(j) !== "llm") {
      var jr = jobRef(j);
      note = jr === S.ref ? "🎓 " + j.name + " trains on this dataset" : "🎓 " + j.name + " trains on " + setLabel(jr);
      $("ltSetUse").style.display = S.ref && jr !== S.ref ? "" : "none";
      $("ltSetUse").textContent = "Use this one for " + j.name;
    } else if ($("ltSetUse")) $("ltSetUse").style.display = "none";
    var here = (S.sets || []).find(function (t) { return t.ref === S.ref; });
    $("ltSetWhere").textContent = here && here.path ? here.path + " - used where it is: nothing is copied; a caption or picture changed here is changed in that folder" : "";
    $("ltSetNote").textContent = note;
    var u = $("ltUse");
    if (u) {
      var groups = {}, order = [];
      (S.caps || []).forEach(function (c) { var g = c.group || ""; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(c); });
      u.innerHTML = order.map(function (g) {
        var o = groups[g].map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === S.use ? " selected" : "") + (c.disabled ? " disabled" : "") + (c.note ? ' title="' + esc(c.note) + '"' : "") + ">" + esc(c.label) + "</option>"; }).join("");
        return g ? '<optgroup label="' + esc(g) + '">' + o + "</optgroup>" : o;
      }).join("");
      paintEyes();
    }
  }
  /** 3.511.0: the captioner picked is a chat model without its vision file -> ⬇ fetches it (lib/llmEyes.js) */
  function paintEyes(st) {
    var b = $("ltEyes"), c = (S.caps || []).find(function (x) { return x.id === ($("ltUse") || {}).value; }), need = c && c.get;
    if (!b) return;
    var busy = st ? st.busy : S.eyesT;
    b.style.display = need || busy ? "" : "none"; b.disabled = !!busy;
    b.textContent = busy ? "⬇ vision file " + (st && st.total ? Math.min(100, Math.floor(100 * st.got / st.total)) + " %" : "…") : need ? "⬇ Get its vision file (" + (need.size / 1e9).toFixed(1) + " GB)" : "";
    b.title = "This model can see pictures, but its vision file (mmproj) is not in the LLM folder yet";
    ["ltCap", "ltCapAll"].forEach(function (id) { if ($(id) && need) $(id).disabled = true; else if ($(id) && !S.capT) $(id).disabled = false; });
  }
  function getEyes() {
    var c = (S.caps || []).find(function (x) { return x.id === $("ltUse").value; }); if (!c || !c.get) return;
    jsend("POST", "/api/llmeyes/get", { file: c.get.file }).then(function (r) { if (r.error && !r.busy) { say(r.error, "lbad"); return; } eyesPoll(); });
  }
  function eyesPoll() {
    clearTimeout(S.eyesT);
    jget("/api/llmeyes/state").then(function (st) {
      if (st && st.busy) { S.eyesT = setTimeout(eyesPoll, 1000); paintEyes(st); return; }
      S.eyesT = null;
      if (st && st.error) say("✗ the vision file: " + st.error, "lbad"); else if (st && st.done) say("✓ " + st.file.replace(/(-\d{5}-of-\d{5})?\.gguf$/i, "") + " can see pictures now", "lok");
      loadSets();
    });
  }
  function delJob() {
    if (!S.job) return;
    var ok = typeof appConfirm === "function" ? appConfirm("Delete the job " + S.job + " - its dataset and checkpoints? (a LoRA / model already copied into ComfyUI or the LLM folder stays)") : Promise.resolve(confirm("Delete " + S.job + "?"));
    Promise.resolve(ok).then(function (y) { if (!y) return; jsend("DELETE", "/api/loratrain/job/" + E(S.job)).then(function () { S.job = null; load(); }); });
  }

  /* ---- dataset */
  function paintChat() {
    var host = $("ltChatList"); if (!host) return;
    var shown = S.chat.slice(0, 200);
    host.innerHTML = shown.length ? shown.map(function (c, i) {
      return '<div class="lchat" data-ci="' + i + '"><button class="ghost lx" type="button" data-crm title="Remove this example">✕</button>' + c.messages.map(function (m, t) {
        return '<div class="lturn"><b>' + (m.role === "user" ? "They ask" : m.role === "assistant" ? "It answers" : "System") + '</b><textarea data-ct="' + t + '" placeholder="' + (m.role === "user" ? "the question / the request" : "the answer you want") + '">' + esc(m.content) + "</textarea></div>";
      }).join("") + '<button type="button" class="ghost" data-cturn style="margin-top:3px;font-size:.66rem">＋ a follow-up turn</button></div>';
    }).join("") + (S.chat.length > 200 ? '<div class="lnote">showing the first 200 of ' + S.chat.length + " - ⤓ chat.jsonl has them all</div>" : "")
      : '<div class="lnote">No examples yet - ＋ Example, or ⤒ Import a JSONL / CSV.</div>';
    var n = S.chat.length, turns = S.chat.reduce(function (a, c) { return a + c.messages.filter(function (m) { return m.role === "assistant"; }).length; }, 0);
    if ($("ltChatInfo")) $("ltChatInfo").textContent = n + " examples · " + turns + " answers";
    paintPrefInfo();
    if ($("ltChatDl")) $("ltChatDl").href = S.chat.length > 1500 && S.job ? "/api/loratrain/chat/" + E(S.job) + "?file=1" : "data:application/x-ndjson;charset=utf-8," + encodeURIComponent(chatToJsonl(S.chat));
  }
  function saveChat() {
    clearTimeout(S.chatT);
    S.chatT = setTimeout(function () {
      fetch("/api/loratrain/chat/" + E(S.job) + "/import?replace=1&file=chat.jsonl", { method: "POST", headers: { "Content-Type": "text/plain" }, body: chatToJsonl(S.chat) })
        .then(function (r) { return r.json(); }).then(function (r) { if (r.error) say(r.error, "lbad"); else { say("💾 " + r.examples + " examples saved", "lok"); var j = cur(); if (j) j.examples = r.examples; paintTabs(); } });
    }, 500);
  }
  function fileUrl(d) { return "/api/trainsets/file?ref=" + E(S.ref) + "&file=" + E(d.file) + "&s=" + d.size; }
  /** 3.497.0 (Tim: "when user clicks the picture show it in the picture preview dialog"): the Gallery's preview (lbOpen), ‹ › through the dataset */
  function viewOne(url, name) { if (typeof root.lbOpen === "function") root.lbOpen([{ url: url, kind: "image", name: name }], 0); else root.open(url, "_blank"); }
  function view(file) {
    var items = S.ds.map(function (d) { return { url: fileUrl(d), kind: /\.(mp4|mov|webm|mkv)$/i.test(d.file) ? "video" : "image", name: d.file + (d.caption ? " - " + d.caption.slice(0, 80) : "") }; });
    var i = Math.max(0, S.ds.findIndex(function (d) { return d.file === file; }));
    if (typeof root.lbOpen === "function") root.lbOpen(items, i); else root.open(items[i].url, "_blank");
  }
  function paintDs() {
    if (kindOf(cur()) === "llm") { paintChat(); return; }
    var host = $("ltDsGrid"); if (!host) return;
    if (!S.ref) { host.innerHTML = '<div class="lnote">Open a dataset above, or ＋ Pictures… - it makes a new dataset first (any training job can then train on it).</div>'; $("ltDsInfo").textContent = ""; return; }
    var vis = kindOf(cur()) === "vision", ck = cur() && !isFt(kindOf(cur())) ? curKind() : null, bk = ck && ck.data ? ck : null;   // 3.507.0: an edit model's before pictures
    if ($("ltBefAll")) $("ltBefAll").style.display = bk ? "" : "none";
    host.innerHTML = S.ds.length ? S.ds.map(function (d) {
      var src = fileUrl(d);
      return '<div class="lim" data-file="' + esc(d.file) + '">' + (/\.(mp4|mov|webm|mkv)$/i.test(d.file) ? '<video muted loop preload="metadata" src="' + src + '" data-view title="a clip - a video model trains on it with its sound · click: see it in the preview"></video>' : '<img loading="lazy" alt="" src="' + src + '" data-view title="Click: see it in the preview">')
        + '<button class="ghost lx" type="button" data-rm title="Take it out of the dataset">✕</button>'
        + (bk && !/\.(mp4|mov|webm|mkv)$/i.test(d.file) ? '<div class="lbef">' + (d.before || []).map(function (b, i) { return '<span class="lref" data-slot="' + (i + 1) + '"><img alt="before" title="before' + (bk.data > 1 ? " " + (i + 1) : "") + ' - click: see it" src="/api/trainsets/before?ref=' + E(S.ref) + "&file=" + E(d.file) + "&slot=" + (i + 1) + "&v=" + E(b) + '"><button type="button" data-befrm title="Take this before picture off">✕</button></span>'; }).join("")
          + ((d.before || []).length < bk.data ? '<button type="button" class="ghost' + (bk.need && !(d.before || []).length ? " lbad" : "") + '" data-befadd title="The picture the edit starts from - the picture above is the result, the caption says what to do">＋ before</button>' : "") + "</div>" : "")
        + '<textarea data-cap placeholder="' + (vis ? "the answer the vision model should give for this picture" : bk && bk.need ? "the instruction - what turns the before picture into this one, e.g. make it night" : "caption - what is in the picture (the trigger word is added at ▶ Start)") + '">' + esc(d.caption) + "</textarea></div>";
    }).join("") : '<div class="lnote" style="grid-column:1/-1">' + (vis ? "No pictures yet. Add pictures and write, under each, the answer you want for the job's instruction (Job tab) - 50-500 pictures teach a captioning style." : "No pictures yet. 10-30 varied pictures of the subject / style (different angles, light, backgrounds) train best.") + "</div>";
    var nc = S.ds.filter(function (d) { return !d.caption.trim(); }).length;
    $("ltDsInfo").textContent = S.ds.length + " pictures" + (nc ? " · " + nc + " without a caption" : " · all captioned") + (bk && S.ds.length ? " · " + S.ds.filter(function (d) { return (d.before || []).length; }).length + " with a before picture" + (bk.need ? " (every one needs it)" : "") : "");
  }
  /** 3.496.1: what the dataset takes as it is (the server: png / jpg / webp / clips); a .jfif is a JPEG under another name; other
   *  pictures the browser can draw (bmp, gif, avif, ico, tif on some systems) become PNG; anything else -> its reason */
  var TAKE = /\.(png|jpe?g|webp|mp4|mov|webm|mkv)$/i, JPEGNAME = /\.(jfif|jpe|pjpeg|pjp)$/i;
  function prepFile(f) {
    if (TAKE.test(f.name)) return Promise.resolve({ file: f, name: f.name });
    if (JPEGNAME.test(f.name)) return Promise.resolve({ file: f, name: f.name.replace(JPEGNAME, ".jpg") });
    if (!/^image\//.test(f.type) && !/\.(bmp|gif|avif|ico|tiff?|heic|heif)$/i.test(f.name)) return Promise.resolve({ why: "not a picture or a clip" });
    if (typeof createImageBitmap !== "function") return Promise.resolve({ why: "this picture type cannot be read here - save it as PNG or JPG" });
    return createImageBitmap(f).then(function (bm) {
      var c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
      c.getContext("2d").drawImage(bm, 0, 0);
      return new Promise(function (res) { c.toBlob(function (bl) { res(bl ? { file: bl, name: f.name.replace(/\.[^.]+$/, "") + ".png", conv: true } : { why: "could not be turned into a PNG" }); }, "image/png"); });
    }, function () { return { why: "this picture type cannot be read here - save it as PNG or JPG" }; });
  }
  function uploadFiles(files) {
    var list = [].slice.call(files || []), i = 0, added = 0, conv = 0, bad = [];
    if (!list.length) return;
    var next = function () {
      if (i >= list.length) {
        say((added ? "＋ " + added + " added" + (conv ? " (" + conv + " turned into PNG)" : "") : "nothing added") + (bad.length ? " · ✗ " + bad.join(" · ") : ""), bad.length ? (added ? "lwarn" : "lbad") : "lok");
        loadDs(); loadSets(); load(); return;
      }
      var f = list[i++]; say("adding " + f.name + " (" + i + " / " + list.length + ")");
      prepFile(f).then(function (p) {
        if (!p.file) { bad.push(f.name + ": " + p.why); return next(); }
        return fetch("/api/trainsets/add?ref=" + E(S.ref) + "&file=" + E(p.name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: p.file })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok && j.file) { added++; if (p.conv) conv++; } else bad.push(f.name + ": " + (j.error || "HTTP " + r.status)); }); },
            function (e) { bad.push(f.name + ": " + ((e && e.message) || "could not send")); })
          .then(next);
      });
    };
    next();
  }
  function pickGallery() {
    var box = $("ltPick");
    if (box.style.display !== "none") { box.style.display = "none"; return; }
    box.style.display = ""; box.innerHTML = '<div class="lnote">reading the gallery…</div>';
    jget("/api/outputs?kind=images").then(function (list) {
      var files = (Array.isArray(list) ? list : (list.files || [])).filter(function (f) { return /\.(png|jpe?g|webp)$/i.test(f.name); }).slice(0, 300);
      box.innerHTML = '<div class="lbar"><b>🖼 From the gallery</b><span class="lnote">' + files.length + " pictures</span><button type=\"button\" id=\"ltPickAdd\">＋ Add the ticked ones</button><button type=\"button\" class=\"ghost\" id=\"ltPickClose\">Close</button></div>"
        + '<div class="lgrid">' + files.map(function (f) { return '<label><img loading="lazy" alt="" src="/outputs/' + E(f.name) + '"><span><input type="checkbox" data-pick="' + esc(f.name) + '"> ' + esc(f.name) + "</span></label>"; }).join("") + "</div>";
      $("ltPickClose").onclick = function () { box.style.display = "none"; };
      $("ltPickAdd").onclick = function () {
        var names = [].slice.call(box.querySelectorAll("[data-pick]:checked")).map(function (c) { return c.dataset.pick; });
        if (!names.length) return;
        jsend("POST", "/api/trainsets/from", { ref: S.ref, names: names }).then(function (r) { say(r.error || "＋ " + (r.added || []).length + " picture(s) from the gallery", r.error ? "lbad" : "lok"); box.style.display = "none"; loadDs(); loadSets(); load(); });
      };
    });
  }
  /** ✨ 3.497.0: the captioner picked in the dropdown, ⏹ Stop while it runs; a job that trains on this dataset gives its trigger word */
  function autoCaption(all) {
    if (!S.ref) { say("open a dataset first", "lwarn"); return; }
    var j = cur(), job = j && jobRef(j) === S.ref ? j.name : "";
    jsend("POST", "/api/trainsets/autocaption", { ref: S.ref, overwrite: !!all, use: $("ltUse") ? $("ltUse").value : "", job: job }).then(function (r) {
      if (r.error) { say(r.error, "lbad"); return; }
      if (!r.total) { say(all ? "no pictures to caption" : "every picture has a caption already - ✨ all writes them again", "lok"); return; }
      pollCap();
    });
  }
  function pollCap() {
    clearTimeout(S.capT);
    jget("/api/trainsets/captioning").then(function (c) {
      var busy = !!(c && c.busy);
      if ($("ltCapStop")) { $("ltCapStop").style.display = busy ? "" : "none"; $("ltCapStop").disabled = !!c.stop; $("ltCapStop").textContent = c.stop ? "⏹ stopping…" : "⏹ Stop"; }
      ["ltCap", "ltCapAll"].forEach(function (id) { if ($(id)) $(id).disabled = busy; });
      if (busy) {
        say("✨ captioning " + c.done + " / " + c.total + " with " + (c.label || "Auto") + (c.current ? " · " + c.current : "") + (c.stop ? " · stopping after this one" : "") + (c.error ? " · " + c.error : ""), c.error ? "lwarn" : "");
        if (c.ref === S.ref && c.done && c.done % 3 === 0) loadDs();
        S.capT = setTimeout(pollCap, 1200);
      } else {
        S.capT = null;
        if (c && c.total) say((c.stopped ? "⏹ stopped - " : "✨ ") + c.done + " of " + c.total + " captioned" + (c.error ? " - " + c.error : ""), c.error ? "lwarn" : "lok");
        loadDs(); loadSets();
      }
    });
  }

  /* ---- run */
  /* 3.504.0 (Tim: "lora started and crashed, no log" + "the entire app crashed"): the last run's log, kept on the disk */
  function lastRun(l, live, name) {
    if (!l || live) return "";
    var o = S.st.orphan, on = o && o.name === name && !l.ended;
    clearTimeout(S.orphT); if (o) S.orphT = setTimeout(function () { jget("/api/loratrain").then(function (st) { if (st && Array.isArray(st.jobs)) { var n0 = ((cur() || {}).run || {}).samples; S.st = st; var n1 = ((cur() || {}).run || {}).samples; if (n0 && n1 && n1.length > n0.length && typeof root.refreshGallery === "function") root.refreshGallery(); paintRun(); } }); }, 5000);
    var how = on ? '<span class="lok">still training - bitGen was restarted, the run went on</span> <button type="button" class="ghost" id="ltOrphStop">⏹ Stop it</button>' : !l.ended ? '<span class="lbad">cut off - bitGen or the PC went down while it trained; the last lines say where it was</span>' : l.code ? '<span class="lbad">stopped (exit ' + l.code + ")</span>" : '<span class="lok">finished</span>';
    return '<div id="ltLast" style="margin-top:6px"><b>Last run</b> <span class="lnote">' + esc(l.when ? new Date(l.when).toLocaleString() : "") + "</span> " + how
      + ' <a class="ghost" id="ltLogGet" href="/api/loratrain/log/' + E(name) + '" download="' + esc(name) + '-log.txt">⤓ The whole log</a>'
      + '<div class="llog">' + esc(l.lines.slice(-14).join("\n") + (l.app && l.app.length ? "\n--- the app ---\n" + l.app.join("\n") : "")) + "</div></div>";
  }
  function paintRun() {
    var host = $("ltP_run"); if (!host || !S.st) return;
    var j = cur();
    if (!j) { host.innerHTML = '<div class="lnote">Pick or make a job first.</div>'; return; }
    var r = j.run || {}, k = kindOf(j), ft = isFt(k), rj = S.runJob;
    var pref = k === "llm" && j.settings.objective && j.settings.objective !== "sft";    // 2.585.0: DPO / ORPO learn from the pairs
    var a = ft ? (S.st.unsloth || {}) : S.st.aitk, have = k === "lora" || k === "ckpt" ? j.images : pref ? (j.prefs || 0) : j.examples;
    var eng = ft ? "Unsloth" : "ai-toolkit", what = pref ? "preference pairs (" + j.settings.objective.toUpperCase() + ")" : k === "llm" ? "chats" : k === "vision" ? "pictures with an answer" : "pictures";
    var live = rj && (rj.status === "running" || rj.status === "queued");
    var lines = rj ? (root.H3Prog ? H3Prog.fold(rj.log || []) : rj.log || []).slice(-14) : [];   // 3.506.0: the step line stays one line
    var prog = rj && rj.progress ? rj.progress : null;
    host.innerHTML = '<div class="lbar"><button type="button" id="ltStart"' + (a.ready && have && !live ? "" : " disabled") + ' title="' + esc(!a.ready ? "Install " + eng + " first" : !have ? "Add " + what + " first" : "Queue the training run") + '">▶ Start ' + (k === "lora" ? "training" : "the fine-tune") + "</button>"
      + (ft ? "" : '<button type="button" class="ghost" id="ltCheck" title="Asks the installed ai-toolkit itself: does it start, does it accept this job\'s settings and know this model, can the weights be downloaded with your token (gated ones need their licence accepted), is there room on the disk, is the dataset captioned - before a run that may download tens of GB"' + (a.ready ? "" : " disabled") + ">🩺 Check</button>")
      + (!ft && !live && (r.checkpoints || []).length ? '<button type="button" class="ghost" id="ltFresh" title="Train from step 0 - the last run\'s saves (checkpoints, optimizer state) are moved into output/.old">🧹 Start fresh</button>' : "")
      + (live ? '<button type="button" class="ghost" id="ltStop">⏹ Stop</button>' : "")
      + '<a class="ghost" href="/api/loratrain/export/' + E(j.name) + '" download style="text-decoration:none;padding:3px 8px;border:1px solid var(--line,#444);border-radius:5px;color:inherit" title="config.yaml + the dataset as a .zip - run it with ai-toolkit on another machine (a RunPod pod)">⤓ Export job</a>'
      + '<span class="lnote">' + esc((ft ? (j.settings.max_steps ? j.settings.max_steps + " steps" : j.settings.epochs + " epochs") + " · " + j.settings.method : j.settings.steps + " steps") + " · " + have + " " + what + (k === "llm" ? "" : " in " + setLabel(jobRef(j))) + " · " + ((presetsOf(S.st, k).find(function (p) { return p.id === j.settings.preset; }) || {}).label || "")) + "</span></div>"
      + (k === "llm" ? "" : '<div class="lnote" style="margin-top:4px">It trains on these:</div><div id="ltTrainOn" title="The pictures of ' + esc(setLabel(jobRef(j))) + ' - change them in the Dataset tab"></div>')
      + (S.checks && S.checks[j.name] ? '<div class="lchecks" style="margin-top:6px">' + (S.checks[j.name].busy ? '<span class="lnote">🩺 asking ai-toolkit… (it loads PyTorch first - a few seconds)</span>'
        : checkLines(S.checks[j.name]).map(function (l) { return '<div class="' + l.cls + '">' + esc(l.text) + "</div>"; }).join("")) + "</div>" : "")
      + (rj ? '<div style="margin-top:6px"><b>' + esc(rj.status) + "</b> " + esc(stepText(prog ? { step: prog.step, total: prog.total } : null)) + (lossOf(lines) != null ? " · loss " + lossOf(lines) : "")
        + '<div class="lprog"><i style="width:' + (prog && prog.pct != null ? prog.pct : rj.status === "done" ? 100 : 0) + '%"></i></div><div class="llog">' + esc(lines.join("\n")) + "</div></div>" : "")
      + (r.installed ? '<div class="lok" style="margin-top:6px">' + esc(doneText(k, r.installed)) + (ft ? "" : ' - <a href="#" id="ltOpenMm">🧩 the Model manager</a>') + "</div>" : "")
      + lastRun(r.last, live, j.name)
      + (k === "lora" && r.installed ? '<div class="lbake" id="ltBake"><b>⧉ Bake into a new checkpoint</b> <span class="lnote">the LoRA merged into its base model for good - a new model file, any card (ComfyUI does it)</span>'
        + '<div class="lbar" style="margin-top:4px"><label for="ltBBase">Base</label><select id="ltBBase"><option value="">reading ComfyUI\'s models…</option></select>'
        + '<label for="ltBStr">Strength</label><input id="ltBStr" type="number" min="-2" max="2" step="0.05" value="1" style="width:70px">'
        + '<label for="ltBOut">Name</label><input id="ltBOut" value="' + esc(j.name + "_merged") + '" style="width:160px"><button type="button" id="ltBGo"' + (live ? " disabled" : "") + ">" + (live && (rj.params || {}).mode === "lora_merge" ? "⧉ baking…" : "⧉ Bake") + '</button></div></div>' : "")
      + (k === "lora" && root.H3LoraSaves ? '<div id="ltSavesAt"></div>' : "")   // 3.522.0
      + (k !== "lora" && r.checkpoints && r.checkpoints.length ? '<div class="lnote" style="margin-top:6px">checkpoints: ' + esc(r.checkpoints.join(", ")) + "</div>" : "")
      + (r.samples && r.samples.length ? '<div style="margin-top:6px"><b>Samples</b> <span class="lnote">(newest last)</span>' + ((j.settings.sample_refs || []).some(function (x) { return x && x.length; }) && ((presetsOf(S.st, k).find(function (p) { return p.id === j.settings.preset; }) || {}).refs || {}).sample ? ' <span class="lwarn" id="ltSampRefs">⚠ made with the prompts\' own reference pictures - they look like those. To see what the LoRA learned, take the pictures off the sample prompts (Job)</span>' : "") + '<div class="lsamp">' + r.samples.slice(-24).map(function (f) {
        return /\.(mp4|webm)$/i.test(f) ? '<video src="/api/loratrain/sample/' + E(j.name) + "/" + E(f) + '" muted loop controls></video>' : '<img loading="lazy" alt="' + esc(f) + '" title="' + esc(f) + '" src="/api/loratrain/sample/' + E(j.name) + "/" + E(f) + '">';
      }).join("") + "</div></div>" : "");
    paintTrainOn(j, k);
    if ($("ltSavesAt")) root.H3LoraSaves.mount($("ltSavesAt"), j.name, { live: live || !!(S.st.orphan && S.st.orphan.name === j.name), say: say, key: (r.checkpoints || []).join() + "|" + (r.samples || []).length + "|" + ((r.last || {}).ended || "") });
    var lg = host.querySelectorAll(".llog"); for (var li = 0; li < lg.length; li++) lg[li].scrollTop = lg[li].scrollHeight;   // the newest line in view
    var startRun = function (fresh) {
      // 3.503.0: a save that failed stops here with ITS reason (it went on, and the start's own answer hid it)
      say("▶ starting…");
      save().then(function (sv) { if (sv && sv.error) return { error: "not started - the job's settings were not saved: " + sv.error }; return jsend("POST", "/api/loratrain/start/" + E(j.name) + (fresh ? "?fresh=1" : "")); }).then(function (res) {
        if (res.error) { say(res.error, "lbad"); return; }
        // 3.498.0: what happened to the last run's saves (lib/trainRun.js) - carried on, or moved aside and started at step 0
        var how = res.continued ? " - carries on from its last save" : (res.notes || []).some(function (n) { return /moved aside/.test(n); }) ? " - from step 0 (the last run's saves were moved aside)" : "";
        S.runJob = res.job; if ((cur() || {}).run) cur().run.samples = [];   // 3.508.0: the last run's samples go at once
        say("▶ queued - " + (res.custom_yaml ? "with your YAML" : "the config made from the form") + how, "lok"); follow(); paintRun();
      });
    };
    if ($("ltOrphStop")) $("ltOrphStop").onclick = function () { jsend("POST", "/api/loratrain/orphan/stop").then(load); };
    if ($("ltStart")) $("ltStart").onclick = function () { startRun(false); };
    if ($("ltFresh")) $("ltFresh").onclick = function () {
      var c = root.H3Ask && H3Ask.ok ? H3Ask.ok("Start " + j.name + " from step 0? The last run's saves (its LoRA checkpoints and optimizer state) are moved into output/.old - not deleted.", "🧹 Start fresh") : Promise.resolve(true);
      Promise.resolve(c).then(function (ok) { if (ok) startRun(true); });
    };
    if ($("ltCheck")) $("ltCheck").onclick = function () {
      S.checks = S.checks || {};
      var nm = j.name;
      S.checks[nm] = { busy: true }; paintRun();
      save().then(function () { return jsend("POST", "/api/loratrain/check/" + E(nm)); }).then(function (r) {
        S.checks[nm] = r && r.checks ? r : { checks: [{ level: "bad", what: "the check", detail: (r && r.error) || "no answer" }] };
        say(r && r.ok ? "🩺 ready to train" : "🩺 something to fix first - see the ✗ lines", r && r.ok ? "lok" : "lbad"); paintRun();
      });
    };
    if ($("ltStop")) $("ltStop").onclick = function () { jsend("POST", "/api/jobs/" + E(rj.id) + "/cancel").then(function () { follow(); }); };
    if ($("ltOpenMm")) $("ltOpenMm").onclick = function (e) { e.preventDefault(); if (root.H3ModelMgr) { H3ModelMgr.show(true); H3ModelMgr.load(true); } };
    if ($("ltBake")) paintBake(j);
  }
  /** 3.514.0: the pictures ▶ Start trains on, seen before it starts (another job's or an old dataset was easy to miss) */
  function paintTrainOn(j, k) {
    var h = $("ltTrainOn"), ref = jobRef(j); if (!h || k === "llm") return;
    var draw = function (l) { if (!$("ltTrainOn")) return; $("ltTrainOn").innerHTML = l.slice(0, 14).map(function (d) { var u = "/api/trainsets/file?ref=" + E(ref) + "&file=" + E(d.file) + "&s=" + d.size; return d.kind === "video" ? '<video src="' + u + '" muted title="' + esc(d.file) + '"></video>' : '<img loading="lazy" src="' + u + '" title="' + esc(d.file) + '" alt="' + esc(d.file) + '">'; }).join("") + (l.length > 14 ? '<span class="lnote">+ ' + (l.length - 14) + "</span>" : ""); };
    var key = ref + "|" + j.images; if (S.trainOn && S.trainOn.key === key) { draw(S.trainOn.l); return; }
    jget("/api/trainsets/files?ref=" + E(ref)).then(function (l) { if (!Array.isArray(l)) return; S.trainOn = { key: key, l: l }; draw(l); });
  }
  /** ⧉ bake: ComfyUI's checkpoints + diffusion models, the LoRA's own family first */
  function paintBake(j) {
    var fill = function (list) {
      var sel = $("ltBBase"); if (!sel) return;
      var fam = ((presetsOf(S.st, "lora").find(function (p) { return p.id === j.settings.preset; }) || {}).family || "").toLowerCase();
      var same = function (m) { return String(m.family || "").toLowerCase() === fam ? 1 : 0; };
      var sorted = list.slice().sort(function (x, y) { return same(y) - same(x) || (x.compressed ? 1 : 0) - (y.compressed ? 1 : 0) || String(x.name).localeCompare(String(y.name)); });
      sel.innerHTML = sorted.length ? sorted.map(function (m) { return '<option value="' + esc(m.cat + "|" + m.name) + '">' + (same(m) ? "★ " : "") + esc(m.name) + " (" + (m.cat === "checkpoints" ? "checkpoint" : "diffusion model") + (m.family ? ", " + m.family : "") + (m.format ? ", " + m.format + (m.compressed ? " compressed" : "") : "") + ")</option>"; }).join("")
        : '<option value="">no checkpoints / diffusion models in ComfyUI yet</option>';
    };
    if (S.bases) fill(S.bases); else jget("/api/loratrain/bases").then(function (l) { S.bases = Array.isArray(l) ? l : []; fill(S.bases); });
    $("ltBGo").onclick = function () {
      var v = $("ltBBase").value; if (!v) { say("pick the base model it was trained for", "lwarn"); return; }
      var cut = v.indexOf("|");
      jsend("POST", "/api/loratrain/merge/" + E(j.name), { cat: v.slice(0, cut), base: v.slice(cut + 1), strength: +$("ltBStr").value || 1, out: $("ltBOut").value })
        .then(function (r) { if (r.error) { say(r.error, "lbad"); return; } S.runJob = r.job; S.bases = null; say("⧉ baking - follow it here or in the Queue", "lok"); follow(); paintRun(); });
    };
  }
  /* 3.507.0: how it ended, in the message line - it went on saying "baking" in green over a failed job */
  function endWords(d) {
    if (!d || !d.status) return;
    var bake = (d.params || {}).mode === "lora_merge", what = bake ? "⧉ the bake" : "the run";
    if (d.status === "done") { say(bake ? "⧉ baked - the new checkpoint is in ComfyUI's models" : "✓ finished", "lok"); return; }
    if (d.status === "cancelled") { say(what + " was stopped", "lwarn"); return; }
    var l = (d.log || []).filter(function (x) { return x.trim() && !/^\[(power|bitgen-studio|memory)\]/.test(x); }).pop() || "";
    say("✗ " + what + " failed" + (l ? " - " + l.replace(/^\[\w+\] /, "") : ""), "lbad");
  }
  function follow() {
    clearTimeout(S.timer);
    if (!S.runJob) return;
    jget("/api/jobs/" + E(S.runJob.id) + "?log_from=0").then(function (d) {
      var had = (S.runJob && S.runJob.gallery) || 0;
      if (d && d.id) S.runJob = d;
      // 3.508.0: this run's samples show as they are made (they waited for its end)
      if (d && d.gallery > had) jget("/api/loratrain").then(function (st) { if (st && Array.isArray(st.jobs)) { S.st = st; paintRun(); } });
      var live = d && (d.status === "running" || d.status === "queued");
      if (live) S.timer = setTimeout(follow, 2500); else { load(); endWords(d); }
      paintRun();
    });
  }

  function build() {
    var body = document.createElement("div"); body.className = "ltd"; body.id = "ltBody";
    body.innerHTML = '<div class="lbar"><label for="ltJob">Job</label><select id="ltJob" aria-label="LoRA job"></select><button type="button" class="ghost" id="ltNew">＋ New job</button>'
      + '<button type="button" class="ghost" id="ltDel" title="Delete this job">🗑</button><span id="ltAitk" style="margin-left:auto"></span></div>'
      + '<div class="ltabs"><button type="button" class="ghost" data-ltab="job">Job</button><button type="button" class="ghost" data-ltab="dataset">Dataset</button><button type="button" class="ghost" data-ltab="run">Run & samples</button></div>'
      + '<div class="lnote" id="ltMsg" aria-live="polite"></div>'
      + '<div class="lpane" id="ltP_job"></div>'
      + '<div class="lpane" id="ltP_dataset"><div id="ltDsPics"><div class="lbar"><label for="ltSet" class="lnote">Dataset</label><select id="ltSet" title="Open a dataset - yours (📁), a folder you picked (📂), ai-toolkit\'s (🧰), a character\'s (👤), a location\'s (🌍) or an older job\'s own pictures (🎓)"></select>'
      + '<button type="button" class="ghost" id="ltSetNew" title="A new, empty dataset">＋ New dataset</button><button type="button" class="ghost" id="ltSetDir" title="Use pictures that are already on this PC - a dataset of an ai-toolkit you installed before, or any folder. Pick the ai-toolkit folder itself to get every dataset in it. Nothing is copied">📂 Folder…</button><button type="button" class="ghost" id="ltSetRen" title="Rename this dataset (its folder is renamed; the jobs that train on it follow)">✏</button><button type="button" class="ghost" id="ltSetDel" title="Remove this dataset (its folder is moved into datasets/.removed - not deleted)">🗑</button>'
      + '<button type="button" class="ghost" id="ltSetMove" style="display:none" title="These pictures are inside the job\'s own folder. This moves them to datasets/ under the job\'s name - the job goes on with them there, and any other job can use them">📁 Move into datasets/</button><button type="button" class="ghost" id="ltSetUse" style="display:none"></button><span class="lnote" id="ltSetNote"></span></div><div class="lnote" id="ltSetWhere" style="overflow-wrap:anywhere"></div>'
      + '<div class="lbar"><button type="button" id="ltAdd">＋ Pictures…</button><input type="file" id="ltFile" accept="image/*,video/mp4,video/quicktime,video/webm,.mkv,.jfif" multiple hidden>'
      + '<button type="button" class="ghost" id="ltGal">🖼 From the gallery</button><button type="button" class="ghost" id="ltBefAll" style="display:none" title="The before pictures of an edit model, many at once - each goes to the dataset picture with the same file name (cat.png or cat_before.png -> cat.jpg)">⇤ Before pictures…</button><button type="button" class="ghost" id="ltCap" title="The vision model writes a caption for every picture without one">✨ Caption the empty ones</button>'
      + '<button type="button" class="ghost" id="ltCapAll" title="Write every caption again">✨ all</button><button type="button" class="ghost" id="ltCapStop" style="display:none" title="Stop after the picture being described now">⏹ Stop</button>'
      + '<label for="ltUse" class="lnote">by</label><select id="ltUse" title="Which model looks at each picture and writes its caption"></select><button type="button" class="ghost" id="ltEyes" style="display:none"></button><span class="lnote" id="ltDsInfo"></span></div>'
      + '<div class="lpick" id="ltPick" style="display:none"></div><div class="lgrid" id="ltDsGrid"></div></div>'
      // 2.521.0: an LLM job's examples - chats (user / assistant turns), typed here or imported
      + '<div id="ltDsChat" style="display:none"><div class="lbar"><button type="button" id="ltChatAdd">＋ Example</button><button type="button" class="ghost" id="ltChatImp" title="JSONL / JSON ({messages}, ShareGPT conversations, instruction / output, prompt / completion, question / answer) or a CSV with a header row">⤒ Import…</button><button type="button" class="ghost" id="ltSkm" title="A small model that only builds in the 📏 Sketcher: its examples come with bitGen">🧰 Sketcher model…</button>'
      + '<input type="file" id="ltChatFile" accept=".jsonl,.json,.csv,.txt" hidden><label class="lnote"><input type="checkbox" id="ltChatRep"> replace what is here</label>'
      + '<a class="ghost" id="ltChatDl" download="chat.jsonl" style="text-decoration:none;padding:3px 8px;border:1px solid var(--line,#444);border-radius:5px;color:inherit">⤓ chat.jsonl</a><span class="lnote" id="ltChatInfo"></span></div>'
      // 2.585.0: the preference pairs (DPO / ORPO) - 🔁 Compare LLMs: the reply picked vs each one not picked
      + '<div class="lbar" style="margin:4px 0;border:1px solid var(--line,#3a342a);border-radius:7px;padding:5px 6px"><b style="font-size:.72rem">🔁 Preference pairs</b><span class="lnote" id="ltPrefInfo"></span>'
      + '<button type="button" class="ghost" id="ltPrefFrom" title="Every decided round of 🔁 Compare LLMs: the picked reply as an example (chat) + one pair per reply not picked - with the full prompt the LLMs were sent">⤒ From 🔁 Compare LLMs</button>'
      + '<button type="button" class="ghost" id="ltPrefDl" title="the pairs as prefs.jsonl ({prompt, chosen, rejected})">⤓ prefs.jsonl</button><button type="button" class="ghost" id="ltPrefClr">🗑 Clear the pairs</button></div>'
      + '<div class="lnote" style="margin:2px 0 6px">Each example is a short conversation: what someone asks and the answer you want the assistant to give. 100+ good examples teach a style or a task; a few thousand teach knowledge. Preference pairs (Job ▸ Learn from ▸ Preferences) teach your taste: a few hundred picks.</div><div id="ltChatList"></div></div></div>'
      + '<div class="lpane" id="ltP_run"></div>';
    return body;
  }
  function wire() {
    $("ltJob").onchange = function (e) { S.job = e.target.value || null; S.runJob = null; if (cur() && kindOf(cur()) !== "llm") S.ref = jobRef(cur()); paint(); loadDs(); paintSets(); };
    $("ltNew").onclick = function () { newJob(); }; $("ltDel").onclick = delJob;
    document.querySelectorAll(".ltd [data-ltab]").forEach(function (b) { b.onclick = function () { if (S.tab === "job" && b.dataset.ltab !== "job") save(); S.tab = b.dataset.ltab; paintTabs(); if (S.tab === "dataset") paintDs(); if (S.tab === "run") { paintRun(); load(); } }; });   // the Run tab reads the counts again (answers typed since)
    $("ltSetMove").onclick = function () { jsend("POST", "/api/trainsets/share", { job: S.ref.slice(4) }).then(function (r) { if (r.error) { say(r.error, "lbad"); return; } S.sets = r.sets; S.st.jobs = r.jobs; openSet(r.ref); paint(); say("📁 the pictures are in " + r.ref.replace(/^ds:/, "datasets/") + " now", "lok"); }); };
    $("ltAdd").onclick = function () { withSet(function () { $("ltFile").click(); }); };
    $("ltFile").onchange = function (e) { uploadFiles(e.target.files); e.target.value = ""; };
    $("ltGal").onclick = function () { withSet(pickGallery); };
    var sendBef = function (file, paths) { if (!paths.length) return; jsend("POST", "/api/trainsets/before", { ref: S.ref, file: file, paths: paths, max: curKind().data }).then(function (r) {
      say(r.error || (r.added.length ? "⇤ " + r.added.length + " before picture(s) added" : "none added") + (r.no.length ? " · ✗ " + r.no.slice(0, 4).join(" · ") + (r.no.length > 4 ? " … and " + (r.no.length - 4) + " more" : "") : ""), r.error ? "lbad" : r.no.length ? "lwarn" : "lok"); loadDs(); }); };
    $("ltBefAll").onclick = function () { if (!S.ds.length) { say("add the result pictures first - the before pictures are paired with them by file name", "lwarn"); return; } pickPics("The before pictures (same file names as the dataset's)", true).then(function (p) { sendBef("", p); }); };
    $("ltDsGrid").addEventListener("click", function (e) {
      var im = e.target.closest(".lim"), sl = e.target.closest("[data-slot]"); if (!im) return;
      if (e.target.hasAttribute("data-befadd")) pickPics("The before picture of " + im.dataset.file, false).then(function (p) { sendBef(im.dataset.file, p); });
      else if (e.target.hasAttribute("data-befrm")) jsend("POST", "/api/trainsets/before/drop", { ref: S.ref, file: im.dataset.file, slot: +sl.dataset.slot }).then(loadDs);
      else if (sl && e.target.tagName === "IMG") viewOne(e.target.src, "before - " + im.dataset.file);
    });
    $("ltSkm").onclick = function () { if (root.H3SketcherModel) root.H3SketcherModel.open(); };   // 3.573.0
    $("ltEyes").onclick = getEyes;
    $("ltCap").onclick = function () { autoCaption(false); };
    $("ltCapAll").onclick = function () { autoCaption(true); };
    $("ltCapStop").onclick = function () { jsend("POST", "/api/trainsets/autocaption/stop", {}).then(function () { pollCap(); }); };
    $("ltUse").onchange = function (e) { S.use = e.target.value; paintEyes(); jsend("POST", "/api/trainsets/use", { use: S.use }); };
    $("ltSet").onchange = function (e) { openSet(e.target.value || null); };
    $("ltSetNew").onclick = function () { S.ref = null; withSet(function () { /* opened */ }); };
    $("ltSetDir").onclick = function () {
      pickFolder().then(function (r) {
        if (!r) return; if (r.error) { say(r.error, "lbad"); return; }
        openSet(r.refs[0]);
        say("📂 " + (r.refs.length > 1 ? r.refs.length + " datasets there: " + r.refs.slice(0, 8).map(setLabel).join(", ") + (r.refs.length > 8 ? " …" : "") + " - pick one in the list" : setLabel(r.refs[0]) + " is open") + (cur() && kindOf(cur()) !== "llm" ? " - “Use this one for " + cur().name + "” trains on it" : ""), "lok");
      });
    };
    $("ltSetDel").onclick = function () {
      if (S.ref && /^dir:/.test(S.ref)) {                // 3.519.0: off the list, nothing deleted
        var fr = S.ref, lab = setLabel(fr), who = ((S.st || {}).jobs || []).filter(function (j) { return j.settings.dataset === fr; }).map(function (j) { return j.name; });
        Promise.resolve(who.length && root.H3Ask && H3Ask.ok ? H3Ask.ok(who.join(", ") + " train" + (who.length > 1 ? "" : "s") + " on " + lab + ". Take it off the list? (The folder is not touched; 📂 Folder… adds it again.)", "Take a folder off the list") : true).then(function (ok) {
          if (!ok) return; jsend("POST", "/api/trainsets/remove", { ref: fr }).then(function (r) { if (r.error) { say(r.error, "lbad"); return; } S.sets = r.sets || []; openSet(null); say(lab + " is off the list (its folder is as it was)", "lok"); });
        });
        return;
      }
      if (!S.ref || !/^ds:/.test(S.ref)) return;
      var nm = S.ref.slice(3), users = ((S.st || {}).jobs || []).filter(function (j) { return j.settings.dataset === S.ref; }).map(function (j) { return j.name; });
      var c = root.H3Ask && H3Ask.ok ? H3Ask.ok("Remove the dataset " + nm + "? Its folder is moved into datasets/.removed (not deleted)." + (users.length ? " " + users.join(", ") + " train" + (users.length > 1 ? "" : "s") + " on it." : ""), "Remove a dataset") : Promise.resolve(true);
      Promise.resolve(c).then(function (ok) { if (!ok) return; jsend("POST", "/api/trainsets/remove", { ref: S.ref }).then(function (r) { if (r.error) { say(r.error, "lbad"); return; } S.sets = r.sets || []; openSet(null); say("🗑 " + nm + " moved into datasets/.removed", "lok"); }); });
    };
    // 3.500.0 (Tim: "rename dataset"): ✏ a dataset of the trainer's own - asked in the app's own box; its jobs follow
    if ($("ltSetRen")) $("ltSetRen").onclick = function () {
      if (!S.ref || !/^ds:/.test(S.ref)) return;
      var old = S.ref, nm = old.slice(3);
      var ask = root.H3Ask && H3Ask.text ? H3Ask.text("✏ Rename the dataset", "Its new name - letters, digits, spaces, . _ - :", nm) : Promise.resolve(null);
      Promise.resolve(ask).then(function (to) {
        to = String(to || "").trim(); if (!to || to === nm) return;
        jsend("POST", "/api/trainsets/rename", { ref: old, name: to }).then(function (r) {
          if (r.error) { say(r.error, "lbad"); return; }
          S.sets = r.sets || S.sets; openSet(r.ref);
          say("✏ " + nm + " is now " + r.ref.slice(3) + (r.jobs && r.jobs.length ? " - " + r.jobs.join(", ") + " train" + (r.jobs.length > 1 ? "" : "s") + " on it" : ""), "lok");
          if (r.jobs && r.jobs.length) load();
        });
      });
    };
    $("ltSetUse").onclick = function () {
      var j = cur(); if (!j || !S.ref) return;
      postSettings(Object.assign({}, j.settings, { dataset: /^job:/.test(S.ref) && S.ref === "job:" + j.name ? "" : S.ref })).then(function (r) { if (!r.error) { say("🎓 " + j.name + " now trains on " + setLabel(S.ref), "lok"); paint(); } });
    };
    var grid = $("ltDsGrid");
    grid.addEventListener("change", function (e) {
      if (!e.target.hasAttribute("data-cap")) return;
      var f = e.target.closest(".lim").dataset.file;
      jsend("POST", "/api/trainsets/caption", { ref: S.ref, file: f, caption: e.target.value }).then(function (r) { if (r.error) say(r.error, "lbad"); else { var d = S.ds.find(function (x) { return x.file === f; }); if (d) d.caption = e.target.value; paintDsInfo(); } });
    });
    grid.addEventListener("keydown", function (e) { e.stopPropagation(); });
    grid.addEventListener("click", function (e) {
      var box = e.target.closest(".lim"); if (!box) return;
      var f = box.dataset.file;
      if (e.target.hasAttribute("data-view")) { view(f); return; }
      if (!e.target.hasAttribute("data-rm")) return;
      jsend("POST", "/api/trainsets/drop", { ref: S.ref, file: f }).then(function (r) { if (r.error) say(r.error, "lbad"); else say("✕ " + f + " is out (kept in the dataset's .removed folder)", "lok"); loadDs(); loadSets(); load(); });
    });
    // 2.521.0: the chat editor
    $("ltChatAdd").onclick = function () { if (!S.job) return; S.chat.unshift({ messages: [{ role: "user", content: "" }, { role: "assistant", content: "" }] }); paintChat(); var t = document.querySelector('#ltChatList textarea'); if (t) t.focus(); };
    $("ltChatImp").onclick = function () { if (S.job) $("ltChatFile").click(); };
    // 2.585.0: the preference pairs
    $("ltPrefFrom").onclick = function () {
      if (!S.job) return;
      jsend("POST", "/api/llmarena/to-trainer", { job: S.job, what: "both", include_system: true }).then(function (r) {
        if (r.error) { say(r.error, "lbad"); return; }
        say("⤒ from " + r.rounds + " decided round(s): +" + r.chats_added + " examples, +" + r.prefs_added + " pairs" + (r.longest_tokens > (r.max_seq || 0) ? " - the longest is ≈" + r.longest_tokens + " tokens: raise Job ▸ Max length (longer ones are left out)" : ""), "lok");
        load();
      });
    };
    $("ltPrefDl").onclick = function () {
      if (!S.job) return;
      jget("/api/loratrain/prefs/" + E(S.job)).then(function (l) {
        var a = document.createElement("a"); a.download = "prefs.jsonl";
        a.href = "data:application/x-ndjson;charset=utf-8," + encodeURIComponent((Array.isArray(l) ? l : []).map(function (x) { return JSON.stringify(x); }).join("\n") + "\n");
        document.body.appendChild(a); a.click(); a.remove();
      });
    };
    $("ltPrefClr").onclick = function () {
      if (!S.job) return;
      var c = root.appConfirm ? root.appConfirm("Delete every preference pair of " + S.job + "? (🔁 Compare LLMs keeps its rounds - ⤒ brings them back)") : Promise.resolve(window.confirm("Clear the pairs?"));
      Promise.resolve(c).then(function (ok) { if (ok) jsend("DELETE", "/api/loratrain/prefs/" + E(S.job)).then(function () { say("🗑 the pairs are cleared"); load(); }); });
    };
    $("ltChatFile").onchange = function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      say("importing " + f.name + "…");
      f.text().then(function (txt) {
        return fetch("/api/loratrain/chat/" + E(S.job) + "/import?file=" + E(f.name) + ($("ltChatRep").checked ? "&replace=1" : ""), { method: "POST", headers: { "Content-Type": "text/plain" }, body: txt }).then(function (r) { return r.json(); });
      }).then(function (r) { say(r.error || "⤒ " + r.added + " examples from " + f.name + " (" + r.format + ")" + (r.skipped ? " · " + r.skipped + " skipped (no question + answer)" : "") + " - " + r.examples + " in all", r.error ? "lbad" : "lok"); loadDs(); load(); });
    };
    var cl = $("ltChatList");
    cl.addEventListener("input", function (e) {
      var t = e.target; if (!t.hasAttribute("data-ct")) return;
      var c = S.chat[+t.closest(".lchat").dataset.ci]; if (!c) return;
      c.messages[+t.dataset.ct].content = t.value; saveChat();
    });
    cl.addEventListener("click", function (e) {
      var box = e.target.closest(".lchat"); if (!box) return;
      var i = +box.dataset.ci;
      if (e.target.hasAttribute("data-crm")) { S.chat.splice(i, 1); paintChat(); saveChat(); paintTabs(); }
      else if (e.target.hasAttribute("data-cturn")) { S.chat[i].messages.push({ role: "user", content: "" }, { role: "assistant", content: "" }); paintChat(); }
    });
    cl.addEventListener("keydown", function (e) { e.stopPropagation(); });
    // pictures dropped on the dataset
    var ds = $("ltP_dataset");
    ds.addEventListener("dragover", function (e) { if (e.dataTransfer && [].slice.call(e.dataTransfer.types || []).indexOf("Files") >= 0) e.preventDefault(); });
    ds.addEventListener("drop", function (e) { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); var fl = [].slice.call(e.dataTransfer.files); withSet(function () { uploadFiles(fl); }); });
  }
  function paintDsInfo() { var nc = S.ds.filter(function (d) { return !d.caption.trim(); }).length; $("ltDsInfo").textContent = S.ds.length + " pictures" + (nc ? " · " + nc + " without a caption" : " · all captioned"); }
  function start() {
    if (!window.SecFloat || !SecFloat.add || !SecFloat.started || !$("tP")) { setTimeout(start, 150); return; }
    if ($("ltBody")) return;
    if (!$("ltCss")) { var st = document.createElement("style"); st.id = "ltCss"; st.textContent = CSS; document.head.appendChild(st); }
    var body = build();
    var btn = document.createElement("button"); btn.type = "button"; btn.id = "ltBtn"; btn.textContent = "🎓 LoRA";
    btn.title = "LoRA & fine-tune trainer - LoRAs and checkpoint fine-tunes of picture models (ai-toolkit), fine-tunes of the assistant and the vision model (Unsloth)";
    var anchor = $("mmBtn") || $("negBtn") || $("tP"); anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    SecFloat.add({ id: "loratrain", title: "LoRA & fine-tune trainer", w: 880, h: 740, body: body, button: btn, onShow: function () { load(); } });
    wire();
    setTimeout(function () { if (!S.st) load(); }, 4000);          // ready before the first look
  }
  /** 3.523.0: from the status bar (static/trainbar.js) - a run's Run & samples, a dataset being captioned */
  function openAt(tab, before) {
    return Promise.resolve(S.st && S.tab === "job" ? save() : null).then(function () {      // what is typed in Job is kept, as at a click on a tab
      if (root.SecFloat && SecFloat.show) SecFloat.show("loratrain", true);
      return load();
    }).then(function () { before(); S.tab = tab; paint(); });
  }
  function openRun(name, id) { return openAt("run", function () { if (name && S.job !== name) { S.job = name; S.runJob = null; } if (id && !(S.runJob && S.runJob.id === id)) { S.runJob = { id: id, status: "running", log: [] }; } follow(); }); }
  function openData(ref) { return openAt("dataset", function () { if (ref) openSet(ref); }); }
  root.H3LoraTrain = Object.assign({ openRun: openRun, openData: openData, load: load, state: function () { return S; }, show: function (on) { return window.SecFloat && SecFloat.show ? SecFloat.show("loratrain", on) : false; }, select: function (n) { S.job = n; paint(); return loadDs(); } }, pure);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})(typeof window !== "undefined" ? window : globalThis);
