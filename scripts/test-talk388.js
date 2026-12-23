#!/usr/bin/env node
/* bitGen Studio — 3.388.0 unit tests: A TALK IS A TALK. Tim (15 Dec): no ⧉ Copy / ↻ Retry / ✨ Generate this in a chat with a character or in
 * 💬 LLM mode (static/quickchat.js actsShown); after a card is decided the assistant SAYS it, in one of several lines picked at random -
 * "no worries tim, i've added "named item" to your calendar for this "date and time"" (ext/promptdock/ptassistant.js SAY / niceWhen /
 * sayLine) - saved as her turn (lib/quickChat.js decide role "assistant"). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const Q = require(path.join(ROOT, "static", "quickchat.js"));
const P = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
check("actsShown: buttons only while ✨ makes something (image / video / music / 3D / edit) with the bitGen assistant",
  Q.actsShown("image", "") && Q.actsShown("video", "") && Q.actsShown("music", "") && Q.actsShown("3d", "") && Q.actsShown("edit", ""));
check("…never in 💬 LLM mode, never with a character (Sam or any), never with no kind", !Q.actsShown("llm", "") && !Q.actsShown("image", "Samantha Guy") && !Q.actsShown("music", "Kevin") && !Q.actsShown("", ""));
const QC = rd("static", "quickchat.js");
check("the bubble without them keeps her name tag and words (bubbleTag / bubbleText); changing the kind repaints",
  /if \(!actsShown\(\(\$\("qpType"\) \|\| \{\}\)\.value, S\.who\)\) return `<div class="qpm/.test(QC) && /\$\{bubbleTag\(m\)\}<span class="qptx">\$\{bubbleText\(m\)\}<\/span>(\$\{media\})?(\$\{extra\(m\)\})?<\/div>`/.test(QC)   /* 3.407.0: + extra(m) - ↪ / 🎨 */ && /styles\(\); paint\(\); \};   \/\/ 3\.388\.0/.test(QC));
const NOW = new Date(2026, 11, 15, 15, 0);
check("niceWhen: tomorrow / today / a weekday date, the time as people say it; all day = the day alone",
  P.niceWhen("2026-12-16T10:00", "", NOW) === "tomorrow at 10:00 am" && P.niceWhen("2026-12-15T15:30", "", NOW) === "today at 3:30 pm" && P.niceWhen("2026-12-18T09:05", "", NOW) === "Fri 18 Dec at 9:05 am"
  && P.niceWhen("2026-12-18", "", NOW) === "Fri 18 Dec" && P.niceWhen("2026-12-16T00:15", "", NOW) === "tomorrow at 12:15 am" && P.niceWhen("2026-12-16T12:00", "", NOW) === "tomorrow at 12:00 pm");
check("…without a start: the card's words, tidied (\"Wed 16 Dec at 10:00 am\")", P.niceWhen("", "Wed 16 Dec, 10:00 am - 10:30 am", NOW) === "Wed 16 Dec at 10:00 am", P.niceWhen("", "Wed 16 Dec, 10:00 am - 10:30 am", NOW));
const T = "Regenerate bitgen-studio GitHub token", W = "tomorrow at 10:00 am";
const all = P.SAY.ok.map((_, i) => P.sayLine("ok", T, W, { rnd: i / P.SAY.ok.length, last: -1 }));
check("ok: several lines (" + P.SAY.ok.length + "), each with the item in quotes and the time - Tim's own \"No worries, Tim, I've added …\" among them",
  P.SAY.ok.length >= 5 && new Set(all).size === P.SAY.ok.length && all.every((t) => t.includes(`"${T}"`) && t.includes(W)) && all.includes(`No worries, Tim, I've added "${T}" to your calendar for ${W}.`), all);
check("…moved / not added / reply in Drafts / email left: their own lines, never \"(Tim …)\"",
  ["move", "no", "draft", "mailno"].every((k) => P.SAY[k].length >= 3) && /"X"/.test(P.sayLine("move", "X", "Fri")) && /Fri/.test(P.sayLine("move", "X", "Fri")) && /Drafts/.test(P.sayLine("draft", "X"))
  && ![...["ok", "move", "no", "draft", "mailno"].map((k) => P.sayLine(k, "X", "Fri"))].some((t) => /\(Tim|\{/.test(t)));
let same = 0, prev = null; const seen = new Set();
for (let i = 0; i < 60; i++) { const t = P.sayLine("ok", T, W); if (t === prev) same++; prev = t; seen.add(t); }
check("random: 60 in a row use most of the lines and never the same one twice in a row", same === 0 && seen.size >= P.SAY.ok.length - 1, { same, kinds: seen.size });
check("…the same index as last time is skipped (o.last)", P.sayLine("ok", "X", "Y", { rnd: 0, last: 0 }) === P.SAY.ok[1].replace("{tim}", "Tim").replace("{t}", "X").replace("{w}", "Y"));
const PA = rd("ext", "promptdock", "ptassistant.js");
check("every decision says her line: ✓ / ✎ (sayLine(kind, title, niceWhen(start))), ✗, 💾 Drafts, ✗ Not now - and the chat docker shows it as her message",
  /said\(who, opt, s, kind, s\.title, when\)/.test(PA) && /said\(who, opt, s, "no", s\.title\)/.test(PA) && /said\(who, opt, r, "draft", r\.subject\)/.test(PA) && /said\(who, opt, r, "mailno", r\.subject\)/.test(PA)
  && /push\(\{ role: "assistant", content: line \}\)/.test(PA) && /root\.chatAdd\("assistant", line\)/.test(PA) && !/[`"']\(Tim (agreed|moved|said|left|saved)/.test(PA));
// lib/quickChat.decide: her turn
const QL = require(path.join(ROOT, "lib", "quickChat.js"));
// the history lives in the project's chat folder: this test's own character, its files removed after
const qdir = () => { try { return path.join(require(path.join(ROOT, "lib", "core.js")).pDir("chat"), "quick"); } catch (e) { return ""; } };
const NAME = "Talk388 Sam " + process.pid;
try {
  QL.decide(NAME, "Done - \"X\" is in your calendar for tomorrow at 10:00 am.", "assistant");
  const h = QL.history("char:" + NAME).slice(-1)[0];
  check("decide(name, text, \"assistant\"): kept as HER turn (role assistant, who = her) in the quick-prompt talk", h && h.role === "assistant" && h.who === NAME && /tomorrow at 10:00 am/.test(h.text), h);
  QL.decide(NAME, "(a note)");
  check("…without a role it is still Tim's turn (as before)", QL.history("char:" + NAME).slice(-1)[0].role === "user");
  check("the route passes role assistant through", /b\.role === "assistant" \? "assistant" : "user"/.test(rd("routes", "quickChat.js")) && /role: "assistant", id: /.test(QC));
} finally { const d = qdir(); try { for (const f of fs.readdirSync(d)) if (f.includes(QL.keyOf("char:" + NAME))) fs.rmSync(path.join(d, f), { force: true }); } catch (e) { /* none */ } }
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
