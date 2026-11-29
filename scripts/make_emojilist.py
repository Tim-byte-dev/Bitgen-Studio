#!/usr/bin/env python3
"""bitGen Studio — scripts/make_emojilist.py (3.29.0): static/emojilist.js from Unicode's emoji-test.txt.

    python3 scripts/make_emojilist.py <emoji-test.txt> [out.js]     (default static/emojilist.js)

emoji-test.txt is Unicode's own data (UTS #51 - https://unicode.org/Public/emoji/<ver>/emoji-test.txt, or
github.com/unicode-org/unicodetools data/emoji/<ver>/emoji-test.txt). Kept: the fully-qualified emoji up to MAX_E
(newer ones are often not in a computer's emoji font yet - they would draw as an empty box), without the skin-tone
variants (one of each; the picture is drawn by the computer's own emoji font - no emoji pictures ship with bitGen).
The names, groups and subgroups are Unicode's (© Unicode, Inc. - free to use under the Unicode terms of use; the notice
goes in the generated file)."""
import json
import re
import sys
from pathlib import Path

MAX_E = 15.0
TONES = re.compile("[\U0001F3FB-\U0001F3FF]")


def parse(text):
    groups, subs, items = [], [], []
    g = s = -1
    ver = ""
    for line in text.splitlines():
        m = re.match(r"#\s*Version:\s*([\d.]+)", line)
        if m:
            ver = m.group(1)
        if line.startswith("# group:"):
            groups.append(line.split(":", 1)[1].strip()); g = len(groups) - 1
            continue
        if line.startswith("# subgroup:"):
            subs.append(line.split(":", 1)[1].strip()); s = len(subs) - 1
            continue
        m = re.match(r"^[0-9A-F ]+;\s*fully-qualified\s*#\s*(\S+)\s+E([\d.]+)\s+(.+)$", line)
        if not m:
            continue
        ch, e, name = m.group(1), float(m.group(2)), m.group(3).strip()
        if e > MAX_E or TONES.search(ch):
            continue
        items.append([ch, name, g, s])
    return ver, groups, subs, items


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(2)
    src = Path(sys.argv[1]); out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "static" / "emojilist.js"
    ver, groups, subs, items = parse(src.read_text(encoding="utf-8"))
    if not items:
        sys.exit("no emoji found in " + str(src))
    body = json.dumps({"v": ver, "maxE": MAX_E, "groups": groups, "subs": subs, "list": items}, ensure_ascii=False, separators=(",", ":"))
    out.write_text(
        "/* bitGen Studio — static/emojilist.js (3.29.0, made by scripts/make_emojilist.py - do not edit): the emoji the 😀\n"
        " * library lists, with their names, groups and subgroups, window.H3EmojiList = {v, maxE, groups, subs, list: [[emoji,\n"
        " * name, group, subgroup]]}. From Unicode's emoji-test.txt " + ver + " (fully-qualified, up to Emoji " + str(MAX_E) + ", no\n"
        " * skin-tone variants). Data © Unicode, Inc. - used under the Unicode terms of use (https://www.unicode.org/terms_of_use.html).\n"
        " * The pictures are drawn by the computer's own emoji font: no emoji artwork ships with bitGen. */\n"
        "(function (root) { var d = " + body + "; if (typeof module === \"object\" && module.exports) module.exports = d; else root.H3EmojiList = d; })"
        "(typeof window !== \"undefined\" ? window : globalThis);\n", encoding="utf-8")
    print(json.dumps({"version": ver, "emoji": len(items), "groups": len(groups), "subgroups": len(subs), "out": str(out), "bytes": out.stat().st_size}))


if __name__ == "__main__":
    main()
