"""ฉายาบอสดันเจี้ยน (แพ็ก art/dungeon/titles · ผู้ใช้ส่ง 2026-11-14)
    python tools/build_dungeon_titles.py
→ shared/data/dungeonTitles.json (titles.json ของแพ็ก ตรง ๆ)
→ client/public/ui/titles/<id>-s.webp (กว้าง 300 · ใต้ชื่อในแมพ แสดง ~140 px) และ <id>-l.webp (กว้าง 720 · หน้าโปรไฟล์/หน้ารวมฉายา)
"""
import json, shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/dungeon/titles"
data = json.loads((SRC / "titles.json").read_text(encoding="utf-8"))
shutil.copyfile(SRC / "titles.json", ROOT / "shared/data/dungeonTitles.json")
OUT = ROOT / "client/public/ui/titles"; OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.glob("*.webp"): f.unlink()
for t in data["titles"] + [data["master"]]:
    im = Image.open(SRC / t["plate"]).convert("RGBA")
    for tag, w in (("s", 300), ("l", 720)):
        h = round(im.height * w / im.width)
        im.resize((w, h), Image.LANCZOS).save(OUT / f"{t['id']}-{tag}.webp", quality=90, method=6)
print("ป้ายฉายา", len(list(OUT.glob("*.webp"))) // 2)
