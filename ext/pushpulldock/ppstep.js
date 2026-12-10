/* bitGen Studio — ext/pushpulldock/ppstep.js (3.307.0): ⤒ STEP IMPORT AS SOLIDS IN THE 📏 SKETCHER (window.PPStep) - FUSION-GAP
 * item 6: "STEP import as solids (a base feature with no history, faces still pushed / filleted after it)".
 *
 *   ☰ File ▸ Bring in ▸ 🧊 A STEP solid… (.step · .stp) - from this computer, or one already in the project's 3D models; also
 *   ⤒ From this computer… takes a .step / .stp. The file is kept in the project's models3d/ (routes/stepFiles.js - the same bytes
 *   twice = one copy), read by OpenCascade in the page (static/body3docc.js stepInfo - millimetres, the file's own units
 *   converted) and put in the model as a 🧊 solid whose first step is ⤒ STEP (body3d "stepbase": the file + which part). It has
 *   no history of its own - every tool after it works on its faces: ◇ Pick ▸ ◜ Fillet / ◺ Chamfer the edges, ⇧ Push/Pull or
 *   ⬍ Offset a face, ⊙ Hole, ▢ Shell, ⊕ Combine, ✏ draw on it … each a step in its ⏱ timeline after the ⤒ STEP step.
 *   A file with several solids (parts) asks: ▦ A solid each (they keep their places beside each other) or ⊕ One solid.
 *   All of them made in ONE undo step (PPSolid.createMany), sat on the ground beside what is there.
 * Pure (Node: scripts/test-pp330700.js): stemOf(name), specsFor(info, file, at, how) -> [create specs]. */
(function (root) {
  "use strict";
  const MM = 1000, r6 = (x) => Math.round(x * 1e6) / 1e6;
  const stemOf = (name) => String(name || "part").replace(/\.(step|stp)$/i, "").replace(/\s*\(\d+\)$/, "").trim() || "part";
  const UP = (o) => ({ o: o.slice(), R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 1 / MM });
  /** the solids to make: how "each" = one per part (all at the same place - the file keeps them beside each other), else ONE
      solid of all of them (part -1); at = the middle of the file's foot (metres) */
  function specsFor(info, file, at, how) {
    const n = Math.max(1, +info.parts || 1), span = r6(Math.max(1, ...(info.size || [100, 100, 100]).map((x) => +x || 0))), stem = stemOf(file);
    const one = (part, name) => ({ name, sk: {}, fr: UP(at || [0, 0, 0]), feat: { type: "stepbase", file, part, span, mode: "new" } });
    if (how === "each" && n > 1) return Array.from({ length: n }, (_, i) => one(i, stem));   // named "<stem> 1", "<stem> 2" … (ppsolid nameFor)
    return [one(-1, stem)];
  }
  const pure = { stemOf, specsFor };
  const doc = root.document;
  if (!doc) { if (typeof module !== "undefined") module.exports = pure; return; }

  const P = () => root.H3PushPull, SO = () => root.PPSolid, OCC = () => root.Body3DOCC;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const fmtMM = (mm) => (root.PPGeo && root.PPGeo.fmtLen ? root.PPGeo.fmtLen(mm / MM) : Math.round(mm) + " mm");
  /** the busy pill on at once, and a frame drawn before OpenCascade holds the page (it reads in the page's own thread) */
  function busy(words, work) {
    const B = root.H3Busy, id = B && B.begin ? B.begin(words, { now: true }) : null;
    return new Promise((ok) => setTimeout(ok, 40)).then(work).then((r) => { if (id != null) B.end(id, true); return r; }, (e) => { if (id != null) B.end(id, false); throw e; });
  }
  async function upload(file) {
    const r = await fetch("/api/step/file?name=" + encodeURIComponent(file.name), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "the STEP file was not kept (" + r.status + ")");
    return j;
  }
  /** a STEP file of the project -> solid(s) in the model; how = "each" | "one" | null (asked when the file has several parts) */
  async function bring(name, how, at) {
    const h = P(), st = h && h.state; if (!st || !st.M || !SO() || !SO().createMany || !OCC()) { say("⤒ STEP needs the Sketcher's solids (ppsolid.js) and OpenCascade"); return null; }
    let info;
    try { info = await busy("Reading " + name, () => OCC().stepInfo(name)); } catch (e) { say("⤒ " + name + " not brought in - " + (e.message || e)); return null; }
    if (info.parts > 1 && !how) {
      how = await new Promise((done) => {
        const anc = at || doc.getElementById("ppFile") || doc.body;
        h.menu(anc, [{ head: name + " has " + info.parts + " parts (solids)" },
          { label: "▦ A solid each (" + info.parts + " solids, in their places)", run: () => done("each") },
          { label: "⊕ One solid (all of them joined)", run: () => done("one") }]);
        const m = doc.querySelector(".ppmenu"); if (m) { const gone = new MutationObserver(() => { if (!m.isConnected) { gone.disconnect(); setTimeout(() => done(null), 0); } }); gone.observe(doc.body, { childList: true }); }
      });
      if (!how) { say("⤒ not brought in"); return null; }
    }
    const half = Math.max(info.size[0], info.size[1]) / 2 / MM, place = root.PPPrim && root.PPPrim.placeAt ? root.PPPrim.placeAt(st.M.v, half) : [0, 0, 0];
    const specs = specsFor(info, name, place, how);
    if (st.T && st.T.name && st.T.name() !== "select") st.T.use("select");
    const ids = await busy("Building " + name, () => SO().createMany(specs, "STEP " + name));
    if (!ids) return null;
    try { if (st.V && st.V.extents) st.V.extents(); } catch (e) { /* fine */ }
    say("⤒ " + name + " - " + (ids.length > 1 ? ids.length + " solids" : "a solid") + ", " + info.size.map(fmtMM).join(" × ") + " · a base with no history: ◇ Pick its faces / edges to push, offset, fillet … (each a step after ⤒ STEP)");
    try { if (root.H3TestEvent) root.H3TestEvent("pp_step", ids.length + "/" + info.parts); } catch (e) { /* the 🧪 list */ }
    return ids;
  }
  function fromComputer(how) {
    const i = doc.createElement("input"); i.type = "file"; i.accept = ".step,.stp";
    i.onchange = () => { const f = i.files && i.files[0]; if (f) bringFile(f, how); };
    i.click();
  }
  /** a File (picked / dropped) -> kept in the project, then brought in */
  async function bringFile(f, how) {
    if (!/\.(step|stp)$/i.test(f.name)) { say("⤒ a STEP file is .step or .stp"); return null; }
    let j; try { j = await busy("Keeping " + f.name + " in the project", () => upload(f)); } catch (e) { say("⤒ " + f.name + " not brought in - " + (e.message || e)); return null; }
    return bring(j.name, how);
  }
  /** ☰ File ▸ 🧊 A STEP solid… */
  function menu(at) {
    const h = P(); if (!h) return;
    const go = (items) => h.menu(at || doc.getElementById("ppFile"), items);
    fetch("/api/step/files").then((r) => r.json()).then((j) => {
      const L = Array.isArray(j.files) ? j.files : [];
      go([{ head: "⤒ A STEP solid (.step · .stp) - a base with no history" }, { label: "📂 From this computer…", run: () => fromComputer() }]
        .concat(L.length ? [{ head: "The project's STEP files" }] : []).concat(L.map((x) => ({ label: "⤒ " + x.name + " · " + Math.max(1, Math.round(x.size / 1024)) + " KB", run: () => bring(x.name) }))));
    }).catch(() => go([{ label: "📂 From this computer…", run: () => fromComputer() }]));
  }
  /** ✎ on the timeline's ⤒ STEP step: nothing to change - said so */
  function edit(sid, fid) {
    const st = P() && P().state, so = st && SO() ? SO().solidOf(st.M, sid) : null, f = so && so.body.features.find((x) => x.id === fid);
    say("⤒ " + (f ? f.file + (f.part >= 0 ? " (part " + (f.part + 1) + ")" : "") : "STEP") + " - a base with no history: its faces are changed by the steps after it (◇ Pick ▸ ⇧ Push/Pull, ⬍ Offset, ◜ Fillet …); ⤒ bring the file in again for a fresh copy");
  }
  root.PPStep = Object.assign({}, pure, { menu, bring, bringFile, fromComputer, upload, edit });
})(typeof window !== "undefined" ? window : globalThis);
