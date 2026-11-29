"""bitGen Studio — WHO SPEAKS WHEN, the maths (3.33.0, EDITOR-GAP Round 2 item 2): numpy only, so it is tested without the
model. scripts/speakers_local.py (the add-on's Python) gives each stretch of speech a voice fingerprint (ECAPA, 192
numbers), this groups them into speakers and labels the transcript's words.
  regions(words, gap)           the words -> stretches of speech [(a, b)] (a pause longer than `gap` starts a new one)
  windows(words, win, hop)      stretches -> windows [(a, b)] of about `win` s every `hop` s (short stretches: one window)
  cluster(E, n=None, thr=0.45)  fingerprints [k x d] -> labels [k], 0 = who speaks first: average-linkage on cosine
                                similarity, merged while the closest two groups are at least `thr` alike (or down to n);
                                a group of one window that is shorter than the rest is folded into its nearest
  assign(words, wins, labels)   each word -> the label of the window that overlaps it most (the nearest when none)
"""
import numpy as np


def regions(words, gap=0.5):
    out = []
    for w in sorted(words, key=lambda x: float(x["start"])):
        a, b = float(w["start"]), float(w["end"])
        if out and a - out[-1][1] <= gap:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return [(a, b) for a, b in out if b > a]


def windows(words, win=1.5, hop=0.75, gap=0.5, least=0.4):
    out = []
    for a, b in regions(words, gap):
        if b - a < least:
            continue
        if b - a <= win:
            out.append((a, b))
            continue
        t = a
        while t + win <= b + 1e-6:
            out.append((t, t + win))
            t += hop
        if out[-1][1] < b - 0.25:
            out.append((max(a, b - win), b))
    return out


def _norm(E):
    E = np.asarray(E, dtype=np.float64)
    n = np.linalg.norm(E, axis=1, keepdims=True)
    return E / np.maximum(n, 1e-9)


def cluster(E, n=None, thr=0.45):
    k = len(E)
    if k == 0:
        return []
    if k == 1:
        return [0]
    E = _norm(E)
    S = E @ E.T
    groups = [[i] for i in range(k)]

    def sim(g, h):
        return float(S[np.ix_(g, h)].mean())
    while len(groups) > 1:
        best, bi, bj = -2.0, -1, -1
        for i in range(len(groups)):
            for j in range(i + 1, len(groups)):
                s = sim(groups[i], groups[j])
                if s > best:
                    best, bi, bj = s, i, j
        if n is not None:
            if len(groups) <= max(1, int(n)):
                break
        elif best < thr:
            break
        groups[bi] = groups[bi] + groups[bj]
        del groups[bj]
    # a lone window is folded into its nearest group (a cough, a laugh) unless everything is that small
    if n is None and len(groups) > 1:
        big = [g for g in groups if len(g) > 1]
        if big:
            for g in [g for g in groups if len(g) == 1]:
                near = max(big, key=lambda h: sim(g, h))
                if sim(g, near) > thr - 0.25:
                    near.extend(g)
                    groups.remove(g)
    lab = [0] * k
    order = sorted(groups, key=lambda g: min(g))          # 0 = who speaks first
    for li, g in enumerate(order):
        for i in g:
            lab[i] = li
    return lab


def assign(words, wins, labels):
    out = []
    for w in words:
        a, b = float(w["start"]), float(w["end"])
        best, bl, near, nl = 0.0, None, 1e9, 0
        for (x, y), l in zip(wins, labels):
            ov = min(b, y) - max(a, x)
            if ov > best:
                best, bl = ov, l
            d = abs((a + b) / 2 - (x + y) / 2)
            if d < near:
                near, nl = d, l
        out.append(bl if bl is not None else nl)
    return out
