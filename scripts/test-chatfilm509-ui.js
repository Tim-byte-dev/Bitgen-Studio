#!/usr/bin/env node
/* bitGen Studio 3.509.0 in a REAL browser, to a REAL film: a character with a day of talk, a selfie and a video selfie (made here); 🎬 on the chat
 * bar ▸ its moments; a line un-ticked, a word changed; 🎬 Make the movie ▸ the queue compiles it into its own file; ✂ opens it on the timeline.
 * Stills of the film: /tmp/cf509-*.png */
"use strict";
const path = require("path"), fs = require("fs"), { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
if (!chromium) { console.log("SKIP: playwright is not installed here"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", ROOT = path.join(__dirname, ".."), NAME = "E2efilm";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got).slice(0, 900)); } };
const api = async (u, body, method) => (await fetch(URL_ + u, body === undefined && !method ? {} : { method: method || "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
(async () => {
  const C = require("../lib/characters"), MM = require("../lib/characterMind"), core = require("../lib/core"); let b = null, film = "", tln = "", out = "", wasTl = "";
  try {
    C.writeProfile(Object.assign(C.blank ? C.blank(NAME) : {}, { name: NAME }));
    const md = path.join(C.charDir(NAME), "media"); fs.mkdirSync(path.join(md, "pictures"), { recursive: true }); fs.mkdirSync(path.join(md, "videos"), { recursive: true });
    const PIC = process.env.CF_PIC || path.join(ROOT, "scripts", "fixtures", "sample-person.png");
    ff("-i", PIC, "-frames:v", "1", path.join(md, "pictures", "cafe.png")); ff("-loop", "1", "-i", PIC, "-f", "lavfi", "-i", "sine=f=300:d=3", "-t", "3", "-r", "24", "-vf", "scale=544:960:force_original_aspect_ratio=increase,crop=544:960,hue=h=40", "-pix_fmt", "yuv420p", "-shortest", path.join(md, "videos", "beach.mp4"));
    const at = (h, m) => new Date(2026, 11, 22, h, m).getTime();
    fs.writeFileSync(path.join(md, "album.json"), JSON.stringify({ items: [{ file: "cafe.png", kind: "picture", shot: "selfie", at: at(9, 12), say: "Pasta. I should not, but look at it!" }, { file: "beach.mp4", kind: "video", shot: "video-selfie", at: at(9, 40), say: "Come on, the beach is five minutes away." }] }));
    const dir = MM.mindDir(NAME); [["hi, where are you?", "At the café by the window. It is raining."], ["what are you eating?", "Pasta. I should not, but look at it!"], ["and after lunch?", "Come on, the beach is five minutes away."]].forEach((t, i) => MM.remember(dir, NAME, t[0], t[1], new Date(at(9, 5 + i * 5))));
    out = core.projDir((await api("api/projects")).current || core.getProject());
    b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1900, height: 1150 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message)); const ev = (f, a) => p.evaluate(f, a);
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Talk && window.H3ChatFilm && window.TlExportBody && document.getElementById("chatFilm"), null, { timeout: 60000 }); await p.waitForTimeout(4000);
    const hidden = await ev(() => document.getElementById("chatFilm").style.display); await ev((n) => H3Talk.talkWith(n), NAME); await p.waitForTimeout(1500);
    check("🎬 is on the chat bar only while you talk with a character", hidden === "none" && await ev(() => document.getElementById("chatFilm").style.display) === "", hidden);
    wasTl = await ev(() => tlNameNow());
    await ev(() => document.getElementById("chatFilm").click()); await p.waitForSelector("#cfDlg[open] .cfm", { timeout: 8000 }); await p.waitForTimeout(500);
    const d = await ev(() => ({ n: document.querySelectorAll(".cfm").length, on: [...document.querySelectorAll(".cfline")].map((l) => +l.querySelector("[data-lon]").checked).join(""), day: document.getElementById("cfDay").value }));
    check("the day's moments in order, the words that led to each ticked", d.n === 2 && d.on === "001111" && d.day === "2026-12-22", d);
    await p.locator("#cfDlg").screenshot({ path: "/tmp/cf509-dlg.png" });
    await p.fill('.cfm[data-i="0"] .cfline[data-k="2"] textarea', "What did you order?"); await p.click("#cfGo");
    await p.waitForFunction(() => /compiling now|✗/.test(document.getElementById("cfNote").textContent), null, { timeout: 120000 }); const note = await ev(() => document.getElementById("cfNote").textContent);
    film = (/film_\w+-\S*?\.mp4/.exec(note) || [""])[0]; tln = (/“([^”]+)”/.exec(note) || ["", ""])[1]; check("🎬 Make the movie: on its own timeline, then into the queue", !!film && tln.startsWith(NAME + " chat"), note);
    let j = null; for (let i = 0; i < 90; i++) { j = (await api("api/jobs")).find((x) => x.output === film || (x.params || {}).out_name === film); if (j && /done|failed/.test(j.status)) break; await new Promise((r) => setTimeout(r, 1000)); }
    const f = path.join(out, film), info = fs.existsSync(f) ? execSync(`ffprobe -v error -show_entries stream=codec_type,width,height -show_entries format=duration -of json ${JSON.stringify(f)}`, { encoding: "utf8" }) : "";
    const I = info ? JSON.parse(info) : { streams: [], format: {} }, v = I.streams.find((s) => s.codec_type === "video") || {}, tl = await api("api/timelines/" + encodeURIComponent(tln)), end = tl.tl.video.reduce((n, c) => Math.max(n, c.start + c.out), 0);
    check("the film: its own file, tall, with sound, as long as the timeline", j && j.status === "done" && v.width === 1080 && v.height === 1920 && I.streams.some((s) => s.codec_type === "audio") && Math.abs(+I.format.duration - end) < 0.4, { j: j && j.status, I, end });
    const loud = (from) => +(/mean_volume: (-?[\d.]+)/.exec(execSync(`ffmpeg -ss ${from} -t 1.5 -i ${JSON.stringify(f)} -af volumedetect -vn -f null - 2>&1`, { encoding: "utf8" })) || [0, -99])[1];
    if (info) { const v0 = [loud(0.5), loud(end - 2)]; check("the video's own sound is heard, the pictures before it are quiet", v0[1] > -40 && v0[0] < -60, v0); }
    check("the changed words are in the captions", tl.tl.captions.cues.some((c) => /What did you order/.test(c.text)), tl.tl.captions.cues);
    if (info) [1, end - 5.2, end - 1.5].forEach((t, i) => ff("-ss", String(Math.max(0, t)), "-i", f, "-frames:v", "1", "-vf", "scale=360:-1", `/tmp/cf509-${i}.png`));
    await p.click("#cfTl"); await p.waitForFunction(() => !document.getElementById("cfDlg").open, null, { timeout: 120000 }).catch(() => {});
    const o = await ev(() => ({ n: tlNameNow(), v: tlNow().video.length })); check("✂ Open on the timeline: it is what the timeline docker shows", o.n.startsWith(NAME + " chat") && o.v === 4 - 1, o);
    check("no page errors", errs.length === 0, errs);
    await ev((n) => tlSwitch(n), wasTl).catch(() => {}); await p.waitForTimeout(800);
  } catch (e) { check("no error", false, String(e && e.stack)); }
  if (b) await b.close();
  try { for (const t of (await api("api/timelines")).timelines) if (t.name.startsWith(NAME)) await api("api/timelines/" + encodeURIComponent(t.name), undefined, "DELETE"); } catch { /* none */ }
  await fetch(URL_ + "api/characters/" + NAME, { method: "DELETE" }).catch(() => {});
  try { for (const dd of [out, path.join(out, "video"), path.join(out, "sound")]) for (const x of fs.existsSync(dd) ? fs.readdirSync(dd) : []) if (x.startsWith("film_" + NAME)) fs.rmSync(path.join(dd, x), { force: true }); } catch { /* left */ }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
