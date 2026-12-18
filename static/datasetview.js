/* static/datasetview.js — 3.452.0: 🗂 VIEW A CHARACTER'S DATASET (window.H3DatasetView).
 * Tim (18 Dec, verbatim): "add a view dataset button in character editor next to the create dataset button, create a dialog with all the
 * images as extra large icons in it. allow user to add images/video/audio, change captions, create refmod."
 * The 🗂 button beside 📁 Create dataset opens a dialog: every picture / video / sound of the character's dataset (and its clothing/) as a
 * large tile with its caption under it (its same-name .txt - edited in place, saved when you leave the box); ＋ Add pictures / videos /
 * sound; ✕ moves one out (to dataset/.removed); 🧬 Create RefMod from the dataset (the same job as the editor's 🧬 - routes/characters.js).
 * Server: routes/characterDataset.js (list, file, caption, remove) + POST /api/characters/:name/dataset/file (add). */
(function (root) {
  "use strict";
  const doc = root.document;
  const $ = (id) => doc.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const q = encodeURIComponent;
  const S = { name: "", items: [], refmod: "", poll: null };
  const ACCEPT = "image/png,image/jpeg,image/webp,image/bmp,video/mp4,video/webm,video/quicktime,video/x-matroska,audio/wav,audio/x-wav,audio/mpeg,audio/flac,audio/ogg,audio/mp4,audio/x-m4a,.wav,.mp3,.flac,.ogg,.m4a,.opus,.mkv";
  async function api(u, body) {
    const r = await fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || r.statusText); return j;
  }
  function nameNow() { const n = $("chName"); return n ? String(n.value || "").trim() : ""; }
  function say(t, bad) { const e = $("dsvMsg"); if (e) { e.textContent = t || ""; e.style.color = bad ? "#ff8a80" : ""; } }
  function dlg() {
    let d = $("dsvDlg"); if (d) return d;
    d = doc.createElement("dialog"); d.id = "dsvDlg"; d.className = "dsdlg";
    d.style.cssText = "width:min(1400px,94vw);height:min(900px,90vh);padding:0;border:1px solid var(--line,#3a342a);border-radius:10px;background:var(--panel,#1f1b16);color:inherit";
    d.innerHTML = `<div style="display:flex;flex-direction:column;height:100%">
      <div style="display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line,#3a342a)">
        <b id="dsvTitle" style="flex:1">🗂 Dataset</b>
        <button type="button" class="ghost gbtn" id="dsvAdd" title="Add pictures, videos or sound to this dataset">＋ Add pictures / video / sound</button>
        <input type="file" id="dsvFile" multiple accept="${ACCEPT}" style="display:none" aria-label="Choose files to add to the dataset">
        <button type="button" class="ghost gbtn" id="dsvRefmod" title="Create RefMod - turn the pictures YOU added to this dataset into a tiny H3 identity mod (kept in the character's folder); the made_… ones bitGen saved from their shots stay out. H3 reference videos then ride it">🧬 Create RefMod</button>
        <button type="button" class="ghost gbtn" id="dsvClose" title="Close" aria-label="Close">✕</button></div>
      <div id="dsvMsg" class="hint" style="padding:4px 12px;min-height:18px"></div>
      <div id="dsvGrid" style="flex:1;overflow:auto;padding:10px 12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;align-content:start"></div></div>`;
    doc.body.appendChild(d);
    $("dsvClose").onclick = () => { clearInterval(S.poll); d.close(); };
    d.addEventListener("cancel", () => clearInterval(S.poll));
    $("dsvAdd").onclick = () => $("dsvFile").click();
    $("dsvFile").addEventListener("change", () => { const f = $("dsvFile").files; if (f && f.length) add(f); $("dsvFile").value = ""; });
    $("dsvRefmod").onclick = refmod;
    // drop files on the dialog to add them
    d.addEventListener("dragover", (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
    d.addEventListener("drop", (e) => { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); add(e.dataTransfer.files); } });
    return d;
  }
  const fileUrl = (it) => `/api/characters/dataset/file?name=${q(S.name)}&sub=${q(it.sub)}&f=${q(it.f)}`;
  function tile(it, i) {
    const media = it.kind === "image" ? `<img src="${fileUrl(it)}" alt="${esc(it.f)}" loading="lazy" style="width:100%;height:230px;object-fit:contain;background:#0006;border-radius:6px;cursor:zoom-in" class="dsimg">`
      : it.kind === "video" ? `<video src="${fileUrl(it)}" controls muted preload="metadata" style="width:100%;height:230px;background:#000;border-radius:6px"></video>`
      : `<div style="height:170px;display:flex;align-items:center;justify-content:center;font-size:64px;background:#0006;border-radius:6px">🎵</div><audio src="${fileUrl(it)}" controls preload="none" style="width:100%"></audio>`;
    return `<div class="dstile" data-i="${i}" style="display:flex;flex-direction:column;gap:4px;border:1px solid var(--line,#3a342a);border-radius:8px;padding:6px">
      ${media}
      <div style="display:flex;gap:6px;align-items:center;font-size:11px"><span class="dim" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc((it.sub ? it.sub + "/" : "") + it.f)}">${it.sub ? "👗 " : ""}${esc(it.f)}</span>
        <button type="button" class="ghost gbtn dsrm" title="Take it out of the dataset (moved to dataset/.removed - not deleted)" aria-label="Remove ${esc(it.f)}">✕</button></div>
      <textarea class="dscap" rows="3" placeholder="caption - what is in it (the trigger word too, for a LoRA)" aria-label="Caption of ${esc(it.f)}" style="width:100%;resize:vertical;font-size:12px">${esc(it.caption)}</textarea></div>`;
  }
  function paint() {
    const g = $("dsvGrid"); if (!g) return;
    const n = { image: 0, video: 0, audio: 0 }; S.items.forEach((x) => n[x.kind]++);
    $("dsvTitle").textContent = `🗂 ${S.name}'s dataset - ${n.image} picture${n.image === 1 ? "" : "s"}${n.video ? `, ${n.video} video${n.video === 1 ? "" : "s"}` : ""}${n.audio ? `, ${n.audio} sound${n.audio === 1 ? "" : "s"}` : ""}${S.refmod ? " · 🧬 " + S.refmod : ""}`;
    g.innerHTML = S.items.length ? S.items.map(tile).join("") : `<div class="dim" style="grid-column:1/-1;padding:30px;text-align:center">Nothing in the dataset yet - ＋ Add pictures, videos or sound, or drop them here. Every 🤳 / 📷 of ${esc(S.name)} lands here too.</div>`;
    g.querySelectorAll(".dstile").forEach((t) => {
      const it = S.items[+t.dataset.i];
      t.querySelector(".dscap").addEventListener("change", async (e) => {
        try { const j = await api("/api/characters/dataset/caption", { name: S.name, f: it.f, sub: it.sub, caption: e.target.value }); it.caption = j.caption; say("✓ caption saved - " + it.f); } catch (er) { say("⚠ " + er.message, true); }
      });
      t.querySelector(".dsrm").onclick = async () => {
        const yes = root.H3Ask ? await root.H3Ask.ok(`Take ${it.f} out of ${S.name}'s dataset? It is moved to dataset/.removed (with its caption), not deleted.`, "Remove from the dataset") : false;
        if (!yes) return;
        try { await api("/api/characters/dataset/remove", { name: S.name, f: it.f, sub: it.sub }); say("✓ " + it.f + " moved to dataset/.removed"); await load(); } catch (er) { say("⚠ " + er.message, true); }
      };
      const im = t.querySelector(".dsimg"); if (im) im.onclick = () => root.open(fileUrl(it), "_blank");
    });
  }
  async function load() {
    const j = await api(`/api/characters/dataset/list?name=${q(S.name)}`);
    S.name = j.name; S.items = j.items || []; S.refmod = j.refmod || ""; paint(); return j;
  }
  async function add(files) {
    const fd = new FormData(); for (const f of files) fd.append("files", f, f.name);
    say(`adding ${files.length} file(s)…`);
    try {
      const r = await fetch(`/api/characters/${q(S.name)}/dataset/file`, { method: "POST", body: fd }), j = await r.json().catch(() => ({}));
      if (!r.ok && !(j.added || []).length) throw new Error(j.error || (j.notes || []).join("; ") || r.statusText);
      say(`＋ ${(j.added || []).length} added` + ((j.notes || []).length ? " - " + j.notes.join("; ") : ""));
      await load();
    } catch (er) { say("⚠ " + er.message, true); }
  }
  async function refmod() {
    if (!S.items.some((x) => x.kind === "image")) { say("⚠ the RefMod is made from the dataset's pictures - add some first", true); return; }
    say("queuing the RefMod…");
    try {
      const r = await fetch(`/api/characters/${q(S.name)}/refmod`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }), d = await r.json().catch(() => ({}));
      if (!d || !d.id) throw new Error((d && d.error) || "the RefMod was refused");
      say(`🧬 making ${d.mod} from ${d.pictures} picture(s)… (job ${d.id} - the Queue shows it)`);
      clearInterval(S.poll);
      S.poll = setInterval(async () => {
        try {
          const j = await (await fetch("/api/jobs/" + q(d.id))).json();
          if (j.status === "running" && j.progress && j.progress.total) say(`🧬 making ${d.mod} · step ${j.progress.step} of ${j.progress.total}`);
          if (j.status === "running" || j.status === "queued") return;
          clearInterval(S.poll);
          if (j.status !== "done") { say(`⚠ the RefMod ${j.status} - the Queue has the log`, true); return; }
          const a = await (await fetch(`/api/characters/${q(S.name)}/refmod/adopt`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mod: d.mod }) })).json();
          if (a && a.ok) { S.refmod = a.mod; say(`🧬 ${String(a.mod).split("/").pop()} made (${a.size}) - H3_Video_Ref renders of ${S.name} now ride it${a.note ? " · " + a.note : ""}`, !!a.restart); paint(); try { if (root.bgCharacters) root.bgCharacters.refresh(); } catch (e) { /* fine */ } }
          else say("⚠ " + ((a && a.error) || "the mod did not land - see the job log"), true);
        } catch (e) { /* try again next tick */ }
      }, 2000);
    } catch (er) { say("⚠ " + er.message, true); }
  }
  async function open(name) {
    S.name = name || nameNow();
    const m = $("chDlgMsg");
    if (!S.name) { if (m) m.textContent = "save the character first - the dataset belongs to a saved character"; return null; }
    const d = dlg(); say("");
    try { await load(); } catch (er) { if (m) m.textContent = "⚠ " + er.message; return null; }
    if (!d.open) d.showModal();
    return d;
  }
  function wire() {
    const b = $("chDatasetView"); if (b && !b.dataset.wired) { b.dataset.wired = "1"; b.addEventListener("click", () => open()); }
  }
  if (doc) { if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire(); }
  root.H3DatasetView = { open, load, state: () => S };
})(typeof window !== "undefined" ? window : globalThis);
