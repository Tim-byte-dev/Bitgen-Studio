#!/usr/bin/env python3
"""bitGen Studio - scripts/realita.py (3.543.0): a TALKING CHARACTER with SenseNova-Realita (a fine-tune of MiniMax H3).

Tim: "is this worth adding? https://huggingface.co/sensenova" ... "ok, lets go with your suggestion".

Realita makes a clip in pieces of 17 frames (0.71 s), four steps each, every piece looking back at the ones before - bitGen's
own ComfyUI node does that (comfy_nodes/ComfyUI-bitGen-Studio/h3_talk.py, BitGenH3Talk). It reads TWO kinds of words: a
description that stays true for the whole clip, and short lines, each with the moment it starts: what the person does and says.
Here one ordinary bitGen prompt becomes both (plain rules, no LLM), and the graph is set up for it:

  detect(g)                      -> None | "talk" (it speaks the words itself) | "recording" (the lips follow a sound)
  words(prompt, frames, ...)     -> {"about", "lines": [{"frame", "text"}], "notes"}
  apply(g, prompt, frames, ...)  -> (g, notes)
  CEILING                        the longest clip made in one go (957 frames, 39.9 s - its makers' own length on one card)

Your own timing is kept: lines written "0-3s: she smiles" or "0:04 she waves" start exactly there.
"""
import json
import re

NODE = "BitGenH3Talk"
REF = "MiniMaxH3ReferenceToVideo"
CEILING = 957
STEPS = 4
FPS = 24
PIECE = 17
WORDS_A_PIECE = 1.85            # 2.6 words a second
FASTEST = 2.5                   # 3.5 words a second - past this it swallows words
MOST_WORDS = 11                 # a line: about five pieces, like the makers' own examples

SAY = re.compile(r"<d>\s*(?:\[([^\]]+)\])?\s*(.*?)\s*</d>", re.S | re.I)
TIMED = re.compile(r"^\s*[\[(]?\s*(?:(\d+):(\d\d(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?=s\b|sec|-|–|to\b))\s*(?:s|sec|seconds?)?\s*"
                   r"(?:(?:-|–|to)\s*(?:\d+:\d\d(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)?)?\s*[\])]?\s*[:.,-]?\s+(\S.*)$", re.I)
DROP = re.compile(r"^(?:only the lines inside\b.*|<audio \d+> (?:is|gives) the voice\b.*|<subject \d+>(?: \w+)? (?:is|are) in <picture \d+>\.?|"
                  r"<subject \d+> is the person in <picture \d+>\.?)$", re.I)
LEAD = re.compile(r"[,;]?\s*(?:and\s+|then\s+)?(?:(?:she|he|they|it|<subject \d+>)(?:\s*\(S\d+\))?\s+)?(?:looks? (?:in)?to (?:the )?(?:lens|camera|phone)\s+and\s+)?"
                  r"(?:says?|asks?|adds?|tells?(?: \w+)?|replies|whispers?|shouts?|calls out|speaks?|sings?)\b([^:<]*):?\s*$", re.I)


def detect(g):
    for v in (g or {}).values():
        if isinstance(v, dict) and v.get("class_type") == NODE:
            return "recording" if isinstance((v.get("inputs") or {}).get("recording"), list) else "talk"
    return None


def pieces(frames):
    return max(1, -(-(int(frames) - 5) // PIECE))


def sentences(t):
    return [x.strip() for x in re.split(r"(?<=[.!?…。！？])\s+", re.sub(r"\s+", " ", t).strip()) if x.strip()]


def count(t):
    """words; a language written without spaces counts two characters a word"""
    wide = len(re.findall(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]", t))
    return len(re.findall(r"[^\W_]+(?:['’][^\W_]+)*", re.sub(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]", " ", t))) + (wide + 1) // 2


def cut_speech(t):
    """a line said, in parts of at most MOST_WORDS words - at a full stop, else a comma, else in the middle"""
    out = []
    for s in sentences(t) or [t]:
        while count(s) > MOST_WORDS:
            w = s.split(" ")
            if len(w) < 2:
                break
            half = -(-len(w) // -(-len(w) // MOST_WORDS)) if len(w) > MOST_WORDS else len(w)
            at = next((i + 1 for i in range(min(MOST_WORDS, len(w)) - 1, 2, -1) if re.search(r"[,;:–-]$", w[i])), half)
            at = min(max(1, at), len(w) - 1)
            out.append(" ".join(w[:at]))
            s = " ".join(w[at:])
        if out and count(out[-1]) + count(s) <= (MOST_WORDS if count(out[-1]) < 3 else 8):   # "Hi!" "Good morning!" - one breath
            out[-1] += " " + s
        else:
            out.append(s)
    return out


def _clean(line):
    t = re.sub(r"<subject (\d+)>", r"<Subject \1>", line.strip(), flags=re.I)
    t = re.sub(r",?\s*in the timbre of <audio \d+>", "", t, flags=re.I)
    return re.sub(r"\s*(?:from|in|as in|of) <(?:picture|audio|video) \d+>", "", t, flags=re.I).strip()


def beats(prompt):
    """the prompt in order: ("do", words) | ("say", words, language, how)"""
    body = "\n".join(_clean(x) for x in str(prompt or "").replace("\r", "").split("\n") if not DROP.match(x.strip()))
    body = re.sub(r"\s*Only the lines inside <d>.*$", "", body, flags=re.S | re.I)
    out, at = [], 0
    for m in SAY.finditer(body):
        before = body[at:m.start()].strip()
        at = m.end()
        how = ""
        k = LEAD.search(before)
        if k:
            how = re.sub(r"^[\s,]+|[\s,]+$", "", k.group(1))
            before = before[:k.start()]
        out += [("do", s) for s in sentences(before)]
        out.append(("say", re.sub(r"\s+", " ", m.group(2)).strip(), (m.group(1) or "English").strip(), how))
    out += [("do", s) for s in sentences(body[at:])]
    return [b for b in out if b[1].strip(" .,-")]


def stop(t):
    return t.rstrip(" .,;:") + ("" if t.rstrip()[-1:] in "!?" else ".")


class Teller:
    def __init__(self, kind, voice, who):
        self.kind, self.voice, self.who = kind, voice, who

    def line(self, do="", say="", lang="English", how=""):
        t = "[Shot 1] Static Shot. " + self.who + " "
        if do:
            t += stop(do[0].upper() + do[1:]) + " "
        if say:
            how = f" {how}" if how else ""
            t += (f"<Subject 1> (S1) speaks in the voice of <Audio 1>: <d>[{lang}] {say}</d>" if self.kind == "recording" else
                  f"<Subject 1> (S1) says{how}" + (" in a voice matching <Audio 1>" if self.voice else "") + f", looking at the camera: <d>[{lang}] {say}</d>")
        elif self.kind == "recording":
            t += "<Subject 1> (S1) speaks in the voice of <Audio 1>, the lips following every word, with small natural gestures, looking at the camera."
        else:
            t += "<Subject 1> stays silent with the lips closed, blinking and breathing naturally."
        return t


def timed(prompt):
    """[(second, words)] when the prompt's lines carry their own times (two or more, or all of them)"""
    rows, other = [], []
    for x in str(prompt or "").replace("\r", "").split("\n"):
        m = TIMED.match(x)
        if m:
            rows.append((int(m.group(1)) * 60 + float(m.group(2)) if m.group(1) else float(m.group(3)), m.group(4).strip()))
        elif x.strip() and not DROP.match(x.strip()):
            other.append(x)
    if len(rows) >= 2 or (rows and not other):
        return sorted(rows, key=lambda r: r[0]), "\n".join(other)
    return [], prompt


def words(prompt, frames, kind="talk", voice=False):
    notes, total = [], pieces(frames)
    rows, rest = timed(prompt)
    given = re.search(r"^\s*subject_definitions\s*:", str(prompt or ""), re.I | re.M)
    if given:                                                  # already written the long H3 way: that is the description
        inside = re.search(r"detailed_description\s*:\s*(.*?)(?=\n\s*\w+\s*:\s*(?:\n|$)|\Z)", rest, re.S | re.I)
        flow = beats(re.sub(r"\[Shot \d+\]\s*(?:Static Shot\.)?", "", inside.group(1) if inside else ""))
    else:
        flow = beats(rest)
    dos = [b[1] for b in flow if b[0] == "do"]
    first = dos[0] if dos else ""
    named = re.match(r"<Subject 1>", first)
    scene = first
    who = first if named else "<Subject 1>" + (f", {scene[0].lower() + scene[1:]}" if scene else ", the person in <Picture 1>")
    short = " ".join(who.rstrip(" .").split(" ")[:42]).rstrip(" ,;")
    tell = Teller(kind, voice, stop(short))

    lines = []
    if rows:
        for s, t in rows:
            b = beats(t)
            said = [x for x in b if x[0] == "say"]
            do = " ".join(stop(x[1]) for x in b if x[0] == "do")
            one = said[0] if said else ("say", "", "English", "")
            lines.append({"at": round(s * FPS / PIECE), "text": tell.line(do, " ".join(x[1] for x in said), one[2], one[3])})
        lines[0]["at"] = 0
        notes.append(f"{len(lines)} line(s) at your own times")
    else:
        parts, do = [], []                                     # [words of the line, pieces it needs, spoken?]
        for b in flow[1 if dos and flow and flow[0][0] == "do" else 0:]:
            if b[0] == "do":
                do.append(b[1])
                continue
            for i, s in enumerate(cut_speech(b[1])):
                parts.append([tell.line(" ".join(stop(x) for x in do), s, b[2], b[3]), max(1.0, count(s) / WORDS_A_PIECE), True])
                do = []
        if do and any(p[2] for p in parts):
            parts.append([tell.line(" ".join(stop(x) for x in do)), 0, False])
        elif do:
            parts += [[tell.line(x), 1, None] for x in do]
        need = sum(p[1] for p in parts if p[2])
        if need:
            fast = need * WORDS_A_PIECE / total
            if fast > FASTEST:
                notes.append(f"the words need about {need * PIECE / FPS:.0f} s and the clip is {total * PIECE / FPS:.0f} s - make it longer, or it will hurry and swallow some")
            spare = total - need
            tail = next((p for p in parts if p[2] is False), None)
            if spare >= 2.5 and tail is None:
                tail = [tell.line(), 0, False]
                parts.append(tail)
            if tail is not None:
                tail[1] = max(1.0, spare)
        elif not parts:
            parts = [[tell.line(), total, None]]
        scale = total / max(1e-6, sum(p[1] for p in parts))
        if need and scale > 1:                                 # nothing at the end to fill: it speaks in its own time
            scale = 1.0
        at = 0.0
        for p in parts:
            lines.append({"at": round(at), "text": p[0]})
            at += p[1] * scale
    out = []
    for x in lines:
        at = max(x["at"], out[-1]["at"] + 1) if out else 0
        if at >= total:
            notes.append(f"{len(lines) - len(out)} line(s) do not fit into the clip and are left out")
            break
        out.append({"at": at, "text": x["text"]})
    about = rest.strip() if given else describe(dos, scene, kind, voice)
    return {"about": about, "lines": [{"frame": x["at"] * PIECE, "text": x["text"]} for x in out], "notes": notes}


def describe(dos, scene, kind, voice):
    """the words that stay true from the first frame to the last, in the shape the model was trained on"""
    who = stop(scene) if scene else "The person in <Picture 1>."
    sound = {"recording": "<Audio 1> is the complete source audio reused 1:1 as the target video's complete final audio track.",
             "talk": "<Audio 1> is the reference audio track providing <Subject 1> (S1)'s vocal timbre; the original signal is not copied." if voice else ""}[kind]
    how = "audio reuse" if kind == "recording" else "audio reference" if voice else ""
    keep = {"recording": "<Audio 1>: fully_preserved - the lips follow it word for word.", "talk": "<Audio 1>: reference - guides the voice only." if voice else ""}[kind]
    return "\n".join(x for x in (
        "subject_definitions:",
        "<Picture 1> establishes the composition and visual reference for [Shot 1].",
        f"<Subject 1> is the person in <Picture 1>: {who}",
        sound, "",
        "summary:",
        "[reference generation" + (f" + {how}" if how else "") + f"] {who} <Picture 1> directs the visual composition.", "",
        "retention_analysis:",
        "<Picture 1> and <Subject 1>: fully_preserved - preserve the subject's identity, framing, outfit, background, lighting and any visible props.",
        keep, "",
        "detailed_description:",
        f"[Shot 1] Static Shot. A single person, <Subject 1>. {who} The camera is locked with no zoom, pan, cut or reframing; the background, lighting and "
        "outfit remain unchanged, and props retain their appearance and grip, with natural lip sync and blinking.", "",
        "overall_soundscape:",
        "Clear close-miked speech with the quiet natural sound of the place.", "",
        "non_diegetic_music:",
        "None.") if x is not None).replace("\n\n\n", "\n\n")


# ---- the graph -------------------------------------------------------------------------------------------------------
def _drop(g, link):
    if isinstance(link, list) and str(link[0]) in g and not any(
            isinstance(x, list) and x and str(x[0]) == str(link[0]) for v in g.values() for x in (v.get("inputs") or {}).values()):
        g.pop(str(link[0]))


def missing(kind, pictures, sounds):
    """what a render of this kind still needs, in words ("" = nothing)"""
    if not pictures:
        return "it needs a picture of the person as the clip begins - put one in the References docker"
    if kind == "recording" and not sounds:
        return "this style's lips follow a recording - put one in the References docker, or pick the style that speaks the words itself"
    return ""


def apply(g, prompt, frames, steps=0, ram=False):
    """the finished graph's own description, lines and steps. steps > 0 = asked for in Basic Settings (Override style);
    ram = it ran out of graphics memory: what it remembers goes to RAM"""
    kind = detect(g)
    if not kind:
        return g, []
    notes = []
    node = next(v for v in g.values() if v.get("class_type") == NODE)
    ref = next((v for v in g.values() if v.get("class_type") == REF), None)
    if ref is None:
        raise ValueError("this workflow has no MiniMax H3 Reference to Video node")
    ins = ref["inputs"]
    pics = sorted(k for k in ins if k.startswith("ref_images."))
    if not pics:
        raise ValueError("Realita needs a picture of the person")
    extra = pics[1:] + [k for k in ins if k.startswith(("ref_videos.", "ref_video_audios."))]
    sounds = sorted(k for k in ins if k.startswith("ref_audios."))
    extra += sounds[1:] if kind == "talk" else sounds
    for k in extra:
        _drop(g, ins.pop(k))
    if len(pics) > 1 or any("video" in k for k in extra):
        notes.append("Realita works from ONE picture (the person as the clip begins) - the first one is used, the others and any reference video are left out")
    voice = kind == "talk" and bool(sounds)
    w = words(prompt, frames, kind, voice)
    ins["prompt"] = w["about"]
    node["inputs"]["lines"] = json.dumps(w["lines"], ensure_ascii=False)
    node["inputs"]["steps"] = int(steps) if steps and int(steps) > 0 else STEPS
    if ram:
        node["inputs"]["memory"] = "RAM"
    n = len(w["lines"])
    notes.append(f"Realita: {frames} frames in {pieces(frames)} pieces of 0.7 s, {node['inputs']['steps']} steps each, {n} line{'' if n == 1 else 's'}"
                 + (" - the lips follow the recording" if kind == "recording" else " - the voice clip gives the voice" if voice else " - it makes the voice itself"))
    for x in w["lines"]:
        m = SAY.search(x["text"])
        notes.append(f"  {x['frame'] / FPS:5.1f} s  " + (f"says: {m.group(2)}" if m else re.sub(r"^\[Shot 1\] Static Shot\. <Subject 1>[^.!?]*[.!?]\s*", "", x["text"])[:150]))
    return g, notes + w["notes"]
