// bitGen Studio — lib/helpRecall.js (3.348.0): 📖 THE LLM READS THE HELP. Tim: "do we have a help file in bitgen. give llm access to the
// help file, so when user is looking for help the llm can assist properly".
// The help file is docs/USAGE.md - the guide the 📖 Help window shows and Ctrl+K searches (lib/helpDocs.js). It is ~16 000 lines, far too
// much for a prompt, so it is cut into its "## " / "### " sections (a long one into pieces of ~1600 characters, its heading kept on each),
// and for what the user just said the few pieces that fit best (their words, the heading's words count three times, rare words more than
// common ones) go into the LLM's system message - with the rule to answer from them (the docker, the menu, the button, the steps), and to
// say so instead of inventing a button when they do not cover it.
// Only when it is worth it: a question that sounds like help ("how do I…", "where is…", "what does … do", a docker / menu / setting /
// shortcut …) needs a fair match; anything else a strong one - so a chat about the user's story does not get the manual pasted in.
// Used by: the chat docker (routes/index.js /api/chat), the 💬 LLM chat window (lib/quickChat.js) and a character's own talk
// (lib/characterMind.js - a specialist character can explain the app too).
//   chunks(md) (pure)           [{title, path, text, len}]
//   terms(text) (pure)          the words that count (lower case, no small / common words, a plural "s" off)
//   index(md) (pure)            {chunks, df, n} - each chunk with its own word counts and heading words
//   search(ix, query, k) (pure) [{chunk, score}] best first
//   helpy(query) (pure)         does it sound like a help question
//   noteFor(base, query, {budget, max, lang}) the system-message block ("" when nothing fits well enough); the index kept until USAGE.md changes
// 3.354.0 (Tim: "continue" - the open idea "the help in the user's language"): a question in Japanese / Chinese found nothing before (only
// Latin words counted). Now CJK text counts as overlapping two-character pieces, langOf(text) tells ja / zh-CN / zh-TW from the script, and
// that language's own guide (docs/i18n/<lang>/USAGE.md - the 📖 Help window's translation) is searched first, the English one after (the
// English is newer - some sections are not translated yet); the LLM is told to answer in the user's language either way.
//   langOf(text) (pure)         "ja" | "zh-CN" | "zh-TW" | "en"
"use strict";
const fs = require("fs");
const path = require("path");

const PIECE = 1600, BUDGET = 4800, MAX = 4, MIN_HELPY = 8, MIN_ANY = 24;   // tried on real questions: help ones score 12-50, a story / a poem / a shot 3-18
const STOP = new Set(("the and for are but not you all any can had her was one our out day get has him his how man new now old see two way who did its let put say she too use "
  + "that with have this will your from they know want been good much some time very when come here just like long make many over such take than them well were what "
  + "about would there their which could other into more only also then these thing think where after back being does doing going really should still those because "
  + "yes yeah okay hi hello hey thanks thank please bitgen studio help tell show need way able each every using used use").split(" "));

const CJK1 = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
const CJK_SKIP = /[\u3040-\u309f]|[的了吗呢吧在里裡是和与與把被我你他她它们們这這那哪如何怎么麼什可以能否请請要想用让讓给給个個也都就还還从從到对對上下中时時后後一有没沒会會]/;   // 3.354.0
/** the words that count (pure) */
function terms(text) {
  const out = [];
  for (const m of String(text || "").toLowerCase().matchAll(/[a-z0-9][a-z0-9+#.'-]*[a-z0-9+#]|[a-z0-9]{2,}/g)) {
    let w = m[0].replace(/'s$/, "");
    if (w.length < 3 && !/^\d|^[a-z]\d|^\d[a-z]$/.test(w)) continue;
    if (STOP.has(w)) continue;
    if (w.length > 4 && /[^s]s$/.test(w)) w = w.slice(0, -1);   // layers -> layer
    out.push(w);
  }
  // 3.354.0: Japanese / Chinese - no spaces between words, so each run of CJK characters counts as its overlapping two-character pieces
  // (a piece with a grammar character in it - Chinese 的 / 在 / 如何 …, any Japanese hiragana (particles, endings) - does not count)
  for (const m of String(text || "").matchAll(/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]{2,}/g)) { const r = m[0]; for (let i = 0; i + 1 < r.length; i++) { const b = r.slice(i, i + 2); if (!CJK_SKIP.test(b)) out.push(b); } }
  return out;
}
/** 3.354.0: the language a question is written in, from its script (pure) - kana = Japanese; Han only = Chinese, traditional when its
 *  traditional-only characters outnumber the simplified-only ones */
const SIMP = "这个们么说图层设关开时间视频样样机后发变选择无对应显热边点击输导动态还从过让钮单区页颜帮", TRAD = "這個們麼說圖層設關開時間視頻樣機後發變選擇無對應顯熱邊點擊輸導動態還從過讓鈕單區頁顏幫";
function langOf(text) {
  const t = String(text || "");
  if (/[\u3040-\u30ff]/.test(t)) return "ja";
  if (!/[\u3400-\u9fff]/.test(t)) return "en";
  let s = 0, tr = 0; for (const ch of t) { if (SIMP.includes(ch)) s++; else if (TRAD.includes(ch)) tr++; }
  return tr > s ? "zh-TW" : "zh-CN";
}
const LANGNAME = { ja: "Japanese", "zh-CN": "Simplified Chinese", "zh-TW": "Traditional Chinese" };
const clean = (s) => String(s || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/<[^>]+>/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
/** USAGE.md -> its "## " / "### " sections, a long one in pieces (pure) */
function chunks(md) {
  const out = []; let h2 = "", h3 = "", buf = [];
  const flush = () => {
    const body = clean(buf.join("\n")).replace(/\n{3,}/g, "\n\n").trim(); buf = [];
    const title = (h3 || h2).replace(/[*`]/g, "").trim(); if (!body || !title) return;
    const p = title;                                                         // its own heading (the "## " above a "### " is often only a release's name)
    let cur = "";
    for (const para of body.split(/\n\s*\n/)) {
      if (cur && cur.length + para.length > PIECE) { out.push({ title, path: p, text: cur.trim(), len: cur.length }); cur = ""; }
      cur += (cur ? "\n\n" : "") + (para.length > PIECE * 1.5 ? para.slice(0, PIECE * 1.5) + " …" : para);
    }
    if (cur.trim()) out.push({ title, path: p, text: cur.trim(), len: cur.length });
  };
  for (const line of String(md || "").split(/\r?\n/)) {
    const a = /^##\s+(.+?)\s*$/.exec(line), b = /^###\s+(.+?)\s*$/.exec(line);
    if (a && !/^###/.test(line)) { flush(); h2 = a[1]; h3 = ""; continue; }
    if (b && !/^####/.test(line)) { flush(); h3 = b[1]; continue; }
    if (/^!\[[^\]]*\]\([^)]*\)\s*$/.test(line)) continue;
    buf.push(line);
  }
  flush();
  return out;
}
/** the search index (pure) */
function index(md) { return indexChunks(chunks(md)); }
/** 3.408.0: the index of some chunks only (lib/toolGuide.js - Kevin's image editor / Sketcher / timeline part of the guide) (pure) */
function indexChunks(cs0) {
  const cs = cs0 || [], df = new Map();
  for (const c of cs) {
    c.tf = new Map(); for (const w of terms(c.text)) c.tf.set(w, (c.tf.get(w) || 0) + 1);
    c.head = new Set(terms(c.path));
    for (const w of new Set([...c.tf.keys(), ...c.head])) df.set(w, (df.get(w) || 0) + 1);
  }
  return { chunks: cs, df, n: cs.length };
}
/** the pieces that fit a query best (pure) */
function search(ix, query, k) {
  const q = [...new Set(terms(query))]; if (!q.length || !ix || !ix.n) return [];
  // 3.354.0: a CJK piece that carries on the one before it (图像 -> 像编 -> 编辑 …) is the same word again - it counts a third when both are in the chunk
  const chain = q.map((w, i) => i > 0 && CJK1.test(w) && CJK1.test(q[i - 1]) && q[i - 1][1] === w[0]);
  const idf = (w) => Math.log(1 + ix.n / (ix.df.get(w) || 0.5));
  const res = [];
  for (const c of ix.chunks) {
    let s = 0, hit = 0, run = [];
    const end = () => { if (run.length) { run.sort((x, y) => y - x); s += run[0] + run.slice(1).reduce((t, v) => t + v / 3, 0); run = []; } };   // 3.354.0: the strongest piece of a word in full, its other pieces a third
    for (let i = 0; i < q.length; i++) {
      const w = q[i], tf = c.tf.get(w) || 0, h = c.head.has(w); if (!tf && !h) { end(); continue; }
      if (!chain[i]) end();
      hit++; run.push(idf(w) * ((h ? (CJK1.test(w) ? 1 : 3) : 0) + Math.min(3, tf)));   // 3.354.0: a CJK piece in a heading x1 (a long word is several pieces already)
    }
    end();
    if (!s) continue;
    s *= (0.6 + 0.4 * (hit / q.length)) / (1 + Math.log(1 + c.len / 1200) * 0.3);
    res.push({ chunk: c, score: s });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, k || MAX);
}
const HELPY = /\b(how\s+(do|can|to|does|would|should)|why\s+(is|does|do|won'?t|can'?t|isn'?t)|where\s+(is|are|do|can|does)|what\s+(is|does|are|do)|which\s+(button|menu|docker|tool)|help|can\s+i|is\s+there|tutorial|guide|explain|shortcut|hotkey|button|menu|docker|setting|option|tool|panel|feature|install|doesn'?t\s+work|not\s+working|bitgen)\b/i;
const HELPY_CJK = /如何|怎么|怎麼|怎样|怎樣|在哪|哪里|哪裡|什么|什麼|能否|方法|教程|按钮|按鈕|菜单|選單|设置|設定|使い方|どうやって|どうすれば|どこ|ボタン|メニュー|ヘルプ|教えて|とは|できます/;   // 3.354.0 (no \b next to CJK)
const helpy = (q) => HELPY.test(String(q || "")) || HELPY_CJK.test(String(q || ""));
const CACHE = new Map();   // 3.354.0: one index per language's guide
function ixOf(base, lang) {
  const f = !lang || lang === "en" ? path.join(base, "docs", "USAGE.md") : path.join(base, "docs", "i18n", lang, "USAGE.md");
  let key = ""; try { const st = fs.statSync(f); key = st.mtimeMs + ":" + st.size; } catch (e) { return null; }
  const c = CACHE.get(f); if (c && c.key === key) return c.ix;
  let md = ""; try { md = fs.readFileSync(f, "utf8"); } catch (e) { return null; }
  const ix = index(md); CACHE.set(f, { key, ix }); return ix;
}
/** the system-message block for this query ("" = nothing fits well enough) */
function noteFor(base, query, o) {
  const opt = o || {}, q = String(query || "").slice(0, 2000); if (!q.trim()) return "";
  const lang = opt.lang && LANGNAME[opt.lang] ? opt.lang : langOf(q), min = helpy(q) ? MIN_HELPY : MIN_ANY;
  let hits = [], from = "docs/USAGE.md";
  if (lang !== "en") { const lx = ixOf(base, lang); hits = lx ? search(lx, q, opt.max || MAX) : []; from = `docs/i18n/${lang}/USAGE.md`; }   // 3.354.0: its own guide first
  if (!hits.length || hits[0].score < min) { const ix = ixOf(base); hits = ix ? search(ix, q, opt.max || MAX) : []; from = "docs/USAGE.md"; }
  if (!hits.length || hits[0].score < min) return "";
  const keep = hits.filter((h) => h.score >= Math.max(min * 0.6, hits[0].score * 0.35));
  let left = opt.budget || BUDGET; const parts = [];
  for (const h of keep) { if (left < 300) break; const t = h.chunk.text.slice(0, left); parts.push(`### ${h.chunk.path}\n${t}`); left -= t.length + h.chunk.path.length + 6; }
  return `\n\nBITGEN STUDIO'S GUIDE - excerpts from the app's own Help (${from}, the 📖 Help window; Ctrl+K searches it) that fit what the user just said. `
    + "When they ask how to do something in bitGen Studio, answer from these: name the docker, the menu or the button, give the steps and the shortcut. "
    + "If the excerpts do not cover it, say you are not sure and point them to 📖 Help - never invent a button, a menu, a setting or a shortcut."
    + (lang !== "en" ? ` The user writes in ${LANGNAME[lang]}: answer in ${LANGNAME[lang]} (keep the app's own button and menu names as the excerpts write them).` : "")
    + "\n\n" + parts.join("\n\n");
}
module.exports = { chunks, terms, index, indexChunks, search, helpy, noteFor, langOf, MIN_HELPY, MIN_ANY };
