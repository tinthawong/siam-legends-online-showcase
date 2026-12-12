"""ตัดไอคอนอาวุธจากภาพ sheet พื้นสีชมพู (magenta) → client/public/sprites/items/eq/<icon>-tN-{48,96,144}.png (พื้นโปร่งใส สี่เหลี่ยมจัตุรัส ขอบ ~7% เหมือนไอคอน T1–T10)
    python tools/make_weapon_icons.py <ภาพ.png> <ขั้น เช่น 11> [--order=a,b,c,...] [--dilate=N]
ถ้าอาวุธสองชิ้นอยู่ใกล้กันจนรวมก้อนเดียวกัน (ขึ้น "ช่องที่ไม่มีอาวุธ") ลด --dilate เป็น 3 (T20 ใช้ 3 · ค่าเริ่มต้น 8)

ลำดับค่าเริ่มต้น (บนซ้าย→ขวา แล้วล่างซ้าย→ขวา ตามภาพ T11 ที่ผู้ใช้ส่ง): wrap, knuckle, pistol, rifle, twin-sword, twin-dagger, staff, scripture
แยกชิ้นด้วยก้อนภาพแล้วจัดเข้าช่องตาราง 4×2 ตามจุดกึ่งกลาง (อาวุธคู่ที่แยกเป็นสองก้อนก็ไปช่องเดียวกัน) · ตัดพื้นชมพูและลดสีชมพูที่ติดขอบ (despill)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/sprites/items/eq"
DEFAULT_ORDER = ["wrap", "knuckle", "pistol", "rifle", "twin-sword", "twin-dagger", "staff", "scripture"]

args = [a for a in sys.argv[1:] if not a.startswith("--")]
src_path, tier = args[0], int(args[1])
order = DEFAULT_ORDER
DIL = 8   # ระยะรวมก้อน (พิกเซล): ใหญ่ไป = อาวุธใกล้กันติดกัน · เล็กไป = อาวุธคู่แยกเป็นสองก้อน · ปรับด้วย --dilate=N
for a in sys.argv[1:]:
    if a.startswith("--order="): order = a.split("=", 1)[1].split(",")
    if a.startswith("--dilate="): DIL = int(a.split("=", 1)[1])

im = Image.open(src_path).convert("RGBA")
a = np.asarray(im).astype(np.int32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
# พื้นชมพูสด (≈ 255,0,255): แดงและน้ำเงินสูง เขียวต่ำ · ของในภาพเป็นโทนทอง/เขียวขี้ม้า ไม่มีชมพูสด
bg = (r > 200) & (b > 200) & (g < 90)
fg = ~bg
# ลดสีชมพูที่ติดขอบ (แดง/น้ำเงินสูงกว่าเขียวมากแต่ไม่ถึงพื้น)
spill = fg & (r - g > 60) & (b - g > 60)
a[..., 0] = np.where(spill, g + (r - g) // 4, r)
a[..., 2] = np.where(spill, g + (b - g) // 4, b)
alpha = np.where(bg, 0, 255).astype(np.uint8)
rgba = np.dstack([a[..., 0], a[..., 1], a[..., 2], alpha]).astype(np.uint8)

# แยกชิ้น: นับก้อนภาพ (ขยายเล็กน้อยรวมประกาย) แล้วจัดแต่ละก้อนเข้าช่องตาราง 4 คอลัมน์ × 2 แถว ตามจุดกึ่งกลางก้อน (อาวุธคู่ที่แยกเป็นสองก้อนก็ไปช่องเดียวกัน)
H, Wd = im.height, im.width
mask = ndimage.binary_dilation(fg, iterations=DIL)
lab, n = ndimage.label(mask)
cols = (Wd // 4) if len(order) == 8 else Wd // len(order)
cell_of = {}
for lbl in range(1, n + 1):
    ys, xs = np.nonzero((lab == lbl) & fg)
    if len(ys) < 200: continue   # เศษเล็กมาก ทิ้ง
    cx, cy = xs.mean(), ys.mean()
    cell_of[lbl] = (0 if cy < H / 2 else 1) * 4 + min(3, int(cx // cols))
groups = {k: [l for l, c in cell_of.items() if c == k] for k in range(len(order))}
empty = [order[k] for k, v in groups.items() if not v]
if empty: sys.exit(f"ช่องที่ไม่มีอาวุธ: {empty} — เช็กภาพ/ลำดับ")
boxes = []
for k in range(len(order)):
    m = np.isin(lab, groups[k]) & ndimage.binary_dilation(fg, iterations=DIL)
    boxes.append((k, m))

OUT.mkdir(parents=True, exist_ok=True)
for (k, m), name in zip(boxes, order):
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    sub = rgba[y0:y1, x0:x1].copy()
    keep = (m[y0:y1, x0:x1]) & (sub[..., 3] > 0)
    sub[..., 3] = np.where(keep, sub[..., 3], 0)
    piece = Image.fromarray(sub, "RGBA")
    bb = piece.getbbox(); piece = piece.crop(bb)
    s = max(piece.size); pad = 0.07
    full = int(round(s / (1 - 2 * pad)))
    sq = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    sq.alpha_composite(piece, ((full - piece.width) // 2, (full - piece.height) // 2))
    for px in (144, 96, 48):
        sq.resize((px, px), Image.LANCZOS).save(OUT / f"{name}-t{tier}-{px}.png")
    print("สร้าง", f"{name}-t{tier}", piece.size)
