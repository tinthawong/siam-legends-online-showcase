"""สร้าง shared/data/gear_sets_t11_20.json จาก balance/gear-sets-t11-20.src.json (ข้อมูลเตรียมไว้ของชุด T11–T20 · เกมยังไม่อ่านไฟล์นี้)
    python tools/gen_gear_sets_t11_20.py        (ห้ามแก้ JSON ผลลัพธ์ด้วยมือ)

คำนวณให้: เลเวลที่ใส่ได้ของแต่ละขั้น (กติกาเดียวกับ gen_gear_sets.py: ขั้นล่างของคู่ = กึ่งกลางช่วงเลเวลมอนปัดเป็นผลคูณ 5 · ขั้นบน = เลเวลสูงสุดของแมพปัดลงผลคูณ 5)
  · ค่า DEF/MDEF/FLEE ของ 4 ชิ้น (หมวก เกราะ ผ้าคลุม รองเท้า) ต่อเนื่องจากเส้นโค้ง T1–T10 · id ของชิ้นเป็น helm_tN / armor_tN / cloak_tN / shoes_tN และชื่อไอคอน helm-tN ... (ตรงกับของ T1–T10)
ตรวจให้ (ล้มถ้าผิด): ขั้นครบ 11–20 ครั้งเดียวเรียงตามแมพ · เลเวลที่ใส่ได้เพิ่มขึ้นทุกขั้น · สเตตัสโบนัสเป็นชนิดที่เกมรองรับ · คะแนนโบนัสรวมดีขึ้นทุกขั้นต่อจาก T10
อาวุธ 8 แบบ (ผ้าพันมือ สนับมือ ปืนพก ปืนยาว กระบี่คู่ กริชคู่ ไม้เท้า คัมภีร์ใบลาน) ต่อขั้น: ATK/MATK T10 = 480 เพิ่มขั้นละ 90
รูปไอคอน: วางที่ client/public/sprites/items/eq/<icon>-{48,96,144}.png (เช่น helm-t11-48.png)
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = json.loads((ROOT / "balance/gear-sets-t11-20.src.json").read_text(encoding="utf-8"))


def fail(msg): raise SystemExit("gear_sets_t11_20: " + msg)
def round5(x): return int(x / 5 + 0.5) * 5
def floor5(x): return int(x // 5) * 5


wear, order = {}, []
for m in src["maps"]:
    lo, hi = m["tiers"]
    if hi != lo + 1: fail(f"แมพ {m['name']}: ต้องเป็นคู่ขั้นติดกัน")
    wear[lo] = round5((m["minLv"] + m["maxLv"]) / 2)
    wear[hi] = floor5(m["maxLv"])
    order += m["tiers"]
if order != list(range(11, 21)): fail(f"ขั้นในแมพต้องครบ 11–20 เรียงลำดับ: {order}")
lv = [wear[t] for t in range(11, 21)]
if any(b <= a for a, b in zip(lv, lv[1:])): fail(f"เลเวลที่ใส่ได้ต้องเพิ่มขึ้นทุกขั้น: {lv}")
map_of = {t: m["id"] for m in src["maps"] for t in m["tiers"]}

W = src["scoreWeight"]
def score(b):
    s = sum(v * W[k] for k, v in b.items() if k not in ("atkPct", "matkPct"))
    return s + max(b.get("atkPct", 0), b.get("matkPct", 0)) * W["atkPct"]


tot = {}
for t, d in src["tiers"].items():
    for k in list(d["b2"]) + list(d["b4"]):
        if k not in src["stats"]: fail(f"T{t}: สเตตัสไม่รู้จัก {k}")
    tot[int(t)] = score(d["b2"]) + score(d["b4"])
if sorted(tot) != list(range(11, 21)): fail("ต้องมีโบนัสครบ T11–T20")
chain = [src["baseTierScoreT10"]] + [tot[t] for t in range(11, 21)]
if any(b <= a for a, b in zip(chain, chain[1:])): fail(f"คะแนนโบนัสรวมต่อจาก T10 ต้องดีขึ้นทุกขั้น: {[round(c, 1) for c in chain]}")


def series(c, n):
    """ค่าของขั้น T11..T(10+n): ส่วนต่างเริ่ม diff10+step แล้วเพิ่มทีละ step"""
    out, v, d = [], c["t10"], c["diff10"]
    for _ in range(n):
        d += c["step"]; v += d; out.append(v)
    return out


cv = src["curve"]
arm = series(cv["armorDef"], 10); clk = series(cv["cloakDef"], 10); sho = series(cv["shoesDef"], 10)
flee = [cv["shoesFlee"]["t10"] + cv["shoesFlee"]["step"] * (i + 1) for i in range(10)]
sl = src["slots"]
tiers_out = {}
for i, t in enumerate(range(11, 21)):
    d = src["tiers"][str(t)]
    pieces = {
        "head_top": {"def": arm[i] // 2, "mdef": arm[i] // 4},
        "armor": {"def": arm[i], "mdef": arm[i] // 2},
        "garment": {"def": clk[i], "mdef": clk[i]},
        "shoes": {"def": sho[i], "flee": flee[i]},
    }
    items = []
    for slot, st in pieces.items():
        s = sl[slot]
        items.append({"id": f"{s['id']}_t{t}", "name": f"{s['prefix']}{d['short']}", "slot": slot, "grade": f"T{t}", "level": wear[t], "classes": "all",
                      "icon": f"{s['icon']}-t{t}", "unobtainable": True, **{f"draft{k.capitalize()}": v for k, v in st.items()}})
    W_ = src["weapons"]
    for fam in W_["families"]:
        v = W_["atk"]["t10"] + W_["atk"]["step"] * (t - 10)
        items.append({"id": f"{fam['id']}_t{t}", "name": f"{fam['name']} ({d['short']})", "slot": "weapon", "grade": f"T{t}", "level": wear[t], "classes": fam["classes"],
                      "icon": f"{fam['icon']}-t{t}", "unobtainable": True, "draftAtk" if fam["stat"] == "atk" else "draftMatk": v})
    tiers_out[str(t)] = {"name": d["name"], "id": d["id"], "short": d["short"], "map": map_of[t], "wearLevel": wear[t], "b2": d["b2"], "b4": d["b4"], "score": round(tot[t], 2), "items": items}

out = {
    "_note": "สร้างด้วย python tools/gen_gear_sets_t11_20.py จาก balance/gear-sets-t11-20.src.json ห้ามแก้ด้วยมือ · ข้อมูลเตรียมไว้ เกมยังไม่อ่าน (ไม่ดรอป ไม่ขาย)",
    "maps": src["maps"], "stats": src["stats"], "iconTiersReady": src["weapons"]["iconTiersReady"], "tiers": tiers_out,
}
(ROOT / "shared/data/gear_sets_t11_20.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("เลเวลที่ใส่ได้ T11..T20:", lv)
print("คะแนนโบนัสรวม T10..T20:", [round(c, 1) for c in chain])
for t in (11, 20):
    print(f"T{t}", [(i["id"], i["name"], {k: v for k, v in i.items() if k.startswith("draft")}) for i in tiers_out[str(t)]["items"]])
