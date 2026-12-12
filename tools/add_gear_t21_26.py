"""เพิ่มอุปกรณ์ T21–T26 เข้า shared/data/equipment_base.json: หมวก/เกราะ/ผ้าคลุม/รองเท้า + เครื่องประดับ 4 แบบ + อาวุธ 8 แบบ ขั้นละ 16 ชิ้น (รวม 96)
    python tools/add_gear_t11_20.py && python tools/add_accessories_t11_20.py && python tools/add_gear_t21_26.py && python tools/gen_equipment_stats.py
    (add_gear_t11_20.py ลบชิ้น grade T11+ ทั้งหมดก่อนใส่ใหม่ จึงต้องรันสคริปต์นี้หลังสองตัวนั้นเสมอ · รันซ้ำได้ผลเดิม)
ที่มา: balance/gear-sets-t21-26.json (ชื่อชุด/เลเวล/โบนัส) · balance/weapon-names-t21-26.json (ชื่ออาวุธ) · เส้นโค้ง DEF ต่อจาก T20 ด้วยสูตรเดียวกับ gen_gear_sets_t11_20.py (balance/gear-sets-t11-20.src.json curve)
ไอคอน: client/public/sprites/items/eq/<icon>-tNN-{48,96,144}.png (ครบแล้ว)
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
base_p = ROOT / "shared/data/equipment_base.json"
base = json.loads(base_p.read_text(encoding="utf-8"))
sets = json.loads((ROOT / "balance/gear-sets-t21-26.json").read_text(encoding="utf-8"))
names = json.loads((ROOT / "balance/weapon-names-t21-26.json").read_text(encoding="utf-8"))
src = json.loads((ROOT / "balance/gear-sets-t11-20.src.json").read_text(encoding="utf-8"))
levels = json.loads((ROOT / "shared/data/levels.json").read_text(encoding="utf-8"))
ICONS = ROOT / "client/public/sprites/items/eq"
T10_RAW_TOTAL, STEP0, STEPD = 208, 32, 3   # เหมือน add_gear_t11_20.py


def sheet_atk(level):
    return int(levels["playerAtk"][level - 1] / (1 + 0.02 * level) * 0.02 * level + 0.5)


def target_total(t): return T10_RAW_TOTAL + sum(STEP0 + STEPD * i for i in range(t - 10))


def series(c, n):
    out, v, d = [], c["t10"], c["diff10"]
    for _ in range(n):
        d += c["step"]; v += d; out.append(v)
    return out


cv = src["curve"]
arm, clk, sho = series(cv["armorDef"], 16), series(cv["cloakDef"], 16), series(cv["shoesDef"], 16)
flee = [cv["shoesFlee"]["t10"] + cv["shoesFlee"]["step"] * (i + 1) for i in range(16)]
slots = src["slots"]
fams = src["weapons"]["families"]
assert [f["id"] for f in fams] == names["families"], "ลำดับอาวุธไม่ตรงกับไฟล์ชื่อ"
KINDS = [("ring", "แหวน"), ("amulet", "จี้"), ("bracelet", "กำไล"), ("beads", "ประคำ")]


def has_icons(icon):
    return all((ICONS / f"{icon}-{s}.png").exists() for s in (48, 96, 144))


items = [e for e in base["items"] if not (e["grade"].startswith("T") and int(e["grade"][1:]) >= 21)]
n0 = len(items)
for ts, d in sets["tiers"].items():
    t = int(ts); i = t - 11; lv = d["wearLevel"]
    pieces = {"head_top": (arm[i] // 2, arm[i] // 4, None), "armor": (arm[i], arm[i] // 2, None), "garment": (clk[i], clk[i], None), "shoes": (sho[i], None, flee[i])}
    raw = sum(p[0] for p in pieces.values()); f = target_total(t) / raw
    for slot, (df, mdf, fl) in pieces.items():
        s = slots[slot]; icon = f"{s['icon']}-t{t}"
        assert has_icons(icon), icon
        e = {"id": f"{s['id']}_t{t}", "name": f"{s['prefix']}{d['short']}", "kind": "equip", "type": {"head_top": "helm", "armor": "armor", "garment": "garment", "shoes": "shoes"}[slot],
             "slot": slot, "classes": "all", "grade": f"T{t}", "level": lv, "icon": icon, "unobtainable": True, "source": "ดรอปมอน/บอส", "draftDef": max(1, round(df * f))}
        if mdf is not None: e["draftMdef"] = max(1, round(mdf * f))
        if fl is not None: e["draftFlee"] = fl
        items.append(e)
    for kind, label in KINDS:
        icon = f"{kind}-t{t}"; assert has_icons(icon), icon
        items.append({"id": f"{kind}_t{t}", "name": f"{label}{d['short']}", "kind": "equip", "type": "accessory", "slot": "accessory", "classes": "all", "grade": f"T{t}", "level": lv,
                      "icon": icon, "unobtainable": True, "source": "ดรอปมอน/บอส"})
    for k, fam in enumerate(fams):
        icon = f"{fam['icon']}-t{t}"; assert has_icons(icon), icon
        e = {"id": f"{fam['id']}_t{t}", "name": names["tiers"][ts]["names"][k], "kind": "equip", "type": "weapon", "slot": "weapon", "classes": fam["classes"], "grade": f"T{t}", "level": lv,
             "icon": icon, "unobtainable": True, "source": "ดรอปมอน/บอส"}
        e["draftAtk" if fam["stat"] == "atk" else "draftMatk"] = sheet_atk(lv)
        items.append(e)
base["items"] = items
base_p.write_text(json.dumps(base, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"เพิ่ม {len(items) - n0} ชิ้น (T21–T26) · รวม {len(items)}")
