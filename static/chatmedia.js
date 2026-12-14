/* static/chatmedia.js — 3.377.0: 🖼 pictures, videos and sounds the chat's LLM downloaded (🌐 web search) SHOWN IN THE CHAT, under its
 * answer - not only in the Gallery (window.H3ChatMedia).
 * Tim: "in websearch can we allow images and videos to be downloaded and shown in chat like how you show me images".
 * An answer that downloaded something ends with "Downloaded to web/downloads (in the Gallery):" and a line "• <name> (<kind>, <n> KB)"
 * per file (lib/llmAgent.js). Every assistant message in #chatlog with that list - a new answer or one loaded from the history - gets a
 * strip: pictures as thumbnails (click: full size in a new tab), videos and sounds with their own players. The files are served from the
 * project's web/downloads folder (/outputs/<name>, the Gallery's own address). Pure (Node: scripts/test-chatmedia377.js): filesIn(text) */
(function (root) {
  "use strict";
  const KIND = { image: "image", picture: "image", video: "video", audio: "audio", sound: "audio" };
  /** the downloaded files an answer lists -> [{name, kind}] */
  function filesIn(text) {
    const s = String(text || ""), at = s.lastIndexOf("Downloaded to web/downloads");
    if (at < 0) return [];
    const out = [];
    for (const line of s.slice(at).split(/\r?\n/).slice(1)) {
      const m = /^\s*[•*-]\s+(.+?)\s+\((image|picture|video|audio|sound)\b[^)]*\)\s*$/i.exec(line);
      if (!m) { if (out.length && line.trim()) break; continue; }
      if (/[\\/]|\.\./.test(m[1])) continue;                     // a plain file name only
      out.push({ name: m[1], kind: KIND[m[2].toLowerCase()] });
    }
    return out;
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { filesIn }; return; }
  const doc = root.document;
  function strip(el) {
    if (!el || el.dataset.media === "1" || !el.classList.contains("assistant")) return;
    const files = filesIn(el.textContent); if (!files.length) return;
    el.dataset.media = "1";
    const box = doc.createElement("div"); box.className = "chatmedia";
    box.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px";
    for (const f of files) {
      const url = "/outputs/" + encodeURIComponent(f.name);
      let m;
      if (f.kind === "image") {
        m = doc.createElement("a"); m.href = url; m.target = "_blank"; m.rel = "noopener"; m.title = f.name;
        const im = doc.createElement("img"); im.src = url; im.alt = f.name; im.loading = "lazy";
        im.style.cssText = "max-width:240px;max-height:240px;border-radius:6px;display:block;background:#222"; m.appendChild(im);
      } else if (f.kind === "video") {
        m = doc.createElement("video"); m.src = url; m.controls = true; m.preload = "metadata"; m.title = f.name;
        m.style.cssText = "max-width:360px;max-height:240px;border-radius:6px;background:#000";
      } else {
        m = doc.createElement("audio"); m.src = url; m.controls = true; m.preload = "metadata"; m.title = f.name; m.style.cssText = "width:280px";
      }
      box.appendChild(m);
    }
    el.appendChild(box);
  }
  function scan() { const log = doc.getElementById("chatlog"); if (log) log.querySelectorAll(".cm.assistant").forEach(strip); }
  function wire() {
    const log = doc.getElementById("chatlog"); if (!log || log.dataset.mediaWired) return; log.dataset.mediaWired = "1";
    new root.MutationObserver(() => scan()).observe(log, { childList: true, subtree: true, characterData: true });
    scan();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500);
  root.H3ChatMedia = { filesIn, scan };
})(typeof window !== "undefined" ? window : globalThis);
