// lib/editorAgentTools.js — 3.335.0: 🖼 THE IMAGE EDITOR'S OWN COMMANDS AS TOOLS for the chat's LLM (🎛 on, and every 🎯 goal) -
// stage 1 of claude/PROPOSAL-AGENT.md, "the tool registry": every menu command the editor has (its command table, E.ui.CMD - the
// same one the menus, Ctrl+K, Actions and the tests use, about 270 commands + every module's), every filter / adjustment with its
// settings, the layers and the selection, the editor's own ✨ Assistant as a specialist.
// The page does them (ext/imageeditdock/pcagent.js, window.PCAgent.act) - a tool call waits here (lib/agentTools.js ask, kind "app")
// until the prompt docker's page (ext/promptdock/ptapp.js) hands it over, exactly as 🎛 app actions and 📏 Sketcher builds do.
// The registry is READ from the editor when asked (editor_find), so a new menu item is a new tool with no list to keep.
// Each result carries the editor's STATE after it (the picture, layers, selection, the last undo step) - the step's CHECK.
// HARDWARE (Tim: "do the planning and design only send to hardware when i approve"): a command that prints or drives a machine
// (HARDWARE below) is never run without the user's yes on the page (ctx.ask kind "hardware") - every time, even in a 🎯 goal.
"use strict";

/** commands that reach hardware: printing, a laser / cutter / plotter / printer job (by id) */
function isHardware(id) {
  const s = String(id || "");
  return s === "file.print" || /^(laser|machine|plot|plotter|cnc|cutter|printer|h2d)\./.test(s) || /\.(send|sendjob|startjob|print)$/.test(s);
}
async function page(ctx, action) {
  if (!ctx.app) throw new Error("the app's page is not there to do it (the prompt docker's 🎛)");
  const r = await ctx.app({ kind: "app", action });
  if (!r || !r.ok) throw new Error(r && r.why ? r.why : "the image editor did not do it");
  return r;
}
const parse = (r) => { try { return JSON.parse(r.result); } catch (e) { if (/^\s*\{/.test(String(r.result || ""))) throw new Error("the image editor's answer came back broken - try again"); return { result: r.result }; } };
const done = (ctx, t) => { (ctx.appDone = ctx.appDone || []).push("🖼 " + t); };
function jsonArg(v) {
  if (v && typeof v === "object") return v;
  const s = String(v == null ? "" : v).trim(); if (!s) return {};
  try { return JSON.parse(s); } catch (e) { /* "radius 4, amount 80" */ }
  const o = {}; for (const m of s.matchAll(/([a-z_][\w]*)\s*[:=]?\s*(-?\d+(?:\.\d+)?|#[0-9a-f]{3,8}|true|false)/gi)) o[m[1]] = /^-?\d/.test(m[2]) ? +m[2] : m[2] === "true" ? true : m[2] === "false" ? false : m[2];
  return o;
}

/** what is on a changed piece now, in its record (it is the last job again) */
function note(core, piece, view, ctx) {
  try { if (piece.id && view) require("./designPieces").remember(core, piece.id, { bgi: piece.bgi, texts: (view.layers || []).filter((l) => l.type === "text" && !l.hidden).map((l) => ({ name: l.name, text: String(l.text).replace(/\s+/g, " ").slice(0, 160) })).slice(0, 24) }, ctx.project); } catch (e) { /* the piece is changed */ }
}
const TOOLS = {
  // 3.360.0 📦 (the packaging road's step 4 - "goal mode designs the box"): a box designer LLM picks the style + size and writes every panel
  // (lib/boxBrief.js); the page makes the blank in the Sketcher, sends it to the editor and fills each panel upright (pcboxdesign.js)
  editor_box: { risk: "app", about: "DESIGN A PACKAGING BOX (a carton, a product box, a tray, a sleeve) from a brief: a packaging designer picks the box style and its inside size for the product, the 📐 box generator makes the dieline in the Sketcher, the image editor opens it and fills every panel (Front, Back, sides, Top, Bottom) the right way up - brand, product name, copy, a barcode area, shapes, gradients and AI pictures. Use it ONCE for such a goal with the user's whole request (what goes in it, sizes, brand, look)", args: { brief: "what box to design, in the user's words with every detail (product, how many, sizes, brand, colours, text)" },
    async run(a, ctx) {
      const BB = require("./boxBrief"); let spec = a.spec ? jsonArg(a.spec) : null, sizes = null;
      if (!spec || !spec.panels) {
        const r = await BB.design(ctx.core || require("./core"), { brief: String(a.brief || a.text || a.what || a.goal || ""), llm_file: ctx.llm_file });
        if (!r.ok) throw new Error(r.error); spec = r.spec; sizes = r.sizes;
      }
      const r = parse(await page(ctx, { do: "editor_box", spec }));
      const b = r.box || {}, nL = (r.panels || []).reduce((n, p) => n + (p.layers || []).length, 0);
      done(ctx, (r.did || "designed the box") + (b.style ? " - " + b.style + " " + b.L + "×" + b.W + "×" + b.H + " mm" : "") + ", " + nL + " layers on " + (r.panels || []).length + " panels" + ((r.generating || []).length ? ", " + r.generating.length + " AI picture(s) generating" : ""));
      if (r.bgi) done(ctx, "💾 kept to work on later: " + r.bgi);   // 3.458.0
      try { const DT = require("./designTheme"); DT.save(ctx.core || require("./core"), Object.assign(DT.fromSpec({ kind: "box", title: String(r.did || "").replace(/^designed the box /, "") || "Box", palette: spec.palette, layers: [] }, { brief: String(a.brief || "") }), { bgi: r.bgi || "", print: false, size: b.L ? `${b.L} × ${b.W} × ${b.H} mm` : "", texts: [] }), ctx.project); } catch (e) { /* the box is made */ }   // 3.529.0
      return { did: r.did, box: r.box, panel_sizes_mm: sizes || undefined, panels: r.panels, skipped: r.skipped, generating: r.generating, state: r.state, bgi: r.bgi };
    } },
  // 3.349.0 🎨 (Tim: "when the user is in goal mode and the user asks for a poster or business cards ... it does a graphic designers job using
  // bitgen studio tools"): a designer LLM writes the layout (lib/designBrief.js), the page builds it (ext/imageeditdock/pcdesign.js)
  // 3.457.0 🌐 (Tim: "ask him to scrape the web from a site we choose, identify the images with the vision model if the assigned llm is not
  // capable"): a site's pictures and videos for the designer (lib/designSources.js) - looked at by a model that sees, kept as a theme
  design_gather: { risk: "app", about: "TAKE PICTURES AND VIDEOS FROM A WEBSITE the user names, for designing with: reads that site (its page and a few of its gallery / work / about pages), downloads its pictures and videos (a video's frame is its picture), has each one looked at by a model that can see, and works out the site's colours. editor_design then uses them (say \"with the pictures from <site>\" in its brief). Only the site the user named.", args: { site: "the site's address (as the user gave it)", pictures: "how many pictures at most (12)" },
    async run(a, ctx) {
      const site = String(a.site || a.url || a.address || "").trim();
      let r; try { r = await require("./designSources").gather(ctx.core || require("./core"), { site, pictures: +a.pictures || 12, project: ctx.project, fresh: a.fresh === true || a.fresh === "true" }); }
      catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
      // in a design job's own plan (optional) a site that cannot be read never stops the job - the design goes on without its pictures
      if (!r.ok) { if (a.optional) { done(ctx, "🌐 no pictures from " + site + " - " + r.error + " (designing without them)"); return { ok: false, why: r.error }; } throw new Error(r.error); }
      done(ctx, `🌐 ${r.pictures.length} picture(s) from ${r.host}${r.videos ? " (" + r.videos + " from videos)" : ""}${r.cached ? " - gathered earlier today" : ""}${(r.palette || []).length ? ", its colours " + r.palette.join(" ") : ""}`);
      return { site: r.host, title: r.title, palette: r.palette, pictures: r.pictures.map((p) => ({ id: p.id, what: String(p.desc || "").slice(0, 200), video: p.video || undefined })), notes: r.notes };
    } },
  editor_design: { risk: "app", about: "DESIGN a whole piece in the image editor from a brief - a poster, flyer, business card, banner, social post, story, invitation, certificate, menu or thumbnail (a box / packaging is editor_box): a designer writes the layout and the editor builds it layer by layer (an AI background, a named layer for every part - title, name, text, features, footer - fonts, shapes, gradient fills, shadows, and the editor's advanced tools: clipping masks, pictures in frames, blend modes, text on a path, 3D / gold / neon letters, puzzle pieces, perspective planes, lighting) and opens the editor if needed. It remembers each piece's look: a brief that says \"the same as the last poster\" (or like = last poster) keeps that piece's colours, fonts, background and pictures; site = a website to take the pictures and colours from. Use it ONCE for such a goal with the user's whole request and every detail they gave", args: { brief: "what to design, in the user's words with every detail (names, dates, prices, text)", kind: "poster | flyer | business card | banner | social | story | invitation | certificate | menu | thumbnail | cover (optional)", like: "an earlier piece to match: last | last poster | last business card … (optional)", site: "a website to take its pictures and colours from (optional)" },
    async run(a, ctx) {
      // 3.454.2 (Tim: Kevin's poster "rejected the brief again with the same format error" - seven times): the design never fails on the
      // layout - the designer's model not answering, or a spec the editor refuses, = bitGen's own layout from the brief (lib/designBrief.js
      // templateSpec - an AI background, every part its own layer), said in the result
      const DB = require("./designBrief"), DT = require("./designTheme"), core = ctx.core || require("./core"); let spec = a.spec ? jsonArg(a.spec) : null, own = "";
      const brief = String(a.brief || a.text || a.what || a.goal || (spec && spec.title) || "").trim();
      const kind = String(a.kind || "").trim().toLowerCase() || DB.kindOf(brief) || "poster";
      // 3.457.0 (Tim: "design a business card, keep the same as the last poster you designed"): the earlier piece's theme and / or a site's
      // pictures (lib/designTheme.js), gathered first when the site is new (lib/designSources.js)
      const want = Object.assign({}, DT.wanted(brief) || {});
      const like = String(a.like || "").trim(), siteArg = String(a.site || "").trim() || (/^(?:https?:\/\/|www\.)|\.[a-z]{2,}(?:\/|$)/i.test(like) ? like : "");
      if (like && !siteArg) { want.last = true; const k = DT.kindName(like); if (k) want.kind = k; }
      if (siteArg) { want.site = /^https?:\/\//i.test(siteArg) ? siteArg : "https://" + siteArg; try { want.host = new URL(want.site).hostname.replace(/^www\./, ""); } catch (e) { delete want.site; } }
      // 3.539.0: on the empty page that is open: laid out for ITS size
      const into = a.into && a.into.doc ? a.into : null, onPage = (s) => { if (into && s) { s.size = [into.w, into.h]; delete s.orientation; if (into.wmm && into.dpi) s.page = { wmm: into.wmm, hmm: into.hmm, dpi: into.dpi }; else delete s.page; } return s; };
      let theme = null, themeSaid = "";
      if (want.site) {
        let g; try { g = await require("./designSources").gather(core, { site: want.site, project: ctx.project }); } catch (e) { g = { ok: false, error: String((e && e.message) || e) }; }
        if (g.ok) { if (!g.cached) done(ctx, `🌐 ${g.pictures.length} picture(s) from ${g.host} looked at`); } else done(ctx, "🌐 no pictures from " + (want.host || want.site) + " - " + g.error);
      }
      if (want.last || want.host) {
        const got = DT.pick(DT.list(core, ctx.project), want);
        theme = DT.merge(got.design, got.site);
        if (got.design) themeSaid = `the house style of "${got.design.title || "the last " + (got.design.kind || "piece")}"`;
        if (got.site) themeSaid += (themeSaid ? " + " : "") + `${(got.site.pictures || []).length} picture(s) from ${got.site.host}`;
        if (!theme && want.last) done(ctx, "no earlier " + (want.kind || "design") + " in this project to match - designed fresh");
      }
      // 3.530.0: 💡 the project's creative direction (lib/creativeDirection.js - Jason sets it): its colours, fonts and look, unless the brief says otherwise
      try { const dn = require("./creativeDirection").read(core, ctx.project); if (dn) { theme = DT.withDirection(theme, dn, brief); done(ctx, "💡 from the creative direction" + (dn.name ? ` "${dn.name}"` : "")); } } catch (e) { /* none */ }
      // 3.490.0 (Tim: "if i want my logo, he can get if from the reference docker"): the reference docker's pictures - his to place
      try { const RD = require("./refDocker"), L = await RD.looks(core, RD.list(core, ctx.project), { budgetMs: 20000 }); if (L.length) { theme = DT.withRefs(theme, RD.designPictures(L)); done(ctx, `${L.length} picture(s) from your reference docker to use`); } } catch (e) { /* none */ }
      const ownLayout = (why) => { own = why; const mine = theme ? DT.picturesOf(theme) : []; const t = DB.templateSpec(brief || "a poster", kind); const s = DB.sized(theme ? DT.applyTo(t, theme) : t, brief, kind); require("./designCraft").ensure(s, brief, mine); return s; };
      if (!spec || !Array.isArray(spec.layers)) {
        const r = await DB.design(core, { brief: into ? `${brief}\n(The page: ${into.wmm ? `${into.wmm} x ${into.hmm} mm` : `${into.w} x ${into.h} px`})` : brief, kind, llm_file: ctx.llm_file, theme, complete: ctx.complete });
        if (r.ok) { spec = r.spec; if (r.template) own = "the model did not write the layout"; } else spec = ownLayout("the model did not answer for the layout (" + String(r.error || "").slice(0, 120) + ")");
      }
      DT.resolvePictures(spec, theme); onPage(spec); const send = (s) => page(ctx, Object.assign({ do: "editor_design", spec: s }, into ? { into: { doc: into.doc } } : {}));
      let r;
      try { r = parse(await send(spec)); }
      catch (e) { if (own) throw e; spec = onPage(DT.resolvePictures(ownLayout("the editor refused the model's layout (" + String(e.message || e).slice(0, 120) + ")"), theme)); r = parse(await send(spec)); }
      if (own) done(ctx, "bitGen's own layout - " + own);
      if (themeSaid) done(ctx, "🎨 kept " + themeSaid);
      const crafts = require("./designCraft").used(spec); if (crafts.length) done(ctx, "✨ " + crafts.join(", ")); for (const t of (r.notes || []).slice(0, 6)) done(ctx, "⚠ " + t);   // 3.534.0: the editor's advanced tools he used
      // 3.529.0: + the file it is kept as, whether it is for print, its size and its words - so it can be worked on again (lib/designPieces.js)
      const pg = spec.page, texts = [].concat(spec.layers || [], (spec.back && spec.back.layers) || []).filter((l) => l && l.text).map((l) => ({ name: String(l.name || "Text").slice(0, 40), text: String(l.text).replace(/\s+/g, " ").slice(0, 160) })).slice(0, 24);
      try { DT.save(core, Object.assign(DT.fromSpec(spec, { brief, kind, pictures: theme ? theme.pictures : [], site: theme ? theme.site : "", host: theme ? theme.host : "" }), { bgi: r.bgi || "", print: !!(ctx.print || /\b(?:print(?:ed|ing)?|pdf|a[0-7]|dl)\b/i.test(brief) || (pg && pg.dpi)), size: pg && pg.wmm ? `${pg.wmm} × ${pg.hmm} mm` : (r.size || []).join(" × ") + " px", texts }), ctx.project); } catch (e) { /* the design is made - its theme is a nicety */ }
      const nL = (r.layers || []).reduce((n, x) => n + (Array.isArray(x.layers) ? x.layers.length : 1), 0);   // 3.350.0: several pages = [{page, layers}]
      done(ctx, (r.did || "designed") + ((r.pages || []).length > 1 ? " (" + r.pages.join(" + ") + ")" : "") + " - " + nL + " layers" + ((r.generating || []).length ? ", " + r.generating.length + " AI picture(s) generating" : ""));
      if (r.bgi) done(ctx, "💾 kept to work on later: " + r.bgi + " (Gallery ▸ Documents, or the image editor's File ▸ Open Project)");   // 3.458.0
      return { did: r.did, size: r.size, pages: r.pages, layers: r.layers, generating: r.generating, placed: r.placed, state: r.state, layout: own ? "bitGen's own layout - " + own : "the designer's", theme: themeSaid || undefined, crafts: crafts.length ? crafts : undefined, notes: (r.notes || []).length ? r.notes : undefined, bgi: r.bgi };
    } },
  // 3.529.0 ✏ (Tim: "can we make him edit his last job?"): a piece that is there, changed - lib/designEdit.js reads what is asked, layer by layer
  editor_edit: { risk: "app", about: "CHANGE A PIECE THAT WAS ALREADY DESIGNED (the last one, or the one named): its words, sizes, colours, places, something added or taken out, a new AI picture or background, the advanced tools (text on an arc, a picture in the letters or in a shape, gold / neon letters, a shadow, a blend mode, puzzle pieces, lighting, perspective) - it is opened, only what is asked changes, everything else stays, and it is kept again. changes = everything to change, in the user's exact words. \"put it back\" takes the last change back. Use this (never editor_design) for any change to a piece that is there", args: { changes: "every change, in the user's words", piece: "which piece: its title, or its kind (none = the last one)" },
    async run(a, ctx) {
      const DP = require("./designPieces"), DE = require("./designEdit"), core = ctx.core || require("./core"), changes = String(a.changes || a.text || a.what || a.brief || "").trim();
      // 3.539.0 (Tim: "work on the open document unless i ask for a new design"): doc = the document that is open. One of his own pieces is kept as before; Tim's own
      // document is changed in front of him and never saved for him - Ctrl+Z or "put it back" takes it back
      const own = !!a.doc && !a.bgi && !a.id, at = a.doc ? { doc: a.doc } : {};
      const L = DP.list(core, ctx.project, 40), piece = own ? { bgi: "", title: String(a.title || "the open document") } : a.id ? L.find((p) => p.id === a.id) : a.bgi ? L.find((p) => p.bgi === a.bgi) || { bgi: a.bgi, title: a.bgi.replace(/\.bgi$/i, "") } : DP.pick(L, String(a.piece || "") + " " + (a.piece ? "" : changes));
      if (!piece) throw new Error(a.id || a.piece ? "that piece is no longer in the project" : "there is no piece made before in this project to change");
      const back = /^\W*(?:please |can you |just )*(?:undo|revert|put (?:it|that) back|(?:go|change it) back)\b/i.test(changes) && !/["“]|\bto (?!how|the way|what)\w/i.test(changes);
      if (back && own) { const v = parse(await page(ctx, { do: "editor_piece", doc: a.doc, undo: true, keep: false })); done(ctx, `"${piece.title}" is back as it was before my last change`); return { did: "put back", size: [v.w, v.h], pages: v.pages, title: piece.title, doc: a.doc, layers: v.layers }; }
      if (back) {
        DP.restore(piece.bgi); const v = parse(await page(ctx, { do: "editor_piece", bgi: piece.bgi, fresh: true }));
        note(core, piece, v, ctx); done(ctx, `"${piece.title}" is back as it was before the last change`); return { did: "put back", size: [v.w, v.h], pages: v.pages, bgi: piece.bgi, title: piece.title, print: piece.print, layers: v.layers };
      }
      const view = parse(await page(ctx, Object.assign({ do: "editor_piece", bgi: piece.bgi }, at, own ? { keep: false } : {})));
      if (!changes) { done(ctx, `opened "${view.title}"`); return { did: "opened", size: [view.w, view.h], pages: view.pages, bgi: piece.bgi, title: view.title, print: piece.print, layers: view.layers, doc: a.doc }; }
      let pics = []; try { const RD = require("./refDocker"); pics = require("./designTheme").picturesOf({ pictures: RD.designPictures(await RD.looks(core, RD.list(core, ctx.project), { budgetMs: 8000 })) }); } catch (e) { pics = []; }
      const P = a.ops ? { ops: DE.clean(jsonArg(a.ops), view, { pictures: pics, changes }), how: "words" } : await DE.plan(core, { changes, view, llm_file: ctx.llm_file, complete: ctx.complete, pictures: pics, idea: a.idea, open: own });
      if (P.error || !P.ops.length) throw new Error(P.error || "nothing on it would change");
      for (const o of P.ops) if (o.src) { const hit = pics.find((p) => p.id === o.src || p.src === o.src); if (hit) o.src = hit.src; else delete o.src; }                  // 3.535.0
      for (const o of P.ops) if (o.add && o.add.src) { const hit = pics.find((p) => p.id === o.add.src); if (hit) o.add.src = hit.src; else if (!/^\/(?:api\/design\/source\?|projrefs\/images\/)/.test(String(o.add.src))) delete o.add.src; }
      if (!a.inner && !own) try { DP.backup(piece.bgi); } catch (e) { /* no earlier version to go back to */ }
      const r = parse(await page(ctx, Object.assign({ do: "editor_piece_edit", ops: P.ops }, own ? { keep: false } : {})));
      if (!(r.did || []).length) throw new Error("nothing on it changed" + ((r.notes || []).length ? " - " + r.notes.join("; ") : ""));
      if (!own) note(core, piece, r.after, ctx);
      done(ctx, `✏ "${piece.title}": ` + r.did.concat(r.notes || []).join(" · ") + ((r.generating || []).length ? ` · ${r.generating.length} AI picture(s) generating` : ""));
      const lost = (r.placed || []).filter((n) => /did not load/.test(n)); if (lost.length) { r.notes = (r.notes || []).concat(lost); done(ctx, "⚠ " + lost.join(", ") + " - is the file still there and a real picture?"); }   // 3.535.0: it said only "added"
      if ((P.left || []).length) done(ctx, "⚠ not done (his model did not read it): " + P.left.join("; "));
      return { did: r.did, notes: r.notes, left: P.left, generating: r.generating, placed: r.placed, size: [r.after.w, r.after.h], pages: r.after.pages, bgi: r.bgi || piece.bgi, title: piece.title, print: piece.print, layers: r.after.layers, doc: a.doc };
    } },
  // 3.434.0 (Tim: "kevins first job" - a poster for printing, end to end): 🔍 PROOF before it goes to print, 📄 the PRINT PDF after
  editor_proof: { risk: "app", about: "PROOF the designed piece in the image editor before printing, like a designer: every word Tim gave is on it (words: the exact words / names / dates / prices he gave), text inside the safe zone (5 mm from the trim), type big enough printed (9 pt+), text readable against what is behind it, every AI picture in, and the print preflight. It FIXES what it can itself (moves text in, makes small type bigger, adds an outline + shadow to hard-to-read text) and lists the rest. Run it after editor_design (wait until the AI pictures are in), then fix what is left and proof again.",
    args: { words: "the words Tim gave that must be on it (a list)", safe_mm: "5", min_pt: "9" },
    async run(a, ctx) {
      const words = Array.isArray(a.words) ? a.words : /^\s*\[/.test(String(a.words || "")) ? (() => { try { return JSON.parse(a.words); } catch (e) { return String(a.words).replace(/^\s*\[|\]\s*$/g, "").split(/\s*[;|\n]\s*|"\s*,\s*"/).map((t) => t.replace(/^\s*"|"\s*$/g, "")).filter(Boolean); } })() : String(a.words || "").split(/\s*[;|\n]\s*/).filter(Boolean);
      const r = parse(await page(ctx, { do: "editor_proof", opts: { words: words.map(String).slice(0, 40), safeMm: +a.safe_mm || 5, minPt: +a.min_pt || 9, bleedMm: 3, fix: a.fix !== false } }));
      const open = (r.issues || []).filter((x) => !x.fixed);
      done(ctx, "proofed - " + (r.fixed ? r.fixed + " fixed, " : "") + (open.length ? open.length + " still to fix: " + open.map((x) => (x.layer ? x.layer + " - " : "") + x.what).join("; ").slice(0, 400) : "ready for print"));   // 3.528.0: WHAT is left - his own look and the card only got a number
      return { ok: r.ok, still: open.map((x) => (x.layer ? x.layer + ": " : "") + x.what), fixed: (r.issues || []).filter((x) => x.fixed).map((x) => (x.layer ? x.layer + ": " : "") + x.what), missing: ((r.issues || []).find((x) => x.missing) || {}).missing || [], checks: r.checks, notes: r.notes, page: r.page, texts: r.texts };
    } },
  editor_print_pdf: { risk: "app", about: "make the PRINT PDF of the piece in the image editor: its paper size, 3 mm bleed, crop marks, CMYK, fonts embedded - saved in the project's dtp folder for Tim to check. It does NOT print or send anything. Only after editor_proof says it is ready.",
    args: { name: "the file name (optional)", bleed_mm: "3" },
    async run(a, ctx) {
      const r = parse(await page(ctx, { do: "editor_print_pdf", opts: { name: a.name ? String(a.name).slice(0, 80) : undefined, bleedMm: +a.bleed_mm || 3 } }));
      done(ctx, `📄 the print PDF: ${r.file} (${r.page ? r.page.wmm + " × " + r.page.hmm + " mm" : ""}, ${r.bleedMm} mm bleed, crop marks, CMYK)${(r.missing || []).length ? " - WITHOUT the AI picture for " + r.missing.join(", ") + " (it was not made)" : ""} - ${r.url}`);
      return r;
    } },
  editor_state: { risk: "app", about: "the 🖼 image editor now: the open picture (size, name), every layer (name, type, visible, opacity, blend), the picked layer, the selection, the last undo step", args: {},
    async run(a, ctx) { return parse(await page(ctx, { do: "editor_state" })); } },
  editor_find: { risk: "app", about: "find the image editor's menu commands and filters by words (e.g. 'flip', 'blur', 'new layer', 'text') - each with its id, menu path, whether it opens a dialog, and a filter's settings", args: { what: "words to look for" },
    async run(a, ctx) { return parse(await page(ctx, { do: "editor_find", what: String(a.what || a.query || a.text || "") })); } },
  editor_new: { risk: "app", about: "a new picture in the image editor (width, height in px; background white | black | none | a colour like #223344)", args: { width: "a number", height: "a number", background: "white | black | none | #rrggbb", title: "the picture's name" },
    async run(a, ctx) { const r = parse(await page(ctx, { do: "editor_new", width: +a.width || 1920, height: +a.height || 1080, background: String(a.background || "white"), name: String(a.title || "") })); done(ctx, "new picture " + (r.state && r.state.picture ? r.state.picture.w + "×" + r.state.picture.h : "")); return r; } },
  editor_run: { risk: "app", about: "run one image editor menu command by its id (from editor_find); one that opens a dialog is refused - use editor_filter / editor_layer / editor_assist for those. Printing / sending to a machine asks the user first", args: { id: "the command id" },
    async run(a, ctx) {
      const id = String(a.id || a.command || a.value || "").trim();
      if (!id) throw new Error("editor_run needs id - find it with editor_find");
      if (isHardware(id)) {
        const ok = ctx.ask ? await ctx.ask({ kind: "hardware", what: id, detail: "The LLM wants to run the image editor's command \"" + id + "\" - it prints or sends a job to a machine." }) : { ok: false, why: "nobody to ask" };
        if (!ok || !ok.ok) throw new Error("not sent - " + ((ok && ok.why) || "the user said no") + " (hardware only runs when the user approves)");
      }
      const r = parse(await page(ctx, { do: "editor_run", id, hardwareOk: isHardware(id) }));
      done(ctx, r.label || id); return r;
    } },
  editor_filter: { risk: "app", about: "apply a filter / adjustment to the picked layer with its settings, e.g. id 'gaussian', params {\"radius\": 4} (ids and settings from editor_find)", args: { id: "the filter id", params: "JSON of its settings (optional)" },
    async run(a, ctx) { const r = parse(await page(ctx, { do: "editor_filter", id: String(a.id || a.value || ""), params: jsonArg(a.params) })); done(ctx, (r.name || a.id) + " applied"); return r; } },
  editor_layer: { risk: "app", about: "work on layers: action new | text | select | rename | show | hide | opacity | blend | duplicate | delete | fill; which = a layer's name or index (none = the picked one); value = the new name / % / blend mode / #colour; for text: text, x, y, size, color, font", args: { action: "new | text | select | rename | show | hide | opacity | blend | duplicate | delete | fill", which: "a layer name or index", value: "text", text: "text", x: "a number", y: "a number", size: "a number", color: "#rrggbb", font: "text" },
    async run(a, ctx) {
      const pick = (k) => (a[k] == null ? undefined : a[k]);
      const r = parse(await page(ctx, { do: "editor_layer", action: String(a.action || a.mode || ""), which: pick("which"), value: pick("value"), text: pick("text"), x: pick("x"), y: pick("y"), size: pick("size"), color: pick("color"), font: pick("font") }));
      done(ctx, (r.did || a.action) + ""); return r;
    } },
  editor_select: { risk: "app", about: "the selection: what all | none | invert | rect (with x, y, w, h in px) | subject | sky | words (with words = what to select, by the AI)", args: { what: "all | none | invert | rect | subject | sky | words", x: "a number", y: "a number", w: "a number", h: "a number", words: "text" },
    async run(a, ctx) { const r = parse(await page(ctx, { do: "editor_select", what: String(a.what || a.mode || ""), x: +a.x || 0, y: +a.y || 0, w: +a.w || 0, h: +a.h || 0, words: String(a.words || a.text || "") })); done(ctx, "selection: " + (a.what || "")); return r; } },
  editor_assist: { risk: "app", about: "hand a picture edit in plain words to the image editor's own ✨ Assistant (a specialist: it picks filters, adjustments, selections and AI edits itself), e.g. 'make it warmer and brighter', 'blur the background'. It EDITS the picture that is open - it does not make a new picture or an AI background (editor_design makes those, and they arrive by themselves)", args: { text: "what to do, in words" },
    // 3.454.2: on the agent's own model (ctx.llm_file) - the ✨ Assistant used the prompt docker's, so Kevin's job swapped models and timed out
    async run(a, ctx) { const r = parse(await page(ctx, { do: "editor_assist", text: String(a.text || a.query || a.what || ""), llm_file: ctx.llm_file || "" })); done(ctx, "✨ " + String(a.text || "").slice(0, 60)); return r; } },
};
/** the tool's answer for the model (short; the state after it is the check) */
function resultText(name, out) {
  return `TOOL RESULT ${name}:\n` + JSON.stringify(out).slice(0, 5000);
}
module.exports = { TOOLS, isHardware, jsonArg, resultText };
