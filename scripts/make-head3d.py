#!/usr/bin/env python3
"""Makes static/head3d/head.bin.gz + head.json, the 3D head of the Character creator (3.574.0).

  python3 scripts/make-head3d.py gnm_head.npz identity_decoder_model.npz expression_decoder_model.npz head_sparse_68.txt

In: Google's GNM Head 3.0 (Apache License 2.0, github.com/google/GNM - the .npz of version 3.0 is in that repository's history before
commit ca7ed5b, the two decoders at 5713f60). Out: the same head in whole numbers (a tenth of the size), with bitGen's own named
sliders worked out here: each one moves ONE measure of the face by its usual spread and leaves the other measures where they are."""
import gzip, json, sys
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "static" / "head3d"
TEETH = 12
d = np.load(sys.argv[1]); idd = np.load(sys.argv[2]); exd = np.load(sys.argv[3])
LM = np.loadtxt(sys.argv[4])
V = d["template_vertex_positions"].astype(np.float64); N = len(V)
IB = d["vertex_identity_basis"].astype(np.float64); EB = d["expression_basis"].astype(np.float64)
G = {str(k): np.where(w > 0)[0] for k, w in zip(d["vertex_group_names"], d["vertex_groups"])}
Q = d["quads"]; lmI = LM[:, 0::2].astype(int); lmW = LM[:, 1::2]; lmW = lmW / lmW.sum(1, keepdims=True)
keep = list(range(173)) + list(range(173, 173 + TEETH))

# ---- measures: every one a straight sum of coordinates, as rows {vertex: weight * axis}
def pt(i):
    return {int(a): float(w) for a, w in zip(lmI[i], lmW[i])}
def avg(idx):
    return {int(i): 1.0 / len(idx) for i in idx}
def comb(*parts):
    o = {}
    for s, p in parts:
        for k, w in p.items(): o[k] = o.get(k, 0) + s * w
    return o
X, Y, Z = 0, 1, 2
def row(ax, *parts):
    r = np.zeros((N, 3)); 
    for k, w in comb(*parts).items(): r[k, ax] += w
    return r
def dist(ax, a, b): return row(ax, (1, a), (-1, b))
L = [pt(i) for i in range(68)]
def many(*ii): return comb(*[(1 / len(ii), L[i]) for i in ii])
ext = np.setdiff1d(G["skin_exterior"], G["ears"]); P = V[ext]
near = lambda q, idx=ext, k=8: avg(idx[np.argsort(((V[idx] - q) ** 2).sum(1))[:k]])
top = near(P[P[:, 1].argmax()]); back = near(P[P[:, 2].argmin()])
lm = np.einsum("ij,ijk->ik", lmW, V[lmI])
upper = P[P[:, 1] > lm[19, 1] + .02]
sideL = near(upper[upper[:, 0].argmin()]); sideR = near(upper[upper[:, 0].argmax()])
fore = near(np.array([0, lm[21, 1] + .055, .2])); glab = near(np.array([0, lm[21, 1], .2]))
neckL = near(np.array([-.09, .15, 0.0])); neckR = near(np.array([.09, .15, 0.0]))
under = near(np.array([0, lm[8, 1] - .012, lm[8, 2] - .03]))
tri = d["triangles"]; fn = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]); NN = np.zeros_like(V)
for k in range(3): np.add.at(NN, tri[:, k], fn)
NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-12)
def out(idx):
    r = np.zeros((N, 3)); r[idx] = NN[idx] / len(idx); return r
earL = G["ears"][V[G["ears"], 0] < 0]; earR = G["ears"][V[G["ears"], 0] > 0]
def ear(e, sgn):
    t = avg(e[np.argsort(-V[e, 1])[:12]]); b = avg(e[np.argsort(V[e, 1])[:12]])
    rim = avg(e[np.argsort(V[e, 2])[:20]]); root = near(np.array([sgn * .07, V[e, 1].mean(), .02]), ext, 20)
    return dist(Y, t, b), sgn * dist(X, rim, root)
eL, eR = ear(earL, -1), ear(earR, 1)
S = 1 if lm[45, 0] > lm[36, 0] else -1
def wide(a, b): return S * dist(X, L[b], L[a])
eyes = many(36, 39, 42, 45)
# id, group, English label, measure
M = [
 ("head_w", "head", "Head width", dist(X, sideR, sideL)),
 ("head_l", "head", "Head depth", dist(Z, glab, back)),
 ("head_h", "head", "Skull height", dist(Y, top, many(19, 24))),
 ("fore_h", "head", "Forehead slope", dist(Z, fore, glab)),
 ("face_l", "head", "Face length", dist(Y, L[27], L[8])),
 ("neck_w", "head", "Neck width", dist(X, neckR, neckL)),
 ("cheek_w", "face", "Cheekbone width", row(X, (S, avg(G["left_zygomatic_region"] if V[G["left_zygomatic_region"], 0].mean() * S > 0 else G["right_zygomatic_region"])), (-S, avg(G["right_zygomatic_region"] if V[G["left_zygomatic_region"], 0].mean() * S > 0 else G["left_zygomatic_region"])))),
 ("cheek_f", "face", "Cheek fullness", out(np.r_[G["left_cheek_region"], G["right_cheek_region"]])),
 ("jaw_w", "face", "Jaw width", wide(4, 12)),
 ("jaw_y", "face", "Jaw corners height", dist(Y, many(4, 12), L[8])),
 ("chin_l", "face", "Chin length", dist(Y, L[57], L[8])),
 ("chin_w", "face", "Chin width", wide(7, 9)),
 ("chin_z", "face", "Chin forward", dist(Z, L[8], many(48, 54))),
 ("chin_u", "face", "Under the chin", -dist(Y, under, L[8])),
 ("brow_y", "brow", "Brow height", dist(Y, many(18, 19, 20, 23, 24, 25), eyes)),
 ("brow_a", "brow", "Brow arch", dist(Y, many(19, 24), many(17, 21, 22, 26))),
 ("brow_z", "brow", "Brow ridge", dist(Z, many(19, 20, 23, 24), eyes)),
 ("eye_gap", "eyes", "Space between the eyes", wide(39, 42)),
 ("eye_w", "eyes", "Eye width", .5 * (wide(36, 39) + wide(42, 45))),
 ("eye_o", "eyes", "Eye opening", dist(Y, many(37, 38, 43, 44), many(40, 41, 46, 47))),
 ("eye_t", "eyes", "Eye tilt", dist(Y, many(36, 45), many(39, 42))),
 ("eye_z", "eyes", "Eye depth", dist(Z, L[27], eyes)),
 ("nose_w", "nose", "Nose width", wide(31, 35)),
 ("nose_l", "nose", "Nose length", dist(Y, L[27], L[33])),
 ("nose_b", "nose", "Bridge height", dist(Z, L[28], many(39, 42))),
 ("nose_z", "nose", "Tip forward", dist(Z, L[30], L[33])),
 ("nose_u", "nose", "Tip turned up", dist(Y, L[30], L[33])),
 ("lip_w", "mouth", "Mouth width", wide(48, 54)),
 ("lip_y", "mouth", "Nose to lip", dist(Y, L[33], L[51])),
 ("lip_u", "mouth", "Upper lip fullness", dist(Y, many(50, 51, 52), many(61, 62, 63))),
 ("lip_l", "mouth", "Lower lip fullness", dist(Y, many(65, 66, 67), many(56, 57, 58))),
 ("lip_z", "mouth", "Lips forward", dist(Z, many(51, 57), many(48, 54))),
 ("ear_h", "ears", "Ear size", .5 * (eL[0] + eR[0])),
 ("ear_x", "ears", "Ears stick out", .5 * (eL[1] + eR[1])),
]
W = np.stack([m[3] for m in M]).reshape(len(M), -1)
J = W @ IB[:173].reshape(173, -1).T                         # measures x numbers of the head (each has a spread of 1)
sd = np.linalg.norm(J, axis=1); Jn = J / sd[:, None]
lam = 0.02
FREE = {"face_l": ("nose_l", "lip_y", "lip_u", "lip_l", "chin_l", "jaw_y", "chin_u"), "nose_l": ("face_l",), "chin_l": ("face_l", "jaw_y"), "lip_y": ("face_l",),
        "lip_u": ("face_l",), "lip_l": ("face_l",), "nose_b": ("eye_z",), "eye_z": ("nose_b",)}      # a sum of the others cannot hold them all
ID = [m[0] for m in M]; D = np.zeros((J.shape[1], len(M)))
for i, m in enumerate(M):                                       # one spread of one measure, the others held
    k = [j for j in range(len(M)) if ID[j] not in FREE.get(m[0], ())]; e = np.zeros(len(k)); e[k.index(i)] = 1
    D[:, i] = Jn[k].T @ np.linalg.solve(Jn[k] @ Jn[k].T + lam * np.eye(len(k)), e)
back_ = Jn @ D
for i, m in enumerate(M):
    off = np.abs([back_[j, i] for j in range(len(M)) if j != i and ID[j] not in FREE.get(m[0], ())]).max()
    print(f"{m[0]:9s} spread {sd[i]*1000:5.2f} mm  moves itself {back_[i,i]:.2f}  others at most {off:.2f}  cost {np.linalg.norm(D[:,i]):.2f}")
D /= np.diag(back_)[None]

# ---- the decoders: means of the groups (identity), the 20 faces (expression)
def run(dec, x):
    n = len(dec["activations"])
    for i in range(n):
        x = x @ dec[f"kernel_{i}"] + dec[f"bias_{i}"]
        if str(dec["activations"][i]) == "relu": x = np.maximum(x, 0)
    return x
FACES = ["surprise", "disgust", "suck", "compress", "stretch", "happy", "squint", "platysma", "blow", "funnel", "smile_wide", "corners_down",
         "pucker", "wink_left", "wink_right", "mouth_left", "mouth_right", "lips_in", "snarl", "tongue"]
zl = int(exd["latent_dim"]); fields, names, src = [], [], []
def expr(name, c): names.append(name); fields.append(np.tensordot(c, EB, 1)); src.append(c)
rng = np.random.default_rng(3)
for i, f in enumerate(FACES):
    z = np.r_[np.zeros((1, zl)), rng.normal(size=(200, zl))]
    x = np.zeros((201, 20)); x[:, i] = 1
    c = run(exd, np.concatenate([z, x], 1)); expr(f, c[1:].mean(0))
def erow(ax, a, b): return dist(ax, a, b)
EM = [
 ("blink_l", -erow(Y, many(37, 38), many(40, 41))), ("blink_r", -erow(Y, many(43, 44), many(46, 47))),
 ("brow_in", row(Y, (1, many(21, 22)))), ("brow_out_l", row(Y, (1, many(17, 18, 19)))), ("brow_out_r", row(Y, (1, many(24, 25, 26)))),
 ("frown", -wide(21, 22)), ("jaw_open", erow(Y, many(61, 62, 63), many(65, 66, 67))), ("smile", erow(Y, many(48, 54), many(51, 57))),
 ("mouth_w", wide(48, 54)), ("lips_out", erow(Z, many(51, 57), many(48, 54))),
]
EW = np.stack([m[1] for m in EM]).reshape(len(EM), -1); EJ = EW @ EB.reshape(383, -1).T
amt = [None, None, .006, .006, .006, .006, .028, .008, .012, .006]
ey = lm; op = [(ey[[37, 38], 1].mean() - ey[[40, 41], 1].mean()), (ey[[43, 44], 1].mean() - ey[[46, 47], 1].mean())]
amt[0], amt[1] = op
EDi = EJ.T @ np.linalg.inv(EJ @ EJ.T + 1e-9 * np.eye(len(EM)) * np.trace(EJ @ EJ.T))
print("expr check", np.round(EJ @ EDi, 2).diagonal())
for (n, _), i in zip(EM, range(len(EM))): expr(n, EDi[:, i] * amt[i]); print(n, "largest move", np.linalg.norm(fields[-1], axis=1).max() * 1000, "norm", np.linalg.norm(src[-1]))
for n, f in zip(names, fields): print(n, round(np.linalg.norm(f, axis=1).max() * 1000, 1), end=" · ")
print()

# ---- whole numbers
blobs, meta, pos = [], {}, 0
def put(name, a):
    global pos
    b = np.ascontiguousarray(a).tobytes(); pad = (-len(b)) % 4
    meta[name] = {"at": pos, "n": int(a.size), "t": str(a.dtype)}; blobs.append(b + b"\0" * pad); pos += len(b) + pad
def q(name, a, bits):       # [k, N, 3] -> whole numbers, a step a row; the axes one after the other pack better
    a = a.reshape(len(a), -1, 3).transpose(0, 2, 1).reshape(len(a), -1); m = np.abs(a).max(1); top_ = 2 ** (bits - 1) - 1
    s = np.maximum(m, 1e-9) / top_; put(name, np.round(a / s[:, None]).astype(np.int8 if bits == 8 else np.int16)); meta[name]["s"] = [float("%.6g" % v) for v in s]
    return (np.round(a / s[:, None]) * s[:, None])
put("v", V.astype(np.float32))
bi = q("id", IB[keep], 8); q("ex", np.stack(fields), 16); q("pc", d["pose_correctives_regressor"].reshape(36, -1, 3).astype(np.float64), 8)
put("sw", np.round(d["skinning_weights"].T * 255).astype(np.uint8))
put("quad", Q.astype(np.uint16))
uv, inv = np.unique(np.round(d["quad_uvs"].reshape(-1, 2) * 65535).astype(np.uint16), axis=0, return_inverse=True)
put("uv", uv); put("quv", inv.reshape(-1).astype(np.uint16) if len(uv) < 65536 else inv.reshape(-1).astype(np.uint32)); print("uv", len(uv))
put("dir", D.T.astype(np.float32)); put("jr", d["joint_regressor"].astype(np.float32))
put("jac", Jn.astype(np.float32)); put("sd", np.float32(sd))
# parts, for the colours
part = np.zeros(N, np.uint8)
for i, g in enumerate(["skin", "upper_lip", "lower_lip", "mouth_sock", "tongue", "gums", "teeth", "scleras", "irises", "pupils", "eye_sockets"]):
    part[G[g]] = i
put("part", part); eyesv = G["eyes"]; part2 = np.zeros(N, np.uint8); part2[G["eye_exteriors"]] = 1; put("cornea", part2)
# soft masks for the colours: 0 - 255 a point, spread over the neighbours so no triangle edge shows
ed = np.unique(np.sort(np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]), 1), axis=0); deg = np.bincount(ed.reshape(-1), minlength=N)
def soft(m, n):
    m = m.astype(float)
    for _ in range(n):
        t = np.zeros(N); np.add.at(t, ed[:, 0], m[ed[:, 1]]); np.add.at(t, ed[:, 1], m[ed[:, 0]]); m = .5 * m + .5 * t / np.maximum(deg, 1)
    return m
def mask(name, m): put("m_" + name, np.round(np.clip(m, 0, 1) * 255).astype(np.uint8))
def hot(*gs):
    m = np.zeros(N)
    for g in gs: m[G[g]] = 1
    return m
def line(ids, r, n=12, skinonly="skin_exterior"):      # how near a point is to a line through landmarks (r = half its width, m)
    pts = lm[list(ids)]; t = np.linspace(0, len(pts) - 1, n * len(pts)); a = np.floor(t).astype(int).clip(0, len(pts) - 2); f = (t - a)[:, None]
    c = pts[a] * (1 - f) + pts[a + 1] * f; w = np.interp(t / t[-1], [0, .15, .55, 1], [.75, 1, .85, .35]) * r
    g = G[skinonly]; dd = np.linalg.norm(V[g][:, None] - c[None], axis=2); m = np.zeros(N); m[g] = np.clip(1.25 - (dd / w).min(1), 0, 1); return m
mask("lips", soft(hot("upper_lip", "lower_lip"), 1))
mask("red", soft(hot("nose_region", "left_cheek_region", "right_cheek_region", "ears"), 10))
mask("brow", soft(np.maximum(line(range(17, 22), .0056), line(range(26, 21, -1), .0056)), 2) * 1.25)
lash = np.maximum(line([36, 37, 38, 39], .0016), line([45, 44, 43, 42], .0016)); mask("lash", lash)
ears = V[G["ears"]]; ey, ez = ears[:, 1].max(), ears[:, 2].mean(); fz = fore_at = lm[21, 2] - .012; hy = lm[21, 1] + .062; ny = lm[8, 1] + .02
zz = np.interp(V[:, 2], [V[ext, 2].min(), ez - .02, ez, ez + .025, fz], [ny, ny + .035, ey - .004, ey + .022, hy])
hair = np.zeros(N); hair[ext] = 1 / (1 + np.exp(-(V[ext, 1] - zz[ext]) / .0035)); hair[G["ears"]] = 0; mask("hair", soft(hair, 2))
for k in ("forehead_region", "left_cheek_region", "right_cheek_region"):
    m = np.zeros(N, np.uint8); m[G[k]] = 1; put("g_" + k, m)
put("lmi", lmI.astype(np.uint16)); put("lmw", lmW.astype(np.float32))
for i in range(int(len(idd["activations"]))): put(f"k{i}", idd[f"kernel_{i}"].astype(np.float16)); put(f"b{i}", idd[f"bias_{i}"].astype(np.float32))
info = {"version": 1, "N": N, "ids": len(keep), "measures": [[m[0], m[1], m[2], round(sd[i] * 1000, 3)] for i, m in enumerate(M)],
        "faces": names, "joints": d["template_joint_positions"].tolist(), "parents": d["joint_parent_indices"].tolist(), "layers": int(len(idd["activations"])),
        "shapes": {f"k{i}": list(idd[f"kernel_{i}"].shape) for i in range(len(idd["activations"]))}, "latent": int(idd["latent_dim"]), "parts": meta}
OUT.mkdir(parents=True, exist_ok=True)
raw = b"".join(blobs); (OUT / "head.bin.gz").write_bytes(gzip.compress(raw, 9, mtime=0)); (OUT / "head.json").write_text(json.dumps(info, separators=(",", ":")) + "\n")
c = rng.normal(size=173); a = np.tensordot(c, IB[:173], 1); b = np.tensordot(c, bi[:173].reshape(173, 3, N).transpose(0, 2, 1), 1)
print("raw", len(raw) // 1024, "KB, packed", (OUT / "head.bin.gz").stat().st_size // 1024, "KB; a head is off by at most", np.abs(a - b).max() * 1000, "mm")
