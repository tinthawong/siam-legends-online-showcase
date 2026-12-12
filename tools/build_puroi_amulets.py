"""พระเครื่องตำหนักปู่ร้อยพระ 8 ชนิด (แพ็ก art/dungeon/puroi/pack · puroi_boss.json drop · แบบใหม่แพ็ก 3 2026-11-14)
    python tools/build_puroi_amulets.py
→ shared/data/puroiAmulets.json + ไอคอน client/public/sprites/items/eq/puroi-amulet-<สี>-48/96/144.png
ต่อระดับ: ค่าหลักสุ่มช่วง · สเตตัสพื้นฐาน 1 ค่าสุ่มช่วง · ออปชั่นประจำพระ 1 แถว (สุ่ม 1 ถึง max %) · ออปชั่นสุ่ม N แถว (STR..LUK ≤ /stat · ATK/MATK % ≤ /percent) · ความสามารถ 2 อย่าง ค่าตายตัว
ค่าในแพ็กใช้ตรง ๆ (ห้ามแก้มือ) · ไอคอนย่อจากภาพ 468 px ของแพ็ก (ภาพวาด ไม่ใช่ pixel art)
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/dungeon/puroi/pack"
pack = json.loads((SRC / "puroi_boss.json").read_text(encoding="utf-8"))["drop"]
TIER = {"ง่าย": "easy", "ปกติ": "normal", "ยาก": "hard", "นรก": "hell"}
out = {"_note": "สร้างด้วย tools/build_puroi_amulets.py จากแพ็ก (ห้ามแก้มือ)", "amulets": [], "rate": {}, "pityRuns": 40}
for a in pack["amulets"]:
    col = a["id"].replace("amulet_", "")
    stats = {}
    for k, v in a["statsByDifficulty"].items():
        stats[TIER[k]] = {
            "main": [v["main"]["stat"], v["main"]["min"], v["main"]["max"]],
            "base": [v["baseStat"]["stat"], v["baseStat"]["min"], v["baseStat"]["max"]],
            "sig": [v["signatureOption"]["stat"], v["signatureOption"]["min"], v["signatureOption"]["max"]],
            "rows": v["randomOptionRows"], "rowMax": [v["randomOptionMax"]["stat"], v["randomOptionMax"]["percent"]],
            "abil": [[x["effect"], x["value"]] for x in v["amuletAbility"]],
        }
    out["amulets"].append({"color": col, "name": a["name"], "stats": stats})
    im = Image.open(SRC / "items" / f"amulet_{col}.png").convert("RGBA")
    od = ROOT / "client/public/sprites/items/eq"
    for s in (48, 96, 144):
        im.resize((s, s), Image.LANCZOS).save(od / f"puroi-amulet-{col}-{s}.png", optimize=True)
for k, v in pack["dropRatePerClear"].items():
    out["rate"][TIER[k]] = {"total": v["amuletTotal%"], "per": v["perType%"]}
assert "40" in pack["dropRuleNote"], "pity ในแพ็กเปลี่ยน ตรวจ pityRuns"
(ROOT / "shared/data/puroiAmulets.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(out["amulets"]), "ชนิด", out["rate"])
