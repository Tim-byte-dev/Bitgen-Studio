#!/usr/bin/env python3
"""deformer_local.py — 🎼 12 stems (3.478.0), run INSIDE <app>/deformer/.venv (lib/deformerAddon.js).

Invoked as `venv-python deformer_local.py <job.json>` (the lib/venv.js runJson contract): reads one job, prints ONE json line on
stdout, logs to stderr.

Job:    {"file": abs song, "out_dir": abs dir, "stem": base name, "src": the DeFormer code dir, "ckpt": abs .pt,
         "device": "auto" | "cuda" | "cpu", "overlap": 0.5, "quiet_db": -50, "half": false (bf16 on the card)}
Answer: {"stems": [{"name", "file", "db"}], "quiet": [{"name", "db"}], "device", "seconds"}  or  {"error": "..."}
A stem quieter than quiet_db (its RMS, dBFS) is not written - an instrument the song does not have comes out near silence, and
twelve layers of mostly nothing would fill the Edit Booth's sixteen. The stems keep the song's own sample rate and length.
"""
import json
import math
import os
import sys
import time


def say(t):
    sys.stderr.write("[deformer] " + str(t) + "\n")
    sys.stderr.flush()


def rms_db(t):
    """RMS of a [C, N] tensor in dBFS (pure on its numbers)"""
    import torch
    v = float(torch.sqrt(torch.mean(t.float() ** 2)).item()) if t.numel() else 0.0
    return -120.0 if v <= 1e-6 else round(20 * math.log10(v), 1)


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "deformer_local: expected <job.json>"}))
        return 2
    with open(sys.argv[1], "r", encoding="utf-8") as fh:
        job = json.load(fh)
    src, ckpt = job.get("file") or "", job.get("ckpt") or ""
    if not os.path.isfile(src):
        print(json.dumps({"error": f"no such file: {src}"}))
        return 1
    if not os.path.isfile(ckpt):
        print(json.dumps({"error": f"the DeFormer weights are not there: {ckpt} - Settings ▸ Add-ons ▸ 🎼 12 stems"}))
        return 1
    if job.get("src"):
        sys.path.insert(0, job["src"])
    out_dir = job.get("out_dir") or os.path.dirname(src)
    os.makedirs(out_dir, exist_ok=True)
    stem = job.get("stem") or os.path.splitext(os.path.basename(src))[0]
    quiet_db = float(job.get("quiet_db", -50))
    try:
        import torch
        from deformer import Separator, load_model, read_audio, write_audio
    except Exception as e:  # noqa: BLE001
        print(json.dumps({"error": f"could not load DeFormer: {e}"}))
        return 1
    dev = job.get("device") or "auto"
    if dev == "auto":
        dev = "cuda" if torch.cuda.is_available() else "cpu"
    t0 = time.time()
    say(f"loading {os.path.basename(ckpt)} on {dev}")
    model = load_model(ckpt, device=dev)
    sep = Separator(model, float(job.get("overlap", 0.5)), int(job.get("batch", 1)))
    wav, sr = read_audio(src)
    say(f"{os.path.basename(src)}: {wav.shape[-1] / sr:.1f} s at {sr} Hz, {wav.shape[0]} channel(s) - separating into {len(model.cfg.sources)} stems")
    half = bool(job.get("half")) and dev == "cuda"
    if half:
        say("half precision (bf16) - less graphics memory")
        with torch.autocast("cuda", dtype=torch.bfloat16):
            out = sep.separate(wav, sr)
    else:
        out = sep.separate(wav, sr)
    stems, quiet = [], []
    for name in model.cfg.sources:
        sig = out[name]
        db = rms_db(sig)
        if db < quiet_db:
            quiet.append({"name": name, "db": db})
            say(f"  {name}: {db} dBFS - nearly silent, left out")
            continue
        f = os.path.join(out_dir, f"{stem}_{name}.wav")
        write_audio(f, sig, sr, "PCM_16")
        stems.append({"name": name, "file": f, "db": db})
        say(f"  {name}: {db} dBFS -> {os.path.basename(f)}")
    print(json.dumps({"stems": stems, "quiet": quiet, "device": dev, "seconds": round(time.time() - t0, 1)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
