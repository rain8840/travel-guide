"""매일 바뀌는 호텔·식당 이름 가운데 한글 표기가 없는 것만 골라 data/stay_ko.json에 더한다.

이미 있는 표기는 고치지 않는다. 새 이름은 localize_world_guides.py의 구글 번역 통로를 쓰되,
소리가 원래 이름과 맞지 않으면(엉뚱한 번역) 넣지 않고 원래 이름 그대로 둔다.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from localize_world_guides import translate_array_post  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "data"
OUT = DATA / "stay_ko.json"
KEEP = 1500  # 지금 목록에 없는 옛 이름은 저장된 일정에 남아 있을 수 있어 이만큼까지 둔다
HANGUL = re.compile("[가-힣]")


CHO = "K K N T T L M P P S S _ C C C K T P H".split()
JONG = [""] + "K K K N N N T L L L L L L L L M P P S S N C C K T P H".split()
LATIN = [("tsch", "C"), ("sch", "S"), ("tch", "C"), ("ch", "C"), ("sh", "S"), ("th", "T"), ("ph", "P"), ("ck", "K"), ("qu", "K"), ("gh", "K"), ("ng", "N"), ("ts", "S"), ("tz", "C"),
         ("ce", "S"), ("ci", "S"), ("cy", "S"), ("ge", "C"), ("gi", "C"), ("x", "KS")]
ONE = dict(b="P", c="K", d="T", f="P", g="K", h="H", j="C", k="K", l="L", m="M", n="N", p="P", q="K", r="L", s="S", t="T", v="P", z="C")
NEAR = {frozenset(x) for x in ("SC", "ST", "TC", "KC", "KH", "SK", "NM", "CH", "PH")}


def sound_of(text):
    """이름을 자음 뼈대로 바꾼다 (한글·로마자 공통)."""
    s = unicodedata.normalize("NFKD", str(text).lower().replace("ß", "ss").replace("ø", "o").replace("ł", "l").replace("đ", "d").replace("&", " and "))
    s = unicodedata.normalize("NFC", "".join(c for c in s if not unicodedata.combining(c)))
    out, i = [], 0
    while i < len(s):
        code = ord(s[i]) - 0xAC00
        if 0 <= code < 11172:
            out += [CHO[code // 588], JONG[code % 28]]
            i += 1
            continue
        for a, b in LATIN:
            if s.startswith(a, i):
                out.append(b)
                i += len(a)
                break
        else:
            out.append(ONE.get(s[i], ""))
            i += 1
    return re.sub(r"(.)\1+", r"\1", "".join(out).replace("_", ""))


def sound_score(name, ko):
    """원래 이름과 한글 표기의 소리가 얼마나 비슷한지 (0~1)."""
    a, b = sound_of(name), sound_of(ko)
    if not a or not b:
        return 1.0 if not a else 0.0
    row = [j * (0.4 if c in "HL" else 0.8) for j, c in enumerate(b, 1)]
    prev = [0.0] + row
    for i, x in enumerate(a, 1):
        cur = [prev[0] + (0.4 if x in "HL" else 0.8)]
        for j, y in enumerate(b, 1):
            sub = 0 if x == y else (0.35 if frozenset((x, y)) in NEAR else 1)
            cur.append(min(prev[j - 1] + sub, prev[j] + (0.4 if x in "HL" else 0.8), cur[j - 1] + (0.4 if y in "HL" else 0.8)))
        prev = cur
    return max(0.0, 1 - prev[-1] / max(len(a), len(b)))


def load(name):
    p = DATA / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def live_names():
    out = []
    for lst in (load("overseas_hotels_live.json").get("cities") or {}).values():
        out += [x.get("name") for x in lst]
    for lst in (load("domestic_hotels_live.json").get("themed_extra") or {}).values():
        out += [x.get("name") for x in lst]
    for v in (load("serpapi_snapshot.json").get("places") or {}).values():
        out += [x.get("title") for x in (v.get("places") or [])]
    return [n for n in dict.fromkeys(str(n or "").strip() for n in out) if n and not HANGUL.search(n)]


def main():
    ko = load("stay_ko.json")
    now = live_names()
    new = [n for n in now if n not in ko]
    for i in range(0, len(new), 30):
        part = new[i:i + 30]
        for name, text in zip(part, translate_array_post(part, i)):
            by_meaning = re.search(r"\d[가-힣]", text) and not re.search(r"\d[A-Za-z]", name)  # '29' → '29세의'처럼 뜻으로 옮긴 것
            if HANGUL.search(text) and not by_meaning and sound_score(name, text) >= 0.75:
                ko[name] = text.strip()
    live = set(now)
    old = [n for n in ko if n not in live]
    for n in old[:max(0, len(ko) - KEEP)]:
        del ko[n]
    OUT.write_text(json.dumps(ko, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"한글 이름 {len(ko)}개 (새로 {sum(n in ko for n in new)}/{len(new)})")


if __name__ == "__main__":
    main()
