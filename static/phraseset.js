/* bitGen Studio — static/phraseset.js (3.448.0): Settings ▸ Skills ▸ 📖 PHRASES (window.H3PhraseSet). Tim (17 Dec): "add a dictionary with simalar
 * phrases that i can add … so people can use more natural language instead of remembering phrases".
 *   🧪 Try it: type what you would say - it shows what bitGen hears ("build me a song about rain" -> "create a song about rain").
 *   The list: each "bitGen knows" phrase with the other ways to say it - bitGen's own (from misc/phrases.json) and yours; ＋ add your own
 *   way to any of them (or a new one), ✕ take yours out. Yours are saved in my-phrases.json beside the app (POST /api/phrases) and used at
 *   once - in the chat, the characters' talks, the 📱 voice commands. */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  if (!doc) return;
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const HTML = `<label class="f" style="margin-top:18px">📖 Phrases - say it your way</label>
    <p class="hint help" style="margin:2px 0 6px">bitGen knows some phrases (\"create a song\", \"send me a selfie\", \"show me your album\" …). Here are the other ways
      people say them - add your own, and bitGen understands those too, in the chat, a character's talk and the 📱 voice commands. Only how bitGen
      reads what you ask changes; the character still reads your own words.</p>
    <div class="rowbtns" style="align-items:center;gap:6px"><input id="phTry" placeholder="🧪 Try it: e.g. build me a song about rain" style="flex:1;min-width:0">
      <span id="phHeard" class="hint" style="flex:1"></span></div>
    <div class="rowbtns" style="align-items:center;gap:6px;margin-top:6px"><input id="phMeans" placeholder="bitGen knows… e.g. create a song" style="width:32%">
      <input id="phAlso" placeholder="you say… e.g. build song, make me a tune (commas between)" style="flex:1;min-width:0">
      <button class="go" id="phAdd" type="button" style="width:auto;margin:0;padding:5px 14px">＋ Add</button><span id="phStatus" class="hint"></span></div>
    <div id="phList" style="max-height:40vh;overflow:auto;margin-top:6px;font-size:12.5px"></div>`;
  let ALL = [], MINE = [];
  const status = (t, ok) => { const s = $("phStatus"); if (s) { s.textContent = t; s.style.color = ok == null ? "" : ok ? "#7c7" : "#e66"; } };
  function paint() {
    const box = $("phList"); if (!box) return;
    const mineOf = (m) => (MINE.find((e) => e.means === m) || { also: [] }).also;
    box.innerHTML = ALL.map((e) => {
      const yours = new Set(mineOf(e.means));
      const chips = e.also.map((a) => `<span class="phchip" style="display:inline-block;margin:2px 3px;padding:1px 7px;border-radius:10px;border:1px solid ${yours.has(a) ? "var(--tiger,#f59e2c)" : "var(--line,#3a342a)"}">${esc(a)}${yours.has(a) ? ` <a href="#" data-phdel="${esc(e.means)}" data-a="${esc(a)}" title="Take your phrase out" style="text-decoration:none">✕</a>` : ""}</span>`).join("");
      return `<div class="phrow" data-means="${esc(e.means)}" style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)"><b>${esc(e.means)}</b> <span class="hint">=</span> ${chips}
        <a href="#" data-phadd="${esc(e.means)}" class="hint" title="Add your own way to say it">＋ yours</a></div>`;
    }).join("") || `<div class="hint">no phrases yet</div>`;
    box.querySelectorAll("[data-phadd]").forEach((a) => { a.onclick = (ev) => { ev.preventDefault(); $("phMeans").value = a.dataset.phadd; $("phAlso").focus(); }; });
    box.querySelectorAll("[data-phdel]").forEach((a) => { a.onclick = async (ev) => { ev.preventDefault();
      const m = a.dataset.phdel, x = a.dataset.a; MINE = MINE.map((e) => e.means === m ? { means: e.means, also: e.also.filter((y) => y !== x) } : e).filter((e) => e.also.length);
      await saveMine("✓ taken out"); }; });
  }
  async function fill() {
    try { const j = await api("/api/phrases"); ALL = j.all || []; MINE = (j.mine || []).map((e) => ({ means: e.means, also: e.also.slice() })); paint(); }
    catch (e) { status("✗ " + e.message, false); }
  }
  async function saveMine(note) {
    try { await api("/api/phrases", { entries: MINE }); if (root.H3Phrases && root.H3Phrases.load) await root.H3Phrases.load(); await fill(); status(note || "✓ saved", true); tryIt(); }
    catch (e) { status("✗ " + e.message, false); }
  }
  async function add() {
    const means = String($("phMeans").value || "").trim().toLowerCase(), also = String($("phAlso").value || "").split(/[,;\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!means || !also.length) { status("say what bitGen knows and how you say it", false); return; }
    const e = MINE.find((x) => x.means === means); if (e) e.also = [...new Set(e.also.concat(also))]; else MINE.push({ means, also });
    $("phAlso").value = ""; await saveMine(`✓ "${also.join('", "')}" now means "${means}"`);
  }
  let tryT = 0;
  async function tryIt() {
    const t = String(($("phTry") || {}).value || "").trim(), out = $("phHeard"); if (!out) return;
    if (!t) { out.textContent = ""; return; }
    try { const r = await api("/api/phrases/test", { text: t }); out.innerHTML = r.hits.length ? `bitGen hears: <b>${esc(r.text)}</b>` : `<span style="opacity:.7">no phrase of the book in it - bitGen hears it as written</span>`; }
    catch (e) { out.textContent = "✗ " + e.message; }
  }
  function wire() {
    const host = $("s_phrases"); if (!host || host.dataset.wired) return; host.dataset.wired = "1";
    host.innerHTML = HTML;
    $("phAdd").onclick = add;
    $("phAlso").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    $("phTry").addEventListener("input", () => { clearTimeout(tryT); tryT = setTimeout(tryIt, 250); });
    const os = $("openSettings"); if (os) os.addEventListener("click", () => setTimeout(fill, 60));
    fill();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3PhraseSet = { fill, add, tryIt };
})(typeof window !== "undefined" ? window : globalThis);
