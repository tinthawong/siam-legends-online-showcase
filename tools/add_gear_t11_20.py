"""เพิ่มอุปกรณ์ T11–T20 เข้า shared/data/equipment_base.json (เฉพาะชิ้นที่มีรูปไอคอนครบ: หมวก/เกราะ/อาวุธ 8 แบบ · ผ้าคลุม/รองเท้ารอรูป)
    python tools/add_gear_t11_20.py && python tools/gen_equipment_stats.py        (รันซ้ำได้ผลเดิม: ลบชิ้น T11+ เดิมก่อนใส่)
ที่มา: shared/data/gear_sets_t11_20.json (python tools/gen_gear_sets_t11_20.py) · ATK/MATK อาวุธ = สูตรชีตตามเลเวลที่ใส่ได้ (เหมือน T1–T10) · ชื่อไอคอนตามไฟล์ใน client/public/sprites/items/eq/
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
base_p = ROOT / "shared/data/equipment_base.json"
base = json.loads(base_p.read_text(encoding="utf-8"))
gs = json.loads((ROOT / "shared/data/gear_sets_t11_20.json").read_text(encoding="utf-8"))
levels = json.loads((ROOT / "shared/data/levels.json").read_text(encoding="utf-8"))
ICONS = ROOT / "client/public/sprites/items/eq"
KIND = {"head_top": "helm", "armor": "armor", "garment": "garment", "shoes": "shoes", "weapon": "weapon"}


def sheet_atk(level):
    return int(levels["playerAtk"][level - 1] / (1 + 0.02 * level) * 0.02 * level + 0.5)


# ไล่ระดับต่อจาก T10 "ในเกมจริง" (T1–T10 ถูกปรับเลเวลที่ใส่ได้แล้ว: ค่า DEF ดิบรวมชุด 4 ชิ้นของ T10 = 208) · เพิ่มต่อขั้น +32 +35 +38 … (ช่วงขั้นเพิ่มตามที่ T8→T10 โตอยู่ ~+30)
T10_RAW_TOTAL, STEP0, STEPD = 208, 32, 3
def target_total(t): return T10_RAW_TOTAL + sum(STEP0 + STEPD * i for i in range(t - 10))
items = [e for e in base["items"] if not (e["grade"].startswith("T") and int(e["grade"][1:]) >= 11)]
added = skipped = 0
for t, d in gs["tiers"].items():
    for it in d["items"]:
        if not all((ICONS / f"{it['icon']}-{s}.png").exists() for s in (48, 96, 144)):
            skipped += 1; continue
        e = {"id": it["id"], "name": it["name"], "kind": "equip", "type": KIND[it["slot"]], "slot": it["slot"], "classes": it["classes"], "grade": it["grade"],
             "level": it["level"], "icon": it["icon"], "unobtainable": True, "source": "ดรอปมอน/บอส"}
        t = int(it["grade"][1:]); raw = sum(x.get("draftDef", 0) for x in gs["tiers"][str(t)]["items"] if x["slot"] != "weapon"); f = target_total(t) / raw   # ตัวคูณปรับค่าดิบให้ต่อเนื่องจาก T10
        for k in ("draftDef", "draftMdef"):
            if k in it: e[k] = max(1, round(it[k] * f))
        if "draftFlee" in it: e["draftFlee"] = it["draftFlee"]
        if "draftAtk" in it: e["draftAtk"] = it["draftAtk"]
        if "draftMatk" in it: e["draftMatk"] = sheet_atk(it["level"])   # MATK สายเวทตามสูตรเดียวกับ ATK (ตรงกับ relevelRows ของ T1–T10)
        items.append(e); added += 1
base["items"] = items
base_p.write_text(json.dumps(base, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"เพิ่ม {added} ชิ้น · ข้าม {skipped} (ไม่มีรูปครบ: ผ้าคลุม/รองเท้า) · รวม {len(items)}")
