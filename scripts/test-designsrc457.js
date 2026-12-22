#!/usr/bin/env node
/* bitGen Studio 3.457.0: 🌐 the designer's pictures from a site + 🎨 his house style. Tim: "can we add images and video to the designer and ask
 * him to scrape the web from a site we choose, identify the images with the vision model if the assigned llm is not capable, and produce more
 * work based on their original theme, like if i said design a business card, keep the same as the last poster you designed?"
 * lib/designSources.js (gather: the site's pages, pictures, videos' frames, looked at, its palette; robots.txt; only the project's folder
 * served), lib/designTheme.js (the brief's words, a design's theme, the designer's house-style block, bitGen's own layout recoloured),
 * lib/editorAgentTools.js (design_gather, editor_design with a theme / a site), lib/goalAgent.js (the built-in plan), lib/designerKevin.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require("../lib/core"), DS = require("../lib/designSources"), DT = require("../lib/designTheme"), DB = require("../lib/designBrief");
const ET = require("../lib/editorAgentTools"), G = require("../lib/goalAgent"), K = require("../lib/designerKevin");
const PROJ = "zz-designsrc457";
(async () => {
  try {
    // ---- robots.txt
    const R = "User-agent: *\nDisallow: /private/\nAllow: /private/gallery\nDisallow: /*.php$\n\nUser-agent: BadBot\nDisallow: /";
    check("robots.txt: an ordinary page is allowed, /private/ is not, the longer Allow wins (/private/gallery), a * … $ rule works, no file = all allowed",
      DS.robotsAllows(R, "/gallery") && !DS.robotsAllows(R, "/private/x") && DS.robotsAllows(R, "/private/gallery/1") && !DS.robotsAllows(R, "/shop/item.php") && DS.robotsAllows(R, "/shop/item.php?x=1") && DS.robotsAllows("", "/anything"));
    check("…a group for everyone that says Disallow: / stops it", !DS.robotsAllows("User-agent: *\nDisallow: /", "/"));
    // ---- the palette from samples
    const px = [].concat(Array(40).fill([240, 150, 40]), Array(30).fill([15, 15, 20]), Array(20).fill([245, 240, 230]), Array(5).fill([241, 152, 41]));
    const pal = DS.palette(px, 5);
    check("the site's palette: its most common colours, each clearly different, most used first (orange, near-black, cream)", pal.length === 3 && /^#f[01]9/.test(pal[0]) && /^#0f0f/.test(pal[1]) && /^#f5f0e6$/.test(pal[2]), pal);
    // ---- more pages of the same site
    const more = DS.pagesWorthReading([{ text: "Gallery", url: "https://www.tigerart.com.au/gallery" }, { text: "Log in", url: "https://tigerart.com.au/login" }, { text: "Shop", url: "https://tigerart.com.au/shop/" },
      { text: "Gallery again", url: "https://tigerart.com.au/gallery/" }, { text: "Elsewhere", url: "https://other.example/gallery" }, { text: "a pdf", url: "https://tigerart.com.au/work.pdf" }, { text: "Contact", url: "https://tigerart.com.au/contact" }], "tigerart.com.au", 3);
    check("more pages of the SAME site worth reading: the gallery / shop first, never a log-in page, another site, a file or one seen already", more.length === 2 && /gallery$/.test(more[0]) && /shop\/$/.test(more[1]), more);
    // ---- what a brief asks for
    const W = (t) => JSON.stringify(DT.wanted(t));
    check("\"design a business card, keep the same as the last poster you designed\" = follow the last POSTER", W("design a business card, keep the same as the last poster you designed") === '{"last":true,"kind":"poster"}');
    check("…\"a flyer like the last one\" / \"in the same style\" / \"our house style\" = the last piece; \"make the last poster bigger\" / \"the last day of school\" = nothing",
      W("a flyer like the last one") === '{"last":true}' && W("a poster in the same style") === '{"last":true}' && W("a menu in our house style") === '{"last":true}' && W("make the last poster bigger") === "null" && W("a poster for the last day of school") === "null");
    check("a site the pictures come FROM: \"with the pictures from …\", \"scrape …\", \"the theme of …\" - but not a web address that just goes ON the piece",
      DT.siteOf("a banner using the images from https://www.tigerart.com.au/gallery") === "https://www.tigerart.com.au/gallery" && DT.siteOf("scrape tigerart.com.au and make a banner") === "https://tigerart.com.au"
      && DT.siteOf("a card with the theme of www.example.com.au") === "https://www.example.com.au" && DT.siteOf("make a poster, the url is www.tigerart.com.au") === "" && DT.siteOf("email me at tim@tigerart.com.au") === "");
    // ---- gather (the site, its pictures, videos, looked at)
    const pg = (n) => "https://www.tigerart.com.au" + n;
    const pages = {
      [pg("/")]: { url: pg("/"), title: "Tiger Art", text: "An Australian marketplace for independent artists. Original paintings, prints and sculpture.", links: [{ text: "Gallery", url: pg("/gallery") }, { text: "Login", url: pg("/login") }],
        media: [{ kind: "image", url: pg("/img/logo.png") }, { kind: "image", url: pg("/img/hero-tiger.jpg"), alt: "a tiger painting", full: true }, { kind: "image", url: "https://tracker.example/pixel.gif" }, { kind: "video", url: pg("/media/studio.mp4") }] },
      [pg("/gallery")]: { url: pg("/gallery"), title: "Gallery", text: "", links: [], media: [{ kind: "image", url: pg("/art/ocean.jpg"), full: true }, { kind: "image", url: pg("/art/tiny.jpg"), full: true }, { kind: "image", url: pg("/art/forest.jpg"), full: true }] } };
    const read = [], dls = [], seen = { describe: null };
    DS.HOOK.read = async (u) => { read.push(u); if (!pages[u]) throw new Error("no page"); return pages[u]; };
    DS.HOOK.robots = async () => "User-agent: *\nDisallow: /admin/";
    DS.HOOK.download = async (u, d, o) => {
      dls.push(u); const name = path.basename(new URL(u).pathname), f = path.join(d, name);
      fs.writeFileSync(f, Buffer.alloc(/tiny/.test(name) ? 900 : 20000, 7));
      return { file: f, name, kind: /\.mp4$/.test(name) ? "video" : "image", size: 1, url: u };
    };
    DS.HOOK.frame = async (v, out) => { fs.writeFileSync(out, Buffer.alloc(20000, 3)); return true; };
    DS.HOOK.describe = async (files) => { seen.describe = files; return files.map((f) => "A picture: " + path.basename(f.path) + " - orange, black and cream, painterly."); };
    DS.HOOK.pixels = async (f) => (/ocean/.test(f) ? Array(64).fill([20, 70, 160]) : Array(64).fill([240, 150, 40]));
    const g = await DS.gather(core, { site: "www.tigerart.com.au", project: PROJ });
    check("gather: the page AND its gallery page read (never the log-in page), its pictures downloaded - no logo, no tracker, no tiny graphic", g.ok && read.join("|") === pg("/") + "|" + pg("/gallery") && !dls.some((u) => /logo|pixel|tracker/.test(u)) && g.pictures.length === 4 && !g.pictures.some((p) => /tiny/.test(p.file)), { g, read, dls });
    check("…a VIDEO downloaded too, its frame is its picture (marked as a video's)", g.videos === 1 && g.pictures.some((p) => p.video === "studio.mp4" && / - frame\.jpg$/.test(p.file)), g.pictures);
    check("…every picture LOOKED AT by a model that sees (lib/captioner.js describe - the chat model's own eyes, else the vision model) with the designer's question",
      seen.describe && seen.describe.length === 4 && seen.describe.every((f) => f.prompt === DS.DESCRIBE && fs.existsSync(f.path)) && g.pictures.every((p) => /^A picture: /.test(p.desc)), seen.describe);
    check("…served by bitGen at /api/design/source (each with an id p1 …), the site's palette from the pictures themselves, kept as the site's theme",
      g.pictures.every((p, i) => p.id === "p" + (i + 1) && /^\/api\/design\/source\?f=sources%2Ftigerart\.com\.au%2F/.test(p.src)) && g.palette.length === 2 && DT.list(core, PROJ)[0].source === "site" && DT.list(core, PROJ)[0].host === "tigerart.com.au", { pal: g.palette, src: g.pictures[0].src });
    const g2 = await DS.gather(core, { site: "https://tigerart.com.au/", project: PROJ });
    check("…asked again the same day: the same pictures, nothing read again", g2.ok && g2.cached && g2.pictures.length === 4 && read.length === 2);
    DS.HOOK.robots = async () => "User-agent: *\nDisallow: /";
    const g3 = await DS.gather(core, { site: "https://www.tigerart.com.au/", project: PROJ, fresh: true });
    check("…a site whose robots.txt says no is not read", !g3.ok && /robots\.txt/.test(g3.error) && read.length === 2, g3);
    const g4 = await DS.gather(core, { site: "http://192.168.1.10/", project: PROJ });
    check("…nor an address on this computer or the home network", !g4.ok && /never read/.test(g4.error), g4);
    DS.HOOK.robots = async () => "";
    DS.HOOK.describe = async () => { throw new Error("no vision model is installed"); };
    const g5 = await DS.gather(core, { site: "https://www.tigerart.com.au/", project: PROJ, fresh: true });
    check("…no model to look at them: still gathered, each described by its own words (alt text / name), and said so", g5.ok && g5.pictures.some((p) => p.desc === "a tiger painting") && g5.notes.some((n) => /not looked at/.test(n)), g5.notes);
    // the files served - only inside the project's designs folder
    const rel = g5.pictures[0].file;
    check("/api/design/source serves a gathered picture, never a path outside the designs folder", !!DS.fileOf(core, rel, PROJ) && DS.fileOf(core, "../../config.json", PROJ) === "" && DS.fileOf(core, "themes.json", PROJ) === "" && DS.fileOf(core, path.resolve("/etc/passwd"), PROJ) === "");
    // ---- the real ffmpeg sample of a picture (a 4 × 4 red PPM)
    const ppm = path.join(os.tmpdir(), "ds457.ppm"); fs.writeFileSync(ppm, Buffer.concat([Buffer.from("P6\n4 4\n255\n"), Buffer.from(Array(16).fill([220, 30, 30]).flat())]));
    const hp = DS.HOOK.pixels; DS.HOOK.pixels = null; const real = await DS.pixelsOf(ppm); DS.HOOK.pixels = hp;
    if (!((process.env.PATH || "").split(path.delimiter).some((d) => ["ffmpeg", "ffmpeg.exe"].some((x) => fs.existsSync(path.join(d, x)))))) console.log("SKIP: no ffmpeg here - the palette sample"); else check("ffmpeg samples a picture into 8 × 8 colours (the palette's input)", real.length === 64 && real.every((p) => p[0] > 180 && p[1] < 80), real.slice(0, 2));
    // ---- editor_design: the site's pictures in, then "the same as the last poster"
    const sent = [], msgs = [];
    const ctx = { core, project: PROJ, llm_file: "", app: async (d) => { sent.push(d.action.spec); return { ok: true, result: JSON.stringify({ did: "designed " + d.action.spec.title, layers: [], generating: [], placed: [] }) }; } };
    DB.setComplete(async (o) => {
      msgs.push(o.messages);
      return { ok: true, text: JSON.stringify({ kind: "poster", title: "Tiger Art poster", palette: ["#0d0d10", "#f59e2c", "#f5f0e6"], background: { src: "p1", gradient: { stops: ["#0d0d10", "#1d1813"] } },
        layers: [{ type: "image", name: "Feature", src: "p2", x: 0.1, y: 0.1, w: 0.5, h: 0.4 }, { type: "image", name: "Bad", src: "https://evil.example/x.jpg", x: 0, y: 0, w: 0.1, h: 0.1 }, { type: "text", name: "Title", text: "TIGER ART", font: "Georgia", color: "#f59e2c", x: 0.1, y: 0.6, w: 0.8, size: 0.1 }] }) };
    });
    const r1 = await ET.TOOLS.editor_design.run({ brief: "an A3 poster \"TIGER ART\" with the pictures from www.tigerart.com.au" }, ctx);
    const m1 = msgs[0][1].content, s1 = sent[0];
    check("editor_design + a site: the designer is GIVEN the site's pictures by id with what each shows, and its palette", /THEME FROM THE WEBSITE tigerart\.com\.au/.test(m1) && /- p1: /.test(m1) && /\(a frame from a video\)/.test(m1) && /"src": "<id>"/.test(m1), m1.slice(-900));
    check("…its picture ids become bitGen's own picture addresses for the editor; an address on the internet is dropped",
      /^\/api\/design\/source\?f=/.test(s1.background.src) && /^\/api\/design\/source\?f=/.test(s1.layers[0].src) && s1.layers[1].src === undefined && /4 picture\(s\) from tigerart\.com\.au/.test(r1.theme || ""), { bg: s1.background, l: s1.layers.slice(0, 2), theme: r1.theme });
    const t1 = DT.list(core, PROJ)[0];
    check("…and the piece's THEME is kept: a poster, its palette, its fonts, its pictures", t1.source === "design" && t1.kind === "poster" && t1.palette[0] === "#0d0d10" && t1.fonts[0] === "Georgia" && t1.pictures.length >= 4, t1);
    msgs.length = 0; sent.length = 0;
    DB.setComplete(async (o) => { msgs.push(o.messages); return { ok: true, text: "Sorry, here is some prose instead of JSON." }; });
    const r2 = await ET.TOOLS.editor_design.run({ brief: "design a business card for Tim Paul, keep the same as the last poster you designed" }, ctx);
    const m2 = msgs[0][1].content, s2 = sent[0];
    check("\"a business card, the same as the last poster\": the designer gets the HOUSE STYLE - the poster's palette, fonts and pictures",
      /HOUSE STYLE - this piece belongs with "Tiger Art poster"/.test(m2) && /#0d0d10/.test(m2) && /the SAME fonts: Georgia/.test(m2) && /- p1: /.test(m2) && /house style of "Tiger Art poster"/.test(r2.theme || ""), m2.slice(-700));
    check("…a model that writes no layout still gets bitGen's own one IN THAT STYLE: a business card with its back, the poster's colours and font",
      s2.kind === "business card" && s2.back && s2.palette.includes("#f59e2c") && s2.layers.some((l) => l.type === "text" && l.font === "Georgia") && /bitGen's own layout/.test(r2.layout), { pal: s2.palette, fonts: s2.layers.map((l) => l.font), layout: r2.layout });
    const t2 = DT.list(core, PROJ)[0];
    check("…and the card is remembered too (a set: poster, card …), the site's pictures carried on", t2.kind === "business card" && t2.pictures.length >= 4, t2);
    // ---- the built-in plan, Kevin
    const plan = G.fallbackPlan("an A3 poster for print \"TIGER ART\", with the pictures from www.tigerart.com.au", G.toolsFor({})).map((s) => s.direct && s.direct.tool);
    check("a design job with a site to take pictures from: design_gather first, then design, proof, print PDF (not refused as a \"website\" job)", plan.join(",") === "design_gather,editor_design,editor_proof,editor_print_pdf", plan);
    check("…a web address that only goes ON the poster adds no gather step", G.fallbackPlan("a poster, the url is www.tigerart.com.au", G.toolsFor({})).map((s) => s.direct.tool).join(",") === "editor_design");
    check("Kevin knows: he designs from a site Tim names and remembers each piece; \"I can't browse websites\" is a dodge the safety net catches",
      /with the pictures from <the address>/.test(K.designBlock()) && /the same as the last poster/.test(K.designBlock()) && K.dodges("Sorry mate, I can't browse websites or see pictures.") && !K.dodges("Love that site, mate - the orange is great."));
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally {
    Object.keys(DS.HOOK).forEach((k) => { DS.HOOK[k] = null; }); DB.setComplete(null);
    try { fs.rmSync(core.projDir(PROJ), { recursive: true, force: true }); } catch (e) { /* gone */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
