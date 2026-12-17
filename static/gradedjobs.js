/* static/gradedjobs.js — 3.443.0: Settings ▸ Skills ▸ 🏅 Graded jobs (window.H3Graded). Tim (17 Dec): "add recipes and the graded jobs".
 * The standing jobs (misc/graded-jobs.json, lib/gradedJobs.js) with a tick each, who does them (the designer by default - any character with
 * its own LLM), ☐ with recipes, ▶ Run on this machine (one after another, each an ordinary 🎯 goal), ⏹ Stop, each job's points as it is graded,
 * and the scorecards (newest first, the change from the last one) - a click shows one. */
(function (root) {
  "use strict";
  const doc = root.document, $ = (id) => doc.getElementById(id);
  if (!doc) return;
  const api = async (u, body) => { const r = await root.fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || "HTTP " + r.status); return j; };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const HTML = `<label class="f" style="margin-top:18px">🏅 Graded jobs</label>
    <p class="hint help" style="margin:2px 0 6px">A standing set of jobs a specialist does again and again - each graded by checks bitGen makes itself
      (never by an LLM), a scorecard each time - so you can see if a new release or another model made him better or worse. The websites are
      practice copies reset before every job; your own sites are never touched.</p>
    <div class="rowbtns" style="align-items:center;flex-wrap:wrap;gap:6px">
      <label class="hint">Who <select id="gjWho"><option value="">the designer (🎨 Kevin)</option></select></label>
      <label class="hint" title="Let the plans start from your 📒 recipes - off, a score measures the worker himself"><input type="checkbox" id="gjRecipes"> with recipes</label>
      <button class="go" id="gjRun" type="button" style="width:auto;margin:0;padding:5px 16px">▶ Run</button>
      <button class="ghost" id="gjStop" type="button" style="display:none">⏹ Stop</button>
      <span id="gjStatus" class="hint" style="flex:1"></span></div>
    <div id="gjJobs" style="margin:6px 0"></div>
    <label class="f" style="margin-top:8px">Scorecards</label>
    <div id="gjCards" class="hint" style="max-height:30vh;overflow:auto"></div>
    <pre id="gjCard" style="display:none;white-space:pre-wrap;max-height:40vh;overflow:auto;font-size:.82rem;border:1px solid var(--line,#3a342a);border-radius:6px;padding:8px;margin-top:6px"></pre>`;
  let timer = 0;
  const status = (t, ok) => { const s = $("gjStatus"); if (s) { s.textContent = t; s.style.color = ok == null ? "" : ok ? "#7c7" : "#e66"; } };
  function jobRow(j, r) {
    const st = r ? r.status : "", mark = st === "graded" ? (r.points === r.max ? "✓" : "◐") : st === "running" ? "⏳" : st === "failed" ? "✗" : st === "skipped" ? "–" : "";
    const pts = r && (st === "graded" || st === "failed") ? ` <b>${r.points} / ${r.max}</b>` : "";
    const why = r && r.checks && r.checks.length && st !== "running" ? `<div class="hint" style="margin-left:22px">${r.checks.map((c) => (c.ok ? "✓ " : "✗ ") + esc(c.what) + (!c.ok && c.why ? " - " + esc(c.why) : "")).join("<br>")}${r.error ? "<br>⚠ " + esc(r.error) : ""}</div>` : "";
    return `<div class="gjrow" data-gj="${esc(j.id)}" style="padding:2px 0;border-bottom:1px solid rgba(255,255,255,.06)"><label style="display:flex;gap:6px;align-items:flex-start">
      <input type="checkbox" class="gjtick" value="${esc(j.id)}" checked><span style="flex:1"><b>${esc(j.title)}</b> <span class="hint">${j.checks} checks${j.needs === "app" ? " · needs the image editor open" : ""}</span>
      <span class="gjmark">${mark}${pts}</span><br><span class="hint">${esc(j.goal)}</span></span></label>${why}</div>`;
  }
  let JOBS = [];
  async function fill() {
    try {
      JOBS = (await api("/api/graded/jobs")).jobs || [];
      const run = await api("/api/graded/run"), R = run && run.id ? run : null;
      const box = $("gjJobs"); if (box) box.innerHTML = JOBS.map((j) => jobRow(j, R && (R.jobs || []).find((x) => x.id === j.id))).join("");
      if (R && !R.ended) watch();
      const sel = $("gjWho");
      if (sel && sel.options.length < 2) {
        const C = ((await api("/api/characters")).characters || []).filter((c) => c && c.llm_file && !c.designer);
        for (const c of C) { const o = doc.createElement("option"); o.value = c.name; o.textContent = c.name; sel.appendChild(o); }
      }
      cards();
    } catch (e) { status("✗ " + e.message, false); }
  }
  async function cards() {
    const box = $("gjCards"); if (!box) return;
    try {
      const L = (await api("/api/graded/scorecards")).scorecards || [];
      box.innerHTML = L.length ? L.slice(0, 30).map((s) => `<div class="gjcardrow" data-card="${esc(s.file)}" style="cursor:pointer;padding:2px 0" title="Show this scorecard">🏅 <b>${s.percent}%</b> (${s.points} / ${s.max})`
        + (s.delta != null ? ` <span style="color:${s.delta > 0 ? "#7c7" : s.delta < 0 ? "#e66" : "inherit"}">${s.delta > 0 ? "+" : ""}${s.delta}</span>` : "")
        + ` · ${esc(s.version)} · ${esc(s.char || "")} · ${esc(s.llm || "")} · ${new Date(s.at).toLocaleString()}</div>`).join("") : "no scorecards yet - ▶ Run";
      box.querySelectorAll("[data-card]").forEach((d) => { d.onclick = async () => { const pre = $("gjCard"); try { const r = await root.fetch("/api/graded/scorecards/" + encodeURIComponent(d.dataset.card) + "?md=1"); pre.textContent = await r.text(); pre.style.display = ""; } catch (e) { status("✗ " + e.message, false); } }; });
    } catch (e) { box.textContent = "✗ " + e.message; }
  }
  function watch() {
    if (timer) return;
    $("gjStop").style.display = ""; $("gjRun").disabled = true;
    const tick = async () => {
      let R = null; try { R = await api("/api/graded/run"); } catch (e) { R = null; }
      if (R && R.id) {
        const box = $("gjJobs"); if (box) box.innerHTML = JOBS.map((j) => jobRow(j, (R.jobs || []).find((x) => x.id === j.id))).join("");
        const now = (R.jobs || []).findIndex((j) => j.status === "running");
        status(R.ended ? `🏅 ${R.points} of ${R.max} checks - ${R.percent}%` + (R.delta != null ? ` (${R.delta >= 0 ? "+" : ""}${R.delta} from the last scorecard)` : "") : `⏳ job ${now + 1} of ${R.jobs.length} - ${R.char} on his own LLM`, R.ended ? true : null);
        if (R.ended) { timer = 0; $("gjStop").style.display = "none"; $("gjRun").disabled = false; cards(); return; }
      }
      timer = root.setTimeout(tick, 1500);
    };
    timer = root.setTimeout(tick, 300);
  }
  async function start() {
    const ids = [...doc.querySelectorAll("#gjJobs .gjtick")].filter((t) => t.checked).map((t) => t.value);
    if (!ids.length) { status("tick at least one job", false); return; }
    try { await api("/api/graded/run", { ids, char: $("gjWho").value, recipes: $("gjRecipes").checked }); status("⏳ starting…"); watch(); }
    catch (e) { status("✗ " + e.message, false); }
  }
  function wire() {
    const host = $("s_graded"); if (!host || host.dataset.wired) return; host.dataset.wired = "1";
    host.innerHTML = HTML;
    $("gjRun").onclick = start;
    $("gjStop").onclick = () => { api("/api/graded/run/stop", {}).catch(() => {}); status("⏹ stopping after this job…"); };
    const os = $("openSettings"); if (os) os.addEventListener("click", () => setTimeout(fill, 60));
    fill();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.H3Graded = { fill, cards, start };
})(typeof window !== "undefined" ? window : globalThis);
