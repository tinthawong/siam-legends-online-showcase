"""ภาพ NPC "ลุงบุญ" (npc_farmer) ชั่วคราว: คัดลอกภาพลุงทิศ (client/public/sprites/npcs/uncle-thit) แล้วย้อมสีเสื้อผ้า/ของที่ไม่ใช่สีผิว
ให้ต่างจากลุงทิศ (หมุนสีเฉพาะโทนฟ้า/น้ำเงิน −95° → เขียว สีผิว หมวกฟาง เทา คงเดิม) → client/public/sprites/npcs/farmer/ (ภาพจริงเมื่อได้จากผู้ใช้ให้วางทับ)

    python tools/make_farmer_npc.py
"""
import colorsys, json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC, DST = ROOT / "client/public/sprites/npcs/uncle-thit", ROOT / "client/public/sprites/npcs/farmer"
SHIFT = -95 / 360   # ฟ้า/น้ำเงิน (เสื้อลุงทิศ) → เขียว
DST.mkdir(parents=True, exist_ok=True)
shutil.copy(SRC / "sheet.json", DST / "sheet.json")
n = 0
for f in sorted(SRC.glob("idle_*.png")):
    a = np.array(Image.open(f).convert("RGBA")).astype(np.float32) / 255
    rgb = a[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    v, s = mx, np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6   # 0..1
    cool = (h > 170 / 360) & (h < 290 / 360)   # เฉพาะโทนฟ้า/น้ำเงิน/ม่วงอ่อน (เสื้อผ้า) · โทนอุ่น (ผิว หมวกฟาง ผม) และเทาคงเดิมทั้งหมด
    move = cool & (s > 0.12) & (a[..., 3] > 0)
    h2 = np.where(move, (h + SHIFT) % 1.0, h)
    # HSV → RGB
    i = np.floor(h2 * 6).astype(int) % 6
    fr = h2 * 6 - np.floor(h2 * 6)
    p, q, t = v * (1 - s), v * (1 - fr * s), v * (1 - (1 - fr) * s)
    out = np.stack([np.choose(i, [v, q, p, p, t, v]), np.choose(i, [t, v, v, q, p, p]), np.choose(i, [p, p, t, v, v, q])], -1)
    a[..., :3] = np.where(move[..., None], out, rgb)
    Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGBA").save(DST / f.name)
    n += 1
print(f"ย้อมสี {n} เฟรม → {DST.relative_to(ROOT)}")
