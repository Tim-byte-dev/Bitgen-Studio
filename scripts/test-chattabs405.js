#!/usr/bin/env node
/* bitGen Studio — 3.405.0 unit tests: 🗂 TABS IN THE PROMPT CHAT + 👥 GROUP CHATS. Tim (16 Dec, verbatim): "if sam or another specialist talks
 * to me, open a new tab in prompt chat so i can talk to multiple characters or start a group chat with multiple characters".
 * ext/chatdock/chattabs.js (pure) + the page's wiring (source): index.html chatAdd / chatSend / loadChat, ptinitiative.show, ptassistant.tell,
 * pttalk (through H3Talk.set), the chat docker's scripts. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const T = require(path.join(ROOT, "ext", "chatdock", "chattabs.js"));
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

check("tabId: main, a character, a group (its members in order)", T.tabId("main") === "main" && T.tabId("char", ["Samantha Guy"]) === "c:Samantha Guy" && T.tabId("group", ["A", "B"]) === "g:A|B");
check("speaksOf: bitgen.speaksAs, else the first name", T.speaksOf({ name: "Samantha Guy", bitgen: { speaksAs: "Sam" } }) === "Sam" && T.speaksOf({ name: "Kevin Doyle" }) === "Kevin");
let r = T.addTab([{ id: "main", kind: "main" }], "char", ["Samantha Guy"], { "Samantha Guy": "Sam" });
check("addTab: a character's tab (its speaking name kept), titled 🎭 Sam", r.added && r.id === "c:Samantha Guy" && r.tabs.length === 2 && T.tabTitle(r.tabs[1]) === "🎭 Sam" && T.tabTitle(r.tabs[0]) === "💬 Chat", r);
const r2 = T.addTab(r.tabs, "char", ["Samantha Guy"]);
check("…the same character again: no second tab (its id back)", !r2.added && r2.id === "c:Samantha Guy" && r2.tabs.length === 2);
const g = T.addTab(r.tabs, "group", ["Samantha Guy", "Kevin Doyle", "Samantha Guy"], { "Samantha Guy": "Sam", "Kevin Doyle": "Kevin" });
check("a group: its members once each, titled 👥 Sam, Kevin", g.added && g.id === "g:Samantha Guy|Kevin Doyle" && T.tabTitle(g.tabs[2]) === "👥 Sam, Kevin" && g.tabs[2].members.length === 2, g);
check("…a group of one is refused (two or more); no name = refused", !T.addTab([], "group", ["A", "A"]).id && /two characters or more/.test(T.addTab([], "group", ["A"]).error) && !T.addTab([], "char", []).id);
const c = T.closeTab(g.tabs, "c:Samantha Guy");
check("closeTab: gone; the one before it shows; the main tab never closes", c.tabs.length === 2 && c.next === "main" && T.closeTab(g.tabs, "main").tabs.length === 3 && T.closeTab(g.tabs, "g:Samantha Guy|Kevin Doyle").next === "c:Samantha Guy");
const many = Array.from({ length: 100 }, (_, i) => ({ r: i % 2 ? "assistant" : "user", t: "m" + i, n: i % 2 ? "Kevin Doyle" : "" })).concat([{ r: "user", t: "   " }]);
const k = T.keepMsgs(many);
check("keepMsgs: the last 80, empty ones dropped, roles only user / assistant", k.length === T.MAX_KEEP && k[0].t === "m20" && k[79].t === "m99" && k.every((m) => m.r === "user" || m.r === "assistant"));
const msgs = [{ r: "user", t: "hi all" }, { r: "assistant", t: "Hello Tim", n: "Samantha Guy" }, { r: "assistant", t: "⚠ Kevin has no LLM", n: "Kevin Doyle" }, { r: "assistant", t: "G'day", n: "Kevin Doyle" }];
check("linesOf: a group's room lines (you = \"You\", a character by its name), the ⚠ ones left out", JSON.stringify(T.linesOf(msgs)) === JSON.stringify([{ who: "You", text: "hi all" }, { who: "Samantha Guy", text: "Hello Tim" }, { who: "Kevin Doyle", text: "G'day" }]));
check("turnsOf: a character tab's talk turns (role / content, no ⚠, the last 12)", JSON.stringify(T.turnsOf(msgs.slice(0, 2))) === JSON.stringify([{ role: "user", content: "hi all" }, { role: "assistant", content: "Hello Tim" }]) && T.turnsOf(many).length === 12);

const CT = rd("ext", "chatdock", "chattabs.js"), IX = rd("static", "index.html"), IN = rd("ext", "promptdock", "ptinitiative.js"), AS = rd("ext", "promptdock", "ptassistant.js"), PT = rd("ext", "promptdock", "pttalk.js");
check("the chat docker loads chattabs.js", JSON.parse(rd("ext", "chatdock", "ext.json")).scripts.includes("chattabs.js"));
check("chatAdd: into the tab it belongs to (H3ChatTabs.sink), each bubble keeps its words + who (_raw / _who), …thinking marked",
  /box = window\.H3ChatTabs && H3ChatTabs\.sink \? H3ChatTabs\.sink\(text\) : null;/.test(IX) && /el\._raw = String\(text == null \? "" : text\);/.test(IX) && /\(text === "…thinking" \? " thinkmsg" : ""\)/.test(IX));
check("chatSend: pinned to the tab it was sent from; a 👥 group tab -> groupSend; the project's chat reloads only for the 💬 Chat tab",
  /chatBusy = true;\n  if \(window\.H3ChatTabs && H3ChatTabs\.pin\) H3ChatTabs\.pin\(\);/.test(IX) && /if \(window\.H3ChatTabs && H3ChatTabs\.group && H3ChatTabs\.group\(\)\) \{ think\.remove\(\); await H3ChatTabs\.groupSend\(t\); return; \}/.test(IX)
  && IX.indexOf("H3ChatTabs.groupSend(t)") < IX.indexOf("H3Talk.route(t)") && /if \(note && !note\.textContent && !tabbed\) loadChat\(\);/.test(IX) && /async function loadChat\(\) \{\n  if \(window\.H3ChatTabs && H3ChatTabs\.toMain\) H3ChatTabs\.toMain\(\);/.test(IX));
check("a group tab: no ↻ Retry / ⧉ Copy under your lines (a talk is a talk)", /\|\| !!\(window\.H3ChatTabs && H3ChatTabs\.group && H3ChatTabs\.group\(\)\);/.test(IX));
check("a character writing first (💌 / ☀) and Sam after a card go into its tab (addTo)", /root\.H3ChatTabs\.addTo\(name, "assistant", text\)/.test(IN) && /root\.H3ChatTabs\.addTo\(who, "assistant", line\)/.test(AS));
check("…its tab opens WITHOUT taking you from yours (open(…, false)); talking to it brings its tab forward (H3Talk.set hooked; pttalk's 🗣 and 💬 go through H3Talk.set)",
  /const id = open\("char", \[n\], false\);/.test(CT) && /if \(name\) open\("char", \[name\], true\);/.test(CT) && /\(root\.H3Talk && root\.H3Talk\.set \? root\.H3Talk\.set : set\)\(name\);/.test(PT) && /s\.addEventListener\("change", \(\) => \(root\.H3Talk && root\.H3Talk\.set \? root\.H3Talk\.set : set\)\(s\.value\)\)/.test(PT));
check("a group turn: POST /api/rooms/turn for each member in order, your line said once (the first), each hearing the others", /for \(const m of t\.members\)/.test(CT) && /"\/api\/rooms\/turn"/.test(CT) && /say: first \? \[text\] : \[\], speaker: m/.test(CT) && /lines\.push\(\{ who: m, text: j\.reply \}\)/.test(CT));
check("🧹 / 🆕 in a character or group tab clear that tab only", /for \(const id of \["chatClear", "chatNew"\]\) \{ const b = \$\(id\); if \(b\) b\.addEventListener\("click", clearTab, true\); \}/.test(CT) && /e\.stopImmediatePropagation\(\)/.test(CT));
check("every script touched parses (a stray // once swallowed a line of ptassistant.js)", [CT, IN, AS, PT].every((src) => { try { new Function(src); return true; } catch (e) { return false; } }));
check("no window.prompt / confirm", !/window\.(prompt|confirm)\(|[^.\w]prompt\(|[^.\w]confirm\(/.test(CT));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
