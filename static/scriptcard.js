// bitGen Studio — static/scriptcard.js (3.533.0): 🎬 THE SCRIPTWRITER'S SCRIPT on the page (lib/scriptJesse.js). Tim (24 Dec, verbatim): "add a movie script write
// for music videos called Jesse Paul". One place for the ✨ quick prompt (static/quickchat.js) and the prompt chat (index.html chatSend):
//   html(script)      the card: title, idea, who is in it and what they wear, the scenes (fold), 🖼 Put it on the StoryBoard / ⧉ Copy (pure)
//   take(script, ui)  it came with his answer; script.board (Tim said so) -> put
//   put(script, say)  onto the StoryBoard: asked first when scenes are written there or it has no song; the cast set to the script's; then the board's own writer, scene
//                     by scene (ext/videodock/characters.js bgScenes.writeScript)       asText(script)  what ⧉ Copy gives (pure)
//   chat(el, r)       the card under a message of the prompt chat
"use strict";
(function (root) {
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SHOT = { wide: "wide", two: "from the waist up", head: "head and shoulders", full: "full-length", low: "low angle", other: "over the shoulder", back: "pulls back", far: "pulls far away" };
  const DATA = (s) => JSON.stringify({ name: s.name || "", title: s.title || "", idea: s.idea || "", cast: s.cast || [], look: s.look || {}, scenes: s.scenes || [], film: s.film || undefined, song: s.song || "", llm: s.llm || "" });
  const looks = (s) => Object.entries(s.look || {}).map(([k, v]) => `${k}: ${v}`);
  function html(s) {
    if (!s || !(s.scenes || []).length) return ""; const n = s.scenes.length;
    return `<div class="scriptcard" data-s="${esc(DATA(s))}" style="font-size:12px;margin-top:6px;padding:6px 8px;border:1px solid var(--line,#3a342a);border-left:3px solid var(--tiger,#f59e2c);border-radius:6px">`
      + `<b>🎬 ${esc(s.title || "Untitled")}</b> <span class="dim">${n} scene${n === 1 ? "" : "s"}${s.song ? ` · for the song "${esc(s.song)}"` : ""}</span>${s.idea ? `<div>${esc(s.idea)}</div>` : ""}`
      + ((s.cast || []).length ? `<div class="dim">With ${esc(s.cast.join(", "))}</div>` : "") + looks(s).map((l) => `<div class="dim">👗 ${esc(l)}</div>`).join("")
      + ((s.strange || []).length ? `<div class="dim">⚠ Not one of your characters: ${esc(s.strange.join(", "))} - add ${s.strange.length > 1 ? "them" : "one"} in the Video docker, or they look different in every scene</div>` : "")
      + `<details${s.old ? "" : " open"}><summary class="dim" style="cursor:pointer">The scenes</summary><ol style="margin:4px 0;padding-left:24px;max-height:340px;overflow:auto">${s.scenes.map((q) => `<li style="margin:3px 0">${q.place ? `<b>${esc(q.place)}</b> - ` : ""}${esc(q.beat)}${q.time || q.shot ? ` <span class="dim">(${esc([q.time, SHOT[q.shot]].filter(Boolean).join("; "))})</span>` : ""}</li>`).join("")}</ol></details>`
      + `<div style="margin-top:4px"><button type="button" class="ghost" data-script="put" title="The StoryBoard writes the full prompt of each scene from this script, one after another; you press ▶ there">🖼 Put it on the StoryBoard</button> `
      + `<button type="button" class="ghost" data-script="copy" title="Copy the script as text">⧉ Copy</button> <span class="scriptsay dim" style="white-space:pre-wrap"></span></div>${s.name ? `<div class="dim" style="font-size:11px">kept in the project's scripts as "${esc(s.name)}"</div>` : ""}</div>`;
  }
  const asText = (s) => [s.title, s.idea, (s.cast || []).length ? "With " + s.cast.join(", ") : "", ...looks(s), ""].filter((t, i) => t || i > 3).join("\n") + "\n" + (s.scenes || []).map((q, i) => `SCENE ${i + 1}${q.place ? " - " + q.place.toUpperCase() : ""}${q.time ? " - " + q.time : ""}\n${q.beat}${q.shot ? `\n(${SHOT[q.shot]})` : ""}`).join("\n\n") + "\n";
  const pure = { html, asText };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const api = async (u, o) => { const r = await root.fetch(u, o ? { method: o.method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o.body || {}) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  const blank = (r) => { const t = (r.prompt || []).join(" ").trim(); return !t || /\(blank - awaiting the writer/.test(t); }, sure = (t, h) => (typeof root.appConfirm === "function" ? root.appConfirm(t, h) : Promise.resolve(false));
  let busy = false;
  /** -> what to say about it */
  async function put(s, say0) {
    const say = say0 || (() => {}); if (busy) return "a script is being put on the board already"; if (!root.bgScenes || !root.bgScenes.writeScript) return "the 🎬 Video docker is not ready yet";
    busy = true;
    try {
      const [st, C] = await Promise.all([api("/api/scenes"), api("/api/characters/cast")]), L = (st.list || []).filter((r) => !r.bridge), done = L.filter((r) => !blank(r)), all = C.characters || [];
      if (st.writing) return `the StoryBoard is writing scene ${st.writing.i} of ${st.writing.n} - ask again when it is done, or press ⏹ there`;
      if (!all.length) return "there are no characters yet - add one in the Video docker first, then put it on the board";
      if (done.length && !(await sure(`The StoryBoard has ${done.length} written scene${done.length === 1 ? "" : "s"}. Write "${s.title}" over ${done.length === 1 ? "it" : "them"}?\n\nTo keep ${done.length === 1 ? "it" : "them"}, press Cancel, then ＋ Chapter on the StoryBoard - and put the script on the board again.`, "🎬 The script onto the StoryBoard"))) return "left as it is";
      if (!st.audio && !s.film && !(await sure(`The StoryBoard has no song yet. With the song loaded there first, each scene gets its own part of it and the lips match.\n\nPut the script on the board without a song?`, "🎬 No song on the StoryBoard"))) return "load the song on the StoryBoard first, then put the script there";
      const ids = all.filter((c) => (s.cast || []).includes(c.name)).map((c) => c.id), was = C.cast || []; let cast = "";
      if (ids.length && (ids.length !== was.length || ids.some((i) => !was.includes(i)))) { await api("/api/characters/cast", { method: "PUT", body: { active: ids } }); cast = `\n🎭 The scenes' actors are now ${all.filter((c) => ids.includes(c.id)).map((c) => c.name).join(", ")}.`; if (root.bgCharacters && root.bgCharacters.refresh) try { root.bgCharacters.refresh(); } catch (e) { /* the list only */ } }
      say(`the StoryBoard is writing its ${(s.scenes || []).length} scenes, one after another - watch them there (⏹ stops it)`);
      const go = () => root.bgScenes.writeScript({ title: s.title, idea: s.idea, look: s.look, scenes: s.scenes, film: s.film }, s.llm || "");
      const out = root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("🎬 the script onto the StoryBoard", go) : await go(); return String(out || "it did not answer") + cast;
    } catch (e) { return "⚠ " + (e.message || e); } finally { busy = false; }
  }
  async function take(s, ui) { const say = (ui && ui.say) || (() => {}); if (!s || !s.board) return ""; const t = await put(s, (x) => say("🎬 " + x)); say(/^[🎬⚠⏹]/u.test(t) ? t : "🎬 " + t); return t; }
  root.document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-script]"); if (!b) return; const c = b.closest(".scriptcard"); if (!c) return; let s; try { s = JSON.parse(c.dataset.s); } catch (er) { return; }
    // the quick prompt paints its log again while this runs: the card is looked up anew each time
    const say = (t) => { const L = [...root.document.querySelectorAll(".scriptcard")].filter((x) => x.dataset.s === c.dataset.s), o = (root.document.contains(c) ? c : L.pop() || c).querySelector(".scriptsay"); if (o) o.textContent = t; };
    if (b.dataset.script === "copy") { try { await root.navigator.clipboard.writeText(asText(s)); say("copied"); } catch (er) { say("could not copy: " + er.message); } return; }
    b.disabled = true; say("…"); try { say(await put(s, say)); } finally { b.disabled = false; }
  });
  /** the prompt chat (index.html chatSend): the card under his message */
  async function chat(el, r) {
    if (!r.script) return; const d = root.document.createElement("div"); d.innerHTML = html(Object.assign({}, r.script, { old: !r.script.fresh })); if (el) el.appendChild(d);
    await take(r.script, { say: (t) => { const o = d.querySelector(".scriptsay"); if (o) o.textContent = t; } });
  }
  root.H3ScriptCard = Object.assign({ take, chat, put }, pure);
})(typeof window !== "undefined" ? window : globalThis);
