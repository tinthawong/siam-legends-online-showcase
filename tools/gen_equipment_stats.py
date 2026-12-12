"""สร้าง shared/data/equipment_stats.json (ค่าจริงของอุปกรณ์ฐาน 119 ชิ้น + 2 หมวกเดิม) จาก equipment_base.json + levels.json
    python tools/gen_equipment_stats.py        (ห้ามแก้ JSON ผลลัพธ์ด้วยมือ · เทสต์ tools/test_equip_wearable.ts ตรวจให้ตรง CSV)

ที่มาของค่า (ผู้ใช้อนุมัติ):
- DEF / MDEF / MaxHP / MaxSP / FLEE / ATK เครื่องประดับ / MATK = ตาม CSV (draft* ใน equipment_base.json มาจาก CSV อยู่แล้ว)
- ATK อาวุธ = สูตรชีตสมดุล: ATK สายตี ที่เลเวลของ × 0.02 × เลเวลของ  (= playerAtk[L] / (1 + 0.02 L) × 0.02 × L, ปัดเป็นจำนวนเต็ม)
  ค่าใน CSV เก็บไว้ที่ฟิลด์ csvAtk เทียบได้ (ไม่ถูกใช้ในเกม)
- หมวกเดิม straw_hat (= helm_t1) / iron_helmet (= helm_t2): ผู้ใช้กำหนด DEF/MDEF 2/1 และ 5/2, เลเวลตาม CSV (1 และ 10)
- เครื่องประดับเกรดสูง 4 ชิ้น (ไม่มีตัวเลขใน CSV) คำนวณตามกฎ HI_RULE ด้านล่าง (ผู้ใช้กำหนดแนวและงบ):
  งบรวม = 1.5 × ค่ารวมของเครื่องประดับธรรมดา Lv20 (naga_ring ATK +2) × (DEF เกราะที่ Lv90 ÷ DEF เกราะที่ Lv20 จากข้อมูลจริง = 200 ÷ 20) = 30 "แต้ม"
  แต้ม → ค่าจริงด้วย UNIT_PER_POINT · แนว: amulet = HP/DEF · beads = INT/MDEF · bracelet = ATK/HIT · naga_ring = LUK/CRI
  HIT มาจาก DEX (hit = เลเวล + DEX) · CRI มาจาก LUK (คริ = 1 + LUK × 0.3) เพราะใน Gear ไม่มีช่อง HIT/CRI ตรง ๆ จึงใส่ผ่าน bonus ค่าพลัง (naga_ring ใส่ทั้งงบเป็น LUK)
- MATK ของอาวุธเวทเก็บไว้ แต่สายเวทปิดอยู่ (OPEN_WEAPON_CLASSES ใน shared/equipmentConfig.ts) และ MATK ยังไม่มีผลในการต่อสู้
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
base = json.load(open(ROOT / "shared/data/equipment_base.json", encoding="utf-8"))
levels = json.load(open(ROOT / "shared/data/levels.json", encoding="utf-8"))
WEAPON_PER_LEVEL = 0.02   # ชีต ตั้งค่า!C14 "อุปกรณ์เพิ่มพลังโจมตีต่อเลเวล" (ตรงกับ levels.json playerAtk)

HI_RULE = {
    "ref": "naga_ring", "mult": 1.5, "level": 90,
    "unit": {"maxHp": 10, "def": 1, "mdef": 2, "atk": 1, "int": 1, "dex": 1, "luk": 1},   # 1 แต้ม = กี่หน่วย (HP 10 ≈ ATK 1 ≈ DEF 1; MDEF คิดครึ่ง; ค่าพลังหลัก 1 ต่อ 1)
    "lines": {   # สัดส่วนงบแต่ละแนว (ผลรวม 1)
        "amulet_hi": {"maxHp": 0.6, "def": 0.4},
        "beads_hi": {"int": 0.6, "mdef": 0.4},
        "bracelet_hi": {"atk": 0.6, "dex": 0.4},
        "naga_ring_hi": {"luk": 1.0},
    },
}
BONUS_STATS = {"int", "dex", "luk", "str", "agi", "vit"}


def armor_def_at(items_by_id, level):
    """DEF เกราะตามเลเวลที่ใส่ได้ (เส้นโค้ง tier ของเกราะ · เติมค่ากลางระหว่าง tier เป็นเส้นตรง)"""
    pts = sorted((r["level"], r["def"]) for k, r in items_by_id.items() if r["slot"] == "armor" and "def" in r and int(r.get("tier", "T1")[1:] or 1) <= 10)   # เฉพาะ T1–T10 (T11+ เพิ่มทีหลัง ห้ามเปลี่ยนงบเครื่องประดับเกรดสูง)
    for (l0, d0), (l1, d1) in zip(pts, pts[1:]):
        if l0 <= level <= l1:
            return d0 + (d1 - d0) * (level - l0) / (l1 - l0)
    return pts[-1][1] if level > pts[-1][0] else pts[0][1]


LEGACY_HELMS = {   # ผู้ใช้กำหนด (หลังตัดสินใจขั้น 0.5)
    "straw_hat": {"slot": "head_top", "level": 1, "cls": "all", "tier": "T1", "def": 2, "mdef": 1},
    "iron_helmet": {"slot": "head_top", "level": 10, "cls": "all", "tier": "T2", "def": 5, "mdef": 2},
}


def sheet_weapon_atk(level):
    ply = levels["playerAtk"][level - 1]
    return int(ply / (1 + WEAPON_PER_LEVEL * level) * WEAPON_PER_LEVEL * level + 0.5)


items, skipped = {}, []
for e in base["items"]:
    grade = e["grade"]
    d = {"slot": e["slot"], "level": e["level"], "cls": e["classes"]}
    if grade.startswith("T"):
        d["tier"] = grade
    stats = {"def": e.get("draftDef"), "mdef": e.get("draftMdef"), "matk": e.get("draftMatk"),
             "maxHp": e.get("draftMaxHp"), "maxSp": e.get("draftMaxSp"), "flee": e.get("draftFlee")}
    if e["slot"] == "weapon":
        if e.get("draftAtk") is not None:
            d["atk"] = sheet_weapon_atk(e["level"]); d["csvAtk"] = e["draftAtk"]
    elif e.get("draftAtk") is not None:
        d["atk"] = e["draftAtk"]
    for k, v in stats.items():
        if v is not None: d[k] = v
    if not any(k in d for k in ("atk", "def", "mdef", "matk", "maxHp", "maxSp", "flee")):
        skipped.append(e["id"]); continue   # เกรดสูง "(ค่าตัวอย่าง)" ไม่มีตัวเลข
    items[e["id"]] = d
for k, v in LEGACY_HELMS.items():
    items[k] = v

# เครื่องประดับเกรดสูง: คำนวณจากกฎ (ไม่มีตัวเลขใน CSV)
ref = items[HI_RULE["ref"]]
ratio = armor_def_at(items, HI_RULE["level"]) / armor_def_at(items, ref["level"])
budget = HI_RULE["mult"] * (ref.get("atk", 0)) * ratio   # แต้มรวมต่อชิ้น (ref มีค่ารวมเป็น ATK +2)
for hid, line in HI_RULE["lines"].items():
    d = {"slot": "accessory", "level": HI_RULE["level"], "cls": "all"}
    bonus = {}
    for stat, share in line.items():
        v = int(round(budget * share * HI_RULE["unit"][stat]))
        if stat in BONUS_STATS:
            bonus[stat] = v
        else:
            d[stat] = v
    if bonus:
        d["bonus"] = bonus
    assert hid in skipped, hid
    items[hid] = d
skipped = [x for x in skipped if x not in HI_RULE["lines"]]

# เครื่องประดับ T11–T20: งบ = งบเกรดสูง × (DEF เกราะขั้นนั้น ÷ DEF เกราะ T10) · แนวเดียวกับเกรดสูงแต่ละชนิด (amulet/จี้ = HP/DEF · beads = INT/MDEF · bracelet = ATK/DEX · ring = LUK)
T_ACC_LINES = {"amulet": HI_RULE["lines"]["amulet_hi"], "beads": HI_RULE["lines"]["beads_hi"], "bracelet": HI_RULE["lines"]["bracelet_hi"], "ring": HI_RULE["lines"]["naga_ring_hi"]}
for e in base["items"]:
    if e["type"] != "accessory" or not e["grade"].startswith("T"): continue
    kind, tier = e["id"].rsplit("_t", 1)
    armor = items[f"armor_t{tier}"]["def"]
    tb = budget * armor / items["armor_t10"]["def"]
    d = {"slot": "accessory", "level": e["level"], "cls": "all", "tier": e["grade"]}
    bonus = {}
    for stat, share in T_ACC_LINES[kind].items():
        v = max(1, int(round(tb * share * HI_RULE["unit"][stat])))
        if stat in BONUS_STATS: bonus[stat] = v
        else: d[stat] = v
    if bonus: d["bonus"] = bonus
    items[e["id"]] = d
    skipped = [x for x in skipped if x != e["id"]]
print("เครื่องประดับเกรดสูง: งบ", round(budget, 2), "แต้ม (อัตราส่วนเกราะ", round(ratio, 2), ")", {k: {a: b for a, b in items[k].items() if a not in ("slot", "level", "cls")} for k in HI_RULE["lines"]})

out = {"note": "ค่าอุปกรณ์ฐาน สร้างด้วย python tools/gen_equipment_stats.py จาก equipment_base.json + levels.json ห้ามแก้ด้วยมือ (csvAtk = ATK ในตาราง CSV เทียบเฉย ๆ)",
       "items": dict(sorted(items.items()))}
(ROOT / "shared/data/equipment_stats.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"อุปกรณ์ {len(items)} ชิ้น (ใหม่ {len(items) - len(LEGACY_HELMS)} + หมวกเดิม {len(LEGACY_HELMS)}) · ข้าม {skipped}")
print("ATK อาวุธตามชีต:", {t: sheet_weapon_atk(l) for t, l in (("T1", 10), ("T2", 20), ("T3", 30), ("T4", 40), ("T5", 50), ("T6", 60), ("T7", 70), ("T8", 80), ("T10", 100))})
