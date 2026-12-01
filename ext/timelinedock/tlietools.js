/* bitGen Studio — the image editor's VANISHING POINT and TEXT & PATH tools on the timeline's toolbar (3.88.0), window.TlIETools.
 *
 * Tim (verbatim): "add the vp tools and all the text /path tools to the main timeline docker".
 *
 * Two tabs on the timeline's ribbon (tlcadbar.js - Window / the menu bar's ☐ CAD toolbar shows it):
 *   VANISHING POINT  Open (on This Frame - the frame at the playhead; on a Blank Picture) · Planes (Create, Edit, + Cube /
 *                    Cylinder / Sphere) · Work (✋ Move, ⬚ Marquee, ⎘ Stamp, 🖌 Brush, 📏 Measure) · Finish (⤓ Extract
 *                    Contents, ▦ Grid → layer, ✔ Apply, ✕ Close)
 *   TEXT & PATH      Timeline (the timeline's own Text, 3D Text, Path) · Type (Horizontal / Vertical Type, Type on a Path,
 *                    ↝ Add Text to Path, 🧊 Orbit the Path) · Pen (Pen, Freeform, Curvature, Add / Delete Anchor, Convert
 *                    Point, Path Selection, Direct Selection, Custom Shape) · Paths (👁 Show / Hide all, the Paths tab)
 * As the SKETCH tab does, an image-editor tool opens the frame at the playhead in the image editor (the editor shown,
 * scrolled to) when it holds no frame from the timeline yet, then picks the tool there.
 */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var tries = 0;
  function boot() { if (!$("tlStage")) return; if (!(window.TlCadBar && window.TlCadBar.addTab && window.TlCanvas)) { if (++tries < 400) setTimeout(boot, 80); return; } start(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  function ie() { return window.imageEditorInstance && window.imageEditorInstance.E; }

  function start() {
    var C = window.TlCanvas, S = C.state;
    function showIE() {
      var d = $("imageeditdock");
      try {
        if (d && d.classList.contains("dockgone") && typeof window.toggleDockGone === "function") window.toggleDockGone("imageeditdock", "tIE");
        if (d && d.classList.contains("collapsed") && typeof window.toggleCollapse === "function") window.toggleCollapse("imageeditdock");
        if (d && d.scrollIntoView) d.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) { /* the docks */ }
    }
    var fromTl = function (E) { return !!(E && E.S && E.S.w && /^timeline-/.test(E.S.name || "")); };
    /** the image editor holding a picture from the timeline: the frame at the playhead (or a blank one) opened when it holds
     *  none yet -> a promise of E | null */
    function frame(blank, fresh) {
      var E = ie(); if (!E) { alert("The image editor is not loaded (its extension)."); return Promise.resolve(null); }
      showIE();
      if (!fresh && fromTl(E)) return Promise.resolve(E);
      var W = S.W || 1280, H = S.H || 720, name = "timeline-" + (blank ? "picture" : "frame-" + (Math.round((S.t || 0) * 100) / 100) + "s") + ".png";
      var open = function (img) {
        E.openDoc(W, H, name, function (g) { g.fillStyle = "#ffffff"; if (blank) g.fillRect(0, 0, W, H); else if (img) g.drawImage(img, 0, 0, W, H); else g.fillRect(0, 0, W, H); });
        return E;
      };
      if (blank) return Promise.resolve(open(null));
      return new Promise(function (res) { var img = new Image(); img.onload = function () { res(open(img)); }; img.onerror = function () { res(open(null)); }; try { img.src = C.snapshot(); } catch (e) { res(open(null)); } });
    }
    var vpOpen = function () { var E = ie(); return !!(E && E.vanish && E.vanish.state && E.vanish.state()); };
    /** Vanishing Point on the timeline's picture, in mode m (opened when it is not) */
    function vp(m, fresh, blank) {
      return frame(blank, fresh).then(function (E) {
        if (!E || !E.vanish) return null;
        if (!E.vanish.state()) E.vanish.enter();
        var b = m && document.querySelector('[data-vpm="' + m + '"]'); if (b) b.click();
        return E;
      });
    }
    function preset(kind) { return vp("edit").then(function (E) { if (E) E.vanish.addPreset(kind); return E; }); }
    function ieTool(id) { return frame(false).then(function (E) { if (E) { if (vpOpen()) E.vanish.leave(false); E.setTool(id); } return E; }); }
    function ieCmd(id) { return frame(false).then(function (E) { if (E && E.ui && E.ui.run) E.ui.run(id); return E; }); }
    var hasIE = function () { return !!ie(); }, hasVP = function () { var E = ie(); return !!(E && E.vanish); };
    var vpMode = function (m, label, icon) { return { id: "vp_" + m, label: label, icon: icon, run: function () { vp(m); }, enabled: hasVP, active: function () { var E = ie(); return vpOpen() && E.vanish.state().mode === m; } }; };
    var ieT = function (id, label, icon, key) { return { id: "ie_" + id, label: label, icon: icon, key: key, run: function () { ieTool(id); }, enabled: hasIE, active: function () { var E = ie(); return !!(E && E.S.tool === id && !vpOpen()); } }; };
    var tlT = function (id, label, icon, key) { return { id: "tl_" + id, label: label, icon: icon, key: key, run: function () { C.setTool(id); }, active: function () { return S.tool === id; } }; };

    window.TlCadBar.addTab({ id: "vp", label: "Vanishing Point", groups: [
      { label: "Open", show: 2, items: [
        { id: "vp_frame", label: "Vanishing Point on This Frame", icon: "▱", run: function () { vp("create", true); }, enabled: hasVP },
        { id: "vp_blank", label: "On a Blank Picture", icon: "▭", run: function () { vp("create", true, true); }, enabled: hasVP }] },
      { label: "Planes", show: 5, items: [vpMode("create", "Create Plane", "⊞"), vpMode("edit", "Edit Plane", "✥"),
        { id: "vp_cube", label: "+ Cube", icon: "⬡", run: function () { preset("cube"); }, enabled: hasVP },
        { id: "vp_cyl", label: "+ Cylinder", icon: "⌭", run: function () { preset("cylinder"); }, enabled: hasVP },
        { id: "vp_sph", label: "+ Sphere", icon: "◍", run: function () { preset("sphere"); }, enabled: hasVP }] },
      { label: "Work", show: 5, items: [vpMode("place", "Move / Place", "✋"), vpMode("marquee", "Marquee", "⬚"), vpMode("stamp", "Stamp", "⎘"), vpMode("brush", "Brush", "🖌"), vpMode("measure", "Measure", "📏")] },
      { label: "Finish", show: 4, items: [
        { id: "vp_extract", label: "Extract Contents", icon: "⤓", run: function () { var E = ie(); if (E && vpOpen()) E.vanish.extract(); }, enabled: vpOpen },
        { id: "vp_grid", label: "Grid → layer", icon: "▦", run: function () { var E = ie(); if (E && vpOpen()) E.vanish.gridToLayer(); }, enabled: vpOpen },
        { id: "vp_apply", label: "Apply", icon: "✔", run: function () { var E = ie(); if (E && vpOpen()) E.vanish.leave(true); }, enabled: vpOpen },
        { id: "vp_close", label: "Close", icon: "✕", run: function () { var E = ie(); if (E && vpOpen()) E.vanish.leave(false); }, enabled: vpOpen }] },
    ] });
    window.TlCadBar.addTab({ id: "textpath", label: "Text & Path", groups: [
      { label: "Timeline", show: 3, items: [tlT("text", "Text (timeline)", "T", "T"),
        { id: "tl_text3d", label: "3D Text (timeline)", icon: "🔤", run: function () { if (window.TlM3D) window.TlM3D.add("text", null, { x: 0, y: 0 }); else C.say("the 3D layers are not loaded"); } },
        tlT("path", "Camera Path (timeline)", "⤳", "Shift+P")] },
      { label: "Type", show: 5, items: [ieT("type", "Horizontal Type", "T"), ieT("vtype", "Vertical Type", "↧T"), ieT("typepath", "Type on a Path", "T͜"),
        { id: "ie_addtopath", label: "Add Text to Path", icon: "↝", run: function () { ieCmd("layer.addtexttopath"); }, enabled: hasIE },
        { id: "ie_orbit", label: "Orbit the Path", icon: "🧊", run: function () { ieCmd("path3d.orbit"); }, enabled: hasIE }] },
      { label: "Pen", show: 4, items: [ieT("pen", "Pen", "✒", "P"), ieT("freepen", "Freeform Pen", "〰"), ieT("curvpen", "Curvature Pen", "◇"), ieT("addanchor", "Add Anchor Point", "＋"),
        ieT("delanchor", "Delete Anchor Point", "－"), ieT("convanchor", "Convert Point", "⌃"), ieT("pathsel", "Path Selection", "➤", "A"), ieT("directsel", "Direct Selection", "⇱"), ieT("customshape", "Custom Shape", "★", "U")] },
      { label: "Paths", show: 2, items: [
        { id: "ie_pathsall", label: "Show / Hide All Paths", icon: "👁", run: function () { frame(false).then(function (E) { if (!E || !E.pathVis) return; var any = (E.S.paths || []).some(function (p) { return !p.hidden; }) || !!(E.S.work && !E.S.work.hidden); E.pathVis.all(!any); }); }, enabled: hasIE },
        { id: "ie_pathstab", label: "The Paths Tab", icon: "〰", run: function () { frame(false).then(function (E) { if (E && E.ui && E.ui.showTab) E.ui.showTab("pcPaths"); }); }, enabled: hasIE }] },
    ] });
    window.TlIETools = { frame: frame, vp: vp, preset: preset, ieTool: ieTool, ieCmd: ieCmd };
  }
})();
