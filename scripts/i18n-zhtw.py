#!/usr/bin/env python3
"""bitGen Studio — scripts/i18n-zhtw.py (2.704.0): the TRADITIONAL CHINESE guide + help (zh-TW, Taiwan / Hong Kong) made from
the reviewed Simplified Chinese one (zh-CN).

Tim (verbatim): "can you add a traditional chinese version as well?"

    pip install opencc                  (OpenCC - Apache-2.0, the standard Simplified <-> Traditional converter)
    python3 scripts/i18n-zhtw.py [--force]   docs/i18n/zh-CN/* + static/help/zh-CN/*  ->  docs/i18n/zh-TW/* + static/help/zh-TW/*
                                        (refuses to overwrite the reviewed zh-TW without --force)
    python3 scripts/i18n-zhtw.py --ui        static/i18n/ui/zh-CN.json -> zh-TW.json (2.705.0: the app's own words; only the
                                        words zh-TW lacks - the reviewed ones are kept; --force converts all)
    python3 scripts/i18n-zhtw.py --features  docs/i18n/zh-CN/FEATURES.md -> zh-TW/FEATURES.md (2.714.1: the feature list)
    python3 scripts/i18n-zhtw.py --goal      docs/i18n/zh-CN/THE-GOAL.md -> zh-TW/THE-GOAL.md (The Goal essay + its PDF)
    python3 scripts/i18n-zhtw.py --json <src> <dst>   a {"strings": {...}} dictionary (2.714.1: the website's zh-CN -> zh-TW)

OpenCC's "s2twp" turns the characters AND the mainland words into Taiwan's (视频 -> 影片, 文件 -> 檔案, 默认 -> 預設, 项目 ->
專案); TW_WORDS then sets the app's own terms. Code, `code`, links, URLs, HTML tags and the <!-- en: … --> markers are left
exactly as they are, so a section keeps the English hash it was translated from (lib/helpI18n.js). After running it, read
the result (scripts/i18n-help.js check zh-TW must say 0 problems) - a refresh of zh-CN can be carried over the same way.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# the app's words as Taiwan's software usage has them (after s2twp)
# (2.704.0: the Taiwan editor's review of the first conversion - the mainland software terms OpenCC leaves)
TW_WORDS = [
    # 2.707.0: video frames are 影格 (as Taiwan's video editors say; 首幀 / 尾幀 / 幀數 / 幀率 stay - the AI-video words)
    ("關鍵幀", "關鍵影格"), ("每一幀", "每個影格"), ("上一幀", "上一個影格"), ("下一幀", "下一個影格"), ("最後一幀", "最後一個影格"),
    ("摳像", "去背"),
    ("單元格", "儲存格"),          # 2.812.0: a table cell - Taiwan's word processors say 儲存格
    ("遮蔽", "封鎖"),              # 2.710.0: block a person (屏蔽) - Taiwan says 封鎖
    ("時間線", "時間軸"), ("撤銷", "復原"), ("模板", "範本"), ("質量", "品質"), ("選中", "選取"), ("當前", "目前"),
    ("網路儲存捲", "網路磁碟區"), ("網路捲", "網路磁碟區"),   # 2.749.0: a network volume (OpenCC turns 卷 into 捲 - Taiwan says 磁碟區)
    ("拖動", "拖曳"), ("列表", "清單"), ("文本", "文字"), ("攝像機", "攝影機"), ("蒙版", "遮罩"), ("選區", "選取範圍"),
    ("工具欄", "工具列"), ("選單欄", "選單列"), ("菜單欄", "選單列"), ("控制台", "主控台"), ("視訊記憶體", "顯示記憶體"),
    ("型別", "類型"), ("選項卡", "分頁"), ("標籤頁", "分頁"), ("引數", "參數"), ("摳圖", "去背"), ("漸變", "漸層"),
    ("魔棒", "魔術棒"), ("控制元件", "控制項"), ("映象", "鏡像"), ("全域性", "全域"), ("擴充套件", "擴充功能"),
    ("和麵板", "和面板"), ("全綵", "全彩"), ("傢俱", "家具"), ("合並", "合併"),
    # 2.705.x: the Taiwan editor's review of the UI dictionary (zh-TW.json) - more terms s2twp leaves; after 選區 above
    ("選取範圍域", "選取區域"), ("渲染髮送", "渲染傳送"), ("隻停止", "只停止"), ("跟蹤", "追蹤"), ("自定義", "自訂"),
    ("單擊", "點選"), ("點擊", "點選"), ("畫素", "像素"), ("分形", "碎形"), ("噪波", "雜訊"), ("噪聲", "雜訊"), ("噪點", "雜訊"),
    ("頂欄", "頂端列"), ("搜索", "搜尋"), ("計算機", "電腦"), ("語義", "語意"), ("潛空間", "潛在空間"), ("指令碼", "腳本"),
    ("進度條", "進度列"), ("寬高比", "長寬比"), ("底模", "基礎模型"), ("重置", "重設"), ("許可權", "權限"), ("只讀", "唯讀"),
    ("許可證", "授權"), ("標題條", "標題列"), ("全屏", "全螢幕"), ("錄屏", "螢幕錄影"), ("橫屏", "橫向"), ("豎屏", "直向"),
    ("示例", "範例"), ("獲取", "取得"), ("賬", "帳"), ("令牌", "權杖"), ("重啟", "重新啟動"), ("壓縮包", "壓縮檔"),
    ("居中", "置中"), ("向下取整", "無條件捨去"), ("向上取整", "無條件進位"), ("檢測", "偵測"), ("導航窗格", "瀏覽窗格"),
    ("單詞", "字詞"), ("稠密", "密集"), ("克隆", "複製"), ("另存為", "另存新檔"), ("構建", "建構"), ("裁剪", "裁切"),
    ("依賴包", "相依套件"), ("快速訪問", "快速存取"),
    # 2.794.0: 卸载 = offload to RAM here (s2twp makes it 解除安裝 - uninstall); the card's memory
    ("解除安裝到", "卸載到"), ("解除安裝已開啟", "卸載已開啟"), ("解除安裝已關閉", "卸載已關閉"), ("顯示卡顯示記憶體", "顯示卡記憶體"),
]
# NOT automatic (the meaning decides - read for them): 行 / 列 in tables (Taiwan: 列 = row, 欄 = column); 應用 = 應用程式
# (the app) or 套用 (apply); 項目 = 專案 (a project) or 項目 (an item); 連線 (a connection) vs 連接 (walls that join);
# 通過 = 透過 (through) unless "passed"; 新建 = 新增 but not in 重新建立; 自帶 = 內建 / 本身; 本地 = 本機 (not 本地化);
# 常規 = 一般 (Settings ▸ General, Normal); 組 = 群組 (a group) but not 一組 / 模組 / 組長; 訪問 = 存取 / 連線;
# 剪下 = Cut (clipboard) but 剪接 for video cuts; 退出 = 結束 / 離開; 幫助 = 說明 (Help); “ ” -> 「 」 in Chinese prose.
KEEP = re.compile(r"(```[\s\S]*?```|`[^`\n]+`|<!--[\s\S]*?-->|<[^>]+>|\]\([^)]*\)|https?://[^\s)<>\"]+)")


def converter():
    try:
        import opencc
    except ImportError:
        sys.exit("needs OpenCC: pip install opencc")
    return opencc.OpenCC("s2twp")


def convert_text(text, cc):
    """the Chinese prose converted; code, tags, links and markers kept byte for byte"""
    out = []
    for part in KEEP.split(text):
        if not part:
            continue
        if KEEP.fullmatch(part):
            out.append(part)
        else:
            t = cc.convert(part)
            for a, b in TW_WORDS:
                t = t.replace(a, b)
            out.append(t)
    return "".join(out)


def ui():
    """2.705.0: the UI dictionary - static/i18n/ui/zh-CN.json -> zh-TW.json (the translations converted; the English keys kept)"""
    cc = converter()
    d = json.load(open(os.path.join(ROOT, "static", "i18n", "ui", "zh-CN.json"), encoding="utf-8"))
    tw_path = os.path.join(ROOT, "static", "i18n", "ui", "zh-TW.json")
    have = {} if "--force" in sys.argv or not os.path.exists(tw_path) else json.load(open(tw_path, encoding="utf-8"))["strings"]
    # the reviewed zh-TW words are kept; only words zh-TW lacks are converted (--force: all again)
    out = {k: (have[k] if k in have else convert_text(v, cc)) for k, v in d["strings"].items()}
    have_p = {} if "--force" in sys.argv or not os.path.exists(tw_path) else json.load(open(tw_path, encoding="utf-8")).get("patterns", {})
    pats = {k: (have_p[k] if k in have_p else convert_text(v, cc)) for k, v in d.get("patterns", {}).items()}   # 2.706.0
    import hashlib
    v = hashlib.sha256(json.dumps(dict(sorted(out.items())), ensure_ascii=False, separators=(", ", ": ")).encode("utf-8")).hexdigest()[:12]
    json.dump({"lang": "zh-TW", "v": v, "count": len(out), "patternCount": len(pats), "strings": dict(sorted(out.items())), "patterns": dict(sorted(pats.items()))},
              open(os.path.join(ROOT, "static", "i18n", "ui", "zh-TW.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({"ui": "zh-TW", "strings": len(out)}))


def features(name="FEATURES.md"):
    """2.714.1: the feature list - docs/i18n/zh-CN/FEATURES.md -> zh-TW/FEATURES.md (converted whole each time; the
    *Where:* / *Since:* markers, code and links kept). --goal: the same for docs/i18n/zh-CN/THE-GOAL.md (The Goal)"""
    cc = converter()
    src = os.path.join(ROOT, "docs", "i18n", "zh-CN", name)
    dst = os.path.join(ROOT, "docs", "i18n", "zh-TW", name)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    md = open(src, encoding="utf-8").read()
    open(dst, "w", encoding="utf-8").write(convert_text(md, cc))
    print(json.dumps({name: "zh-TW", "lines": md.count("\n")}))


def json_strings(src, dst):
    """2.714.1: any {"strings": {...}} dictionary (the website's) - the values converted, the English keys kept"""
    cc = converter()
    d = json.load(open(src, encoding="utf-8"))
    d["strings"] = {k: convert_text(v, cc) for k, v in d["strings"].items()}
    open(dst, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps({"json": dst, "strings": len(d["strings"])}))


def main():
    if "--ui" in sys.argv:
        return ui()
    if "--features" in sys.argv:
        return features()
    if "--goal" in sys.argv:
        return features("THE-GOAL.md")
    if "--json" in sys.argv:
        i = sys.argv.index("--json")
        return json_strings(sys.argv[i + 1], sys.argv[i + 2])
    force = "--force" in sys.argv
    if not force and os.path.exists(os.path.join(ROOT, "docs", "i18n", "zh-TW", "USAGE.md")):
        sys.exit("docs/i18n/zh-TW already exists and was read over by hand (2.704.0) - converting again would undo that.\n"
                 "To refresh only what changed: node scripts/i18n-help.js prep zh-TW <dir> gives the stale sections in English;\n"
                 "take the matching reviewed zh-CN sections, convert them with convert_text() and assemble them. --force overwrites all.")
    cc = converter()
    src, dst = os.path.join(ROOT, "docs", "i18n", "zh-CN"), os.path.join(ROOT, "docs", "i18n", "zh-TW")
    os.makedirs(dst, exist_ok=True)
    md = open(os.path.join(src, "USAGE.md"), encoding="utf-8").read()
    open(os.path.join(dst, "USAGE.md"), "w", encoding="utf-8").write(convert_text(md, cc))
    sc = json.load(open(os.path.join(src, "shortcuts.json"), encoding="utf-8"))
    sc["lang"] = "zh-TW"
    for g in sc["groups"]:
        g["title"] = convert_text(g["title"], cc)
        g["rows"] = [[r[0], convert_text(r[1], cc)] for r in g["rows"]]
    open(os.path.join(dst, "shortcuts.json"), "w", encoding="utf-8").write(json.dumps(sc, ensure_ascii=False, indent=2) + "\n")
    hs, hd = os.path.join(ROOT, "static", "help", "zh-CN"), os.path.join(ROOT, "static", "help", "zh-TW")
    os.makedirs(hd, exist_ok=True)
    n = 0
    for f in sorted(os.listdir(hs)):
        if f.endswith(".html"):
            open(os.path.join(hd, f), "w", encoding="utf-8").write(convert_text(open(os.path.join(hs, f), encoding="utf-8").read(), cc))
            n += 1
    print(json.dumps({"guide": len(md), "shortcut_groups": len(sc["groups"]), "help_pages": n, "out": [dst, hd]}))


if __name__ == "__main__":
    main()
