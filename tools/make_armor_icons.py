"""ตัดไอคอนเกราะ+หมวกจาก sheet พื้นชมพู (3 ชุด × 2 แถว: แถวบน = เกราะ · แถวล่าง = หมวก) → client/public/sprites/items/eq/{armor,helm}-tN-{48,96,144}.png
    python tools/make_armor_icons.py <ภาพ.png> <ขั้นซ้าย→ขวา เช่น 11,12,13> [--dilate=N]
ใช้ตัดพื้นชมพู + despill เหมือน make_weapon_icons.py · จัดก้อนเข้าช่องตาราง 3×2 ตามจุดกึ่งกลาง (ชิ้นที่ห้อยแยกก้อนก็ไปช่องเดียวกัน) · ขั้นที่ใส่ 0 = ข้ามชุดนั้น (เก็บชุดสำรอง)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/sprites/items/eq"
args = [a for a in sys.argv[1:] if not a.startswith("--")]
src_path, tiers = args[0], [int(x) for x in args[1].split(",")]
DIL = 4   # ค่ามากไปทำให้เกราะกับหมวกที่อยู่ใกล้กันรวมก้อนเดียว
for a in sys.argv[1:]:
    if a.startswith("--dilate="): DIL = int(a.split("=", 1)[1])

im = Image.open(src_path).convert("RGBA")
a = np.asarray(im).astype(np.int32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
bg = (r > 200) & (b > 200) & (g < 90)
fg = ~bg
spill = fg & (r - g > 60) & (b - g > 60)
a[..., 0] = np.where(spill, g + (r - g) // 4, r)
a[..., 2] = np.where(spill, g + (b - g) // 4, b)
rgba = np.dstack([a[..., 0], a[..., 1], a[..., 2], np.where(bg, 0, 255)]).astype(np.uint8)

H, W = im.height, im.width
lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=DIL))
cell_of = {}
for l in range(1, n + 1):
    ys, xs = np.nonzero((lab == l) & fg)
    if len(ys) < 300: continue
    cell_of[l] = (0 if ys.mean() < H / 2 else 1) * 3 + min(2, int(xs.mean() // (W / 3)))
OUT.mkdir(parents=True, exist_ok=True)
for ci, t in enumerate(tiers):
    for row, name in ((0, "armor"), (1, "helm")):
        k = row * 3 + ci
        ls = [l for l, c in cell_of.items() if c == k]
        if not ls: sys.exit(f"ช่อง {name} คอลัมน์ {ci} ไม่มีภาพ")
        if t == 0: continue
        m = np.isin(lab, ls) & ndimage.binary_dilation(fg, iterations=DIL)
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        sub = rgba[y0:y1, x0:x1].copy()
        sub[..., 3] = np.where(m[y0:y1, x0:x1] & (sub[..., 3] > 0), sub[..., 3], 0)
        piece = Image.fromarray(sub, "RGBA"); piece = piece.crop(piece.getbbox())
        s = max(piece.size); full = int(round(s / (1 - 2 * 0.07)))
        sq = Image.new("RGBA", (full, full), (0, 0, 0, 0)); sq.alpha_composite(piece, ((full - piece.width) // 2, (full - piece.height) // 2))
        for px in (144, 96, 48): sq.resize((px, px), Image.LANCZOS).save(OUT / f"{name}-t{t}-{px}.png")
        print("สร้าง", f"{name}-t{t}", piece.size)
