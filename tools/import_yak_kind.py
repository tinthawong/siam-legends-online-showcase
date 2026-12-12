"""NPC นางยักษ์ใจดี (Friendly_giant_Thai_yaks · ผู้ใช้ส่ง 2026-11-17) นครสุวรรณ ลานซ้ายบน
    python tools/import_yak_kind.py
ต้นฉบับ art/npcs/yak-kind/sheet.png (ช่อง 172 · แถว 1 = idle 9 เฟรมทิศใต้ · ตัว 128) → client/public/sprites/npcs/yak-kind/idle_*.png + sheet.json
ขนาดจริง ไม่ย่อ (ผู้ใช้สั่ง 2026-11-14: ย่อแล้วภาพแตก ให้ตัวใหญ่กว่านี้มาก · สูง ~117 px) · ครอบทุกเฟรมด้วยกรอบเดียวกัน · จุดยึด = กึ่งกลางเท้า
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "art/npcs/yak-kind", ROOT / "client/public/sprites/npcs/yak-kind"
CELL, ROW, N, MS = 172, 1, 9, 200
im = Image.open(SRC / "sheet.png").convert("RGBA")
frames = [im.crop((i * CELL, ROW * CELL, (i + 1) * CELL, (ROW + 1) * CELL)) for i in range(N)]
alpha = np.max([np.array(f)[..., 3] for f in frames], axis=0)
ys, xs = np.where(alpha > 8)
x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.glob("idle_*.png"): f.unlink()
w, h = x1 - x0, y1 - y0
for i, f in enumerate(frames): f.crop((x0, y0, x1, y1)).save(OUT / f"idle_{i}.png", optimize=True)
sheet = {"frameWidth": w, "frameHeight": h, "anchor": {"x": w // 2, "y": h - 1, "note": "จุดกึ่งกลางเท้า วางตรงตำแหน่ง NPC ในเกม"},
         "animations": {"idle": {"frames": [f"idle_{i}.png" for i in range(N)], "frameMs": MS, "loop": True}}}
(OUT / "sheet.json").write_bytes(json.dumps(sheet, ensure_ascii=False, indent=1).encode("utf-8"))
print(f"yak-kind: {N} เฟรม {w}×{h}")
