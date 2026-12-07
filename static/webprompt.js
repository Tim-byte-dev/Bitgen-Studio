/* bitGen Studio — static/webprompt.js (3.240.0): ✨ ONE WEBSITE PROMPT FOR BOTH WEB EDITORS, window.H3WebPrompt.
 *
 * Tim (verbatim): "can we simplify the web editor add a prompt input to the bottom of the web editor. we have it in image-editor and
 * web editor docker, the problem is the image editor doesn't use the same folder to store the files and the output is not dynamic"
 * -> "both - it is handy to edit images in image editor and code in web docker. but both should work the same, with the same
 * files/folders etc" + "prompt docker build me a website or new site or website: should open webdocker and start building the
 * website. prompt docker will close and text transferred to prompt input in webdocker (like a messenger window in facebook)".
 *
 *   mount(el, host)  the prompt bar - the SAME in the 🌐 Web editor docker (wbai.js, prefix wbAi) and the image editor's 🌐 Web View
 *                    (pcwww.js, prefix wvAi): ✎ Change this page · ＋ New page · 🌐 New site, the words (Enter = go, Shift+Enter = a new
 *                    line), 🎙 speak, ⌚ earlier asks (one list for both), ↶ Undo. Every change goes into the project's www folder
 *                    (projects/<p>/www - the one folder both editors use): ✎ = POST /api/web/ai/edit then the file SAVED (POST
 *                    /api/web/file, or the docker's own 💾 so its editor stays in step); ＋ / 🌐 = POST /api/web/ai/create.
 *                    ↶ Undo puts the file back (saved too). After each one an "h3www" event tells both editors (their file lists,
 *                    their live previews - real pages from /web-preview/, scripts running).
 *     host = {prefix, path(), text(path)?, write(path, text, sel)?, selection()?, scope()?, opened(path)?, kinds?}
 *   isSiteAsk(t)     "build me a website …", "new site …", "website: …" (the prompt docker's words for the Web editor)
 *   messenger(text)  the prompt docker hands such words over: the Web editor docker shown, the prompt docker closed, the words in
 *                    its prompt (🌐 New site) and the build started - like a chat window opening with your message in it.
 *   editPicture(p)   a picture of www opened in the image editor; 💾 / Ctrl+S there saves it back to the same file (pcwww.js).
 * Pure (Node: scripts/test-324000.js): isSiteAsk, MODES, histKey.
 */
(function (root) {
  "use strict";
  const MODES = [["edit", "✎ Change this page"], ["page", "＋ New page"], ["site", "🌐 New site"]];
  const histKey = "wb.ai.hist";
  /** the prompt docker's ask for a website (not "change the website's header" - that is for the open page) */
  function isSiteAsk(t) {
    const s = String(t || "").trim();
    if (/^(new ?(web ?)?site|web ?site)\b\s*[:,\-–—]?/i.test(s)) return true;
    return /\b(build|make|create|design|set ?up|start|need|want)\b[^.?!]{0,40}\b(a |an |my |our |the )?(new )?(web ?site|online shop|online store)\b/i.test(s)
      && !/\b(change|edit|fix|update|in|on|of) (the|my|our|this) web ?site\b/i.test(s);
  }
  const pure = { MODES, histKey, isSiteAsk };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  const doc = root.document, enc = (p) => String(p).split("/").map(encodeURIComponent).join("/");
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let hist = []; try { hist = JSON.parse(root.localStorage.getItem(histKey) || "[]").slice(0, 12); } catch (e) { /* none */ }
  const undos = [];             // {path, text} - shared by both editors (the same files)
  const bars = [];              // every mounted bar
  async function api(u, body) {
    const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status); return j;
  }
  const readFile = async (p) => (await api("/api/web/file?path=" + encodeURIComponent(p))).text;
  const writeFile = (p, t) => api("/api/web/file", { path: p, text: t });
  function announce(paths, open) { try { root.dispatchEvent(new root.CustomEvent("h3www", { detail: { paths: paths || [], open: open || null } })); } catch (e) { /* fine */ } }
  function remember(ask) { hist = [ask].concat(hist.filter((h) => h !== ask)).slice(0, 12); try { root.localStorage.setItem(histKey, JSON.stringify(hist)); } catch (e) { /* fine */ } bars.forEach((b) => b.paintHist()); }

  function mount(el, host) {
    const P = host.prefix || "wp", $ = (id) => doc.getElementById(P + id);
    const st = { busy: false, rec: null };
    const modeKey = P === "wbAi" ? "wb.ai.mode" : P + ".mode";
    const box = doc.createElement("div"); box.id = P; box.className = "h3wp";
    box.innerHTML = `<div class="wbbar h3wpbar"><b>✨ AI</b><select id="${P}Mode" title="Change the page, or have the LLM make a new page / a whole new site - in the project's www folder">${MODES.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select>`
      + `<input id="${P}Name" hidden placeholder="page name (about)" title="The new page's name - empty = taken from your words" style="width:130px"><span id="${P}Scope" class="h3wpscope"></span>`
      + `<select id="${P}Hist" title="Ask again" style="margin-left:auto;max-width:180px"></select>${host.fold ? `<button class="ghost" type="button" id="${P}Fold" title="Fold the ✨ panel">▾</button>` : ""}</div>`
      + `<div class="wbbar h3wpbar"><textarea id="${P}Ask" rows="2"></textarea><div class="wbAiBtns h3wpbtns"><button class="ghost" type="button" id="${P}Mic" title="Speak instead of typing - press, say it, press again">🎙</button>`
      + `<button class="go" type="button" id="${P}Go"></button></div></div>`
      + `<div class="wbbar h3wpbar"><span id="${P}Out" class="h3wpout"></span><button class="ghost" type="button" id="${P}Undo" hidden title="Put the file back as it was before the AI's change (saved)">↶ Undo</button></div>`;
    el.appendChild(box);
    const mode = () => ($(  "Mode") && $("Mode").value) || "edit";
    const say = (t, cls) => { const o = $("Out"); if (o) { o.textContent = t || ""; o.className = "h3wpout " + (cls || ""); } };
    function paintScope() {
      const sc = $("Scope"), m = mode(); if (!sc) return;
      if (m !== "edit") { sc.textContent = m === "site" ? "new files in www (old ones to web/trash)" : "a new page in www, linked from the menu"; return; }
      sc.textContent = host.scope ? host.scope() : (host.path() ? "www/" + host.path() : "pick a page first");
    }
    function paintMode() {
      const m = mode(); $("Name").hidden = m !== "page";
      $("Ask").placeholder = m === "site" ? "What the website is for - e.g. a bakery in Fremantle: home, our breads, a price list, opening hours and contact (Enter = go)"
        : m === "page" ? "What the new page is for - e.g. an FAQ page about delivery, payments and returns (Enter = go)"
          : "Say what to change - e.g. make the hero blue with a bigger heading, add a price list under the gallery… (Enter = go, Shift+Enter = a new line)";
      $("Go").textContent = m === "site" ? "🌐 Make" : m === "page" ? "＋ Make" : "✨ Change";
      $("Go").title = m === "edit" ? "The LLM changes the page (or the selected part) and it is saved into www" : "The LLM writes the files into www";
      paintScope(); try { root.localStorage.setItem(modeKey, m); } catch (e) { /* fine */ }
    }
    const paintHist = () => { const l = $("Hist"); if (l) l.innerHTML = '<option value="">⌚ earlier…</option>' + hist.map((h) => `<option>${esc(h)}</option>`).join(""); };
    const paintUndo = () => { const u = $("Undo"); if (u) u.hidden = !undos.length; };
    async function change(ask) {
      const p = host.path(); if (!p) return say(host.noPage || "pick a page first", "err");
      const text = host.text ? await host.text(p) : await readFile(p), sel = host.selection ? host.selection() : null;
      say("✨ the LLM is changing " + (sel ? "the selected part of " : "") + p + "…");
      const r = await api("/api/web/ai/edit", { path: p, text, ask, a: sel ? sel[0] : 0, b: sel ? sel[1] : 0 });
      if (r.text === text) return say("nothing changed - say it another way", "err");
      if (host.write) await host.write(p, r.text, sel ? [r.a, r.b] : null); else await writeFile(p, r.text);
      undos.push({ path: p, text }); if (undos.length > 30) undos.shift();
      say(`✓ +${r.added} −${r.removed} line(s) - saved into www/${p}`, "ok");
      announce([p], null);
      if (root.H3TestEvent) { try { root.H3TestEvent("web_ai", p); } catch (e) { /* the 🧪 list */ } }
    }
    async function make(kind, ask) {
      say(kind === "site" ? "✨ the LLM is writing the website's files… (a big model can take a few minutes)" : "✨ the LLM is writing the new page…");
      const r = await api("/api/web/ai/create", { kind, ask, name: kind === "page" ? ($("Name").value || "").trim() : "" });
      if (host.opened) await host.opened(r.open);
      const made = r.files.filter((f) => f.was === "new").length, rep = r.files.length - made;
      say(`✓ ${r.files.length} file(s) written into www (${made} new${rep ? ", " + rep + " replaced - the old ones are in web/trash" : ""})`
        + (r.linked && r.linked.length ? ` · the menu of ${r.linked.length} page(s) links to ${r.open}` : "") + " - opened " + r.open, "ok");
      announce(r.files.map((f) => f.path), r.open);
      if (root.H3TestEvent) { try { root.H3TestEvent("web_ai_create", r.open); } catch (e) { /* the 🧪 list */ } }
    }
    async function go() {
      if (st.busy) return;
      const ask = $("Ask").value.trim(); if (!ask) { $("Ask").focus(); return; }
      const m = mode();
      if (host.before && (await host.before(m)) === false) return;
      st.busy = true; $("Go").disabled = true;
      try { if (m === "edit") await change(ask); else await make(m, ask); remember(ask); $("Ask").value = ""; }
      catch (e) { say("✗ " + e.message, "err"); }
      st.busy = false; $("Go").disabled = false; bars.forEach((b) => b.paintUndo()); paintScope();
    }
    async function undo() {
      const u = undos.pop(); if (!u) return; paintUndo();
      try {
        if (host.write) await host.write(u.path, u.text, null); else await writeFile(u.path, u.text);
        say("↶ www/" + u.path + " put back as it was (saved)"); announce([u.path], null);
      } catch (e) { undos.push(u); say("✗ " + e.message, "err"); }
      bars.forEach((b) => b.paintUndo());
    }
    /* 🎙 speak: press = listen, press again = what was said into the box */
    async function mic() {
      const b = $("Mic");
      if (st.rec) { const r = st.rec; st.rec = null; b.classList.remove("on"); b.textContent = "🎙"; return hear(r); }
      if (root.H3NeedInstall && !(await root.H3NeedInstall.ensure("whisper", "to type what you say into the ✨ AI box"))) return;
      if (!root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia) return say("this window cannot use the microphone - type instead", "err");
      let stream; try { stream = await root.navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { return say("the microphone was refused (" + (e.message || e.name) + ") - type instead", "err"); }
      const AC = root.AudioContext || root.webkitAudioContext, ctx = new AC(), src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain();
      mute.gain.value = 0; src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
      const r = { stream, ctx, proc, chunks: [], rate: ctx.sampleRate }; proc.onaudioprocess = (e) => r.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      st.rec = r; b.classList.add("on"); b.textContent = "⏹"; say("🎙 listening - press ⏹ when you have said it");
      setTimeout(() => { if (st.rec === r) mic(); }, 90000);
    }
    async function hear(r) {
      try { r.proc.disconnect(); r.ctx.close(); r.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* gone */ }
      const n = r.chunks.reduce((a, c) => a + c.length, 0); if (n < r.rate * 0.3) return say("nothing heard");
      const all = new Float32Array(n); let o = 0; for (const c of r.chunks) { all.set(c, o); o += c.length; }
      const V = root.H3Voice; if (!V || !V.encodeWav) return say("the speech part of the app is not loaded", "err");
      const wav = V.encodeWav(V.downsample(all, r.rate, 16000), 16000), fd = new root.FormData(); fd.append("audio", new root.Blob([wav], { type: "audio/wav" }), "ask.wav");
      say("🎙 writing down what you said…");
      try {
        const j = await (await root.fetch("/api/voice/hear", { method: "POST", body: fd })).json(); if (j.error) throw new Error(j.error);
        const t = String(j.text || "").trim(); if (!t) return say("nothing heard - try again closer to the microphone");
        const a = $("Ask"); a.value = (a.value.trim() ? a.value.trim() + " " : "") + t; a.focus(); say("🎙 heard - press " + $("Go").textContent + ", or say more");
      } catch (e) { say("✗ " + e.message, "err"); }
    }
    $("Go").addEventListener("click", go); $("Mic").addEventListener("click", mic); $("Undo").addEventListener("click", undo);
    $("Ask").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } });
    $("Name").addEventListener("keydown", (e) => e.stopPropagation());
    $("Mode").addEventListener("change", paintMode);
    $("Hist").addEventListener("change", (e) => { if (e.target.value) { $("Ask").value = e.target.value; e.target.value = ""; $("Ask").focus(); } });
    if (host.fold && $("Fold")) $("Fold").addEventListener("click", () => host.fold(false));
    try { const m0 = root.localStorage.getItem(modeKey); if (MODES.some(([v]) => v === m0)) $("Mode").value = m0; } catch (e) { /* fine */ }
    paintMode(); paintHist(); paintUndo();
    const ctl = {
      el: box, go, undo, mode, paintScope, paintHist, paintUndo, say, busy: () => st.busy,
      setMode(m) { if (MODES.some(([v]) => v === m)) { $("Mode").value = m; paintMode(); } },
      /** words put in (+ started): the prompt docker's hand-over, the image editor's Build Me a Website */
      async ask(text, m, start) { if (m) ctl.setMode(m); $("Ask").value = String(text || ""); $("Ask").focus(); if (start) await go(); },
    };
    bars.push(ctl);
    return ctl;
  }

  /* the prompt docker -> the 🌐 Web editor docker, like a chat window opening with your message in it */
  function showDock(id) {
    const d = doc.getElementById(id); if (!d) return false;
    try {
      if (d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone(id, doc.getElementById("tX_" + id));
      if (d.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse(id);
    } catch (e) { /* fine */ }
    return true;
  }
  function closeDock(id) { const d = doc.getElementById(id); if (d && !d.classList.contains("dockgone") && typeof root.toggleDockGone === "function") { try { root.toggleDockGone(id, doc.getElementById("tX_" + id)); } catch (e) { /* fine */ } } }
  async function messenger(text) {
    if (!showDock("webdock")) return null;
    const W = root.WbAi; if (!W || !W.bar) return null;
    if (W.fold) W.fold(true);
    closeDock("promptdock");
    const words = String(text || "").trim();
    setTimeout(() => { W.bar.ask(words, "site", true); }, 0);
    return "🌐 the Web editor is building the website - your words are in its ✨ prompt (more changes: type them there)";
  }
  root.H3ChatRoutes = [async (t) => (isSiteAsk(t) && doc.getElementById("webdock") ? messenger(t) : null)].concat(root.H3ChatRoutes || []);

  /** a picture of www in the image editor (💾 there saves it back - pcwww.js) */
  async function editPicture(p) {
    showDock("imageeditdock");
    for (let i = 0; i < 60; i++) { const E = root.imageEditorInstance && root.imageEditorInstance.E; if (E && E.www && E.www.openPicture) return E.www.openPicture(p); await new Promise((r) => setTimeout(r, 150)); }
    throw new Error("the image editor did not start");
  }
  if (doc && !doc.getElementById("h3wpCss")) {
    const s = doc.createElement("style"); s.id = "h3wpCss";
    s.textContent = ".h3wp{display:flex;flex-direction:column;gap:3px;font-size:12px}.h3wp textarea{flex:1;min-width:0;resize:vertical;font:inherit;min-height:40px}"
      + ".h3wp .h3wpbtns{display:flex;flex-direction:column;gap:3px}.h3wp .h3wpscope{font-size:11px;color:var(--dim,#999)}.h3wp .h3wpout{font-size:11px}.h3wp .h3wpout.err{color:#e53935}.h3wp .h3wpout.ok{color:#2e9d57}"
      + ".h3wp [id$=Mic].on{background:#c0392b;color:#fff}";
    (doc.head || doc.documentElement).appendChild(s);
  }
  root.H3WebPrompt = Object.assign({ mount, messenger, editPicture, announce, undos: () => undos.slice(), bars: () => bars.slice() }, pure);
})(typeof window !== "undefined" ? window : globalThis);
