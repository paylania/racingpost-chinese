# 把 2023–2026 年 HKJC 数据整理成港译词典（繁体 + 简体），并生成 dict.js
import json, os, re, unicodedata, subprocess

YEARS = list(range(2026, 2007, -1))   # 2026…2008（2007 的 GraphQL 数据人名全空，弃用）；新优先
DATA_ROOTS = {y: rf"E:\worksub2\hkjc{y}" for y in YEARS}
BASE_DICT = r"E:\worksub2\rp-hk-extension\dict.js"   # 旧的种子词典（手工核实）
OUT_JS = r"E:\worksub2\rp-hk-extension\dict.js"
OUT_JSON = r"E:\worksub2\hkjc_all\dictionary.json"

OPENCC = r"E:\worksub2\opencc"

# ---- OpenCC 繁→简 ----
phrases = []
for line in open(os.path.join(OPENCC, "TSPhrases.txt"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    k, v = line.rstrip("\n").split("\t")
    phrases.append((k, v.split(" ")[0]))
phrases.sort(key=lambda x: -len(x[0]))

chars = {}
for line in open(os.path.join(OPENCC, "TSCharacters.txt"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    k, v = line.rstrip("\n").split("\t")
    chars[k] = v.split(" ")[0]

def t2s(s):
    if not s:
        return ""
    for k, v in phrases:
        if k in s:
            s = s.replace(k, v)
    return "".join(chars.get(ch, ch) for ch in s)

# ---- 汇总 2024–2026 数据 ----
buckets = {"horse": {}, "jockey": {}, "trainer": {}, "race": {}, "course": {}}
meet_count = race_count = runner_count = 0
course_counts = {}   # (en, ch) -> 次数（同一马场有多种写法/中文名，取多数）
course_country = {}  # 赛道短名 -> country_en 计数（用于生成「Ascot (GB)」这类别名）
course_cc_counts = {}  # (base, country, ch) -> 次数（同名马场按国家区分）
horse_ch_counts = {}   # 马名 -> 中文 -> 次数（决定默认译名：多数）
horse_cc_counts = {}   # (马名, 产地码) -> 中文 -> 次数（同名马按产地码区分）

# 国家 → Racing Post 国家码
CODE_EN = {
    "United Kingdom": "GB", "Ireland": "IRE", "Australia": "AUS", "United States of America": "USA",
    "Japan": "JPN", "France": "FR", "South Africa": "SAF", "Germany": "GER",
    "United Arab Emirates": "UAE", "Saudi Arabia": "KSA", "New Zealand": "NZ",
    "Singapore": "SIN", "Argentina": "ARG", "Korea": "KOR", "Brazil": "BRZ",
}
CODE_ZH = {
    "英國": "GB", "愛爾蘭": "IRE", "澳洲": "AUS", "美國": "USA", "日本": "JPN",
    "法國": "FR", "南非": "SAF", "德國": "GER", "阿聯酋": "UAE", "沙特阿拉伯": "KSA",
    "紐西蘭": "NZ", "新加坡": "SIN", "阿根廷": "ARG", "韓國": "KOR", "巴西": "BRZ",
    "香港": "HK", "澳門": "MAC", "意大利": "ITY", "土耳其": "TUR", "加拿大": "CAN",
}

# Racing Post 只显示马名本体（不含 "(IRE)" 这类产地后缀），
# HKJC 的 name_en 带后缀，必须去掉才能匹配。
COUNTRY_RE = re.compile(r"\s*\([A-Za-z ]{2,6}\)\s*$")
CLAIM_RE = re.compile(r"\s*\((?:a|A|-\s?\d+|\d+|a\s*-\s?\d+)\)\s*$")

def norm_horse(e):
    return COUNTRY_RE.sub("", e).strip()

def norm_person(e):
    prev = None
    while prev != e:
        prev = e
        e = CLAIM_RE.sub("", e).strip()
    return e

per_year = {}
for y in YEARS:
    root = DATA_ROOTS[y]
    y_meet = y_race = y_run = 0
    for fn in sorted(os.listdir(root)):
        if not fn.endswith(".json"):
            continue
        day = json.load(open(os.path.join(root, fn), encoding="utf-8"))
        for m in day.get("meetings") or []:
            meet_count += 1
            y_meet += 1
            for r in m.get("races") or []:
                race_count += 1
                y_race += 1
                en, ch = (r.get("raceName_en") or "").strip(), (r.get("raceName_ch") or "").strip()
                if en and ch and en != ch:
                    buckets["race"].setdefault(en, ch)
                rc = r.get("raceCourse") or {}
                ce, cc = (rc.get("description_en") or "").strip(), (rc.get("description_ch") or "").strip()
                if ce and cc and ce != cc:
                    course_counts[(ce, cc)] = course_counts.get((ce, cc), 0) + 1
                    base = re.sub(r"\s+Racecourse\s*$", "", ce, flags=re.I).strip()
                    ctry = (r.get("country_en") or "").strip()
                    if ctry:
                        course_country.setdefault(base, {})
                        course_country[base][ctry] = course_country[base].get(ctry, 0) + 1
                        k = (base, ctry, cc)
                        course_cc_counts[k] = course_cc_counts.get(k, 0) + 1
                for run in r.get("runners") or []:
                    runner_count += 1
                    y_run += 1
                    for key, src in (("horse", run.get("horse")), ("jockey", run.get("jockey")), ("trainer", run.get("trainer"))):
                        if not src:
                            continue
                        e, c = (src.get("name_en") or "").strip(), (src.get("name_ch") or "").strip()
                        if not e or not c or e == c:
                            continue
                        if key == "horse":
                            mm = re.search(r"\(([A-Za-z]{2,4})\)\s*$", e)
                            code = mm.group(1).upper() if mm else ""
                            e = norm_horse(e)
                            if e:
                                horse_ch_counts.setdefault(e, {})
                                horse_ch_counts[e][c] = horse_ch_counts[e].get(c, 0) + 1
                                horse_cc_counts.setdefault((e, code), {})
                                horse_cc_counts[(e, code)][c] = horse_cc_counts[(e, code)].get(c, 0) + 1
                                buckets[key].setdefault(e, c)
                        else:
                            e = norm_person(e)
                            if e:
                                buckets[key].setdefault(e, c)
    per_year[str(y)] = {"meetings": y_meet, "races": y_race, "runners": y_run}

# 同名马默认译名取「出现次数最多」的那个（而不是较新年份优先），
# 并记录产地码变体，供扩展按页面上的 (IRE)/(JPN) 等国码选择正确译名
for base, cnt in horse_ch_counts.items():
    buckets["horse"][base] = max(cnt.items(), key=lambda kv: kv[1])[0]
horse_variants = {}
for (base, code), cnt in horse_cc_counts.items():
    if not code:
        continue
    horse_variants.setdefault(base, {})[code] = max(cnt.items(), key=lambda kv: kv[1])[0]

# ---- racingnews「報名馬匹名單 / 宣佈出賽馬匹名單」（2023–2026）补充 ----
# 之前只抓了 GraphQL 出赛表；报名表（含未出赛的报名马/练马师）在这些新闻页的 HTML 表格里
def entry_name(s):
    s = unicodedata.normalize("NFKC", s).strip()
    return s.replace("’", "'").replace("‘", "'")

news_added = {"horse": 0, "trainer": 0, "jockey": 0}
for y in range(2026, 2017, -1):
    p = rf"E:\worksub2\hkjc_news_entries_{y}.json"
    if not os.path.exists(p):
        continue
    d = json.load(open(p, encoding="utf-8"))
    for kind, norm in (("horse", norm_horse), ("trainer", norm_person), ("jockey", norm_person)):
        existing = {k.lower() for k in buckets[kind]}
        for en, zh in d.get(kind, []):
            en = norm(entry_name(en))
            zh = entry_name(zh)
            if kind == "horse":
                zh = re.sub(r"\s*\([^)]*\)\s*$", "", zh).strip()   # 去掉 (愛)/(英) 等产地标记
            if en and zh and en.lower() not in existing:   # 大小写不敏感去重（新闻表是全大写）
                buckets[kind][en] = zh
                existing.add(en.lower())
                news_added[kind] += 1

print("news entries added:", news_added)

# ---- HKJC 本地賽事（2023–2026）馬匹/騎師/練馬師 ----
local_added = {"horse": 0, "jockey": 0, "trainer": 0}
local_hk_horse_overrides = {}
LOCAL_FILE = r"E:\worksub2\hkjc_local.json"
if os.path.exists(LOCAL_FILE):
    d = json.load(open(LOCAL_FILE, encoding="utf-8"))
    for kind, norm in (("horse", norm_horse), ("jockey", norm_person), ("trainer", norm_person)):
        existing = {k.lower() for k in buckets[kind]}
        for en, zh in d.get(kind, []):
            en = norm(entry_name(en))
            zh = entry_name(zh)
            if kind == "horse":
                zh = re.sub(r"\s*\([^)]*\)\s*$", "", zh).strip()
            if not en or not zh:
                continue
            if kind == "horse":
                # 记下所有本地马译名；最终 horse_norm 去重后再与主词条比较，
                # 避免大小写/重复来源导致漏掉本地覆盖。
                local_hk_horse_overrides[en.lower()] = zh
            if kind == "horse" and en.lower() in existing:
                continue
            if en.lower() not in existing:
                if en.lower() in ("trainers", "trainer", "jockeys", "jockey", "horses", "horse",
                                  "owners", "owner", "races", "race", "racecard", "entries", "results"):
                    continue
                buckets[kind][en] = zh
                existing.add(en.lower())
                local_added[kind] += 1
    print("local added:", local_added)

# ---- HKJC 本地 2024–2026 Group / Grade / Listed 赛事名 ----
local_group_race_added = 0
LOCAL_GROUP_RACES = r"E:\worksub2\hkjc_local_group_races_2024_2026.json"
if os.path.exists(LOCAL_GROUP_RACES):
    races = json.load(open(LOCAL_GROUP_RACES, encoding="utf-8"))
    if isinstance(races, dict):
        races = races.get("race", [])
    for r in races:
        if isinstance(r, dict):
            en, zh = entry_name(r.get("en", "")), entry_name(r.get("zh", ""))
        else:
            en, zh = entry_name(r[0]), entry_name(r[1])
        if not en or not zh:
            continue
        # Racing Post 会把 "(Group 2 Handicap)" 整段去掉再查词；本地赛果里
        # 有的名字带 "(HANDICAP)" 或开头 "THE "，两种写法都补上。
        base = re.sub(r"\s*\((?:HANDICAP|H)\)\s*$", "", en, flags=re.I).strip()
        variants = [en, base,
                    re.sub(r"^THE\s+", "", en, flags=re.I),
                    re.sub(r"^THE\s+", "", base, flags=re.I)]
        for name in variants:
            if name and name not in buckets["race"]:
                buckets["race"][name] = zh
                local_group_race_added += 1
    print("local group races added:", local_group_race_added)

# ---- 2007 年以前香港国际赛马日（HKIR，1993–2006）本地赛果 ----
hkir_added = {"horse": 0, "jockey": 0, "trainer": 0}
HKIR_FILE = r"E:\worksub2\hkjc_hkir_pre2007.json"
if os.path.exists(HKIR_FILE):
    d = json.load(open(HKIR_FILE, encoding="utf-8"))
    for kind, norm in (("horse", norm_horse), ("jockey", norm_person), ("trainer", norm_person)):
        existing = {k.lower() for k in buckets[kind]}
        for en, zh in d.get(kind, []):
            en = norm(entry_name(en))
            zh = entry_name(zh)
            if kind == "horse":
                zh = re.sub(r"\s*\([^)]*\)\s*$", "", zh).strip()
            if en and zh and en.lower() not in existing:
                buckets[kind][en] = zh
                existing.add(en.lower())
                hkir_added[kind] += 1
    print("HKIR pre-2007 added:", hkir_added)

# ---- 人名变体自动归一化 + 自动生成 ----
# 同一来源可能有 "Joseph Patrick O'Brien" / "J P O'Brien" / "Joseph O'Brien" 等多种写法，
# 这里按规则自动生成常见变体，统一挂到同一个中文名上（不依赖手工别名）
def name_variants(s):
    s = s.replace("’", "'").replace("‘", "'")
    s = re.sub(r"\s+", " ", s).strip()
    out = {s}
    out.add(s.replace(" & ", " and ").replace(" and ", " & "))
    if "&" in s:
        out.add(s.replace("&", " & "))
    out.add(re.sub(r"\s*,\s*", ", ", s))     # 逗号后补空格
    out.add(s.replace(",", ""))              # 去逗号
    out.add(s.replace(".", ""))              # 去句点
    out.add(re.sub(r"\.(?=\s|$)", "", s))    # 去末尾句点
    m = re.match(r"^(.*?)[,\s]\s*(Jr|Sr|II|III|IV|V)\.?$", s)
    if m:
        base, suf = m.group(1).strip(), m.group(2)
        out |= {f"{base}, {suf}", f"{base} {suf}", f"{base}, {suf}.", f"{base} {suf}.", base}
    return {re.sub(r"\s+", " ", x).strip() for x in out if x}

for kind in ("jockey", "trainer"):
    merged = {}
    for en, zh in buckets[kind].items():
        for v in name_variants(en):
            k = v.lower()
            if k not in merged:
                merged[k] = (v, zh)
    buckets[kind] = {v: zh for v, zh in merged.values()}

# 马名也只做空白归一（不生成变体）
horse_norm = {}
seen_horse = set()
for en, zh in buckets["horse"].items():
    v = re.sub(r"\s+", " ", en.replace("’", "'")).strip()
    if v and v.lower() not in seen_horse:
        seen_horse.add(v.lower())
        horse_norm[v] = zh
buckets["horse"] = horse_norm

# 本地同名马：只在 HK 本地赛事页面使用 cc.HK 的本地译名（扩展端 byLocalHK 判断）
local_hk_applied = 0
if local_hk_horse_overrides:
    by_lower = {}
    for k in buckets["horse"]:
        by_lower.setdefault(k.lower(), k)
    for en_lower, zh in local_hk_horse_overrides.items():
        key = by_lower.get(en_lower)
        if not key:
            print("local HK override key not found:", en_lower)
        elif buckets["horse"][key] != zh:
            horse_variants.setdefault(key, {})["HK"] = zh
            local_hk_applied += 1
    print("local HK horse overrides:", local_hk_applied)

print("after variant expansion:",
      {k: len(v) for k, v in buckets.items()})

print("years", YEARS)
print("meetings", meet_count, "races", race_count, "runners", runner_count)
print(per_year)

# ---- 赛道名：去掉 “Racecourse” 后缀作为短名，并保留完整写法；同一短名取出现最多的中文写法 ----
by_base = {}
for (ce, cc), n in course_counts.items():
    base = re.sub(r"\s+Racecourse\s*$", "", ce, flags=re.I).strip()
    by_base.setdefault(base, {})
    by_base[base][cc] = by_base[base].get(cc, 0) + n

for base, cnt in by_base.items():
    cc = max(cnt.items(), key=lambda kv: kv[1])[0]
    buckets["course"][base] = cc
    buckets["course"].setdefault(base + " Racecourse", cc)
    # 也收完整写法（如 Newmarket Racecourse (July Course)）
    for (ce, c2), n in course_counts.items():
        if re.sub(r"\s+Racecourse\s*$", "", ce, flags=re.I).strip() == base:
            buckets["course"].setdefault(ce, c2 if c2 else cc)
    # 国家码别名：如 "Ascot (GB)"、"Ascot (AUS)"；按国家取该国的中文写法（不是总多数）
    for ctry in course_country.get(base, {}):
        code = CODE_EN.get(ctry)
        if not code:
            continue
        cand = {ch: n for (b, c, ch), n in course_cc_counts.items() if b == base and c == ctry}
        if not cand:
            continue
        ctry_zh = max(cand.items(), key=lambda kv: kv[1])[0]
        buckets["course"].setdefault(f"{base} ({code})", ctry_zh)
        buckets["course"].setdefault(f"{base}({code})", ctry_zh)

print({k: len(v) for k, v in buckets.items()})
print("courses:", len(by_base))

# 骑师/练马师别名： "Francis-Henri Graffard" -> "F-H Graffard"
alias_count = {"jockey": 0, "trainer": 0}

# "John & Thady Gosden" -> "J & T Gosden" / "J&T Gosden"
for key in ("trainer",):
    for e, c in list(buckets[key].items()):
        if " & " in e:
            parts = [p.strip() for p in e.split(" & ")]
            parts = [p for p in parts if p]
            if len(parts) < 2:
                continue
            names = [p.split(" ")[0] for p in parts]
            if any(not n for n in names):
                continue
            last = parts[-1].split(" ")[-1]
            if not last:
                continue
            initials = " & ".join(n[0] for n in names) + " " + last
            a2 = initials.replace(" & ", "&")
            for a in (initials, a2):
                if a not in buckets[key]:
                    buckets[key][a] = c
                    alias_count[key] += 1
for key in ("jockey", "trainer"):
    aliases = {}
    for e, c in list(buckets[key].items()):
        m = re.match(r"^([A-Z][A-Za-z]+)-([A-Z][A-Za-z]+)\s+(.+)$", e)
        if m:
            aliases[f"{m.group(1)[0]}-{m.group(2)[0]} {m.group(3)}"] = c
    for a, c in aliases.items():
        if a not in buckets[key]:
            buckets[key][a] = c
            alias_count[key] += 1

# 手工别名（Racing Post 用的写法 → HKJC 全名写法）
MANUAL_ALIASES = {
    "jockey": {"Christophe-Patrice Lemaire": "Christophe Lemaire"},
    "trainer": {
        # Racing Post 的缩写 / 中间名写法
        "W P Mullins": "William Mullins",
        "A P O'Brien": "Aidan O'Brien",
        "Joseph Patrick O'Brien": "Joseph O'Brien",
        "Joseph P O'Brien": "Joseph O'Brien",
        "Aidan Patrick O'Brien": "Aidan O'Brien",
        "Kevin Philippart de Foy": "K Philippart de Foy",
        "Kevin Philippart De Foy": "K Philippart de Foy",
    },
}
for key, pairs in MANUAL_ALIASES.items():
    for alias, canonical in pairs.items():
        if canonical in buckets[key] and alias not in buckets[key]:
            buckets[key][alias] = buckets[key][canonical]
            alias_count[key] += 1

print("aliases added:", alias_count)

# ---- 合并旧的种子词典（手工已核实的 HKJC / media 条目） ----
def seed_entries():
    """从旧 dict.js 的注释性结构里读手工词条：用 exec 方式简单解析"""
    import re
    text = open(BASE_DICT, encoding="utf-8").read()
    return text

# media 组 = 非 HKJC 官方来源、待核对词条。2026-12 已核对：
# - Andreas Vesalius / Naqeeb / Yaroogh / Snellen / Commissioner King /
#   Diamond Dealer / Meshtri / Zandvoort：HKJC 出赛资料均有官方中文名（已在 hkjc 组）
# - Punchestown：wpstud 表已有「品卓市」（已在 hkjc 组）
# - Deep Brillante：HKJC 资料只作为种马英文名出现，无官方中文名；按「只用 HKJC 数据」规则删除
MEDIA = {
    "horse": {},
    "jockey": {}, "trainer": {}, "race": {}, "course": {},
}

# ---- 生成 dict.js ----
def as_list(obj):
    return obj

def pack(mapd):
    return {en: {"hk": hk, "cn": t2s(hk)} for en, hk in sorted(mapd.items())}

hkjc = {k: pack(v) for k, v in buckets.items()}
media = {k: pack(v) for k, v in MEDIA.items()}

# 同名马：把产地码放进 cc 字段（扩展按页面上的 (IRE)/(JPN) 或裸码取用）
# 注意：即使只有一个产地也要写进 cc，这样页面写别的产地码时能识别为「不是这匹马」而不翻译
for base, variants in horse_variants.items():
    ent = hkjc.get("horse", {}).get(base)
    if not ent:
        continue
    cc = {code: {"hk": zh, "cn": t2s(zh)} for code, zh in variants.items() if zh}
    if cc:
        ent["cc"] = cc

# 合并种子 hkjc 手工词条（如果 2026 数据没覆盖到）
SEED_HKJC = {
    "horse": {
        "Sallaal": "上籃步法", "Imperial Emperor": "帝權在手", "Mendelssohn Bay": "妙曲寶驥",
        "Masmak": "名戰堡壘", "Meydaan": "高速發展", "Almaqam": "旋律套曲",
        "Massive Sovereign": "大至尊", "Voyage Bubble": "遨遊氣泡", "Ka Ying Rising": "嘉應高昇",
        "Romantic Warrior": "浪漫勇士", "Golden Sixty": "金鎗六十", "Beauty Generation": "美麗傳承",
        "Mr Stunning": "紅衣醒神", "Exultant": "時時精綵", "Glorious Forever": "歡樂之光",
        "Caliph": "奇力駒", "Royal Champion": "御冠軍", "Hi Royal": "喜逢王室",
        "Lambourn": "佳駿之村", "Military Order": "軍令", "Galen": "名醫",
        "Wimbledon Hawkeye": "鷹眼裁決", "Glacius": "冰封術", "Zaydann": "神彈力",
        "Seagulls Eleven": "海鷗十一", "Through Seven Seas": "遊遍汪洋",
    },
    "jockey": {
        "Zac Purton": "潘頓", "Joao Moreira": "莫雷拉", "Hugh Bowman": "布文",
        "James McDonald": "麥道朗", "Mickael Barzalona": "巴米高", "William Buick": "布宜學",
        "Ryan Moore": "莫雅", "Christophe Soumillon": "蘇銘倫", "Silvestre de Sousa": "蘇兆輝",
        "Karis Teetan": "田泰安", "Yuga Kawada": "川田將雅", "Yutaka Take": "武豐",
        "Christophe Lemaire": "李慕華", "Frankie Dettori": "戴圖理",
    },
    "trainer": {
        "Aidan O'Brien": "岳伯仁", "Joseph O'Brien": "岳本賢", "Charlie Appleby": "艾柏賓",
        "Hugo Palmer": "彭曉高", "John Gosden": "高仕登", "Andre Fabre": "費伯",
        "Francis-Henri Graffard": "葛威法", "Saeed bin Suroor": "蘇萊",
        # 跳欄練馬師：HKJC 不轉播跳欄賽，GraphQL 數據沒有，按港譯人工補
        "Nicky Henderson": "韓德信",
    },
    "race": {
        "Bahrain International Trophy": "巴林國際錦標", "Hong Kong Cup": "香港盃",
        "Hong Kong Mile": "香港一哩錦標", "Hong Kong Sprint": "香港短途錦標",
        "Hong Kong Vase": "香港瓶", "Dubai World Cup": "杜拜世界盃",
        "Dubai Sheema Classic": "杜拜司馬經典賽", "Prix de l'Arc de Triomphe": "凱旋門大賽",
        "Epsom Derby": "葉森打吡", "St James's Palace Stakes": "聖詹姆士皇宮錦標",
        "Juddmonte International": "國際錦標", "Melbourne Cup": "墨爾本盃",
        "Caulfield Cup": "考菲爾德盃", "Goodwood Cup": "古活盃",
        "Yorkshire Oaks": "約克郡橡樹大賽", "Irish Champion Stakes": "愛爾蘭冠軍錦標",
        "Tattersalls Gold Cup": "達德素金盃", "Cheltenham Gold Cup": "卓定咸金盃",
        "Grand National": "英國國家大賽", "Breeders' Cup Classic": "育馬者盃經典大賽",
        "Sussex Stakes": "薩塞克斯錦標",
    },
}

for k, entries in SEED_HKJC.items():
    for en, hk in entries.items():
        hkjc[k].setdefault(en, {"hk": hk, "cn": t2s(hk)})

# 赛道名补充（此前那张“港译马场表” + Racing Post 常用写法）
SEED_COURSES = {
    "Aintree": "安樹馬場",
    "Cheltenham": "卓定咸馬場",
    "Curragh": "卻拉馬場",
    "Leopardstown": "李奧柏馬場",
    "Longchamp": "巴黎隆尚馬場",
    "ParisLongchamp": "巴黎隆尚馬場",
    "York": "約克馬場",
    "Ascot": "雅士谷馬場",
    "Newmarket": "新市場馬場",
    "Epsom": "葉森馬場",
    "Doncaster": "唐加士達馬場",
    "Goodwood": "古活馬場",
    "Sandown": "沙丘園馬場",
    "Meydan": "美丹馬場",
    "Sha Tin": "沙田馬場",
    "Happy Valley": "跑馬地馬場",
    "Lingfield": "嶺飛",
}
for en, hk in SEED_COURSES.items():
    hkjc["course"].setdefault(en, {"hk": hk, "cn": t2s(hk)})

# 2004 年 HKJC《馬場名稱中英對照》表（90 条，作为“查漏补缺”；已有条目不覆盖）
C2004 = r"E:\worksub2\hkjc_courses_2004.json"
if os.path.exists(C2004):
    import unicodedata
    for row in json.load(open(C2004, encoding="utf-8")):
        if len(row) == 3:
            zh, country, en = row
        else:
            zh, en = row
            country = ""
        zh = unicodedata.normalize("NFKC", zh)   # PDF 抽出的兼容汉字 → 标准汉字
        en = unicodedata.normalize("NFKC", en)
        country = unicodedata.normalize("NFKC", country)
        if not en:
            continue
        if en not in hkjc["course"]:
            hkjc["course"][en] = {"hk": zh, "cn": t2s(zh)}
        code = CODE_ZH.get(country)
        if code:
            # Ascot 英國=雅士谷、澳洲=雅士閣 —— 用国家码区分
            for key in (f"{en} ({code})", f"{en}({code})"):
                hkjc["course"].setdefault(key, {"hk": zh, "cn": t2s(zh)})

# wpstud《馬場中－英－日對照》表（459 条，含國家）：补足小马场 + 国家码别名
WPSTUD = r"E:\worksub2\wpstud_courses.json"
WP_COUNTRY = [
    ("北愛爾蘭", "IRE"), ("愛爾蘭", "IRE"), ("英國", "GB"), ("澳洲", "AUS"), ("紐西蘭", "NZ"),
    ("美國", "USA"), ("法國", "FR"), ("德國", "GER"), ("日本", "JPN"), ("香港", "HK"),
    ("澳門", "MAC"), ("新加坡", "SIN"), ("杜拜", "UAE"), ("阿聯酋", "UAE"), ("沙地阿拉伯", "KSA"),
    ("卡塔爾", "QAT"), ("巴林", "BRH"), ("土耳其", "TUR"), ("韓國", "KOR"), ("馬來西亞", "MAS"),
    ("印度", "IND"), ("意大利", "ITY"), ("瑞典", "SWE"), ("丹麥", "DEN"), ("挪威", "NOR"),
    ("波蘭", "POL"), ("西班牙", "SPA"), ("捷克", "CZE"), ("斯洛伐克", "SVK"), ("瑞士", "SUI"),
    ("荷蘭", "NED"), ("比利時", "BEL"), ("匈牙利", "HUN"), ("俄羅斯", "RUS"), ("加拿大", "CAN"),
    ("南非", "SAF"), ("巴西", "BRZ"), ("阿根廷", "ARG"), ("智利", "CHI"), ("烏拉圭", "URU"),
    ("祕魯", "PER"),
]

def wp_code(country):
    for k, v in WP_COUNTRY:
        if k in country:
            return v
    return ""

if os.path.exists(WPSTUD):
    import unicodedata
    for zh, country, en in json.load(open(WPSTUD, encoding="utf-8")):
        zh = unicodedata.normalize("NFKC", zh)
        en = unicodedata.normalize("NFKC", en)
        country = unicodedata.normalize("NFKC", country)
        zh = re.sub(r"[（(].*?[)）]", "", zh).strip()   # "跑馬地(快活谷)" → 跑馬地
        if " " in zh:
            zh = zh.split()[0]                        # "朗斯頓 莫比" → 朗斯頓
        if not zh or not en:
            continue
        code = wp_code(country)
        variants = [en]
        if en.endswith(" Park"):
            variants.append(en[:-5])                  # Fontwell Park → Fontwell、Santa Anita Park → Santa Anita
        if en.endswith(" Downs"):
            variants.append(en[:-6])                  # Epsom Downs → Epsom
        for v in variants:
            if v not in hkjc["course"]:
                hkjc["course"][v] = {"hk": zh, "cn": t2s(zh)}
            if code:
                hkjc["course"].setdefault(f"{v} ({code})", {"hk": zh, "cn": t2s(zh)})
                hkjc["course"].setdefault(f"{v}({code})", {"hk": zh, "cn": t2s(zh)})

# 赛道名去掉「馬場 / 競馬場」后缀（如：雅士谷馬場 → 雅士谷、東京競馬場 → 東京）
def short_course(s):
    s = re.sub(r"競馬場$", "", s)
    s = re.sub(r"馬場(?=$|\()", "", s)
    return s

for en, v in hkjc["course"].items():
    v["hk"] = short_course(v["hk"])
    v["cn"] = t2s(v["hk"])
for en, v in media.get("course", {}).items():
    v["hk"] = short_course(v["hk"])
    v["cn"] = t2s(v["hk"])

total = sum(len(v) for v in hkjc.values())
total_media = sum(len(v) for v in media.values())

# ---- 通用赛马用语（Racing Post 的赛事类型/场地标记）----
TERMS = {
    "Flat": "平地",
    "Jumps": "跳跳",            # 用户指定
    "A.W.": "全天候",
    "A.W": "全天候",
    "AW": "全天候",
    "All Weather": "全天候",
    "NH Flat": "國家狩獵平地",   # National Hunt Flat
    # Racing Post 的 UI 句子/标签（否则 "Today" 会被当马名译成「今天's」）
    "Today's": "今日",
    "Today's racecards, tips, form and betting for every racecourse in the UK and Ireland, and for the biggest racing fixtures in the international calendar.":
        "今日英国及爱尔兰各马场的排位表、贴士、近绩与投注，以及国际赛历中最重大赛事的资讯。",
    # 顶部导航栏
    "Racecards": "排位表",
    "Results": "赛果",
    "News": "新闻",
    "Stable Tours": "马房巡礼",
    "Racing Tips": "赛马贴士",
    "Bloodstock": "血统",
    "Sport Tips": "体育贴士",
    "Casino": "娱乐场",
    "Greyhounds": "赛狗",
    "Statistics": "统计",
    "RP Recommends": "RP 推荐",
    "More": "更多",
    # 顶部工具栏 + 搜索框 placeholder
    "DIGITAL NEWSPAPER": "电子报",
    "HORSE TRACKER": "马匹追踪",
    "MY BOOKMAKERS": "我的博彩公司",
    "SUBSCRIBE": "订阅",
    "LOG IN": "登录",
    "Search horses, jockeys and trainers ...": "搜索马匹、骑师和练马师…",
    "Search horses, jockeys and trainers...": "搜索马匹、骑师和练马师…",
    "Search horses, jockeys and trainers …": "搜索马匹、骑师和练马师…",
    # 赛马卡/首页的出赛表与按钮短语（整句术语，避免被短语保护挡住）
    "Today's racecards": "今日排位表",
    "Upcoming races": "即将开赛",
    "All races": "全部赛事",
    "Going and non-runners": "场地状况与退出马匹",
    "Horse Racing Tips": "赛马贴士",
    "Runners Index": "出赛马匹索引",
    "Expand All": "全部展开",
    "Show all racecards for this meeting on one page": "一页显示本场全部排位表",
    "Stable Tours Entries+": "马房巡礼 参赛马匹+",
    # 赛事条件折叠标题
    "RACE CONDITIONS": "赛事条件",
    "Race Conditions": "赛事条件",
}
terms = {"term": {en: {"hk": v, "cn": t2s(v)} for en, v in TERMS.items()}}

meta = {
    "years": YEARS,
    "per_year": per_year,
    "meetings": meet_count, "races": race_count, "runners": runner_count,
    "hkjc": {k: len(v) for k, v in hkjc.items()},
    "media": {k: len(v) for k, v in media.items()},
    "total_hkjc": total, "total_media": total_media,
    "terms": len(terms["term"]),
}

os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
out = {"meta": meta, "hkjc": hkjc, "media": media, "terms": terms}
json.dump(out, open(OUT_JSON, "w", encoding="utf-8"), ensure_ascii=False)

js = "window.__RP_DICT__ = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(OUT_JS, "w", encoding="utf-8").write(js)

# ---- 拆包：小术语包（所有页面加载） + 完整词典 JSON（仅赛马相关页面按需 fetch） ----
OUT_TERMS_JS = r"E:\worksub2\rp-hk-extension\dict_terms.js"
OUT_FULL_JSON = r"E:\worksub2\rp-hk-extension\dict_full.json"
terms_only = {"terms": out["terms"]}
terms_js = "window.__RP_TERMS__ = " + json.dumps(terms_only, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(OUT_TERMS_JS, "w", encoding="utf-8").write(terms_js)
open(OUT_FULL_JSON, "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

print(json.dumps(meta, ensure_ascii=False, indent=2))
print("dict.js bytes", os.path.getsize(OUT_JS))
print("dict_terms.js bytes", os.path.getsize(OUT_TERMS_JS))
print("dict_full.json bytes", os.path.getsize(OUT_FULL_JSON))

# ---- popup 用的统计小文件（几百字节，避免 popup 加载 4MB dict.js） ----
OUT_STATS_JS = r"E:\worksub2\rp-hk-extension\dict_stats.js"
stats = {
    "total": meta["total_hkjc"] + meta["total_media"] + meta["terms"],
    "hkjc": meta["total_hkjc"],
    "media": meta["total_media"],
    "terms": meta["terms"],
}
open(OUT_STATS_JS, "w", encoding="utf-8").write(
    "window.__RP_STATS__ = " + json.dumps(stats, ensure_ascii=False, separators=(",", ":")) + ";\n"
)
print("dict_stats.js bytes", os.path.getsize(OUT_STATS_JS), stats)

# ---- 构建后自动校验（选择器语法 / terms 与专名冲突 / 同名冲突统计） ----
print("validating build (CSS selectors, terms conflicts, same-name overlaps)...")
subprocess.run(
    ["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "validate_build.js")],
    check=True,
)
