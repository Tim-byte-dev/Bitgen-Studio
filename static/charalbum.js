/* bitGen Studio — static/charalbum.js (3.438.0): 📔 A CHARACTER'S PHOTO ALBUM (window.H3CharAlbum). Tim (17 Dec, verbatim): "if i say lets look at
 * you album or photos, bring up a dialog with photos displayed like a photo album, all pictures can be make full screen onclick and return on
 * click".
 *   open(name)    GET /api/characters/album?name= -> a dialog like an album: its pages by day ("17 Dec 2026"), each photo a mounted print with
 *                 its time and what was said with it; videos too (▶). A click on a photo = full screen (the browser's own full screen when it
 *                 allows it), a click again = back to the album; a video plays full screen (a click beside it, ✕ or Esc = back).
 *   Opened when the character's talk answers album: {...} (ext/promptdock/pttalk.js, static/quickchat.js - lib/characterAlbum.js wants()).
 *   cardsHtml(items)  the pages (pure)
 */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const W = () => root.H3ChatWhen || (typeof require === "function" ? require("./chatwhen.js") : null);
  /** the album's pages: a heading per day, then its prints (pure) */
  function cardsHtml(items) {
    const out = []; let cur = "";
    (items || []).forEach((it, i) => {
      const d = W().day(it.at);
      if (d !== cur) { if (cur) out.push("</div>"); cur = d; out.push(`<h4 class="alday">${esc(d)}</h4><div class="alpage">`); }
      const tm = new Date(+it.at), hm = String(tm.getHours()).padStart(2, "0") + ":" + String(tm.getMinutes()).padStart(2, "0");
      const pic = it.kind === "video"
        ? `<video class="alpic" src="${esc(it.url)}#t=0.1" muted playsinline preload="metadata"></video><span class="alplay">▶</span>`
        : `<img class="alpic" src="${esc(it.url)}" alt="${esc(it.say || it.label || "photo")}" loading="lazy">`;
      out.push(`<figure class="alprint" data-i="${i}" data-kind="${esc(it.kind)}" title="${esc(it.prompt || "")}">${pic}<figcaption><b>${esc(hm)}</b>${it.label ? " · " + esc(it.label) : ""}${it.say ? `<i>“${esc(it.say)}”</i>` : ""}</figcaption></figure>`);
    });
    if (cur) out.push("</div>");
    return out.join("");
  }
  const pure = { cardsHtml };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document;
  function css() {
    if (doc.getElementById("alcss")) return;
    const s = doc.createElement("style"); s.id = "alcss";
    s.textContent = "#albumDlg{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}"
      + "#albumDlg .albook{width:min(1100px,94vw);height:min(820px,90vh);display:flex;flex-direction:column;border-radius:10px;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.6);"
      + "background:#3b2a1e linear-gradient(90deg,rgba(0,0,0,.25),transparent 3%,transparent 97%,rgba(0,0,0,.25));border:10px solid #2a1d14}"
      + "#albumDlg .alhead{display:flex;align-items:center;gap:10px;padding:10px 16px;color:#f3e7d3;font:600 18px Georgia,serif}#albumDlg .alhead .alsub{font:13px sans-serif;opacity:.75}"
      + "#albumDlg .alhead button{margin-left:auto;background:none;border:1px solid rgba(243,231,211,.4);color:#f3e7d3;border-radius:6px;padding:2px 10px;cursor:pointer}"
      + "#albumDlg .alleaves{flex:1;overflow:auto;padding:6px 22px 22px;background:#efe6d6 repeating-linear-gradient(0deg,rgba(0,0,0,.018) 0 2px,transparent 2px 5px);color:#3a2f24}"
      + "#albumDlg .alday{margin:18px 0 8px;font:italic 600 16px Georgia,serif;border-bottom:1px solid rgba(58,47,36,.25);padding-bottom:4px}"
      + "#albumDlg .alpage{display:flex;flex-wrap:wrap;gap:22px}"
      + "#albumDlg .alprint{position:relative;margin:0;width:210px;background:#fff;padding:9px 9px 6px;box-shadow:0 3px 10px rgba(0,0,0,.28);cursor:zoom-in;transform:rotate(-1.2deg)}"
      + "#albumDlg .alprint:nth-child(2n){transform:rotate(1.4deg)}#albumDlg .alprint:nth-child(3n){transform:rotate(-.4deg)}#albumDlg .alprint:hover{transform:scale(1.03);z-index:2}"
      + "#albumDlg .alprint::before,#albumDlg .alprint::after{content:'';position:absolute;width:26px;height:26px;background:rgba(40,28,18,.75);top:-5px}"
      + "#albumDlg .alprint::before{left:-5px;clip-path:polygon(0 0,100% 0,0 100%)}#albumDlg .alprint::after{right:-5px;clip-path:polygon(0 0,100% 0,100% 100%)}"
      + "#albumDlg .alpic{display:block;width:100%;height:190px;object-fit:cover;background:#ddd}#albumDlg .alplay{position:absolute;left:50%;top:95px;transform:translate(-50%,-50%);font-size:34px;color:#fff;text-shadow:0 2px 8px #000;pointer-events:none}"
      + "#albumDlg figcaption{font:12px/1.35 'Segoe Print','Bradley Hand',cursive;margin-top:5px;color:#4a3c2e}#albumDlg figcaption i{display:block;font-style:normal;opacity:.85}"
      + "#albumDlg .alempty{padding:40px;text-align:center;font:italic 16px Georgia,serif;opacity:.7}"
      + "#albumFull{position:fixed;inset:0;z-index:9100;background:#000;display:flex;align-items:center;justify-content:center;cursor:zoom-out}"
      + "#albumFull img,#albumFull video{max-width:100vw;max-height:100vh;object-fit:contain}#albumFull video{cursor:default}"
      + "#albumFull .alx{position:absolute;top:10px;right:14px;color:#fff;font-size:26px;background:none;border:0;cursor:pointer}";
    doc.head.appendChild(s);
  }
  let items = [];
  /** full screen: a click (or Esc) goes back */
  function full(i) {
    const it = items[i]; if (!it) return;
    back();
    const f = doc.createElement("div"); f.id = "albumFull";
    f.innerHTML = it.kind === "video"
      ? `<video src="${esc(it.url)}" controls autoplay playsinline></video><button class="alx" title="Back to the album">✕</button>`
      : `<img src="${esc(it.url)}" alt="${esc(it.say || "photo")}">`;
    f.addEventListener("click", (e) => { if (it.kind === "video" && e.target.tagName === "VIDEO") return; back(); });
    doc.body.appendChild(f);
    try { if (f.requestFullscreen) f.requestFullscreen().then(() => { f._fs = true; }).catch(() => {}); } catch (e) { /* the window's own size then */ }
  }
  function back() {
    const f = doc.getElementById("albumFull"); if (!f) return false;
    try { if (doc.fullscreenElement && doc.exitFullscreen) doc.exitFullscreen().catch(() => {}); } catch (e) { /* fine */ }
    const v = f.querySelector("video"); if (v) { try { v.pause(); } catch (e) { /* fine */ } }
    f.remove(); return true;
  }
  function close() { back(); const d = doc.getElementById("albumDlg"); if (d) d.remove(); }
  doc.addEventListener("fullscreenchange", () => { if (!doc.fullscreenElement && doc.getElementById("albumFull") && doc.getElementById("albumFull")._fs) back(); });
  doc.addEventListener("keydown", (e) => {   // Esc: full screen -> the album; the album -> closed
    if (e.key !== "Escape") return;
    if (doc.getElementById("albumFull")) { back(); e.stopPropagation(); } else if (doc.getElementById("albumDlg")) { close(); e.stopPropagation(); }
  }, true);
  async function open(name, o) {
    css(); close();
    let j = null; try { j = await (await root.fetch("/api/characters/album?name=" + encodeURIComponent(name) + ((o && o.project) ? "&project=" + encodeURIComponent(o.project) : ""))).json(); } catch (e) { j = null; }
    if (!j || !j.ok) throw new Error((j && j.error) || "the album could not be read");
    items = j.items || [];
    const d = doc.createElement("div"); d.id = "albumDlg";
    d.innerHTML = `<div class="albook" role="dialog" aria-label="${esc(j.speaks)}'s album"><div class="alhead">📔 ${esc(j.speaks)}'s album <span class="alsub">${j.pictures} photo${j.pictures === 1 ? "" : "s"} · ${j.videos} video${j.videos === 1 ? "" : "s"}</span><button class="alclose" title="Close the album">✕ Close</button></div>`
      + `<div class="alleaves">${items.length ? cardsHtml(items) : `<div class="alempty">No photos yet - ask ${esc(j.speaks)} for a selfie 🤳</div>`}</div></div>`;
    d.addEventListener("click", (e) => {
      if (e.target === d || e.target.closest(".alclose")) return close();
      const p = e.target.closest(".alprint"); if (p) full(+p.dataset.i);
    });
    doc.body.appendChild(d);
    return j;
  }
  root.H3CharAlbum = Object.assign({ open, close, full, back }, pure);
})(typeof window !== "undefined" ? window : globalThis);
