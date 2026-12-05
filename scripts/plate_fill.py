#!/usr/bin/env python3
"""bitGen Studio — 🧽 AI PLATE (3.189.0): 🩹 Remove's "AI plate (LTX 2.5)" Way - an object taken out of a shot by
LTX 2.5 with Lightricks' in-outpainting IC-LoRA, through ComfyUI. Started by lib/sceneTools.fill (method "ltx").

Tim (verbatim): "can we add lora to addons? and automate it's dl and rename in the right folder..and
https://github.com/AInVFX/ainvfx-paintaplate" -> "go with your suggestions".

    python scripts/plate_fill.py job.json
job = vfill.py's job (input, output, from, to, hole {file, kind alpha|grey, t0, invert}, grow, feather, ref {file, t})
      + ltx {prompt, short (the render's short side, 544), seed (-1 = random), strength (frame 1's pull, 0.7),
             config (bitGen's config: ComfyUI's address)}
  1. the range at 24 fps in chunks of up to 121 frames (scripts/plate_graph.chunks - each chunk starts on the last
     frame of the one before, that frame already cleaned = the next chunk's frame 1, so they join);
  2. per chunk: the plate + the hole (white = goes) cut at the render size, uploaded; frame 1 = your ✎ painted frame
     (when it is at the range's start) or the chunk before's last frame; the graph (plate_graph.build) checked against
     THIS ComfyUI (node packs, the LoRA, the LTX files by their names here) and rendered;
  3. the whole clip again at its own size and fps: inside the hole (grown + feathered as the panel says) the cleaned
     plate, its colour met to the frame round the hole; everything else as it was; its sound copied.
stdout: JSON lines {"p", "stage"}; the end {"ok", "frames", "filled", "chunks", "seed"}
"""
import json
import os
import random
import subprocess
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plate_graph as PG  # noqa: E402
import scene_io as sio  # noqa: E402

try:
    import cv2
except Exception:  # noqa: BLE001
    cv2 = None

VIDEO_EXT = (".mp4", ".webm", ".mov", ".mkv")


def log(msg):
    sys.stderr.write(str(msg) + "\n")
    sys.stderr.flush()


def holes(hole, a, b, w, h, fps):
    """(the hole of each frame from a to b at w x h, fps) as 0/1 uint8 - the cut-out's alpha or a grey mask video"""
    import vfill  # noqa: E402 - its Holes reader (no OpenCV needed to read)
    return vfill.Holes(hole, a, b, w, h, fps)


def first_video(outputs):
    for node_out in (outputs or {}).values():
        if isinstance(node_out, dict):
            for lst in node_out.values():
                if isinstance(lst, list):
                    for it in lst:
                        if isinstance(it, dict) and str(it.get("filename") or "").lower().endswith(VIDEO_EXT):
                            return it
    return None


def run_ff(args, what):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(f"ffmpeg failed {what}: {(r.stderr or '').strip()[-300:]}")


LORA_LOADERS = ("LoraLoaderModelOnly", "LTXICLoRALoaderModelOnly")
INOUT_RULE = (PG.LORA_RE, "the LTX in-outpainting LoRA is not in ComfyUI's loras folder - Settings -> Add-ons -> "
              "🧽 AI plate LoRA (LTX) downloads it (huggingface.co/Lightricks/LTX-2.3-22b-IC-LoRA-In-Outpainting)")


def check_graph(cc, base, graph, info_cache, rules=(INOUT_RULE,), models=None, hints=None):
    """every node class + every model file against THIS ComfyUI (names fixed in place) - else SystemExit with the fix.
    rules: (regex, message) per LoRA kind - a LoRA loader's file is matched by its own name, else by its rule's regex"""
    import model_match as MM
    import swap_graph as SG
    hints = {**PG.PACK_HINT, **(hints or {})}
    models = models or PG.MODELS
    missing = []
    for ct in sorted({v.get("class_type") for v in graph.values()}):
        if ct in info_cache:
            continue
        got = cc.object_info(base, ct)
        if isinstance(got, dict) and ct in got:
            info_cache[ct] = got[ct]
        else:
            missing.append(ct)
    if missing:
        raise SystemExit("ComfyUI does not have these node types: "
                         + ", ".join(f"{m} ({hints.get(m, 'install the missing custom nodes')})" for m in missing)
                         + ". Manager -> Install Missing Custom Nodes, then restart ComfyUI.")
    for v in graph.values():
        ct = v.get("class_type")
        if ct in LORA_LOADERS:
            loras = SG.lora_names(info_cache, ct)
            raw = str(v["inputs"].get("lora_name"))
            want = os.path.basename(raw.replace("\\", "/")).lower()
            rule = next((r for r in rules if r[0].search(raw)), None)
            hit = [x for x in loras if os.path.basename(x.replace("\\", "/")).lower() == want]
            if not hit and rule:
                hit = [x for x in loras if rule[0].search(os.path.basename(x.replace("\\", "/")))]
            if not hit:
                raise SystemExit(rule[1] if rule else f"the LoRA {raw} is not in ComfyUI's loras folder")
            v["inputs"]["lora_name"] = hit[0]
            continue
        spec = models.get(ct)
        if not spec:
            continue
        key, pat, what, where = spec
        want = v["inputs"].get(key)
        if not isinstance(want, str):
            continue
        sp = ((info_cache.get(ct) or {}).get("input") or {})
        listed = SG.combo_list((sp.get("required") or {}).get(key) or (sp.get("optional") or {}).get(key))
        name, how = MM.best(listed, want, pat)
        if name is None:
            raise SystemExit(f"{what} is not in ComfyUI: nothing like {want} is in {ct}.{key} - {where}")
        if how in ("subfolder", "similar"):
            log(f"[plate] {what}: {want} -> {name}")
        v["inputs"][key] = name


def write_mask(path, hole_gen, n, w, h):
    """the hole as a white-on-black h264 (near lossless) - n frames, the last one held"""
    wr = sio.Writer(path, w, h, PG.FPS, "h264", crf=4)
    last = np.zeros((h, w), np.uint8)
    any_hole = False
    try:
        for _ in range(n):
            m = hole_gen.next()
            if m is not None:
                last = m
            any_hole = any_hole or bool(last.any())
            wr.write(np.repeat((last * 255)[..., None], 3, axis=2))
    finally:
        wr.close()
    return any_hole


def save_png(path, rgb):
    if cv2 is not None:
        cv2.imwrite(path, cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
        return
    h, w = rgb.shape[:2]
    run = subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-i", "-",
                          "-frames:v", "1", path], input=np.ascontiguousarray(rgb).tobytes(), capture_output=True)
    if run.returncode != 0:
        raise SystemExit("could not write the frame-1 picture")


def main():
    job = json.load(open(sys.argv[1], "r", encoding="utf-8"))
    if cv2 is None:
        raise SystemExit("the AI plate needs OpenCV (pip install opencv-python-headless)")
    try:
        import comfy_client as cc
        import comfy_progress as CP
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"the ComfyUI modules could not be imported: {e}")
    src, out = job["input"], job["output"]
    L = job.get("ltx") or {}
    P = sio.probe(src)
    if not P["w"]:
        raise SystemExit("not a video: " + os.path.basename(src))
    fps, W0, H0 = P["fps"], P["w"], P["h"]
    a = max(0.0, float(job.get("from") or 0))
    b = float(job.get("to") or P["dur"] or a + 5)
    if P["dur"]:
        b = min(b, P["dur"])
    if b - a < 3.0 / PG.FPS:
        raise SystemExit("nothing to clean: the range is empty")
    if b - a > 60:
        raise SystemExit("the AI plate does at most 60 s at a time (12 chunks) - split the clip")
    W, H = PG.size(W0, H0, L.get("short") or 544)
    total = max(2, int(round((b - a) * PG.FPS)))
    plan = PG.chunks(total)
    seed = int(L.get("seed") if L.get("seed") is not None else -1)
    if seed < 0:
        seed = random.randrange(0, 2 ** 31)
    kx = W / float(W0)
    grow_r = max(0, int(round(float(job.get("grow") or 0) * kx)))
    cfg = L.get("config") or {}
    base = cc.base_url(cfg)
    try:
        cc.preflight(base)
    except cc.ComfyError as e:
        raise SystemExit(str(e))
    sio.say(p=0.01, stage=f"{len(plan)} chunk(s) at {W}x{H}")

    # frame 1 of chunk 1: the ✎ painted frame, when it is the range's first frame
    R = job.get("ref") or {}
    hero0 = None
    if R.get("file") and os.path.exists(R["file"]):
        if abs(float(R.get("t") or a) - a) <= 0.5:
            hero0 = R["file"]
        else:
            log(f"[plate] the painted frame is at {float(R.get('t') or 0):.2f}s - the AI plate takes it as frame 1 only at the "
                f"range's start ({a:.2f}s); it is left out")
    tmp = tempfile.mkdtemp(prefix="bg-plate-")
    cache, done = {}, []          # done: (path of the chunk's cleaned frames at W x H, how many to keep)
    prev_last = None
    try:
        for ci, (s, keep, render) in enumerate(plan):
            t0 = a + s / float(PG.FPS)
            plate, mask = os.path.join(tmp, f"plate{ci}.mp4"), os.path.join(tmp, f"hole{ci}.mp4")
            run_ff(PG.cut_args(src, plate, t0, render, W, H), "cutting the chunk")
            hg = holes(job.get("hole"), t0, t0 + render / float(PG.FPS) + 0.1, W, H, PG.FPS)
            if not hg.ok:
                raise SystemExit("what to take out? (a cut-out, or the clip's masks)")
            write_mask(mask, hg, render, W, H)
            hero = None
            if ci == 0 and hero0:
                hero = hero0
            elif prev_last is not None:
                hero = os.path.join(tmp, f"frame1_{ci}.png")
                save_png(hero, prev_last)
            up = lambda p, what: cc.upload_image(base, p)  # noqa: E731
            try:
                names = {"video": up(plate, "plate"), "mask": up(mask, "hole"), "hero": up(hero, "frame 1") if hero else ""}
            except Exception as e:  # noqa: BLE001
                raise SystemExit(f"could not upload to ComfyUI: {e}")
            graph = PG.build({**names, "width": W, "height": H, "frames": render, "prompt": L.get("prompt") or PG.PROMPT,
                              "seed": seed + ci, "grow": grow_r, "hero_strength": (float(L.get("strength") or 0.7) if ci == 0 else 0.85),
                              "prefix": "bitgen_plate/clean"})
            check_graph(cc, base, graph, cache)
            for _nid, _key, _old, new in cc.canonicalise_combos(base, graph):
                log(f"[plate] matched ComfyUI's spelling -> {new}")
            lo, span = 0.03 + 0.8 * ci / len(plan), 0.8 / len(plan)

            def say(line, lo=lo, span=span, ci=ci):
                log(line)
                if "[comfy] step " in line:
                    try:
                        v, m = line.split("[comfy] step ", 1)[1].split()[0].split("/")
                        sio.say(p=round(lo + span * min(1.0, int(v) / max(1, int(m))), 3), stage=f"chunk {ci + 1}/{len(plan)}")
                    except (ValueError, IndexError):
                        pass
            sio.say(p=round(lo, 3), stage=f"chunk {ci + 1}/{len(plan)}")
            try:
                cc.clear_before_gen(base, cfg, log, graph)
                _pid, outputs = CP.run(cc, base, graph, say, "cleaning the plate")
            except cc.ComfyError as e:
                raise SystemExit(str(e))
            it = first_video(outputs)
            if not it:
                raise SystemExit("ComfyUI finished but saved no video")
            raw = os.path.join(tmp, f"clean{ci}" + (os.path.splitext(str(it.get("filename")))[1].lower() or ".mp4"))
            cc.download(base, it, raw)
            if not os.path.exists(raw) or os.path.getsize(raw) == 0:
                raise SystemExit(f"downloaded an empty file for {it.get('filename')}")
            fr = [f for _, f in sio.frames(raw, 0, render / float(PG.FPS) + 1, W, H, "rgb24")][:render]
            if not fr:
                raise SystemExit("the cleaned chunk has no frames")
            if max(float(f.mean()) for f in fr[:: max(1, len(fr) // 6)]) < 3:
                raise SystemExit("LTX rendered a black chunk - check the LTX 2.5 files and the LoRA")
            while len(fr) < keep:
                fr.append(fr[-1])
            prev_last = fr[keep - 1]
            first = 0 if ci == 0 else 1          # the shared frame comes from the chunk before
            npy = os.path.join(tmp, f"clean{ci}.npy")
            np.save(npy, np.stack(fr[first:keep]))
            done.append(npy)

        # 3. the whole clip again
        sio.say(p=0.84, stage="encode")
        clean = np.concatenate([np.load(p, mmap_mode="r") for p in done], axis=0)      # the range at 24 fps, W x H
        k0 = int(round(a * fps))
        n_src = max(1, int(round((b - a) * fps)))
        hg = holes(job.get("hole"), a, b + 0.1, W0, H0, fps)
        feather = max(0.0, float(job.get("feather") or 0))
        grow = max(0, int(round(float(job.get("grow") or 0))))
        se = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1, 2 * grow + 1)) if grow else None
        ring_se = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
        webm = out.lower().endswith(".webm")
        part = out + (".part.webm" if webm else ".part.mp4")
        wr = sio.Writer(part, W0, H0, fps, "vp9" if webm else "h264", audio_from=src)
        filled = 0
        try:
            for fi, rgb in sio.frames(src, 0, P["dur"] or b, W0, H0, "rgb24"):
                k = fi - k0
                if 0 <= k < n_src:
                    hm = hg.next()
                    if hm is not None and hm.any():
                        if se is not None:
                            hm = cv2.dilate(hm, se)
                        j = min(len(clean) - 1, int(round(k / fps * PG.FPS)))
                        big = cv2.resize(np.asarray(clean[j]), (W0, H0), interpolation=cv2.INTER_CUBIC).astype(np.float32)
                        ring = (cv2.dilate(hm, ring_se) > 0) & (hm == 0)
                        if ring.sum() > 50:
                            big += np.array(PG.ring_shift(rgb[ring].mean(0), big[ring].mean(0)), np.float32)
                        al = hm.astype(np.float32)
                        if feather > 0.2:
                            r = max(1, int(round(feather / 2.0)))
                            al = cv2.GaussianBlur(cv2.dilate(al, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))), (0, 0), feather / 2.0)
                            al = np.maximum(al, hm.astype(np.float32))
                        al = al[..., None]
                        rgb = np.clip(rgb.astype(np.float32) * (1 - al) + big * al + 0.5, 0, 255).astype(np.uint8)
                        filled += 1
                wr.write(rgb)
                if fi % 15 == 0 and P["dur"]:
                    sio.say(p=round(0.84 + 0.15 * min(1.0, fi / (P["dur"] * fps)), 3), stage="encode")
        finally:
            wn = wr.close()
        os.replace(part, out)
        sio.say(ok=True, frames=wn, filled=filled, chunks=len(plan), seed=seed, size=f"{W}x{H}", **{"from": a, "to": b})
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
