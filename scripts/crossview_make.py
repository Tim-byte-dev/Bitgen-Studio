#!/usr/bin/env python3
"""bitGen Studio — 🎥 NEW ANGLE (3.409.0): a timeline clip re-shot from another camera position by Cseti's CrossView-Warp
LoRA on MiniMax H3 Ref2VA, through ComfyUI. Started by lib/crossView.js (the scene-tools job runner, lib/sceneTools.js).

Tim (verbatim): "great please add it and add a visual aid to show camera movements".

    python scripts/crossview_make.py job.json
job = {input, output, warp_output, from, to (source s), workflow, short, seed, quality: fast | full, prompt, move: hold | move,
       pose {az, el, dist}, start {..}, end {..}, interp, hfov, pivot_z, strength, sharp: 0 | 1.5 | 2, out: clip | range, config}
  3.410.0: sharp = ✨ Sharper - a second pass (latent upscale x sharp, the last 2 of 8 steps with the DMD + 2K refiner LoRAs -
  scripts/h3_16gb.py, what 16 GB mode adds; left out WITH A NOTE when this ComfyUI lacks its nodes / files); out "range" =
  only the re-shot range (its own sound) - the timeline puts it on a new layer above the clip (a cut-away).
  1. the range at 24 fps cut to H3's length (17k + 5, 2.3 - 5.9 s - scripts/crossview_graph.frames_for) at the render size;
  2. the workflow (comfy_workflows/h3_crossview_warp.json) patched, checked against THIS ComfyUI (the node pack, MoGe-2,
     the LoRAs - Quality Fast falls back to Full when the DMD turbo LoRA is not there), rendered;
  3. the whole clip again at its own size + fps with the range replaced by the new angle, its own sound kept; the warp
     H3 was given (magenta = what the source camera never saw) saved beside it.
stdout: JSON lines {"p", "stage"}; the end {"ok", "frames", "changed", "seed", "size", "from", "to", "warp", "notes"}
"""
import json
import os
import random
import shutil
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crossview_graph as G  # noqa: E402
import plate_fill as PF  # noqa: E402
import plate_graph as PG  # noqa: E402
import scene_io as sio  # noqa: E402

cv2 = PF.cv2


def pick(outputs, nid):
    """the video a SaveVideo node wrote (its own node id), else None"""
    node = (outputs or {}).get(str(nid)) or {}
    return PF.first_video({nid: node}) if isinstance(node, dict) else None


def sharp_opts(cc, base, scale):
    """what scripts/h3_16gb.apply needs: which of its nodes this ComfyUI has, the LoRA / upscaler files it lists"""
    import re
    import h3_16gb as H16
    import swap_graph as SG
    have, lists = {}, {}
    for cls in sorted(set(H16.NODES.values())):
        try:
            info = (cc.object_info(base, cls) or {}).get(cls)
        except Exception:  # noqa: BLE001 - absent
            info = None
        have[cls] = bool(info)
        if cls == H16.NODES["upscaler"] and info:
            lists["upscaler"] = SG.combo_list(((info.get("input") or {}).get("required") or {}).get("model_name"))
    try:
        li = (cc.object_info(base, "LoraLoaderModelOnly") or {}).get("LoraLoaderModelOnly") or {}
        lists["lora"] = SG.combo_list(((li.get("input") or {}).get("required") or {}).get("lora_name"))
    except Exception:  # noqa: BLE001
        lists["lora"] = []

    def listed(name, pool):
        return next((x for x in pool or [] if re.split(r"[\\/]", x)[-1].lower() == name.lower()), None)
    files = {k: listed(H16.FILES[k], lists.get("upscaler" if k == "upscaler" else "lora")) for k in H16.FILES}
    return H16, {"scale": scale, "have": have, "files": files, "kitchen": False}


def main():
    job = json.load(open(sys.argv[1], "r", encoding="utf-8"))
    if cv2 is None:
        raise SystemExit("a new angle needs OpenCV (pip install opencv-python-headless)")
    try:
        import comfy_client as cc
        import comfy_progress as CP
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"the ComfyUI modules could not be imported: {e}")
    src, out = job["input"], job["output"]
    wf = str(job.get("workflow") or "")
    try:
        template = json.load(open(wf, "r", encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise SystemExit(f"cannot read the new-angle workflow {os.path.basename(wf)} ({e}) - it ships in comfy_workflows")
    P = sio.probe(src)
    if not P["w"]:
        raise SystemExit("not a video: " + os.path.basename(src))
    fps, W0, H0 = P["fps"], P["w"], P["h"]
    a = max(0.0, float(job.get("from") or 0))
    b = float(job.get("to") or P["dur"] or a + 5)
    if P["dur"]:
        b = min(b, P["dur"])
    try:
        n = G.frames_for(b - a)
    except ValueError as e:
        raise SystemExit(str(e))
    W, H = G.size(W0, H0, job.get("short") or 544)
    seed = int(job.get("seed") if job.get("seed") is not None else -1)
    if seed < 0:
        seed = random.randrange(0, 2 ** 31)
    cfg = job.get("config") or {}
    base = cc.base_url(cfg)
    try:
        cc.preflight(base)
    except cc.ComfyError as e:
        raise SystemExit(str(e))
    sio.say(p=0.01, stage=f"{n} frames at {W}x{H}")
    tmp = tempfile.mkdtemp(prefix="bg-angle-")
    try:
        clip = os.path.join(tmp, "clip.mp4")
        PF.run_ff(PG.cut_args(src, clip, a, n, W, H), "cutting the range")
        try:
            up = cc.upload_image(base, clip)
        except Exception as e:  # noqa: BLE001
            raise SystemExit(f"could not upload the clip to ComfyUI: {e}")
        o = {k: job.get(k) for k in ("quality", "prompt", "move", "pose", "start", "end", "interp", "hfov", "pivot_z", "strength")}
        o.update({"video": up, "width": W, "height": H, "frames": n, "seed": seed, "prefix": "bitgen_angle/take"})
        notes = []
        cache = {}
        for attempt in (0, 1):
            try:
                graph, pn = G.patch(template, o)
            except ValueError as e:
                raise SystemExit(str(e))
            try:
                PF.check_graph(cc, base, graph, cache, rules=(G.LORA_RULE, G.DMD_RULE), models=G.MODELS, hints=G.HINTS)
                break
            except SystemExit as e:
                if attempt == 0 and str(e.code) == G.DMD_RULE[1] and o.get("quality") != "full":
                    notes.append("the DMD 8-step turbo LoRA is not in ComfyUI - rendered at Quality Full (20 steps) instead")
                    o["quality"] = "full"
                    continue
                raise
        notes += pn
        sharp = G.sharp_of(job.get("sharp"))
        if sharp:
            H16, so = sharp_opts(cc, base, sharp)
            graph, sn, done = G.sharp_patch(graph, H16.apply, so)
            notes += sn
            if done:
                sio.say(p=0.04, stage=f"✨ sharper: x{sharp:g}")
        for nt in notes:
            PF.log(f"[angle] {nt}")
        for _nid, _key, _old, new in cc.canonicalise_combos(base, graph):
            PF.log(f"[angle] matched ComfyUI's spelling -> {new}")

        def say(line):
            PF.log(line)
            if "[comfy] step " in line:
                try:
                    v, m = line.split("[comfy] step ", 1)[1].split()[0].split("/")
                    sio.say(p=round(0.05 + 0.75 * min(1.0, int(v) / max(1, int(m))), 3), stage="rendering the new angle")
                except (ValueError, IndexError):
                    pass
        sio.say(p=0.05, stage="geometry + warp + render")
        try:
            cc.clear_before_gen(base, cfg, PF.log, graph)
            _pid, outputs = CP.run(cc, base, graph, say, "new angle")
        except cc.ComfyError as e:
            raise SystemExit(str(e))
        it = pick(outputs, "43") or PF.first_video(outputs)
        if not it:
            raise SystemExit("ComfyUI finished but saved no video - the new-angle workflow ends in SaveVideo")
        raw = os.path.join(tmp, "take" + (os.path.splitext(str(it.get("filename")))[1].lower() or ".mp4"))
        cc.download(base, it, raw)
        if not os.path.exists(raw) or os.path.getsize(raw) == 0:
            raise SystemExit(f"downloaded an empty file for {it.get('filename')}")
        warp_name = ""
        wit = pick(outputs, "45")
        wout = str(job.get("warp_output") or "")
        if wit and wout:
            try:
                cc.download(base, wit, wout)
                warp_name = os.path.basename(wout)
            except Exception as e:  # noqa: BLE001
                PF.log(f"[angle] the warp preview could not be fetched: {e}")
        RP = sio.probe(raw)
        RW, RH = (RP["w"], RP["h"]) if RP["w"] and RP["h"] else (W, H)     # ✨ sharper: the take is bigger than W x H
        fr = [f for _, f in sio.frames(raw, 0, n / float(G.FPS) + 1, RW, RH, "rgb24")][:n]
        if len(fr) < 2:
            raise SystemExit("the new angle has no frames")
        if max(float(f.mean()) for f in fr[:: max(1, len(fr) // 6)]) < 3:
            raise SystemExit("H3 rendered a black clip - check the MiniMax H3 files and the CrossView-Warp LoRA")

        sio.say(p=0.84, stage="encode")
        if job.get("out") == "range":
            # only the re-shot range: n frames at 24 fps, the clip's size, the range's own sound - a cut-away
            webm = out.lower().endswith(".webm")
            part = out + (".part.webm" if webm else ".part.mp4")
            wr = sio.Writer(part, W0, H0, G.FPS, "vp9" if webm else "h264", audio_from=src, audio_range=(a, n / float(G.FPS)))
            try:
                for i, f in enumerate(fr):
                    wr.write(cv2.resize(f, (W0, H0), interpolation=cv2.INTER_CUBIC) if (RW, RH) != (W0, H0) else f)
                    if i % 15 == 0:
                        sio.say(p=round(0.84 + 0.15 * i / max(1, len(fr)), 3), stage="encode")
            finally:
                wn = wr.close()
            os.replace(part, out)
            sio.say(ok=True, frames=wn, changed=len(fr), seed=seed, size=f"{RW}x{RH}", warp=warp_name, notes=notes[:10], out="range",
                    **{"from": a, "to": round(a + n / float(G.FPS), 3)})
            return
        k0 = int(round(a * fps))
        n_src = max(1, int(round(n / float(G.FPS) * fps)))
        webm = out.lower().endswith(".webm")
        part = out + (".part.webm" if webm else ".part.mp4")
        wr = sio.Writer(part, W0, H0, fps, "vp9" if webm else "h264", audio_from=src)
        changed = 0
        try:
            for fi, rgb in sio.frames(src, 0, P["dur"] or b, W0, H0, "rgb24"):
                k = fi - k0
                if 0 <= k < n_src:
                    j = min(len(fr) - 1, int(round(k / fps * G.FPS)))
                    rgb = cv2.resize(fr[j], (W0, H0), interpolation=cv2.INTER_CUBIC)
                    changed += 1
                wr.write(rgb)
                if fi % 15 == 0 and P["dur"]:
                    sio.say(p=round(0.84 + 0.15 * min(1.0, fi / (P["dur"] * fps)), 3), stage="encode")
        finally:
            wn = wr.close()
        os.replace(part, out)
        sio.say(ok=True, frames=wn, changed=changed, seed=seed, size=f"{RW}x{RH}", warp=warp_name, notes=notes[:10], out="clip",
                **{"from": a, "to": round(a + n / float(G.FPS), 3)})
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        if e.code not in (None, 0):
            sys.stderr.write(str(e.code) + "\n")
            sys.exit(2)
