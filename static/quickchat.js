/* bitGen Studio — static/quickchat.js (3.265.0): ✨ THE QUICK PROMPT - a little chat + generate window for the docker you are working
 * in (window.H3QuickPrompt).
 *
 * Tim: "a little docker like the community docker, except for llm, image, video dropdown on the left, the types styles on the right, this
 * docker will be used with image editor, timeline, audio, sketcher as a quick prompt chat so user can see responses of the llm live. when
 * in each docker it will perform tasks suited to that docker ... user will have the option to switch. llm will use the model selected in
 * the current prompt docker and same procedure, enter will chat, shift enter for new line, generate button to generate type and style"
 * + "lets make ctrl+spacebar the shortcut to open the docker and put an x in the titlebar to close" (3.265.1: Ctrl+SHIFT+Space - "so
 * we can call it in fullscreen mode"). Asked: its OWN conversation per
 * docker; results land in the docker (image editor = a new layer, timeline = a clip at the playhead, Sketcher = a 3D scene or a canvas);
 * it floats like Community.
 *
 *   Ctrl+Shift+Space opens it for the docker the pointer was last in (again = closes); ✕ on its title bar closes it. A docker of its own
 *                  (static/secfloat.js SecFloat.add): floats, docks, tabs into a docker, remembered (docker_status.json floats.quickprompt)
 *   the docker     🖼 Image editor | 🎞 Timeline | 🎶 Audio | 📏 Sketcher | 💬 General - followed as you click into a docker (Auto), or
 *                  picked by hand; each has its OWN conversation (<project>/chat/quick/<docker>.json - lib/quickChat.js)
 *   left ▾         what ✨ Generate makes: 💬 LLM / 🖼 Image / 🎬 Video / 🎶 Music / 🧊 3D (the ones that fit the docker)
 *   right ▾        its styles - THE PROMPT DOCKER'S OWN lists (LLM = its model list, Image = its image styles, Video = its video styles,
 *                  Music = the music styles): picking one here picks it there (one source of truth)
 *   Enter          chats with the LLM (the prompt docker's model) - the reply is shown LIVE as it is written; Shift+Enter = a new line
 *   ✨ Generate    makes the left ▾'s kind with the right ▾'s style from the box (empty box = the last reply's prompt - its ```image /
 *                  ```video fence, else all of it) through the prompt docker's own queue (window.generateFrom); each reply has ✨ too.
 *                  When the render is done (index.html's "h3:generated") it goes where the docker wants it:
 *                    image editor  a new layer (the editor's own H3OnGenerated)        timeline  a new layer at the playhead (H3Multi)
 *                    Sketcher      🖼 = a reference canvas (PPCanvas) · 🧊 = 🧱 Picture → 3D scene with it picked (H3PicScene)
 *                    audio         the Music docker / Gallery as always
 * Pure (Node: scripts/test-quickchat326500.js): promptOf, ctxFromIds, typesFor, gmOf, readLines. */
(function (root) {
  "use strict";
  const CTX = { imageedit: "🖼 Image editor", timeline: "🎞 Timeline", audio: "🎶 Audio", sketcher: "📏 Sketcher", general: "💬 General" };
  const TYPES = { llm: "💬 LLM", image: "🖼 Image", video: "🎬 Video", music: "🎶 Music", "3d": "🧊 3D" };
  const FOR = { imageedit: ["image", "llm"], timeline: ["video", "image", "llm"], audio: ["music", "llm"], sketcher: ["3d", "image", "llm"], general: ["image", "video", "llm"] };
  const SRC = { llm: "llmSel", image: "styleSel", "3d": "styleSel", video: "videoStyleSel", music: "musicSel" };
  /** the part of a reply to generate from: a ```image / video / prompt / music fence, else the whole reply (pure) */
  function promptOf(reply) {
    const t = String(reply || "");
    const m = /```[ \t]*(image|picture|photo|video|clip|prompt|music|song|sound|sfx)?[ \t]*\r?\n([\s\S]*?)```/i.exec(t);
    if (m && m[2].trim()) return { kind: (m[1] || "").toLowerCase(), text: m[2].trim() };
    return { kind: "", text: t.replace(/<think>[\s\S]*?<\/think>/gi, "").trim() };
  }
  /** the docker ids an element sits in (innermost first) -> its quick-prompt context (pure) */
  function ctxFromIds(ids) {
    for (const id of ids || []) {
      if (/^imageeditdock$/.test(id)) return "imageedit";
      if (/^(timelinedock|tlCanvasWrap|timeline|videodock)$/.test(id)) return "timeline";
      if (/^(musicdock|sfxdock|synthdock|audiodock)$/.test(id)) return "audio";
      if (/^pushpulldock$/.test(id)) return "sketcher";
    }
    return null;
  }
  const typesFor = (ctx) => FOR[ctx] || FOR.general;
  /** the prompt docker's Generate mode for a type (pure) */
  const gmOf = (type) => (type === "video" ? "video" : type === "music" ? "audio" : type === "llm" ? "chat" : "image");
  /** NDJSON text -> the whole lines in it + the unfinished rest (pure) */
  function readLines(rest, chunk) {
    const parts = (String(rest || "") + String(chunk || "")).split("\n"), tail = parts.pop(), out = [];
    for (const l of parts) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch (e) { /* half a line - never here */ } }
    return { items: out, rest: tail };
  }
  const api = { CTX, TYPES, promptOf, ctxFromIds, typesFor, gmOf, readLines };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  /* ================================ the page ================================ */
  const $ = (id) => doc.getElementById(id), SFID = "quickprompt";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.qp." + k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.qp." + k, v); } catch (e) { /* fine */ } } };
  const S = { ctx: "general", auto: LS.get("auto", "1") === "1", last: "general", msgs: [], busy: false, pending: [], built: false };
  const docked = () => !!(root.SecFloat && root.SecFloat.windows && root.SecFloat.windows[SFID]);
  function isOpen() { if (docked()) return !!root.SecFloat.state(SFID).shown; const p = $("qpPanel"); return !!p && !p.hidden; }
  function el(tag, attrs, kids) { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v); } (kids || []).forEach((c) => e.appendChild(c)); return e; }
  function style() {
    if ($("qpStyle")) return;
    doc.head.appendChild(el("style", { id: "qpStyle", text:
      ".qppanel{height:100%;min-height:0;display:flex;flex-direction:column;gap:4px;padding:6px;color:var(--text,#e8e2d6);font-size:13px;box-sizing:border-box}"
      + ".qppanel.qpfixed{position:fixed;right:12px;bottom:34px;width:380px;height:460px;z-index:9000;background:var(--panel,#1d1a15);border:1px solid var(--line,#3a342a);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.45)}"
      + ".qppanel[hidden]{display:none}.qphead,.qpbar,.qpin{display:flex;gap:4px;align-items:center}.qphead select{flex:1}.qpbar select{flex:1;min-width:0}"
      + ".qplog{flex:1;min-height:60px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:2px}"
      + ".qpm{max-width:92%;border-radius:9px;padding:5px 8px;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--panel-2,#26221b)}.qpm.user{align-self:flex-end;background:rgba(245,166,35,.16)}"
      + ".qpm .qpacts{display:flex;gap:4px;margin-top:4px}.qpm .qpacts button{padding:0 6px;font-size:11px}.qpm.thinking{opacity:.7;font-style:italic}"
      + ".qpin textarea{flex:1;min-height:38px;max-height:140px;resize:vertical;font:inherit}.qpin #qpGo{align-self:stretch;white-space:nowrap}"
      + ".qpmsg{font-size:11px;color:var(--dim,#9a917f);min-height:14px}.qpempty{color:var(--dim,#9a917f);font-size:12px;padding:6px}"
      // 3.265.1: over the image editor's 🎨 focus / Artist mode (its canvas is at 2147483000, its pop-ups at …600) - as Ctrl+P lifts the
      // prompt docker (static/promptfront.js ARTIST_Z); it opened BEHIND the editor there before
      + "body.ie-focus #sf-quickprompt,body.ie-focus #qpPanel.qpfixed{z-index:2147483300!important}" }));
  }
  function panel() {
    let p = $("qpPanel"); if (p) return p;
    p = el("div", { id: "qpPanel", class: "qppanel", role: "group", "aria-label": "Quick prompt" });
    const ctxSel = el("select", { id: "qpCtx", title: "Which docker this chat is for - Auto follows the docker you click into; each docker has its own conversation" });
    p.appendChild(el("div", { class: "qphead" }, [ctxSel,
      el("button", { type: "button", class: "ghost", id: "qpNew", title: "A new conversation for this docker (the old one is kept in the project's chat/quick folder)", text: "🆕", onclick: () => clearChat() })]));
    p.appendChild(el("div", { id: "qpLog", class: "qplog", "aria-live": "polite" }));
    p.appendChild(el("div", { class: "qpbar" }, [el("select", { id: "qpType", title: "What ✨ Generate makes" }), el("select", { id: "qpStyle2", title: "Its style / model - the prompt docker's own list (picking here picks it there)" })]));
    p.appendChild(el("div", { class: "qpin" }, [el("textarea", { id: "qpText", rows: "2", placeholder: "Enter = chat · Shift+Enter = new line · ✨ = generate", spellcheck: "true" }),
      el("button", { type: "button", id: "qpGo", title: "Make it - the kind on the left, the style on the right (an empty box = the last reply's prompt)", text: "✨ Generate", onclick: () => generate() })]));
    p.appendChild(el("div", { id: "qpMsg", class: "qpmsg" }));
    if (root.SecFloat && typeof root.SecFloat.add === "function" && root.DockFloat) {
      const w = root.SecFloat.add({ id: SFID, title: "✨ Quick prompt", w: 380, h: 460, minW: 280, minH: 240, body: p, button: $("tQp"), firstX: (vw) => Math.max(8, vw - 800), onShow: () => { focusBox(); } });
      if (w && w.body) { w.body.style.padding = "0"; w.body.style.overflow = "hidden"; }
    } else {   // no docker system (a test page): a fixed panel with its own ✕
      p.classList.add("qpfixed"); p.hidden = true;
      p.prepend(el("div", { class: "qphead" }, [el("b", { text: "✨ Quick prompt", style: "flex:1" }), el("button", { type: "button", class: "ghost", title: "Close (Ctrl+Shift+Space)", "aria-label": "Close", text: "✕", onclick: () => toggle(false) })]));
      doc.body.appendChild(p);
    }
    wire(); S.built = true; return p;
  }
  function wire() {
    const c = $("qpCtx");
    c.innerHTML = `<option value="auto">Auto - ${esc(CTX[S.last] || CTX.general)}</option>` + Object.entries(CTX).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");
    c.value = S.auto ? "auto" : S.ctx;
    c.onchange = () => { S.auto = c.value === "auto"; LS.set("auto", S.auto ? "1" : "0"); setCtx(S.auto ? S.last : c.value, true); };
    $("qpType").onchange = () => { LS.set("type." + S.ctx, $("qpType").value); styles(); };
    $("qpStyle2").onfocus = $("qpStyle2").onmousedown = () => styles(true);
    $("qpStyle2").onchange = () => { const src = $(SRC[$("qpType").value]); if (src && src.value !== $("qpStyle2").value) { src.value = $("qpStyle2").value; src.dispatchEvent(new Event("change", { bubbles: true })); } };
    const ta = $("qpText");
    ta.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing) { e.preventDefault(); send(); } };
    $("qpLog").onclick = (e) => { const b = e.target.closest && e.target.closest("[data-qp]"); if (!b) return; const m = S.msgs[+b.dataset.i]; if (!m) return; if (b.dataset.qp === "gen") generate(promptOf(m.text).text); else if (b.dataset.qp === "edit") { ta.value = promptOf(m.text).text; focusBox(); } };
    setCtx(S.auto ? S.last : LS.get("ctx", "general"), true);
  }
  /** the right ▾ = a copy of the prompt docker's own list for the left ▾'s kind */
  function styles(keep) {
    const t = $("qpType").value, src = $(SRC[t]), dst = $("qpStyle2"); if (!dst) return;
    const was = dst.value;
    if (!src) { dst.innerHTML = `<option value="">(the prompt docker's ${t === "llm" ? "LLM" : t} list is not here)</option>`; return; }
    if (!src.__qpObs && root.MutationObserver) {   // the prompt docker fills / changes its list later: the copy follows
      src.__qpObs = new root.MutationObserver(() => { if ($("qpType") && SRC[$("qpType").value] === src.id) styles(true); });
      src.__qpObs.observe(src, { childList: true });
      src.addEventListener("change", () => { const d = $("qpStyle2"); if (d && $("qpType") && SRC[$("qpType").value] === src.id && d.value !== src.value) d.value = src.value; });
    }
    dst.innerHTML = [...src.options].map((o) => `<option value="${esc(o.value)}"${o.disabled ? " disabled" : ""}>${esc(o.textContent)}</option>`).join("");
    dst.value = keep && [...dst.options].some((o) => o.value === was) ? (src.value === was ? was : src.value) : src.value;
    $("qpGo").textContent = t === "llm" ? "💬 Send" : t === "3d" ? "🧊 Generate" : "✨ Generate";
  }
  function setCtx(ctx, force) {
    const c = CTX[ctx] ? ctx : "general"; if (!force && c === S.ctx) return;
    S.ctx = c; if (!S.auto) LS.set("ctx", c);
    if (!$("qpType")) return;
    const ts = typesFor(c), want = LS.get("type." + c, ts[0]);
    $("qpType").innerHTML = ts.map((t) => `<option value="${t}">${esc(TYPES[t])}</option>`).join("");
    $("qpType").value = ts.includes(want) ? want : ts[0];
    const o = $("qpCtx").querySelector('option[value="auto"]'); if (o) o.textContent = "Auto - " + CTX[S.last];
    styles(); load();
  }
  async function load() {
    const ctx = S.ctx;
    try { const j = await (await root.fetch("/api/quick/history?ctx=" + encodeURIComponent(ctx))).json(); if (ctx === S.ctx) { S.msgs = (j.messages || []).slice(-80); paint(); } }
    catch (e) { S.msgs = []; paint(); }
  }
  function bubble(m, i) {
    const acts = m.role === "assistant" && m.text && !m.thinking ? `<div class="qpacts"><button type="button" class="ghost" data-qp="gen" data-i="${i}" title="Generate from this reply (its prompt fence, else all of it) - the kind and style below">✨ Generate this</button><button type="button" class="ghost" data-qp="edit" data-i="${i}" title="Put its prompt in the box to change it first">✎</button></div>` : "";
    return `<div class="qpm ${m.role === "assistant" ? "assistant" : "user"}${m.thinking ? " thinking" : ""}" data-i="${i}"><span class="qptx">${esc(m.text || (m.thinking ? "…thinking" : ""))}</span>${acts}</div>`;
  }
  function paint() {
    const L = $("qpLog"); if (!L) return;
    L.innerHTML = S.msgs.length ? S.msgs.map(bubble).join("") : `<div class="qpempty">${esc(CTX[S.ctx])}: chat here (Enter) - the replies come in live - or ✨ Generate straight from the box.</div>`;
    L.scrollTop = L.scrollHeight;
  }
  const say = (t, bad) => { const m = $("qpMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8a80" : ""; } };
  function focusBox() { const t = $("qpText"); if (t) setTimeout(() => t.focus(), 30); }
  /** Enter: chat with the prompt docker's LLM, the reply streamed in */
  async function send(text) {
    const ta = $("qpText"), t = String(text != null ? text : ta.value).trim();
    if (!t || S.busy) return null;
    S.busy = true; if (text == null) ta.value = "";
    const ctx = S.ctx;
    S.msgs.push({ role: "user", text: t }); const me = { role: "assistant", text: "", thinking: true }; S.msgs.push(me); paint();
    let rest = "", done = null;
    try {
      const r = await root.fetch("/api/quick/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx, text: t, llm_file: ($("llmSel") && $("llmSel").value) || "" }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || r.statusText); }
      const take = (x) => { for (const it of x.items) { if (it.t === "tok") { me.text += it.c; me.thinking = false; live(me); } else done = it; } };
      if (r.body && r.body.getReader) {
        const rd = r.body.getReader(), dec = new TextDecoder();
        for (;;) { const { done: end, value } = await rd.read(); if (end) break; const x = readLines(rest, dec.decode(value, { stream: true })); rest = x.rest; take(x); }
      } else take(readLines("", await r.text()));
      take(readLines(rest, "\n"));
      if (done && done.t === "error") throw new Error(done.error);
      if (done && done.text) me.text = done.text;
      me.thinking = false; say(done && done.note ? done.note : "");
    } catch (e) { me.thinking = false; me.text = "⚠ " + (e.message || e); say("the LLM did not answer - is a model picked in the prompt docker?", true); }
    S.busy = false; if (ctx === S.ctx) paint();
    return me.text;
  }
  function live(m) {   // only the growing bubble's text, not the whole list
    const L = $("qpLog"), i = S.msgs.indexOf(m), b = L && L.querySelector(`.qpm[data-i="${i}"]`);
    if (!b) { paint(); return; }
    b.classList.remove("thinking"); b.querySelector(".qptx").textContent = m.text;
    if (L.scrollHeight - L.scrollTop - L.clientHeight < 80) L.scrollTop = L.scrollHeight;
  }
  async function clearChat() { try { await root.fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: S.ctx }) }); } catch (e) { /* shown below */ } S.msgs = []; paint(); say("🆕 a new conversation for " + CTX[S.ctx]); }
  /** ✨ Generate: the left ▾'s kind with the right ▾'s style, through the prompt docker's own queue */
  async function generate(textIn) {
    const type = $("qpType").value, ta = $("qpText");
    let t = String(textIn != null ? textIn : ta.value).trim();
    if (!t) { const lastA = [...S.msgs].reverse().find((m) => m.role === "assistant" && m.text && !m.thinking && !/^⚠/.test(m.text)); if (lastA) t = promptOf(lastA.text).text; }
    if (!t) { say("write what to make (or chat first and ✨ the reply)", true); return null; }
    if (type === "llm") { if (textIn == null) ta.value = ""; return send(t); }
    if (typeof root.generateFrom !== "function") { say("the prompt docker is not here - its Generate does the work", true); return null; }
    $("qpStyle2").onchange();   // the style picked here is the prompt docker's pick
    const gm = gmOf(type), job = { ctx: S.ctx, type, gm, text: t, at: Date.now() };
    S.pending.push(job); if (S.pending.length > 20) S.pending.shift();
    if (textIn == null) ta.value = "";
    let added = [];
    if (S.ctx === "imageedit" && (type === "image" || type === "video")) { try { added = await layerRefs(); } catch (e) { added = []; } }   // 3.274.0
    say(`${TYPES[type]} queued${added.length ? ` with ${added.length} layer${added.length === 1 ? "" : "s"} as the first reference${added.length === 1 ? "" : "s"}` : ""} - it goes to ${where(job)} when it is done`);
    try { await root.generateFrom(gm, t); } catch (e) { say("✗ " + (e.message || e), true); } finally { dropRefs(added); }
    return job;
  }
  /* 3.274.0 (Tim: "when using quickprompt in image-editor use the selected layers as reference images as well as images in the
     reference image docker. layers take preference"): the picked layers (Ctrl-click in Layers; none = the active layer if it is a
     picture / text / shape) go FIRST in the reference dock's list (<Picture 1>, 2 …) for this one generation - the dock's own
     pictures follow - and are taken out again after it is queued: the dock is left as it was */
  const refList = () => { try { return typeof refs !== "undefined" && Array.isArray(refs) ? refs : null; } catch (e) { return null; } };   // index.html's reference dock list
  function retray() { try { if (typeof normalizeSubjects === "function") normalizeSubjects(); if (typeof renderTray === "function") renderTray(); } catch (e) { /* fine */ } }
  async function layerRefs() {
    const IE = root.imageEditorInstance && root.imageEditorInstance.E, R = refList();
    if (!IE || !IE.S || !IE.S.w || !R || !IE.layerPicture || !IE.blobOf) return [];
    let ls = (IE.picked ? IE.picked() : []).filter(Boolean);
    if (!ls.length) { const A = IE.layer(); if (A && !["adjust", "group", "fill"].includes(A.type)) ls = [A]; }
    const out = [];
    for (const L of ls) {
      const c = IE.onWhite ? IE.onWhite(IE.layerPicture(L), 2, L !== ls[0] || ls.length > 1) : IE.layerPicture(L), blob = await IE.blobOf(c);
      const file = new File([blob], `${String(L.name).replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 40) || "layer"}.png`, { type: "image/png" });
      out.push({ file, url: URL.createObjectURL(file), subject: out.length + 1, role: "person", roleOther: "", fromLayer: true });
    }
    if (out.length) { R.unshift(...out); retray(); }
    return out;
  }
  function dropRefs(added) {
    const R = refList(); if (!R || !added || !added.length) return;
    for (const r of added) { const i = R.indexOf(r); if (i >= 0) R.splice(i, 1); try { URL.revokeObjectURL(r.url); } catch (e) { /* fine */ } }
    retray();
  }
  function where(j) {
    if (j.ctx === "imageedit") return "the image editor as a new layer";
    if (j.ctx === "timeline") return "the timeline at the playhead";
    if (j.ctx === "sketcher") return j.type === "3d" ? "🧱 Picture → 3D scene" : "the Sketcher as a canvas";
    return "the Gallery";
  }
  /* a finished render -> the docker it was asked for in */
  async function outputsOf(id) { try { const jj = await (await root.fetch("/api/jobs/" + encodeURIComponent(id))).json(); return ((jj.outputs && jj.outputs.length ? jj.outputs : [jj.output]) || []).filter(Boolean).map(String); } catch (e) { return []; } }
  const durOf = (name) => new Promise((ok) => { const v = doc.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => ok(isFinite(v.duration) ? v.duration : 5); v.onerror = () => ok(5); setTimeout(() => ok(5), 8000); v.src = "/outputs/" + encodeURIComponent(name); });
  async function routed(d) {
    if (!d || d.status !== "done") return 0;
    const k = S.pending.findIndex((p) => p.gm === d.mode && (p.text === String(d.text || "").trim() || p.text.includes(String(d.text || "").trim()) || String(d.text || "").includes(p.text)));
    if (k < 0) return 0;
    const job = S.pending.splice(k, 1)[0], outs = await outputsOf(d.job);
    const vids = outs.filter((n) => /\.(mp4|webm|mov|mkv)$/i.test(n)), pics = outs.filter((n) => /\.(png|jpe?g|webp)$/i.test(n));
    if (job.ctx === "timeline" && root.H3Multi && root.H3Multi.dropAt) {
      const ph = typeof playhead === "number" && isFinite(playhead) ? playhead : 0;   // eslint-disable-line no-undef
      const items = [];
      for (const n of vids) items.push({ type: "output", kind: "video", name: n, duration: await durOf(n), where: "output" });
      for (const n of pics) items.push({ type: "output", kind: "images", name: n });
      const n = items.length ? await root.H3Multi.dropAt(ph, items) : 0;
      say(n ? `🎞 ${n} clip${n > 1 ? "s" : ""} on the timeline at ${ph.toFixed(2)} s` : "the render is in the Gallery"); return n;
    }
    if (job.ctx === "sketcher" && pics.length) {
      if (job.type === "3d" && root.H3PicScene) { root.H3PicScene.open({ name: pics[0], where: "output" }); say("🧊 the picture is picked in 🧱 Picture → 3D scene - press 🧱 Make the scene"); return 1; }
      if (root.PPCanvas && root.PPCanvas.add) { const id = await root.PPCanvas.add("/outputs/" + encodeURIComponent(pics[0]), "front", { name: String(job.text).slice(0, 30) }); say(id != null ? "🖼 a canvas in the Sketcher (Front) - 📏 Calibrate it" : "open the Sketcher for the canvas - the picture is in the Gallery", id == null); return id != null ? 1 : 0; }
    }
    if (job.ctx === "imageedit") { say("🖼 added to the image editor as a layer (the Gallery keeps it too)"); return 1; }
    say(`✓ done - in the Gallery${job.gm === "audio" ? " and the Music docker" : ""}`); return 0;
  }
  /* follow the docker the user works in */
  function track(e) {
    const t = e.target; if (!t || !t.closest || t.closest("#qpPanel")) return;
    const ids = []; for (let n = t; n && n !== doc.body; n = n.parentElement) if (n.id) ids.push(n.id);
    const c = ctxFromIds(ids); if (!c) return;
    S.last = c; if (S.auto && S.built) setCtx(c);
    const o = $("qpCtx") && $("qpCtx").querySelector('option[value="auto"]'); if (o) o.textContent = "Auto - " + CTX[c];
  }
  function toggle(on) {
    panel();
    if (docked()) root.SecFloat.show(SFID, on);
    else { const p = $("qpPanel"); p.hidden = on === undefined ? !p.hidden : !on; const b = $("tQp"); if (b) b.classList.toggle("on", !p.hidden); }
    if (isOpen()) { if (S.auto) setCtx(S.last); focusBox(); }
    return isOpen();
  }
  function key(e) {   // Ctrl+Shift+Space anywhere (typing too - it types nothing); 3.265.1: was Ctrl+Space (Tim: "so we can call it in fullscreen mode")
    if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && (e.code === "Space" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); toggle(); }
  }
  function boot() {
    style();
    doc.addEventListener("keydown", key, true);
    doc.addEventListener("pointerdown", track, true);
    doc.addEventListener("h3:generated", (e) => { routed(e.detail).catch((x) => say("✗ " + (x.message || x), true)); });
    const sb = $("statusbar");
    if (sb && !$("tQp")) {
      const b = el("button", { id: "tQp", type: "button", title: "✨ Quick prompt (Ctrl+Shift+Space) - chat and generate for the docker you are in", text: "✨ Quick" });
      const after = $("tCm"); if (after && after.parentNode === sb) after.after(b); else sb.appendChild(b);
    }
    const go = () => { panel(); if (!docked() && $("tQp")) $("tQp").onclick = () => toggle(); };
    if (root.SecFloat && root.DockFloat) go(); else { let n = 0; const wait = () => (root.SecFloat && root.DockFloat) || n++ > 60 ? go() : setTimeout(wait, 100); wait(); }
  }
  root.H3QuickPrompt = Object.assign({ toggle, isOpen, send, generate, setCtx, routed, layerRefs, dropRefs, state: () => S }, api);
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
