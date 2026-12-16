/* bitGen Studio — ext/webdock/wbai.js (2.865.0): ✨ the Web editor's AI prompt docker (Tim: "add prompt input docker inside web builder
 * to edit via ai. user can type or speak").
 *   3.192.0 (Tim: "can i ask qwen 4 to create a website and it creates the files and our web editor is updated?"): ✎ Change this file ·
 *   ＋ New page · 🌐 New site - the LLM writes the files straight into the www folder (POST /api/web/ai/create, lib/webCreate.js).
 *   3.240.0 (Tim: "simplify the web editor add a prompt input to the bottom … both should work the same, with the same files/folders"):
 *   the panel is static/webprompt.js's (H3WebPrompt.mount, prefix wbAi - the SAME prompt as the image editor's 🌐 Web View): always at the
 *   foot of the docker, and a change is SAVED into www at once (its 💾 here, so the editor stays in step) - ↶ Undo puts it back, saved;
 *   the selection in </> Code = only that part. A change made in the image editor's Web View ("h3www") opens again here, the preview
 *   reloads. The prompt docker's "build me a website …" / "new site …" / "website: …" opens this docker with the words in this prompt
 *   and starts the build (H3WebPrompt.messenger). */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  let bar = null;
  const W = () => root.H3Web && root.H3Web.state();
  function selection() {
    const w = W(), c = $("wbCode");
    if (w && w.tab === "code" && c && c.selectionEnd > c.selectionStart) return [c.selectionStart, c.selectionEnd];
    return null;
  }
  const host = {
    prefix: "wbAi",
    path: () => { const w = W(); return w && w.path && !(/\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i.test(w.path)) ? w.path : null; },
    noPage: "open a page (or a .css / .js file) from the files first - ✨ changes the open file",
    scope: () => { const w = W(), s = selection(); return !w || !w.path ? "open a file first" : s ? `the selected part of ${w.path} (${s[1] - s[0]} characters)` : `the whole of ${w.path} (saved into www)`; },
    text: async (p) => { const w = W(); return w && w.path === p ? root.H3Web.currentText() : (await (await root.fetch("/api/web/file?path=" + encodeURIComponent(p))).json()).text; },
    selection,
    async before(m) {
      const w = W();
      if (m === "edit" && w && w.tab === "crm") { root.H3Web.tab("code"); }
      if (m !== "edit" && w && w.dirty && !(await root.H3Ask.ok("The open file has unsaved changes - make the new " + (m === "site" ? "site" : "page") + " anyway? (they stay in the editor until you open another file)"))) return false;
      return true;
    },
    /** the docker's own save - its editor and the file stay in step */
    async write(p, t, sel) {
      const w = W();
      if (!w || w.path !== p) { await root.fetch("/api/web/file", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: p, text: t }) }); return; }
      root.H3Web.setText(t); await root.H3Web.save();
      const c = $("wbCode"); if (sel && c && w.tab === "code") { c.focus(); c.setSelectionRange(sel[0], sel[1]); }
    },
    async opened(p) { if (!root.H3Web) return; await root.H3Web.refresh(); if (p) await root.H3Web.open(p); },
    fold: (open) => fold(open),
  };
  function fold(open) {
    const p = $("wbAi"); if (!p) return; p.classList.toggle("shut", !open); $("wbAiBtn") && $("wbAiBtn").classList.toggle("on", open);
    try { root.localStorage.setItem("wb.ai", open ? "1" : "0"); } catch (e) { /* fine */ }
    if (open && bar) bar.paintScope();
  }
  /** a change from the OTHER editor (the image editor's Web View): the open file again (when it has no unsaved changes), the preview */
  root.addEventListener("h3www", async (e) => {
    const w = W(); if (!w || !root.H3Web) return;
    const paths = (e.detail && e.detail.paths) || [];
    try {
      if (w.path && paths.includes(w.path) && !w.dirty && root.H3Web.currentText() !== null) {
        const f = await (await root.fetch("/api/web/file?path=" + encodeURIComponent(w.path))).json();
        if (f && typeof f.text === "string" && f.text !== root.H3Web.currentText()) { await root.H3Web.open(w.path); }
      }
      if (w.tab === "prev" && root.H3Web.tab) root.H3Web.tab("prev");
    } catch (err) { /* the next ⟳ */ }
  });
  function build() {
    const wrap = $("wbWrap"); if (!wrap || !root.H3WebPrompt) return false;
    if ($("wbAi")) return true;
    const holder = doc.createElement("div"); holder.id = "wbAiHold"; holder.style.flex = "none";
    wrap.parentNode.insertBefore(holder, wrap.nextSibling);
    bar = root.H3WebPrompt.mount(holder, host);
    const sk = $("wbSk"); if (sk && !$("wbAiBtn")) { const b = doc.createElement("button"); b.className = "ghost"; b.type = "button"; b.id = "wbAiBtn"; b.title = "✨ Edit with the AI - type or speak what to change"; b.textContent = "✨ AI"; sk.parentNode.insertBefore(b, sk); b.addEventListener("click", () => fold($("wbAi").classList.contains("shut"))); }
    doc.addEventListener("selectionchange", () => { const p = $("wbAi"); if (p && !p.classList.contains("shut")) bar.paintScope(); });
    $("webdock").addEventListener("click", () => setTimeout(() => bar && bar.paintScope(), 0));
    let open = "1"; try { open = root.localStorage.getItem("wb.ai") || "1"; } catch (e) { /* fine */ } fold(open === "1");
    return true;
  }
  function start() { if (!build()) setTimeout(start, 400); }
  root.WbAi = { go: () => bar && bar.go(), undo: () => bar && bar.undo(), fold, mode: () => (bar ? bar.mode() : "edit"), make: (kind) => { if (bar) { bar.setMode(kind); return bar.go(); } }, get bar() { return bar; }, state: () => ({ busy: !!(bar && bar.busy()) }) };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})(typeof window !== "undefined" ? window : globalThis);
