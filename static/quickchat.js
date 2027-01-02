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
 * 3.277.0 (Tim: "lock the quickprompt docker to the docker it is assigned to, like image-editor quickprompt will stay inside the
 *   image-editor docker etc. add my chats/instructions after i press generate or enter to the chat in quick, show retry and copy under
 *   like in prompt chat"):
 *   LOCKED      floating, it stays INSIDE the docker it is for (HOST: the image editor, the timeline, the audio docker showing, the
 *               Sketcher; 💬 General = anywhere) - put there when it opens, kept inside when dragged, follows the docker when that
 *               moves / resizes (lockIn, every 300 ms while open). Its docker is set when it opens (Auto = the docker the pointer was
 *               last in) or by its ▾ - clicks in other dockers no longer move it while it is open.
 *   YOUR WORDS  a ✨ Generate is kept in the chat as your turn (tagged with what it made: 🖼 Image · its style - POST /api/quick/note)
 *   ↻ ⧉         under each of your turns: ↻ Retry (a chat: asked again; a generate: made again, the same kind) and ⧉ Copy; ⧉ under
 *               replies too.
 * 3.285.0 (Tim: "quick prompt docker doesn't work properly, it doesn't allow me to edit layers as reference images like the prompt
 *   docker does"): in the image editor its kinds are ✏ Edit (first), 🔁 Refine, 🖼 New background, 🖼 Image, 💬 LLM. ✏ Edit / 🔁 / 🖼 New
 *   background run the prompt docker's own ▾ Edit / Refine / Replace background (window.H3ImgOp + its Generate - pcpromptlink.js): the
 *   selected layer is the picture edited (several picked with Ctrl-click = composed together, as the prompt docker does), the result
 *   comes into the image editor's ✏ results (✓ Apply keeps it as a layer). 🖼 Image stays a NEW picture (the picked layers as its
 *   first references - 3.274.0) - a text-to-image style ignores references, which is why it could not edit. The right ▾ for ✏ Edit /
 *   🖼 New background lists only the styles that can edit (Qwen Image 2.1 edit …). The prompt docker's ▾ follows the pick.
 * 3.348.0 (Tim: "change quickpromt to llm chat, add a dropdown with our list of characters, with add new and import as the last 2 items in
 *   the dropdown. So we can use our specialist for specialty jobs" + "give llm access to the help file"): it is the 💬 LLM CHAT now (the
 *   status bar's 💬 LLM chat, its title). 🎭 ▾ first on its bar: 💬 the bitGen assistant (the prompt docker's LLM, as before) or one of
 *   your characters - then Enter asks THAT character (POST /api/quick/talk -> lib/characterMind.js: its own LLM, persona, memory and
 *   confirmed knowledge), its own conversation here (char-<name>.json), its name on its replies; a character with no LLM of its own
 *   offers 🧠 Use <the prompt docker's LLM> for it. The last two items: ＋ Add new character… (the Video docker's NEW dialog) and
 *   ⤓ Import character… (.zip files from the original bitGen, as the character bar's ⤓ IMPORT). Both the assistant and the characters
 *   read the Help when you ask how to do something (lib/helpRecall.js).
 * Pure (Node: scripts/test-quickchat326500.js, test-quickchat327700.js, test-quickchat328500.js, test-llmchat348.js): promptOf, ctxFromIds,
 * 3.364.0 (Tim: "the quick prompt should also have an edit mode to edit layers in image-editor"): it had ✏ Edit - but only as the
 *   image editor's chat, and opened from the status bar before clicking a docker it stayed on 💬 General (Image / Video / LLM). Now it
 *   opens as the image editor's when a picture is open there (and no docker was clicked yet), and a General chat follows the docker
 *   you click into (a docker's own chat still stays locked to it).
 *   typesFor, gmOf, readLines, HOSTS, clampIn, IE_OPS, editOptions, whoOptions, startCtx.
 * 3.370.0: ✏ Edit's right ▾ follows the prompt docker's own style whenever that one can edit (editOptions cur first, the
 *   quick prompt's last pick only after) - it kept its old pick when the list refilled and pushed it onto the prompt docker. */
(function (root) {
  "use strict";
  const CTX = { imageedit: "🖼 Image editor", timeline: "🎞 Timeline", audio: "🎶 Audio", sketcher: "📏 Sketcher", general: "💬 General" };
  const TYPES = { llm: "💬 LLM", image: "🖼 Image", video: "🎬 Video", music: "🎶 Music", "3d": "🧊 3D", edit: "✏ Edit", refine: "🔁 Refine", background: "🖼 New background" };
  const FOR = { imageedit: ["edit", "refine", "background", "image", "llm"], timeline: ["video", "image", "llm"], audio: ["music", "llm"], sketcher: ["3d", "image", "llm"], general: ["image", "video", "llm"] };
  const SRC = { llm: "llmSel", image: "styleSel", "3d": "styleSel", video: "videoStyleSel", music: "musicSel", edit: "styleSel", refine: "styleSel", background: "styleSel" };
  /** 3.285.0: the image editor's kinds that run the prompt docker's ▾ op on the selected / picked layers (edit = only edit styles listed) */
  const IE_OPS = { edit: { op: "edit", editOnly: true }, refine: { op: "refine", editOnly: false }, background: { op: "background", editOnly: true } };
  /** the styles a ✏ Edit can use: [{value, text}] + the edit engines' ids -> {list, pick} (the current one when it can edit, else the
   *  Qwen Image 2.1 edit one by name); no engines known = the list as it is (pure) */
  function editOptions(opts, engineIds, cur, alt) {   // 3.370.0: alt = the quick prompt's own last pick, used only when cur (the prompt docker's) cannot edit
    const ids = new Set(engineIds || []), list = ids.size ? (opts || []).filter((o) => ids.has(o.value)) : (opts || []).slice();
    const by = (re) => (list.find((o) => re.test(String(o.text || ""))) || {}).value;
    const has = (v) => v != null && v !== "" && list.some((o) => o.value === v);
    const pick = has(cur) ? cur : has(alt) ? alt : by(/qwen[\s-]*image[\s-]*2\.1[\s-]*edit/i) || by(/qwen.*edit/i) || by(/\bedit\b/i) || (list[0] || {}).value || "";
    return { list, pick };
  }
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
  /** 3.364.0: the chat's docker when it opens: from the image editor = its own; else the last docker clicked; nothing clicked yet but a
   *  picture open in the image editor = the image editor (so ✏ Edit is there) (pure) */
  const startCtx = (o) => (o.ieFocus ? "imageedit" : o.last && o.last !== "general" ? o.last : o.iePicture ? "imageedit" : o.last || "general");
  /** the prompt docker's Generate mode for a type (pure) */
  const gmOf = (type) => (type === "video" ? "video" : type === "music" ? "audio" : type === "llm" ? "chat" : "image");
  /** NDJSON text -> the whole lines in it + the unfinished rest (pure) */
  function readLines(rest, chunk) {
    const parts = (String(rest || "") + String(chunk || "")).split("\n"), tail = parts.pop(), out = [];
    for (const l of parts) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch (e) { /* half a line - never here */ } }
    return { items: out, rest: tail };
  }
  /** 3.277.0: the docker each context lives in (the first one showing) */
  const HOSTS = { imageedit: ["imageeditdock"], timeline: ["timelinedock", "videodock"], audio: ["musicdock", "synthdock", "sfxdock", "audiodock"], sketcher: ["pushpulldock"], general: [] };
  /** a window's rect {x, y, w, h} kept inside a host's {x, y, w, h} (m = margin): smaller when it must be, moved in (pure) */
  function clampIn(r, H, m) {
    const g = m == null ? 4 : m, w = Math.max(40, Math.min(r.w, H.w - 2 * g)), h = Math.max(40, Math.min(r.h, H.h - 2 * g));
    const x = Math.min(Math.max(r.x, H.x + g), H.x + H.w - g - w), y = Math.min(Math.max(r.y, H.y + g), H.y + H.h - g - h);
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }
  /** 3.388.0: ⧉ Copy / ↻ Retry / ✨ Generate this under the messages only while ✨ makes something (image, video, music, 3D, an
   *  edit) and the bitGen assistant answers - never in 💬 LLM mode, never in a talk with a character (pure) */
  function actsShown(kind, who) { return !!kind && kind !== "llm" && !String(who || "").trim(); }
  /** 3.348.0 🎭 the who ▾: the assistant, the characters (by name), then ＋ Add new… and ⤓ Import… - the last two (pure) */
  function whoOptions(chars, picked) {
    const e = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const names = [...new Set((chars || []).map((c) => String((c && c.name) || c || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return `<option value=""${picked ? "" : " selected"}>💬 bitGen assistant</option>`
      + (names.length ? `<optgroup label="🎭 Your characters - specialists">${names.map((n) => `<option value="${e(n)}"${n === picked ? " selected" : ""}>🎭 ${e(n)}</option>`).join("")}</optgroup>` : "")
      + ((chars || []).some((c) => c && c.assistant) ? "" : `<option value="__assistant">🗂 Add your assistant (Samantha Guy)…</option>`)
      + ((chars || []).some((c) => c && c.designer) ? "" : `<option value="__designer">🎨 Add your designer (Kevin Smith)…</option>`)   // 3.407.0 (Tim: "can i get a graphic designer character made(Kevin Smith)")   // 3.385.0: not once she is made   // 3.383.0 (Tim: "let the quickprompt docker add the new assistant call her Samantha Guy")
      + ((chars || []).some((c) => c && c.director) ? "" : `<option value="__director">💡 Add your creative director (Jason Lee)…</option>`)   // 3.530.0
      + ((chars || []).some((c) => c && c.songwriter) ? "" : `<option value="__songwriter">🎵 Add your songwriter (Leslie Haines)…</option>`)   // 3.532.0
      + ((chars || []).some((c) => c && c.scriptwriter) ? "" : `<option value="__scriptwriter">🎬 Add your scriptwriter (Jesse Paul)…</option>`)
      + ((chars || []).some((c) => c && c.modeller) ? "" : `<option value="__modeller">🧰 Add your Sketcher specialist (Rob Kosmalski)…</option>`)   /* 3.572.0 */   // 3.533.0
      + `<option value="__new">＋ Add new character…</option><option value="__import">⤓ Import character…</option>`;
  }
  const api = { CTX, TYPES, HOSTS, promptOf, ctxFromIds, typesFor, startCtx, gmOf, readLines, clampIn, IE_OPS, editOptions, whoOptions, actsShown };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = api; return; }

  /* ================================ the page ================================ */
  const $ = (id) => doc.getElementById(id), SFID = "quickprompt";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.qp." + k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.qp." + k, v); } catch (e) { /* fine */ } } };
  const S = { ctx: "general", auto: LS.get("auto", "1") === "1", last: "general", msgs: [], busy: false, pending: [], built: false, who: LS.get("who", "") };
  const convo = () => (S.who ? "char:" + S.who : S.ctx);                  // 3.348.0: the conversation shown - a character's, else this docker's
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
      + ".qpm .qptag{display:block;font-size:10.5px;opacity:.75;margin-bottom:2px}.qpm .qpacts.mine{justify-content:flex-end}"
      + ".qpm .qpacts{display:flex;gap:4px;margin-top:4px}.qpm .qpacts button{padding:0 6px;font-size:11px}.qpm.thinking{opacity:.7;font-style:italic}"
      // 3.386.0 (Tim: "don't show sam thinking … chat with like a human"): a character is "typing…" with three moving dots, like a messenger
      + ".qpm .qptyping{display:inline-flex;gap:3px;margin-left:4px;vertical-align:middle}.qpm .qptyping i{width:5px;height:5px;border-radius:50%;background:currentColor;opacity:.35;animation:qptype 1.2s infinite}"
      + ".qpm .qptyping i:nth-child(2){animation-delay:.2s}.qpm .qptyping i:nth-child(3){animation-delay:.4s}@keyframes qptype{0%,60%,100%{opacity:.25}30%{opacity:.9}}"
      + ".qpin textarea{flex:1;min-height:38px;max-height:140px;resize:vertical;font:inherit}.qpin #qpGo{align-self:stretch;white-space:nowrap}.qpin .qpicon{align-self:stretch;padding:0 8px;font-size:16px}.qpin .qpicon[hidden]{display:none}"
      + ".qpmsg{font-size:11px;color:var(--dim,#9a917f);min-height:14px}.qpempty{color:var(--dim,#9a917f);font-size:12px;padding:6px}"
      // 3.265.1: over the image editor's 🎨 focus / Artist mode (its canvas is at 2147483000, its pop-ups at …600) - as Ctrl+P lifts the
      // prompt docker (static/promptfront.js ARTIST_Z); it opened BEHIND the editor there before
      + "body.ie-focus #sf-quickprompt,body.ie-focus #qpPanel.qpfixed{z-index:2147483300!important}" }));
  }
  function panel() {
    let p = $("qpPanel"); if (p) return p;
    p = el("div", { id: "qpPanel", class: "qppanel", role: "group", "aria-label": "LLM chat" });
    const ctxSel = el("select", { id: "qpCtx", title: "Which docker this chat is for - Auto follows the docker you click into; each docker has its own conversation" });
    const whoSel = el("select", { id: "qpWho", title: "Who answers: 💬 the bitGen assistant (the prompt docker's LLM - it knows the Help) or one of your characters - a specialist with its own LLM, persona and memory. ＋ Add new / ⤓ Import at the end" });
    const llmSel = el("select", { id: "qpLlm", title: "The LLM this character thinks with" }); llmSel.hidden = true;   // 3.352.0 🧠 (static/qpwho.js)
    p.appendChild(el("div", { class: "qphead" }, [whoSel, llmSel, ctxSel,
      el("button", { type: "button", class: "ghost", id: "qpNew", title: "A new conversation for this docker (the old one is kept in the project's chat/quick folder) - with a character: a fresh start, its older talks no longer recalled so it stops repeating itself", text: "🆕", onclick: () => clearChat() })]));
    p.appendChild(el("div", { id: "qpLog", class: "qplog", "aria-live": "polite" }));
    p.appendChild(el("div", { class: "qpbar" }, [el("select", { id: "qpType", title: "What ✨ Generate makes" }), el("select", { id: "qpStyle2", title: "Its style / model - the prompt docker's own list (picking here picks it there)" })]));
    p.appendChild(el("div", { class: "qpin" }, [el("textarea", { id: "qpText", rows: "2", placeholder: "Enter = chat · Shift+Enter = new line · ✨ = generate", spellcheck: "true" }),
      // 3.403.0: 🤳 / 🎥 a selfie from the specialist you talk with (static/charselfie.js) - icon only, shown while a character is picked
      el("button", { type: "button", id: "qpSelfie", class: "ghost qpicon", title: "🤳 A selfie - they send a photo of themselves right now (their own LLM writes it, the prompt docker's picture style makes it, their photo / RefMod keeps them looking like themselves)", "aria-label": "Ask for a selfie", text: "🤳", onclick: () => selfie("image") }),
      el("button", { type: "button", id: "qpVSelfie", class: "ghost qpicon", title: "🎥 A video selfie - a few seconds of them on their phone (the prompt docker's video style)", "aria-label": "Ask for a video selfie", text: "🎥", onclick: () => selfie("video") }),
      // 3.417.0: 📷 / 📹 YOU take the photo / video of them (Tim: "allow user to take the photo or video, add the buttons to the prompt chat")
      el("button", { type: "button", id: "qpPhoto", class: "ghost qpicon", title: "📷 Take their photo - you hold the camera (where they are, what they wear now)", "aria-label": "Take their photo", text: "📷", onclick: () => selfie("image", "photo") }),
      el("button", { type: "button", id: "qpVideo", class: "ghost qpicon", title: "📹 Film them - a few seconds, you hold the camera", "aria-label": "Film them", text: "📹", onclick: () => selfie("video", "photo") }),
      el("button", { type: "button", id: "qpGo", title: "Make it - the kind on the left, the style on the right (an empty box = the last reply's prompt)", text: "✨ Generate", onclick: () => generate() })]));
    p.appendChild(el("div", { id: "qpMsg", class: "qpmsg" }));
    // 3.421.0: 🎭 the immersive switch beside 📹 (static/roleplay.js)
    { const v = p.querySelector("#qpVideo"); if (v && root.H3Roleplay && !p.querySelector("#qpImm")) v.after(root.H3Roleplay.button("qpicon", "qpImm")); }
    SHOTS.forEach((id) => { const b = p.querySelector("#" + id); if (b) b.hidden = !S.who; });   // 3.403.0: only while talking to a specialist (3.417.0: + 📷 📹)
    if (root.SecFloat && typeof root.SecFloat.add === "function" && root.DockFloat) {
      const w = root.SecFloat.add({ id: SFID, title: "💬 LLM chat", w: 380, h: 460, minW: 280, minH: 240, body: p, button: $("tQp"), firstX: (vw) => Math.max(8, vw - 800), onShow: () => { focusBox(); } });
      if (w && w.body) { w.body.style.padding = "0"; w.body.style.overflow = "hidden"; }
    } else {   // no docker system (a test page): a fixed panel with its own ✕
      p.classList.add("qpfixed"); p.hidden = true;
      p.prepend(el("div", { class: "qphead" }, [el("b", { text: "💬 LLM chat", style: "flex:1" }), el("button", { type: "button", class: "ghost", title: "Close (Ctrl+Shift+Space)", "aria-label": "Close", text: "✕", onclick: () => toggle(false) })]));
      doc.body.appendChild(p);
    }
    wire(); S.built = true; return p;
  }
  function wire() {
    const c = $("qpCtx");
    c.innerHTML = `<option value="auto">Auto - ${esc(CTX[S.last] || CTX.general)}</option>` + Object.entries(CTX).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");
    c.value = S.auto ? "auto" : S.ctx;
    c.onchange = () => { S.auto = c.value === "auto"; LS.set("auto", S.auto ? "1" : "0"); setCtx(S.auto ? S.last : c.value, true); };
    $("qpType").onchange = () => { LS.set("type." + S.ctx, $("qpType").value); styles(); paint(); };   // 3.388.0: the buttons follow the kind
    $("qpStyle2").onfocus = $("qpStyle2").onmousedown = () => styles(true);
    $("qpStyle2").onchange = () => { const src = $(SRC[$("qpType").value]); if (src && src.value !== $("qpStyle2").value) { src.value = $("qpStyle2").value; src.dispatchEvent(new Event("change", { bubbles: true })); } };
    const ta = $("qpText");
    ta.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing) { e.preventDefault(); send(); } };
    $("qpLog").onclick = (e) => {
      const b = e.target.closest && e.target.closest("[data-qp]"); if (!b) return; const m = S.msgs[+b.dataset.i]; if (!m) return;
      if (b.dataset.qp === "gen") generate(promptOf(m.text).text);
      else if (b.dataset.qp === "edit") { ta.value = promptOf(m.text).text; focusBox(); }
      else if (b.dataset.qp === "retry") retry(m);
      else if (b.dataset.qp === "copy") copy(m.text, b);
      else if (b.dataset.qp === "usellm") useLlm(m);
    };
    const w = $("qpWho");
    w.innerHTML = whoOptions(S.who ? [S.who] : [], S.who);
    w.onmousedown = w.onfocus = () => { fillWho(); };
    w.onchange = () => {
      const v = w.value;
      if (v === "__new") { w.value = S.who; addNew(); return; }
      if (v === "__import") { w.value = S.who; importChars(); return; }
      if (v === "__assistant") { w.value = S.who; addAssistant(); return; }
      if (v === "__director") { w.value = S.who; addDirector(); return; }   // 3.530.0
      if (v === "__songwriter") { w.value = S.who; addSongwriter(); return; }   // 3.532.0
      if (v === "__modeller") { w.value = S.who; addModeller(); return; }   // 3.572.0
      if (v === "__scriptwriter") { w.value = S.who; addScriptwriter(); return; }   // 3.533.0
      if (v === "__designer") { w.value = S.who; addDesigner(); return; }   // 3.407.0
      setWho(v);
    };
    // 3.352.0 (Tim: "Add right click context next to a characters name in the dropdown (llmchat) to edit the character, add llm dropdown
    // to use for that character, add \"use Prompt Docker LLM\" to the list"): our own list (right-click a name: ✏ edit, 🧠 its LLM) - static/qpwho.js
    if (root.H3QpWho) root.H3QpWho.attach({ sel: w, llm: $("qpLlm"), chars: () => S.chars || [], assistants: () => S.assistants || [], designers: () => S.designers || [], directors: () => S.directors || [], songwriters: () => S.songwriters || [], scriptwriters: () => S.scriptwriters || [], modellers: () => S.modellers || [], speaks: (n) => ((S.speaks || {})[n]) || n, who: () => S.who, fill: () => fillWho(true), say, llmName, onLook: (j) => { tipFor(j); say("👗 " + (j.line || "")); },
      pick: (v) => { if (v === "__new") addNew(); else if (v === "__import") importChars(); else if (v === "__assistant") addAssistant(); else if (v === "__designer") addDesigner(); else if (v === "__director") addDirector(); else if (v === "__songwriter") addSongwriter(); else if (v === "__scriptwriter") addScriptwriter(); else if (v === "__modeller") addModeller(); else setWho(v); } });   // 3.383.1: 🗂 from our list too
    fillWho();
    if (root.H3QpWho && S.who) root.H3QpWho.fillLlm(S.who);
    setCtx(S.auto ? S.last : LS.get("ctx", "general"), true);
  }
  /* 3.348.0 🎭 who answers */
  let fillAt = 0;
  async function fillWho(force) {
    const w = $("qpWho"); if (!w || (!force && Date.now() - fillAt < 3000)) return; fillAt = Date.now();
    let L = []; try { L = (await (await root.fetch("/api/characters")).json()).characters || []; } catch (e) { return; }
    S.speaks = {}; L.forEach((c) => { S.speaks[c.name] = (c.bitgen && c.bitgen.speaksAs) || c.name; });   // 3.386.0: "Sam is typing…"
    S.chars = L.map((c) => c.name); S.assistants = L.filter((c) => c.assistant).map((c) => c.name);
    S.modellers = L.filter((c) => c.modeller).map((c) => c.name);   // 3.572.0: 🧰 Rob
    S.scriptwriters = L.filter((c) => c.scriptwriter).map((c) => c.name);   // 3.533.0: 🎬 Jesse
    S.songwriters = L.filter((c) => c.songwriter).map((c) => c.name);   // 3.532.0: 🎵 Leslie
    S.directors = L.filter((c) => c.director).map((c) => c.name);   // 3.530.0: 💡 Jason
    S.designers = L.filter((c) => c.designer).map((c) => c.name);   // 3.407.0: 🎨 Kevin   // 3.385.0: 🗂 shown by name once made
    if (doc.activeElement === w && !force) { const keep = w.value; w.innerHTML = whoOptions(L, S.who); w.value = keep; return; }
    w.innerHTML = whoOptions(L, S.who);
    if (S.who && !S.chars.includes(S.who)) setWho("");
  }
  function setWho(name) {
    if (root.H3Roleplay && String(name || "") !== S.who) root.H3Roleplay.stop();   // 3.421.0: another character - the place goes quiet
    S.who = String(name || ""); LS.set("who", S.who);
    SHOTS.forEach((id) => { const b = $(id); if (b) b.hidden = !S.who; });   // 3.403.0: only while talking to a specialist (3.417.0: + 📷 📹)
    if (S.who && root.H3QpLook) root.H3QpLook.get(S.who).then(tipFor, () => tipFor(null));   // 3.416.0: 👗 the selfie's tip says their look now
    const w = $("qpWho"); if (w && w.value !== S.who) { if (![...w.options].some((o) => o.value === S.who)) w.innerHTML = whoOptions((S.chars || []).concat(S.who ? [S.who] : []), S.who); w.value = S.who; }
    const t = $("qpText"); if (t) t.placeholder = S.who ? `Enter = ask ${S.who} · Shift+Enter = new line · ✨ = generate` : "Enter = chat · Shift+Enter = new line · ✨ = generate";
    say(S.who ? `🎭 ${S.who} answers now - its own LLM, persona and memory (right-click the name: ✏ edit, 🧠 its LLM)` : ""); const loaded = load();
    if (root.H3QpWho) root.H3QpWho.fillLlm(S.who);                         // 3.352.0 🧠
    return loaded;   // 3.407.0: a hand-off waits for the specialist's talk to load before it asks
  }
  /** 3.407.0 🎨 make (or find) the designer - Kevin Smith, a graphic designer who designs with bitGen's tools (lib/designerKevin.js) -
   *  and talk with him here; a name typed instead makes a designer of that name */
  async function addDesigner() {
    const q = "Your graphic designer's name (logos, stationery, posters, packaging - he designs them in the image editor and the Sketcher; Kevin Smith knows print, type, colour and packaging):";
    const nm = typeof root.askText === "function" ? await root.askText("🎨 Your designer", q, "Kevin Smith") : root.prompt ? root.prompt(q, "Kevin Smith") : "Kevin Smith";
    if (nm == null || !String(nm).trim()) return null;
    try {
      const go = async () => { const r = await root.fetch("/api/designer/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(nm).trim() }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
      const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🎨 making your designer", go) : await go();
      await fillWho(true); setWho(j.name);
      say(`🎨 ${j.speaksAs || j.name} is ${j.made ? "here" : "ready"}${j.pack && j.pack.entries ? ` - ${j.pack.entries} notes on print, type, colour, brand and packaging` : ""}${j.guide && j.guide.pieces ? `, and the guide to the image editor, 📏 Sketcher and timeline (${j.guide.pieces} parts)` : ""}${j.llm_file ? "" : " - pick his 🧠 LLM (right-click his name)"}`);
      return j;
    } catch (e) { say("🎨 " + (e.message || e), true); return null; }
  }
  /** 3.572.0 🧰 make (or find) the Sketcher specialist - Rob Kosmalski (lib/sketcherRob.js) - and talk with him here */
  async function addModeller() {
    const q = "Your Sketcher specialist's name (builds 3D things in the Sketcher from what you say - parts, brackets, boxes, furniture, toys - to size, measured and checked, and changes them when you ask; Rob Kosmalski was a toolmaker first):";
    const nm = typeof root.askText === "function" ? await root.askText("🧰 Your Sketcher specialist", q, "Rob Kosmalski") : "Rob Kosmalski";
    if (nm == null || !String(nm).trim()) return null;
    try {
      const go = async () => { const r = await root.fetch("/api/rob/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(nm).trim() }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
      const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🧰 making your Sketcher specialist", go) : await go();
      await fillWho(true); setWho(j.name);
      say(`🧰 ${j.speaksAs || j.name} is ${j.made ? "here" : "ready"} - say what to build and how big${j.llm_file ? "" : "; pick a 🧠 LLM for it (right-click the name)"}`);
      return j;
    } catch (e) { say("🧰 " + (e.message || e), true); return null; }
  }
  /** 3.533.0 🎬 make (or find) the music video scriptwriter - Jesse Paul (lib/scriptJesse.js) - and talk with him here */
  async function addScriptwriter() {
    const q = "Your scriptwriter's name (finds the idea for a music video, writes it scene by scene - the place, what happens, the light, the shot - changes any scene you ask, and puts it on the StoryBoard; Jesse Paul has written videos for a pile of small bands):";
    const nm = typeof root.askText === "function" ? await root.askText("🎬 Your music video scriptwriter", q, "Jesse Paul") : "Jesse Paul";
    if (nm == null || !String(nm).trim()) return null;
    try {
      const go = async () => { const r = await root.fetch("/api/scriptwriter/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(nm).trim() }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
      const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🎬 making your scriptwriter", go) : await go();
      await fillWho(true); setWho(j.name);
      say(`🎬 ${j.speaksAs || j.name} is ${j.made ? "here" : "ready"} - tell ${j.speaksAs || j.name} which song the video is for${j.llm_file ? "" : "; pick a 🧠 LLM for it (right-click the name)"}`);
      return j;
    } catch (e) { say("🎬 " + (e.message || e), true); return null; }
  }
  /** 3.532.0 🎵 make (or find) the songwriter - Leslie Haines (lib/songwriterLeslie.js) - and talk with her here */
  async function addSongwriter() {
    const q = "Your songwriter's name (writes the words, the title and the sound of a song, puts it in the Music docker and changes any part you ask; Leslie Haines has written country, pop and two football club songs):";
    const nm = typeof root.askText === "function" ? await root.askText("🎵 Your songwriter", q, "Leslie Haines") : "Leslie Haines";
    if (nm == null || !String(nm).trim()) return null;
    try {
      const go = async () => { const r = await root.fetch("/api/songwriter/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(nm).trim() }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
      const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🎵 making your songwriter", go) : await go();
      await fillWho(true); setWho(j.name);
      say(`🎵 ${j.speaksAs || j.name} is ${j.made ? "here" : "ready"} - tell ${j.speaksAs || j.name} what the song is about${j.llm_file ? "" : "; pick a 🧠 LLM for it (right-click the name)"}`);
      return j;
    } catch (e) { say("🎵 " + (e.message || e), true); return null; }
  }
  /** 3.530.0 💡 make (or find) the creative director - Jason Lee (lib/directorJason.js) - and talk with him here */
  async function addDirector() {
    const q = "Your creative director's name (he finds the idea, sets the look, the colours and the tone of the project, sends the pieces to your designer and looks them over; Jason Lee ran a creative department):";
    const nm = typeof root.askText === "function" ? await root.askText("💡 Your creative director", q, "Jason Lee") : "Jason Lee";
    if (nm == null || !String(nm).trim()) return null;
    try {
      const go = async () => { const r = await root.fetch("/api/director/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(nm).trim() }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
      const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("💡 making your creative director", go) : await go();
      await fillWho(true); setWho(j.name);
      say(`💡 ${j.speaksAs || j.name} is ${j.made ? "here" : "ready"}${j.designer ? ` - ${((S.speaks || {})[j.designer]) || j.designer} makes the pieces` : " - add your 🎨 designer too, to make the pieces"}${j.llm_file ? "" : "; pick his 🧠 LLM (right-click his name)"}`);
      return j;
    } catch (e) { say("💡 " + (e.message || e), true); return null; }
  }
  /** ＋ Add new character: the Video docker's NEW (its dialog) */
  /** 3.383.0 🗂 make (or find) the assistant - Samantha Guy, called Sam, who knows the college + ACT employment law (lib/assistantCal.js) -
   *  and talk with her here; a name typed instead makes an assistant of that name */
  async function addAssistant() {
    // 3.385.0 (Tim: "after adding sam, she doesn't show up in the list, still asks to add sam"): the desktop app (Electron) has no
    // window.prompt - it gave null and nothing was made. The app's own text box (askText, index.html) asks now.
    const q = "Your assistant's name (she sees your 📅 calendar and ✉ mail and suggests events and replies; Samantha Guy - Sam - knows the college and ACT employment law):";
    const nm = typeof root.askText === "function" ? await root.askText("🗂 Your assistant", q, "Samantha Guy") : root.prompt ? root.prompt(q, "Samantha Guy") : "Samantha Guy";
    if (nm == null || !String(nm).trim()) return null;
    try {
      const go = async () => { const r = await root.fetch("/api/assistant/ensure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(nm).trim() }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
      const j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🗂 making your assistant", go) : await go();
      await fillWho(true); setWho(j.name);
      say(`🗂 ${j.speaksAs || j.name} is ${j.made ? "here" : "ready"}${j.pack && j.pack.entries ? ` - ${j.pack.entries} notes on the college and ACT employment law` : ""}${j.llm_file ? "" : " - pick her 🧠 LLM (right-click her name)"}`);
      return j;
    } catch (e) { say("🗂 " + (e.message || e), true); return null; }
  }
  function addNew() {
    const b = $("chNew");
    if (!b) { say("＋ the characters live in the Video docker - open it (its NEW button makes one)", true); return false; }
    b.click(); say("＋ make the character in its dialog - it shows in 🎭 here when it is saved"); fillAt = 0; return true;
  }
  /** ⤓ Import character: .zip files from the original bitGen (the character bar's ⤓ IMPORT does the same) */
  function importChars(files) {
    const run = async (fs) => {
      const L = [...(fs || [])].filter((f) => /\.zip$/i.test(f.name)); if (!L.length) { say("⤓ pick .zip character files", true); return []; }
      let out = [];
      if (root.H3CharImport && root.H3CharImport.importFiles) out = await root.H3CharImport.importFiles(L);
      else for (const f of L) { const fd = new root.FormData(); fd.append("zip", f, f.name); const go = async () => { const r = await root.fetch("/api/characters/import", { method: "POST", body: fd }); return Object.assign({ file: f.name }, await r.json().catch(() => ({ ok: false, error: "HTTP " + r.status }))); }; out.push(root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("⤓ Importing " + f.name, go) : await go()); }
      const ok = out.filter((r) => r && r.ok);
      await fillWho(true);
      if (ok.length) setWho(ok[0].name); else say("⤓ nothing imported" + (out[0] && out[0].error ? " - " + out[0].error : ""), true);
      return out;
    };
    if (files) return run(files);
    const inp = el("input", { type: "file", accept: ".zip,application/zip", multiple: "", style: "display:none" });
    inp.onchange = () => { run(inp.files); inp.remove(); }; doc.body.appendChild(inp); inp.click();
    return null;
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
    const IO = S.ctx === "imageedit" ? IE_OPS[t] : null;
    if (IO && IO.editOnly) {   // 3.285.0: only the styles that can edit; picked: the prompt docker's when it can, else Qwen Image 2.1 edit
      const IE = root.imageEditorInstance && root.imageEditorInstance.E, ids = IE && IE.S && IE.S.engines && IE.S.engines.edit ? IE.S.engines.edit.map((x) => x.id) : [];
      const eo = editOptions([...src.options].filter((o) => !o.disabled).map((o) => ({ value: o.value, text: o.textContent })), ids, src.value, keep ? was : null);   // 3.370.0: the prompt docker's own pick first - the quick prompt kept an old one and pushed it back (Tim: the quick prompt returns nonsense)
      dst.innerHTML = eo.list.map((o) => `<option value="${esc(o.value)}">${esc(o.text)}</option>`).join("") || `<option value="">(no edit style - install Qwen Image 2.1 edit)</option>`;
      dst.value = eo.pick;
    } else {
      dst.innerHTML = [...src.options].map((o) => `<option value="${esc(o.value)}"${o.disabled ? " disabled" : ""}>${esc(o.textContent)}</option>`).join("");
      dst.value = keep && [...dst.options].some((o) => o.value === was) ? (src.value === was ? was : src.value) : src.value;
    }
    $("qpGo").textContent = t === "llm" ? "💬 Send" : t === "3d" ? "🧊 Generate" : IO ? TYPES[t] : "✨ Generate";
  }
  function setCtx(ctx, force) {
    const c = CTX[ctx] ? ctx : "general"; if (!force && c === S.ctx) return;
    S.ctx = c; if (!S.auto) LS.set("ctx", c);
    if (!$("qpType")) return;
    if (c === "imageedit" && !LS.get("edit3285", "")) { LS.set("edit3285", "1"); if (LS.get("type.imageedit", "") === "image") LS.set("type.imageedit", "edit"); }   // 3.285.0: ✏ Edit is the image editor's kind now (Tim's had Image - which cannot edit)
    const ts = typesFor(c), want = LS.get("type." + c, ts[0]);
    $("qpType").innerHTML = ts.map((t) => `<option value="${t}">${esc(TYPES[t])}</option>`).join("");
    $("qpType").value = ts.includes(want) ? want : ts[0];
    const o = $("qpCtx").querySelector('option[value="auto"]'); if (o) o.textContent = "Auto - " + CTX[S.last];
    styles(); load(); lockIn(true);
  }
  /* 3.277.0: LOCKED inside its docker */
  const winEl = () => (docked() ? $("sf-" + SFID) : $("qpPanel"));
  function hostEl(ctx) {
    for (const id of HOSTS[ctx] || []) { const h = $(id); if (!h) continue; const r = h.getBoundingClientRect(); if (r.width > 120 && r.height > 120 && !h.classList.contains("dockgone") && !h.classList.contains("collapsed")) return h; }
    return null;
  }
  let dragging = false;
  /** 3.281.0 (Tim: "when image-editor is in focus, confine quick prompt docker to the image-editor docker"): the image editor in its full
   *  screen / 🎨 focus mode, or the keyboard in it */
  const ieFull = () => !!(doc.body && (doc.body.classList.contains("ie-full") || doc.body.classList.contains("ie-focus")));
  /** 3.364.0: a picture is open in the image editor and its docker shows */
  const iePicture = () => { const E = root.imageEditorInstance && root.imageEditorInstance.E, d = $("imageeditdock"); return !!(E && E.S && E.S.w && d && !d.classList.contains("dockgone")); };
  const ieFocus = () => { if (ieFull()) return true; const a = doc.activeElement; return !!(a && a.closest && a.closest("#imageeditdock")); };
  /** keep the floating window inside its docker; first = it was just opened / its docker changed (put it in the docker's lower right) */
  function lockIn(first) {
    const w = winEl(); if (!w || !isOpen() || dragging) return false;
    if (ieFull() && S.ctx !== "imageedit") { setCtx("imageedit"); first = true; }   // 3.281.0: the image editor fills the window - the quick prompt is its own
    if (docked() && !w.classList.contains("df-float")) {   // docked into a docker / tabbed: it is inside one already - unless the image editor covers it
      const fw = root.SecFloat.windows[SFID], hi = S.ctx === "imageedit" && ieFull() ? hostEl("imageedit") : null;
      if (!hi || !fw || !fw.panel || !fw.panel.float) return false;
      const R0 = hi.getBoundingClientRect(); fw.panel.float(Math.round(R0.right - 394), Math.round(R0.bottom - 474), 380, 460); first = true;
      if (!w.classList.contains("df-float")) return false;
    }
    const h = hostEl(S.ctx); if (!h) return false;
    const R = h.getBoundingClientRect(), r = w.getBoundingClientRect(), H = { x: R.left, y: R.top, w: R.width, h: R.height };
    const inside = r.left >= H.x && r.top >= H.y && r.right <= H.x + H.w && r.bottom <= H.y + H.h;
    if (inside && !first) return false;
    const c = clampIn(first && !inside ? { x: H.x + H.w - r.width - 14, y: H.y + H.h - r.height - 14, w: r.width, h: r.height } : { x: r.left, y: r.top, w: r.width, h: r.height }, H, 6);
    if (c.x === Math.round(r.left) && c.y === Math.round(r.top) && c.w === Math.round(r.width) && c.h === Math.round(r.height)) return false;
    w.style.left = c.x + "px"; w.style.top = c.y + "px"; w.style.right = "auto"; w.style.bottom = "auto";
    if (c.w !== Math.round(r.width)) w.style.width = c.w + "px"; if (c.h !== Math.round(r.height)) w.style.height = c.h + "px";
    if (docked()) { const f = root.SecFloat.state(SFID); if (f) { f.x = c.x; f.y = c.y; if (c.w !== Math.round(r.width)) f.w = c.w; if (c.h !== Math.round(r.height)) f.h = c.h; } }
    S.lockedTo = h.id; return true;
  }
  async function load() {
    const ctx = convo();
    try { const j = await (await root.fetch("/api/quick/history?ctx=" + encodeURIComponent(ctx))).json(); if (ctx === convo()) { S.msgs = (j.messages || []).slice(-80); paint(); } }
    catch (e) { S.msgs = []; paint(); }
  }
  /** 3.386.0 / 3.388.0: a character's name tag ("🗂 Sam") and a bubble's words ("Sam is typing" + dots while it answers) */
  function bubbleTag(m) {
    if (!(m.who && m.role === "assistant")) return "";
    const nm = ((S.speaks || {})[m.who]) || m.who, at = +(m.at || m.t || 0), W = root.H3ChatWhen;
    // 3.438.0: "12:50 : Sam", "yesterday at 12:50 : Sam", "15 Dec 2026 12:50 : Sam" (static/chatwhen.js) - not while it is typing
    const lab = W && at && !m.thinking ? `<span data-at="${at}" data-who="${esc(nm)}">${esc(W.label(at, nm))}</span>` : esc(nm);
    return `<span class="qptag" title="${esc(m.who)}">${(S.assistants || []).includes(m.who) ? "🗂" : (S.directors || []).includes(m.who) ? "💡" : (S.designers || []).includes(m.who) ? "🎨" : (S.songwriters || []).includes(m.who) ? "🎵" : (S.scriptwriters || []).includes(m.who) ? "🎬" : (S.modellers || []).includes(m.who) ? "🧰" : "🎭"} ${lab}</span>`;
  }
  /** 3.438.0: your own line in a talk with a character - "12:50 : you" */
  function youTag(m) { const at = +(m.at || m.t || 0), W = root.H3ChatWhen; return m.role === "user" && W && at && (m.to || S.who) ? `<span class="qptag" data-at="${at}" data-who="you">${esc(W.label(at, "you"))}</span>` : ""; }
  function bubbleText(m) {
    if (m.thinking && m.who && !m.text) return `${esc(((S.speaks || {})[m.who]) || m.who)} is typing<span class="qptyping" aria-hidden="true"><i></i><i></i><i></i></span>`;
    return esc(m.text || (m.thinking ? "…thinking" : ""));
  }
  /** 3.407.0: "↪ over to Kevin" under a reply that passed Tim on; "🎨 designing: …" under the designer's reply that started a design */
  function extra(m) {
    return (m.npcs && m.npcs.length ? `<div class="qpnpc dim" style="font-size:11.5px;margin-top:3px">👥 ${m.npcs.map((n) => `met ${esc(n.name)}${n.owns ? ", who owns " + esc(n.owns) : ""}`).join(" · ")} - added to 🌍 ▸ 👥 NPCs</div>` : "")   // 3.485.0
      + (m.handoff ? `<div class="qphand dim" style="font-size:11.5px;margin-top:3px">↪ over to ${esc(m.handoff.speaks || m.handoff.to)}</div>` : "")
      + (root.H3Director ? root.H3Director.directionHtml(m.direction) + root.H3Director.jobsHtml(m.jobs) : "")   // 3.530.0: 💡
      + (m.song && root.H3SongCard ? root.H3SongCard.html(m.song) : "")   // 3.532.0: 🎵
      + (m.build && root.H3BuildCard ? root.H3BuildCard.html(m.build) : "")   // 3.572.0: 🧰
      + (m.script && root.H3ScriptCard ? root.H3ScriptCard.html(m.script) : "")   // 3.533.0: 🎬
      + (m.design ? `<div class="qpdesign dim" style="font-size:11.5px;margin-top:3px">🎨 ${m.design.edit ? "" : "designing in bitGen: "}${esc(m.design.brief)}${m.design.summary ? "<br>" + esc(m.design.summary) : " - the plan is in the prompt chat"}</div>` : "");
  }
  function bubble(m, i) {
    const cp = `<button type="button" class="ghost" data-qp="copy" data-i="${i}" title="Copy this message">⧉ Copy</button>`;
    // 3.388.0 (Tim: "when having a chat with a character including sam, don't use copy,retry,generate this buttons, only use these in
    // image,music or video modes, not llm mode"): a talk is a talk - no buttons under it
    const media = m.media && root.H3Selfie ? root.H3Selfie.mediaHtml(m.media) : "";   // 3.403.0: 🤳 the selfie under her words
    // 3.527.0: 🧠 Use … for it - before the plain talk's bubbles (since 3.388.0 the words said so and the button was not there in 💬 LLM)
    if (m.need) return `<div class="qpm assistant" data-i="${i}"><span class="qptx">${esc(m.text)}</span><div class="qpacts"><button type="button" class="ghost" data-qp="usellm" data-i="${i}" title="Give ${esc(m.need)} the LLM picked in the prompt docker as its own (you can change it later - 🧠 beside its name in the chat docker), then ask again">🧠 Use ${esc(llmName() || "the prompt docker's LLM")} for ${esc(m.need)}</button></div></div>`;   // 3.348.0
    if (!actsShown(($("qpType") || {}).value, S.who)) return `<div class="qpm ${m.role === "assistant" ? "assistant" : "user"}${m.thinking ? " thinking" : ""}${m.note ? " note" : ""}" data-i="${i}">${bubbleTag(m)}<span class="qptx">${bubbleText(m)}</span>${media}${extra(m)}</div>`;
    const acts = m.role === "assistant" ? (m.text && !m.thinking ? `<div class="qpacts"><button type="button" class="ghost" data-qp="gen" data-i="${i}" title="Generate from this reply (its prompt fence, else all of it) - the kind and style below">✨ Generate this</button><button type="button" class="ghost" data-qp="edit" data-i="${i}" title="Put its prompt in the box to change it first">✎</button>${cp}</div>` : "")
      : `<div class="qpacts mine"><button type="button" class="ghost" data-qp="retry" data-i="${i}" title="${m.gen ? "Make it again - the same kind (" + esc(TYPES[m.gen.type] || m.gen.type) + "), the style picked now" : "Ask this again"}">↻ Retry</button>${cp}</div>`;
    const tag = m.who && m.role === "assistant" ? bubbleTag(m) : m.role === "user" && !m.gen && youTag(m) ? youTag(m) : m.gen ? `<span class="qptag">${esc(TYPES[m.gen.type] || m.gen.type)}${m.gen.layers && m.gen.layers.length ? " · ▦ " + esc(m.gen.layers.join(", ")) : ""}${m.gen.style ? " · " + esc(m.gen.style) : ""}${m.gen.to ? " → " + esc(m.gen.to) : ""}</span>` : "";
    return `<div class="qpm ${m.role === "assistant" ? "assistant" : "user"}${m.gen ? " gen" : ""}${m.thinking ? " thinking" : ""}" data-i="${i}">${tag}<span class="qptx">${bubbleText(m)}</span>${media}${extra(m)}${acts}</div>`;
  }
  /** ↻ Retry: a chat turn asked again; a generate made again (its kind picked back if this docker has it) */
  function retry(m) {
    if (S.busy) { say("wait for the reply first", true); return null; }
    if (!m.gen) return send(m.text);
    const ty = $("qpType"); if (ty && [...ty.options].some((o) => o.value === m.gen.type) && ty.value !== m.gen.type) { ty.value = m.gen.type; LS.set("type." + S.ctx, ty.value); styles(); }
    return generate(m.text);
  }
  /** ⧉ Copy (the clipboard, else a hidden box + copy) */
  async function copy(text, btn) {
    let ok = false;
    try { if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) { await root.navigator.clipboard.writeText(String(text || "")); ok = true; } } catch (e) { /* the fallback */ }
    if (!ok) { try { const t = el("textarea", { style: "position:fixed;left:-9999px;top:0" }); t.value = String(text || ""); doc.body.appendChild(t); t.select(); ok = doc.execCommand("copy"); t.remove(); } catch (e) { ok = false; } }
    if (btn) { const was = btn.textContent; btn.textContent = ok ? "✓ Copied" : "✗"; setTimeout(() => { btn.textContent = was; }, 1200); }
    S.copied = ok ? String(text || "") : null; return ok;
  }
  function paint() {
    const L = $("qpLog"); if (!L) return;
    L.innerHTML = S.msgs.length ? S.msgs.map(bubble).join("") : S.who ? `<div class="qpempty">🎭 ${esc(S.who)}: ask your specialist (Enter) - it answers with its own LLM, persona and memory; ✨ Generate still makes things for ${esc(CTX[S.ctx])}.</div>`
      : `<div class="qpempty">${esc(CTX[S.ctx])}: chat here (Enter) - the replies come in live - or ✨ Generate straight from the box. Ask how to do anything in bitGen: the assistant reads the Help.</div>`;
    // 3.383.0 🗂 an assistant's event cards under its answer (ext/promptdock/ptassistant.js); a decision goes into this talk (POST /api/quick/decide)
    if (root.H3Assistant) S.msgs.forEach((m, i) => { const el = (m.cards || m.changes || m.mail || m.sources || m.opened || m.maps || m.report) && L.querySelector(`.qpm[data-i="${i}"]`); if (!el) return;
      if (m.report && root.H3Assistant.report) root.H3Assistant.report(el, m.report);   // 3.399.0 📄
      if (m.sources && root.H3Assistant.sources) root.H3Assistant.sources(el, m.sources);   // 3.393.0 🌐
      if (m.opened && root.H3Assistant.opened) root.H3Assistant.opened(el, m.opened);   // 3.459.0 📎
      if (m.maps && root.H3Assistant.maps) root.H3Assistant.maps(el, m.maps);   // 3.395.0 🗺
      if (m.cards) root.H3Assistant.cards(el, m.cards, m.who, { onDecide: (line, c) => decide(m.who, line, c) });
      if (m.changes && root.H3Assistant.changeCards) root.H3Assistant.changeCards(el, m.changes, m.who, { onDecide: (line, c) => decide(m.who, line, c) });   // 3.527.0
      if (m.mail) root.H3Assistant.mailCards(el, m.mail, m.who, { onDecide: (line, c) => decide(m.who, line, c) }); });   // 3.385.0 ✉
    // 3.499.0 🖼 "can I have that?" - a character's ask for something in the reference pictures (static/refwant.js); its answer stays on m.want
    if (root.H3RefWant) S.msgs.forEach((m, i) => { const el = m.want && L.querySelector(`.qpm[data-i="${i}"]`); if (el) root.H3RefWant.card(el, m.want, ((S.speaks || {})[m.who]) || m.who, { name: m.who }); });
    L.scrollTop = L.scrollHeight;
  }
  /* 3.403.0 🤳 / 🎥 a selfie: their words at once, the picture / video under them when it is made (static/charselfie.js) */
  const SHOTS = ["qpSelfie", "qpVSelfie", "qpPhoto", "qpVideo", "qpImm"];   // 3.417.0  3.421.0: + 🎭
  /** 3.416.0: 👗 the selfie buttons' tips + their look right now (lib/characterLook.js) */
  function tipFor(look) {
    const t = root.H3QpLook && look ? root.H3QpLook.tipOf(look) : "";
    [["qpSelfie", "🤳 A selfie - they send a photo of themselves right now"], ["qpVSelfie", "🎥 A video selfie - a few seconds of them on their phone"]].forEach(([id, base]) => {
      const b = $(id); if (!b) return; if (!b.dataset.tip0) b.dataset.tip0 = b.title || base; b.title = b.dataset.tip0 + (t ? "\n👗 " + t : "");
    });
  }
  async function selfie(kind, shot, o) {
    const name = (o && o.name) || S.who; if (!name || !root.H3Selfie) return;
    const icon = shot === "photo" ? (kind === "video" ? "📹" : "📷") : kind === "video" ? "🎥" : "🤳";
    if (!(o && o.quiet)) S.msgs.push({ role: "user", text: icon, at: Date.now(), to: name });   // 3.438.0: its time; 3.439.0: quiet = asked in words - no 🤳 bubble of yours
    const me = { role: "assistant", text: "", thinking: true, who: name }; S.msgs.push(me); paint();
    const turns = S.msgs.filter((m) => !m.thinking && m.text && (m.role === "user" || m.role === "assistant")).slice(-8).map((m) => ({ role: m.role, content: m.text }));
    try {
      await root.H3Selfie.take(name, kind, { shot: shot || "selfie", turns, llm_file: llmName(), speaks: ((S.speaks || {})[name]) || name,
        onNote: (t) => { S.msgs.splice(S.msgs.indexOf(me) + 1, 0, { role: "assistant", text: t, note: true }); paint(); say(t); },   // 3.408.3: its portrait first
        onLook: (look) => tipFor(look),
        onSay: (line) => { me.thinking = false; me.at = Date.now(); me.text = line + " " + icon + "…"; paint(); },
        onMedia: (names) => { me.text = me.text.replace(/ (🎥|🤳|📷|📹)…$/, ""); me.media = [...new Set((me.media || []).concat(names))]; paint(); } });   // 3.437.0: a video's photo, then the video
      say(icon + " " + (shot === "photo" ? (kind === "video" ? "the video" : "the photo") : kind === "video" ? "the video selfie" : "the selfie") + " is queued - it comes into the chat when it is made");
    } catch (e) { me.thinking = false; me.text = "⚠ " + (e.message || e); if (e.need === "llm") Object.assign(me, { need: name }); paint(); }
  }
  // 3.388.0: what the assistant says after a card is decided is HER message (ptassistant.js sayLine), saved as her turn
  function decide(who, line, card) {
    if (who === S.who) { S.msgs.push({ role: "assistant", text: line, who }); }
    root.fetch("/api/quick/decide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: who, text: line, role: "assistant", id: (card && card.id) || "", done: (card && card.done) || "" }) }).catch(() => {});
    root.setTimeout(paint, 0);
  }
  const say = (t, bad) => { const m = $("qpMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8a80" : ""; } };
  function focusBox() { const t = $("qpText"); if (t) setTimeout(() => t.focus(), 30); }
  /** Enter: chat with the prompt docker's LLM, the reply streamed in */
  const llmName = () => { const s = $("llmSel"); return s && s.value ? String(s.value).split(/[\\/]/).pop() : ""; };
  /** 3.348.0 🎭 a character answers (its own LLM / memory - not streamed) */
  async function talk(t) {
    const name = S.who, key = convo();
    const shown = S.shown || ""; S.shown = "";
    S.msgs.push({ role: "user", text: shown || t, at: Date.now(), to: name }); const me = { role: "assistant", text: "", thinking: true, who: name }; S.msgs.push(me); paint();   // 3.438.0: its time
    const from = S.from || "", hop = S.hop || 0; S.from = ""; S.hop = 0;   // 3.407.0: 🤝 who passed Tim here (one message only)
    // 3.447.0 (Tim: "yes please build the streaming"): its words show as they are written (static/talkstream.js); with 🎭 + 🔊 each finished
    // sentence is spoken at once, the whole answer is not said again at the end
    const st = { said: 0, spoke: false, last: "" };
    const voicedQ = () => !!(root.H3Roleplay && root.H3Roleplay.on && root.H3Roleplay.on() && root.H3CharVoice && root.H3CharVoice.on && root.H3CharVoice.on());
    const onText = (v, raw, meta) => {
      if (meta && meta.reset) { st.said = 0; st.last = ""; me.text = root.H3TalkStream.toolLine(meta); me.thinking = false; if (key === convo()) paint(); return; }   // 3.448.0: 🌐
      st.last = v; if (v) { me.text = v; me.thinking = false; if (key === convo()) live(me); }   // 3.527.0: only this bubble - the whole list painted for each word took the keyboard out of a card you were typing in
      if (voicedQ() && root.H3TalkStream) { const sp = root.H3TalkStream.sentences(v, st.said); st.said = sp.next; for (const x of sp.said) { root.H3CharVoice.say(name, x); st.spoke = true; } } };
    const qbody = { name, text: t, llm_file: llmName(), from, immersive: !!(root.H3Roleplay && root.H3Roleplay.on()) }; try { if (root.H3OpenDocs) qbody.open = root.H3OpenDocs.now(); } catch (e) { /* the talk goes without it */ }   // 3.539.0: 📂 the document that is open
    const go = async () => { try { const K = root.H3RefKeep; if (K && K.save) await Promise.race([Promise.resolve(K.save()).catch(() => {}), new Promise((ok) => root.setTimeout(ok, 2500))]); } catch (e) { /* fine */ }   // 3.490.0: the reference docker as it is now
      if (root.H3TalkStream) return root.H3TalkStream.post("/api/quick/talk", qbody, onText);
      const r = await root.fetch("/api/quick/talk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(qbody) });   /* 3.421.0: 🎭 */ return r.json()   /* 3.352.0: the prompt docker's pick, for 🧭 */.catch(() => ({ ok: false, error: "HTTP " + r.status })); };
    let j;
    try { j = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("💬 " + (((S.speaks || {})[name]) || name) + " is typing", go) : await go(); } catch (e) { j = { ok: false, error: e.message || String(e) }; }
    me.thinking = false; me.at = Date.now();
    // 3.438.0 📔 "let's look at your album": its album opens (static/charalbum.js)
    if (j && j.ok && j.album && root.H3CharAlbum) root.setTimeout(() => { root.H3CharAlbum.open(j.album.name || name).catch(() => {}); }, 300);
    // 3.439.0 🤳 asked for in words / its own choice: its 🤳 / 🎥 into the queue at once (lib/characterShots.js)
    if (j && j.ok && j.shot && j.shot.kind) root.setTimeout(() => { selfie(j.shot.kind === "video" ? "video" : "image", "selfie", { quiet: true, name }); }, 400);
    if (j && j.ok) { me.text = j.reply; if (j.suggestions && j.suggestions.length) me.cards = j.suggestions; if (j.changes && j.changes.length) me.changes = j.changes; if (j.replies && j.replies.length) me.mail = j.replies; if (j.sources && j.sources.length) me.sources = j.sources; if (j.opened && j.opened.length) me.opened = j.opened; if (j.maps && j.maps.length) me.maps = j.maps; if (j.report) { me.report = j.report; if (root.H3Assistant && root.H3Assistant.openReport) root.H3Assistant.openReport(j.report); } say(j.away || ""); }   /* 3.605.0: 🔒 her model is not on this computer - what she could not see */   // 3.399.0: 📄 her report - shown and opened   // 3.383.0: 🗂 the assistant's event cards
    else if (j && j.need === "llm") { Object.assign(me, { text: "🧠 " + (j.error || name + " has no LLM of its own yet"), need: name, ask: t }); say(""); }
    else { me.text = "⚠ " + ((j && j.error) || "no answer"); say(name + " did not answer", true); }
    S.busy = false; if (key === convo()) paint();
    if (j && j.ok && st.spoke && root.H3TalkStream) { const rest = root.H3TalkStream.sentences(st.last + "\n", st.said).said.join(" "); if (rest && voicedQ()) root.H3CharVoice.say(name, rest); j.spoken = true; }   // 3.447.0
    if (j && j.ok && root.H3Roleplay) root.H3Roleplay.react(j.name || name, j);   // 3.421.0: 🎭 its voice + its sounds
    if (j && j.ok && j.npcs && j.npcs.length) { me.npcs = j.npcs; paint(); }
    if (j && j.ok && j.want) { me.want = j.want; paint(); }   // 3.499.0: 🖼 it asks for something in your reference pictures   // 3.485.0: 👥 met someone (🌍 ▸ 👥 NPCs)
    if (j && j.ok && j.build && root.H3BuildCard) { me.build = j.build; paint(); root.H3BuildCard.run(me.build, { paint, say: (x) => say(x) }); }   // 3.572.0: 🧰 Rob builds it
    if (j && j.ok && j.script) { me.script = Object.assign({}, j.script, { old: !j.script.fresh }); paint(); if (root.H3ScriptCard) await root.H3ScriptCard.take(j.script, { say: (x) => { say(x); } }); }   // 3.533.0: 🎬 his script
    if (j && j.ok && j.song) { me.song = Object.assign({}, j.song, { old: !j.song.fresh }); paint(); if (root.H3SongCard) await root.H3SongCard.take(j.song, { say: (x) => { say(x); } }); }   // 3.532.0: 🎵 her song
    if (j && j.ok && j.handoff) handOff(me, j, t, hop);          // 3.407.0: 🤝 the specialist carries on
    else if (j && j.ok && root.H3Director && root.H3Director.mine(j)) direct(me, j, key);   // 3.530.0: 💡 the creative director's
    else if (j && j.ok && j.design) design(me, j, key);          // 3.407.0: 🎨 Kevin designs it
    else if (j && j.ok && j.photos) photos(me, j);               // 3.420.0: 🖼 photos for a website - the window to pick them
    return me.text;
  }
  /** 3.407.0 🤝 (Tim: "if we ask one character they can send us to the specialist and continue next"): the specialist's talk opens here and
   *  it is asked Tim's OWN words (never the first character's paraphrase - nothing private rides along); two hops at most */
  async function handOff(me, j, t, hop) {
    me.handoff = j.handoff; paint();
    if (hop >= 2 || !j.handoff.to) return;
    say(`↪ ${j.speaks || j.name} passed you to ${j.handoff.speaks || j.handoff.to}`);
    try { await setWho(j.handoff.to); } catch (e) { /* the talk still goes */ }
    S.from = j.speaks || j.name || ""; S.hop = hop + 1;
    // 3.461.0: the note about Tim (third person) goes to them, shown as who passed what
    const note = String(j.handoff.brief || t || "");
    S.shown = `↪ ${j.speaks || j.name} → ${j.handoff.speaks || j.handoff.to}: ${note}`;
    return send(note);
  }
  /** 3.407.0 🎨 the designer's DESIGN line: a 🎯 goal on his own LLM (ext/promptdock/ptgoal.js H3Goal.run - its plan card is in the prompt chat);
   *  how it went comes back under his words here */
  async function design(me, j, key) {
    me.design = { brief: j.design.brief, edit: j.design.edit ? true : undefined }; paint();
    if (!root.H3Goal || !root.H3Goal.run) { me.design.summary = "the prompt docker is not loaded - open it to let him design"; paint(); return; }
    say(`🎨 ${j.speaks || j.name} is designing - follow the plan in the prompt chat (⏹ stops it)`);
    let out = ""; try { out = await root.H3Goal.run(j.design.brief, { llm_file: j.design.llm || "", who: j.speaks || j.name, char: j.name || "", edit: j.design.edit || null }); } catch (e) { out = "⚠ " + (e.message || e); }
    me.design.summary = String(out || "").split("\n")[0]; if (key === convo()) paint();
    try { root.fetch("/api/designer/done", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: j.name || "", brief: j.design.brief, summary: me.design.summary }) }).catch(() => {}); } catch (e) { /* only the note */ }
  }
  /** 3.530.0 💡 the creative director: his direction as a card, his list of pieces made one by one, his notes on a piece (static/director.js) */
  async function direct(me, j, key) {
    const d = j.direction; if (d) me.direction = d.now ? { name: d.now.name || "", at: d.now.at, lines: d.lines } : { off: true };
    if (j.jobs) me.jobs = j.jobs; if (j.design) me.design = { brief: j.design.brief, edit: true };
    paint(); if (!j.jobs && !j.design) return;
    say(`💡 ${j.speaks || j.name} has it in hand - follow the plan in the prompt chat (⏹ stops it)`);
    await root.H3Director.run(j, { speaks: j.speaks || j.name, say: (t) => decide(j.name, t), paint: () => { if (j.design) me.design.summary = j.design.summary; if (key === convo()) paint(); } });
    if (j.design && me.design.summary) try { root.fetch("/api/designer/done", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: j.name || "", brief: j.design.brief, summary: me.design.summary }) }).catch(() => {}); } catch (e) { /* only the note */ }
  }
  /** 3.420.0 🖼 the designer's PHOTOS line: the window comes up (static/photoprep.js) - Tim picks the photos, he prepares them; how it went
   *  comes back as his message (kept in the talk - decide) */
  function photos(me, j) {
    me.photos = true; paint();
    if (!root.H3PhotoPrep) { say("the photo window is not loaded", true); return; }
    const who = j.speaks || j.name;
    say(`🖼 pick the photos in the window - ${who} prepares them`);
    root.H3PhotoPrep.open(j.photos, { who, onDone: (line) => { decide(j.name, line); say(line); } });
  }
  async function useLlm(m) {
    const f = llmName(); if (!f) { say("pick an LLM in the prompt docker first", true); return false; }
    try { const r = await root.fetch("/api/characters/llm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: m.need, llm_file: f }) }); const j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || r.statusText); }
    catch (e) { say("✗ " + (e.message || e), true); return false; }
    const ask = m.ask, i = S.msgs.indexOf(m); if (i > 0 && S.msgs[i - 1].role === "user") S.msgs.splice(i - 1, 2); else if (i >= 0) S.msgs.splice(i, 1); paint();
    say(`🧠 ${m.need} thinks with ${f} now`); return send(ask);
  }
  async function send(text) {
    const ta = $("qpText"), t = String(text != null ? text : ta.value).trim();
    if (!t || S.busy) return null;
    if (S.who) { S.busy = true; if (text == null) ta.value = ""; return talk(t); }   // 3.348.0 🎭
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
  async function clearChat() { try { await root.fetch("/api/quick/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: convo() }) }); } catch (e) { /* shown below */ }
    // 3.454.0: with a character - its fresh start too (older talks no longer recalled - lib/characterFresh.js)
    if (S.who) { try { await root.fetch("/api/characters/fresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: S.who }) }); } catch (e) { /* the chat is still new */ } } S.msgs = []; paint(); say("🆕 a new conversation " + (S.who ? "with " + S.who + " - a fresh start: older talks are no longer recalled" : "for " + CTX[S.ctx])); }
  /** ✨ Generate: the left ▾'s kind with the right ▾'s style, through the prompt docker's own queue */
  async function generate(textIn) {
    const type = $("qpType").value, ta = $("qpText");
    let t = String(textIn != null ? textIn : ta.value).trim();
    if (!t) { const lastA = [...S.msgs].reverse().find((m) => m.role === "assistant" && m.text && !m.thinking && !/^⚠/.test(m.text)); if (lastA) t = promptOf(lastA.text).text; }
    if (!t) { say("write what to make (or chat first and ✨ the reply)", true); return null; }
    if (type === "llm") { if (textIn == null) ta.value = ""; return send(t); }
    if (typeof root.generateFrom !== "function") { say("the prompt docker is not here - its Generate does the work", true); return null; }
    const IO = S.ctx === "imageedit" ? IE_OPS[type] : null;   // 3.285.0: ✏ Edit / 🔁 Refine / 🖼 New background on the selected / picked layers
    if (IO && !(root.H3ImgOp && typeof root.H3TakeGenerate === "function")) { say("the image editor's ✏ Edit is not loaded - open the image editor", true); return null; }
    const IEe = root.imageEditorInstance && root.imageEditorInstance.E;
    if (IO && !(IEe && IEe.S && IEe.S.w)) { say("open a picture in the image editor first - ✏ Edit works on its layers", true); return null; }
    $("qpStyle2").onchange();   // the style picked here is the prompt docker's pick
    const gm = gmOf(type), job = { ctx: S.ctx, type, gm, text: t, at: Date.now() };
    if (IO) {
      const pk = IEe.picked ? IEe.picked().filter((L) => L && !L.control) : [], names = (pk.length ? pk : [IEe.layer()]).filter(Boolean).map((L) => L.name);
      const so2 = $("qpStyle2").selectedOptions && $("qpStyle2").selectedOptions[0], gen2 = { type, style: so2 ? so2.textContent.trim().slice(0, 120) : "", layers: names.slice(0, 3) };
      S.msgs.push({ role: "user", text: t, gen: Object.assign({ to: "the image editor's results (✓ Apply keeps one as a layer)" }, gen2) }); paint();
      try { root.fetch("/api/quick/note", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: S.ctx, text: t, gen: gen2 }) }).catch(() => {}); } catch (e) { /* kept in the window anyway */ }
      if (textIn == null) ta.value = "";
      root.H3ImgOp.set(IO.op);   // the prompt docker's ▾ follows - its Generate does exactly what the prompt docker's ✏ Edit does
      const what = names.length > 1 && IO.op !== "refine" ? `${names.slice(0, 3).join(" + ")} composed` : `"${names[0] || "the picture"}"`;
      say(`${TYPES[type]}: ${what} - the result comes into the image editor (✓ Apply keeps it as a layer)`);
      try { await root.generateFrom("image", t); } catch (e) { say("✗ " + (e.message || e), true); }
      return job;
    }
    const so = $("qpStyle2").selectedOptions && $("qpStyle2").selectedOptions[0], gen = { type, style: so ? so.textContent.trim().slice(0, 120) : "" };   // 3.277.0: your instruction in the chat
    S.msgs.push({ role: "user", text: t, gen: Object.assign({ to: where(job) }, gen) }); paint();
    try { root.fetch("/api/quick/note", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ctx: S.ctx, text: t, gen }) }).catch(() => {}); } catch (e) { /* kept in the window anyway */ }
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
    S.last = c; if (S.auto && S.built && (!isOpen() || S.ctx === "general")) setCtx(c);   // 3.277.0: while open it stays with its docker (locked); 3.364.0: a General chat follows the docker clicked
    const o = $("qpCtx") && $("qpCtx").querySelector('option[value="auto"]'); if (o) o.textContent = "Auto - " + CTX[c];
  }
  function toggle(on) {
    panel();
    if (docked()) root.SecFloat.show(SFID, on);
    else { const p = $("qpPanel"); p.hidden = on === undefined ? !p.hidden : !on; const b = $("tQp"); if (b) b.classList.toggle("on", !p.hidden); }
    if (isOpen()) { if (ieFocus()) setCtx("imageedit"); else if (S.auto) setCtx(startCtx({ last: S.last, iePicture: iePicture() })); lockIn(true); focusBox(); }   // 3.281.0: opened from the image editor = its own; 3.364.0: a picture open there = its own too
    return isOpen();
  }
  function key(e) {   // Ctrl+Shift+Space anywhere (typing too - it types nothing); 3.265.1: was Ctrl+Space (Tim: "so we can call it in fullscreen mode")
    if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && (e.code === "Space" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); toggle(); }
  }
  function boot() {
    style();
    doc.addEventListener("keydown", key, true);
    doc.addEventListener("pointerdown", track, true);
    doc.addEventListener("pointerdown", (e) => { const w = winEl(); if (w && e.target && w.contains(e.target) && e.target.closest && e.target.closest(".sfhead, .qphead, .dfg")) dragging = true; }, true);
    doc.addEventListener("pointerup", () => { if (dragging) { dragging = false; setTimeout(() => lockIn(), 0); } }, true);
    setInterval(() => { if (S.built && isOpen()) lockIn(); }, 300);
    if (root.addEventListener) root.addEventListener("resize", () => lockIn());
    doc.addEventListener("h3:generated", (e) => { routed(e.detail).catch((x) => say("✗ " + (x.message || x), true)); });
    const sb = $("statusbar");
    if (sb && !$("tQp")) {
      const b = el("button", { id: "tQp", type: "button", title: "💬 LLM chat (Ctrl+Shift+Space) - ask the assistant (it reads the Help) or one of your 🎭 characters, and generate for the docker you are in", text: "💬 LLM chat" }); b.style.whiteSpace = "nowrap";
      const after = $("tCm"); if (after && after.parentNode === sb) after.after(b); else sb.appendChild(b);
    }
    const go = () => { panel(); if (!docked() && $("tQp")) $("tQp").onclick = () => toggle(); };
    if (root.SecFloat && root.DockFloat) go(); else { let n = 0; const wait = () => (root.SecFloat && root.DockFloat) || n++ > 60 ? go() : setTimeout(wait, 100); wait(); }
  }
  root.H3QuickPrompt = Object.assign({ toggle, isOpen, send, generate, setCtx, routed, layerRefs, dropRefs, retry, copy, lockIn, hostEl, state: () => S, setWho, fillWho, addNew, importChars, addDesigner }, api);   // 3.407.0: addDesigner
  root.H3LLMChat = root.H3QuickPrompt;                                       // 3.348.0: its new name
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
