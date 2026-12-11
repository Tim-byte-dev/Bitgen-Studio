#!/usr/bin/env python3
"""bitGen Studio — THE GOAL (3.334.x): docs/bitGen-The-Goal.pdf, how bitGen was built and the thesis it is heading back to.

Tim (verbatim): "can you make it a pdf with the bitgen theme and logo and upload it to the website : The Goal?"

    python3 scripts/make_goal_pdf.py [out.pdf]        (default docs/bitGen-The-Goal.pdf)
    python3 scripts/make_goal_pdf.py --lang zh-CN|zh-TW|ja [out.pdf]   (docs/bitGen-The-Goal-<lang>.pdf from
        docs/i18n/<lang>/THE-GOAL.md - zh-TW made from zh-CN by scripts/i18n-zhtw.py --goal; Noto Sans CJK embedded)
    python3 scripts/make_goal_pdf.py --all            all four

The words are docs/THE-GOAL.md (Part 1 how it was set up, Part 2 the original thesis, Part 3 the agent plan, Part 4 what
others learned). The look is the guide's own: the palette, fonts, headings, lists, tables and links all come from
scripts/make_guide_pdf.py (imported, not copied); the cover carries the logo (static/logo-mark.svg, drawn through
rsvg-convert when the machine has it, else static/icon.png). The sources linked in the text are listed again at the end.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_guide_pdf as G  # noqa: E402 - the house PDF style

from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.lib.units import mm  # noqa: E402
from reportlab.lib.utils import ImageReader  # noqa: E402
from reportlab.platypus import BaseDocTemplate, Frame, PageBreak, PageTemplate, Spacer, Table, TableStyle  # noqa: E402
from reportlab.platypus.doctemplate import NextPageTemplate  # noqa: E402

ROOT = G.ROOT
LANGS = ["en", "zh-CN", "zh-TW", "ja"]
# the words the PDF adds around the essay (the essay itself is the Markdown); the version is left off on purpose - the
# essay is not a release document, so the PDF does not go stale with every release
WORDS = {"en": {"title": "The Goal", "sources": "Sources", "date": "%d %B %Y"},
         "zh-CN": {"title": "目标", "sources": "来源", "date": "%Y年%m月%d日"},
         "zh-TW": {"title": "目標", "sources": "來源", "date": "%Y年%m月%d日"},
         "ja": {"title": "目標", "sources": "出典", "date": "%Y年%m月%d日"}}


def src(lang):
    return os.path.join(ROOT, "docs", "THE-GOAL.md") if lang == "en" else os.path.join(ROOT, "docs", "i18n", lang, "THE-GOAL.md")


def default_out(lang):
    return os.path.join(ROOT, "docs", "bitGen-The-Goal" + ("" if lang == "en" else "-" + lang) + ".pdf")


def logo_png(tmp):
    """the logo mark as a picture: the SVG drawn large (crisp on the cover), or the app icon"""
    svg = os.path.join(ROOT, "static", "logo-mark.svg")
    rsvg = shutil.which("rsvg-convert")
    if rsvg and os.path.exists(svg):
        out = os.path.join(tmp, "logo-mark.png")
        try:
            subprocess.run([rsvg, "-w", "1200", svg, "-o", out], check=True, capture_output=True, timeout=60)
            return out
        except (subprocess.SubprocessError, OSError):
            pass
    return os.path.join(ROOT, "static", "icon.png")


def sources(md):
    """every outside link in the text, once, in the order it appears: [(name, url)]"""
    seen, out = set(), []
    for name, url in re.findall(r"\[([^\]]+)\]\((https?://[^)]+)\)", md):
        if url not in seen:
            seen.add(url); out.append((name, url))
    return out


def build(out_path, lang="en"):
    md = open(src(lang), encoding="utf-8").read()
    w = WORDS[lang]
    TITLE = w["title"]
    if lang != "en":
        G.use_cjk(lang, md + json.dumps(w, ensure_ascii=False))
    credits = json.load(open(os.path.join(ROOT, "lib", "credits.json"), encoding="utf-8")).get("credits", [])
    doc_title = re.search(r"^#\s+(.+)$", md, re.M).group(1).strip()
    W, H = A4
    M = 18 * mm
    width = W - 2 * M
    tmp = tempfile.mkdtemp(prefix="goalpdf-")
    logo = logo_png(tmp)
    flow, heads = G.md_flowables(md, os.path.join(ROOT, "docs", "images"), width)
    parts = [(t, k) for lvl, t, k in heads if lvl == 2]

    def deco(c, doc):
        c.saveState()
        c.setFillColor(G.BG); c.rect(0, 0, W, H, fill=1, stroke=0)
        c.setStrokeColor(G.TIGER); c.setLineWidth(1.2); c.line(M, H - 11 * mm, W - M, H - 11 * mm)
        try:
            c.drawImage(ImageReader(logo), M, H - 10.2 * mm, width=7 * mm, height=4.4 * mm, mask="auto", preserveAspectRatio=True)
        except Exception:  # noqa: BLE001 - the header still reads without the little mark
            pass
        c.setFont(G.BOLD, 7.5); c.setFillColor(G.INK); c.drawString(M + 8.5 * mm, H - 9.5 * mm, "bitGen Studio")
        c.setFont(G.FONT, 7.5); c.setFillColor(G.DIM); c.drawRightString(W - M, H - 9.5 * mm, G.drawable(TITLE))
        c.drawCentredString(W / 2, 8 * mm, str(doc.page))
        c.restoreState()

    def cover(c, doc):
        c.saveState()
        c.setFillColor(G.BG); c.rect(0, 0, W, H, fill=1, stroke=0)
        iw, ih = ImageReader(logo).getSize()
        lw = 92 * mm
        lh = lw * ih / iw
        c.drawImage(ImageReader(logo), (W - lw) / 2, H * 0.70, width=lw, height=lh, mask="auto")
        c.setFillColor(G.TIGER); c.rect(0, H * 0.64, W, 5, fill=1, stroke=0)
        c.setFont(G.BOLD, 12); c.setFillColor(G.TIGER); c.drawString(M, H * 0.605, "bitGen Studio")
        c.setFont(G.BOLD, 40); c.setFillColor(G.colors.white); c.drawString(M, H * 0.545, G.drawable(TITLE))
        sub = G.P(G.esc(G.drawable(doc_title)), G.S("cov", fontSize=14.5, leading=19, textColor=G.colors.HexColor("#f2e7d6")))
        _, sh = sub.wrap(width, 60 * mm)
        sub.drawOn(c, M, H * 0.515 - sh)
        y = H * 0.515 - sh - 12 * mm
        for cr in credits:
            c.setFont(G.BOLD, 11); c.setFillColor(G.colors.HexColor("#f2e7d6"))
            c.drawString(M, y, G.drawable(cr["role"] + cr.get("join", " ") + cr["name"])); y -= 16
        y -= 10
        c.setFont(G.FONT, 9); c.setFillColor(G.colors.HexColor("#b9ab95"))
        for t, _k in parts:
            c.drawString(M, y, G.drawable(t)); y -= 14
        c.setFont(G.FONT, 8.5); c.setFillColor(G.DIM)
        c.drawString(M, 16 * mm, f"{date.today().strftime(w['date'])}  ·  tigerart.com.au")
        c.restoreState()

    doc = BaseDocTemplate(out_path, pagesize=A4, leftMargin=M, rightMargin=M, topMargin=15 * mm, bottomMargin=14 * mm,
                          title=f"{TITLE} - {doc_title}", author="Tim Paul", subject=doc_title, lang=lang)
    full = Frame(M, 14 * mm, width, H - 29 * mm, id="full")
    doc.addPageTemplates([PageTemplate(id="cover", frames=[full], onPage=cover),
                          PageTemplate(id="text", frames=[full], onPage=deco)])
    story = [G.Bookmark(TITLE, 0, "cover"), Spacer(1, 1), NextPageTemplate("text"), PageBreak()]
    for k, f in enumerate(flow):          # each Part starts a page
        if k and isinstance(f, G.Bookmark) and f.level == 1:
            story.append(PageBreak())
        story.append(f)
    srcs = sources(md)
    if srcs:
        story += [G.Bookmark(w["sources"], 1, "sources"), G.P(w["sources"], G.ST["h2"])]
        rows = [[G.P(f"{n}.", G.ST["cell"]),
                 G.P(f'<link href="{G.esc(u)}" color="#f59e2c">{G.esc(G.drawable(t))}</link><br/>'
                     f'<font color="#9a917f" size="7.6">{G.esc(u)}</font>', G.ST["cell"])] for n, (t, u) in enumerate(srcs, 1)]
        tb = Table(rows, colWidths=[8 * mm, width - 8 * mm])
        tb.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.3, G.LINE),
                                ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                                ("LEFTPADDING", (0, 0), (-1, -1), 1)]))
        story.append(tb)
    doc.build(story)
    shutil.rmtree(tmp, ignore_errors=True)
    return {"lang": lang, "parts": len(parts), "sources": len(srcs), "out": out_path}


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--all" in a:                           # each language in its own process (the fonts are switched per process)
        for lg in LANGS:
            r = subprocess.run([sys.executable, os.path.abspath(__file__)] + ([] if lg == "en" else ["--lang", lg]),
                               capture_output=True, text=True)
            print(r.stdout.strip() or r.stderr.strip()[-400:])
            if r.returncode:
                sys.exit(r.returncode)
        sys.exit(0)
    lang = "en"
    if "--lang" in a:
        i = a.index("--lang"); lang = a[i + 1]; del a[i:i + 2]
        if lang not in WORDS or lang == "en":
            sys.exit("--lang: zh-CN, zh-TW or ja")
    if a and a[0].startswith("-"):
        sys.exit("unknown option " + a[0])
    print(json.dumps(build(a[0] if a else default_out(lang), lang), ensure_ascii=False))
