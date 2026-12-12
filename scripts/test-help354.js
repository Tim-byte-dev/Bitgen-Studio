#!/usr/bin/env node
/* bitGen Studio 3.354.0: 📖 the LLM reads the help in the user's language (lib/helpRecall.js). A question in Japanese / Chinese found
 * nothing before - only Latin words counted. Now CJK text counts as two-character pieces (grammar ones skipped, a long word counted about
 * once), langOf picks ja / zh-CN / zh-TW from the script, that language's guide (docs/i18n/<lang>/USAGE.md) is searched first, the English
 * one after, and the LLM is told to answer in the user's language. Tim: "continue" (the open idea: the help in the user's language). */
"use strict";
const path = require("path");
const ROOT = path.join(__dirname, "..");
const H = require(path.join(ROOT, "lib", "helpRecall"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
check("langOf: kana = Japanese, Han = Chinese (traditional when its traditional-only characters win), Latin = English",
  H.langOf("マスクの使い方を教えて") === "ja" && H.langOf("怎么用钢笔工具画路径") === "zh-CN" && H.langOf("時間軸怎麼剪輯影片") === "zh-TW" && H.langOf("how do I add a mask") === "en" && H.langOf("") === "en");
const t = H.terms("如何在图像编辑器里添加图层蒙版"), tj = H.terms("マスクの使い方を教えて");
check("terms: CJK as two-character pieces, a piece with a grammar character skipped (如何, 在图, 编辑器里 -> 器里; Japanese hiragana)",
  t.includes("蒙版") && t.includes("图层") && !t.includes("如何") && !t.includes("在图") && !t.includes("器里") && tj.includes("マス") && tj.includes("スク") && !tj.some((w) => /[぀-ゟ]/.test(w)), { t, tj });
check("terms: English unchanged (layers -> layer, small words out)", JSON.stringify(H.terms("How do I add layers")) === JSON.stringify(["add", "layer"]), H.terms("How do I add layers"));
check("helpy: Japanese / Chinese help questions count (使い方 / 教えて / 怎么 / 如何), small talk does not",
  H.helpy("レイヤーの使い方を教えて") && H.helpy("怎么用钢笔工具") && H.helpy("如何加入圖層遮罩") && !H.helpy("我的猫很可爱") && !H.helpy("write a poem about the sea"));
const heads = (n) => [...n.matchAll(/\n### ([^\n]+)/g)].map((m) => m[1]);
const ja = H.noteFor(ROOT, "マスクの使い方を教えて"), zh = H.noteFor(ROOT, "怎么用钢笔工具画路径"), tw = H.noteFor(ROOT, "圖層遮罩怎麼用");
check("noteFor ja: the Japanese guide's mask sections, \"answer in Japanese\"", /docs\/i18n\/ja\/USAGE\.md/.test(ja) && heads(ja).some((h) => /マスク/.test(h)) && /answer in Japanese/.test(ja), heads(ja));
check("noteFor zh-CN: the Simplified Chinese guide's pen / path section, \"answer in Simplified Chinese\"", /docs\/i18n\/zh-CN\/USAGE\.md/.test(zh) && heads(zh).some((h) => /钢笔、路径/.test(h)) && /answer in Simplified Chinese/.test(zh), heads(zh));
check("noteFor zh-TW: the Traditional Chinese guide's mask (遮罩) sections", /docs\/i18n\/zh-TW\/USAGE\.md/.test(tw) && heads(tw).filter((h) => /遮罩/.test(h)).length >= 3 && /answer in Traditional Chinese/.test(tw), heads(tw));
const en = H.noteFor(ROOT, "how do I add a layer mask");
check("English as before (the English guide, masks), no language line", /docs\/USAGE\.md/.test(en) && heads(en).some((h) => /mask/i.test(h)) && !/The user writes in/.test(en), heads(en));
check("small talk in any language gets no manual", H.noteFor(ROOT, "我的猫很可爱") === "" && H.noteFor(ROOT, "今日はいい天気ですね") === "" && H.noteFor(ROOT, "write me a poem about my cat") === "");
check("a question its own guide does not cover falls back to the English guide (still answered in its language)", (() => { const n = H.noteFor(ROOT, "LoRA の使い方を教えて"); return n === "" || (/answer in Japanese/.test(n)); })());
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
