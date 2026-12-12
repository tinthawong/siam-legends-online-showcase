"""เพิ่มอาวุธ T9 (8 แบบ) ลง shared/data/equipment_base.json — ผู้ใช้ขอเพิ่ม (CSV ชุดส่งต่อ v2 ไม่มี T9) แล้วรัน gen_equipment_stats.py ต่อ
    python tools/add_weapon_t9.py      (idempotent: รันซ้ำไม่เพิ่มซ้ำ) · import_equipment_base.py เรียก T9_ITEMS ต่อท้ายเองเพื่อไม่ให้หายเมื่อนำเข้า CSV ใหม่
- เลเวลที่ใส่ได้ = 90 (ระหว่าง T8 = 80 กับ T10 = 100 ตามชุดเลเวลปัจจุบันของอาวุธ) · ค่า ATK/MATK ร่าง (csvAtk) = 390 = กึ่งกลาง T8 (300) กับ T10 (480)
  ATK จริงคำนวณใน gen_equipment_stats.py ด้วยสูตรชีตตามเลเวลเหมือนอาวุธขั้นอื่น · เลเวลที่ใส่ได้จะถูกจัดใหม่ทั้งตารางตาม docs/gear-sets.md (ขั้นข้อมูล) 
- รูป: client/public/sprites/items/eq/<icon>-t9-{48,96,144}.png (นำเข้าแล้วจาก weapons_all t11)
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "shared/data/equipment_base.json"
SUFFIX = "(เกล็ดจันทร์)"
# (id, ชื่อฐาน, สายอาชีพ, icon, ชนิดค่า)
FAMILIES = [
    ("wpn_muay_knuckle_t9", "สนับมือ", "muay", "knuckle-t9", "ATK"),
    ("wpn_muay_wrap_t9", "ผ้าพันมือ", "muay", "wrap-t9", "ATK"),
    ("wpn_gun_pistol_t9", "ปืนพก", "gun", "pistol-t9", "ATK"),
    ("wpn_gun_rifle_t9", "ปืนยาว", "gun", "rifle-t9", "ATK"),
    ("wpn_mage_scripture_t9", "คัมภีร์ใบลาน", "mage", "scripture-t9", "MATK"),
    ("wpn_mage_staff_t9", "ไม้เท้า", "mage", "staff-t9", "MATK"),
    ("wpn_twinblade_twindagger_t9", "กริชคู่", "twinblade", "twin-dagger-t9", "ATK"),
    ("wpn_twinblade_twinsword_t9", "กระบี่คู่", "twinblade", "twin-sword-t9", "ATK"),
]
DRAFT = 390


def make():
    out = []
    for iid, name, cls, icon, kind in FAMILIES:
        e = {"id": iid, "name": f"{name} {SUFFIX}", "kind": "equip", "type": "weapon", "slot": "weapon", "classes": cls, "grade": "T9", "level": 90,
             "icon": icon, "unobtainable": True, "statsNote": f"{kind} {DRAFT}", "source": "ดรอปบอส/เควส"}
        e["draftMatk" if kind == "MATK" else "draftAtk"] = DRAFT
        out.append(e)
    return out


T9_ITEMS = make()


def apply(items):
    """items = list ของแถวใน equipment_base.json → คืน list ใหม่ที่มี T9 ครบ (แทรกหลัง T8 ของสายเดียวกัน · ไม่ซ้ำ)"""
    have = {e["id"] for e in items}
    res = list(items)
    for e in T9_ITEMS:
        if e["id"] in have:
            continue
        t8 = e["id"].replace("_t9", "_t8")
        idx = next((i for i, x in enumerate(res) if x["id"] == t8), len(res) - 1)
        res.insert(idx + 1, e)
    return res


if __name__ == "__main__":
    d = json.loads(OUT.read_text(encoding="utf-8"))
    n0 = len(d["items"])
    d["items"] = apply(d["items"])
    OUT.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")   # รูปแบบเดียวกับ import_equipment_base.py
    print(f"equipment_base: {n0} → {len(d['items'])} ชิ้น")
