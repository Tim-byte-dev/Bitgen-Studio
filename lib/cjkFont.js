// bitGen Studio — lib/cjkFont.js (3.316.0): a CHINESE / JAPANESE FONT FILE on this computer - for the Sketcher drawing's .pdf
// (ext/pushpulldock/ppdrawout.js embeds the glyphs a sheet uses when a text is outside Helvetica's Western set, e.g. a solid
// named in Chinese). Tim: "In the .pdf, Chinese or Japanese characters in a solid's name show as "?" ... can you fix these".
//
//   KNOWN            the usual CJK font files by name - Windows (Microsoft YaHei, SimHei, DengXian, SimSun, JhengHei, Yu Gothic,
//                    Meiryo, MS Gothic), macOS (PingFang, Hiragino, STHeiti), Linux (Noto Sans CJK, WenQuanYi, IPA, Droid)
//   rank(names, lang)   pure: the files found, best first for the language (ja: the Japanese ones first, else the Chinese
//                    ones; zh-TW: the Traditional ones before the Simplified) -> [name]
//   list(lang)       [{file, name}] - the system's font folders (lib/fontFiles dirs: Windows Fonts + the user's, macOS, Linux,
//                    <install>/fonts) searched 4 folders deep, cached a minute
// The page asks GET /api/fonts/cjk/list?lang= then GET /api/fonts/cjk?lang=&i= (routes/fonts.js) and keeps the first face that
// has every character it needs (a .ttc holds several faces - fontkit picks).
"use strict";
const fs = require("fs");
const path = require("path");
const fontFiles = require("./fontFiles");

const JA = ["yugothm.ttc", "yugothr.ttc", "yugothb.ttc", "meiryo.ttc", "msgothic.ttc", "notosansjp-regular.otf", "notosansjp-regular.ttf", "notosanscjkjp-regular.otf",
  "ヒラギノ角ゴシック w3.ttc", "hiraginosans.ttc", "osaka.ttf", "ipagp.ttf", "ipag.ttf", "ipaexg.ttf", "takaopgothic.ttf"];
const TW = ["msjh.ttc", "msjh.ttf", "mingliu.ttc", "notosanstc-regular.otf", "notosanstc-regular.ttf", "notosanscjktc-regular.otf"];
const ZH = ["msyh.ttc", "msyh.ttf", "simhei.ttf", "deng.ttf", "simsun.ttc", "notosanssc-regular.otf", "notosanssc-regular.ttf", "notosanscjksc-regular.otf",
  "pingfang.ttc", "hiragino sans gb.ttc", "stheiti light.ttc", "stheiti medium.ttc", "wqy-microhei.ttc", "wqy-zenhei.ttc"];
const ANY = ["notosanscjk-regular.ttc", "notosanscjk-medium.ttc", "notosanscjk-bold.ttc", "droidsansfallbackfull.ttf", "droidsansfallback.ttf", "arial unicode.ttf", "arialuni.ttf"];
const KNOWN = new Set([...JA, ...TW, ...ZH, ...ANY]);

/** the font files found (names, any case), best first for lang (ja | zh-TW | zh…) -> [name] */
function rank(names, lang) {
  const L = String(lang || "zh").toLowerCase(), order = L.startsWith("ja") ? [JA, ZH, TW, ANY] : L === "zh-tw" || L === "zh-hk" ? [TW, ZH, ANY, JA] : [ZH, TW, ANY, JA];
  const want = [].concat(...order), by = new Map();
  (names || []).forEach((n) => { const k = String(n).toLowerCase(); if (KNOWN.has(k) && !by.has(k)) by.set(k, n); });
  return want.filter((k) => by.has(k)).map((k) => by.get(k));
}

let cache = null, cacheAt = 0;
function scan() {
  if (cache && Date.now() - cacheAt < 60000) return cache;
  const found = new Map();
  const walk = (d, depth) => {
    let L; try { L = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    L.forEach((x) => {
      const p = path.join(d, x.name);
      if (x.isDirectory()) { if (depth < 4) walk(p, depth + 1); }
      else if (KNOWN.has(x.name.toLowerCase()) && !found.has(x.name.toLowerCase())) found.set(x.name.toLowerCase(), p);
    });
  };
  fontFiles.dirs().forEach((d) => walk(d, 0));
  cache = found; cacheAt = Date.now();
  return found;
}
/** this computer's CJK font files, best first for lang -> [{file, name}] */
function list(lang) {
  const F = scan();
  return rank([...F.keys()], lang).map((k) => ({ file: F.get(k), name: path.basename(F.get(k)) }));
}
function reset() { cache = null; }

module.exports = { KNOWN, rank, list, reset };
