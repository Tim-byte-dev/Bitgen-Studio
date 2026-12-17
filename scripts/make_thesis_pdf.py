#!/usr/bin/env python3
"""bitGen Studio — THE THESIS (17 Dec 2026): docs/bitGen-The-Thesis.pdf - the thesis rewritten with its modifications: what works,
what is built and still being tested, what is still to do.

Tim (verbatim): "can you rewite the thesis with our modifications with what works and what needs to be done and what is still being
tested and upload it to the website, create a pdf and a page on the site using the bitgen theme"

    python3 scripts/make_thesis_pdf.py [out.pdf]        (default docs/bitGen-The-Thesis.pdf)

The words are docs/THE-THESIS.md. The look is The Goal's (scripts/make_goal_pdf.py - its cover with the logo, header, palette and
fonts, themselves the guide's from scripts/make_guide_pdf.py): imported and pointed at the thesis, nothing copied.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_goal_pdf as GP  # noqa: E402 - The Goal's PDF, the house look

GP.WORDS["en"] = dict(GP.WORDS["en"], title="The Thesis")
GP.src = lambda lang: os.path.join(GP.ROOT, "docs", "THE-THESIS.md")
GP.default_out = lambda lang: os.path.join(GP.ROOT, "docs", "bitGen-The-Thesis.pdf")

if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("-")]
    print(json.dumps(GP.build(a[0] if a else GP.default_out("en"), "en"), ensure_ascii=False))
