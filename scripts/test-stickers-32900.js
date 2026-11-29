#!/usr/bin/env node
// bitGen Studio 3.29.0 - 😀 STICKERS, EMOJI AND GIF OVERLAYS (docs/EDITOR-GAP.md R1.6: a library + search, local files only).
//   lib/stickers.js: sniff (PNG / APNG / JPEG / GIF (animated by its frames) / WebP (ANIM) / SVG - scripts refused, a name that
//   lies refused), gifFrames, pngSize, tagsOf, animArgs; the folder (import, list, tags, delete -> .deleted); use(): a still into
//   the project's images, an animated GIF -> a transparent looping VP9 WebM of the length asked (alpha kept, it moves, it loops),
//   the same one twice = one file; still() for page-made PNGs. static/emojilist.js (Unicode emoji-test, no skin tones, up to
//   E15), static/stickerpack.js (our own SVGs, colour + word), ext/timelinedock/stickers.js pure (scaleFor, trimBox, searchAll).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const S = require(path.join(ROOT, "lib", "stickers.js"));
const E = require(path.join(ROOT, "static", "emojilist.js"));
const PK = require(path.join(ROOT, "static", "stickerpack.js"));
const TS = require(path.join(ROOT, "ext", "timelinedock", "stickers.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 500))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "stk329_"));
const ff = (a) => execFileSync("ffmpeg", ["-v", "error", "-y"].concat(a));
ff(["-f", "lavfi", "-i", "color=c=black@0.0:s=120x80:r=10:d=1,format=rgba,geq=r='255':g='220':b='0':a='if(between(X,mod(T*100,100),mod(T*100,100)+20)*between(Y,20,60),255,0)',split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=alpha_threshold=128", "-loop", "0", path.join(T, "slide.gif")]);
ff(["-f", "lavfi", "-i", "color=c=blue:s=64x48", "-frames:v", "1", path.join(T, "one.gif")]);
ff(["-f", "lavfi", "-i", "color=c=red:s=64x48", "-frames:v", "1", path.join(T, "red.png")]);
ff(["-f", "lavfi", "-i", "testsrc=s=96x64:r=5:d=1", "-plays", "0", "-f", "apng", path.join(T, "moving.png")]);
ff(["-f", "lavfi", "-i", "color=c=red:s=64x48", "-frames:v", "1", path.join(T, "photo.jpg")]);
const rd = (n) => fs.readFileSync(path.join(T, n));

/* ---------------- sniff */
check("gifFrames: a 10-frame GIF, a 1-frame GIF, not a GIF", S.gifFrames(rd("slide.gif")) === 10 && S.gifFrames(rd("one.gif")) === 1 && S.gifFrames(rd("red.png")) === 0);
const sn = (n, ext) => S.sniff(rd(n), ext);
check("sniff: an animated GIF / a still GIF / an APNG (animated PNG) / a PNG / a JPEG",
  sn("slide.gif", ".gif").animated === true && sn("one.gif", ".gif").animated === false && sn("moving.png", ".png").type === "apng" && sn("moving.png", ".png").animated
  && sn("red.png", ".png").type === "png" && !sn("red.png", ".png").animated && sn("photo.jpg", ".jpg").type === "jpeg");
const webpAnim = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8X"), Buffer.alloc(10), Buffer.from("ANIM"), Buffer.alloc(10), Buffer.from("ANMF"), Buffer.alloc(10)]);
check("sniff: an animated WebP (ANIM + ANMF chunks) is animated", S.sniff(webpAnim, ".webp").type === "webp" && S.sniff(webpAnim, ".webp").animated);
check("sniff: an SVG (with an XML head) is taken; one with a script / an on…= handler / foreignObject is refused",
  S.sniff(Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>'), ".svg").ok
  && !S.sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'), ".svg").ok
  && !S.sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="x()"></svg>'), ".svg").ok
  && !S.sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><foreignObject/></svg>'), ".svg").ok);
check("sniff: a file whose name lies (a PNG called .gif) and junk are refused, with words", !sn("red.png", ".gif").ok && /it is a PNG/.test(sn("red.png", ".gif").why) && !S.sniff(Buffer.from("hello there, not a picture"), ".png").ok);
check("pngSize: from the header", JSON.stringify(S.pngSize(rd("red.png"))) === JSON.stringify({ w: 64, h: 48 }) && S.pngSize(rd("photo.jpg")) === null);
check("tagsOf: words split on commas, lower case, cleaned, once each, at most 20", JSON.stringify(S.tagsOf("Grass, lawn;GRASS, Café!")) === JSON.stringify(["grass", "lawn", "café"]) && S.tagsOf(Array(30).fill(0).map((_, i) => "t" + i)).length === 20);
check("safeBase: file-safe, never empty", S.safeBase("My Cat (2).gif") === "My_Cat_2" && S.safeBase("...") === "sticker");
const a = S.animArgs("in.gif", "out.webm", { secs: 3, maxSide: 500 });
check("animArgs: looped (-stream_loop -1) to the length, longest side capped, VP9 with alpha (yuva420p), no sound",
  a.includes("-stream_loop") && a[a.indexOf("-stream_loop") + 1] === "-1" && a[a.indexOf("-t") + 1] === "3.00" && /min\(iw,500\)/.test(a.join(" ")) && a.join(" ").includes("-c:v libvpx-vp9 -pix_fmt yuva420p") && a.includes("-an"));

/* ---------------- the folder */
const R = path.join(T, "Stickers");
const it = S.importFile("Slide Box.gif", rd("slide.gif"), { root: R, tags: "box, yellow" });
check("importFile: into the folder under a safe name, animated, its tags", it.name === "Slide_Box.gif" && it.anim && it.type === "gif" && JSON.stringify(it.tags) === JSON.stringify(["box", "yellow"]));
const it2 = S.importFile("Slide Box.gif", rd("slide.gif"), { root: R });
check("…the same name again: a new name (nothing overwritten)", it2.name === "Slide_Box_2.gif");
const noExt = S.importFile("pasted", rd("red.png"), { root: R });
check("…a file with no extension gets its type's", noExt.name === "pasted.png");
let er = null; try { S.importFile("x.png", Buffer.from("nope nope nope"), { root: R }); } catch (e) { er = e; } check("…junk refused (400 in words)", er && er.status === 400);
er = null; try { S.importFile("big.png", Buffer.alloc(S.MAX_BYTES + 10), { root: R }); } catch (e) { er = e; } check("…over 50 MB refused (413)", er && er.status === 413);
fs.writeFileSync(path.join(R, "notes.txt"), "x"); fs.writeFileSync(path.join(R, "broken.png"), "not a png");
const L = S.list({ root: R });
check("list: the stickers only (not other files, not broken pictures), newest first", L.items.map((x) => x.name).sort().join() === "Slide_Box.gif,Slide_Box_2.gif,pasted.png" && L.dir === R, L.items.map((x) => x.name));
check("setTags: kept and cleared", JSON.stringify(S.setTags("pasted.png", "Red, square", { root: R }).tags) === JSON.stringify(["red", "square"]) && S.list({ root: R }).items.find((x) => x.name === "pasted.png").tags.length === 2
  && S.setTags("pasted.png", "", { root: R }).tags.length === 0);
const rm = S.remove("Slide_Box_2.gif", { root: R });
check("remove: into Stickers/.deleted (not destroyed), off the list", fs.existsSync(path.join(R, ".deleted", "Slide_Box_2.gif")) && !S.list({ root: R }).items.some((x) => x.name === "Slide_Box_2.gif") && rm.removed === "Slide_Box_2.gif");
er = null; try { S.filePath("../../etc/passwd", { root: R }); } catch (e) { er = e; } check("filePath: only files in the folder (a path outside refused)", !!er);

/* ---------------- use / still (into a project; the default Stickers folder - unique names, removed after) */
(async () => {
  const PROJ = "zz_stk329_" + process.pid, was = core.getProject(), D = S.root(), mine = [];
  const put = (n, src) => { fs.copyFileSync(path.join(T, src), path.join(D, n)); mine.push(n); return n; };
  try {
    core.ensureProject(PROJ); core.setProject(PROJ);
    const g = put("zz329_" + process.pid + "_slide.gif", "slide.gif");
    const u = await S.use(g, { secs: 2.5 });
    const wf = path.join(core.pDir("video"), u.name);
    check("use(an animated GIF): a WebM in the project's video, 2.5 s, its size kept (120 x 80)", u.kind === "video" && /\.webm$/.test(u.name) && fs.existsSync(wf) && Math.abs(u.dur - 2.5) < 0.05 && u.w === 120 && u.h === 80, u);
    const tags = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name:stream_tags=alpha_mode", "-of", "compact", wf], { encoding: "utf8" });
    const fr = (t) => execFileSync("ffmpeg", ["-v", "error", "-c:v", "libvpx-vp9", "-ss", String(t), "-i", wf, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"]);
    const al = (b, x, y) => b[(y * 120 + x) * 4 + 3], f0 = fr(0), f1 = fr(0.25), f2 = fr(1.05);
    check("…VP9 with its alpha (alpha_mode=1 - the export reads it through libvpx); the background transparent, the box solid", /vp9/.test(tags) && /alpha_mode=1/.test(tags) && al(f0, 0, 0) === 0 && al(f0, 10, 40) === 255, tags);
    check("…it moves (the box has slid at 0.25 s) and loops (back at the start at 1.05 s)", al(f1, 10, 40) === 0 && al(f1, 35, 40) === 255 && al(f2, 10, 40) === 255);
    const u2 = await S.use(g, { secs: 2.5 });
    check("…the same sticker, same length again: the same file (reused, not made twice)", u2.name === u.name && u2.reused === true);
    const s1 = await S.use(put("zz329_" + process.pid + "_red.png", "red.png"));
    check("use(a still PNG): copied into the project's images (stk_…png), its size", s1.kind === "image" && /^stk_.*\.png$/.test(s1.name) && fs.existsSync(path.join(core.pDir("images"), s1.name)) && s1.w === 64 && s1.h === 48, s1);
    const s2 = await S.use(put("zz329_" + process.pid + "_one.gif", "one.gif"));
    check("use(a one-frame GIF): a still - its picture as a PNG image (the project's images take PNG / JPEG / WebP), not a video", s2.kind === "image" && /\.png$/.test(s2.name) && s2.w === 64 && fs.existsSync(path.join(core.pDir("images"), s2.name)), s2);
    const s3 = await S.use(put("zz329_" + process.pid + "_moving.png", "moving.png"), { secs: 1 });
    check("use(an APNG): animated - a WebM", s3.kind === "video" && /\.webm$/.test(s3.name), s3);
    const st1 = S.still(rd("red.png"), "emoji red square");
    check("still(a page-made PNG): into the project's images, named from its content; the same PNG again = the same file",
      /^stk_emoji_red_square_[0-9a-f]{10}\.png$/.test(st1.name) && fs.existsSync(path.join(core.pDir("images"), st1.name)) && S.still(rd("red.png"), "emoji red square").name === st1.name);
    er = null; try { S.still(rd("photo.jpg"), "x"); } catch (e) { er = e; } check("still(not a PNG): refused", er && er.status === 400);
    er = null; try { await S.use("zz_no_such_" + process.pid + ".gif"); } catch (e) { er = e; } check("use(a sticker that is not there): 404", er && er.status === 404);
  } catch (e) { F++; console.log("FAIL: threw " + (e && e.stack || e)); }
  finally {
    for (const n of mine) try { fs.unlinkSync(path.join(D, n)); } catch { /* gone */ }
    try { core.setProject(was); } catch { /* default */ }
    try { fs.rmSync(core.projDir(PROJ), { recursive: true, force: true }); } catch { /* left */ }
  }

  /* ---------------- the emoji list, the pack, the page's pure parts */
  check("emojilist: Unicode " + E.v + " - " + E.list.length + " emoji in the ten groups, no skin-tone variants, the newest kept back (up to Emoji " + E.maxE + ")",
    E.list.length > 1500 && E.groups.length === 10 && E.groups[0] === "Smileys & Emotion" && !E.list.some((x) => /[\u{1F3FB}-\u{1F3FF}]/u.test(x[0])) && E.maxE === 15 && E.list.some((x) => x[1] === "party popper"));
  check("stickerpack: our own " + PK.STICKERS.length + " drawings, each a 512 x 512 SVG in the colour asked, unique ids",
    PK.STICKERS.length >= 30 && new Set(PK.STICKERS.map((s) => s.id)).size === PK.STICKERS.length && PK.STICKERS.every((s) => { const v = s.svg("#123456"); return /^<svg [^>]*viewBox="0 0 512 512"/.test(v) && v.includes("#123456"); }));
  check("stickerpack: a badge's word (escaped), its own when none; a bad colour -> the default", /HOT/.test(PK.svgOf("new", "#ff0000", "HOT")) && /NEW/.test(PK.svgOf("new", "#ff0000")) && /&lt;b&gt;/.test(PK.svgOf("new", "#ff0000", "<b>")) && /#f59e2c/.test(PK.svgOf("star", "red")));
  check("stickerpack.find: by name and tags (every word)", PK.find("arrow").length === 3 && PK.find("love heart")[0].id === "heart" && !PK.find("zebra").length);
  check("scaleFor: a third of the picture high - an image (its width capped at the picture's), a video layer clip (its own size)",
    TS.scaleFor("image", 512, 512, 1920, 1080) === 0.7031 && TS.scaleFor("image", 4000, 2000, 1920, 1080) === 0.375 && TS.scaleFor("video", 120, 80, 640, 360) === 1.5 && TS.scaleFor("image", 0, 0, 1, 1) === 1);
  const px = new Uint8ClampedArray(10 * 10 * 4); px[(3 * 10 + 4) * 4 + 3] = 255; px[(6 * 10 + 7) * 4 + 3] = 200;
  check("trimBox: the box round what is drawn (+ padding, inside the picture); nothing drawn = null", JSON.stringify(TS.trimBox(px, 10, 10, 1)) === JSON.stringify({ x: 3, y: 2, w: 6, h: 6 }) && TS.trimBox(new Uint8ClampedArray(400), 10, 10) === null);
  const r = TS.searchAll("cat", E, PK.STICKERS, [{ name: "tabby.gif", tags: ["cat"], anim: true, type: "gif" }, { name: "dog.png", tags: [] }]);
  check("searchAll: one search, every source - emoji by name (cat face …), yours by tags; a word matches from its start (“cat” is not in “location”)", r.emoji.some((x) => x.label === "cat face") && r.mine.length === 1 && r.mine[0].anim && r.pack.length === 0 && !r.emoji.some((x) => /^[^c]*cation/.test(x.label)));
check("matcher: word starts, any order, hyphen and accents ok", TS.matcher("eyes heart")("smiling face with heart-eyes") && !TS.matcher("art")("heart") && TS.matcher("caf")("le café"));
  check("searchAll: “gif” finds your animated ones; emojiTiles leaves the Component group out", TS.searchAll("gif", E, [], [{ name: "a.png" }, { name: "b.gif", anim: true }]).mine.map((x) => x.id).join() === "b.gif"
    && !TS.emojiTiles(E).some((t) => t.group === "Component") && TS.emojiTiles(E, 3).every((t) => t.group === "Animals & Nature"));
  const idx = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), ej = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "timelinedock", "ext.json"), "utf8"));
  check("routes/index.js mounts routes/stickers.js; the timeline loads stickers.js", /require\("\.\/stickers"\)\.mount\(app\)/.test(idx) && ej.scripts.includes("stickers.js"));
  fs.rmSync(T, { recursive: true, force: true });
  console.log("\nRESULT: " + P + " passed, " + F + " failed");
  process.exit(F ? 1 : 0);
})();
