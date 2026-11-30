/* pcpeople.js — 3.53.0: ✨ SELECT PEOPLE & DETAILS (IMAGE-EDITOR-GAP Round 2 item 7), window.PCPeople.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2).
 *
 * Select ▸ ✨ People & Details…: tick the parts you want - Whole person, Face, Hair, Skin, Eyes, Mouth, Top, Bottom,
 * Shoes, Accessories (glasses, hats, bags, jewellery) - and each is found by Segment Anything by words (the app's own
 * segmenter, on this computer - the one Select ▸ Subject by Words and ✨ Find distractions use). The parts together
 * become the selection (New / Add / Subtract / Intersect), and ☐ Save each part as a channel keeps every part as its own
 * alpha channel ("Hair", "Face" …) - load any of them later from Select ▸ Load Selection or the Channels panel, to
 * recolour hair, retouch skin or change clothes on their own.
 * Pure (Node: scripts/test-ie35300.js): PARTS, wordsOf(id), union(a, b).
 */
(function (root) {
  "use strict";
  // [id, name, the words Segment Anything is asked for]
  const PARTS = [
    ["person", "Whole person", "person"], ["face", "Face", "face"], ["hair", "Hair", "hair"], ["skin", "Skin", "skin . arm . hand . neck"],
    ["eyes", "Eyes", "eye"], ["mouth", "Mouth", "mouth . lips"], ["top", "Top", "shirt . jacket . sweater . top . dress"],
    ["bottom", "Bottom", "trousers . jeans . skirt . shorts"], ["shoes", "Shoes", "shoe . boot"],
    ["accessories", "Accessories", "glasses . hat . bag . watch . necklace . earring"],
  ];
  const wordsOf = (id) => { const p = PARTS.find((x) => x[0] === id); return p ? p[2] : ""; };
  function union(a, b) { const o = Uint8Array.from(a); for (let i = 0; i < o.length; i++) if (b[i] > o[i]) o[i] = b[i]; return o; }

  function install(E) {
    const S = E.S, doc = E.doc || root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.people." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.people." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    async function maskOfUrl(url) {
      const im = await E.imgOf(url), c = doc.createElement("canvas"); c.width = S.w; c.height = S.h; const g = c.getContext("2d", { willReadFrequently: true });
      g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, S.w, S.h);
      const d = g.getImageData(0, 0, S.w, S.h).data, m = new Uint8Array(S.w * S.h);
      for (let i = 0; i < m.length; i++) m[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 127 && d[i * 4 + 3] > 127 ? 255 : 0;
      return m;
    }
    /** find the ticked parts -> {parts: [{id, name, mask, n}], all} */
    async function find(ids) {
      if (!S.w) return say("open a picture first"), null;
      if (!E.segRequest) return say("Segment Anything is not loaded (reload the page)"), null;
      const out = [];
      for (const id of ids) {
        const p = PARTS.find((x) => x[0] === id); if (!p) continue;
        let j = null; try { j = await E.segRequest("text", { prompt: p[2], instances: false, refine: true }); } catch (e) { say("✨ People & Details: " + e.message); return null; }
        if (!j) return null;
        let m = new Uint8Array(S.w * S.h); for (const mk of j.masks || []) m = union(m, await maskOfUrl(mk.url));
        let n = 0; for (let i = 0; i < m.length; i++) if (m[i] > 127) n++;
        out.push({ id, name: p[1], mask: m, n });
      }
      let all = new Uint8Array(S.w * S.h); for (const x of out) all = union(all, x.mask);
      return { parts: out, all };
    }
    async function run(o) {
      const ids = (o.parts || []).filter((x) => PARTS.some((p) => p[0] === x)); if (!ids.length) return say("tick at least one part"), null;
      store.set("last", { parts: ids, op: o.op || "replace", channels: !!o.channels });
      const go = () => find(ids);
      const r = await (root.H3Busy && root.H3Busy.task ? root.H3Busy.task("✨ Finding " + ids.map((x) => (PARTS.find((p) => p[0] === x) || [0, x])[1].toLowerCase()).join(", "), go) : go());
      if (!r) return null;
      const got = r.parts.filter((x) => x.n > 0);
      if (!got.length) return say("✨ none of those parts were found in the picture"), r;
      E.applyShape(r.all, o.op || "replace", "✨ people & details");
      if (o.channels) {
        E.structOp("save the parts as channels", () => {
          let id = Math.max(0, ...S.channels.map((c) => c.id || 0));
          S.channels = S.channels.concat(got.map((x) => ({ id: ++id, name: x.name, w: S.w, h: S.h, data: Uint8Array.from(x.mask) })));
        });
        if (E.refine && E.refine.paint) E.refine.paint();
      }
      const miss = r.parts.filter((x) => !x.n).map((x) => x.name);
      say(`✨ selected: ${got.map((x) => x.name).join(", ")}${o.channels ? " - each saved as a channel" : ""}${miss.length ? " (not found: " + miss.join(", ") + ")" : ""}`);
      return r;
    }
    function dialog() {
      if (!S.w) return say("open a picture first"), null;
      const last = store.get("last", { parts: ["person"], op: "replace", channels: false });
      return E.ui.dialog("✨ Select People & Details", `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;margin:4px 0 8px">${PARTS.map(([id, n]) => `<label><input type="checkbox" class="ppPart" value="${id}"${last.parts.includes(id) ? " checked" : ""}> ${n}</label>`).join("")}</div>
        <div class="kxrow"><span>Selection</span><select id="ppOp">${[["replace", "New"], ["add", "Add to it"], ["subtract", "Take away from it"], ["intersect", "Where both are"]].map(([v, l]) => `<option value="${v}"${v === last.op ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="kxrow"><label><input type="checkbox" id="ppCh"${last.channels ? " checked" : ""}> Save each part as a channel (load it on its own later)</label></div>
        <div class="kxrow" style="color:var(--pc-dim)">Found by Segment Anything by words on this computer (the same as Select ▸ Subject by Words).</div>`,
        (d) => { run({ parts: Array.from(d.querySelectorAll(".ppPart")).filter((x) => x.checked).map((x) => x.value), op: d.querySelector("#ppOp").value, channels: d.querySelector("#ppCh").checked }); },
        { okLabel: "✨ Select" });
    }
    E.people = { find, run, dialog };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("sel.people", "✨ People & Details…", "", () => dialog(), { enabled: () => !!S.w }, ["Select", "sel.range"]);   // pcsubject puts Subject + Subject Settings after Color Range later -> … Subject Settings, ✨ People & Details
  }

  const api = { PARTS, wordsOf, union, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCPeople = api;
})(typeof window !== "undefined" ? window : globalThis);
