/* bitGen Studio — ext/pushpulldock/ppsketchfile.js (3.567.0): THE SKETCHER'S OWN FILE, .bgs - window.PPSketchFile.
 *
 * Tim, 28 Dec (verbatim): "when user clicks open in sketcher show an open dialog for .bgs files. add save to file menu, save sketcher work as .bgs".
 *   open()      ☰ File ▸ 📂 Open… / Ctrl+O: the Open dialog (static/filedialog.js) for .bgs files - the model is in the project then
 *   save()      ☰ File ▸ 💾 Save / Ctrl+S / 💾 on the bar: into the .bgs it came from or was saved as; the first time it asks where
 *   saveAs()    ☰ File ▸ 💾 Save as…: always asks. Another name = a copy that is worked on from now on, the one before stays as it is
 *   take(file)  a .bgs or .pp3d dropped on the view (or picked on a phone)
 * The project keeps its working copy by itself as before (a moment after each change) - 💾 also writes the file. Which file a model belongs to is
 * remembered on this computer (localStorage pp.files: "<project>/<model>" -> path). A page that is not on this computer gets a download. */
(function (root) {
  "use strict";
  const doc = root.document, H = () => root.H3PushPull, $ = (id) => doc.getElementById(id); if (!doc) return;
  const local = () => { const F = root.FileDialog; return !!(F && F.open && (F.isLocalPage ? F.isLocalPage() : F.local)); };
  const KIND = [{ label: "Sketcher model", exts: [".bgs"] }], ALL = [{ label: "Sketcher models", exts: [".bgs", ".pp3d"] }].concat(KIND);   // 3.568.0: both at once - a .pp3d was not in the list and could not be found
  const during = (what, fn) => (root.PPBusy ? root.PPBusy.during(what, fn) : fn());
  const stemOf = (p) => String(p).split(/[\\/]/).pop().replace(/\.(bgs|pp3d|json)$/i, ""), baseOf = (p) => String(p).split(/[\\/]/).pop();
  const clean = (n) => String(n || "").replace(/[^\w .()-]+/g, "_").replace(/^[.\s_]+/, "").slice(0, 80).trim() || "model";
  const map = () => { try { return JSON.parse(root.localStorage.getItem("pp.files") || "{}") || {}; } catch (e) { return {}; } };
  const keyOf = (name) => (H().state.project || "") + "/" + String(name).toLowerCase(), fileOf = (name) => map()[keyOf(name == null ? H().nameNow() : name)] || null;
  function link(name, p) { const m = map(), k = keyOf(name); delete m[k]; if (p) m[k] = p; const K = Object.keys(m); K.slice(0, Math.max(0, K.length - 300)).forEach((x) => delete m[x]); try { root.localStorage.setItem("pp.files", JSON.stringify(m)); } catch (e) { /* it asks again */ } }
  /** the dialogs start where the last .bgs was (a path typed in full does not move the dialog's own memory) */
  const dirOf = (p) => String(p).replace(/[\\/][^\\/]*$/, "") || "/", at = (p) => { try { if (p) root.localStorage.setItem("pp.bgsdir", dirOf(p)); return root.localStorage.getItem("pp.bgsdir") || undefined; } catch (e) { return undefined; } };
  const post = (u, b) => H().api(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
  const size = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
  const lost = (L) => (L && L.length ? " · ⚠ " + L.length + " picture" + (L.length > 1 ? "s" : "") + " not found: " + L.slice(0, 3).join(", ") : "");
  /** what is written: the model as it stands (the project has it first) */
  async function body(name) { const h = H(); await h.settle(); return { name, model: root.PPGeo.toJson(h.state.M), view: h.viewOut ? h.viewOut() : null }; }
  let busy = null;
  const once = (fn) => (...a) => busy || (busy = Promise.resolve().then(() => fn(...a)).catch((e) => { H().msg("✗ " + (e.message || e)); return null; }).finally(() => { busy = null; }));

  async function write(p) {
    const h = H(), r = await post("/api/sketchfile/save", Object.assign(await body(h.nameNow()), { path: p }));
    link(h.nameNow(), r.path); at(r.path); h.msg("💾 " + r.path + " · " + size(r.size) + (r.pictures ? " with " + r.pictures + " picture" + (r.pictures > 1 ? "s" : "") : "") + lost(r.missing)); return r;
  }
  async function download() {
    const h = H(), n = h.nameNow(), r = await fetch("/api/sketchfile/pack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(await body(n)) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "not saved"); const b = await r.arrayBuffer(), miss = decodeURIComponent(r.headers.get("X-Missing") || "");
    h.download(n + ".bgs", b, "application/octet-stream"); h.msg("💾 " + n + ".bgs - downloaded, and kept in the project" + lost(miss ? miss.split(", ") : [])); return { path: null };
  }
  async function saveAs() {
    const h = H(); if (!h.state.M) return null; if (!local()) return download();
    const n = h.nameNow(), was = fileOf(n), r = await root.FileDialog.open({ mode: "save", title: "Save the model as .bgs", okLabel: "Save", key: "sketch", start: was ? dirOf(was) : at(), name: (was ? stemOf(was) : n) + ".bgs", filters: KIND });
    if (!r || !r.path) { h.msg("not saved as a file - the project keeps the model as it is"); return null; }
    const p = /\.bgs$/i.test(r.path) ? r.path : r.path.replace(/\.pp3d$/i, "") + ".bgs", to = clean(stemOf(p));
    if (p !== r.path && !r.overwrite && !/\.bgs$/i.test(r.path)) { const q = await fetch("/api/fdlg/list?dir=" + encodeURIComponent(r.dir || "")).then((x) => x.json()).catch(() => null); if (q && (q.entries || []).some((e) => !e.dir && e.name.toLowerCase() === baseOf(p).toLowerCase()) && !(await root.H3Ask.ok(baseOf(p) + " is there already. Replace it?", "Save as"))) return null; }
    if (to.toLowerCase() !== n.toLowerCase()) { await h.settle(); $("ppName").value = await h.freeName(to); await h.save(true); }   // another name = another model of the project; the one before stays
    return write(p);
  }
  async function save() {
    const h = H(); if (!h.state.M) return null; const p = fileOf();
    if (!p) return local() ? saveAs() : h.save(false);
    return write(p);
  }
  async function opened(j) {
    const h = H(); await h.open(j.name); link(j.name, j.path); at(j.path); if (root.PPSlide && root.PPSlide.list(h.state.M).length) root.PPSlide.open();
    h.msg("📂 " + (j.path || j.name) + (j.path && stemOf(j.path) !== j.name ? " - in the project as \"" + j.name + "\"" : "")); return j;
  }
  async function openPath(p) { await H().settle(); return during("Opening " + baseOf(p), async () => opened(await post("/api/sketchfile/open", { path: p }))); }
  async function open() {
    const h = H(); if (!local()) return pick();
    const r = await root.FileDialog.open({ mode: "file", title: "Open a Sketcher model (.bgs, .pp3d)", okLabel: "Open", key: "sketch", start: at(), filters: ALL }); if (!r || !r.path) return null;
    return openPath(r.path);
  }
  function pick() { return new Promise((ok) => { const i = doc.createElement("input"); i.type = "file"; i.accept = ".bgs,.pp3d"; i.onchange = () => ok(i.files && i.files[0] ? take(i.files[0]) : null); i.oncancel = () => ok(null); i.click(); }); }
  async function take(f) {
    await H().settle(); return during("Opening " + f.name, async () => { const r = await fetch("/api/sketchfile/upload?name=" + encodeURIComponent(f.name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: f }), j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
    return opened(j); });
  }
  /** a renamed model keeps its file */
  function renamed(old, name) { const p = fileOf(old); if (p) { link(old, null); link(name, p); } }
  const api = { open: once(open), save: once(save), saveAs: once(saveAs), openPath: once(openPath), take: once(take), fileOf, link, renamed, local, stemOf, clean };
  root.PPSketchFile = api;

  const v = $("ppView");   // a .bgs dropped on the view
  if (v) { const has = (e) => e.dataTransfer && [...(e.dataTransfer.files || [])].find((f) => /\.(bgs|pp3d)$/i.test(f.name));
    v.addEventListener("drop", (e) => { const f = has(e); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); api.take(f); }, true);
    v.addEventListener("dragover", (e) => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files")) e.preventDefault(); }); }
})(typeof window !== "undefined" ? window : globalThis);
