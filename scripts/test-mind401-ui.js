#!/usr/bin/env node
/* bitGen Studio 3.401.0 against the RUNNING app (+ a real browser): 🧠 THE THESIS PARTS IN THE CHARACTER EDITOR, clicked through. Tim (16
 * Dec, verbatim): "add all the bitgen thesis parts of the character to the character editor, assets,wardrobe,knowledge,history,fantasies,
 * mistakes,goals" + "only sam can know my location and have access to maps as well. nobody else has the info". A character of the test's
 * own (a day of talk in its history); its card -> the editor:
 *   🎒 Assets: ＋ Add "Ute" | "white Hilux" (leaving the box saves it - ✓ saved) -> the file has it; ✕ removes it
 *   ✏ Mistakes: "never sees your mail" line; a correction typed in two boxes (tab between keeps the focus - no re-draw) -> the file
 *   👗 Wardrobe: its words above the clothing pictures · 🎯 Goals: goals, hopes, ambition · 💭 Fantasies · 🧠 More notes: instructions (text)
 *   📚 Knowledge: ＋ add -> listed, ✎ edit -> changed, ✕ (asked twice) -> gone
 *   🕘 History: the day listed and read, 🔍 "black dog" finds it, 🗑 Forget (asked twice) -> gone
 *   a new character (not saved yet): "Save the character first"
 * The character is removed at the end. SHOT=/tmp writes mind401.png. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const NAME = "UI401 Kevin";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
  Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
  const dir = M.mindDir(NAME);
  M.remember(dir, "Kevin", "remember the black dog in the rain?", "Oh yes, by the bus stop.", new Date(2026, 11, 10, 9, 0));
  const file = (f) => { try { return fs.readFileSync(path.join(dir, f), "utf8"); } catch (e) { return ""; } };
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const ev = (f, a) => p.evaluate(f, a);
  const tab = async (id) => { await p.locator(`#chDlg .chtabbtn[data-chtab="${id}"]`).click(); };
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CharMind && window.bgCharacters, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("videodock"); if (d.classList.contains("dockgone")) toggleDockGone("videodock", "tV"); if (d.classList.contains("collapsed")) toggleCollapse("videodock"); });
    await ev(() => window.bgCharacters.refresh());
    await p.waitForFunction((n) => !!document.querySelector(`#chList .chcard[data-name="${n}"]`), NAME, { timeout: 8000 });
    await ev((n) => document.querySelector(`#chList .chcard[data-name="${n}"]`).click(), NAME);
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 });
    const tabs = await ev(() => [...document.querySelectorAll("#chDlg .chtabbtn")].map((x) => x.textContent.trim()));
    check("the editor's tabs: 👗 Wardrobe (was Clothing), 🎒 Assets, 🎯 Goals, 💭 Fantasies, ✏ Mistakes, 📚 Knowledge, 🕘 History, 🧠 More notes",
      ["👗 Wardrobe", "🎒 Assets", "🎯 Goals", "💭 Fantasies", "✏ Mistakes", "📚 Knowledge", "🕘 History", "🧠 More notes"].every((t) => tabs.includes(t)) && !tabs.includes("Clothing"), tabs);
    // 🎒 Assets
    await tab("chTabAssets");
    await p.waitForSelector("#chTabAssets .mindnote .mindadd", { timeout: 5000 });
    await p.click("#chTabAssets .mindadd");
    await p.locator("#chTabAssets .mindrow .mindt").last().fill("Ute");
    await p.keyboard.press("Tab");
    const focusD = await ev(() => document.activeElement && document.activeElement.classList.contains("mindd"));
    await p.keyboard.type("white Hilux"); await p.keyboard.press("Tab");
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabAssets .mindsaved").textContent), null, { timeout: 5000 });
    await p.waitForTimeout(300);
    const a1 = file("assets.info");
    check("🎒 Assets: ＋ Add, type, Tab (the focus stays on the next box), Tab - ✓ saved; the file has \"Ute | white Hilux | <today>\"", focusD && /\nUte \| white Hilux \| \d{4}-\d{2}-\d{2}\n/.test(a1), { focusD, a1 });
    await p.click("#chTabAssets .mindrow .mindrm");
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabAssets .mindsaved").textContent) && !document.querySelector("#chTabAssets .mindrow"), null, { timeout: 5000 });
    await p.waitForTimeout(200);
    check("…✕ removes it from the file", !/Ute/.test(file("assets.info")));
    // ✏ Mistakes
    await tab("chTabMistakes");
    await p.waitForSelector("#chTabMistakes .mindadd", { timeout: 5000 });
    const ml = await ev(() => document.querySelector("#chTabMistakes .mindmail").textContent);
    await p.click("#chTabMistakes .mindadd");
    await p.locator("#chTabMistakes .mindt").last().fill("Said the board meets on Mondays"); await p.keyboard.press("Tab"); await p.keyboard.type("It meets on Tuesdays"); await p.keyboard.press("Tab");
    await p.waitForFunction(() => /✓ saved/.test(document.querySelector("#chTabMistakes .mindsaved").textContent), null, { timeout: 5000 });
    await p.waitForTimeout(300);
    const ph = await ev(() => [document.querySelector("#chTabMistakes .mindt").placeholder, document.querySelector("#chTabMistakes .mindd").placeholder]);
    check("✏ Mistakes: \"what they got wrong\" | \"what is right\" -> mistakes.info; it says this character never sees your mail or calendar (only Sam)",
      ph.join() === "what they got wrong,what is right" && /Said the board meets on Mondays \| It meets on Tuesdays \| /.test(file("mistakes.info")) && /never sees your mail or calendar - only your assistant \(Sam\)/.test(ml), { ph, ml, f: file("mistakes.info") });
    // 👗 / 🎯 / 💭 / 🧠
    await tab("chTabClothing");
    await p.waitForSelector("#chMindWardrobe .mindnote", { timeout: 5000 });
    const w = await ev(() => ({ label: document.querySelector("#chMindWardrobe .mindnote b").textContent, above: !!(document.getElementById("chMindWardrobe").compareDocumentPosition(document.getElementById("chClothList")) & Node.DOCUMENT_POSITION_FOLLOWING) }));
    await tab("chTabGoals"); await p.waitForSelector("#chTabGoals .mindnote", { timeout: 5000 });
    const g = await ev(() => [...document.querySelectorAll("#chTabGoals .mindnote b")].map((x) => x.textContent));
    await tab("chTabFantasies"); await p.waitForSelector("#chTabFantasies .mindnote", { timeout: 5000 });
    await tab("chTabMore"); await p.waitForSelector("#chTabMore .mindraw", { timeout: 5000 });
    await p.locator("#chTabMore .mindraw").fill("Speak plainly."); await p.locator("#chTabMore .mindraw").press("Tab");
    await p.waitForTimeout(600);
    const more = await ev(() => [...document.querySelectorAll("#chTabMore .mindnote b")].map((x) => x.textContent));
    check("👗 Wardrobe's words sit above the clothing pictures; 🎯 Goals, Hopes, Ambition; 💭 Fantasies; 🧠 More: Instructions (free text - saved) + the other notes (Places moved to 🏠 Home & places in 3.418.0)",
      w.label === "Wardrobe" && w.above && g.join() === "Goals,Hopes,Ambition" && more[0] === "Instructions" && !more.includes("Places") && more.includes("Family") && more.includes("About you") && file("instructions.gen") === "Speak plainly.\n", { w, g, more, ins: file("instructions.gen") });
    // 📚 Knowledge
    await tab("chTabKnowledge"); await p.waitForSelector("#chTabKnowledge .mindkgo", { timeout: 5000 });
    await p.fill("#chTabKnowledge .mindktopic", "work"); await p.fill("#chTabKnowledge .mindktext", "The workshop opens at 7 am on weekdays."); await p.click("#chTabKnowledge .mindkgo");
    await p.waitForSelector("#chTabKnowledge .mindk", { timeout: 5000 });
    const k1 = await ev(() => document.querySelector("#chTabKnowledge .mindklist").textContent);
    await p.click("#chTabKnowledge .mindk .mindked"); await p.fill("#chTabKnowledge .mindktext2", "The workshop opens at 6:30 am on weekdays."); await p.click("#chTabKnowledge .mindksave");
    await p.waitForFunction(() => /6:30/.test(document.querySelector("#chTabKnowledge .mindklist").textContent), null, { timeout: 5000 });
    await p.click("#chTabKnowledge .mindk .mindkrm");
    const sure = await ev(() => document.querySelector("#chTabKnowledge .mindk .mindkrm").textContent);
    await p.click("#chTabKnowledge .mindk .mindkrm");
    await p.waitForFunction(() => !document.querySelector("#chTabKnowledge .mindk"), null, { timeout: 5000 });
    check("📚 Knowledge: ＋ add (listed with its topic), ✎ edit (6:30 now), ✕ asks \"Sure?\" then it is gone", /work/.test(k1) && /7 am/.test(k1) && sure === "✕ Sure?");
    // 🕘 History
    await tab("chTabHistory"); await p.waitForSelector("#chTabHistory .mindhday", { timeout: 5000 });
    await p.waitForFunction(() => /bus stop/.test(document.querySelector("#chTabHistory .mindhread").textContent), null, { timeout: 5000 });
    await p.fill("#chTabHistory .mindhq", "black dog");
    await p.waitForSelector("#chTabHistory .mindhit", { timeout: 5000 });
    const hit = await ev(() => document.querySelector("#chTabHistory .mindhit").textContent);
    if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, "mind401.png") });
    await p.click("#chTabHistory .mindforget"); await p.click("#chTabHistory .mindforget");
    await p.waitForFunction(() => !document.querySelector("#chTabHistory .mindhday"), null, { timeout: 5000 });
    check("🕘 History: the day listed and read (\"by the bus stop\"), 🔍 \"black dog\" finds the moment, 🗑 Forget (asked twice) - gone, never recalled", /2026-12-10/.test(hit) && /black dog/.test(hit) && !M.historyDays(dir).length);
    // a new character
    await ev(() => document.getElementById("chDlg").close());
    await ev(() => { const b2 = document.getElementById("chNew") || [...document.querySelectorAll("#videodock button")].find((x) => /＋|New character|Add character/i.test(x.textContent)); if (b2) b2.click(); });
    await p.waitForFunction(() => document.getElementById("chDlg").open, null, { timeout: 5000 }).catch(() => {});
    if (await ev(() => document.getElementById("chDlg").open && !document.getElementById("chName").readOnly)) {
      await tab("chTabAssets");
      check("a character not saved yet: \"Save the character first\"", /Save the character first/.test(await ev(() => document.getElementById("chTabAssets").textContent)));
      await ev(() => document.getElementById("chDlg").close());
    } else check("a character not saved yet: the new-character dialog opened", false, "no ＋ new character button found");
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
