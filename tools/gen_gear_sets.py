"""สร้าง shared/data/gear_sets.json จาก balance/gear-sets.src.json (ระบบเซ็ตอุปกรณ์ T1–T10 · สเปก docs/gear-sets.md)
    python tools/gen_gear_sets.py        (ห้ามแก้ JSON ผลลัพธ์ด้วยมือ · เทสต์ tools/test_gear_sets.ts ตรวจให้ตรง)

คำนวณให้: เลเวลที่ใส่ได้ของแต่ละขั้น = แมตช์เลเวลมอนของแมพที่ดรอปขั้นนั้น
  ขั้นล่างของคู่ = กึ่งกลางช่วงเลเวลมอน ปัดเป็นผลคูณ 5 (ปัดครึ่งขึ้น) · ขั้นบนของคู่ = เลเวลสูงสุดของแมพ ปัดลงเป็นผลคูณ 5
ตรวจให้ (ล้มถ้าผิด): ขั้นครบ 1–10 ครั้งเดียวเรียงตามแมพ · เลเวลที่ใส่ได้เพิ่มขึ้นทุกขั้น · คะแนนโบนัสเซ็ตของ T2→T10 เพิ่มขึ้นทุกขั้น (T1 ไม่นับ) ·
  น้ำหนักคุณภาพรวม 100 ทั้ง f=0/f=1 · ตัวคูณ/จำนวนบรรทัดพิเศษเพิ่มตามคุณภาพ
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = json.loads((ROOT / "balance/gear-sets.src.json").read_text(encoding="utf-8"))


def fail(msg):
    raise SystemExit("gear_sets: " + msg)


def round5(x): return int(x / 5 + 0.5) * 5
def floor5(x): return int(x // 5) * 5


wear = {}
order = []
for m in src["maps"]:
    lo, hi = m["tiers"]
    if hi != lo + 1: fail(f"แมพ {m['name']}: ต้องเป็นคู่ขั้นติดกัน")
    wear[lo] = round5((m["minLv"] + m["maxLv"]) / 2)
    wear[hi] = floor5(m["maxLv"])
    order += m["tiers"]
if order != list(range(1, 11)): fail(f"ขั้นในแมพต้องครบ 1–10 เรียงลำดับ: {order}")
lv = [wear[t] for t in range(1, 11)]
if any(b <= a for a, b in zip(lv, lv[1:])): fail(f"เลเวลที่ใส่ได้ต้องเพิ่มขึ้นทุกขั้น: {lv}")

W = src["scoreWeight"]
def score(b):
    """คะแนนเทียบความแรง (ATK% กับ MATK% คิดแค่ตัวที่สูงกว่า เพราะแต่ละอาชีพใช้อย่างเดียว)"""
    s = sum(v * W[k] for k, v in b.items() if k not in ("atkPct", "matkPct"))
    return s + max(b.get("atkPct", 0), b.get("matkPct", 0)) * W["atkPct"]
for t, d in src["tiers"].items():
    for k in list(d["b2"]) + list(d["b4"]):
        if k not in src["stats"]: fail(f"T{t}: สเตตัสไม่รู้จัก {k}")
tot = {int(t): score(d["b2"]) + score(d["b4"]) for t, d in src["tiers"].items()}
if sorted(tot) != list(range(1, 11)): fail("ต้องมีโบนัสครบ T1–T10")
chain = [tot[t] for t in range(2, 11)]
if any(b <= a for a, b in zip(chain, chain[1:])): fail(f"โบนัสรวมของ T2→T10 ต้องดีขึ้นทุกขั้น: {chain}")

q = src["quality"]
for key in ("weightAtF0", "weightAtF1"):
    if abs(sum(q[key]) - 100) > 1e-9: fail(f"{key} ต้องรวม 100")
if any(b[0] < a[0] or b[1] < a[1] for a, b in zip(q["mult"], q["mult"][1:])): fail("ตัวคูณต้องไม่ลดลงตามคุณภาพ")
if any(b[0] < a[0] or b[1] < a[1] for a, b in zip(q["extraLines"][1:], q["extraLines"][2:])): fail("จำนวนบรรทัดพิเศษต้องไม่ลดลงตามคุณภาพ")   # ยกเว้นธรรมดา (ขาว 3 บรรทัด · ผู้ใช้สั่ง 2026-10-19)
ks = q["extraKinds"]
if len({k["k"] for k in ks}) != len(ks) or any(k["weight"] <= 0 or k["base"] <= 0 for k in ks): fail("extraKinds: ชนิดซ้ำหรือค่าไม่เป็นบวก")
if len(q["lineScale"]) != 4 or any(b < a for a, b in zip(q["lineScale"], q["lineScale"][1:])): fail("lineScale ต้อง 4 ค่าและไม่ลดลง")
grp = src["drop"]["groups"]
if sorted(grp) != ["armor", "weapon"] or any(v["chanceScale"] <= 0 or not v["slots"] for v in grp.values()) or set(grp["armor"]["slots"]) & set(grp["weapon"]["slots"]): fail("drop.groups: ต้องมี armor/weapon แยกกัน ไม่ซ้ำช่อง และ chanceScale > 0")
if src["drop"]["bossScale"] <= 0: fail("drop.bossScale ต้องมากกว่า 0")
if len(src["drop"]["base"]) != 10 or len(src["drop"]["boss"]) != 10: fail("ตารางดรอปต้องมี 10 ขั้น")

# ---- เครื่องประดับเกรดสูง (เซ็ตแรก) ปรับลงมาอยู่ T1–T2 / T3–T4 ----
acc = src["accessories"]
map_tiers = {m["id"]: m["tiers"] for m in src["maps"] if m["id"]}
BONUS = {"int", "dex", "luk", "str", "agi", "vit"}
hi_out = []
for h in acc["hi"]:
    if h["map"] not in map_tiers or h["tier"] not in map_tiers[h["map"]]: fail(f"{h['id']}: แมพ/ขั้นไม่สอดคล้อง")
    if h["points"] <= 0: fail(f"{h['id']}: points ต้องมากกว่า 0")
    if abs(sum(acc["lines"][h["id"]].values()) - 1) > 1e-9: fail(f"{h['id']}: สัดส่วนแนวต้องรวม 1")
    stats, bonus = {}, {}
    for st, share in acc["lines"][h["id"]].items():
        v = max(1, int(round(h["points"] * share * acc["unit"][st])))
        (bonus if st in BONUS else stats)[st] = v
    row = {"id": h["id"], "map": h["map"], "tier": h["tier"], "level": wear[h["tier"]], **stats}
    if bonus: row["bonus"] = bonus
    hi_out.append(row)
if len({h["id"] for h in hi_out}) != 4: fail("เครื่องประดับเกรดสูงต้อง 4 ชิ้นไม่ซ้ำ")
for m_id in {h["map"] for h in hi_out}:
    if sum(1 for h in hi_out if h["map"] == m_id) != 2: fail(f"{m_id}: ต้องมีเครื่องประดับเกรดสูง 2 ชิ้นต่อแมพ")
if not (0 < src["drop"]["accHi"]["base"] and 0 < src["drop"]["accHi"]["boss"]): fail("drop.accHi ต้องมากกว่า 0")

out = {
    "_note": "สร้างด้วย python tools/gen_gear_sets.py จาก balance/gear-sets.src.json ห้ามแก้ด้วยมือ",
    "wearLevel": {str(t): wear[t] for t in range(1, 11)},
    "maps": src["maps"],
    "tiers": {t: {**d, "score": round(tot[int(t)], 2)} for t, d in src["tiers"].items()},
    "stats": src["stats"], "drop": src["drop"], "quality": q, "accessories": {"hi": hi_out},
}
(ROOT / "shared/data/gear_sets.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("เลเวลที่ใส่ได้ T1..T10:", lv)
print("คะแนนโบนัสรวม T1..T10:", [round(tot[t], 1) for t in range(1, 11)])
