"""bitGen Studio - CARRYING ON (3.541.0): the next piece of a MiniMax H3 video starts with the movement of the one before.

Tim (24 Dec 2026): "yes but build our own custom nodes under bitgen studio" - the join of a one-take workflow he sent, for
scenes longer than one run and for a scene that carries straight on from the scene before.

Before this, run 2 started on ONE frame of run 1: the look was right, the movement started again. Now the last HOLD frames of
run 1 are put at the start of run 2 as they are (comfy_nodes/ComfyUI-bitGen-Studio: Keep the End, Carry On), the model makes
what comes after them, and the held stretch is cut off when the runs are joined.

Here (pure, no ComfyUI): where the nodes go in a workflow (find / put), how a length is split into runs (plan), and the
ffmpeg filters that join the runs (join_filter). misc/worker.py does the rest.
"""

HOLDS = (39, 22, 5)
HOLD = HOLDS[0]                 # 1.6 s
NODE, KEEP = "BitGenH3CarryOn", "BitGenH3KeepEnd"
MIN_NEW = 68                    # runs so short (little graphics memory) that fewer new frames fit beside the held part: not worth it
MIN_LAST = 34                   # the last run makes at least this many
BLEND, EARLY = 0.02, 0.03       # s: the two runs' sound is blended over BLEND, EARLY before the cut (H3's sound can end 12 ms before the picture)
SAMPLERS = ("SamplerCustomAdvanced", "SamplerCustom", "KSampler", "KSamplerAdvanced")
GEN = ("MiniMaxH3ImageToVideo", "MiniMaxH3ReferenceToVideo", "EmptyMiniMaxH3LatentAV")
PASSES = ("MiniMaxH3NativeAudioLock",)      # nodes the latent only goes through on its way to the sampler


def _up(n):
    return 5 if n <= 5 else n + (5 - n % 17) % 17


def _down(n):
    return 5 if n <= 5 else n - (n % 17 - 5) % 17


def _link(v):
    return isinstance(v, list) and len(v) == 2 and isinstance(v[0], (str, int))


def _kids(g, nid):
    for k, v in g.items():
        for name, x in ((v.get("inputs") or {}) if isinstance(v, dict) else {}).items():
            if _link(x) and str(x[0]) == str(nid):
                yield k, name, x


def find(g):
    """Where the nodes go: {gen, sampler, input, link, last, vae, audio_vae}, or None when this workflow's MiniMax H3
    latent does not go straight from its H3 node into a sampler."""
    if not isinstance(g, dict):
        return None
    gens = [k for k, v in g.items() if isinstance(v, dict) and v.get("class_type") in GEN]
    for sid, s in g.items():
        if not isinstance(s, dict) or s.get("class_type") not in SAMPLERS:
            continue
        inp = "latent_image"
        link = (s.get("inputs") or {}).get(inp)
        at, seen = link, set()
        while _link(at) and str(at[0]) not in seen:
            seen.add(str(at[0]))
            src = g.get(str(at[0])) or {}
            if str(at[0]) in gens:
                gen = str(at[0])
                ins = src.get("inputs") or {}
                aud = next((v["inputs"]["audio_vae"] for v in g.values() if isinstance(v, dict)
                            and _link((v.get("inputs") or {}).get("audio_vae"))), None)
                aud = aud or next((v["inputs"]["vae"] for v in g.values() if isinstance(v, dict)
                                   and v.get("class_type") == "VAEDecodeAudio" and _link((v.get("inputs") or {}).get("vae"))), None)
                vid = ins.get("vae") if _link(ins.get("vae")) else next(
                    (v["inputs"]["vae"] for v in g.values() if isinstance(v, dict)
                     and v.get("class_type") in ("VAEDecode", "VAEDecodeTiled") and _link((v.get("inputs") or {}).get("vae"))), None)
                last, more = sid, True              # a second sampler that takes the first one's latent as it is
                while more:
                    more = False
                    for k, name, x in _kids(g, last):
                        if name == inp and g[k].get("class_type") in SAMPLERS and k != last:
                            last, more = k, True
                            break
                return {"gen": gen, "sampler": sid, "input": inp, "link": list(link), "last": last, "vae": vid, "audio_vae": aud}
            if src.get("class_type") not in PASSES:
                break
            at = (src.get("inputs") or {}).get("av_latent") or (src.get("inputs") or {}).get("latent")
    return None


def put(g, hold=0, kept="", clip="", sound=True, keep=""):
    """The nodes into a workflow (a new graph; the given one is untouched) -> (graph, note).
    kept = the name the run before was kept under; clip = a video in ComfyUI's input folder, its last `hold` frames;
    keep = the name to keep THIS run's end under."""
    at = find(g)
    if not at:
        return g, "this workflow has no place for the carry-on nodes"
    g = {k: (dict(v, inputs=dict(v.get("inputs") or {})) if isinstance(v, dict) else v) for k, v in g.items()}
    notes = []
    if hold and (kept or clip):
        ins = {"latent": at["link"], "frames": str(hold), "carry_sound": bool(sound), "kept_end": kept or ""}
        if not kept:
            if not at["vae"]:
                return g, "this workflow has no video VAE to read the scene before with"
            g["bgcarry_file"] = {"class_type": "LoadVideo", "inputs": {"file": clip}, "_meta": {"title": "bitGen: the end of the clip before"}}
            g["bgcarry_clip"] = {"class_type": "GetVideoComponents", "inputs": {"video": ["bgcarry_file", 0]}, "_meta": {"title": "bitGen: its frames"}}
            ins.update(images=["bgcarry_clip", 0], vae=list(at["vae"]))
            if sound and at["audio_vae"]:
                ins.update(audio=["bgcarry_clip", 1], audio_vae=list(at["audio_vae"]))
        g["bgcarry"] = {"class_type": NODE, "inputs": ins, "_meta": {"title": "bitGen: Carry On"}}
        g[at["sampler"]]["inputs"][at["input"]] = ["bgcarry", 0]
        notes.append(f"the last {hold} frames ({hold / 24:.1f} s) of " + ("the run before" if kept else "the scene before") + " are held at the start")
    if keep:
        g["bgkeep"] = {"class_type": KEEP, "inputs": {"latent": [at["last"], 0], "name": keep, "frames": str(HOLD)}, "_meta": {"title": "bitGen: Keep the End"}}
        notes.append("its end is kept for the next run")
    return g, "; ".join(notes)


def pick_hold(end, song_start=None):
    """The longest stretch that fits: `end` = frames of the clip before up to the join; song_start = where the new piece's
    song begins (s) - the held part plays the song from before it. 0 = none fits."""
    for h in HOLDS:
        if end >= h and (song_start is None or song_start * 24 + 0.51 >= h):
            return h
    return 0


def plan(target, max_run, head=0, hold=HOLD):
    """`target` frames in runs of at most `max_run` (17n + 5), run 1 with `head` held frames, the others with `hold`
    -> {"chunks": frames each run renders, "heads": frames cut off its start, "unique", "trim"} or None when max_run is
    too short to carry anything. The runs come out about equally long (a 1 s last run looks unlike the rest)."""
    top = _down(max_run)
    if target + head <= top:
        c = _up(target + head)
        return {"chunks": [c], "heads": [head], "unique": c - head, "trim": c - head - target}
    if top - hold < MIN_NEW:
        return None
    n = 2
    while n * top - head - (n - 1) * hold < target:
        n += 1
    each = min(top, _up(-(-(target + head + (n - 1) * hold) // n)))
    chunks, heads, got = [], [], 0
    for i in range(n):
        h = head if i == 0 else hold
        left = target - got
        c = min(top, max(_up(h + MIN_LAST), _up(left + h))) if i == n - 1 else each
        chunks.append(c)
        heads.append(h)
        got += c - h
        if got >= target:
            break
    return {"chunks": chunks, "heads": heads, "unique": got, "trim": got - target}


def offsets(chunks, heads):
    """where each run starts in the piece (frames; negative = its held part lies before the piece)"""
    out, got = [], 0
    for c, h in zip(chunks, heads):
        out.append(got - h)
        got += c - h
    return out


def join_filter(chunks, heads, has_audio, fps=24):
    """The filter graph that joins the runs: each one's held start off; the sound goes over to the next run a little earlier,
    inside its held part, where both runs have the same sound -> (filter_complex, maps)."""
    v, a = [], []
    n = len(chunks)
    soft = [k > 0 and heads[k] / fps > BLEND + EARLY for k in range(n)] + [False]
    for k in range(n):
        v.append(f"[{k}:v]trim=start_frame={heads[k]}:end_frame={chunks[k]},setpts=PTS-STARTPTS[v{k}]")
        if has_audio:
            start = heads[k] / fps - (BLEND + EARLY if soft[k] else 0)
            end = chunks[k] / fps - (EARLY if soft[k + 1] else 0)
            a.append(f"[{k}:a]apad,atrim=start={start:.6f}:end={end:.6f},asetpts=PTS-STARTPTS[a{k}]")
    fc = ";".join(v) + ";" + "".join(f"[v{k}]" for k in range(n)) + f"concat=n={n}:v=1:a=0[vo]"
    if has_audio:
        prev = "a0"
        for k in range(1, n):
            how = f"acrossfade=d={BLEND}:c1=tri:c2=tri" if soft[k] else "concat=n=2:v=0:a=1"
            a.append(f"[{prev}][a{k}]{how}[j{k}]")
            prev = f"j{k}"
        fc += ";" + ";".join(a) + f";[{prev}]anull[ao]"
    return fc, ["-map", "[vo]"] + (["-map", "[ao]"] if has_audio else [])


def join_cmd(files, out, chunks, heads, has_audio, enc, fps=24, limit=None):
    fc, maps = join_filter(chunks, heads, has_audio, fps)
    cmd = ["ffmpeg", "-y", "-loglevel", "error"]
    for f in files:
        cmd += ["-i", str(f)]
    cmd += ["-filter_complex", fc] + maps + ["-r", str(fps)]
    if limit:
        cmd += ["-frames:v", str(int(limit)), "-t", f"{int(limit) / fps:.6f}"]
    return cmd + list(enc) + ([] if has_audio else ["-an"]) + [str(out)]


def clip_cmd(src, out, first, frames, size=None, pad=None, enc=(), fps=24):
    """frames [first, first + frames) of a finished take (its sound too) -> a small lossless clip at the size the next one
    renders in; pad = (w, h) when H3's own size is a little larger than the one asked for (the edge is smeared out)."""
    vf = [f"fps={fps}", f"trim=start_frame={first}:end_frame={first + frames}", "setpts=PTS-STARTPTS"]
    if size:
        w, h = size
        vf.append(f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h}")
        if pad and tuple(pad) != (w, h):
            vf.append(f"pad={pad[0]}:{pad[1]}:0:0:black,fillborders=right={pad[0] - w}:bottom={pad[1] - h}:mode=smear")
    af = f"apad,atrim=start={first / fps:.6f}:end={(first + frames) / fps:.6f},asetpts=PTS-STARTPTS"
    return ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vf", ",".join(vf), "-af", af] + list(enc) + [str(out)]


def later_prompt(text, last):
    """The words for run 2 and on: it does not open on the opening picture again, and only the last run ends on the closing one."""
    import re
    t = re.sub(r"The clip opens exactly on <Picture \d+> and continues from it\.[ \t]*\n?", "", str(text or ""))
    return t if last else first_prompt(t)


def first_prompt(text):
    """The words for a run that is not the last: the closing picture belongs to the last one."""
    import re
    return re.sub(r"The clip ends on <Picture \d+>\.[ \t]*\n?", "", str(text or ""))
