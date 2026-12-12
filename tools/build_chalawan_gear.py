"""ชุดเกล็ดเพชรชาละวัน 3 ชิ้น × 5 สี (แพ็ก art/dungeon/chalawan/pack/chalawan_boss.json drop + art/dungeon/ui_pack_v3/dungeon_data.json)
    python tools/build_chalawan_gear.py → shared/data/chalawanGear.json (ห้ามแก้มือ)
หมวก: ค่าตามแพ็กตรง ๆ · เสื้อ/รองเท้า: แพ็กบอก "ยังเป็นร่าง รอเทียบกับของ T10" → ร่างจากหมวกด้วยสัดส่วนตารางอุปกรณ์เดิม
  (armor_tN ÷ helm_tN = 2.0 ทุกขั้น → เสื้อ DEF/MDEF = หมวก × 2 · shoes_tN ÷ helm_tN ≈ 0.65 → รองเท้า DEF = หมวก × 0.65 + FLEE แทน MDEF)
  ความสามารถ: หมวก 3 อย่างตามแพ็ก · เสื้อ = ต้านธาตุน้ำ · รองเท้า = ตีธาตุน้ำแรงขึ้น (ร่าง · กันซ้อน 3 ชิ้นแรงเกิน)
อัตราดรอปต่อชิ้นต่อรอบ 2/1.5/1/0.75% (ค่าตั้งต้นในแพ็ก UI "ถามผมก่อนใช้จริง") · ปกติ ดวงดี 15% เป็นม่วง · เกล็ดเพชรต่อรอบตามแพ็ก
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
pack = json.loads((ROOT / "art/dungeon/chalawan/pack/chalawan_boss.json").read_text(encoding="utf-8"))["drop"]
ui = json.loads((ROOT / "art/dungeon/ui_pack_v3/dungeon_data.json").read_text(encoding="utf-8"))
TIER = {"ง่าย": "easy", "ปกติ": "normal", "ยาก": "hard", "นรก": "hell"}
FLEE = {"green": 14, "blue": 21, "purple": 24, "orange": 28, "red": 34}
pieces = {"helm": [], "armor": [], "boots": []}
for t in pack["tiers"]:
    q = t["quality"]
    base = {"q": q, "lv": t["reqLv"], "hpPct": t["MAXHP%"], "rows": t["randomOptions"]}
    pieces["helm"].append({**base, "def": t["DEF"], "mdef": t["MDEF"], "abil": [["ลดดาเมจจากบอส", t["bossDmgReduce%"]], ["ต้านธาตุน้ำ", t["waterRes%"]], ["ตีมอนธาตุน้ำ", t["waterDmg%"]]], **({"lowHp": 10} if q == "red" else {})})
    pieces["armor"].append({**base, "def": [t["DEF"][0] * 2, t["DEF"][1] * 2], "mdef": t["MDEF"] * 2, "abil": [["ต้านธาตุน้ำ", t["waterRes%"]]]})
    pieces["boots"].append({**base, "def": [round(t["DEF"][0] * 0.65), round(t["DEF"][1] * 0.65)], "flee": FLEE[q], "abil": [["ตีมอนธาตุน้ำ", t["waterDmg%"]]]})
dg = next(d for d in ui["dungeons"] if "ชาละวัน" in d["name"])
rate, scale, money = {}, {}, {}
for i, k in enumerate(["easy", "normal", "hard", "hell"]):
    rw = dg["levels"][i]["rewards"]
    rate[k] = float(next(r for r in rw if r["item"].startswith("มงกุฎ"))["chance"].rstrip("%"))
    a, b = next(r for r in rw if r["item"] == "เกล็ดเพชรชาละวัน")["amount"].split("-")
    scale[k] = [int(a), int(b)]
    money[k] = int(next(r for r in rw if r["item"] == "เบี้ย")["amount"].replace(",", ""))
out = {"_note": "สร้างด้วย tools/build_chalawan_gear.py (ห้ามแก้มือ) · เสื้อ/รองเท้า = ร่าง รอผู้ใช้เทียบ T10",
       "names": {"helm": "มงกุฎเกล็ดเพชรชาละวัน", "armor": "เกราะเกล็ดเพชรชาละวัน", "boots": "รองเท้าเกล็ดเพชรชาละวัน"},
       "pieces": pieces, "tierQ": {"easy": "green", "normal": "blue", "hard": "orange", "hell": "red"}, "luckyPurplePct": 15,
       "rate": rate, "scale": scale, "money": money, "exchangeScales": 1500,
       "set": {"2": {"hpPct": 8, "res": 10}, "3": {"bossReduce": 5, "vsWater": 8, "atkPct": 15}}}
(ROOT / "shared/data/chalawanGear.json").write_bytes((json.dumps(out, ensure_ascii=False, indent=1) + "\n").encode("utf-8"))
print("ชุดเกล็ดเพชร", {k: len(v) for k, v in pieces.items()}, "อัตรา", rate, "เกล็ด", scale, "เบี้ย", money)
