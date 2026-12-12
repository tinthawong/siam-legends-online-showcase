"""เพิ่มเครื่องประดับ T11–T20 (แหวน / จี้พระ / กำไล / ประคำ ขั้นละ 4 ชิ้น) เข้า shared/data/equipment_base.json (เฉพาะขั้นที่มีรูปไอคอนครบ)
    python tools/add_gear_t11_20.py && python tools/add_accessories_t11_20.py && python tools/gen_equipment_stats.py
    (add_gear_t11_20.py ลบชิ้น grade T11+ ทั้งหมดก่อนใส่ใหม่ จึงต้องรันก่อนสคริปต์นี้เสมอ · รันซ้ำได้ผลเดิม)
ชื่อ/เลเวลที่ใส่ได้ตามชุดของขั้น (shared/data/gear_sets_t11_20.json) · ค่าพลังคำนวณใน tools/gen_equipment_stats.py (แนวเดียวกับเครื่องประดับเกรดสูง: จี้ = HP/DEF · ประคำ = INT/MDEF · กำไล = ATK/DEX · แหวน = LUK)
รูป: tools/make_cloak_shoes_acc_icons.py → sprites/items/eq/{ring,amulet,bracelet,beads}-tNN-{48,96,144}.png
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
base_p = ROOT / "shared/data/equipment_base.json"
base = json.loads(base_p.read_text(encoding="utf-8"))
gs = json.loads((ROOT / "shared/data/gear_sets_t11_20.json").read_text(encoding="utf-8"))
ICONS = ROOT / "client/public/sprites/items/eq"
KINDS = [("ring", "แหวน"), ("amulet", "จี้"), ("bracelet", "กำไล"), ("beads", "ประคำ")]
base["items"] = [e for e in base["items"] if not (e["type"] == "accessory" and e["grade"].startswith("T"))]
added = 0
for t, d in gs["tiers"].items():
    for kind, label in KINDS:
        icon = f"{kind}-t{t}"
        if not all((ICONS / f"{icon}-{s}.png").exists() for s in (48, 96, 144)):
            continue
        base["items"].append({"id": f"{kind}_t{t}", "name": f"{label}{d['short']}", "kind": "equip", "type": "accessory", "slot": "accessory", "classes": "all",
                              "grade": f"T{t}", "level": d["wearLevel"], "icon": icon, "unobtainable": True, "source": "ดรอปมอน/บอส"})
        added += 1
base_p.write_text(json.dumps(base, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"เพิ่มเครื่องประดับ {added} ชิ้น · รวม {len(base['items'])}")
