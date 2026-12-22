/* bitGen Studio — static/chatfilm.js (3.509.0): 🎬 MOVIE OF THIS CHAT (window.H3ChatFilm). Tim (22 Dec): "the uncontrolled story is more chatting
 * with the llm, getting selfies and videos and compiling into a movie. because the llm can say anything and give prompts on their own".
 * 🎬 on the chat bar while you talk with a character: a day of your chat, its selfies and videos in the order they happened, each with the
 * lines that led to it - tick, change the words, move ▲ ▼. "🎬 Make the movie" puts it on a timeline of its own and compiles it into its own
 * file; "✂ Open on the timeline" stops before the compile. (lib/chatFilm.js + routes/chatFilm.js)
 *   open(name)      momentHtml(m, i, n) (pure)      specOf(S) (pure) */
(function (root) {
  "use strict";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function momentHtml(m, i, n, speaks) {
    const med = m.kind === "video" ? `<video src="${esc(m.url)}#t=0.1" muted loop playsinline preload="metadata" title="click: play"></video>` : `<img loading="lazy" alt="" src="${esc(m.url)}">`;
    return `<div class="cfm${m.on ? "" : " off"}" data-i="${i}"><div class="cfp"><label title="In the movie"><input type="checkbox" data-on${m.on ? " checked" : ""}> ${i + 1}</label>${med}<div><button type="button" class="ghost" data-up${i ? "" : " disabled"} title="Earlier">▲</button><button type="button" class="ghost" data-down${i < n - 1 ? "" : " disabled"} title="Later">▼</button></div></div><div class="cfl">`
      + (m.kind === "video" ? `<div class="dim">🎥 plays with its own sound${m.say ? " - “" + esc(m.say) + "”" : ""}</div>` : "")
      + (m.lines.length ? m.lines.map((l, k) => `<div class="cfline${l.on ? "" : " off"}" data-k="${k}"><input type="checkbox" data-lon aria-label="This line in the movie"${l.on ? " checked" : ""}><b>${esc(l.you ? "You" : speaks)}</b><textarea rows="${Math.min(5, Math.ceil(l.text.length / 62) || 1)}" data-txt aria-label="The words">${esc(l.text)}</textarea></div>`).join("") : '<div class="dim">nothing said before it</div>')
      + (m.after ? `<div class="dim">${m.after} more line${m.after > 1 ? "s" : ""} after the last picture - nothing to show them over</div>` : "") + "</div></div>";
  }
  function specOf(S) {
    return { name: S.name, date: S.date, voice: S.opt.voice, captions: S.opt.captions, mine: S.opt.mine,
      moments: S.moments.filter((m) => m.on).map((m) => ({ file: m.file, kind: m.kind, say: m.say, lines: m.lines.filter((l) => l.on && l.text.trim()).map((l) => ({ you: l.you, text: l.text.trim() })) })) };
  }
  const pure = { momentHtml, specOf };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }
  const doc = root.document, $ = (id) => doc.getElementById(id);
  const api = async (u, b) => { const r = await root.fetch(u, b ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.error && !("busy" in j)) throw new Error(j.error || "HTTP " + r.status); return j; };
  const S = { name: "", date: "", speaks: "", moments: [], opt: { voice: true, captions: true, mine: true }, timer: null, then: "" };
  const CSS = "#cfDlg{width:min(860px,94vw);max-height:90vh;padding:0}#cfDlg[open]{display:flex;flex-direction:column}#cfDlg .cfh,#cfDlg .cff{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px}#cfDlg .cfh h3{margin:0;margin-right:auto}#cfList{overflow:auto;padding:0 14px;flex:1;min-height:120px}"
    + ".cfm{display:flex;gap:12px;padding:10px 0;border-top:1px solid var(--line,#3a342a)}.cfm.off .cfl,.cfm.off img,.cfm.off video,.cfline.off textarea,.cfline.off b{opacity:.4}.cfp{width:112px;flex:none;display:flex;flex-direction:column;gap:5px;font-size:12px}.cfp img,.cfp video{width:112px;height:150px;object-fit:cover;border-radius:6px;background:#111}.cfp .ghost{padding:0 9px}.cfl{flex:1;min-width:0;font-size:12.5px;display:flex;flex-direction:column;gap:5px}.cfline{display:flex;gap:7px;align-items:flex-start}.cfline b{width:62px;flex:none;overflow:hidden;text-overflow:ellipsis;padding-top:3px}.cfline textarea{flex:1;font:inherit;resize:vertical;min-height:24px}.cfline input{margin-top:6px}#cfNote{flex-basis:100%;font-size:12.5px;min-height:17px}#cfDlg label{display:inline-flex;gap:5px;align-items:center;font-size:12.5px}";
  function build() {
    if ($("cfDlg")) return;
    const st = doc.createElement("style"); st.textContent = CSS; doc.head.appendChild(st);
    const d = doc.createElement("dialog"); d.id = "cfDlg"; d.setAttribute("aria-labelledby", "cfT");
    d.innerHTML = '<div class="cfh"><h3 id="cfT">🎬 Movie of this chat</h3><label>Day <select id="cfDay"></select></label><button type="button" class="ghost" id="cfAll">☑ All / none</button><button type="button" class="ghost" id="cfX" aria-label="Close">✕</button></div><div id="cfList"></div>'
      + '<div class="cff"><label title="Their lines spoken in their own voice"><input type="checkbox" id="cfVoice" checked> 🔊 Their voice</label><label title="The words on the picture"><input type="checkbox" id="cfCap" checked> 💬 Captions</label><label title="What you said, as captions"><input type="checkbox" id="cfMine" checked> My lines</label>'
      + '<span style="margin-left:auto"></span><button type="button" class="ghost" id="cfStop" style="display:none">⏹ Stop</button><button type="button" class="ghost" id="cfTl">✂ Open on the timeline</button><button type="button" class="go" id="cfGo" style="width:auto;margin-top:0;padding:6px 18px">🎬 Make the movie</button><div id="cfNote" aria-live="polite"></div></div>';
    doc.body.appendChild(d);
    $("cfX").onclick = () => d.close(); $("cfDay").onchange = () => load($("cfDay").value);
    $("cfAll").onclick = () => { const on = !S.moments.every((m) => m.on); S.moments.forEach((m) => { m.on = on; }); paint(); };
    for (const [id, k] of [["cfVoice", "voice"], ["cfCap", "captions"], ["cfMine", "mine"]]) $(id).onchange = (e) => { S.opt[k] = e.target.checked; };
    $("cfGo").onclick = () => go("movie"); $("cfTl").onclick = () => go("timeline"); $("cfStop").onclick = () => api("/api/characters/film/stop", {}).catch(() => {});
    const L = $("cfList");
    L.addEventListener("change", (e) => { const m = S.moments[+((e.target.closest(".cfm") || {}).dataset || {}).i]; if (!m) return; const r = e.target.closest(".cfline"), l = r && m.lines[+r.dataset.k];
      if (e.target.hasAttribute("data-on")) { m.on = e.target.checked; e.target.closest(".cfm").classList.toggle("off", !m.on); } else if (l && e.target.hasAttribute("data-lon")) { l.on = e.target.checked; r.classList.toggle("off", !l.on); } count(); });
    L.addEventListener("input", (e) => { const m = S.moments[+((e.target.closest(".cfm") || {}).dataset || {}).i], r = e.target.closest(".cfline"); if (m && r && e.target.hasAttribute("data-txt")) m.lines[+r.dataset.k].text = e.target.value; });
    L.addEventListener("click", (e) => { const c = e.target.closest(".cfm"); if (!c) return; const i = +c.dataset.i, to = e.target.hasAttribute("data-up") ? i - 1 : e.target.hasAttribute("data-down") ? i + 1 : -1;
      if (e.target.tagName === "VIDEO") { if (e.target.paused) e.target.play().catch(() => {}); else e.target.pause(); return; }
      if (to >= 0 && to < S.moments.length) { const m = S.moments.splice(i, 1)[0]; S.moments.splice(to, 0, m); paint(); } });
    d.addEventListener("keydown", (e) => e.stopPropagation());
  }
  const say = (t, bad) => { const n = $("cfNote"); n.textContent = t || ""; n.style.color = bad ? "var(--bad,#e06c5a)" : ""; };
  function count() { const n = S.moments.filter((m) => m.on).length; $("cfGo").disabled = $("cfTl").disabled = !n || !!S.timer; return n; }
  function paint() { $("cfList").innerHTML = S.moments.length ? S.moments.map((m, i) => momentHtml(m, i, S.moments.length, S.speaks)).join("") : `<p class="dim">No selfies or videos with ${esc(S.speaks || S.name)} yet - chat with them and use 🤳 🎥 📷 📹 (or let them send their own with 💌), then come back.</p>`; count(); }
  async function load(date) {
    try { const j = await api("/api/characters/film?name=" + encodeURIComponent(S.name) + (date ? "&date=" + encodeURIComponent(date) : "")); Object.assign(S, { date: j.date, speaks: j.speaks, moments: j.moments });
      $("cfT").textContent = "🎬 Movie of your chat with " + j.speaks; $("cfDay").innerHTML = j.days.map((d) => `<option value="${esc(d.date)}"${d.date === j.date ? " selected" : ""}>${esc(d.date)} (${d.media})</option>`).join("");
      paint(); say(j.voice === "none" && j.moments.length ? `${j.speaks} has no voice yet - the lines will be captions only (right-click them ▸ 🔊 Voice…)` : ""); } catch (e) { S.moments = []; paint(); say(e.message, true); }
  }
  async function open(name) { build(); S.name = name; if (!$("cfDlg").open) $("cfDlg").showModal(); if (S.timer) return; S.moments = []; paint(); await load(""); const st = await api("/api/characters/film/state").catch(() => null); if (st && st.busy) { S.then = "timeline"; poll(); } }
  function busy(on) { $("cfStop").style.display = on ? "" : "none"; if (!on) { clearTimeout(S.timer); S.timer = null; } count(); }
  async function go(then) { S.then = then; try { await api("/api/characters/film/build", specOf(S)); poll(); } catch (e) { say(e.message, true); } }
  function poll() {
    clearTimeout(S.timer); S.timer = setTimeout(async () => {
      let st; try { st = await api("/api/characters/film/state"); } catch (e) { poll(); return; }
      if (st.busy) { say("🎬 " + (st.note || "…")); poll(); return; }
      busy(false); const more = st.notes && st.notes.length ? " · ⚠ " + st.notes.join(" · ") : "";
      if (st.error) { say((st.error === "stopped" ? "⏹ stopped" : "✗ " + st.error) + more, st.error !== "stopped"); return; }
      try { await finish(st.result, more); } catch (e) { say("✗ " + e.message + " - it is on the timeline “" + st.result.timeline + "”", true); }
    }, 900); busy(true);
  }
  const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
  async function finish(r, more) {
    const words = `“${r.timeline}” - ${mmss(r.seconds)}, ${r.clips} clip${r.clips > 1 ? "s" : ""}`;
    if (S.then === "movie") {
      const t = await api("/api/timelines/" + encodeURIComponent(r.timeline));
      const j = await api("/api/export", Object.assign(root.TlExportBody(t.tl, {}), { film: r.film, deliver: undefined }));
      if (root.refreshJobs) root.refreshJobs(); say(`🎬 ${words} - compiling now (the Queue); it will be in the Gallery ▸ Video as ${r.film}` + more); root.dispatchEvent(new CustomEvent("h3:chatfilm", { detail: { job: j.id, film: r.film } }));
    } else {
      if (root.tlSaveNamed && root.TlHasContent && root.TlHasContent(root.tlNow ? root.tlNow() : null)) await root.tlSaveNamed(root.tlNameNow(), false);   // what is open now is kept first
      await root.tlSwitch(r.timeline); if (root.tlRefreshList) root.tlRefreshList(); $("cfDlg").close(); if (root.appNote) root.appNote("✂ " + words + " is open on the timeline" + more);
    }
  }
  root.H3ChatFilm = Object.assign({ open }, pure);
  const wire = () => { const b = $("chatFilm"); if (!b) { setTimeout(wire, 600); return; } b.addEventListener("click", () => { const n = root.H3Talk && root.H3Talk.who ? root.H3Talk.who() : ""; if (n) open(n); }); };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
})(typeof window !== "undefined" ? window : globalThis);
