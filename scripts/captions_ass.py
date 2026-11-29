"""bitGen Studio — the timeline's CAPTION track burned into the compile, and its .srt beside the movie (2.406.0).

Tim: "lets start closing the gap and go with your suggestions as you see fit" (caption tracks from the transcript).

captions = {cues: [{start, end, text}], style: {font, size (% of the picture's height), color, outline (px at 1080),
            outline_color, box (a band behind the words), box_color, box_opacity, position: bottom | top | middle,
            margin (% of the height), bold}, burn: bool, srt: bool}
ass(captions, w, h) -> the ASS text (libass, ffmpeg's subtitles filter); srt(cues) -> the SubRip text.
The page's canvas draws the same cues with the same numbers (ext/timelinedock/captions.js), scaled to the preview.

3.21.0 ANIMATED captions (docs/EDITOR-GAP.md R1.1): style.anim = none | highlight | karaoke | pop | reveal | single,
style.hi_color, style.uppercase; a cue may carry words: [{s, e, w}]. _words() is static/capanim.js words() line for line
(the word times when they match the text, else the cue's time shared out by word length), so the burned-in captions
animate exactly as the canvas shows them:
  karaoke    one event, \\kf per word (SecondaryColour = the text colour, PrimaryColour = hi_color - the fill)
  highlight  one event per word: the word being said in hi_color      pop  the same, \\fscx115\\fscy115 as well
  reveal     one event per word: the words still to come invisible (\\alpha&HFF&) so the line never moves
  single     one event per word, that word alone
"""
import re

POP = 115   # % - static/capanim.js POP (1.15)
ANIMS = ("none", "highlight", "karaoke", "pop", "reveal", "single")


def _t_ass(t):
    t = max(0.0, float(t))
    h = int(t // 3600)
    m = int(t % 3600 // 60)
    s = t % 60
    cs = int(round((s - int(s)) * 100))
    si = int(s)
    if cs == 100:
        si, cs = si + 1, 0
    return f"{h}:{m:02d}:{si:02d}.{cs:02d}"


def _t_srt(t):
    t = max(0.0, float(t))
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _bgr(hexc, alpha=0):
    h = str(hexc or "#ffffff").lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    try:
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    except (ValueError, IndexError):
        r, g, b = 255, 255, 255
    return f"&H{int(alpha):02X}{b:02X}{g:02X}{r:02X}"


def _esc(text):
    return str(text or "").replace("\\", "\\\\").replace("{", "(").replace("}", ")").replace("\r", "").replace("\n", "\\N")


def _words(c):
    """static/capanim.js words(): [{s, e, w, br}]"""
    a = float(c.get("start") or 0)
    b = max(a + 0.05, float(c.get("end") or a + 0.05))
    toks = []
    for p, para in enumerate(str(c.get("text") or "").split("\n")):
        for k, w in enumerate(para.split()):
            toks.append({"w": w, "br": p > 0 and k == 0})
    if not toks:
        return []
    ws = c.get("words") if isinstance(c.get("words"), list) else []

    def ok(x, t):
        try:
            return isinstance(x, dict) and str(x.get("w")) == t["w"] and float(x.get("s")) == float(x.get("s")) \
                and float(x.get("e")) == float(x.get("e"))
        except (TypeError, ValueError):
            return False
    if len(ws) == len(toks) and all(ok(x, t) for x, t in zip(ws, toks)):
        out, prev = [], a
        for x, t in zip(ws, toks):
            st = min(b, max(prev, a, float(x["s"])))
            en = min(b, max(st, float(x["e"])))
            prev = st
            out.append({"s": st, "e": en, "w": t["w"], "br": t["br"]})
        return out
    total = sum(len(t["w"]) + 1 for t in toks)
    out, at = [], a
    for t in toks:
        d = (b - a) * (len(t["w"]) + 1) / total
        out.append({"s": at, "e": at + d, "w": t["w"], "br": t["br"]})
        at += d
    return out


def _line(ws, up, fmt):
    """the words joined back into a line (\\N where the text broke), each through fmt(i, escaped word)"""
    parts = []
    for i, x in enumerate(ws):
        w = _esc(x["w"].upper() if up else x["w"])
        if i:
            parts.append("\\N" if x["br"] else " ")
        parts.append(fmt(i, w))
    return "".join(parts)


def _spk(c, st):
    """3.33.0: 🗣 the cue's speaker (static/capanim.js speakerOf - the same rule) -> (name, colour #rrggbb | None, names) | None"""
    S = st.get("speakers") if isinstance(st.get("speakers"), dict) else None
    k = c.get("spk")
    if not S or S.get("on") is False or not isinstance(k, int) or k < 0:
        return None
    L = S.get("list") if isinstance(S.get("list"), list) else []
    x = L[k] if k < len(L) and isinstance(L[k], dict) else {}
    col = str(x.get("color") or "")
    ok = bool(re.match(r"^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$", col))
    return (str(x.get("name") or "Speaker %d" % (k + 1)), col if ok else None, bool(S.get("names")))


def events(c, st):
    """[(start, end, style, text)] for one cue - one line, or one per word when it animates; a bilingual cue's
    translation is the line under it, never animated. 3.33.0: a speaker's colour and name in front"""
    ev = _events_x(c, st)
    who = _spk(c, st)
    if not who:
        return ev
    name, col, names = who
    up = bool(st.get("uppercase"))
    out = []
    for a, b, sty, text in ev:
        if col:
            cc = _c(_bgr(col))
            if sty == "CapK":
                hi = _c(_bgr(st.get("hi_color") or "#ffe600"))
                pre = ("{\\k0\\1c%s}%s: {\\1c%s\\2c%s}" % (cc, _esc(name.upper() if up else name), hi, cc)) if names else "{\\2c%s}" % cc
            else:
                pre = "{\\1c%s}" % cc + ((_esc(name.upper() if up else name) + ": ") if names else "")
                text = text.replace("{\\r}", "{\\r\\1c%s}" % cc)
        else:
            pre = ((("{\\k0}" if sty == "CapK" else "") + _esc(name.upper() if up else name) + ": ") if names else "")
        out.append((a, b, sty, pre + text))
    return out


def _events_x(c, st):
    extra = str(c.get("extra") or "").strip()
    if not extra:
        return _events(c, st)
    up = bool(st.get("uppercase"))
    tail = "\\N" + _esc(extra.upper() if up else extra)
    out = []
    for a, b, sty, text in _events(c, st):
        if sty == "CapK":      # after the last \\kf: a 0-long syllable in the text colour, so it never fills
            out.append((a, b, sty, text + "\\N{\\k0\\1c" + _c(_bgr(st.get("color") or "#ffffff")) + "}" + _esc(extra.upper() if up else extra)))
        else:
            out.append((a, b, sty, text + tail))
    # 'reveal' / 'single' leave the time before the first word empty: the translation is there already
    first = min((e[0] for e in out), default=c["start"])
    if first > c["start"] + 0.005:
        hid = _esc(c["text"].upper() if up else c["text"]).replace("\\N", " ")
        out.insert(0, (c["start"], first, "Cap", "{\\alpha&HFF&}" + hid + "{\\alpha&H00&}" + tail))
    return out


def _events(c, st):
    anim = st.get("anim") if st.get("anim") in ANIMS else "none"
    up = bool(st.get("uppercase"))
    ws = _words(c) if anim != "none" else []
    if not ws:
        text = c["text"].upper() if up else c["text"]
        return [(c["start"], c["end"], "Cap", _esc(text))]
    hi = _bgr(st.get("hi_color") or "#ffe600")
    if anim == "karaoke":
        lead = max(0, int(round((ws[0]["s"] - c["start"]) * 100)))
        out, spent = ("{\\k%d}" % lead) if lead else "", lead

        def fmt(i, w):
            nonlocal spent
            nxt = ws[i + 1]["s"] if i + 1 < len(ws) else c["end"]
            cs = max(1, int(round((nxt - c["start"]) * 100)) - spent)
            spent += cs
            return "{\\kf%d}%s" % (cs, w)
        return [(c["start"], c["end"], "CapK", out + _line(ws, up, fmt))]
    ev = []
    if ws[0]["s"] > c["start"] + 0.005 and anim in ("highlight", "pop"):   # before the first word: the plain line
        ev.append((c["start"], ws[0]["s"], "Cap", _line(ws, up, lambda i, w: w)))
    for k, x in enumerate(ws):
        a = x["s"]
        b = ws[k + 1]["s"] if k + 1 < len(ws) else c["end"]
        if b - a < 0.005:
            continue
        if anim == "single":
            text = _esc(x["w"].upper() if up else x["w"])
        elif anim == "reveal":
            text = _line(ws, up, lambda i, w, k=k: w if i <= k else "{\\alpha&HFF&}" + w + "{\\alpha&H00&}")
        elif anim == "pop":
            text = _line(ws, up, lambda i, w, k=k: ("{\\c%s\\fscx%d\\fscy%d}%s{\\r}" % (_c(hi), POP, POP, w)) if i == k else w)
        else:
            text = _line(ws, up, lambda i, w, k=k: ("{\\c%s}%s{\\r}" % (_c(hi), w)) if i == k else w)
        ev.append((a, b, "Cap", text))
    return ev


def _c(bgr):
    """&HAABBGGRR -> the \\c form &HBBGGRR&"""
    return "&H" + bgr[4:] + "&"


def ass(captions, w, h):
    st = (captions or {}).get("style") or {}
    w, h = int(w or 1920), int(h or 1080)
    size = max(8, int(round(h * max(1.0, min(20.0, float(st.get("size") or 5.5))) / 100)))
    outline = max(0.0, min(20.0, float(st.get("outline") if st.get("outline") is not None else 2.5))) * h / 1080
    pos = st.get("position") or "bottom"
    align = {"bottom": 2, "top": 8, "middle": 5}.get(pos, 2)
    margin = int(round(h * max(0.0, min(40.0, float(st.get("margin") if st.get("margin") is not None else 6))) / 100))
    box = bool(st.get("box"))
    box_alpha = int(round(255 * (1 - max(0.0, min(1.0, float(st.get("box_opacity") if st.get("box_opacity") is not None else 0.6))))))
    style = ("Style: Cap," + str(st.get("font") or "Arial").replace(",", " ") + f",{size},"
             + _bgr(st.get("color") or "#ffffff") + ",&H000000FF,"
             + (_bgr(st.get("box_color") or "#000000", box_alpha) if box else _bgr(st.get("outline_color") or "#000000")) + ","
             + (_bgr(st.get("box_color") or "#000000", box_alpha) if box else "&H80000000") + ","
             + ("-1" if st.get("bold", True) else "0") + ",0,0,0,100,100,0,0,"
             + ("3" if box else "1") + f",{(size * 0.18 if box else outline):.1f},{0 if box else outline * 0.4:.1f},"
             + f"{align},{int(w * 0.06)},{int(w * 0.06)},{margin},1")
    # 3.21.0: the karaoke style - it fills from SecondaryColour (the text) to PrimaryColour (hi_color)
    kst = style.replace("Style: Cap,", "Style: CapK,", 1).replace(
        "," + _bgr(st.get("color") or "#ffffff") + ",&H000000FF,",
        "," + _bgr(st.get("hi_color") or "#ffe600") + "," + _bgr(st.get("color") or "#ffffff") + ",", 1)
    lines = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {w}", f"PlayResY: {h}", "WrapStyle: 0",
             "ScaledBorderAndShadow: yes", "", "[V4+ Styles]",
             "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
             "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
             "MarginR, MarginV, Encoding", style, kst, "", "[Events]",
             "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    for c in cues(captions):
        for a, b, sty, text in events(c, st):
            lines.append(f"Dialogue: 0,{_t_ass(a)},{_t_ass(b)},{sty},,0,0,0,,{text}")
    return "\n".join(lines) + "\n"


def _show(captions):
    """3.22.0: what shows - ("", "") the words as said | (code, "") a translation | (code, "both") the words + it under"""
    v = str((captions or {}).get("show") or "")
    return (v[5:], "both") if v.startswith("both:") else (v, "")


def cues(captions, lang=None):
    """the cues as they show (lang=None: the captions' own "show"; lang="": the words as said; lang=code: that
    translation, the words as said where a cue has none)"""
    code, both = _show(captions) if lang is None else (lang or "", "")
    out = []
    for c in (captions or {}).get("cues") or []:
        try:
            a, b = float(c.get("start")), float(c.get("end"))
        except (TypeError, ValueError):
            continue
        t = str(c.get("text") or "").strip()
        if not (t and b > a):
            continue
        tr = c.get("tr") if isinstance(c.get("tr"), dict) else {}
        q = {"start": a, "end": b, "text": t, "words": c.get("words") if isinstance(c.get("words"), list) else None}
        if isinstance(c.get("spk"), int):
            q["spk"] = c["spk"]                                        # 3.33.0: who says it
        if code and both:
            q["extra"] = str(tr.get(code) or "").strip()
        elif code and str(tr.get(code) or "").strip():
            q.update(text=str(tr[code]).strip(), words=None)     # its time shared out over the translation's words
        out.append(q)
    out.sort(key=lambda c: c["start"])
    return out


def langs(captions):
    """the languages the cues were translated into (each gets an .srt beside the movie)"""
    seen = []
    for c in (captions or {}).get("cues") or []:
        for k, v in (c.get("tr") or {}).items() if isinstance(c.get("tr"), dict) else []:
            if str(v or "").strip() and k not in seen and all(ch.isalnum() or ch == "-" for ch in str(k)):
                seen.append(k)
    return seen


def srt(captions, lang=""):
    """the SubRip text - the words as said, or lang's translation (3.22.0)"""
    return "\n".join(f"{i}\n{_t_srt(c['start'])} --> {_t_srt(c['end'])}\n{c['text']}\n"
                     for i, c in enumerate(cues(captions, lang), start=1))
