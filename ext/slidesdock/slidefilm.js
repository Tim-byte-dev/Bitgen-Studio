/* ext/slidesdock/slidefilm.js — 🎞 SLIDES (3.578.0): 🎬 THE PRESENTATION AS A FILM, and ▷ a try of one transition on the page - window.H3SlideFilm.
 *
 * Tim (30 Dec, verbatim): "can you add morph transitions to slides. create a slideshow for bitgen studio presentation. make it dynamic and exciting. use only slides and image-editor and
 * timeline to create the presentation." - so a presentation can go onto the 🎬 Timeline (music, a voice): an .mp4 in the Gallery ▸ Video, each slide coming in with its own transition.
 *
 *   plan(deck, {per, fps, still})  (pure) -> {frames, secs, L: [{i (the slide), from (the one before or -1), kind, start, move (frames of its transition), hold (frames it stands)}]}
 *   frame(P, f)                    (pure) -> {i, from, kind, t (0 … 1)}
 *   make({per, size, say, stop})   draws and sends every picture -> {name, seconds}
 *   ask()                          🎬 Film: how big, how long a slide stands that has no time of its own
 *   tryIt()                        ▷ the slide's transition played over the page */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, M = () => (node ? require("./slidemorph.js") : root.SlideMorph);
  function plan(deck, o) {
    const fps = (o && o.fps) || 30, per = Math.max(0.2, Math.min(600, +(o && o.per) || 4)), L = []; let at = 0, from = -1;
    deck.slides.forEach((s, i) => { if (s.hidden) return; const kind = from < 0 ? "none" : s.transition || "none", move = kind === "none" ? 0 : Math.max(1, Math.round(M().secs(s) * fps)), hold = Math.max(1, Math.round((s.stay || per) * fps)); L.push({ i, from, kind, start: at, move, hold }); at += move + hold; from = i; });
    return { frames: at, fps, secs: at / fps, L };
  }
  function frame(P, f) { let k = P.L.length - 1; while (k > 0 && P.L[k].start > f) k--; const q = P.L[k]; return { i: q.i, from: q.from, kind: q.kind, t: q.move ? Math.min(1, (f - q.start) / q.move) : 1 }; }
  if (node) { module.exports = { plan, frame }; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id), H = () => root.H3Slides;
  const post = async (u, b, type) => { const r = await root.fetch(u, { method: "POST", headers: { "Content-Type": type || "application/json" }, body: b }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "refused (" + r.status + ")"); return j; };
  let busy = null;
  async function make(o) {
    const ed = H(); if (ed.St.edit) ed.endEdit(); const deck = JSON.parse(JSON.stringify(ed.deck())), P = plan(deck, o); if (!P.L.length) throw new Error("every slide is hidden - nothing to film");
    const h = Math.round((o.size || 1080) / 2) * 2, w = Math.round(h * deck.w / deck.h / 2) * 2, c = doc.createElement("canvas"), g = c.getContext("2d", { alpha: false }); c.width = w; c.height = h; g.imageSmoothingQuality = "high";
    const images = await root.SlideDraw.loadImages(deck, deck.slides.filter((s) => !s.hidden)); try { await doc.fonts.ready; } catch (e) { /* fine */ }
    const name = (($("slFile") && $("slFile").value) || ed.St.name || "Presentation").trim(), id = (await post("/api/pagefilm", JSON.stringify({ name, fps: P.fps }))).id; let blob = null, was = "";
    try {
      for (let f = 0; f < P.frames; f++) {
        if (o.stop && o.stop()) throw new Error("stopped"); const q = frame(P, f), key = q.t >= 1 ? "s" + q.i : "";
        if (!key || key !== was) { M().between(g, q.from < 0 ? null : deck.slides[q.from], deck.slides[q.i], q.kind, q.t, deck, w / deck.w, images); blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.95)); } was = key;      // a slide that stands is drawn once
        await post("/api/pagefilm/" + id + "/frame", blob, "image/jpeg"); if (o.say && f % 10 === 0) o.say(f / P.frames);
      }
      if (o.say) o.say(1); return await post("/api/pagefilm/" + id + "/finish", "{}");
    } catch (e) { root.fetch("/api/pagefilm/" + id, { method: "DELETE" }).catch(() => {}); throw e; }
  }
  const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
  function ask() {
    const old = $("slFilmBox"); if (old) { old.remove(); if (!busy) return; } const ed = H(); if (ed.St.edit) ed.endEdit(); const box = doc.createElement("div"); box.id = "slFilmBox"; let per = 4, size = 1080; try { per = +root.localStorage.getItem("h3.slides.filmper") || 4; size = +root.localStorage.getItem("h3.slides.filmsize") || 1080; } catch (e) { /* fine */ }
    box.innerHTML = `<div class="hd2"><b>🎬 The presentation as a film</b><button class="ghost" type="button" data-x title="Close">✕</button></div><label>Each slide stands for <input type="number" id="slFilmPer" min="0.2" max="600" step="0.5"> seconds <small>(a slide with its own time keeps it)</small></label><label>Size <select id="slFilmSize"><option value="720">HD (720)</option><option value="1080">Full HD (1080)</option><option value="2160">4K (2160)</option></select></label><div id="slFilmLen"></div><div class="row"><button class="primary" type="button" id="slFilmGo">🎬 Make the film</button></div><div id="slFilmMsg"></div>`;
    ($("slStageWrap") || doc.body).appendChild(box); $("slFilmPer").value = per; $("slFilmSize").value = size; const say = (t, bad) => { const m = $("slFilmMsg"); if (m) { m.textContent = t; m.classList.toggle("bad", !!bad); } }, len = () => { const P = plan(ed.deck(), { per: +$("slFilmPer").value }); $("slFilmLen").textContent = `${P.L.length} slides, ${clock(P.secs)} long, 30 pictures a second. It goes into the Gallery ▸ Video - from there onto the Timeline.`; }; len();
    box.addEventListener("pointerdown", (e) => e.stopPropagation()); box.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape" && !busy) box.remove(); }); box.addEventListener("input", len); box.querySelector("[data-x]").onclick = () => { if (busy) busy.stop = true; box.remove(); };
    if (busy) { say("a film is being made…"); }
    $("slFilmGo").onclick = async () => {
      if (busy) { busy.stop = true; return; } const me = (busy = { stop: false }), b = $("slFilmGo"); b.textContent = "■ Stop"; try { root.localStorage.setItem("h3.slides.filmper", $("slFilmPer").value); root.localStorage.setItem("h3.slides.filmsize", $("slFilmSize").value); } catch (e) { /* fine */ }
      try { const r = await make({ per: +$("slFilmPer").value, size: +$("slFilmSize").value, stop: () => me.stop, say: (t) => say(t < 1 ? `🎬 ${Math.round(t * 100)} %` : "🎬 putting it together…") }); say(`✔ ${r.name} (${clock(r.seconds)}) is in the Gallery ▸ Video`); ed.msg(`🎬 ${r.name} is in the Gallery ▸ Video`); if (root.loadGallery) try { root.loadGallery(); } catch (e) { /* it shows on its next look */ } X.last = r; }
      catch (e) { say(e.message === "stopped" ? "■ stopped - no film was kept" : "✗ " + e.message, e.message !== "stopped"); X.last = { error: e.message }; } finally { busy = null; const go = $("slFilmGo"); if (go) go.textContent = "🎬 Make the film"; }
    };
  }
  let trying = null;
  async function tryIt() {
    const ed = H(), D = ed.deck(), at = ed.St.cur, s = D.slides[at]; if (ed.St.edit) ed.endEdit(); if (trying) { trying.stop(); trying = null; } let from = at - 1; while (from >= 0 && D.slides[from].hidden) from--;
    if (from < 0) return ed.msg("the first slide has nothing to come from - pick a later one", true); if (!s.transition || s.transition === "none") return ed.msg("this slide has no transition - pick one at Transition", true); const images = await root.SlideDraw.loadImages(D, [D.slides[from], s]), st = $("slStage"), w = $("slStageWrap"), r = st.getBoundingClientRect(), q = w.getBoundingClientRect(), k = r.width / D.w, host = doc.createElement("div");
    host.id = "slTryHost"; host.style.cssText = `position:absolute;left:${r.left - q.left - w.clientLeft}px;top:${r.top - q.top - w.clientTop}px;width:${r.width}px;height:${r.height}px;overflow:hidden;z-index:8;pointer-events:none`; w.appendChild(host); X.tried = (X.tried || 0) + 1;
    trying = M().show(host, D.slides[from], s, s.transition, { deck: D, k, secs: M().secs(s), images, done: () => { trying = null; root.setTimeout(() => host.remove(), 120); } });
  }
  function wire() { const on = (id, fn) => { const e = $(id); if (e) e.addEventListener("click", fn); }; on("slFilm", ask); on("slTry", tryIt); }
  const X = { plan, frame, make, ask, tryIt, get busy() { return !!busy; } }; root.H3SlideFilm = X;
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else setTimeout(wire, 0);
})(typeof window !== "undefined" ? window : globalThis);
