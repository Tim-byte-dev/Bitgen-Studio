#!/usr/bin/env node
/* 3.482.0 - Tim (21 Dec): "wouldn't it be better if we create a picture of her with her clothes, then add that picture and the location picture
 * and the assets picture?" On a MiniMax H3 reference model a character's video first makes ONE picture of her dressed (her face, body, every
 * piece she has on, a plain background), then the video is ref2va from that picture + the place + her things + the pose (test-videofull481
 * checks the server's pictures and words). Here: the route passes the page's fields through - 🪜 steps NEVER reached the server before
 * (3.472.0's tests called lib/characterSelfie.js directly), and noDress (a picture style with no picture slots can not dress her). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  try {
    const CS = require(path.join(ROOT, "lib", "characterSelfie.js")), real = CS.prompt, seen = [];
    CS.prompt = async (_c, x) => { seen.push(x); return { ok: false, need: "test" }; };
    const routes = {}, app = { post: (p, ...h) => { routes["POST " + p] = h[h.length - 1]; }, get: (p, ...h) => { routes["GET " + p] = h[h.length - 1]; } };
    require(path.join(ROOT, "routes", "characterTalk.js")).mount(app);
    const call = (b) => new Promise((ok) => routes["POST /api/characters/selfie"]({ body: b }, { json: ok, status: () => ({ json: ok }) }));
    try {
      await call({ name: "x", kind: "video", steps: true, noDress: true });
      await call({ name: "x", kind: "image" });
    } finally { CS.prompt = real; }
    check("the route passes the page's 🪜 steps and noDress to lib/characterSelfie.js (steps was dropped before - 🪜 never ran in the app)", seen[0] && seen[0].steps === true && seen[0].noDress === true && seen[1].steps === false && seen[1].noDress === false, seen);
    const page = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
    check("the page asks noDress when the picture style takes no pictures (H3ShotSlots 0) - the video then goes straight from her pictures", /noDress: k === "video" && \(await slotsNow\(name\)\) < 1/.test(page));
    check("the page says it: \"her picture in her clothes as the person, the place, her things and the pose\"", /j\.dressFirst \? `\$\{icon\} \$\{who\}: the video now - her picture in her clothes as the person, the place, her things and the pose/.test(page));
    const lib = fs.readFileSync(path.join(ROOT, "lib", "characterSelfie.js"), "utf8");
    check("the server: dressFirst on an H3 reference model unless noDress; the dressed picture is one step (no 🪜 plan for it); her things go to the video", /const dressFirst = kind === "video" && !chain && !x\.noDress && require\("\.\/videoStyleKind"\)\.h3Ref\(vStyle/.test(lib) && /kind === "video" && chain && !dressFirst/.test(lib) && /const objs = things\.filter\(\(t\) => t\.role !== "environment" && t\.role !== "pose"\)\.slice\(0, 3\)/.test(lib));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
