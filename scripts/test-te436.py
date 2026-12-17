#!/usr/bin/env python3
"""bitGen Studio - 3.436.0 Basic Settings ▸ Text encoder, the graph half (scripts/plato_keys_apply.py). Tim (17 Dec, verbatim): "i still
can't see any text encoders in the dropdown in basic settings". Every encoder is listed now; a pick is swapped in where the workflow uses
THE SAME encoder in another size / precision (stem), through a PlatoKeys key where one maps it, and the style's own is kept otherwise."""
import copy, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import plato_keys_apply as PK
P = F = 0
def check(n, c, got=None):
    global P, F
    if c: P += 1; print("PASS: " + n)
    else: F += 1; print("FAIL: " + n + ("" if got is None else "\n      got " + json.dumps(got, default=str)[:900]))
STEMS = {"qwen3vl_8b_int8_convrot.safetensors": "qwen3vl8b", "qwen3vl_8b_bf16.safetensors": "qwen3vl8b", "Qwen3-VL-8B-Instruct-Q4_K_M.gguf": "qwen3vl8b",
         "umt5_xxl_fp8_e4m3fn_scaled.safetensors": "umt5xxl", "umt5-xxl-encoder-Q8_0.gguf": "umt5xxl", "t5xxl_fp16.safetensors": "t5xxl",
         "t5-v1_1-xxl-encoder-Q5_K_M.gguf": "t5xxl", "qwen_3_4b.safetensors": "qwen34b", "qwen3_4b_fp8_mixed.safetensors": "qwen34b",
         "qwen3.5_2b_bf16.safetensors": "qwen352b", "qwen3.5_9b.safetensors": "qwen359b", "clip_l.safetensors": "clipl", "gemma-3-12b-it-Q4_K_M.gguf": "gemma312b"}
got = {n: PK.stem(n) for n in STEMS}
check("stem: which encoder a file is, without its size / precision / GGUF quant (13 real names)", got == STEMS, {k: v for k, v in got.items() if STEMS[k] != v})
INFO = {"online": True, "encoders": ["qwen3vl_8b_int8_convrot.safetensors", "qwen3vl_8b_bf16.safetensors", "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "umt5_xxl_fp16.safetensors",
        "clip_l.safetensors", "t5xxl_fp8_e4m3fn.safetensors", "t5xxl_fp16.safetensors", "qwen3.5_2b_bf16.safetensors"],
        "gguf": True, "gguf_encoders": ["umt5-xxl-encoder-Q8_0.gguf", "Qwen3-VL-8B-Instruct-Q4_K_M.gguf"], "gguf_types": ["wan", "flux", "sd3"],
        "types": [], "official": False, "keys": [], "fearn": False, "fearn_keys": []}
IDEO = {"2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "ideogram4", "device": "default"}},
        "10": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": "x"}}}
g, said = copy.deepcopy(IDEO), []
r = PK.apply_text_encoder("http://x", g, "qwen3vl_8b_bf16.safetensors", say=said.append, info=INFO)
check("Ideogram (qwen3vl_8b int8) + the bf16 picked: swapped, type kept, said", g["2"]["inputs"]["clip_name"] == "qwen3vl_8b_bf16.safetensors" and g["2"]["inputs"]["type"] == "ideogram4"
      and r["changed"] == ["2"] and "the same encoder, another size / precision" in said[0], [g["2"], said])
FLUX = {"5": {"class_type": "DualCLIPLoader", "inputs": {"clip_name1": "clip_l.safetensors", "clip_name2": "t5xxl_fp8_e4m3fn.safetensors", "type": "flux"}}}
g, said = copy.deepcopy(FLUX), []
PK.apply_text_encoder("http://x", g, "t5xxl_fp16.safetensors", say=said.append, info=INFO)
check("a DualCLIPLoader (FLUX: clip_l + t5xxl fp8) + t5xxl fp16: only the t5 slot swapped", g["5"]["inputs"]["clip_name2"] == "t5xxl_fp16.safetensors" and g["5"]["inputs"]["clip_name1"] == "clip_l.safetensors", g)
WAN = {"38": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan", "device": "default"}}}
g, said = copy.deepcopy(WAN), []
PK.apply_text_encoder("http://x", g, "umt5-xxl-encoder-Q8_0.gguf", say=said.append, info=INFO)
check("a GGUF pick (umt5 Q8_0) for Wan's umt5: the loader becomes ComfyUI-GGUF's CLIPLoaderGGUF, the file set", g["38"]["class_type"] == "CLIPLoaderGGUF" and g["38"]["inputs"]["clip_name"] == "umt5-xxl-encoder-Q8_0.gguf", g)
g, said = copy.deepcopy(WAN), []
PK.apply_text_encoder("http://x", g, "umt5-xxl-encoder-Q8_0.gguf", say=said.append, info=dict(INFO, gguf=False, gguf_encoders=[], encoders=INFO["encoders"] + ["umt5-xxl-encoder-Q8_0.gguf"]))
check("…without ComfyUI-GGUF: the style's own kept, said", g == WAN and "ComfyUI-GGUF's loader is not in ComfyUI" in said[0], said)
g, said = copy.deepcopy(IDEO), []
PK.apply_text_encoder("http://x", g, "Qwen3-VL-8B-Instruct-Q4_K_M.gguf", say=said.append, info=INFO)
check("…a GGUF whose loader has no 'ideogram4' type: the style's own kept, said (never a node ComfyUI would refuse)", g == IDEO and "has no 'ideogram4' type" in said[0], said)
g, said = copy.deepcopy(IDEO), []
PK.apply_text_encoder("http://x", g, "umt5_xxl_fp16.safetensors", say=said.append, info=INFO)
check("a DIFFERENT encoder (umt5 for Ideogram's Qwen3-VL) and no key: the style's own kept - said with what the workflow uses",
      g == IDEO and "the style's own kept" in said[0] and "qwen3vl_8b_int8_convrot" in said[0] and "noise" in said[0], said)
g, said = copy.deepcopy(IDEO), []
PK.apply_text_encoder("http://x", g, "", say=said.append, info=INFO)
check("Style's own: nothing changes, nothing said", g == IDEO and not said)
print(f"RESULT: {P} passed, {F} failed")
sys.exit(1 if F else 0)
