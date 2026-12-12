"""ตัดสไปรต์ชีตบอสเจ้าพยัคฆ์ยันต์ทอง (art/dungeon/tiger/pack/assets/tiger_sheet.png · 9×10 ช่อง 168×168) เป็นเฟรมแบบมอนในเกม
    python tools/slice_tiger_boss.py → client/public/sprites/monsters/tiger_boss/<ท่า>_<n>.png + sheet.json
แถว (จาก README ของแพ็ก): 1 เดิน · 2 ตีซ้าย · 3 ตีขวา/ทุบ · 4 ยืน · 5 โดนตี · 6 ตาย · 7 ตั้งท่าไม้ตาย · 8 ฟาดหาง · 9 คำราม
เอฟเฟกต์รอยเล็บ/วงยันต์คัดลอกไป client/public/sprites/fx/tiger/
"""
import json, shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/dungeon/tiger/pack/assets"
OUT = ROOT / "client/public/sprites/monsters/tiger_boss"
CELL, COLS = 168, 9
ANIMS = {   # ท่า: (แถว, ms ต่อเฟรม, วนซ้ำ) · ความเร็วตาม fps ใน TigerSkills.js
    "walk": (1, 100, True), "attack": (2, 77, False), "slam": (3, 91, False), "idle": (4, 167, True), "hit": (5, 83, False),
    "death": (6, 125, False), "skill": (7, 125, False), "tail": (8, 83, False), "roar": (9, 91, False),
}
sheet = Image.open(SRC / "tiger_sheet.png").convert("RGBA")
OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.glob("*.png"): f.unlink()
meta = {"frameWidth": CELL, "frameHeight": CELL, "anchor": {"x": 84, "y": 143, "note": "เท้าบอส (ตาม TigerSkills.js)"}, "animations": {}}
for name, (row, ms, loop) in ANIMS.items():
    frames = []
    for c in range(COLS):
        cell = sheet.crop((c * CELL, row * CELL, (c + 1) * CELL, (row + 1) * CELL))
        if not cell.getbbox(): continue
        fn = f"{name}_{len(frames)}.png"; cell.save(OUT / fn, optimize=True); frames.append(fn)
    meta["animations"][name] = {"frames": frames, "frameMs": ms, "loop": loop, **({"hitFrame": 4} if name == "attack" else {})}
(OUT / "sheet.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
fx = ROOT / "client/public/sprites/fx/tiger"; fx.mkdir(parents=True, exist_ok=True)
for n in ("vfx_claw_strip.png", "vfx_sigil_strip.png"): shutil.copy(SRC / n, fx / n)
print({k: len(v["frames"]) for k, v in meta["animations"].items()})
