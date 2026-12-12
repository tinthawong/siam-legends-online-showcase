"""ภาพตัวละครหญิงหน้าเลือกตัวละคร: ท่ายืนทิศใต้เฟรมแรกของแผ่นอาชีพหญิง → ตัดชิดขอบ → ขยาย x6 (NEAREST) เหมือนภาพชาย
ผลลัพธ์ client/public/ui/charselect/<อาชีพ>_f.png   รัน: python tools/build_female_portraits.py"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CLS = ROOT / "client" / "public" / "sprites" / "class"
OUT = ROOT / "client" / "public" / "ui" / "charselect"
data = json.loads((CLS / "class_anims.json").read_text(encoding="utf-8"))["classes"]
for cid, art in {"muay": "muay_f", "gun": "gun_f", "mage": "hermit_f", "twinblade": "dual_f"}.items():
    c = data[cid + "_f"]; cell = c["cell"]
    row = c["anims"]["idle"]["south"]["row"]
    sheet = Image.open(CLS / art / "sheet.png").convert("RGBA")
    fr = sheet.crop((0, row * cell, cell, (row + 1) * cell))
    fr = fr.crop(fr.getbbox())
    fr.resize((fr.width * 6, fr.height * 6), Image.NEAREST).save(OUT / f"{cid}_f.png")
    print(cid, fr.size)
