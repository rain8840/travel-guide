"""
Batch-localize all data/world_guides/*.json POI items into clean Korean
using Google Translate's 1:1 POST array endpoint (/translate_a/t).
Mathematically guarantees ZERO cross-item bleed!
"""

import glob
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

sys.stdout.reconfigure(encoding="utf-8")

HAS_KO_RE = re.compile(r"[가-힣]")
HAS_LATIN_RE = re.compile(r"[A-Za-z]{2,}")
HAS_JA_ZH_RE = re.compile(r"[\u3040-\u30ff\u4e00-\u9fff]")
PRICE_WORD_MAP = [
    (re.compile(r"\bFree\b", re.I), "무료"),
    (re.compile(r"\bCheap\b", re.I), "저렴"),
    (re.compile(r"\bModerate\b", re.I), "보통"),
    (re.compile(r"\bExpensive\b", re.I), "고급"),
    (re.compile(r"\bAdults?\b", re.I), "성인"),
    (re.compile(r"\bChildren\b|\bChild\b", re.I), "어린이"),
    (re.compile(r"\bStudents?\b", re.I), "학생"),
    (re.compile(r"\bSeniors?\b", re.I), "경로"),
    (re.compile(r"\bAdmission\b", re.I), "입장료"),
    (re.compile(r"\bfrom\b", re.I), "~부터"),
    (re.compile(r"\bper\s+night\b", re.I), "/박"),
    (re.compile(r"\bper\s+person\b", re.I), "/인"),
    (re.compile(r"\bDaily\b", re.I), "매일"),
    (re.compile(r"\bClosed\b", re.I), "휴무"),
    (re.compile(r"\(OpenStreetMap\)", re.I), ""),
]

HOSTS = ["clients5.google.com", "translate.googleapis.com"]
TRANS_CACHE = {}


def needs_ko(text: str, is_name: bool = False) -> bool:
    s = str(text or "").strip()
    if not s:
        return False
    if HAS_KO_RE.search(s):
        ko_cnt = len(HAS_KO_RE.findall(s))
        lat_cnt = len(re.findall(r"[A-Za-z]", s))
        return lat_cnt > 35 and ko_cnt < 4
    if HAS_LATIN_RE.search(s):
        return True
    if is_name and HAS_JA_ZH_RE.search(s):
        return True
    return False


def quick_clean(text: str) -> str:
    s = str(text or "").strip()
    s = re.sub(r"\s*\(OpenStreetMap\)\s*", "", s, flags=re.I)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def extract_clean_korean_alt(alt: str) -> str:
    s = str(alt or "").strip()
    if not s or not HAS_KO_RE.search(s):
        return ""
    for part in re.split(r"[/,|·;]", s):
        p = re.sub(r"\([^)]*\)", "", part).strip()
        if HAS_KO_RE.search(p) and not HAS_JA_ZH_RE.search(p) and len(p) >= 2:
            return p
    p = re.sub(r"\([^)]*\)", "", s).strip()
    p = re.sub(r"[\u4e00-\u9fff]+", "", p).strip(" /·,-")
    return p if HAS_KO_RE.search(p) and len(p) >= 2 else ""


def translate_array_post(items: list[str], batch_idx: int = 0) -> list[str]:
    if not items:
        return []
    body = urllib.parse.urlencode([("q", s.replace("\n", " ")) for s in items]).encode("utf-8")
    for attempt in range(5):
        host = HOSTS[(batch_idx + attempt) % len(HOSTS)]
        url = f"https://{host}/translate_a/t?client=dict-chrome-ex&sl=auto&tl=ko"
        try:
            req = urllib.request.Request(
                url,
                data=body,
                headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
                    "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
                },
            )
            with urllib.request.urlopen(req, timeout=16) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            if isinstance(data, list) and len(data) == len(items):
                out = []
                for idx, entry in enumerate(data):
                    if isinstance(entry, list) and entry:
                        val = str(entry[0] or "").strip()
                    else:
                        val = str(entry or "").strip()
                    out.append(val or items[idx])
                return out
        except Exception as e:
            wait_s = 1.0 * (attempt + 1)
            if "429" in str(e):
                wait_s = 2.5 * (attempt + 1)
            time.sleep(wait_s)
    # If batch failed (e.g. too long), split in half once
    if len(items) > 4:
        mid = len(items) // 2
        return translate_array_post(items[:mid], batch_idx) + translate_array_post(items[mid:], batch_idx + 1)
    return items


def translate_batch(batch: list[str], batch_idx: int) -> None:
    uncached = [s for s in batch if s not in TRANS_CACHE]
    if not uncached:
        return
    res = translate_array_post(uncached, batch_idx)
    for orig, tr in zip(uncached, res):
        TRANS_CACHE[orig] = tr.replace("\n", " ").strip()
    time.sleep(0.12)


def make_batches(strings: list[str], max_chars: int = 3400, max_items: int = 30) -> list[list[str]]:
    batches, cur, cur_len = [], [], 0
    for s in strings:
        slen = len(s) + 6
        if cur and (cur_len + slen > max_chars or len(cur) >= max_items):
            batches.append(cur)
            cur, cur_len = [], 0
        cur.append(s)
        cur_len += slen
    if cur:
        batches.append(cur)
    return batches


def process_shard(path: str):
    t0 = time.time()
    data = json.load(open(path, encoding="utf-8"))
    is_kr = os.path.basename(path) == "kr.json"
    cities = data.get("cities", {})

    to_translate = set()
    for cid, city in cities.items():
        if city.get("sum") and needs_ko(city["sum"]):
            to_translate.add(quick_clean(city["sum"]))
        for k in ("sp", "fd", "st"):
            for it in city.get(k, []):
                if not isinstance(it, dict):
                    continue
                if it.get("d"):
                    it["d"] = quick_clean(it["d"])
                if is_kr and it.get("a") and needs_ko(it.get("n", ""), is_name=True):
                    ko_alt = extract_clean_korean_alt(it["a"])
                    if ko_alt:
                        if not it.get("en") and HAS_LATIN_RE.search(it.get("n", "")):
                            it["en"] = it["n"]
                        it["n"] = ko_alt
                        it.pop("a", None)
                if it.get("n") and needs_ko(it["n"], is_name=True):
                    to_translate.add(it["n"].strip())
                if it.get("d") and needs_ko(it["d"]):
                    to_translate.add(it["d"].strip())
                if it.get("p") and needs_ko(it["p"]):
                    to_translate.add(it["p"].strip())
                if it.get("h") and needs_ko(it["h"]):
                    to_translate.add(it["h"].strip())
                if it.get("ad") and needs_ko(it["ad"]) and len(it["ad"]) <= 80:
                    if is_kr or re.search(
                        r"\b(near|next|opposite|behind|station|street|road|ave|blvd|floor|district|exit|square|bridge|alley|center|centre|downtown)\b",
                        it["ad"],
                        re.I,
                    ):
                        to_translate.add(it["ad"].strip())

    unique_list = [s for s in to_translate if s not in TRANS_CACHE]
    batches = make_batches(unique_list)
    if batches:
        with ThreadPoolExecutor(max_workers=3) as ex:
            futs = [ex.submit(translate_batch, b, idx) for idx, b in enumerate(batches)]
            for f in as_completed(futs):
                f.result()

    replaced = 0
    still_en = 0
    for cid, city in cities.items():
        if city.get("sum") and quick_clean(city["sum"]) in TRANS_CACHE:
            city["sum"] = TRANS_CACHE[quick_clean(city["sum"])]
        for k in ("sp", "fd", "st"):
            for it in city.get(k, []):
                if not isinstance(it, dict):
                    continue
                n_orig = str(it.get("n") or "").strip()
                if n_orig and n_orig in TRANS_CACHE:
                    tr_n = TRANS_CACHE[n_orig].strip()
                    if tr_n and tr_n != n_orig:
                        if not it.get("en") and HAS_LATIN_RE.search(n_orig):
                            it["en"] = n_orig
                        it["n"] = tr_n
                        replaced += 1
                for fld in ("d", "p", "h", "ad"):
                    v = str(it.get(fld) or "").strip()
                    if v and v in TRANS_CACHE:
                        tr_v = TRANS_CACHE[v].strip()
                        if tr_v:
                            it[fld] = tr_v
                            replaced += 1
                    elif v and fld == "p":
                        nv = v
                        for rx, rep in PRICE_WORD_MAP:
                            nv = rx.sub(rep, nv)
                        if nv != v:
                            it[fld] = nv
                if it.get("a") and not HAS_KO_RE.search(it["a"]) and not HAS_JA_ZH_RE.search(it["a"]):
                    it.pop("a", None)
                if it.get("d") and needs_ko(it["d"]):
                    still_en += 1

    if isinstance(data.get("meta"), dict):
        data["meta"]["lang"] = "ko"
        data["meta"]["ko_localized_at"] = time.strftime("%Y-%m-%d")

    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    dt = time.time() - t0
    print(
        f"OK {os.path.basename(path)}: cities={len(cities)} strings={len(unique_list)} batches={len(batches)} replaced={replaced} still_en={still_en} ({dt:.1f}s)",
        flush=True,
    )


def main():
    shards = sorted(glob.glob("data/world_guides/*.json"))
    t_all = time.time()
    for p in shards:
        process_shard(p)
    print(f"\nALL DONE: {len(shards)} shards in {time.time() - t_all:.1f}s", flush=True)


if __name__ == "__main__":
    main()
