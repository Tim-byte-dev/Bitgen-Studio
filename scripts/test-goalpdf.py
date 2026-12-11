#!/usr/bin/env python3
"""bitGen Studio — THE GOAL (scripts/make_goal_pdf.py): the essay as a PDF in the house style, in four languages.
Run: python3 scripts/test-goalpdf.py
Tim (verbatim): "can you make it a pdf with the bitgen theme and logo and upload it to the website : The Goal?"
  1. each translation (docs/i18n/<lang>/THE-GOAL.md) has the English's shape: the same Parts and sections, list items,
     table rows and the same links (nothing dropped);
  2. English and Japanese build (to a temp file): a cover + the four Parts, each Part in the PDF's outline, the sources
     linked, the logo drawn on the cover, the CJK bullets in the font;
  3. the shipped docs/bitGen-The-Goal*.pdf exist, one per language.
(zh-TW is made from zh-CN: python3 scripts/i18n-zhtw.py --goal.)"""
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = F = 0


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS: " + name)
    else:
        F += 1
        print("FAIL: " + name + ("" if got is None else " :: %r" % (got,)))


def shape(md):
    """what must match across languages: heading levels in order, list items, table rows, link URLs"""
    lines = md.split("\n")
    return {"heads": [len(m.group(1)) for m in (re.match(r"^(#{1,3})\s", l) for l in lines) if m],
            "items": sum(1 for l in lines if re.match(r"^\s*(-|\d+\.)\s", l)),
            "rows": sum(1 for l in lines if l.startswith("|")),
            "links": re.findall(r"\]\((https?://[^)]+)\)", md)}


LANGS = ["zh-CN", "zh-TW", "ja"]
en_md = open(os.path.join(ROOT, "docs", "THE-GOAL.md"), encoding="utf-8").read()
en = shape(en_md)
check("the English has four Parts and the four sources", en["heads"].count(2) == 4 and len(en["links"]) == 4, en)
check("the English says more than 1,300 releases (not 3,300 - Tim's choice, the changelog's count)",
      "more than 1,300 releases" in en_md and "3,300" not in en_md)
for lg in LANGS:
    p = os.path.join(ROOT, "docs", "i18n", lg, "THE-GOAL.md")
    md = open(p, encoding="utf-8").read() if os.path.exists(p) else ""
    check(f"{lg}: the same Parts, sections, list items, table rows and links as the English", shape(md) == en, shape(md))
    check(f"{lg}: 1,300 carried over", "1,300" in md)
tw = open(os.path.join(ROOT, "docs", "i18n", "zh-TW", "THE-GOAL.md"), encoding="utf-8").read()
check("zh-TW is Traditional (Taiwan's words: 本機, no 本地 / 视频)", "本機" in tw and "本地" not in tw and "视频" not in tw)

try:
    import reportlab  # noqa: F401
    from pypdf import PdfReader
except Exception as e:  # noqa: BLE001
    print("SKIP: reportlab / pypdf are not installed here - the PDF part did not run (%s)" % e)
    print(f"RESULT: {P} passed, {F} failed")
    sys.exit(1 if F else 0)

tmp = tempfile.mkdtemp(prefix="goalpdf_")
for lg in ["en", "ja"]:
    out = os.path.join(tmp, f"goal-{lg}.pdf")
    r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "make_goal_pdf.py")] + ([] if lg == "en" else ["--lang", lg]) + [out],
                       capture_output=True, text=True)
    info = json.loads(r.stdout.strip().split("\n")[-1]) if r.returncode == 0 and r.stdout.strip() else {}
    check(f"{lg}: builds", r.returncode == 0 and os.path.exists(out), r.stderr[-300:])
    if not os.path.exists(out):
        continue
    rd = PdfReader(out)
    check(f"{lg}: four Parts and four sources", info.get("parts") == 4 and info.get("sources") == 4, info)
    outline = [o.title for o in rd.outline if not isinstance(o, list)]
    kids = [o.title for o in (rd.outline[1] if len(rd.outline) > 1 and isinstance(rd.outline[1], list) else []) if not isinstance(o, list)]
    check(f"{lg}: the outline has the cover and every Part + the sources", len(outline) == 1 and len(kids) == 5, (outline, kids))
    uris = set()
    for pg in rd.pages:
        for a in pg.get("/Annots") or []:
            a = a.get_object().get("/A")
            if a and "/URI" in a:
                uris.add(str(a["/URI"]))
    check(f"{lg}: every source linked", uris == set(en["links"]), sorted(uris))
    cover = rd.pages[0]
    xo = cover["/Resources"].get("/XObject") or {}
    check(f"{lg}: the logo on the cover (an image)", any(xo[k].get_object().get("/Subtype") == "/Image" for k in xo), list(xo))
    check(f"{lg}: 5-7 pages (a cover, a page per Part)", 5 <= len(rd.pages) <= 7, len(rd.pages))
    if lg == "ja":
        sys.path.insert(0, os.path.join(ROOT, "scripts"))
        txt = "".join(pg.extract_text() or "" for pg in rd.pages)
        check("ja: Japanese text in the PDF (目標, 第 1 部)", "目標" in txt and "第 1 部" in txt)
src = open(os.path.join(ROOT, "scripts", "make_guide_pdf.py"), encoding="utf-8").read()
check("the CJK font subset carries the list bullet (no empty boxes for • in zh / ja lists)", '"\\u2022' in src)

for lg in ["en"] + LANGS:
    pdf = os.path.join(ROOT, "docs", "bitGen-The-Goal" + ("" if lg == "en" else "-" + lg) + ".pdf")
    md = os.path.join(ROOT, "docs", "THE-GOAL.md") if lg == "en" else os.path.join(ROOT, "docs", "i18n", lg, "THE-GOAL.md")
    check(f"shipped {os.path.basename(pdf)}", os.path.exists(pdf) and os.path.getsize(pdf) > 50000)
print(f"RESULT: {P} passed, {F} failed")
sys.exit(1 if F else 0)
