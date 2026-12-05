#!/usr/bin/env python3
"""bitGen Studio — 🎨 REPAINT THROUGH THE SHOT (3.190.0): a frame you painted or relit, carried through a timeline clip
by LTX Ripple (Tim's own workflow, comfy_workflows/LTX_Ripple_FFAF_Edit_v11_api.json, patched by
scripts/ripple_graph.py) through ComfyUI. Started by lib/sceneTools.repaint.

Tim (verbatim): "please add these * Paint or relight carried through a clip: the swap dialog's LTX Ripple engine
already does this for one segment. A timeline button for it would be the next step. * The fluid-effects LoRA add-on."

    python scripts/plate_carry.py job.json
job = {input, output, from, to (source s), frame1 {file} (the painted / relit first frame - required), where:
       "frame" (the whole picture) | "cut" (only inside hole - then hole {file, kind, t0, invert}, grow, feather),
       workflow (Tim's workflow file), ltx {prompt, short, seed, strength, steps, config}}
  1. the range at 24 fps in Ripple chunks (scripts/plate_graph.carry_chunks: up to 120 frames kept, each chunk starting
     on the last frame of the one before - that frame, already repainted, is the next chunk's first frame);
  2. per chunk: the clip cut at the render size (stretched, never cropped), Tim's workflow patched (the frame, the
     clip, size, frames, seed, steps, strength, the prompt), checked against THIS ComfyUI, rendered; the still at
     frame 0 dropped;
  3. the whole clip again at its own size + fps: the range replaced (or only the cut-out, feathered), the rest and the
     sound as they were.
stdout: JSON lines {"p", "stage"}; the end {"ok", "frames", "changed", "chunks", "seed", "size"}
"""
import json
import os
import random
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plate_fill as PF  # noqa: E402
import plate_graph as PG  # noqa: E402
import scene_io as sio  # noqa: E402

cv2 = PF.cv2
RIPPLE_RULE = (PG.re.compile(r"ripple", PG.re.I), "the LTX Ripple LoRA is not in ComfyUI's loras folder - Settings -> Models -> "
               "Model catalog -> LTX Ripple (LTX25_Ripple_v11.safetensors, huggingface.co/WepeNerd/LTX-Ripple) into ComfyUI/models/loras")


def main():
    job = json.load(open(sys.argv[1], "r", encoding="utf-8"))
    if cv2 is None:
        raise SystemExit("the repaint needs OpenCV (pip install opencv-python-headless)")
    try:
        import comfy_client as cc
        import comfy_progress as CP
        import ripple_graph as RG
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"the ComfyUI modules could not be imported: {e}")
    src, out = job["input"], job["output"]
    L = job.get("ltx") or {}
    F1 = (job.get("frame1") or {}).get("file") or ""
    if not F1 or not os.path.exists(F1):
        raise SystemExit("which picture? ✎ paint (or relight) the clip's first frame and pick it as frame 1")
    wf = str(job.get("workflow") or "")
    try:
        template = {k: v for k, v in json.load(open(wf, "r", encoding="utf-8")).items() if not k.startswith("_")}
    except (OSError, ValueError) as e:
        raise SystemExit(f"cannot read the Ripple workflow {os.path.basename(wf)} ({e}) - it ships in the full zip's comfy_workflows")
    P = sio.probe(src)
    if not P["w"]:
        raise SystemExit("not a video: " + os.path.basename(src))
    fps, W0, H0 = P["fps"], P["w"], P["h"]
    a = max(0.0, float(job.get("from") or 0))
    b = float(job.get("to") or P["dur"] or a + 5)
    if P["dur"]:
        b = min(b, P["dur"])
    if b - a < 3.0 / PG.FPS:
        raise SystemExit("nothing to repaint: the range is empty")
    if b - a > 60:
        raise SystemExit("the repaint does at most 60 s at a time - split the clip")
    cut_only = job.get("where") == "cut"
    W, H = PG.size(W0, H0, L.get("short") or 544)
    total = max(2, int(round((b - a) * PG.FPS)))
    plan = PG.carry_chunks(total)
    seed = int(L.get("seed") if L.get("seed") is not None else -1)
    if seed < 0:
        seed = random.randrange(0, 2 ** 31)
    cfg = L.get("config") or {}
    base = cc.base_url(cfg)
    try:
        cc.preflight(base)
    except cc.ComfyError as e:
        raise SystemExit(str(e))
    sio.say(p=0.01, stage=f"{len(plan)} chunk(s) at {W}x{H}")
    tmp = tempfile.mkdtemp(prefix="bg-carry-")
    cache, done, prev_last = {}, [], None
    try:
        for ci, (s, keep, render) in enumerate(plan):
            t0 = a + s / float(PG.FPS)
            clip = os.path.join(tmp, f"clip{ci}.mp4")
            PF.run_ff(PG.cut_args(src, clip, t0, render, W, H), "cutting the chunk")
            if ci == 0:
                img = F1
            else:
                img = os.path.join(tmp, f"frame1_{ci}.png")
                PF.save_png(img, prev_last)
            try:
                names = {"image": cc.upload_image(base, img), "video": cc.upload_image(base, clip)}
            except Exception as e:  # noqa: BLE001
                raise SystemExit(f"could not upload to ComfyUI: {e}")
            try:
                graph, notes = RG.patch(template, {
                    "image": names["image"], "video": names["video"], "width": W, "height": H, "frames": render, "fps": PG.FPS,
                    "seed": seed + ci, "steps": L.get("steps") or 8, "prompt": L.get("prompt") or "", "negative": "",
                    "strength": L.get("strength") or 1.35, "loras": [], "prefix": "bitgen_repaint/ripple"})
            except ValueError as e:
                raise SystemExit(str(e))
            for nt in notes:
                PF.log(f"[repaint] {nt}")
            PF.check_graph(cc, base, graph, cache, rules=(RIPPLE_RULE,), models=PG.RIPPLE_MODELS, hints=PG.RIPPLE_HINT)
            for _nid, _key, _old, new in cc.canonicalise_combos(base, graph):
                PF.log(f"[repaint] matched ComfyUI's spelling -> {new}")
            lo, span = 0.03 + 0.8 * ci / len(plan), 0.8 / len(plan)

            def say(line, lo=lo, span=span, ci=ci):
                PF.log(line)
                if "[comfy] step " in line:
                    try:
                        v, m = line.split("[comfy] step ", 1)[1].split()[0].split("/")
                        sio.say(p=round(lo + span * min(1.0, int(v) / max(1, int(m))), 3), stage=f"chunk {ci + 1}/{len(plan)}")
                    except (ValueError, IndexError):
                        pass
            sio.say(p=round(lo, 3), stage=f"chunk {ci + 1}/{len(plan)}")
            try:
                cc.clear_before_gen(base, cfg, PF.log, graph)
                _pid, outputs = CP.run(cc, base, graph, say, "repainting")
            except cc.ComfyError as e:
                raise SystemExit(str(e))
            it = PF.first_video(outputs)
            if not it:
                raise SystemExit("ComfyUI finished but saved no video - the Ripple workflow must end in VHS_VideoCombine")
            raw = os.path.join(tmp, f"carry{ci}" + (os.path.splitext(str(it.get("filename")))[1].lower() or ".mp4"))
            cc.download(base, it, raw)
            if not os.path.exists(raw) or os.path.getsize(raw) == 0:
                raise SystemExit(f"downloaded an empty file for {it.get('filename')}")
            fr = [f for _, f in sio.frames(raw, 0, render / float(PG.FPS) + 1, W, H, "rgb24")][:render]
            if len(fr) < 2:
                raise SystemExit("the repainted chunk has no frames")
            if max(float(f.mean()) for f in fr[:: max(1, len(fr) // 6)]) < 3:
                raise SystemExit("LTX Ripple rendered a black chunk - check the LTX 2.5 files and the Ripple LoRA")
            fr = fr[1:]                              # the still at frame 0 off: fr[k] = the clip's frame k now
            while len(fr) < keep:
                fr.append(fr[-1])
            prev_last = fr[keep - 1]
            npy = os.path.join(tmp, f"carry{ci}.npy")
            np.save(npy, np.stack(fr[(0 if ci == 0 else 1):keep]))
            done.append(npy)

        sio.say(p=0.84, stage="encode")
        new = np.concatenate([np.load(p, mmap_mode="r") for p in done], axis=0)
        k0 = int(round(a * fps))
        n_src = max(1, int(round((b - a) * fps)))
        hg = PF.holes(job.get("hole"), a, b + 0.1, W0, H0, fps) if cut_only else None
        if cut_only and not hg.ok:
            raise SystemExit("only the cut-out? - 🧍 cut it out first (or pick the whole frame)")
        feather = max(0.0, float(job.get("feather") or 0))
        grow = max(0, int(round(float(job.get("grow") or 0))))
        se = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1, 2 * grow + 1)) if grow else None
        webm = out.lower().endswith(".webm")
        part = out + (".part.webm" if webm else ".part.mp4")
        wr = sio.Writer(part, W0, H0, fps, "vp9" if webm else "h264", audio_from=src)
        changed = 0
        try:
            for fi, rgb in sio.frames(src, 0, P["dur"] or b, W0, H0, "rgb24"):
                k = fi - k0
                if 0 <= k < n_src:
                    j = min(len(new) - 1, int(round(k / fps * PG.FPS)))
                    big = cv2.resize(np.asarray(new[j]), (W0, H0), interpolation=cv2.INTER_CUBIC)
                    if not cut_only:
                        rgb = big
                        changed += 1
                    else:
                        hm = hg.next()
                        if hm is not None and hm.any():
                            if se is not None:
                                hm = cv2.dilate(hm, se)
                            al = hm.astype(np.float32)
                            if feather > 0.2:
                                al = np.maximum(cv2.GaussianBlur(al, (0, 0), feather / 2.0), al)
                            al = al[..., None]
                            rgb = np.clip(rgb.astype(np.float32) * (1 - al) + big.astype(np.float32) * al + 0.5, 0, 255).astype(np.uint8)
                            changed += 1
                wr.write(rgb)
                if fi % 15 == 0 and P["dur"]:
                    sio.say(p=round(0.84 + 0.15 * min(1.0, fi / (P["dur"] * fps)), 3), stage="encode")
        finally:
            wn = wr.close()
        os.replace(part, out)
        sio.say(ok=True, frames=wn, changed=changed, chunks=len(plan), seed=seed, size=f"{W}x{H}", **{"from": a, "to": b})
    finally:
        for f in os.listdir(tmp):
            try:
                os.remove(os.path.join(tmp, f))
            except OSError:
                pass
        try:
            os.rmdir(tmp)
        except OSError:
            pass


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        if e.code not in (None, 0):
            sys.stderr.write(str(e.code) + "\n")
            sys.exit(2)
