"use strict";
/**
 * hfNoLink.js — Hugging Face downloads on Windows without symlinks (3.18.1).
 *
 * Tim's log (✍ Continue, the music-medium-800k model): "OSError: [WinError 1314] A required privilege is not held by the
 * client" from huggingface_hub's _create_symlink. Windows lets a program make symlinks only with Developer Mode on or as an
 * administrator. huggingface_hub tests for that and copies instead - but its older versions mark the folder "symlinks work"
 * BEFORE the test finishes, so with several files downloading at once (snapshot_download's threads) one thread still tries a
 * symlink and the whole download fails (the small model got through by luck; newer versions fixed the race).
 *
 *   env(base)   base + HF_HUB_DISABLE_SYMLINKS=1 (newer huggingface_hub: never try) + HF_HUB_DISABLE_SYMLINKS_WARNING=1
 *   wrap(code)  the download code with a short preamble that, on Windows, makes every huggingface_hub version answer "no
 *               symlinks here" (file_download.are_symlinks_supported -> False) - files are copied / moved into place instead
 *   PRE         that preamble
 * Pure (Node: scripts/test-31801.js; the preamble itself: scripts/test-hfnolink-31801.py).
 */
const PRE = [
  "import os as _h3os",
  "if _h3os.name == 'nt':",
  "    try:",
  "        import huggingface_hub.file_download as _h3fd",
  "        _h3fd.are_symlinks_supported = lambda *a, **k: False   # bitGen: copy, never symlink (WinError 1314)",
  "    except Exception:",
  "        pass",
  "",
].join("\n");

const wrap = (code) => (String(code || "").startsWith(PRE) ? String(code) : PRE + String(code || ""));
function env(base) {
  return Object.assign({}, base || process.env, { HF_HUB_DISABLE_SYMLINKS: "1", HF_HUB_DISABLE_SYMLINKS_WARNING: "1" });
}

module.exports = { PRE, wrap, env };
