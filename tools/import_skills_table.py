"""นำเข้าตารางสกิล docs/skills_table_v1.csv (28 สกิล 4 สาย) → shared/data/skills.json ส่วน learnable
    python tools/import_skills_table.py [path ของ csv]      (ห้ามแก้ส่วน learnable ด้วยมือ — แก้ CSV แล้วรันใหม่ · รันซ้ำได้ผลเดิมทุกไบต์)

- ส่วน starters (flurry / golden_fist) และข้อความก่อนหน้า "learnable" ไม่ถูกแตะเลย (คัดลอกตัวอักษรตามเดิม)
- class: muay → muay · gunner → gun · hermit → mage (ฤๅษี) · dual → twinblade (ระบบอาชีพใช้ twinblade ตรงกับ CHECK ของ migration 0018 และข้อมูลอุปกรณ์)
- skill_id ตามคอลัมน์ (muay_v1_a1 …) · slot = ช่อง (a1 a2 a3 p1 p2 p3 b1) · tier 1 ทั้งหมด · implemented = สกิลที่อยู่ใน IMPLEMENTED (ขั้น B2: ระบบสถานะ/สกิลออกฤทธิ์ shared/skillEffects.ts รองรับ + มีเทสต์ · เทสต์ tools/test_skill_effects.ts เทียบชุดนี้กับ SUPPORTED_SKILLS) · costPerLevel = 1 (ตารางไม่ได้ระบุ ใช้ค่าเดิมของระบบ)
- ค่าต่อระดับเก็บใน effects[].values (5 ค่า) เพราะบางแถวไม่เป็นเส้นตรง · base/perLevel เก็บค่าประมาณไว้เพื่อความเข้ากันได้
- ผลพิเศษที่เป็นตัวเลขต่อระดับ (มึน ระยะเวลาบัฟ) ก็เป็นแถวใน effects (stat: stunSec / durationSec) ส่วนข้อความอื่นเป็น notes
"""
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/skills_table_v1.csv"
OUT = ROOT / "shared/data/skills.json"

CLASS = {"muay": "muay", "gunner": "gun", "hermit": "mage", "dual": "twinblade"}
# ชื่อผลใน CSV → ชื่อ stat ที่ B2/B3 จะอ่าน (หน่วย % ดูจากเครื่องหมาย "+%" ในชื่อ)
STAT = {"HP สูงสุด": "maxHpPct", "SP สูงสุด": "maxSpPct", "ATK": "atkPct", "MATK": "matkPct", "DEF": "defPct", "FLEE": "flee", "HIT": "hit",
        "โอกาสคริ": "critPct", "คริ": "critPct", "ปริมาณฟื้น HP ที่ให้": "healGivenPct", "ความเร็วตี": "aspdPct", "ดาเมจใส่มอน": "mobDmgPct"}
LEVELS = 5
# สกิลที่ออกฤทธิ์ได้จริงในการต่อสู้แล้ว (ขั้น B2) — เพิ่มที่นี่เมื่อทำเสร็จและมีเทสต์เท่านั้น
IMPLEMENTED = {
    "muay_v1_a1", "muay_v1_a2", "muay_v1_a3", "muay_v1_p1", "muay_v1_p2", "muay_v1_p3", "muay_v1_b1",
    "gunner_v1_a1", "gunner_v1_a2", "gunner_v1_a3", "gunner_v1_p1", "gunner_v1_p2", "gunner_v1_p3", "gunner_v1_b1",
    "hermit_v1_a1", "hermit_v1_a2", "hermit_v1_a3", "hermit_v1_p1", "hermit_v1_p2", "hermit_v1_p3", "hermit_v1_b1", "hermit_v1_b2",
    "dual_v1_a1", "dual_v1_a2", "dual_v1_a3", "dual_v1_p1", "dual_v1_p2", "dual_v1_p3", "dual_v1_b1",
}


def num(s):
    s = s.strip()
    if not s:
        return None
    f = float(s)
    return int(f) if f == int(f) else f


def series(vals):
    """รายการค่า 5 ระดับ → (base, perLevel ประมาณ) ค่าจริงอยู่ที่ values"""
    base = vals[0]
    per = round((vals[-1] - vals[0]) / (len(vals) - 1), 2) if len(vals) > 1 else 0
    return base, (int(per) if per == int(per) else per)


def parse_slash(s):
    """'4/8/12/16/20' หรือ '1.0/1.25/1.5/1.75/2.0 วิ' → [5 ค่า]"""
    m = re.findall(r"-?\d+(?:\.\d+)?", s)
    vals = [float(x) for x in m]
    assert len(vals) == LEVELS, f"ต้องมี {LEVELS} ค่า: {s!r}"
    return [int(v) if v == int(v) else v for v in vals]


def effect(stat, label, vals, unit, prefix=None):
    base, per = series(vals)
    e = {"stat": stat, "label": label, "base": base, "perLevel": per, "values": vals, "unit": unit}
    if prefix:
        e["prefix"] = prefix
    return e


def passive_effects(label, valstr):
    """'ATK +% และ DEF +%' + 'ATK 6/8/10/12/14 · DEF 4/5/6/7/8' → effects"""
    names = [x.strip() for x in label.split(" และ ")]
    unit_all = "%" if names[-1].endswith("%") else ""
    clean = []
    for n in names:
        m = re.match(r"^(.*?)\s*\+(%?)$", n)
        clean.append((m[1].strip(), "%" if m[2] else "") if m else (n, unit_all))   # มี "+" ของตัวเอง = หน่วยของตัวเอง · ไม่มี = ใช้หน่วยของชื่อสุดท้าย ("ATK และ MATK +%")
    parts = [p.strip() for p in valstr.split("·")]
    out = []
    for name, unit in clean:
        if len(parts) == len(clean) and len(parts) > 1:
            key = next(p for p in parts if re.match(r"^\D+", p) and re.match(r"^(\S+)", p)[1] in name)
            vals = parse_slash(key)
        else:
            vals = parse_slash(parts[0])
        assert name in STAT, f"ไม่รู้จักชื่อผล {name!r}"
        out.append(effect(STAT[name], name, vals, unit, "+"))
    return out


def convert(r):
    (cls_csv, _line, slot, sid, name, kind, req, mx, sp, cd, rng, tgt, hits) = r[:13]
    dmg = [num(x) for x in r[13:18]]
    special, perlv, dur, desc, icon = r[23].strip(), r[24].strip(), r[25].strip(), r[26].strip(), r[27].strip()
    s = {"id": sid, "slot": slot.lower(), "tier": 1, "kind": kind, "class": CLASS[cls_csv], "implemented": sid in IMPLEMENTED,
         "name": name, "iconId": icon, "short": desc, "desc": desc,
         "maxLevel": int(mx), "reqLevel": int(req), "costPerLevel": 1}
    notes, effects, status = [], [], []
    if kind == "active":
        s["sp"] = num(sp); s["cooldownSec"] = num(cd)
        h = int(hits)
        if h > 1:
            s["hits"] = h
        # เป้าหมาย / ระยะ
        if tgt == "single":
            s["target"] = "mob"
        elif tgt.startswith("area"):
            s["target"] = "area"
            s["radius"] = int(re.search(r"รัศมี(\d+)", tgt)[1])
            s["maxTargets"] = int(re.search(r"≤(\d+)", tgt)[1])
            if "ที่พื้น" in tgt:
                notes.append("สร้างวงที่พื้นรอบเป้าหมาย")
        elif tgt.startswith("line"):
            s["target"] = "line"
            s["maxTargets"] = int(re.search(r"≤(\d+)", tgt)[1])
        elif tgt.startswith("self+ปาร์ตี้"):
            s["target"] = "party"
            s["radius"] = int(re.search(r"รัศมี(\d+)", rng if "รัศมี" in rng else tgt)[1])
        else:
            raise AssertionError(f"เป้าหมายที่ไม่รู้จัก {tgt!r} ({sid})")
        mr = re.search(r"\d+", rng)
        if mr:
            s["range"] = int(mr[0])
        if "ตามอาวุธ" in rng:
            notes.append("ระยะตามอาวุธ")
        if rng.startswith("เข้าถึงได้"):
            notes.append(f"เข้าถึงได้ {mr[0]} ช่อง")
        # ดาเมจ / ฟื้น HP ต่อระดับ
        if "ฟื้น HP" in special:
            effects.append(effect("healPct", "ฟื้น HP (เท่าของ MATK)", dmg, "%"))
            notes.append("ฟื้น HP = MATK × ค่า% ตามระดับ")
        else:
            s["basis"] = "matk" if ("MATK" in special or "เวท" in special) else "atk"
            effects.append(effect("damagePct", "ดาเมจ/ครั้ง" if h > 1 else "ดาเมจ", dmg, "%"))
            if s["basis"] == "matk":
                notes.append("ดาเมจเวท (คิดจาก MATK)")
        if special.startswith("มึน"):
            sec = parse_slash(perlv)
            effects.append(effect("stunSec", "มึน", sec, " วิ"))
            status.append({"kind": "stun", "ms": int(round(sec[0] * 1000))})
            notes.append("บอสไม่โดนมึน")
        elif special == "วงรอบตัวเรา":
            notes.append("โจมตีรอบตัวเรา")
        elif special.startswith("ตัวที่ 2"):
            notes.append(special)
        elif special.startswith("ดาเมจเวททุก 1 วิ"):
            notes.append("ดาเมจเวททุก 1 วิ นาน 6 วิ")
            s["durationSec"] = int(re.search(r"\d+", dur)[0])
        elif special.startswith("พุ่งเข้าหา"):
            notes.append(special)
    elif kind == "passive":
        s["target"] = "self"
        effects.extend(passive_effects(special, perlv))
    elif kind == "buff":
        s["sp"] = num(sp); s["cooldownSec"] = num(cd)
        s["target"] = "party" if tgt.startswith("self+ปาร์ตี้") else "self"
        if s["target"] == "party":
            s["radius"] = int(re.search(r"รัศมี(\d+)", tgt)[1])
        effects.extend(passive_effects(special, perlv))
        effects.append(effect("durationSec", "ระยะเวลา", parse_slash(dur), " วิ"))
    else:
        raise AssertionError(f"ชนิดที่ไม่รู้จัก {kind!r}")
    if notes:
        s["notes"] = notes
    if status:
        s["status"] = status
    s["effects"] = effects
    return s


def main():
    rows = list(csv.reader(open(SRC, encoding="utf-8-sig", newline="")))
    head, body = rows[0], [r for r in rows[1:] if any(r)]
    assert head[3] == "skill_id" and len(body) == 29, f"ตารางต้องมี 29 สกิล (28 + พรปราบมาร 2026-10-26) พบ {len(body)}"
    skills = [convert(r) for r in body]
    ids = [s["id"] for s in skills]
    assert len(set(ids)) == 29, "skill_id ซ้ำ"
    text = OUT.read_text(encoding="utf-8")
    cut = text.index('  "learnable": [')
    note = "· learnable สร้างจาก docs/skills_table_v1.csv ด้วย python tools/import_skills_table.py (ห้ามแก้ด้วยมือ) ค่าต่อระดับอยู่ effects[].values"
    head_txt = text[:cut]
    if note not in head_txt:
        head_txt = head_txt.replace(' · แก้ที่นี่ที่เดียว"', f' {note} · แก้ที่นี่ที่เดียว"', 1)
        assert note in head_txt, "แก้ _note ไม่สำเร็จ"
    body_txt = '  "learnable": [\n' + ",\n".join("    " + json.dumps(s, ensure_ascii=False, separators=(", ", ": ")) for s in skills) + "\n  ]\n}\n"
    OUT.write_text(head_txt + body_txt, encoding="utf-8", newline="\n")
    json.loads(OUT.read_text(encoding="utf-8"))   # ต้องเป็น JSON ถูกต้อง
    by = {}
    for s in skills:
        by.setdefault(s["class"], []).append(s["id"])
    print("นำเข้า", len(skills), "สกิล:", {k: len(v) for k, v in by.items()})


main()
