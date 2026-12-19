/* bitGen Studio — scripts/bgikeep.js (3.458.0): for the UI tests that design something - since 3.458.0 every designed piece is kept as a .bgi
 * in the open project's bgi folder (ext/imageeditdock/pcdesign.js keep). snap() before, put() after: the .bgi files the test made go again.
 *   const K = await require("./bgikeep").snap(URL_);  …  K.put(); */
"use strict";
const fs = require("fs"), path = require("path");
async function snap(url) {
  let cur = "default"; try { cur = (await (await fetch(String(url || "http://127.0.0.1:8311/").replace(/\/?$/, "/") + "api/projects")).json()).current || "default"; } catch (e) { /* default */ }
  const dir = path.join(require("../lib/core.js").projDir(cur), "bgi");
  const before = new Set((() => { try { return fs.readdirSync(dir); } catch (e) { return []; } })());
  return { dir, put() { try { for (const n of fs.readdirSync(dir)) if (!before.has(n) && /\.bgi$/i.test(n)) fs.unlinkSync(path.join(dir, n)); } catch (e) { /* none */ } } };
}
module.exports = { snap };
