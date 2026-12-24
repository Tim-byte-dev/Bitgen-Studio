#!/usr/bin/env node
/* bitGen Studio 3.528.0 - 🎨 KEVIN'S AUDIT (Tim, 24 Dec: "please audit kevin"). His talk (what starts a design and what does not, honest limits, a brief over
 * several lines), the photos line, the pieces and paper sizes, his goal's steps (box, words, notes, stop, the PDF made again), the website tools and
 * the tool calls as the prompt shows them. A stand-in LLM; no server, no browser. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), ROOT = path.join(__dirname, "..");
const K = require("../lib/designerKevin"), PP = require("../lib/photoPrep"), DB = require("../lib/designBrief"), DT = require("../lib/designTheme"), G = require("../lib/goalAgent"), LA = require("../lib/llmAgent"), LS = require("../lib/localSites"), ST = require("../lib/siteAgentTools").TOOLS,
  ET = require("../lib/editorAgentTools").TOOLS, SR = require("../lib/selfReview"), PD = require("../ext/imageeditdock/pcdesign.js"), PF = require("../ext/imageeditdock/pcproof.js"), Ch = require("../lib/characters"), M = require("../lib/characterMind");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...f) => fs.readFileSync(path.join(ROOT, ...f), "utf8");
const made = [{ role: "user", content: "make me an A3 poster for the open day" }, { role: "assistant", content: "On it - it's being made now." }];
const offer = [{ role: "user", content: "I want a poster for the open day, title OPEN DAY" }, { role: "assistant", content: "Nice. Shall I go bold with orange and get it going?" }];
(async () => {
  /* ---- the talk */
  const starts = (t, u) => K.wantsMade(t, u) && K.strongGo(t, u);
  const no = ["ok thanks mate", "yes it looks great, thank you", "sure, talk tomorrow", "yeah I like it", "no, don't make it yet", "don't print it", "did you make it?", "is the poster done?", "ok so how much would printing cost", "again, thanks for the help", "he had a heart attack again", "nice poster!", "I love the poster", "ok but change nothing yet", "wait, stop", "I need a coffee"].filter((t) => starts(t, made));
  check("what starts a design by itself: not 'ok thanks mate', 'don't print it', 'did you make it?', 'nice poster!', 'he had a heart attack again' …", !no.length, no);
  const talk = ["I need to cover the cost of the paper", "the story behind the brand is great", "the box is on the table", "sign me up", "good menu tonight", "the label fell off", "yes, my mum was a printer too"].filter((t) => K.wantsMade(t, []));
  check("…nor ordinary words that are also pieces (cover, story, box, sign, menu, label)", !talk.length, talk);
  const go = ["do it again", "can you do it again?", "PDF. again, be creative", "another one", "make it more creative", "generate it as a pdf", "A3 poster pls"].filter((t) => !starts(t, made));
  check("…and a real go still is one: do it again, another one, generate it as a pdf, A3 poster pls", !go.length, go);
  check("a bare 'yes' / 'ok do it' is a go when he offered to start - not after 'it's being made'", starts("yes please", offer) && starts("ok", offer) && starts("sure, go ahead", offer) && !starts("ok", made) && !starts("yes", made));
  const ask = ["why don't you make me a poster", "make me two posters", "make me a logo for Tiger Art", "design a letterhead for Tiger Art", "make a sticker that says TIGER ART", "could you do the business cards now please"].filter((t) => !K.wantsMade(t, []));
  check("asked for: 'why don't you make me a poster', posters (more than one), a logo, a letterhead, a sticker", !ask.length, ask);
  const honest = ["I can't make it any bigger without the picture going soft, but I can make the type heavier.", "Printers can't print that neon pink, it'll come out duller - want a warm red instead?", "You can't put a full picture behind small text, it won't be readable.", "I don't have any strong feelings either way about that.", "I don't have a way of knowing your printer's spec - ask them.", "I can't see the photo you mean - is it in the reference docker?"].filter((t) => K.dodges(t));
  check("an honest limit is his answer, not a dodge (it was thrown away and a design started)", !honest.length, honest);
  const dodge = ["I can't generate a PDF.", "Sorry mate, I can't browse websites or see pictures.", "I don't have a file-export tool that outputs .pdf", "Unfortunately I'm not able to create images.", "then Save as PDF", "I'm just not able to print to a file, so here's the spec"].filter((t) => !K.dodges(t));
  check("…'I can't generate a PDF' still is one", !dodge.length, dodge);
  check("about a website, 'open it in your browser' is honest; about a poster it is a dodge", !K.dodges("The html page is done - open it in your browser", { site: true }) && K.dodges("The html page is done - open it in your browser") && K.siteTalk("change the phone on my website", []) && !K.siteTalk("make a poster", []));
  const p1 = K.parseDesign('Right, on it.\nDESIGN: A3 poster for print.\n- Title: "OPEN DAY"\n- Date: "Sat 20 Dec 10am"\n- Colours: orange and black\n'), p2 = K.parseDesign('On it!\n**DESIGN:**\nA3 poster, title "OPEN DAY", for print'), p3 = K.parseDesign("Design: it's all about hierarchy, mate."), p4 = K.parseDesign("DESIGN: a card for Tim\nSHOT: none\nCheers");
  check("DESIGN: a brief over several lines is all taken (the title, the date and the colours stayed in the chat), and one on the next line", p1.design && /OPEN DAY[\s\S]*10am[\s\S]*orange and black/.test(p1.design.brief) && p1.text === "Right, on it." && p2.design && /OPEN DAY/.test(p2.design.brief) && p2.text === "On it!", [p1, p2]);
  check("…'Design: it's all about hierarchy' in his talk is no order; another line's label ends the brief", !p3.design && /hierarchy/.test(p3.text) && p4.design.brief === "a card for Tim" && /Cheers/.test(p4.text), [p3, p4]);
  const bf = await K.briefFrom(async () => ({ ok: true, text: 'Here is the design brief:\nA3 poster for print\n- title "OPEN DAY"' }), { text: "do it", turns: [], llm: "x" });
  check("the net's brief: 'Here is the design brief:' is no brief", bf === 'A3 poster for print; title "OPEN DAY"', bf);
  /* the whole answer (lib/characterMind.js talk) */
  const nm = "Zed Kevin528"; try { Ch.remove(nm); } catch (e) { /* none */ }
  Ch.writeProfile(Object.assign(Ch.blank(nm), { name: nm, specialty: "graphic designer - posters and logos", llm_file: "m528.gguf" }));
  const say = (text, turns, reply) => M.talk({ BASE: ROOT, llmPaths: () => ({ dir: os.tmpdir() }) }, { name: nm, text, turns, now: new Date("2026-12-24T10:00:00"), complete: async (o) => ({ ok: true, text: /Write the design brief/.test(o.messages[0].content) ? 'A3 poster, title "OPEN DAY", for print' : reply }), mailInbox: () => [], mailLook: async () => null, phoneBlock: () => "", web: false, refDocker: false, toolGuide: () => "" });
  const t1 = await say("ok thanks mate", made, "No worries - it's coming along."), t2 = await say("can it go bigger?", made, "I can't make it any bigger without the picture going soft - heavier type would do more."), t3 = await say("make me a poster", [], "Love to - what's it for, and what words go on it?"), t4 = await say("generate it as a pdf", made, "I can't generate a PDF, use Smallpdf.");
  check("talk(): 'ok thanks mate' starts nothing; his honest 'can't go bigger' is what Tim reads", !t1.design && /No worries/.test(t1.reply) && !t2.design && /going soft/.test(t2.reply), [t1.design, t2.design, t2.reply]);
  check("talk(): a first 'make me a poster' he answers with 'what words go on it?' waits for the words; a dodge is still caught", !t3.design && /what words/.test(t3.reply) && t4.design && /OPEN DAY/.test(t4.design.brief) && !/Smallpdf/.test(t4.reply), [t3, t4 && t4.reply]);
  check("the designer is found by his 🎓 Specialty too, not only by the ☑", K.isDesigner(Ch.readProfile(nm)) && (() => { const f = K.find(); return !!f; })(), K.find());
  try { Ch.remove(nm); } catch (e) { /* gone */ }
  /* ---- the photos line */
  const ph = PP.parse("PHOTOS: background white, watermark none, thumbnail 300x300, product 1500x1500, format jpg").photos;
  check("PHOTOS with commas: white, no watermark, both sizes, jpg (it was all one part: a see-through background at the default sizes)", ph.background === "#ffffff" && ph.watermark === "" && ph.thumb[0] === 300 && ph.product[0] === 1500 && ph.format === "jpg", ph);
  const w1 = PP.parse('PHOTOS: background light blue; watermark "Tim\'s Art; est. 2020"').photos, w2 = PP.parse("PHOTOS: background pink; watermark Tiger Art, center").photos;
  check("…a colour by name is that colour (light blue and pink were white); the watermark's words whole, with their ' and ;", /^#d6e8f7$/.test(w1.background) && w1.watermark === "Tim's Art; est. 2020" && w2.background === "#f6c9d8" && w2.watermark === "Tiger Art" && w2.wmWhere === "center" && PP.colourOf("standard") === "#ffffff" && PP.colourOf("transparent png") === "transparent", [w1, w2]);
  const PW = {}; new Function("window", rd("static", "photoprep.js")).call(PW, PW); const un = PW.H3PhotoPrep.uniqueNames(["IMG_1.jpg", "img 1.png", "กาแฟ.jpg", "ชา.jpg"]);
  check("two photos of one name keep their own files (the second was written over the first)", new Set(un).size === 4 && un[0] === "img-1" && un[1] === "img-1-2", un);
  /* ---- the pieces and their paper */
  const kinds = { "a flyer to match the last poster": "flyer", "a poster for my business cards sale": "poster", "letterhead for Tiger Art": "letterhead", "logo for Tiger Art": "logo", "poster with my logo top left": "poster", "a birthday card for Lili": "greeting card", "story for instagram": "story", "the same as the last poster but for the Christmas sale": "poster", "business card, same as the last poster": "business card" };
  const wrong = Object.keys(kinds).filter((b) => DB.kindOf(b) !== kinds[b]).map((b) => [b, DB.kindOf(b)]);
  check("kindOf: the piece being MADE - 'a flyer to match the last poster' is a flyer; logos, letterheads, postcards and greeting cards are their own", !wrong.length, wrong);
  const mm = (b) => { const k = DB.kindOf(b) || "poster", n = PD.normSpec(DB.sized({ kind: k, layers: [{ type: "text", text: "x" }] }, b, k)); return n.dpi ? Math.round((n.w / n.dpi) * 25.4) + "x" + Math.round((n.h / n.dpi) * 25.4) : n.w + "x" + n.h + "px"; };
  const sizes = { "A4 poster for the fair": "210x297", "A5 flyer landscape, for print": "210x148", "A2 poster": "420x594", "business card for Tim": "90x55", "business card 85 x 55 mm": "85x55", "banner 2 m x 1 m": "2000x1000", "poster 24 x 36 inches": "610x914", "social post 1080x1350": "1080x1350px", "poster for the open day": "297x420", "poster with a landscape photo of Uluru": "297x420", "invitation for Saturday": "105x148", "certificate for Lili": "297x210", "letterhead for Tiger Art": "210x297" };
  const bad = Object.keys(sizes).filter((b) => mm(b) !== sizes[b]).map((b) => [b, mm(b)]);
  check("the paper size in the brief is the page (every poster came out A3 portrait), in real millimetres", !bad.length, bad);
  check("…the designer is told the page he lays out; the piece's words are the quoted ones, not a quoted instruction", /The page is 210 × 148 mm \(landscape/.test(DB.messages("A5 flyer, landscape", "flyer")[0].content) && DB.wordsOf('a card, "the same as the last poster", title "TIM", "with the pictures from tigerart.com.au"').join() === "TIM" && DB.partsOf('card "same as the last poster" "TIM PAUL"', "business card").title === "TIM PAUL");
  const lg = DB.templateSpec("logo for Tiger Art", "logo"), lh = DB.templateSpec('letterhead for "Tiger Art", hello@tigerart.com.au', "letterhead");
  check("bitGen's own logo / letterhead: no poster picture behind it", !lg.background.prompt && lg.layers.some((l) => l.name === "Mark") && !lh.background.prompt && lh.background.color === "#ffffff" && lh.layers.some((l) => /hello@tigerart/.test(l.text || "")), [lg.background, lh.layers.map((l) => l.text)]);
  const em = DB.partsOf('business card for "Tim Paul", tim@tigerart.com.au, tigerart.com.au', "business card"), rt = DT.applyTo(DB.templateSpec('poster "HI"', "poster", { layout: "bold" }), DT.withRefs(null, [{ src: "/projrefs/images/logo.png", desc: "logo", refDocker: true }]));
  check("an email of the same domain as the website stays on the card; a reference docker picture (your logo) is never spread over the whole page", em.lines.includes("tim@tigerart.com.au") && em.web[0] === "tigerart.com.au" && !rt.background.src && !!rt.background.prompt, [em, rt.background]);
  check("'same as the last letterhead' names an earlier piece too", (DT.wanted("a card, the same as the last letterhead") || {}).last === true);
  /* ---- the proof's words */
  check("the proof's words: Thai and accents are read (they were ignored), '8 pm' = '8pm', an en dash = a hyphen", PF.wordsMissing(["วันเปิดบ้าน"], ["OPEN DAY"]).length === 1 && !PF.wordsMissing(["วันเปิดบ้าน", "Café Noir"], ["วันเปิดบ้าน", "CAFÉ NOIR"]).length && !PF.wordsMissing(["8 pm", "10am - 4pm"], ["8pm · 10am – 4pm"]).length && PF.wordsMissing(["$20"], ["$25"]).length === 1);
  /* ---- the goal */
  const T = G.toolsFor({}), plan = (g) => G.fallbackPlan(g, T).map((s) => s.direct.tool).join(">");
  check("his own steps: a box has them (its plan was the model's alone), 'a box for my business cards' is a box, a poster that names a website is a poster", plan("A box for my business cards, brand Tiger Art") === "editor_box" && plan("a poster for our packaging company, A3 for print") === "editor_design>editor_proof>editor_print_pdf" && plan('A3 poster for print, title "OPEN DAY", website tigerart.com.au') === "editor_design>editor_proof>editor_print_pdf" && plan("logo for Tiger Art") === "editor_design");
  check("…a website's own change is not a design", plan("add a banner to the website tigerart") === "" && G.siteJob("update the phone number on my website") && G.siteJob("make a website for Lili's bakery") && !G.siteJob("a poster with the website address on it"));
  const seen = [], fakeTools = {}; const orig = {}; for (const k of ["editor_design", "editor_proof", "editor_print_pdf"]) { orig[k] = ET[k].run; }
  let proofs = 0;
  ET.editor_design.run = async (a, ctx) => { seen.push(["design", a.brief]); (ctx.appDone = ctx.appDone || []).push("designed"); return { size: [1754, 2480], pages: ["Front"], generating: [{ layer: "Background" }] }; };
  ET.editor_proof.run = async (a, ctx) => { proofs++; seen.push(["proof"]); (ctx.appDone = ctx.appDone || []).push("proofed"); return { still: proofs === 1 ? ['not on the piece: "$20"'] : [], missing: proofs === 1 ? ["$20"] : [], checks: ["x"], texts: [{ name: "Title", text: "JAZZ NIGHT", pt: 90 }], page: { wmm: 297, hmm: 420 } }; };
  ET.editor_print_pdf.run = async (a, ctx) => { seen.push(["pdf"]); (ctx.appDone = ctx.appDone || []).push("pdf"); return { file: "p.pdf", page: { wmm: 297, hmm: 420 } }; };
  void fakeTools;
  const core = { getProject: () => "default", projDir: () => os.tmpdir() }, looks = [];
  const newRun = (goal, notes) => ({ id: "k" + Math.random(), goal, who: "Kevin", char: "", self: [], selfOk: null, status: "", plan: [], notes: notes || [], council: [], current: -1, started: Date.now(), at: 0, ended: 0, summary: "", dir: "", stopReq: false });
  const complete = async (o) => { looks.push(o.messages[o.messages.length - 1].content); return { ok: true, text: looks.length === 1 ? "FIX:\n- the date is too small" : "GOOD: ready" }; };
  const turns = []; let r = newRun('A3 poster for print, title "JAZZ NIGHT", "$20"', ["make it orange"]);
  await G.run(core, r, { char: "x528", who: "Kevin", complete, turn: async (o) => { turns.push(o.messages[1].content); return { ok: true, text: "DONE: added" }; } });
  const order = seen.map((x) => x[0]).join(">");
  check("a note sent before the design is made is in its brief (✎ Note did nothing on his steps)", /make it orange/.test(seen[0][1]), seen[0]);
  check("words the proof misses are added and proofed again BEFORE the print PDF", /Add the missing words[\s\S]*"\$20"/.test(turns[0]) && order.startsWith("design>proof>proof>pdf"), [order, turns[0]]);
  check("his own fix after the print PDF: proofed and the PDF made AGAIN (Tim got the one from before the fix)", order === "design>proof>proof>pdf>proof>pdf" && r.status === "done" && r.selfOk === true, [order, r.status, r.summary]);
  check("he looks over what is really there: the page, every text with its printed size, the proof, the PDF", /297 × 420 mm/.test(looks[0]) && /"JAZZ NIGHT" \(90 pt printed\)/.test(looks[0]) && /print PDF is made: p\.pdf/.test(looks[0]) && /never invent a problem/.test(SR.messages("x", [], {}, {})[0].content), looks[0]);
  r = newRun("A3 poster for print"); ET.editor_design.run = async () => { r.stopReq = true; throw new Error("the goal was stopped"); };
  await G.run(core, r, { char: "x528", who: "Kevin", complete, turn: async () => ({ ok: true, text: "DONE" }) });
  check("⏹ in the middle of a step = stopped (it said 'Not finished - Stopped at step 1: the goal was stopped')", r.status === "stopped", [r.status, r.summary]);
  r = newRun("change the phone number on my website"); let big = 0;
  await G.run(core, r, { char: "x528", who: "Kevin", self: false, complete: async () => ({ ok: true, text: "Sure!" }), turn: async (o) => { big = o.max_tokens; return { ok: true, text: "DONE: changed" }; } });
  check("a website job whose plan his model cannot write is done as one step, with room to write a page", r.status === "done" && r.plan.length === 1 && big >= 6000, [r.status, r.plan.length, big]);
  for (const k of Object.keys(orig)) ET[k].run = orig[k];
  /* ---- the tool calls, the website tools */
  const all = Object.assign({}, LA.TOOLS, G.toolsFor({ files: true, ue: true, web: true })), lost = [];
  for (const l of LA.systemNote(all, {}).split("\n")) { const m = /^<tool>(\{.*?\})<\/tool>/.exec(l); if (!m) continue; const c = LA.parseCall(m[0]); if (!c || !all[c.name]) { lost.push(l.slice(0, 60)); continue; } const miss = Object.keys(all[c.name].args).filter((k) => !(k in c.args)); if (miss.length) lost.push(c.name + ": " + miss.join(",")); }
  check("every tool called exactly the way the prompt shows it gets every argument (site_read / site_write got no site, editor_design no brief)", !lost.length, lost);
  const site = "zz528 site", dir = LS.siteDir(site); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* none */ }
  LS.create(site); const body = Array.from({ length: 400 }, (x, i) => `    <p>Line ${i + 1} of the long page, with some words in it</p>`).join("\n");
  const html = `<!DOCTYPE html>\n<html lang="en">\n<head><meta name="viewport" content="x"><title>T</title></head>\n<body>\n<h1>T</h1>\n<img src="my%20photo.png" alt="x">\n${body}\n<footer>Phone 0400 111 222</footer>\n</body>\n</html>\n`;
  fs.writeFileSync(path.join(dir, "index.html"), html); fs.writeFileSync(path.join(dir, "my photo.png"), "x");
  const ctx = {}, a1 = await ST.site_read.run({ site, file: "index.html" }, ctx), txt = LA.resultText("site_read", a1); let last = a1; while (last.more) last = await ST.site_read.run({ site, file: "index.html", from_line: last.to + 1 }, ctx);
  check("site_read: a long page in parts, each as it is, saying there is more (he got 6000 characters of JSON and no word of the rest)", a1.more && /THERE IS MORE: site_read with "from_line": \d+/.test(txt) && /<h1>T<\/h1>\n/.test(txt) && /0400 111 222/.test(last.text) && !last.more, [a1.to, a1.lines, txt.length]);
  let err = ""; try { await ST.site_write.run({ site, file: "index.html", text: a1.text }, {}); } catch (e) { err = e.message; }
  check("…writing only that first part over the page is refused (the rest of it was lost)", /the rest of the page would be lost/.test(err) && LS.read(site, "index.html").text === html, err);
  const e1 = await ST.site_edit.run({ site, file: "index.html", old: "Phone 0400 111 222", new: "Phone 0499 000 000" }, {}); let e2 = ""; try { await ST.site_edit.run({ site, file: "index.html", old: "<p>Line", new: "x" }, {}); } catch (e) { e2 = e.message; }
  check("site_edit changes that one place, everything else as it was; text found more than once asks for more of it; it can be undone", e1.replaced === 1 && LS.read(site, "index.html").text === html.replace("0400 111 222", "0499 000 000") && /400 times/.test(e2) && LS.undo(site) && LS.read(site, "index.html").text === html, [e1, e2]);
  check("site_check: a picture whose name has a space (my%20photo.png) is no broken link", LS.check(site).ok, LS.check(site).problems);
  fs.rmSync(dir, { recursive: true, force: true });
  /* ---- wiring */
  const IX = rd("static", "index.html");
  check("a design's AI picture rides the queue with its ticket: one picture, its box's shape, no reference pictures (index.html startImageJob)", /const dz = window\.H3GenNow && window\.H3GenNow\.design/.test(IX) && /if \(!dz && \(\(slots > 0/.test(IX) && /H3GenOnce = (?:Object\.assign\()?\{ design: p\.name/.test(rd("ext", "imageeditdock", "pcdesign.js")));
  check("how it went is kept under his words in the quick prompt (POST /api/designer/done)", /api\/designer\/done/.test(rd("static", "quickchat.js")) && /designed\(/.test(rd("routes", "characterTalk.js")));
  check("a window reloaded while his goal runs goes on with it (only the one that started it)", /sessionStorage\.setItem\(RUNKEY/.test(rd("ext", "promptdock", "ptgoal.js")));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); process.exit(1); });
