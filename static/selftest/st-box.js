/* bitGen Studio — static/selftest/st-box.js (3.365.0): 🔬 the self-test's scripts for the 📦 box (3.357.0 - 3.360.0).
 * They need an EMPTY 📏 Sketcher (a box blank is made in it): with a model of yours open the script is skipped and says so -
 * nothing of yours is touched. After a run the Sketcher is left empty again (the box is not saved as a model of yours) and the
 * image editor's box documents are closed. No AI picture is queued (the box's text and shapes only). The 🎯 goal's planning
 * (the LLM choosing the box) is not part of these runs - they run the editor_box step the goal runs. Registered with
 * window.H3SelfTest (static/selftest.js). */
(function () {
  "use strict";
  const ST = window.H3SelfTest; if (!ST) return;
  const SPEC = { title: "Self-test box", box: { style: "rte", L: 80, W: 50, H: 120, stock: "card50" }, background: { color: "#c9b38a" }, inside: { color: "#2f5d3a" },
    panels: {
      Front: { background: { color: "#2f5d3a" }, layers: [{ type: "text", name: "Brand", text: "FERN & STONE", x: 0, y: 0.05, w: 1, size: 7, color: "#f6f1e6", align: "center" }] },
      Top: { background: { color: "#1d2a20" }, layers: [{ type: "shape", name: "Corner", shape: "rect", x: 0, y: 0, w: 0.3, h: 0.25, fill: "#ff0000" },
        { type: "text", name: "Brand", text: "FERN & STONE", x: 0, y: 0.4, w: 0.5, size: 5, color: "#f6f1e6", align: "center" }] },
      Back: { layers: [{ type: "text", name: "Barcode", text: "[Barcode]", x: 0.6, y: 0.82, w: 0.4, size: 2.2, align: "center", color: "#1d2a20" }] } } };
  const idle = async (t) => { await t.sleep(300); await t.waitFor(() => !(window.PPSolid && window.PPSolid.busy && window.PPSolid.busy()), 180000, "the Sketcher to finish"); await t.sleep(300); };
  /** the Sketcher started and EMPTY - else skipped; left empty (not saved) and its docker as it was, after */
  async function sketcher(t) {
    if (!window.H3PushPull || !window.PPBoxGen || !window.PPNet || !window.PCBoxDesign) t.skip("the 📏 Sketcher extension is not installed - it makes the box's blank");
    const d = document.getElementById("pushpulldock"), was = { gone: !!(d && d.classList.contains("dockgone")), collapsed: !!(d && d.classList.contains("collapsed")) };
    const P = await window.PCBoxDesign.sketcher();
    const n = P.state.M && P.state.M.solids ? P.state.M.solids.length : 0;
    if (n) t.skip("needs an empty 📏 Sketcher - your model is open (" + n + " solid" + (n > 1 ? "s" : "") + "): save it, start a New model, then ▶ Run this");
    t.after(async () => {
      try { if (window.PPNet.close) window.PPNet.close(); } catch (e) { /* fine */ }
      P.state.dirty = false;                      // the test's box is not saved as a model of yours
      try { await P.newModel(); } catch (e) { /* fine */ }
      const dk = document.getElementById("pushpulldock");
      if (was.collapsed && dk && !dk.classList.contains("collapsed") && window.toggleCollapse) toggleCollapse("pushpulldock");
      if (was.gone && dk && !dk.classList.contains("dockgone") && window.toggleDockGone) toggleDockGone("pushpulldock", "tX_pushpulldock");
    });
    return P;
  }
  /** the editor_box step (what a 🎯 goal runs) with SPEC, no AI pictures */
  async function makeBox(t) {
    const E = await t.editor(); await sketcher(t);
    if (!window.PCAgent || !window.PCAgent.act) t.skip("the image editor's agent tools (pcagent.js) are not loaded");
    t.log("editor_box: a reverse tuck end box 80 × 50 × 120 in card 0.5, Front / Top / Back designed (no AI pictures)");
    const r = await window.PCAgent.act({ do: "editor_box", spec: SPEC, generate: false });
    let res = {}; try { res = JSON.parse(r.result || "{}"); } catch (e) { /* none */ }
    if (!r.ok) throw new Error("editor_box: " + (r.why || "failed"));
    return { E, res };
  }

  ST.register({ version: "3.360.0", id: "box-goal", feature: "🎯 Goal mode designs the box", needs: ["an empty 📏 Sketcher", "the image editor"], async run(t) {
    const { E, res } = await makeBox(t);
    t.log(res.did || "");
    t.check("the editor_box step: the box made (rte 80 × 50 × 120, its flat size) and 3 panels filled", res.box && res.box.style === "rte" && res.box.flat_mm && res.box.flat_mm[0] > 250 && (res.panels || []).length === 3, { box: res.box, panels: (res.panels || []).map((p) => p.panel) });
    const sk = window.H3PushPull.state.M.solids.map((s) => s.name);
    t.check("…the 📏 Sketcher holds the blank (Reverse tuck end 80×50×120)", sk.some((n) => /^Reverse tuck end 80×50×120/.test(n)), sk);
    const S = E.S, names = S.layers.map((x) => x.name);
    t.check("…the image editor has the box: two pages, the panels' layers named Panel · part, the ▦ guide and ✂ dieline on top", !!S.boxNet && S.pages.list.length === 2 && ["Front · Brand", "Top · Corner", "Back · Barcode"].every((n) => names.includes(n)) && /Dieline/.test(names[names.length - 1]), names);
    t.check("…the panels went in as ONE undo step (after the outside colour)", S.undo.length === 2, S.undo.map((u) => u.label || u.t));
    await t.shot("the box's Outside page", "editor");
  } });

  ST.register({ version: "3.360.0", id: "box-upright", feature: "🎯 Goal mode designs the box", needs: ["an empty 📏 Sketcher", "the image editor"], async run(t) {
    const { E } = await makeBox(t);
    const S = E.S, bx = S.boxNet, Tp = bx.panels.find((q) => q.name === "Top"), f = window.PCBoxDesign.frameOf(bx, Tp, bx.outside, 3.5), g = E.flatten().getContext("2d");
    const at = (p) => Array.from(g.getImageData(Math.round(p[0]), Math.round(p[1]), 1, 1).data), s = f.safe[0];
    const far = window.PCBoxDesign.ptOf(f, s + 20, s + 20), near = window.PCBoxDesign.ptOf(f, f.w - s - 20, f.h - s - 20), up = at(far), dn = at(near);
    const brand = S.layers.find((x) => x.name === "Top · Brand");
    t.check("the lid (Top) is laid out turned 180° on the page; its text turned with it", f.rot === 180 && brand && brand.text.rot === 180, { rot: f.rot, text: brand && brand.text.rot });
    t.check("…its red corner is at the lid's upright top-left - the page's bottom-right of the lid - so it reads upright when folded", up[0] > 200 && up[1] < 40 && dn[0] < 60 && far[1] > near[1], { uprightTopLeft: up, otherCorner: dn });
    const front = S.layers.find((x) => x.name === "Front · Brand");
    t.check("…the Front's text stays upright", front && !(front.text.rot || 0), front && front.text.rot);
    await t.shot("the Outside page (the lid upside down on the page)", "editor");
  } });

  ST.register({ version: "3.359.0", id: "panel-guides", feature: "▦ Panel-aware box design", needs: ["an empty 📏 Sketcher", "the image editor"], async run(t) {
    const { E } = await makeBox(t);
    const S = E.S, guide = S.layers.find((L) => L.boxGuide), panels = E.boxView && E.boxView.panels ? E.boxView.panels().map((q) => q.name + (q.hidden ? "*" : "")) : [];
    t.check("each box page has a ▦ Panels guide layer (a control layer) under the ✂ dieline", guide && guide.control && S.layers.indexOf(guide) === S.layers.length - 2, S.layers.map((L) => L.name));
    t.check("the panels are named as the folded box shows them: Front / Back / Left / Right / Top / Bottom", ["Front", "Back", "Left", "Right", "Top", "Bottom"].every((n) => panels.includes(n)), panels);
    await t.shot("the ▦ Panels guide", "editor");
  } });

  ST.register({ version: "3.358.0", id: "boxgen-make", feature: "📐 Box generator + rounded folds", needs: ["an empty 📏 Sketcher"], async run(t) {
    const P = await sketcher(t);
    const sid = await window.PPBoxGen.make({ style: "rte", L: 80, W: 50, H: 120, stock: "card50" }); await idle(t);
    const so = P.state.M.solids.find((x) => x.id === sid);
    t.log("📐 Make the box: Reverse tuck end, card 0.5, 80 × 50 × 120");
    t.check("a flat blank in the Sketcher, sheet metal in card 0.5, its size kept", so && so.boxgen && so.boxgen.style === "rte" && so.boxgen.L === 80 && so.body.sheet && so.body.sheet.t === 0.5, so && { name: so.name, bg: so.boxgen, sheet: so.body.sheet });
    const flat = await window.PPFlat.run(so);
    t.check("▭ its flat pattern is the blank's own net (12 folds)", flat && flat.net && flat.net.bends.length === 12, flat && flat.net && flat.net.bends.length);
    await window.PPNet.open(so); await t.waitFor(() => window.PPNet.state.net && window.PPNet.state.three, 20000, "the 📦 mockup");
    const N = window.PPNet.state, gm = N.three.grp.children[0].geometry; gm.computeBoundingBox(); const b = gm.boundingBox, size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => Math.round(v * 10) / 10).sort((a, c) => a - c);
    t.check("📦 Net & mockup folds it: 13 panels, about 50.5 × 80.5 × 120.5 mm", N.net.nReg === 13 && Math.abs(size[0] - 50.5) < 1.5 && Math.abs(size[1] - 80.5) < 1.5 && Math.abs(size[2] - 120.5) < 1.5, { panels: N.net.nReg, size });
    const cv = N.three.renderer && N.three.renderer.domElement;
    if (cv) await t.shot("the folded mockup", cv);
  } });

  ST.register({ version: "3.357.0", id: "box-design-editor", feature: "🎨 Box design in the image editor + 🎵 ACE Music V1 Flash", needs: ["an empty 📏 Sketcher", "the image editor"], async run(t) {
    const { E } = await makeBox(t);
    const S = E.S, pages = S.pages.list.map((p) => p.name), die = S.layers.find((L) => /Dieline/.test(L.name));
    t.check("a two-page document: Outside and Inside", pages.length === 2 && pages.some((n) => /Outside/.test(n)) && pages.some((n) => /Inside/.test(n)), pages);
    t.check("…a locked ✂ dieline on top", die && (die.locked || die.lock) && S.layers.indexOf(die) === S.layers.length - 1, die && { name: die.name, locked: die.locked || die.lock });
    t.check("…the page at the net's size plus bleed (wider than the 280 mm net at 150 dpi)", S.w > 280 * 150 / 25.4, [S.w, S.h]);
    await t.shot("the Outside page with its dieline", "editor");
  } });
})();
