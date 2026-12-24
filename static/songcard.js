// bitGen Studio — static/songcard.js (3.532.0): 🎵 THE SONGWRITER'S SONG on the page (lib/songwriterLeslie.js). Tim (24 Dec, verbatim): "create a song writer
// character leslie haines". One place for the ✨ quick prompt (static/quickchat.js) and the prompt chat (index.html chatSend):
//   take(song, ui)   a song came with her answer: into the 🎶 Music docker by itself when its Lyrics are empty or still hold her last version - words of Tim's own
//                    there are left alone (the card's button puts it in, ↶ brings his back); song.make -> the docker's Generate, with the music style picked there
//   html(song)       the card: title, style, length, the words (fold), 🎵 Put it in the Music docker / ▶ Make it / ⧉ Copy (pure)
//   mayPour(now, last, was)   (pure)      chat(el, r)   the card under a message of the prompt chat
"use strict";
(function (root) {
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const same = (a, b) => String(a || "").replace(/\s+/g, " ").trim() === String(b || "").replace(/\s+/g, " ").trim();
  const mmss = (s) => (+s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");
  /** may her song go into the Lyrics box without asking? now = what is there, last = what she put there last, was = her version before this one */
  const mayPour = (now, last, was) => !String(now || "").trim() || (!!last && same(now, last)) || (!!was && same(now, was));
  const DATA = (s) => JSON.stringify({ name: s.name || "", title: s.title || "", style: s.style || "", length: +s.length || 0, lyrics: s.lyrics || "" });
  function html(s) {
    if (!s || !s.lyrics) return ""; const n = s.lyrics.split("\n").filter((l) => l.trim() && !/^\s*\[/.test(l)).length;
    return `<div class="songcard" data-s="${esc(DATA(s))}" style="font-size:12px;margin-top:6px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-left:3px solid var(--tiger,#f59e2c);border-radius:6px">`
      + `<b>🎵 ${esc(s.title || "Untitled")}</b> <span class="dim">${[mmss(s.length), n + " lines"].filter(Boolean).join(" · ")}</span>${s.style ? `<div class="dim">${esc(s.style)}</div>` : ""}`
      + `<details${s.old ? "" : " open"}><summary class="dim" style="cursor:pointer">The words</summary><div class="songwords" style="white-space:pre-wrap;max-height:320px;overflow:auto;margin:4px 0">${esc(s.lyrics)}</div></details>`
      + `<div style="margin-top:4px"><button type="button" class="ghost" data-song="put" title="The title, the style line, the length and the words into the Music docker's Song tab">🎵 Put it in the Music docker</button> `
      + `<button type="button" class="ghost" data-song="make" title="Into the Music docker and Generate, with the music style picked there">▶ Make it</button> `
      + `<button type="button" class="ghost" data-song="copy" title="Copy the words">⧉ Copy</button> ${s.theirs && !s.old ? '<button type="button" class="ghost" data-song="back" title="Your own words, as they were in the Music docker before">↶ Put my words back</button> ' : ""}<span class="songsay dim"></span></div>${s.name ? `<div class="dim" style="font-size:11px">kept in the project's songs as "${esc(s.name)}" (Music docker ▸ Load)</div>` : ""}</div>`;
  }
  const pure = { html, mayPour, mmss };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const $ = (id) => root.document.getElementById(id), LS = { get: (k) => { try { return root.localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set: (k, v) => { try { root.localStorage.setItem(k, v); } catch (e) { /* fine */ } } };
  const BEFORE = new Map(), KEY = "h3_song_put", IDS = ["muTitle", "muCaption", "muLyrics", "muDur"];
  const now = () => { const o = {}; IDS.forEach((id) => { if ($(id)) o[id] = $(id).value; }); return o; };
  const fill = (v) => { IDS.forEach((id) => { const el = $(id); if (!el || v[id] === undefined) return; el.value = v[id]; el.dispatchEvent(new Event("input", { bubbles: true })); }); if (typeof root.updateMusicBtn === "function") root.updateMusicBtn(); };
  /** into the Music docker (shown, on its Song tab) -> what was there before | null = no Music docker */
  function put(s) {
    if (!$("muLyrics")) return null; const md = $("musicdock"), was = now();
    if (md && md.classList.contains("dockgone") && typeof root.toggleDockGone === "function") { try { root.toggleDockGone("musicdock", "tMu"); } catch (e) { /* fine */ } }
    if (md && md.classList.contains("collapsed") && typeof root.toggleCollapse === "function") { try { root.toggleCollapse("musicdock"); } catch (e) { /* fine */ } }
    if (root.H3MuSong && root.H3MuSong.tab) { try { root.H3MuSong.tab("song"); } catch (e) { /* fine */ } }
    fill({ muTitle: s.title || "", muCaption: s.style || "", muLyrics: s.lyrics, muDur: s.length ? String(s.length) : was.muDur || "" }); LS.set(KEY, s.lyrics); return was;
  }
  /** the docker's own Generate -> what to say about it */
  async function make() {
    const sel = $("musicSel"); if (!sel || typeof root.startMusicJob !== "function") return "open the 🎶 Music docker first";
    if (!sel.value) { const L = [...sel.options].filter((o) => o.value); if (L.length === 1) { sel.value = L[0].value; sel.dispatchEvent(new Event("change", { bubbles: true })); } }
    if (!sel.value) return [...sel.options].some((o) => o.value) ? "it's in the Music docker - pick a music style there, then press Generate" : "it's in the Music docker - make a music style first (Settings ▸ Audio ▸ Music styles), then press Generate";
    const id = await root.startMusicJob($("muLyrics").value); return id ? `being made (job ${id}) - it will be in the Gallery's Audio tab` : "it was not started - see the Music docker";
  }
  async function take(s, ui) {
    const say = (ui && ui.say) || (() => {}); if (!s) return ""; let t = "";
    const ly = $("muLyrics"), free = !!ly && mayPour(ly.value, LS.get(KEY), s.was);
    if (s.fresh || s.make) { if (free || (ly && same(ly.value, s.lyrics))) { const w = put(s); if (s.theirs && w && !same(w.muLyrics, s.lyrics)) BEFORE.set(s.name, w); t = "in the Music docker"; } else t = ly ? "your own words are in the Music docker - press 🎵 on the card to put this one there" : "open the Music docker to put it there"; }
    if (s.make && free) t = await make(); if (t) say("🎵 " + t); return t;
  }
  root.document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-song]"); if (!b) return; const c = b.closest(".songcard"); if (!c) return; let s; try { s = JSON.parse(c.dataset.s); } catch (er) { return; }
    const say = (t) => { const o = c.querySelector(".songsay"); if (o) o.textContent = t; }, back = c.querySelector('[data-song="back"]');
    if (b.dataset.song === "copy") { try { await root.navigator.clipboard.writeText(s.lyrics); say("copied"); } catch (er) { say("could not copy: " + er.message); } return; }
    if (b.dataset.song === "back") { const w = b._was || BEFORE.get(s.name); if (!w) { say("they are not here any more - the version before is in the project's songs"); return; } fill(w); b.remove(); say("your words are back"); return; }   // 3.539.0: + her change to Tim's own words
    const last = LS.get(KEY), cur = $("muLyrics") ? $("muLyrics").value : "", was = put(s); if (!was) { say("open the 🎶 Music docker first (View menu)"); return; }
    if (back) back.remove(); if (cur.trim() && !same(cur, s.lyrics) && !same(cur, last)) { const u = root.document.createElement("button"); u.type = "button"; u.className = "ghost"; u.dataset.song = "back"; u.title = "What the Music docker held before"; u.textContent = "↶ Put my words back"; u._was = was; c.querySelector(".songsay").before(u); }
    if (b.dataset.song === "put") { say("in the Music docker"); return; }
    b.disabled = true; say("starting…"); try { say(await make()); } catch (er) { say(er.message || String(er)); } finally { b.disabled = false; }
  });
  /** the prompt chat (index.html chatSend): the card under her message */
  async function chat(el, r) {
    if (!r.song) return; const d = root.document.createElement("div"); d.innerHTML = html(Object.assign({}, r.song, { old: !r.song.fresh })); if (el) el.appendChild(d);
    await take(r.song, { say: (t) => { const o = d.querySelector(".songsay"); if (o) o.textContent = t.replace(/^🎵 /, ""); } });
  }
  root.H3SongCard = Object.assign({ take, chat, put }, pure);
})(typeof window !== "undefined" ? window : globalThis);
