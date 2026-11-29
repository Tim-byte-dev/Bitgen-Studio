"""bitGen Studio — WHO SPEAKS WHEN (3.33.0): runs in the 🗣 Speaker detection add-on's own Python (lib/speakersAddon.js).
    python speakers_local.py <job.json> <out.json>
job = {wav (16 kHz mono), words: [{start, end}], n (speakers, or null = find out), thr, model (the ECAPA folder), device}
-> out = {labels: [per word], count, windows: n}. The voice fingerprints are SpeechBrain's ECAPA-TDNN (VoxCeleb,
Apache-2.0); the grouping is scripts/speaker_cluster.py (numpy).
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import speaker_cluster as C  # noqa: E402


def main(job_file, out_file):
    job = json.load(open(job_file, encoding="utf-8"))
    import torch
    import torchaudio
    try:
        from speechbrain.inference.speaker import EncoderClassifier
    except ImportError:                                   # speechbrain < 1.0
        from speechbrain.pretrained import EncoderClassifier
    kw = {}
    try:
        from speechbrain.utils.fetching import LocalStrategy
        kw["local_strategy"] = LocalStrategy.COPY          # never a symlink (Windows without Developer Mode)
    except ImportError:
        pass
    dev = job.get("device") or ("cuda" if torch.cuda.is_available() else "cpu")
    enc = EncoderClassifier.from_hparams(source=job["model"], savedir=job["model"], run_opts={"device": dev}, **kw)
    wav, sr = torchaudio.load(job["wav"])
    if sr != 16000:
        wav = torchaudio.functional.resample(wav, sr, 16000)
        sr = 16000
    wav = wav.mean(0, keepdim=True)
    words = job.get("words") or []
    wins = C.windows(words)
    print(f"[speakers] {len(words)} words, {len(wins)} windows of speech", flush=True)
    E = []
    with torch.no_grad():
        for a, b in wins:
            seg = wav[:, int(a * sr):max(int(a * sr) + 1600, int(b * sr))]
            E.append(enc.encode_batch(seg.to(dev)).squeeze().detach().cpu().numpy())
    labels = C.cluster(E, n=job.get("n"), thr=float(job.get("thr") or 0.45)) if E else []
    out = C.assign(words, wins, labels) if wins else [0] * len(words)
    json.dump({"labels": out, "count": (max(out) + 1) if out else 0, "windows": len(wins)}, open(out_file, "w"))
    print(f"[speakers] {(max(out) + 1) if out else 0} speaker(s)", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
