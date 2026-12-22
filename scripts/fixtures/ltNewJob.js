"use strict";
/** ＋ New job in the 🎓 trainer with the mouse (static/trainnew.js): name, what it learns, the dataset ref (undefined = as offered) */
module.exports = async (p, name, what, ref) => {
  await p.click("#ltNew"); await p.waitForSelector("#tnDlg[open]");
  await p.selectOption("#tnWhat", what || "character"); await p.fill("#tnName", name);
  if (ref !== undefined) await p.selectOption("#tnSet", ref);
  await p.click("#tnGo"); await p.waitForSelector("#tnDlg", { state: "detached" });
};
