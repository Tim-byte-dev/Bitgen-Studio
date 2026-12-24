// bitGen Studio — static/opendocs.js (3.539.0): 📂 WHAT IS OPEN, told to the character you talk with (window.H3OpenDocs). Tim (24 Dec, verbatim): "please make kevin
// and leslie work on the open document unless i ask for a new design. if no document is open then create a new document."
//   now() -> {front: "editor" | "slides" | "", editor: {doc, title, bgi, w, h, wmm, hmm, dpi, pages, blank, layers: [{name, type, text}]} | null, slides: {title, blank, cur, count, slides} | null,
//             music: {title, style, length, lyrics} | null}
// Sent with every message to a character (ext/promptdock/pttalk.js, static/quickchat.js); lib/openDoc.js decides with it. A docker that is switched off is not open.
// front = the one you worked in last. Nothing is drawn or changed here: names and words only.
"use strict";
(function (root) {
  const doc = root.document; if (!doc) return; const $ = (id) => doc.getElementById(id), KEY = "h3.open.front", DOCKS = { imageeditdock: "editor", slidesdock: "slides", musicdock: "music" };
  let front = ""; try { front = root.sessionStorage.getItem(KEY) || ""; } catch (e) { front = ""; }
  const touched = (e) => { const t = e.target; if (!t || !t.closest) return; const d = t.closest("#imageeditdock, #slidesdock"), f = d ? DOCKS[d.id] : t.closest(".kx") ? "editor" : ""; if (f && f !== front) { front = f; try { root.sessionStorage.setItem(KEY, f); } catch (er) { /* fine */ } } };
  doc.addEventListener("pointerdown", touched, true); doc.addEventListener("focusin", touched, true);
  const there = (id) => { const d = $(id); return !!d && !d.classList.contains("dockgone"); };
  /** one plain colour all over (a page just made) */
  function plain(c) { try { const t = doc.createElement("canvas"); t.width = 24; t.height = 24; const g = t.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data; for (let i = 4; i < d.length; i += 4) for (let k = 0; k < 4; k++) if (Math.abs(d[i + k] - d[k]) > 3) return false; return true; } catch (e) { return false; } }
  function editor() {
    const A = root.imageEditorInstance, E = A && A.E, S = E && E.S; if (!there("imageeditdock") || !S || !S.w || !S.layers || !S.layers.length) return null;
    const many = E.pages && E.pages.count && E.pages.count() > 1, P = E.pages && E.pages.current ? E.pages.current() : null, L = S.layers.filter((l) => !l.guide && l.type !== "group"), mm = P && P.wmm > 0;
    return { doc: E.docs && E.docs.live ? String(E.docs.live() || "") : "", title: S.name || S.bgiName || "Untitled", bgi: S.bgiName || "", w: S.w, h: S.h, wmm: mm ? P.wmm : 0, hmm: mm ? P.hmm : 0, dpi: mm ? P.dpi || 0 : 0, pages: many ? E.pages.list().map((p) => p.name) : [], blank: !many && L.length === 1 && L[0].type === "pixel" && plain(L[0].canvas),
      layers: L.slice(0, 40).map((l) => ({ name: l.name || "", type: l.type || "pixel", text: l.type === "text" && l.text ? String(l.text.str || "").replace(/\s+/g, " ").slice(0, 160) : "" })) };
  }
  function slides() { if (!there("slidesdock") || !root.H3SlideKevin) return null; return root.H3SlideKevin.snap(); }
  function music() { const l = $("muLyrics"), v = (id) => ($(id) ? String($(id).value || "") : ""); if (!there("musicdock") || !l || !String(l.value || "").trim()) return null; return { title: v("muTitle"), style: v("muCaption"), length: +v("muDur") || 0, lyrics: l.value }; }
  function now() {
    const o = { front: "", editor: null, slides: null, music: null }; for (const [k, f] of [["editor", editor], ["slides", slides], ["music", music]]) try { o[k] = f(); } catch (e) { o[k] = null; }
    o.front = o[front] ? front : o.editor ? "editor" : o.slides && !o.slides.blank ? "slides" : ""; return o;
  }
  root.H3OpenDocs = { now, front: () => front };
})(typeof window !== "undefined" ? window : globalThis);
