"""นำเข้าตารางไอเทมอุปกรณ์ "ฐาน" จาก CSV ชุดส่งต่อ v2 → shared/data/equipment_base.json (ข้อมูลชนิดไอเทม ไม่ใช่ชิ้นจริง)
    python tools/import_equipment_base.py [โฟลเดอร์ที่มี csv 3 ไฟล์ + icons/]   (ค่าเริ่มต้น art/_incoming/equipment/handoff_v2)

- ใช้ 3 ไฟล์: equipment_items_proposal.csv (T1-T3) · equipment_items_cloak_shoes.csv (ผ้าคลุม/รองเท้า) · equipment_items_t4_t10.csv (T4-T10)
  แถวผ้าคลุม/รองเท้า T4-T10 ในไฟล์ cloak_shoes ถูกแทนด้วยแถวใน t4_t10 (README ของชุดส่งต่อ)
- ของเดิมในเกม 3 ชิ้น (helm_t1=straw_hat, helm_t2=iron_helmet, sacred_cord=sai_sin) ไม่ลงทะเบียนซ้ำ: ไม่ใส่ในไฟล์นี้ แต่ใส่ใน "legacy" ว่า icon_id ใหม่คืออะไร
- ค่า ATK/DEF/MDEF ในตารางเป็นค่าสมมติ → เก็บเป็นฟิลด์ร่าง (draftAtk draftMatk draftDef draftMdef draftMaxHp draftMaxSp draftFlee) ห้ามนับเข้า gearOf
- ราคาเป็นร่าง (draftPrice) ไม่ใส่ price · ทุกชิ้นติดธง unobtainable (ไม่ดรอป ไม่ขาย)
- ช่องสวม: body→armor · head→head_top · accessory คงไว้ (acc1/acc2) · สายอาชีพ: all/muay/gun/twinblade/mage (เก็บไว้ ยังไม่บังคับใช้)
- ไอคอน: icons/sharp48|96|144 → client/public/sprites/items/eq/<icon_id>-{48,96,144}.png (ไม่ทับของเดิม ถ้ามีไฟล์แล้วข้าม)
"""
import csv, json, re, shutil, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import add_weapon_t9   # อาวุธ T9 (ไม่มีใน CSV ชุดส่งต่อ v2) ต่อท้ายเสมอ

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "art/_incoming/equipment/handoff_v2"
OUT = ROOT / "shared/data/equipment_base.json"
ICON_OUT = ROOT / "client/public/sprites/items/eq"

LEGACY = {"straw_hat": "straw_hat", "iron_helmet": "iron_helmet", "sai_sin": "sai_sin", "helm_t1": "straw_hat", "helm_t2": "iron_helmet", "sacred_cord": "sai_sin"}   # CSV v2 ใช้ id เดิมของเกมอยู่แล้ว (รองรับชื่อ helm_t1 ฯลฯ ด้วย)
SLOT = {"body": "armor", "head": "head_top", "accessory": "accessory", "acc1 หรือ acc2": "accessory"}
GAME_SLOTS = {"head_top", "head_mid", "head_low", "armor", "weapon", "shield", "garment", "shoes", "accessory"}
CLASS = {"ทุกสาย": "all", "muay": "muay", "gun": "gun", "twinblade": "twinblade", "mage": "mage"}
KIND = {"เกราะ": "armor", "หมวก": "helm", "อาวุธ": "weapon", "เครื่องประดับ": "accessory", "ผ้าคลุม": "garment", "รองเท้า": "shoes"}


def rows(name):
    with open(SRC / name, encoding="utf-8-sig", newline="") as f:
        r = csv.reader(f)
        head = next(r)
        return [dict(zip(head, x)) for x in r if any(x)]


def pick(d, prefix):
    for k, v in d.items():
        if k.startswith(prefix):
            return v.strip()
    return ""


def draft(text):
    """'DEF/MDEF 4/2' · 'ATK 10' · 'MATK 10' · 'MAX HP +20' · 'DEF 2 FLEE +1' → ฟิลด์ร่าง (ไม่แปลงเป็นค่าจริง)"""
    t = text.strip(); out = {}
    m = re.search(r"DEF/MDEF\s+(\d+)/(\d+)", t)
    if m:
        out["draftDef"], out["draftMdef"] = int(m[1]), int(m[2]); t = t.replace(m[0], " ")
    for key, f in (("MATK", "draftMatk"), ("ATK", "draftAtk"), ("MAX HP", "draftMaxHp"), ("MAX SP", "draftMaxSp"), ("FLEE", "draftFlee"), ("MDEF", "draftMdef"), ("DEF", "draftDef")):
        m = re.search(rf"(?<![A-Z]){key}\s*\+?(\d+)", t)
        if m:
            out[f] = int(m[1]); t = t.replace(m[0], " ")
    return out


def conv(d, src):
    iid = pick(d, "item_id")
    slot_raw = pick(d, "ช่องสวม")
    slot = SLOT.get(slot_raw, slot_raw)
    assert slot in GAME_SLOTS, (iid, slot_raw)
    cls = CLASS[pick(d, "สายอาชีพ")]
    price = pick(d, "ราคาร้าน")
    stat_txt = pick(d, "ค่าสถานะฐาน")
    e = {
        "id": iid, "name": pick(d, "ชื่อไทย"), "kind": "equip", "type": KIND[pick(d, "ชนิด")],
        "slot": slot, "classes": cls, "grade": pick(d, "เกรด"), "level": int(pick(d, "เลเวลที่ใส่ได้")),
        "icon": pick(d, "icon_id"), "unobtainable": True, "statsNote": stat_txt, "source": pick(d, "แหล่งที่ได้"),
    }
    if price: e["draftPrice"] = int(price)
    e.update(draft(stat_txt))
    return e


items, legacy, seen = {}, {}, set()
t410 = rows("equipment_items_t4_t10.csv")
t410_ids = {pick(d, "item_id") for d in t410}
for fname, rs in (("equipment_items_proposal.csv", rows("equipment_items_proposal.csv")), ("equipment_items_cloak_shoes.csv", rows("equipment_items_cloak_shoes.csv")), ("equipment_items_t4_t10.csv", t410)):
    for d in rs:
        iid = pick(d, "item_id")
        if fname == "equipment_items_cloak_shoes.csv" and iid in t410_ids:
            continue   # ชื่อ T4-T10 ใช้ตาม t4_t10
        if iid in LEGACY:
            legacy[LEGACY[iid]] = {"table_id": iid, "newIcon": pick(d, "icon_id"), "tableLevel": int(pick(d, "เลเวลที่ใส่ได้"))}   # ทั้ง 3 ชิ้นใช้ไอคอนใหม่ (helm-t1, helm-t2, sacred-cord · เลิก keepOldIcon) · เลเวล/ค่าเดิมในเกมไม่เปลี่ยนตอนสวิตช์ EQUIP_WEARABLE_ENABLED ปิด
            continue
        assert iid not in items, f"id ซ้ำ {iid}"
        items[iid] = conv(d, fname)

# ไอคอน
icons = {e["icon"] for e in items.values()} | {v["newIcon"] for v in legacy.values()}
missing = sorted(i for i in icons if not (SRC / "icons/sharp96" / f"{i}.png").exists())
assert not missing, f"ไม่มีไฟล์ไอคอน: {missing}"
ICON_OUT.mkdir(parents=True, exist_ok=True)
copied = 0
for i in sorted(icons):
    for px in (48, 96, 144):
        dst = ICON_OUT / f"{i}-{px}.png"
        if dst.exists(): continue
        shutil.copyfile(SRC / f"icons/sharp{px}" / f"{i}.png", dst); copied += 1
# เงาช่องว่าง slot-* (ไม่ใช่ไอเทม)
slots = sorted(p.stem for p in (SRC / "icons/sharp96").glob("slot-*.png"))
for i in slots:
    for px in (48, 96, 144):
        dst = ICON_OUT / f"{i}-{px}.png"
        if not dst.exists(): shutil.copyfile(SRC / f"icons/sharp{px}" / f"{i}.png", dst); copied += 1

OUT.write_text(json.dumps({"note": "ข้อมูลชนิดไอเทมอุปกรณ์ฐาน (ร่าง) สร้างด้วย tools/import_equipment_base.py จาก CSV ห้ามนับเข้า gearOf: ค่า draft* เป็นค่าสมมติ", "items": add_weapon_t9.apply(list(items.values())), "legacy": legacy, "emptySlotIcons": slots}, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"ไอเทมใหม่ {len(items)} ชิ้น · ของเดิมที่ข้าม {len(legacy)} · เงาช่อง {len(slots)} · คัดลอกไอคอน {copied} ไฟล์")
