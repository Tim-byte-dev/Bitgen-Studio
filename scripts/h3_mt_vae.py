#!/usr/bin/env python3
"""bitGen Studio - scripts/h3_mt_vae.py (3.248.0): the H3 multi-pass video VAE (lovartai/H3-VAE-MT) as a ComfyUI VAE file.

Tim: "https://huggingface.co/lovartai/H3-VAE-MT would this be worthwhile?" -> "yeh, maybe just put it in the addons list".
H3-VAE-MT is MiniMax H3's VAE with ONLY the decoder fine-tuned (the encoder frozen) so a clip that goes through H3 again and
again (a swap, then a swap of the result, an extend ...) loses less each round. It ships in the Diffusers layout; ComfyUI loads
its own single file (models/vae/minimax_h3_video_vae_fp16.safetensors). Key names are NOT guessed: every tensor of the ComfyUI
file is matched to the fine-tune's by its VALUES -
  1. exact  - the frozen encoder: the same numbers (as fp16) in both files, one each;
  2. close  - the fine-tuned decoder: the same shape and the highest cosine likeness (a fine-tune stays close to where it
              started), mutual best, clearly ahead of the runner-up;
  3. by its neighbours - what 1 / 2 could not tell apart (all-ones norms, zero biases): the module path learned from the
              confident pairs (a.b.c.conv1.weight -> x.y.conv1.weight gives a.b.c. -> x.y.) applied to its name.
Anything left over that could hold fine-tuned weights refuses the whole thing (nothing written). The result has the ComfyUI
file's names, dtypes and metadata with the fine-tune's numbers: models/vae/minimax_h3_video_vae_mt_fp16.safetensors.

  python scripts/h3_mt_vae.py --models <ComfyUI models dir> [--src <a folder with the Diffusers vae/*.safetensors>]
  (no --src: downloaded with huggingface_hub, HF_TOKEN from the environment; only vae/*, not the audio VAE)
Pure (scripts/test-h3mtvae.py): match(orig, mt) -> {o_key: m_key}, report.
"""
import argparse, glob, hashlib, json, os, sys

REPO = "lovartai/H3-VAE-MT"
ORIG = "minimax_h3_video_vae_fp16.safetensors"
OUT = "minimax_h3_video_vae_mt_fp16.safetensors"


def say(t):
    print(t, flush=True)


def _np(t):
    """a tensor (torch, any dtype) or an array -> float32 numpy (the matching needs no GPU and no torch maths)"""
    import numpy as np
    if hasattr(t, "detach"):
        return t.detach().float().cpu().numpy()
    return np.asarray(t, dtype=np.float32)


def _flat(t, k=200000):
    """a fixed sample of a tensor's numbers (float32) - enough to compare, fast on big convs"""
    import numpy as np
    v = _np(t).reshape(-1)
    if v.size <= k:
        return v.astype(np.float64)
    return v[np.linspace(0, v.size - 1, k).astype(np.int64)].astype(np.float64)


def _cos(a, b):
    import numpy as np
    na, nb = float(np.linalg.norm(a)), float(np.linalg.norm(b))
    if na < 1e-12 or nb < 1e-12:
        return 1.0 if na < 1e-12 and nb < 1e-12 else 0.0
    return float(np.dot(a, b) / (na * nb))


def _hash(t):
    import numpy as np
    return hashlib.sha1(np.ascontiguousarray(_np(t).astype(np.float16)).tobytes()).hexdigest() + str(tuple(t.shape))


def match(orig, mt, log=say):
    """orig, mt: {name: tensor}. -> (pairs {orig_name: mt_name}, report dict). Raises ValueError when it cannot be sure."""
    pairs, used = {}, set()
    # 1. exact (the frozen encoder) - one each way
    ho, hm = {}, {}
    for k, t in orig.items():
        ho.setdefault(_hash(t), []).append(k)
    for k, t in mt.items():
        hm.setdefault(_hash(t), []).append(k)
    exact = 0
    for h, ks in ho.items():
        ms = hm.get(h, [])
        if len(ks) == 1 and len(ms) == 1:
            pairs[ks[0]] = ms[0]; used.add(ms[0]); exact += 1
    # 2. close: mutual best cosine among the same shape
    sims = []
    by_shape = {}
    for k, t in mt.items():
        if k not in used:
            by_shape.setdefault(tuple(t.shape), []).append(k)
    flat_m = {}
    best_o = {}
    for ko, to in orig.items():
        if ko in pairs:
            continue
        cands = [k for k in by_shape.get(tuple(to.shape), []) if k not in used]
        if not cands:
            continue
        fo = _flat(to)
        sc = []
        for km in cands:
            if km not in flat_m:
                flat_m[km] = _flat(mt[km])
            sc.append((_cos(fo, flat_m[km]), km))
        sc.sort(reverse=True)
        best_o[ko] = sc
    best_m = {}
    for ko, sc in best_o.items():
        for s, km in sc:
            if km not in best_m or s > best_m[km][0]:
                best_m[km] = (s, ko)
    close = 0
    for ko, sc in best_o.items():
        s, km = sc[0]
        second = sc[1][0] if len(sc) > 1 else -1.0
        if s >= 0.9 and s - second >= 0.01 and best_m.get(km, (0, None))[1] == ko and km not in used:
            pairs[ko] = km; used.add(km); close += 1; sims.append(s)
    # 3. by the neighbours: module paths learned from the confident pairs
    def split(k):
        p = k.split(".")
        return p

    def learn():
        mp = {}
        for ko, km in pairs.items():
            a, b = split(ko), split(km)
            n = 0
            while n < min(len(a), len(b)) and a[-1 - n] == b[-1 - n]:
                n += 1
            if n == 0:
                continue
            po, pm = ".".join(a[:len(a) - n]), ".".join(b[:len(b) - n])
            mp.setdefault(pm, {}).setdefault(po, 0)
            mp[pm][po] += 1
        # a module path that maps to one place only
        return {pm: max(d.items(), key=lambda x: x[1])[0] for pm, d in mp.items() if len(d) == 1}
    neigh = 0
    for _ in range(4):
        prefix = learn()
        grown = 0
        left_o = {k for k in orig if k not in pairs}
        for km in sorted(mt):
            if km in used:
                continue
            parts = split(km)
            for cut in range(len(parts) - 1, 0, -1):
                pm = ".".join(parts[:cut])
                if pm not in prefix:
                    continue
                po = prefix[pm]
                ko = (po + "." if po else "") + ".".join(parts[cut:])
                if ko in left_o and tuple(orig[ko].shape) == tuple(mt[km].shape):
                    pairs[ko] = km; used.add(km); left_o.discard(ko); grown += 1
                break
        neigh += grown
        if not grown:
            break
    left_o = [k for k in orig if k not in pairs]
    left_m = [k for k in mt if k not in used]
    shapes_m = {tuple(mt[k].shape) for k in left_m}
    # an original tensor left with a fine-tune tensor of its shape also left = we could not tell -> refuse
    unsure = [k for k in left_o if tuple(orig[k].shape) in shapes_m]
    report = {"orig": len(orig), "mt": len(mt), "exact": exact, "close": close, "neighbours": neigh, "kept_original": len(left_o),
              "unused_mt": len(left_m), "unsure": unsure[:12], "min_sim": round(min(sims), 4) if sims else None}
    if not exact:
        raise ValueError("no tensor of the fine-tune equals the original's encoder - this is not a fine-tune of the installed H3 VAE")
    if unsure:
        raise ValueError(f"{len(unsure)} tensors could not be matched for sure (e.g. {unsure[:3]}) - nothing written")
    if left_m and any(tuple(mt[k].shape) in {tuple(orig[o].shape) for o in orig} for k in left_m) and len(left_m) > len(mt) * 0.02:
        raise ValueError(f"{len(left_m)} tensors of the fine-tune found no place (e.g. {left_m[:3]}) - nothing written")
    return pairs, report


def load_dir(d):
    from safetensors.torch import load_file
    out = {}
    files = sorted(glob.glob(os.path.join(d, "**", "*.safetensors"), recursive=True))
    if not files:
        raise ValueError(f"no .safetensors in {d}")
    for f in files:
        out.update(load_file(f, device="cpu"))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", required=True)
    ap.add_argument("--src", default="")
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args()
    from safetensors import safe_open
    from safetensors.torch import save_file, load_file
    vdir = os.path.join(a.models, "vae")
    orig_path = os.path.join(vdir, ORIG)
    if not os.path.isfile(orig_path):
        say(f"[error] {ORIG} is not in {vdir} - install MiniMax H3 (the Model catalog's H3 video VAE) first"); return 2
    src = a.src
    if not src:
        from huggingface_hub import snapshot_download
        say(f"[..] downloading {REPO} vae/ (the video VAE only - a few GB)")
        src = os.path.join(snapshot_download(REPO, allow_patterns=["vae/*"], token=(os.environ.get("HF_TOKEN") or None)), "vae")
    say(f"[..] reading the fine-tune ({src}) and the installed {ORIG}")
    mt = load_dir(src)
    orig = load_file(orig_path, device="cpu")
    with safe_open(orig_path, framework="pt") as f:
        meta = f.metadata() or {}
    say(f"[..] matching {len(orig)} tensors by their values")
    try:
        pairs, rep = match(orig, mt)
    except ValueError as e:
        say(f"[error] {e}"); return 3
    say("[ok] matched: " + json.dumps(rep))
    out = {}
    for k, t in orig.items():
        out[k] = mt[pairs[k]].to(t.dtype).contiguous() if k in pairs else t
    meta = dict(meta); meta["bitgen"] = f"H3-VAE-MT decoder ({REPO}) on {ORIG}'s layout - scripts/h3_mt_vae.py 3.248.0"
    dst = os.path.join(vdir, a.out); tmp = dst + ".tmp"
    save_file(out, tmp, metadata=meta); os.replace(tmp, dst)
    say(f"[ok] wrote {dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
