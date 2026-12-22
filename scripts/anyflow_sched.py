"""scripts/anyflow_sched.py - 3.500.0: AnyFlow 2's OWN step schedule for MiniMax H3 (misc/worker.py).

Tim (22 Dec): "h3 anyflow works, 4 steps looks awful, 8 steps looks good but lots of artifacting, 16 steps look good and keeps to the
prompt". The H3 AnyFlow style ran ComfyUI's `simple` scheduler under MiniMaxH3SigmaShift(12 / 3): N EVEN steps. AnyFlow's own sampler
(NVlabs/AnyFlow - 4 steps, shift 12 video / 3 audio, final_step_size_scale 0.6, no CFG) makes the LAST step 0.6 of the others:

    a = 1 / (N - 1 + 0.6)      t_k = 1 - k * a   (k = 0 .. N-1), then 0      sigma = s * t / (1 + (s - 1) * t)   (s = 12)

which for N = 4 gives exactly AnyFlow's published video sigmas 1, 0.9689, 0.9057, 0.7059, 0 (the simple scheduler gave
1, 0.973, 0.923, 0.8, 0 - its last noisy step left far more for the final one). The same rule holds for any N.

    sigmas(n, shift)              the list (pure)
    find(g)                       the scheduler to replace: a BasicScheduler (denoise 1) feeding a SamplerCustomAdvanced whose model
                                  path - switches followed by their booleans - reaches MiniMaxH3SigmaShift with an AnyFlow LoRA behind it
                                  -> {sched, shift, steps} | None (pure)
    apply(g, has_manual=True)     -> (g, notes): a ManualSigmas node (ComfyUI core, experimental) with the list, wired into every
                                  `sigmas` input the scheduler fed; the scheduler is left (unused). Without ManualSigmas: unchanged, said.
"""
import json

LAST = 0.6


def sigmas(n, shift=12.0):
    n = int(n)
    if n < 1:
        return []
    a = 1.0 / (n - 1 + LAST)
    ts = [1.0 - k * a for k in range(n)] + [0.0]
    out = []
    for t in ts:
        t = max(0.0, min(1.0, t))
        out.append(1.0 if t >= 1.0 else (shift * t / (1.0 + (shift - 1.0) * t)))
    return out


def _lit(g, link, hops=0):
    """a link's literal value - switches followed by their own boolean (pure)"""
    while isinstance(link, list) and link and hops < 50:
        v = g.get(str(link[0])) or {}
        ins = v.get("inputs") or {}
        if "switch" in str(v.get("class_type", "")).lower() and ("on_true" in ins or "on_false" in ins):
            on = _lit(g, ins.get("switch"), hops + 1)
            link = ins.get("on_true" if on else "on_false")
        elif "value" in ins and not isinstance(ins["value"], list):
            return ins["value"]
        else:
            return None
        hops += 1
    return link


def _model_path(g, link, hops=0):
    """the nodes on a MODEL link's live path, nearest first (switches by their booleans)"""
    out = []
    while isinstance(link, list) and link and hops < 80:
        nid = str(link[0])
        v = g.get(nid) or {}
        ins = v.get("inputs") or {}
        ct = str(v.get("class_type", ""))
        if "switch" in ct.lower() and ("on_true" in ins or "on_false" in ins):
            link = ins.get("on_true" if _lit(g, ins.get("switch")) else "on_false")
        else:
            out.append((nid, v))
            link = ins.get("model")
        hops += 1
    return out


def find(g):
    for sid, s in (g or {}).items():
        if not isinstance(s, dict) or s.get("class_type") != "BasicScheduler":
            continue
        ins = s.get("inputs") or {}
        d = ins.get("denoise", 1)
        if isinstance(d, (int, float)) and not isinstance(d, bool) and d < 1:
            continue
        fed = [k for k, v in g.items() if isinstance(v, dict) and any(isinstance(x, list) and x and str(x[0]) == str(sid) for x in (v.get("inputs") or {}).values())]
        if not fed:
            continue
        path = _model_path(g, ins.get("model"))
        shift = None
        for i, (nid, v) in enumerate(path):
            if v.get("class_type") == "MiniMaxH3SigmaShift":
                shift = (v.get("inputs") or {}).get("shift_video")
                behind = path[i + 1:]
                if not any("lora" in str(w.get("class_type", "")).lower() and "anyflow" in str((w.get("inputs") or {}).get("lora_name", "")).lower() for _, w in behind):
                    shift = None
                break
        if not isinstance(shift, (int, float)) or isinstance(shift, bool):
            continue
        steps = ins.get("steps")
        steps = steps if isinstance(steps, (int, float)) and not isinstance(steps, bool) else _lit(g, steps)
        if not isinstance(steps, (int, float)) or isinstance(steps, bool) or int(steps) < 1:
            continue
        return {"sched": str(sid), "shift": float(shift), "steps": int(steps)}
    return None


def apply(g, has_manual=True):
    f = find(g)
    if not f:
        return g, []
    if not has_manual:
        return g, [f"AnyFlow: this ComfyUI has no ManualSigmas node - its even {f['steps']}-step schedule is used "
                   "(update ComfyUI for AnyFlow's own, with the shorter last step)"]
    sg = sigmas(f["steps"], f["shift"])
    nid = str(max([int(k) for k in g if str(k).isdigit()] + [0]) + 1)
    g[nid] = {"class_type": "ManualSigmas", "inputs": {"sigmas": ", ".join(f"{x:.4f}" for x in sg)},
              "_meta": {"title": "AnyFlow schedule (bitGen)"}}
    n = 0
    for k, v in g.items():
        if k == nid or not isinstance(v, dict):
            continue
        for name, x in (v.get("inputs") or {}).items():
            if isinstance(x, list) and x and str(x[0]) == f["sched"] and name == "sigmas":
                v["inputs"][name] = [nid, 0]
                n += 1
    if not n:
        del g[nid]
        return g, []
    return g, [f"AnyFlow: its own {f['steps']}-step schedule (shift {f['shift']:g}, last step 0.6) - sigmas {', '.join(f'{x:.3f}' for x in sg)}"]


if __name__ == "__main__":
    import sys
    print(json.dumps(sigmas(int(sys.argv[1]) if len(sys.argv) > 1 else 4, float(sys.argv[2]) if len(sys.argv) > 2 else 12.0)))
