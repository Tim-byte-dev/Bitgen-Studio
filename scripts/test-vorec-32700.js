#!/usr/bin/env node
// bitGen Studio 3.27.0 - 🎙 VOICE-OVER recorded straight onto the timeline (docs/EDITOR-GAP.md R1.5).
//   ext/timelinedock/vorec.js's pure rules (where a take records and plays from, the lead cut off, which track a take lands
//   on - takes stack, nothing overwritten - the take number, the clip, the prefs); lib/voRec.js with real ffmpeg (a
//   MediaRecorder-like opus .webm streamed in chunks through lib/screenCap.js's sessions -> a mono 48 kHz WAV with the
//   pre-roll + latency cut off, a punch's length kept, the peak measured, clipped / silent said; in the project's Assets
//   and linked into sound/); routes/voRec.js mounted by routes/index.js; screenCap.take hands a session over.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const VR = require(path.join(ROOT, "ext", "timelinedock", "vorec.js"));
const vo = require(path.join(ROOT, "lib", "voRec.js"));
const sc = require(path.join(ROOT, "lib", "screenCap.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : " " + JSON.stringify(got).slice(0, 600))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "vorec327_"));
const ff = (args) => execFileSync("ffmpeg", ["-y", "-v", "error"].concat(args));
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=channels,sample_rate,codec_name,bits_per_sample:format=duration", "-of", "json", f], { encoding: "utf8" }));
const meanAt = (f, from, secs) => { const r = spawnSync("ffmpeg", ["-ss", String(from), "-t", String(secs), "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr || ""); return m ? +m[1] : null; };

/* ---------------- the pure rules */
const pl = VR.plan({ playhead: 4, pre: 2 });
check("plan: at the marker (4 s), playback from 2 s, the full 2 s pre-roll, until ■", pl.start === 4 && pl.from === 2 && pl.pre === 2 && pl.stopAt === null, pl);
const p0 = VR.plan({ playhead: 0.5, pre: 2 });
check("plan: near the start the pre-roll is what fits (0.5 s, from 0)", p0.from === 0 && p0.pre === 0.5, p0);
const pp = VR.plan({ playhead: 9, sel: { a: 5, b: 7.5 }, punch: true, pre: 1 });
check("plan: punch in / out - records at the in mark (5), stops at the out mark (7.5), plays from 4", pp.start === 5 && pp.stopAt === 7.5 && pp.from === 4 && pp.pre === 1, pp);
const pn = VR.plan({ playhead: 9, sel: { a: 5, b: 7.5 }, punch: false, pre: 1 });
check("plan: marks set but Punch off - the marker decides", pn.start === 9 && pn.stopAt === null, pn);
check("lead: pre-roll + latency (2 s + 35 ms = 2.035; no pre-roll, 0 ms = 0; nonsense = clamped)", VR.lead(2, 35) === 2.035 && VR.lead(0, 0) === 0 && VR.lead(-3, 5000) === 1);
const A = [{ name: "Music", clips: [{ start: 0, in: 0, out: 30 }] }, { name: "VO", clips: [{ start: 2, in: 1, out: 4 }] }];
check("overlaps: VO has 2 .. 5 (in 1 out 4) - over [4, 6) yes, over [5, 7) no", VR.overlaps(A[1], 4, 6) && !VR.overlaps(A[1], 5, 7));
check("target auto: room on VO -> VO", JSON.stringify(VR.target(A, undefined, 6, 8)) === JSON.stringify({ index: 1, name: "VO", moved: false }), VR.target(A, undefined, 6, 8));
check("target auto: a take already there -> a new VO 2 (stacked, nothing overwritten)", JSON.stringify(VR.target(A, undefined, 3, 4)) === JSON.stringify({ index: -1, name: "VO 2", moved: true }));
const A2 = A.concat([{ name: "VO 2", clips: [] }]);
check("…and VO 2 with room is used before a third track", VR.target(A2, undefined, 3, 4).index === 2 && VR.target(A2, undefined, 3, 4).moved);
check("target: a picked track (Music, full) -> the next VO track with room", VR.target(A2, 0, 3, 4).index === 2, VR.target(A2, 0, 3, 4));
check("target: ＋ new -> always a new track (VO 3)", JSON.stringify(VR.target(A2, "new", 40, 41)) === JSON.stringify({ index: -1, name: "VO 3", moved: false }));
check("target: no VO track yet -> a new VO", VR.target([{ name: "A1", clips: [] }], undefined, 0, 1).name === "VO" && VR.target([], undefined, 0, 1).index === -1);
check("wanted: an index, the first VO, none", VR.wanted(A, 0) === 0 && VR.wanted(A, "auto") === 1 && VR.wanted(A, 7) === -1 && VR.wanted(A, "new") === -1);
check("trackName: VO taken -> VO 2; VO + VO 2 -> VO 3", VR.trackName(A, "VO") === "VO 2" && VR.trackName(A2, "VO") === "VO 3");
check("takeNo: 1 + the highest take on the timeline", VR.takeNo([{ clips: [{ vo: 2 }, {}] }, { clips: [{ vo: 5 }] }]) === 6 && VR.takeNo([]) === 1);
const cl = VR.clipOf({ name: "vo.wav", duration: 3.21 }, 1.23456, 4);
check("clipOf: a sound clip at the record point, its whole length, the take number", cl.name === "vo.wav" && cl.start === 1.2346 && cl.in === 0 && cl.out === 3.21 && cl.dur === 3.21 && cl.vo === 4, cl);
const pc = VR.clean({ track: 2, pre: 99, lat: "", name: "  ", play: false, punch: "yes", mono: 0 });
check("clean: prefs kept sane (pre-roll 0..10, latency auto, a name, booleans)", pc.track === 2 && pc.pre === 10 && pc.lat === null && pc.name === "Voice-over" && pc.play === false && pc.punch === false && pc.mono === true, pc);
check("pickMime: opus webm first, nothing when it cannot tell", VR.pickMime({ isTypeSupported: (t) => /webm/.test(t) }) === "audio/webm;codecs=opus" && VR.pickMime(null) === "" && VR.pickMime({ isTypeSupported: (t) => t === "audio/mp4" }) === "audio/mp4");

/* ---------------- lib/voRec.js pure */
const a = vo.wavArgs("in.webm", "out.wav", { lead: 2.0351, len: 3 });
check("wavArgs: -ss / -t after -i (to the sample), mono 48 kHz 16-bit, the async resample", a.indexOf("-ss") > a.indexOf("-i") && a[a.indexOf("-ss") + 1] === "2.035" && a[a.indexOf("-t") + 1] === "3.000"
  && a.join(" ").includes("-ac 1 -ar 48000 -c:a pcm_s16le out.wav") && a.includes("aresample=async=1:first_pts=0"), a);
check("wavArgs: no lead / len -> no -ss / -t; stereo kept when mono is off", !vo.wavArgs("i", "o", {}).includes("-ss") && !vo.wavArgs("i", "o", {}).includes("-t") && !vo.wavArgs("i", "o", { mono: false }).includes("-ac"));
check("parsePeak: max_volume -> dB; -inf; missing -> null", vo.parsePeak("[Parsed_volumedetect_0] max_volume: -3.4 dB") === -3.4 && vo.parsePeak("max_volume: -inf dB") === -Infinity && vo.parsePeak("x") === null && vo.parsePeak("max_volume: -0.0 dB") === 0);
check("safeBase: file-safe, never empty", vo.safeBase("My take/1:a") === "My take_1_a" && vo.safeBase("") === "VO" && vo.safeBase("...") === "VO");

/* ---------------- routes */
const idx = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
check("routes/index.js mounts routes/voRec.js (server.js untouched)", /require\("\.\/voRec"\)\.mount\(app\)/.test(idx) && !/voRec/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
const got = [];
require(path.join(ROOT, "routes", "voRec.js")).mount({ post: (u) => got.push(u) });
check("routes/voRec.js: start, chunk, finish, cancel", JSON.stringify(got) === JSON.stringify(["/api/vorec/start", "/api/vorec/:id/chunk", "/api/vorec/:id/finish", "/api/vorec/:id/cancel"]), got);

/* ---------------- screenCap.take */
const s0 = sc.start(null, ".ogg");
const taken = sc.take(s0.id);
check("screenCap.start(ext) + take: the temp file has that extension; taken = gone from the list", taken && /\.ogg$/.test(taken.file) && !sc.take(s0.id) && sc.append(s0.id, Buffer.from("x")).status === 404, taken && taken.file);
try { fs.unlinkSync(taken.file); } catch { /* gone */ }
check("screenCap.start: a bad extension falls back to .webm", /\.webm$/.test((() => { const s = sc.start(null, "../x"); const t = sc.take(s.id); try { fs.unlinkSync(t.file); } catch {} return t.file; })()));

/* ---------------- lib/voRec.js with ffmpeg */
(async () => {
  const PROJ = "zz_vorec_" + process.pid, was = core.getProject();
  try {
    core.ensureProject(PROJ); core.setProject(PROJ);
    // 2 s of near silence (the pre-roll), then 3 s of a voice-like tone at -12 dB - what a MediaRecorder opus webm holds
    const src = path.join(T, "mic.webm");
    ff(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo:d=2", "-f", "lavfi", "-i", "sine=frequency=220:sample_rate=48000:duration=3",
        "-filter_complex", "[1:a]volume=6dB,aformat=channel_layouts=stereo[t];[0:a][t]concat=n=2:v=0:a=1", "-c:a", "libopus", "-b:a", "128k", src]);
    const buf = fs.readFileSync(src);
    const s = vo.start("audio/webm;codecs=opus");
    check("start: a session (the screenCap store) for a webm", s && /^[0-9a-f]{16}$/.test(s.id));
    const n = 7, step = Math.ceil(buf.length / n);
    for (let i = 0; i < n; i++) vo.append(s.id, buf.subarray(i * step, (i + 1) * step));
    const r = await vo.finish(s.id, { lead: 2, name: "Voice-over" });
    const wav = r.name && path.join(core.pDir("sound"), r.name);
    check("finish: the take saved (Voice-over_<stamp>.wav), 3 s long (5 s - the 2 s pre-roll)", r && /^Voice-over_\d{8}-\d{6}(_\d+)?\.wav$/.test(r.name) && Math.abs(r.duration - 3) < 0.06, r);
    const pr = wav && fs.existsSync(wav) ? probe(wav) : null;
    const st = pr && pr.streams[0];
    check("…a mono 48 kHz 16-bit WAV in sound/", st && st.codec_name === "pcm_s16le" && +st.channels === 1 && +st.sample_rate === 48000, pr);
    check("…and in the project's Assets (where an upload goes)", fs.existsSync(path.join(core.projDir(PROJ), "Assets", r.name)));
    check("…the pre-roll silence is cut: the voice starts at once (first 0.3 s loud)", meanAt(wav, 0, 0.3) > -30, meanAt(wav, 0, 0.3));
    check("…the peak measured (about -12 dB), not clipped, not silent", r.peak != null && r.peak > -16 && r.peak < -8 && !r.clipped && !r.silent, r);

    // punch: lead 1.5 (0.5 s of silence kept), at most 1.2 s
    const s2 = vo.start("audio/webm"); vo.append(s2.id, buf);
    const r2 = await vo.finish(s2.id, { lead: 1.5, len: 1.2, name: "Punch" });
    check("finish with len (a punch in / out): 1.2 s kept from the lead", r2 && /^Punch_/.test(r2.name) && Math.abs(r2.duration - 1.2) < 0.05, r2);
    const w2 = path.join(core.pDir("sound"), r2.name);
    check("…the first 0.5 s is the silence before the voice, then the voice", meanAt(w2, 0, 0.4) < -60 && meanAt(w2, 0.6, 0.5) > -30, [meanAt(w2, 0, 0.4), meanAt(w2, 0.6, 0.5)]);

    // clipped: a full-scale square
    const hot = path.join(T, "hot.webm");
    ff(["-f", "lavfi", "-i", "aevalsrc=if(lt(mod(t*200\\,1)\\,0.5)\\,1\\,-1):s=48000:d=2", "-af", "volume=3dB", "-c:a", "libopus", hot]);
    const s3 = vo.start("audio/webm"); vo.append(s3.id, fs.readFileSync(hot));
    const r3 = await vo.finish(s3.id, { name: "Hot" });
    check("a take at full scale: clipped = true (the page says turn it down)", r3 && r3.clipped === true && r3.peak >= -0.05, r3);
    // silent
    const sil = path.join(T, "sil.webm");
    ff(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono:d=1.5", "-c:a", "libopus", sil]);
    const s4 = vo.start("audio/webm"); vo.append(s4.id, fs.readFileSync(sil));
    const r4 = await vo.finish(s4.id, { name: "Quiet" });
    check("a silent take: saved, silent = true (the page says check the microphone)", r4 && r4.name && r4.silent === true && !r4.clipped, r4);

    // errors
    const s5 = vo.start("audio/webm");
    const r5 = await vo.finish(s5.id, {});
    check("nothing recorded -> 400 with a reason", r5.status === 400 && /nothing was recorded/.test(r5.error), r5);
    const nA = fs.readdirSync(path.join(core.projDir(PROJ), "Assets")).length;
    const s6 = vo.start("audio/webm"); vo.append(s6.id, buf);
    const r6 = await vo.finish(s6.id, { lead: 9 });
    check("a lead longer than the take -> 400 that says so, and no empty file kept", r6.status === 400 && /shorter than its 9\.00 s pre-roll/.test(r6.error)
      && fs.readdirSync(path.join(core.projDir(PROJ), "Assets")).length === nA, r6);
    const s7 = vo.start("audio/webm"); vo.append(s7.id, Buffer.from("not a webm at all"));
    const r7 = await vo.finish(s7.id, {});
    check("bytes that are not sound -> 400 'could not be converted'", r7.status === 400 && /could not be converted/.test(r7.error), r7);
    check("finished / unknown id -> 404", (await vo.finish(s.id, {})).status === 404 && (await vo.finish("nope", {})).status === 404);
    const s8 = vo.start("audio/webm"); vo.append(s8.id, buf);
    check("cancel drops the take", vo.cancel(s8.id).cancelled === true && (await vo.finish(s8.id, {})).status === 404);
    const left = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith("bitgen-vo-" + process.pid));
    check("no temp folders left behind", left.length === 0, left);
  } catch (e) { F++; console.log("FAIL: threw " + (e && e.stack || e)); }
  finally {
    try { core.setProject(was); } catch { /* default */ }
    try { fs.rmSync(core.projDir(PROJ), { recursive: true, force: true }); } catch { /* left */ }
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log("\nRESULT: " + P + " passed, " + F + " failed");
  process.exit(F ? 1 : 0);
})();
