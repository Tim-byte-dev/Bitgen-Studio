/* bitGen Studio — ext/videodock/charimport.js (3.336.0): ⤓ IMPORT character zips from the original bitGen (window.H3CharImport).
 * Tim (verbatim): "add import option for the existing character zips" (+ kevin.zip, "this is a character zip for kevin").
 * The character bar's ⤓ IMPORT (next to NEW / 🖼 NEW): pick one or more .zip files - each goes to POST /api/characters/import
 * (lib/charImport.js: character.chr + bio.gen + the .info / history / knowledge files; persona, backstory and appearance filled,
 * every file kept in the character's bitgen/ folder). A name that is already a character asks first (Replace updates its
 * profile and bitgen/ files; its pictures, voices and clothing stay). The busy pill shows while each one imports; the cast
 * list refreshes and the panel says what came in.
 * 3.337.0: the characters are shared by every project (the app's characters/ folder). When the move from the projects renamed a
 * character because another had its name (Tim: "add a middle name or DOB reference"), the panel says so once (movedNote).
 * Pure (Node: scripts/test-charimport336.js / test-chars337.js): summary(results), movedNote(report, seenAt).
 */
(function (root) {
  "use strict";
  /** what the note says after an import: who came in, how many files, what was skipped or refused */
  function summary(results) {
    const ok = (results || []).filter((r) => r && r.ok), no = (results || []).filter((r) => r && !r.ok);
    const parts = [];
    if (ok.length) parts.push("⤓ imported " + ok.map((r) => `${r.name}${r.replaced ? " (updated)" : ""} - ${r.kept.length} file${r.kept.length === 1 ? "" : "s"}${r.assets && r.assets.length ? ", " + r.assets.length + " picture / voice" : ""}`).join("; "));
    const sk = ok.reduce((n, r) => n + (r.skipped || []).length, 0);
    if (sk) parts.push(sk + " file" + (sk === 1 ? "" : "s") + " skipped (not a character file)");
    if (no.length) parts.push("not imported: " + no.map((r) => `${r.file}: ${r.error}`).join("; "));
    return parts.join(" · ") || "nothing imported";
  }
  /** the once-only note about characters renamed by the move to the shared folder ("" = nothing new since seenAt) */
  function movedNote(report, seenAt) {
    const runs = ((report && report.runs) || []).filter((r) => !seenAt || String(r.at) > String(seenAt));
    const ren = runs.flatMap((r) => r.renamed || []), n = runs.reduce((k, r) => k + (r.moved || []).length, 0);
    if (!ren.length) return "";
    return `Characters are now shared by every project (${n} moved into the characters folder). These had the same name as another character, so they were renamed: `
      + ren.map((r) => `${r.was} (from ${r.project}) → ${r.now}`).join("; ") + ". Give each one a middle name or date of birth in its ✎ edit dialog.";
  }
  const pure = { summary, movedNote };
  if (typeof module !== "undefined" && module.exports && !root.document) { module.exports = pure; return; }

  const doc = root.document, $ = (id) => doc.getElementById(id);
  const say = (t) => { const s = $("chCount"); if (root.appNote) root.appNote(t); else if (s) s.textContent = t; };
  async function send(file, replace) {
    const fd = new root.FormData(); fd.append("zip", file, file.name); if (replace) fd.append("replace", "1");
    const r = await root.fetch("/api/characters/import", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({ ok: false, error: "HTTP " + r.status }));
    return Object.assign({ status: r.status, file: file.name }, j);
  }
  async function one(file) {
    let r = await send(file, false);
    if (r.status === 409) {
      const nm = (/"([^"]+)"/.exec(r.error || "") || [])[1] || file.name;
      const yes = root.appConfirm ? await root.appConfirm(`${nm} is already a character in this project. Replace its persona, backstory and imported files with the ones in ${file.name}? (Its pictures, voices and clothing stay.)`, "Import character") : false;
      if (!yes) return Object.assign(r, { error: "kept the one already there" });
      r = await send(file, true);
    }
    return r;
  }
  async function importFiles(files) {
    const L = [...(files || [])].filter((f) => /\.zip$/i.test(f.name));
    if (!L.length) { say("⤓ pick .zip character files"); return []; }
    const out = [];
    for (const f of L) {
      const run = () => one(f);
      out.push(root.H3Busy && root.H3Busy.task ? await root.H3Busy.task("⤓ Importing " + f.name, run) : await run());
    }
    if (root.bgCharacters && root.bgCharacters.refresh) { try { await root.bgCharacters.refresh(); } catch (e) { /* the list on its next refresh */ } }
    say(summary(out));
    return out;
  }
  function wire() {
    const b = $("chImport"), inp = $("chImportFile"); if (!b || !inp || b.dataset.wired) return; b.dataset.wired = "1";
    b.addEventListener("click", () => { inp.value = ""; inp.click(); });
    inp.addEventListener("change", () => { const fs = inp.files; if (fs && fs.length) importFiles(fs); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", wire); else wire();
  root.setTimeout(wire, 1500);
  // 3.337.0: once, after the move to the shared characters folder renamed someone
  root.setTimeout(async () => {
    try {
      const rep = await (await root.fetch("/api/characters/moved")).json();
      const t = movedNote(rep, rep.seen || "");
      if (!t) return;
      await root.fetch("/api/characters/moved/seen", { method: "POST" });   // told once - on the server, so every browser knows
      if (root.appNote) root.appNote(t, "Characters");
    } catch (e) { /* no report */ }
  }, 4000);
  root.H3CharImport = Object.assign({ importFiles, send }, pure);
})(typeof window !== "undefined" ? window : globalThis);
