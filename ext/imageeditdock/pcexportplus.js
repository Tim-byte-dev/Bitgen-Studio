/* pcexportplus.js — 3.48.0: ⏫ UPSCALE IN THE EDITOR + 🔏 CONTENT CREDENTIALS ON EXPORTED PICTURES (IMAGE-EDITOR-GAP Round 1
 * item 4), window.PCExportPlus.
 *
 * Tim (verbatim): "Please continue with the photoshop catchup."
 *
 *   Image ▸ ⏫ Upscale…   the picture as you see it (all visible layers) goes to the app's own picture upscaler (the
 *        ⏫ panel - static/imgupscalepanel.js: SeedVR2, an upscale model or Lanczos, ×2 / ×3 / ×4 or a size). It runs in
 *        the queue like every job; when it is done the bigger picture opens here in a new document (it is in the
 *        gallery's Images too).
 *   File ▸ 🔏 Export with Content Credentials…   PNG or JPEG with a C2PA record signed in (C2PA Tool, as the timeline's
 *        export - POST /api/imageedit/c2pa, lib/imageEditAi.js): made with bitGen Studio, edited, and - when you tick it -
 *        made with AI. Without your own certificate it is signed with C2PA's TEST certificate (viewers say "untrusted").
 * Pure (Node: scripts/test-ie34800.js): stemOf(name), exportName(name, fmt), jobEnded(status).
 */
(function (root) {
  "use strict";
  const stemOf = (n) => String(n || "picture").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^\w\- ]+/g, "_").trim().slice(0, 60) || "picture";
  const exportName = (n, fmt) => stemOf(n) + "_cc." + (fmt === "jpeg" || fmt === "jpg" ? "jpg" : "png");
  /** "running" and "queued" are the only states that are not an ending (as the app's queue says) */
  const jobEnded = (s) => !!s && s !== "running" && s !== "queued";

  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    const blobOf = (fmt, q) => new Promise((res) => E.flatten().toBlob(res, fmt === "jpeg" ? "image/jpeg" : "image/png", q || 0.92));

    /* ---------- ⏫ Upscale ---------- */
    let waiting = null;
    async function wait(j) {
      waiting = j.id;
      say(`⏫ upscaling in the queue (${j.target ? j.target.width + "×" + j.target.height : ""}) - it opens here when it is done`);
      const B = win.H3Busy && win.H3Busy.jobWait ? win.H3Busy : null, tok = B ? B.jobWait(j.id) : null;   // 3.51.0: the waiting pill
      try {
      for (let k = 0; k < 3600 && waiting === j.id; k++) {
        await new Promise((r) => setTimeout(r, 2000));
        let s = null; try { s = await (await fetch("/api/jobs/" + encodeURIComponent(j.id))).json(); } catch (e) { continue; }
        if (B && tok) B.jobTick(tok, s);
        if (!jobEnded(s && s.status)) continue;
        waiting = null;
        if (s.status !== "done") return say("⏫ the upscale did not finish (" + s.status + ") - see the queue"), null;
        E.load("/outputs/" + encodeURIComponent(j.output), j.output);
        return j.output;
      }
      return null;
      } finally { if (B && tok) B.jobEnd(tok); }
    }
    async function upscale() {
      if (!S.w) return say("open a picture first"), false;
      const P = win.ImgUpscalePanel; if (!P || !P.open) return say("the picture upscaler is part of the full app (not this window)"), false;
      const b = await blobOf("png"), url = URL.createObjectURL(b);
      P.open({ name: stemOf(S.name) + ".png", from: "ref", url, onQueued: (j) => { wait(j); } });
      return true;
    }

    /* ---------- 🔏 Content Credentials ---------- */
    async function signed(fmt, ai) {
      const b = await blobOf(fmt), ext = fmt === "jpeg" ? "jpg" : "png";
      const r = await fetch(`/api/imageedit/c2pa?ext=${ext}&ai=${ai ? 1 : 0}&title=${encodeURIComponent(exportName(S.name, fmt))}`, { method: "POST", body: b });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "not signed (" + r.status + ")"); }
      return { blob: await r.blob(), test: r.headers.get("X-C2PA-Test-Signer") === "1" };
    }
    async function exportCC(fmt, ai) {
      if (!S.w) return say("open a picture first"), null;
      const go = () => signed(fmt, ai);
      try {
        const out = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("Signing Content Credentials", go) : go());
        const a = doc.createElement("a"), name = exportName(S.name, fmt); a.href = URL.createObjectURL(out.blob); a.download = name; doc.body.appendChild(a); a.click(); a.remove();
        say(`🔏 ${name} saved with Content Credentials${ai ? " (made with AI)" : ""}${out.test ? " - signed with C2PA's TEST certificate: viewers show the signer as untrusted" : ""}`);
        return out;
      } catch (e) { say("🔏 " + e.message); return null; }
    }
    function dialog() {
      if (!S.w) return say("open a picture first");
      const old = doc.getElementById("pcCCDlg"); if (old) old.remove();
      const el = doc.createElement("div"); el.id = "pcCCDlg";
      el.style.cssText = "position:fixed;left:50%;top:24%;transform:translateX(-50%);z-index:9000;width:360px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px";
      el.innerHTML = `<b>🔏 Export with Content Credentials</b>
        <div style="margin:8px 0;display:flex;flex-direction:column;gap:6px">
          <label>Format <select id="pcccF"><option value="png">PNG</option><option value="jpeg">JPEG</option></select></label>
          <label title="Tick when any of the picture was generated or changed by AI (✨ Generate, Fill, Edit, upscaling by a model …)"><input type="checkbox" id="pcccAI"> Made with AI (in part or whole)</label>
          <span style="color:var(--pc-dim,#999)">A C2PA record goes into the file: made with bitGen Studio, edited, and AI when ticked. Signed with C2PA's test certificate unless you set your own (📤 Export ▸ 🔏 in the timeline).</span></div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="pcccGo">Export</button><button type="button" id="pcccX">Cancel</button></div>`;
      doc.body.appendChild(el);
      el.querySelector("#pcccX").onclick = () => el.remove();
      el.querySelector("#pcccGo").onclick = async () => { const f = el.querySelector("#pcccF").value, ai = el.querySelector("#pcccAI").checked; el.remove(); await exportCC(f, ai); };
    }
    E.exportPlus = { upscale, exportCC, dialog, signed, waiting: () => waiting };
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("image.upscale", "⏫ Upscale…", "", () => upscale(), { enabled: () => !!S.w }, ["Image", "image.canvas"]);
      E.ui.addCmd("file.exportcc", "🔏 Export with Content Credentials…", "", () => dialog(), { enabled: () => !!S.w }, ["File", "file.export"]);
    }
  }

  const api = { stemOf, exportName, jobEnded, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCExportPlus = api;
})(typeof window !== "undefined" ? window : globalThis);
