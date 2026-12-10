/* pcaifinish.js — 💡 L4 ✨ AI FINISH (3.298.0), window.PCAIFinish.
 *
 * The last step of claude/PROPOSAL-LIGHTS-TOOL.md: "✨ AI finish (Qwen Image Edit with the lit preview as the guide)". Tim (10 Dec):
 * "continue with the ai finish". The live 💡 light layer paints light the way a 2D program can (falloff, shadows, glows, beams);
 * an instruction-edit model turns that painted light into light that looks photographed, without moving anything.
 *
 *   ✨ AI finish   on the light tools' bar (and Image ▸ ✨ AI finish the light…): opens a small row on the bar -
 *     How    "the lit picture"   the picture AS LIT goes to the edit model (any edit style: Qwen Image Edit, FLUX Kontext...) with
 *                                 "make this light real, change nothing else"
 *            "relight with a guide"  ✨ Compose: picture 1 = the picture WITHOUT the light layers, picture 2 = the lit preview -
 *                                 "relight picture 1 the way picture 2 is lit" (needs a multi-picture edit model: Qwen Image Edit 2509 / 2511)
 *     Extra  optional words added to the instruction ("warm evening", "wet road")
 *     ▶ Go   one render in the queue; the answer comes back as a new "✨ AI finish" picture layer ON TOP (one undo step) - the
 *            light layer stays live under it: lower the finish's opacity, mask it, or hide it to go back to the live light
 *   The edit style is the prompt docker's (✏ Edit) - the same one the ✨ AI panel's Edit uses. ⏳ while it runs, ■ Stop.
 *
 * Pure (node-testable): prompt(how, note), fitSize(w, h, max), lightIds(layers).
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const HOWS = { lit: "the lit picture", guide: "relight with a guide" };
  const KEEP = "Keep everything else exactly as it is: the same objects, people, faces, layout, camera, colours of things, text and details - nothing added, nothing removed, nothing moved.";
  /** the instruction for the edit model (how = lit | guide; note = the user's extra words) */
  function prompt(how, note) {
    const extra = String(note == null ? "" : note).replace(/\s+/g, " ").trim().slice(0, 300);
    const base = how === "guide"
      ? "Relight picture 1 so its lighting matches picture 2: the same light sources in the same places, the same direction, colour and brightness of light, the same shadows and glows. Make the light look real and photographic - natural falloff, soft shadow edges, light bouncing onto nearby surfaces, real reflections. " + KEEP.replace("Keep everything else", "Keep picture 1's content")
      : "Make the lighting in this picture look real and photographic. Keep the light exactly where it is: the same light sources, direction, colour and brightness, the same lit and shadowed areas. Turn the painted light into real light - natural falloff, soft shadow edges, light bouncing onto nearby surfaces, real glows and reflections, no flat painted look. " + KEEP;
    return extra ? base + " Also: " + extra : base;
  }
  /** the render size: the picture's shape, the long side at most `max`, both multiples of 16, at least 256 */
  function fitSize(w, h, max) {
    const m = max || 1536, k = Math.min(1, m / Math.max(1, w, h));
    const r = (v) => Math.max(256, Math.round((v * k) / 16) * 16);
    return { w: r(w), h: r(h) };
  }
  /** the ids of the visible live 💡 light layers (adjustment kind "lights") */
  function lightIds(layers) {
    return (layers || []).filter((L) => L && L.type === "adjust" && L.adj && L.adj.kind === "lights" && L.visible !== false).map((L) => L.id);
  }
  const pure = { HOWS, prompt, fitSize, lightIds };

  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = (doc && doc.defaultView) || root, store = E.store;
    const say = (t) => (E.say ? E.say(t) : null), $ = (id) => doc.getElementById(id);
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const sleep = (ms) => new Promise((ok) => win.setTimeout(ok, ms));
    const state = { open: false, how: (store && store.get("aifinish.how", "lit")) || "lit", note: "", busy: false, stop: false, job: null };
    if (!HOWS[state.how]) state.how = "lit";

    function editStyleNow() {   // as pclayerscene / pcpromptlink: the prompt docker's style when it is an edit one, else ✏ Edit's
      const sel = $("styleSel"), eng = S.engines && S.engines.edit;
      if (sel && eng && eng.some((x) => x.id === sel.value)) return sel.value;
      return ($("ieEditStyle") || {}).value || (store && store.get("editstyle", "")) || "";
    }
    const blobOf = (c) => new Promise((ok) => c.toBlob(ok, "image/png"));
    const scaled = (c, w, h) => { const o = doc.createElement("canvas"); o.width = w; o.height = h; const g = o.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h); return o; };
    /** the picture with the light layers hidden (picture 1 for "relight with a guide") */
    function unlit() {
      const ids = new Set(lightIds(S.layers)), was = [];
      S.layers.forEach((L) => { if (ids.has(L.id)) { was.push(L); L.visible = false; } });
      try { return E.flatten(true); } finally { was.forEach((L) => { L.visible = true; }); }
    }
    async function json(r) { const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status); return j; }
    async function waitJob(id) {
      for (;;) {
        if (state.stop) throw new Error("stopped");
        await sleep(1500);
        const j = await (await win.fetch("/api/jobs/" + encodeURIComponent(id))).json();
        if (j.status === "running" && win.H3Steps && win.H3Steps.tag) say("⏳ ✨ AI finish" + win.H3Steps.tag(j.progress));
        if (j.status === "done") { const n = (j.outputs && j.outputs[0]) || j.output; if (!n) throw new Error("the render gave no picture"); return "/outputs/" + String(n).split("/").map(encodeURIComponent).join("/"); }
        if (j.status === "error" || j.status === "failed" || j.status === "cancelled") throw new Error(j.error || "the render " + j.status);
      }
    }
    const loadImg = (url) => new Promise((ok, no) => { const im = new win.Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("the picture did not load")); im.src = url; });
    /** the answer as a new picture layer on top of everything (one undo step); the light layer stays live under it */
    function place(im) {
      const L = E.makeLayer("✨ AI finish", S.w, S.h), g = L.canvas.getContext("2d");
      g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, S.w, S.h);
      E.structOp("✨ AI finish", () => { S.layers = E.D.insert(S.layers, L, null, false); S.active = S.layers.indexOf(L); });
      return L;
    }

    /** ▶ Go: {how, note} -> the new layer (or null) */
    async function run(o) {
      o = o || {};
      if (state.busy) { say("✨ AI finish is already running - ■ Stop first"); return null; }
      if (!S.w) { say("open a picture first"); return null; }
      if (!lightIds(S.layers).length) { say("💡 put a light first - ✨ AI finish makes the 💡 Lighting layer's light look real"); return null; }
      const how = HOWS[o.how] ? o.how : state.how, style = o.style_id || editStyleNow();
      if (!style) { say("pick an edit style in the prompt docker (✏ Edit) - Qwen Image Edit, FLUX Kontext…"); return null; }
      if (win.H3PodRoute && win.H3PodRoute.ready && !(await win.H3PodRoute.ready("image", style))) { say("ComfyUI is not running and could not be started - Settings ▸ ComfyUI"); return null; }
      state.busy = true; state.stop = false; E.renderOptions && E.renderOptions();
      try {
        const sz = fitSize(S.w, S.h), lit = await blobOf(scaled(E.flatten(true), sz.w, sz.h)), text = prompt(how, o.note != null ? o.note : state.note);
        let j;
        if (how === "guide") {
          const fd = new win.FormData();
          fd.append("pic0", await blobOf(scaled(unlit(), sz.w, sz.h)), "pic0.png"); fd.append("pic1", lit, "pic1.png");
          fd.append("names", JSON.stringify(["the photo", "the lighting guide"]));
          for (const [k, v] of [["prompt", text], ["style_id", style], ["count", "1"], ["width", sz.w], ["height", sz.h]]) fd.append(k, String(v));
          j = await json(await win.fetch("/api/aiedit/compose", { method: "POST", body: fd }));
        } else {
          const fd = new win.FormData();
          fd.append("crop", lit, "lit.png");
          for (const [k, v] of [["mode", "edit"], ["prompt", text], ["style_id", style], ["strength", "100"], ["count", "1"], ["width", sz.w], ["height", sz.h], ["whole", "1"]]) fd.append(k, String(v));
          j = await json(await win.fetch("/api/aiedit", { method: "POST", body: fd }));
        }
        const id = (j.jobs && j.jobs[0] && j.jobs[0].id) || j.id; if (!id) throw new Error("no render was queued");
        state.job = id; say("⏳ ✨ AI finish queued (" + HOWS[how] + ")…");
        const im = await loadImg(await waitJob(id) + "?v=" + Date.now());
        const L = place(im);
        say("✨ AI finish: a new layer on top - lower its opacity or mask it to mix it with the live 💡 light (hide it to go back)");
        return L;
      } catch (e) {
        say("✨ AI finish: " + (e.message === "stopped" ? "stopped" : e.message || e));
        return null;
      } finally { state.busy = false; state.job = null; E.renderOptions && E.renderOptions(); }
    }
    function stop() {
      if (!state.busy) return; state.stop = true;
      if (state.job) win.fetch("/api/jobs/" + encodeURIComponent(state.job) + "/cancel", { method: "POST" }).catch(() => {});
    }

    /** the bar's part (pclights.js barHtml puts it before ＋ layer) */
    function barHtml() {
      if (state.busy) return `<span class="sep"></span><span title="The edit model is finishing the light">⏳ ✨ finishing…</span><button class="ghost" data-af="stop" title="Stop the render">■ Stop</button>`;
      if (!state.open) return `<span class="sep"></span><button class="ghost" data-af="open" title="✨ AI finish: an edit model (Qwen Image Edit…) makes the 💡 light look photographed - the light stays where you put it; the answer is a new layer on top">✨ AI finish</button>`;
      return `<span class="sep"></span><label title="What the edit model gets: the lit picture (any edit model), or the picture without the light + the lit one as a guide (✨ Compose: Qwen Image Edit 2509 / 2511)">✨ <select data-af="how">${Object.entries(HOWS).map(([k, v]) => `<option value="${k}"${k === state.how ? " selected" : ""}>${v}</option>`).join("")}</select></label>`
        + `<input type="text" data-af="note" placeholder="extra (optional): warm evening…" value="${esc(state.note)}" style="width:150px" title="Words added to the instruction">`
        + `<button data-af="go" title="One render; the answer comes back as a new ✨ AI finish layer on top">▶ Go</button><button class="ghost" data-af="close" title="Close">✕</button>`;
    }
    function bind(o) {
      if (!o) return;
      o.querySelectorAll("[data-af]").forEach((el) => {
        const k = el.dataset.af;
        if (k === "open") el.onclick = () => { state.open = true; E.renderOptions(); };
        else if (k === "close") el.onclick = () => { state.open = false; E.renderOptions(); };
        else if (k === "stop") el.onclick = () => stop();
        else if (k === "how") el.onchange = () => { state.how = el.value; if (store) store.set("aifinish.how", el.value); };
        else if (k === "note") el.oninput = () => { state.note = el.value; };
        else if (k === "go") el.onclick = () => { run({}); };
      });
    }
    E.aiFinish = { state, run, stop, barHtml, bind, prompt, fitSize, editStyleNow };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("image.aifinish", "✨ AI finish the light…", "", () => {
      state.open = true;
      if (E.tools && E.tools.light_bulb && E.setTool) E.setTool("light_bulb");
      if (E.renderOptions) E.renderOptions();
    }, { enabled: () => !!(S.w && lightIds(S.layers).length) }, ["Image", "image.relight"]);
  }

  const PCAIFinish = Object.assign({ install }, pure);
  if (isNode) module.exports = PCAIFinish;
  else root.PCAIFinish = PCAIFinish;
})(typeof window !== "undefined" ? window : globalThis);
