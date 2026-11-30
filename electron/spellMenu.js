// bitGen Studio — 3.46.0: right-click a misspelt word in the app window -> the dictionary's suggestions.
//
// Chromium underlines misspelt words in any text box with spellcheck on (the image editor's typing box, the document
// editor); Electron uses the system's own spell checker on Windows and macOS (offline - nothing downloaded). Electron
// shows no menu by itself, so this one appears ONLY on a misspelt word: up to 6 suggestions, "Add to dictionary".
// Everywhere else the page's own right-click menus are untouched.
// Pure part (Node: scripts/test-ie34600.js): items(params) -> [{label, kind: "replace" | "add" | "none", word}].
"use strict";

function items(params) {
  const p = params || {};
  if (!p.misspelledWord || p.isEditable === false) return [];
  const out = (p.dictionarySuggestions || []).slice(0, 6).map((w) => ({ label: w, kind: "replace", word: w }));
  if (!out.length) out.push({ label: "No suggestions", kind: "none" });
  out.push({ label: `Add "${p.misspelledWord}" to dictionary`, kind: "add", word: p.misspelledWord });
  return out;
}

function attach(webContents, Menu) {
  if (!webContents || !Menu) return;
  webContents.on("context-menu", (_e, params) => {
    const list = items(params); if (!list.length) return;
    const tpl = [];
    list.forEach((it) => {
      if (it.kind === "add") tpl.push({ type: "separator" });
      tpl.push({
        label: it.label, enabled: it.kind !== "none",
        click: () => {
          if (it.kind === "replace") webContents.replaceMisspelling(it.word);
          else if (it.kind === "add") webContents.session.addWordToSpellCheckerDictionary(it.word);
        },
      });
    });
    Menu.buildFromTemplate(tpl).popup();
  });
}

module.exports = { items, attach };
