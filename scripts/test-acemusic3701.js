#!/usr/bin/env node
/* bitGen Studio 3.370.1: Install says when bitGen's own audio.cpp build is not published yet. Tim's log (13 Dec): "audio.cpp v0.9.8
 * (2026-12-08) does not have ACE Music - checked before … To build it here instead, install … CMake … the CUDA toolkit" - bitGen's build
 * (3.369.0) was still compiling on GitHub, so there was no release of it, and the message only offered compilers. Now prebuilt() says
 * bitGen's build is not published yet (ownNone) and buildNeeds() puts "press Install again once bitGen's build is published" first.
 * GitHub's answers and downloads are faked. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "acm3701-")); process.env.BITGEN_ADDON_BASE = tmp;
const AM = require(path.join(ROOT, "lib", "aceMusicAddon.js"));
const TIM = [{ vendor: "nvidia", name: "NVIDIA GeForce RTX 5090", cc: 12, driver: "576.28" }];
const as = (tag, names) => names.map((n) => ({ name: "audio-" + tag + "-" + n, size: 1048576 * 100, browser_download_url: "https://example.test/" + tag + "/" + n }));
const UP = [{ tag_name: "v0.9.8", published_at: "2026-12-08T18:13:12Z", assets: as("v0.9.8", ["bin-windows-x64-cuda13.3.zip", "cudart-windows-x64-cuda13.3.zip"]) }];
let OWNR = [{ tag_name: "v3.300.0", published_at: "2026-12-12T10:00:00Z", assets: [] }], ownStatus = 200;
const getJson = async (u) => (/0xShug0/.test(u) ? { status: 200, json: UP } : /Tim-byte-dev\/Bitgen-Studio/.test(u) ? { status: ownStatus, json: ownStatus === 200 ? OWNR : { message: "rate limit" } } : { status: 404 });
const extract = async (file, out) => { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, process.platform === "win32" ? "audiocpp_cli.exe" : "audiocpp_cli"), "cli");
  if (/bin-/.test(file)) fs.writeFileSync(path.join(out, "audiocpp_cli_engine.dll"), /audiocpp-/.test(file) ? "..ace_music.." : "..vibevoice.."); return true; };
const download = async (u, f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "x"); return { ok: true }; };
const ctx = { platform: "win32", arch: "x64", gpu: { gpus: TIM }, getJson, download, extract, log: () => {} };
(async () => {
  let r = await AM.prebuilt(ctx);
  check("no bitGen build yet: not ok, ownNone", r.ok === false && r.ownNone === true, r);
  check("…the reason says bitGen's build is not published yet (built on GitHub)", /bitGen's own audio\.cpp build .* not published yet/.test(r.why) && /does not have ACE Music/.test(r.why), r.why);
  r = await AM.prebuilt(ctx);   // the second Install - audio.cpp's release is remembered ("checked before")
  check("the second Install: audio.cpp's release 'checked before', bitGen's build still 'not published yet'", /checked before/.test(r.why) && /not published yet/.test(r.why) && r.ownNone === true, r.why);
  const msg = AM.buildNeeds(ctx, r);
  check("the error leads with waiting for bitGen's build, before the compilers", /Easiest: press Install again once bitGen's audio\.cpp build is published/.test(msg) && msg.indexOf("Easiest") < msg.indexOf("winget install Kitware.CMake"), msg);
  check("…and names where it appears (the repo's Releases)", msg.includes("github.com/Tim-byte-dev/Bitgen-Studio/releases"), msg);
  ownStatus = 403; r = await AM.prebuilt(ctx);
  check("GitHub refuses the bitGen list: says so, no 'Easiest' line (it may be there)", /GitHub did not list bitGen's releases \(403\)/.test(r.why) && !/Easiest/.test(AM.buildNeeds(ctx, r)), { why: r.why });
  ownStatus = 200; OWNR = [{ tag_name: "audiocpp-e6f39a4", prerelease: true, published_at: "2026-12-13T14:00:00Z", assets: as("audiocpp-e6f39a4", ["bin-windows-x64-cuda13.3.zip", "cudart-windows-x64-cuda13.3.zip"]) }].concat(OWNR);
  r = await AM.prebuilt(ctx);
  check("once bitGen's build is published: the next Install takes it (not stuck on 'checked before')", r.ok === true && r.src === "bitGen's build" && r.tag === "audiocpp-e6f39a4", r);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
