#!/usr/bin/env python3
"""bitGen Studio — scripts/v1track.py (3.524.0): THE BASE TRACK (V1) OF A COMPILE, FRAME BY FRAME AND SAMPLE BY SAMPLE.

Tim (23 Dec 2026): "do an audit of timeline". The compile cut every trimmed V1 clip into its own webm and joined the files. Measured
against the timeline: the sound came 6 ms later at every cut (a dozen cuts = 78 ms, a hundred = half a second), the picture a frame later
now and then, a gap of one frame was left out (everything after it a frame early), a first clip WITHOUT sound silenced the whole track, a
transition between clips made the movie shorter than the timeline (every layer and the song out of step from there on), and the ◆ opacity /
volume keyframes of a V1 clip were not in the movie at all.

build() makes one file with exactly the timeline's frames:
  * plan(clips, fps)   the grid: every clip's first frame + how many (pure) - an overlap is cut by the clip before it, as on the timeline
  * the picture        every clip cut to its frames (H.264 at a quality above the movie's), black where nothing is, joined; with a transition the clip
                       that leaves stays under the one that comes in (its own next frames, then its last one held): nothing moves
  * clips used whole, one after the other, all alike (the renders): their picture is not encoded again, as before
  * the sound          one long 48 kHz stereo take, every clip's sound at its own sample, silence elsewhere, a transition cross-faded
Pure: fps_of, plan, joints, keep_source. Tests: scripts/test-tlaudit524.js.
"""
import array
import json
import math
import subprocess
from fractions import Fraction
from pathlib import Path

SR = 48000
# one channel on both sides as loud as it is (ffmpeg's own way makes it 3 dB quieter - a mono voice sank under the music)
MONO = "pan=stereo|c0=c0|c1=c0"
BYTES = 8                                                    # one stereo sample, 32-bit floats


def _probe(path, cache={}):                                  # noqa: B006 - one compile, one cache
    k = str(path)
    if k in cache:
        return cache[k]
    r = subprocess.run(["ffprobe", "-v", "error", "-show_data_hash", "md5", "-show_entries",
                        "stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,avg_frame_rate,duration,nb_frames,extradata_hash,sample_aspect_ratio,profile,channels"
                        ":stream_tags=rotate:stream_side_data=rotation:format=duration", "-of", "json", k], capture_output=True, text=True)
    try:
        d = json.loads(r.stdout or "{}")
    except ValueError:
        d = {}
    v = next((s for s in d.get("streams") or [] if s.get("codec_type") == "video"), None)
    a = next((s for s in d.get("streams") or [] if s.get("codec_type") == "audio"), None)

    def num(x):
        try:
            return float(x)
        except (TypeError, ValueError):
            return 0.0
    out = {"video": v, "audio": bool(a), "mono": bool(a) and str(a.get("channels")) == "1", "dur": num((v or {}).get("duration")) or num((d.get("format") or {}).get("duration"))}
    cache[k] = out
    return out


def fps_of(v):
    """the frame rate as a Fraction (24000/1001 stays exact); a variable or silly one -> 24"""
    for key in ("r_frame_rate", "avg_frame_rate"):
        try:
            f = Fraction(str((v or {}).get(key)))
            if 5 <= f <= 121:
                return f
        except (ValueError, ZeroDivisionError):
            pass
    return Fraction(24)


def plan(clips, fps):
    """[{start, len}] (seconds) -> [{i, at, n}] on the frame grid, in time order: `at` = the first frame, `n` = how many (at least 1).
    A clip never starts before the one ahead of it ends (V1 plays one after another). (pure)"""
    out, cur = [], 0
    for i in sorted(range(len(clips)), key=lambda k: (float(clips[k]["start"]), k)):
        s, ln = float(clips[i]["start"]), float(clips[i]["len"])
        a = max(cur, int(math.floor(s * fps + Fraction(1, 2))))
        n = max(1, int(math.floor((s + ln) * fps + Fraction(1, 2))) - int(math.floor(s * fps + Fraction(1, 2))))
        out.append({"i": i, "at": a, "n": n})
        cur = a + n
    return out


def joints(pl, d_frames):
    """the frames each clip stays under the next one for a transition: 0 where they do not touch; never over half of either (pure)"""
    h = [0] * len(pl)
    for k in range(len(pl) - 1):
        a, b = pl[k], pl[k + 1]
        if d_frames > 0 and a["at"] + a["n"] == b["at"]:
            h[k] = max(1, min(d_frames, a["n"] // 2 or 1, b["n"] // 2 or 1))
    return h


def keep_source(pl, infos, whole):
    """every clip used whole, end to end from 0, one kind of file -> its picture is copied, not encoded again (pure)"""
    if not all(whole) or not pl or pl[0]["at"] != 0:
        return False
    if any(pl[k]["at"] + pl[k]["n"] != pl[k + 1]["at"] for k in range(len(pl) - 1)):
        return False
    key = [tuple(str((x["video"] or {}).get(f)) for f in ("codec_name", "width", "height", "pix_fmt", "r_frame_rate", "profile", "extradata_hash", "sample_aspect_ratio")) for x in infos]
    return len(set(key)) == 1 and key[0][0] == "h264"


ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-bf", "0", "-pix_fmt", "yuv420p", "-an"]      # encoded once more at the end


def _picture(c, info, n, hold, fps, W, H, bgc, out, cwd, tag, run, kfx):
    """one clip's frames: exactly n + hold of them, at the track's size and rate"""
    cin = max(0.0, float(c.get("in") or 0))
    pre = max(0.0, cin - 0.25)                               # from a little before: the frame that is ON at `in` is the first one, as on the canvas
    v = info["video"] or {}
    tot = n + hold
    f = [f"settb=AVTB,setpts=PTS-{cin - pre + 0.002:.6f}/TB", f"fps={fps.numerator}/{fps.denominator}:start_time=0:round=up"]
    if (v.get("width"), v.get("height")) != (W, H) or str(v.get("sample_aspect_ratio") or "1:1") not in ("1:1", "0:1", "N/A") or v.get("side_data_list") or (v.get("tags") or {}).get("rotate"):
        f.append(f"scale={W}:{H}:force_original_aspect_ratio=decrease:flags=bicubic,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1")
    f.append("tpad=stop_mode=clone:stop=-1")                 # past the file's end its last frame is held
    a = ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{pre:.6f}", "-i", str(c["path"])]
    mix, op = kfx(c, tag)
    if mix is None and op >= 0.995:
        a += ["-vf", ",".join(f)]
    else:
        # see-through: over black (white in the second alpha pass)
        a += ["-f", "lavfi", "-i", f"color={bgc}:s={W}x{H}:r={fps.numerator}/{fps.denominator}",
              "-filter_complex", f"[0:v]{','.join(f)},format=rgba,{mix or f'colorchannelmixer=aa={op:.3f}'}[fg];[1:v][fg]overlay=shortest=0[v]", "-map", "[v]"]
    a += ["-frames:v", str(tot)] + ENC + ["-r", f"{fps.numerator}/{fps.denominator}", "-video_track_timescale", str(fps.numerator * 512 if fps.numerator < 1000 else fps.numerator), str(out)]
    return run(a, echo_cmd=False) == 0 and Path(out).exists()


def _pcm(c, info, samples, out, run, vol):
    """a clip's sound as raw 48 kHz stereo floats, cut / padded to exactly `samples`"""
    p = Path(out)
    if info["audio"]:
        cin = max(0.0, float(c.get("in") or 0))
        af = (MONO + "," if info.get("mono") else "") + "aresample=48000:async=0,aformat=sample_fmts=flt:channel_layouts=stereo" + (f",volume=eval=frame:volume='{vol}'" if vol else "")
        run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{cin:.6f}", "-t", f"{samples / SR + 0.05:.6f}", "-i", str(c["path"]), "-vn", "-af", af, "-f", "f32le", str(p)], echo_cmd=False)
    want, have = samples * BYTES, p.stat().st_size if p.exists() else 0
    with open(p, "ab" if have else "wb") as f:
        if have < want:
            left = want - have
            while left > 0:
                f.write(bytes(min(left, 1 << 20)))
                left -= 1 << 20
        else:
            f.truncate(want)
    return p


def _sound(pl, clips, infos, hold, fps, cwd, run, volx):
    """the whole track's sound -> a raw file (None: no clip has any)"""
    if not any(infos[p["i"]]["audio"] for p in pl):
        return None
    at = lambda fr: int(Fraction(fr) / fps * SR)             # noqa: E731 - a frame's first sample
    dst = Path(cwd) / "v1_sound.f32"
    carry = b""                                              # the clip before, still sounding under this one (a transition)
    with open(dst, "wb") as f:
        def silence(n):
            while n > 0:
                f.write(bytes(min(n * BYTES, 1 << 20)))
                n -= (1 << 20) // BYTES
        cur = 0
        for k, p in enumerate(pl):
            s0, s1 = at(p["at"]), at(p["at"] + p["n"])
            tail = at(p["at"] + p["n"] + hold[k]) - s1
            silence(s0 - cur)
            raw = _pcm(clips[p["i"]], infos[p["i"]], s1 - s0 + tail, Path(cwd) / f"v1s_{k:03d}.f32", run, volx(clips[p["i"]]))
            with open(raw, "rb") as r:
                if carry:
                    m = len(carry) // BYTES
                    new = array.array("f"); new.frombytes(r.read(m * BYTES))
                    old = array.array("f"); old.frombytes(carry)
                    for q in range(min(len(new), len(old)) // 2):
                        g = q / m
                        new[2 * q] = new[2 * q] * g + old[2 * q] * (1 - g)
                        new[2 * q + 1] = new[2 * q + 1] * g + old[2 * q + 1] * (1 - g)
                    f.write(new.tobytes())
                left = (s1 - s0) * BYTES - r.tell()
                while left > 0:
                    b = r.read(min(left, 1 << 20))
                    if not b:
                        break
                    f.write(b); left -= len(b)
                carry = r.read(tail * BYTES) if tail else b""
            raw.unlink()
            cur = s1
    return dst


def build(tl, cwd, say, run, bgc="black", trans=None, xfade=None, kfx=None, volx=None, need_sound=True, final_name="allv"):
    """-> (the track's file, its frame rate, kept) - kept = its picture is the renders' own, never encoded again: "file" (one clip used
    whole: its own file, sound and all) | "picture" (whole clips joined) | "" """
    cwd = Path(cwd)
    clips = [dict(c) for c in tl["video"]]
    infos = [_probe(c["path"]) for c in clips]
    first = min(range(len(clips)), key=lambda i: (float(clips[i].get("start") or 0), i))
    v0 = infos[first]["video"]
    if not v0:
        raise RuntimeError(f"no picture in {Path(clips[first]['path']).name}")
    fps = fps_of(v0)
    whole = []
    half = 0.5 / float(fps)
    kfx = kfx or (lambda c, tag: (None, float(c.get("opacity", 1))))
    volx = volx or (lambda c: "")
    for c, x in zip(clips, infos):
        c["start"] = float(c.get("start") or 0)
        cin = max(0.0, float(c.get("in") or 0))
        end = float(c.get("out") or 0) or x["dur"] or float(c.get("dur") or 0) or cin + 5
        c["len"] = max(0.0, end - cin)
        whole.append(cin < half and (not c.get("out") or (x["dur"] and end >= x["dur"] - half)) and kfx(c, "x")[0] is None and kfx(c, "x")[1] >= 0.995)
    pl = plan(clips, fps)
    total = pl[-1]["at"] + pl[-1]["n"]
    d = int(round(float(xfade["dur"]) * fps)) if xfade else 0
    hold = joints(pl, d)
    if len(pl) == 1 and whole[pl[0]["i"]] and pl[0]["at"] == 0 and not (volx(clips[pl[0]["i"]])):
        return Path(clips[pl[0]["i"]]["path"]), fps, "file"
    W, H = int(v0["width"]), int(v0["height"])
    rot = next((s.get("rotation") for s in v0.get("side_data_list") or [] if s.get("rotation") is not None), (v0.get("tags") or {}).get("rotate") or 0)
    if int(float(rot or 0)) % 180:
        W, H = H, W
    W, H = W - W % 2, H - H % 2
    pic = cwd / "v1_picture.mov"
    lst = cwd / "v1_list.txt"

    def join(files, out):
        lst.write_text("".join("file '" + Path(s).as_posix().replace("'", "'\\''") + "'\n" for s in files), encoding="utf-8")
        return run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-map", "0:v:0", "-c", "copy", "-an", str(out)], echo_cmd=False) == 0 and out.exists()
    copied = False
    if not any(hold) and keep_source(pl, [infos[p["i"]] for p in pl], [whole[p["i"]] for p in pl]):
        say(f"[worker] V1: {len(pl)} whole clip(s) end to end - lossless join, their picture is not encoded again")
        copied = join([clips[p["i"]]["path"] for p in pl], pic)
        if copied:
            r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(pic)], capture_output=True, text=True)
            copied = r.stdout.strip().strip(",") == str(total)
    if not copied:
        segs, cur = [], 0
        for k, p in enumerate(pl):
            c = clips[p["i"]]
            if p["at"] > cur:
                gap = cwd / f"v1g_{k:03d}.mov"
                n = p["at"] - cur
                say(f"[worker] V1: {n} frame(s) of {bgc} before clip {k + 1} (nothing on V1 there)")
                if run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"color={bgc}:s={W}x{H}:r={fps.numerator}/{fps.denominator}", "-frames:v", str(n)] + ENC
                       + ["-video_track_timescale", str(fps.numerator * 512 if fps.numerator < 1000 else fps.numerator), str(gap)], echo_cmd=False) != 0:
                    raise RuntimeError("the black between two clips could not be made")
                segs.append([gap, n, 0])
            seg = cwd / f"v1c_{k:03d}.mov"
            say(f"[worker] V1 clip {k + 1} of {len(pl)}: {Path(c['path']).name}, {p['n']} frames from {float(c.get('in') or 0):.3f}s, at frame {p['at']}")
            if not _picture(c, infos[p["i"]], p["n"], hold[k], fps, W, H, bgc, seg, cwd, f"v1k{k}", run, kfx):
                raise RuntimeError(f"processing of clip {k + 1} ({Path(c['path']).name}) failed")
            segs.append([seg, p["n"], hold[k]])
            cur = p["at"] + p["n"]
        if any(hold):
            pic2 = _cross(segs, xfade["xfade"], fps, pic, run, say)
            if not pic2:
                raise RuntimeError("the transitions on V1 could not be drawn")
        elif len(segs) == 1:
            Path(segs[0][0]).replace(pic)
        elif not join([s[0] for s in segs], pic):
            raise RuntimeError("the V1 clips could not be joined")
        for s in segs:
            Path(s[0]).unlink(missing_ok=True)
    snd = _sound(pl, clips, infos, hold, fps, cwd, run, volx) if need_sound else None
    out = cwd / (final_name + ".mov")
    if snd is None:
        pic.replace(out)
    else:
        if run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(pic), "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", str(snd), "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "pcm_f32le", str(out)], echo_cmd=False) != 0 or not out.exists():
            raise RuntimeError("the V1 picture and sound could not be put together")
        snd.unlink(missing_ok=True); pic.unlink(missing_ok=True)
    say(f"[worker] V1: {total} frames at {float(fps):g} fps ({float(total / fps):.3f}s), {len(pl)} clip(s){', ' + str(sum(1 for x in hold if x)) + ' transition(s) - nothing moved' if any(hold) else ''}")
    return out, fps, "picture" if copied else ""


def _cross(segs, name, fps, out, run, say, most=24):
    """the segments joined, a transition over the frames a segment is held under the next (cuts where it is not); in parts of `most`"""
    r = f"{fps.numerator}/{fps.denominator}"
    parts, k = [], 0
    while k < len(segs):                                     # parts end where a cut is, or after `most` files
        j = k
        while j + 1 < len(segs) and segs[j][2]:
            j += 1
        parts.append(segs[k:j + 1]); k = j + 1
    made = []
    for q, g in enumerate(parts):
        if len(g) == 1:
            made.append(g[0][0]); continue
        cur, at = g[0][0], 0
        for a in range(0, len(g) - 1, most):                 # a long run of transitions: piece by piece, each one ffmpeg
            chunk = g[a:a + most + 1]
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(cur)] + [x for s in chunk[1:] for x in ("-i", str(s[0]))]
            fc = [f"[{i}:v]settb=AVTB,fps={r},format=yuv420p,setpts=N/({r})/TB[v{i}]" for i in range(len(chunk))]
            prev, pos = "v0", at
            for i in range(1, len(chunk)):
                pos += chunk[i - 1][1]
                d = Fraction(chunk[i - 1][2]) / fps
                fc.append(f"[{prev}][v{i}]xfade=transition={name}:duration={float(d):.6f}:offset={max(0.0, float(Fraction(pos) / fps) - 0.0005):.6f}[x{i}]")
                prev = f"x{i}"
            tmp = Path(out).with_name(f"v1x_{q:03d}_{a:03d}.mov")
            n = pos + chunk[-1][1] + chunk[-1][2]
            cmd += ["-filter_complex", ";".join(fc) + f";[{prev}]fps={r}[o]", "-map", "[o]", "-frames:v", str(n)] + ENC + ["-video_track_timescale", str(fps.numerator * 512 if fps.numerator < 1000 else fps.numerator), str(tmp)]
            if run(cmd, echo_cmd=False) != 0 or not tmp.exists():
                return None
            cur, at = tmp, pos
        made.append(cur)
    if len(made) == 1:
        Path(made[0]).replace(out)
        return out
    lst = Path(out).with_name("v1x_list.txt")
    lst.write_text("".join("file '" + Path(s).as_posix().replace("'", "'\\''") + "'\n" for s in made), encoding="utf-8")
    ok = run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-map", "0:v:0", "-c", "copy", "-an", str(out)], echo_cmd=False) == 0
    return out if ok and Path(out).exists() else None
